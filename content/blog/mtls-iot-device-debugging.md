+++
title = "从 verify_level=0 到 mTLS：嵌入式设备双向认证排坑实录"
description = "CAT1 模组与云端 IoT 服务器做 TLS 双向认证的完整过程：单向与双向握手的区别、六份证书怎么配、六次迭代踩过的坑，以及抓包如何证明服务器真的在验设备。"
date = 2026-12-28

[taxonomies]
tags = ["mtls", "tls", "iot", "embedded", "openssl"]

[extra]
lang = "zh"
toc = true
code_copy = true
+++

很多物联网设备在出厂时为了“先跑通”，TLS 验证级别被设成了 0：设备不验证服务器证书，谁都能冒充服务器；服务器也不验证设备证书，谁都能冒充设备。功能看起来正常，安全性却等于没有。

这篇文章整理自我之前做 CAT1 模组 mTLS 双向认证调试的分享。从 `verify_level=0` 到双向认证通过，中间改了六次，踩了 CA 不匹配、叶子证书当 CA、NVS 缓存旧地址等坑。把过程完整记下来，希望对做 IoT 设备 TLS 接入的同学有帮助。

## 先搞清楚单向认证和双向认证

### 单向认证：设备验服务器

单向认证对应 `verify_level = 1`，设备只验证服务器：

```text
设备 ──ClientHello──> 服务器
设备 <──服务器证书── 服务器        ← 服务器出示“身份证”
设备用 CA 证书验证服务器证书的真伪
验证通过 → 建立加密通道
```

设备只需要 1 份文件：**CA 证书（根证书）**。CA 证书就像“公章”，用来验证别人的证件是不是它签发的。服务器证书里的 CN / SAN 才绑定域名。

### 双向认证 mTLS：设备验服务器 + 服务器验设备

双向认证对应 `verify_level = 2`：

```text
设备 ──ClientHello──> 服务器
设备 <──服务器证书── 服务器            ① 服务器出示身份证
设备 <──CertificateRequest── 服务器    ② 服务器要求设备也出示
设备 ──设备证书 dev.pem──> 服务器      ③ 设备出示身份证
设备 ──CertificateVerify──> 服务器     ④ 设备用私钥 dev.key 签名
服务器用 CA 验证设备证书 + 用证书公钥验证签名
```

设备需要 3 份文件：**CA 证书 + 设备证书 + 设备私钥**。

这里最关键的是 `CertificateVerify`：它不是“带个证书文件”就完事，而是设备用私钥对握手报文做签名，服务器用设备证书里的公钥验签。只有真正持有私钥的一方才签得出来，这才是密码学意义上的身份证明。

## 六份证书，两套 CA

mTLS 涉及六份文件，分别在服务器侧和设备侧：

| 文件 | 所在侧 | 作用 |
| --- | --- | --- |
| `server.pem` | 服务器（nginx） | 服务器证书，证明“我是服务器” |
| `server.key` | 服务器（nginx） | 服务器私钥 |
| `client-ca.pem` | 服务器（nginx） | 验证设备证书的 CA（公章） |
| `cacert.pem` | 设备固件 | 验证服务器证书的 CA（公章） |
| `dev.pem` | 设备固件 | 设备证书，向服务器出示身份 |
| `dev.key` | 设备固件 | 设备私钥，握手时签名证明持有 |

最容易搞混的一点：**设备侧 CA 和服务器侧 client-ca 是两套独立的 CA**，各管一边，不要拿同一个文件到处套：

- 设备用 `cacert.pem` 验证服务器证书；
- 服务器用 `client-ca.pem` 验证设备证书。

## 六次迭代：从 status -5 到 status 0

真实调试过程并不顺利，按时间线复盘一下：

1. **引入 CA，开启验证**：设备嵌入 `cacert.pem`、`verify_level=1`，连接返回 `status: -5`。原因是 CA 与服务器证书不是同一套签发链，设备正确拒绝了“不可信服务器”——这其实是验证生效了。
2. **拿服务器叶子证书当 CA**：从服务器抓下叶子证书嵌入固件，返回 `status: -1`（中间件拒绝）。叶子证书没有 `CA:TRUE` 基本约束，不能当公章用。
3. **找到生产 CA**：从老项目里找到正确的生产 CA，`status: 0` 通过。同时发现老项目本来就有正确的 CA，新项目移植时把证书验证关掉了。
4. **staging 环境单向通过**：换用 staging 对应的 CA，`verify_level=1` 通过，证明设备可以正确验证中间环境。
5. **开发环境单向通过**：开发环境同样跑通，为后续开双向认证做准备。
6. **开启双向认证**：运维生成 `client-ca`，签发设备证书 `dev.pem` / `dev.key`；nginx 打开 `ssl_verify_client on`；设备端改成 `verify_level=2` 并嵌入三份证书。最终 `status: 0`，双向认证全部通过。

回头看，前三次失败不是坏事：`-5` 和 `-1` 恰恰说明 TLS 库在认真校验，只是证书链配错了。

## 最终方案长什么样

### 设备端固件

关键配置项：

```c
verify_level = 2;
cacert_path = "cacert.pem";        // 验证服务器证书的 CA
client_cert_path = "dev.pem";      // 设备证书
client_key_path = "dev.key";       // 设备私钥
ignore_certitem = 0;               // 不能吞掉校验失败
sni_enable = 1;                    // 需要 SNI 的服务器必须开启
```

`verify_level` 的取值要记牢：

