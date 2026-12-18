# NieGe Meta AFF Navigation（aff-nav）

基于 **Cloudflare Workers (Static Assets) + Cloudflare KV (JSON)** 构建的 AFF 资源导航站，包含前台导航页与独立后台管理系统，零重型构建工具依赖。

## 功能特性

- **分类体系**：默认内置 `AI中转站`（预置 8 个免费公益 AI 中转站）、`VPS`、`论坛站点`、`免费域名`、`其他`，支持后台动态增删改与排序。
- **增强前台交互**：
  - `Ctrl+K` / `⌘K` 全局即时搜索（站名、简介、模型、推广码）
  - 计费类型切换（全部 / 免费公益 / 免费+付费 / 付费优选）、免 KYC 过滤
  - 推荐置顶 / 热门点击 / 最新收录排序，支持网格 / 列表双视图
  - 浏览器本地收藏与「仅看收藏」、推广码一键复制、AFF 链接跳转统计（`/go/:id`）
  - 响应式额度对比表、FAQ 手风琴、深色琥珀金 / 浅色米白双主题切换
- **后台管理（`/admin`）**：
  - HMAC-SHA256 `HttpOnly` Cookie 鉴权登录
  - 数据概览统计、站点 CRUD 弹窗、分类 CRUD 弹窗、全局设置与 FAQ 编辑器
  - JSON 数据中心：在线编辑、一键导出 `.json` 备份、导入覆盖校验、恢复种子数据

## 目录结构

```text
aff-nav/
├── data/seed.json         # 初始 JSON 种子数据（含 5 大分类与 8 个免费 AI 中转站）
├── public/
│   ├── index.html         # 前台导航主页
│   ├── admin/index.html   # 后台管理页面
│   └── assets/            # 样式与前端 JS
├── src/worker.js          # Cloudflare Worker 后端（API、KV 读写、鉴权、跳转计数）
├── wrangler.toml          # Workers Static Assets + KV 配置
├── .dev.vars.example      # 本地开发环境变量模板
└── package.json
```

## 本地开发运行

1. 复制环境变量模板并设置本地管理密码：
   ```powershell
   cd aff-nav
   Copy-Item .dev.vars.example .dev.vars
   ```
   编辑 `.dev.vars` 中的 `ADMIN_PASSWORD` 与 `SESSION_SECRET`。

2. 启动本地开发服务器（Wrangler 内置 Miniflare 会自动模拟 KV 持久化）：
   ```powershell
   npx wrangler dev --port 8788
   ```
   - 前台地址：`http://127.0.0.1:8788/`
   - 后台地址：`http://127.0.0.1:8788/admin`

## 部署到 Cloudflare Workers / Pages

### 方式一：Cloudflare 控制台导入 GitHub 一键部署（推荐）

1. 打开 Cloudflare 控制台 **Workers & Pages → Create → Import a repository**，选择本 GitHub 仓库：
   - **Build command**：留空
   - **Deploy command**：默认 `npx wrangler deploy`
   - 点击部署即可上线（未绑定 KV 时前台会自动使用内置 `data/seed.json`）。
2. 部署成功后进入该 Worker 的 **Settings**：
   - **Bindings → Add → KV namespace**：变量名填 `NAV_KV`，关联一个新建的 KV 命名空间（用于后台持久化保存与点击计数）。
   - **Variables and Secrets → Add**：新增 `ADMIN_PASSWORD`（选择 Secret 类型，作为后台登录密码）和 `SESSION_SECRET`（随机签名密钥）。

### 方式二：通过 Wrangler CLI 部署

1. 登录 Cloudflare：
   ```powershell
   npx wrangler login
   ```
2. 创建 KV 命名空间：
   ```powershell
   npx wrangler kv namespace create NAV_KV
   ```
3. 取消 `wrangler.toml` 中 `[[kv_namespaces]]` 的注释，并将返回的 `id` 填入：
   ```toml
   [[kv_namespaces]]
   binding = "NAV_KV"
   id = "你的真实KV_NAMESPACE_ID"
   ```
4. 设置线上后台管理密码与签名密钥（不要写入 `wrangler.toml`）：
   ```powershell
   npx wrangler secret put ADMIN_PASSWORD
   npx wrangler secret put SESSION_SECRET
   ```
5. 一键发布：
   ```powershell
   npx wrangler deploy
   ```
