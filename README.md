# 赵守华的博客

基于 [Zola](https://www.getzola.org/) + [serene](https://github.com/isunjn/serene) + [Pagefind](https://pagefind.app/) 的个人静态技术博客，托管在 GitHub，通过 Cloudflare Pages 自动构建部署。

## 站点结构

```
.
├── zola.toml                 # 站点配置（标题、作者、导航、base_url 等）
├── content/
│   ├── _index.md             # 首页
│   ├── about/_index.md       # 关于页
│   └── blog/
│       ├── _index.md         # 文章列表分区
│       └── hello-blog.md     # 示例文章（文件名即永久链接）
├── templates/
│   ├── post-template.md      # 新文章模板
│   ├── post.html             # 覆盖主题的文章模板（启用 Pagefind 索引）
│   ├── _head_extend.html     # 注入搜索样式与脚本
│   └── _custom_css.html      # 配色、字体与中文提示
├── static/
│   ├── search.css            # 搜索弹层样式
│   ├── js/search.js          # 搜索交互（Ctrl/Cmd+K、右下角按钮）
│   └── img/                  # 头像与 favicon
├── themes/serene/            # serene 主题 v6.0.0（随仓库提交，不依赖子模块）
└── .github/workflows/deploy.yml
```

## 本地开发

需要安装：

- [Zola](https://github.com/getzola/zola/releases) v0.23.6（或 ≥ 0.23.4）
- [Pagefind](https://pagefind.app/docs/installation/) v1.6.0 的 **extended** 版本：中文需要它来做分词（普通版会把整段中文当成一个词）。从 [Pagefind Releases](https://github.com/Pagefind/pagefind/releases/tag/v1.6.0) 下载 `pagefind_extended` 对应平台的压缩包，解压后把可执行文件重命名为 `pagefind`（Windows 为 `pagefind.exe`）并放入 `PATH`。

Windows PowerShell 快速安装示例：

```powershell
# 安装到 ~/.local/bin（请确保该目录在 PATH 中）
$dir = "$env:USERPROFILE\.local\bin"; New-Item -ItemType Directory -Force $dir | Out-Null
Invoke-WebRequest "https://github.com/Pagefind/pagefind/releases/download/v1.6.0/pagefind_extended-v1.6.0-x86_64-pc-windows-msvc.tar.gz" -OutFile "$env:TEMP\pf.tar.gz"
tar -xzf "$env:TEMP\pf.tar.gz" -C $dir
Rename-Item "$dir\pagefind_extended.exe" "$dir\pagefind.exe" -Force
```

Linux / macOS：

```bash
# Linux x86_64 为例；macOS 换成 x86_64-apple-darwin / aarch64-apple-darwin
curl -sSL https://github.com/Pagefind/pagefind/releases/download/v1.6.0/pagefind_extended-v1.6.0-x86_64-unknown-linux-musl.tar.gz | tar -xz -C /tmp
sudo mv /tmp/pagefind_extended /usr/local/bin/pagefind
```

安装后 `pagefind --version` 应显示 `pagefind 1.6.0`（构建时输出会标明 `Extended`）。

写作时预览（搜索索引不会在 `zola serve` 中生成）：

```bash
zola serve            # http://127.0.0.1:1111
```

完整构建并验证搜索：

```bash
zola build            # 1. 先生成静态页面到 public/
pagefind --site public # 2. 再为 public/ 生成中文搜索索引
```

本地查看带搜索的成品（资源路径基于 `base_url`，本地需临时指向本机地址）：

```bash
zola build --base-url http://127.0.0.1:8080 && pagefind --site public
python -m http.server 8080 -d public      # 或：npx --yes serve -l 8080 public
# 浏览器打开 http://127.0.0.1:8080
```

## 写一篇新文章

1. 复制模板：`templates/post-template.md` → `content/blog/你的文章名.md`（文件名就是 URL，建议用英文小写短横线）。
2. 修改 TOML front matter：`title`、`description`、`date`、`tags`。
3. `zola serve` 预览，`zola build && pagefind --site public` 验证构建。
4. 提交并推送，Cloudflare Pages 自动部署：

```bash
git add content/blog/你的文章名.md
git commit -m "post: 文章标题"
git push
```

## 上线配置（需要你操作）

仓库已初始化并完成本地提交，但当前环境没有你的 GitHub 账号与 Cloudflare 账号授权，无法代为创建仓库或连接部署。请按下面 3 步完成：

### 1. 创建 GitHub 仓库并推送

在 GitHub 新建空仓库（不要勾选 README），例如 `my-blog`，然后在本目录执行：

```bash
git remote add origin https://github.com/<你的 GitHub 用户名>/my-blog.git
git push -u origin main
```

### 2. 在 Cloudflare Pages 连接仓库

登录 [Cloudflare Dashboard](https://dash.cloudflare.com/) → Workers & Pages → Create → Pages → Connect to Git，选择刚推送的仓库，使用以下配置：

| 配置项 | 值 |
| --- | --- |
| 项目名 | `my-blog` |
| 生产分支 | `main` |
| 构建命令 | `curl -sSL https://github.com/getzola/zola/releases/download/v0.23.6/zola-v0.23.6-x86_64-unknown-linux-gnu.tar.gz \| tar -xz -C /tmp && curl -sSL https://github.com/Pagefind/pagefind/releases/download/v1.6.0/pagefind_extended-v1.6.0-x86_64-unknown-linux-musl.tar.gz \| tar -xz -C /tmp && /tmp/zola build && /tmp/pagefind_extended --site public` |
| 输出目录 | `public` |
| 环境变量 | 无（可选：`ZOLA_VERSION=0.23.6`） |

保存后首次构建会自动触发，完成后得到 `https://my-blog.pages.dev`。

> 备选：如果不想在 Cloudflare 控制台填构建命令，可使用仓库里的 GitHub Actions（`.github/workflows/deploy.yml`）。在 GitHub 仓库 Settings → Secrets and variables → Actions 中配置 `CLOUDFLARE_API_TOKEN`（权限含 `Cloudflare Pages:Edit`）和 `CLOUDFLARE_ACCOUNT_ID`，并在 Cloudflare 先创建同名 Direct Upload 项目 `my-blog`；之后每次推送 main 会自动构建并用 wrangler 部署。未配置密钥时部署步骤会自动跳过，仅执行构建检查。

### 3. 更新站点地址（可选）

`zola.toml` 默认 `base_url = "https://my-blog.pages.dev"`，与项目名 `my-blog` 对应，上线即可用。如果改了项目名或绑定了自定义域名，把 `base_url` 改成实际地址再推送一次。自定义域名可在 Cloudflare Pages 项目 → Custom domains 中添加。

同时建议把 `zola.toml` 里的占位信息改成自己的：`title`、`description`、`author`、`[extra]` 下的 `name`、`handle`、`bio`、`links`，以及 `content/about/_index.md` 中的简介与联系方式。

## 保持每周写作的几条建议

- **固定节奏**：每周留一个固定时段（比如周六上午 1 小时），到点就写，不等灵感。
- **积累选题库**：遇到踩坑、查资料、解决问题就记一行到选题库，写的时候直接挑一个。
- **先发后改**：先写出 60 分的版本发布，再迭代；完美主义是周更最大的敌人。
- **小切口**：一次只讲清一个问题，500–1000 字即可，配可运行的命令或代码。
- **用模板降低启动成本**：始终从 `templates/post-template.md` 开始写。

## 主题更新

主题文件已复制到 `themes/serene/`（v6.0.0）。如需升级，下载新版 [serene](https://github.com/isunjn/serene/releases) 覆盖该目录，并对照 `themes/serene/CHANGELOG.md` 检查配置项变更；自己的定制都在 `templates/`、`static/` 中，不要直接改主题目录内的文件。
