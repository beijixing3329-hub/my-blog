# AGENTS.md

本仓库是赵守华的个人技术博客：Zola（静态站点生成）+ serene 主题（v6.0.0）+ Pagefind（中文搜索）+ Cloudflare Pages（自动部署）。面向后续接手的 AI 智能体，按以下约定工作。

## 构建顺序（不可颠倒）

1. `zola build` —— 生成静态页面到 `public/`
2. `pagefind --site public` —— 读取 `public/` 中的 HTML，生成搜索索引到 `public/pagefind/`

一键命令：

```bash
zola build && pagefind --site public
```

依赖版本：Zola v0.23.6（≥ v0.23.4）、Pagefind v1.6.0 **extended 二进制**（必须用 extended 版本并把可执行文件命名为 `pagefind`，否则中文不会被分词，搜索只能匹配整段文字）。`public/` 是构建产物，已被 `.gitignore` 忽略，不要提交。

CI 与 Cloudflare Pages 的构建命令均已按上述版本与顺序配置（见 `.github/workflows/deploy.yml`、`scripts/cloudflare-build.sh` 和 README）。Cloudflare Pages 的构建命令为 `bash scripts/cloudflare-build.sh`。

注意：`zola serve` 只用于写作预览，不生成 Pagefind 索引；验证搜索必须执行上述完整构建，然后用静态服务器打开 `public/`（如 `npx --yes serve public`）。

## 新建文章

1. 从模板创建：复制 `templates/post-template.md` 到 `content/blog/<slug>.md`。
2. 文件名即永久链接：`content/blog/foo-bar.md` → `/blog/foo-bar/`。使用小写英文、数字和短横线，发布后不要改文件名。
3. 修改 TOML front matter（`+++` 包裹）：`title`、`description`、`date`（`YYYY-MM-DD`）、`[taxonomies] tags`。可选 `draft = true` 暂不发布。
4. 正文用中文 Markdown 编写，标题从 `##` 开始（文章标题由模板渲染）。
5. 验证：`zola build && pagefind --site public`，确认命令成功且 `public/blog/<slug>/index.html` 存在。

## 发布流程

1. 本地构建通过（zola 先、pagefind 后）。
2. `git add` 新文章与必要改动，提交信息建议 `post: 文章标题` 或 `fix: ...` / `chore: ...`。
3. `git push` 到 `main`：GitHub Actions 会执行构建检查；配置了 Cloudflare 密钥时由 wrangler 部署，否则由 Cloudflare Pages 的 Git 集成自动构建部署（构建命令与输出目录见 README）。
4. 不改动 git 身份配置；不要在仓库中写入任何密钥、Token 或 `.env`。

## 目录约定

- `zola.toml`：站点配置（`base_url`、标题、作者、导航、`blog_section_path = "/blog"`）。
- `content/blog/`：文章；`content/blog/_index.md` 是分区配置（列表模板、RSS）。
- `content/_index.md`、`content/about/_index.md`：首页与关于页。
- `templates/post-template.md`：文章模板（不在 `content/` 下，不会被渲染）。
- `templates/post.html`：覆盖 serene 的主题模板，唯一改动是给 `<article>` 加了 `data-pagefind-body`，让 Pagefind 只索引正文。**不要移除该属性**，否则搜索结果会混入导航和页脚。
- `templates/_head_extend.html`、`static/js/search.js`、`static/search.css`：搜索入口（右下角按钮、`Ctrl/Cmd+K`、Esc 关闭、懒加载 Pagefind UI）。
- `templates/_custom_css.html`：配色、字体、中文 callout 标题。
- `themes/serene/`：第三方主题源码，不要直接修改；需要定制时复制到根目录同名路径覆盖。
- `.github/workflows/deploy.yml`：CI 构建 + 可选 wrangler 部署（缺密钥时自动跳过部署）。

## 写作约定

- 全站中文；排版简洁，一段一个意思。
- 技术文章尽量给出可复现的命令/代码和结论；示例文章见 `content/blog/hello-blog.md`。
- 每周至少一篇：固定节奏、维护选题库、先发后改、小切口。

## 验证清单

- [ ] `zola build` 成功，无报错
- [ ] `pagefind --site public` 成功，`public/pagefind/pagefind-ui.js` 存在
- [ ] `public/index.html`、`public/blog/index.html`、新文章页面存在
- [ ] `public/blog/feed.xml` 存在
- [ ] 页面在 `public/` 静态服务下可访问，`Ctrl/Cmd+K` 打开搜索能用中文关键词搜到文章