| 值 | 含义 |
| --- | --- |
| 0 | 不验证（原始状态，不安全） |
| 1 | 验服务器（单向认证） |
| 2 | 双向认证：设备验服务器 + 服务器验设备 |

还有一个隐蔽配置：`ignore_certitem`。原代码里是 `0xfffff`，会把所有证书校验失败项都忽略掉，等于没验证；做 mTLS 时必须设为 `0`。

### 服务器端 nginx

nginx 这边核心就两行：

```nginx
ssl_client_certificate /etc/nginx/certs/client-ca.pem;
ssl_verify_client on;
```

### 签发设备证书

运维侧用 OpenSSL 生成设备证书的典型流程：

```bash
# 1. 生成设备证书专用 CA
openssl genrsa -out client-ca.key 2048
openssl req -x509 -new -key client-ca.key -days 3650 -out client-ca.pem

# 2. 生成设备私钥和 CSR
openssl genrsa -out dev.key 2048
openssl req -new -key dev.key -out dev.csr

# 3. 用设备 CA 签发设备证书
openssl x509 -req -in dev.csr \
  -CA client-ca.pem -CAkey client-ca.key \
  -out dev.pem -days 3650
```

生产环境建议按安全规范缩短有效期、给设备证书加合理的 KeyUsage / ExtendedKeyUsage，并规划好续期或重新烧录流程。

## 怎么判断服务器开了 mTLS

看 TLS 握手序列就够了：服务器如果发送了 `CertificateRequest`，说明它在要求客户端出示证书。

```text
单向：ServerHello → Certificate → ServerKeyExchange → ServerHelloDone
双向：ServerHello → Certificate → ServerKeyExchange → CertificateRequest → ServerHelloDone
```

另外一个常见疑问：“CA 证书是不是要绑定域名和端口？”不是。**CA 证书不绑定域名和端口**，域名绑定在服务器证书的 CN / SAN 里；CA 只是用来验签的工具，可以给任意域名的证书签章（只要链对得上）。

## 抓包证据：怎么证明真的双向认证

最终抓包（Wireshark 看 TLS 握手）应包含这些关键报文：

设备 → 服务器：

```text
ClientHello → Certificate(dev.pem) → ClientKeyExchange → CertificateVerify(dev.key 签名)
```

服务器 → 设备：

```text
ServerHello → Certificate(服务器证书) → CertificateRequest(要求设备证书)
```

验收时看三个证据：

- `CertificateRequest`：服务器要求鉴别设备；
- 设备 `Certificate`：设备出示了自己的证书；
- `CertificateVerify`：设备用私钥签名，密码学证明持有私钥，不可伪造。

再加上反向验证：设备端用错误 CA 连接应返回 `-5`，设备端日志 `status: 0` 表示正向通过；服务器端去掉 `ssl_verify_client` 前后行为对比也能说明问题。

## 常见踩坑

| 现象 | 可能原因 | 处理 |
| --- | --- | --- |
| 烧录新固件后还连旧地址 | NVS 里存的旧地址没被覆盖 | 擦除 NVS 或强制使用默认值 |
| `status: -5`，设备拒绝连接 | CA 和服务器证书不是同一套 | 用 `openssl verify` 确认签发链 |
| `status: -1`，中间件拒绝 | 把服务器叶子证书当 CA | 必须用带 `CA:TRUE` 的正规 CA |
| 桌面 OpenSSL 验不过，设备却能通 | OpenSSL 3.x 对 KeyUsage 等扩展检查更严，mbedtls 未必检查 | 以设备实测为准，同时尽量把证书扩展做规范 |
| 服务器没要求设备证书也能连 | nginx 没开 `ssl_verify_client on`，或 `ignore_certitem` 吞了错误 | 检查两端配置和握手报文 |
| 多环境互相影响 | staging / 开发 / 生产共用了证书或地址 | 各环境独立 CA、独立证书、独立端口或域名 |

其中 `status: -5` 和 `-1` 是最值得记住的两个负向结果：它们不是“程序坏了”，而是 TLS 栈在保护你。

## 上线前检查清单

- [ ] 设备端 `verify_level = 2`，`ignore_certitem = 0`，按需开启 SNI
- [ ] 设备端三份文件齐全：服务器 CA、设备证书、设备私钥
- [ ] 服务器端 `ssl_client_certificate` 指向 `client-ca`，`ssl_verify_client on`
- [ ] 设备证书由 `client-ca` 签发，且未过期
- [ ] 正向测试 `status: 0`；反向测试（错误 CA / 不提供设备证书）能正确失败
- [ ] 抓包确认 `CertificateRequest`、客户端 `Certificate`、`CertificateVerify` 都存在
- [ ] 生产、staging、开发环境的 CA 与证书相互隔离

## 小结

mTLS 的配置项并不多，难点在于**证书链关系和环境隔离**：设备侧 CA 验服务器，服务器侧 client-ca 验设备；两个 CA 各管一边，不能混用；叶子证书不能当 CA；`verify_level` 和 `ignore_certitem` 必须同时配对正确。把正向能通、反向能拒、抓包有 `CertificateVerify` 三件事都验证到，双向认证才算真正落地。

## 参考资料

- [RFC 8446: The Transport Layer Security (TLS) Protocol Version 1.3](https://www.rfc-editor.org/rfc/rfc8446)
- [nginx: 配置 HTTPS 服务器（客户端证书验证）](https://nginx.org/en/docs/http/configuring_https_servers.html#ssl_verify_client)
- [OpenSSL 官方文档](https://docs.openssl.org/)
- 本次技术分享《锁具双向认证（mTLS）技术分享》（2026-07）
