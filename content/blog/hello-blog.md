+++
title = "你好，世界：这个博客是怎么搭起来的"
description = "用 Zola + serene + Pagefind 搭建个人技术博客，以及我打算如何坚持写下去。"
date = 2026-12-28
[taxonomies]
tags = ["zola", "blog", "pagefind"]
[extra]
lang = "zh"
toc = true
code_copy = true
+++

这是这个博客的第一篇文章。与其写一篇空泛的欢迎词，不如直接讲讲它是怎么搭起来的，以及以后打算怎么用。

## 技术栈

整个博客是一个纯静态站点，没有数据库，也没有后端服务：

- **Zola**：Rust 编写的静态站点生成器，一个二进制文件就能完成构建，速度快、依赖少。
- **serene**：简洁的 Zola 主题，自带暗色模式、目录、代码复制和 RSS。
- **Pagefind**：静态站点全文搜索，内置中文分词，构建后生成纯静态索引。
- **GitHub + Cloudflare Pages**：源码托管在 GitHub，推送后自动构建部署。

## 写文章的流程

每篇文章就是 `content/blog/` 下的一个 Markdown 文件，文件名就是永久链接。比如这篇文章是 `hello-blog.md`，访问地址就是 `/blog/hello-blog/`。

日常写作只有三步：

```bash
# 1. 本地预览，边写边看
zola serve

# 2. 构建页面并生成搜索索引
zola build && pagefind --site public

# 3. 提交并推送，自动部署
git add . && git commit -m "post: 新文章标题" && git push
```

在文章页按 `Ctrl+K`（macOS 上是 `Cmd+K`）或点击右下角的搜索按钮，就可以搜索站内内容。

## 接下来写什么

我给自己定的目标很简单：每周至少写一篇，哪怕很短。

1. 固定时间：周末留出一小时，整理这一周踩过的坑。
2. 先发后改：先写出一版发出去，再慢慢修正，不追求一次完美。
3. 积累选题：遇到值得记录的问题，先记到选题库里，写作时直接取用。

如果你也对技术写作感兴趣，欢迎通过 [RSS](/blog/feed.xml) 订阅这个博客。我们下一篇文章见。
