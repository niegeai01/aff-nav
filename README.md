# NieGe Meta AFF Navigation（aff-nav）

基于 **Cloudflare Pages (`public/` + `functions/`) + Cloudflare KV (JSON)** 构建的瑞士国际主义风格（Swiss Style）AFF 导航站，同时支持**完全前后端分离部署**（方便跨 Cloudflare 账号绑定自定义域名，且 GitHub 推送更新后永不覆盖控制台手动绑定的 KV 与机密变量）。

## 核心特性

- **瑞士国际主义设计（`002-swiss-style`）**：纸白 `#F5F4F0` / 墨黑 `#111111` / 瑞士红 `#E30613`（支持切换深色夜幕主题），直角网格秩序、左齐右不齐排版，本站 Favicon 采用 `niege.app` 图标，站点图标通过 `https://a.favicon.im/<域名>` 获取并带首字母兜底。
- **分类差异化展示**：
  - `AI中转站`：完整卡片（福利框、支持模型/特性、AFF 入口、推广码一键复制、折叠规则与额度摘要），预置 **OmniAi**、**星驰API公益站**、**贾维斯公益站**、**Hiyo Free**。
  - `论坛站点` / `VPS` / `免费域名` / `其他`：清爽紧凑卡片展示，已写入 **女仆论坛**、**烧饼论坛**、**NodeLoc**、**SEUS Community**、**IDC Flare**。
- **论坛「捐赠邀请」与审核机制**：前台支持坛友提交闲置邀请码/邀请链接，后台 `/admin/`「捐赠审核」页审核通过后自动展示到对应论坛卡片及社区捐赠池。
- **持久稳定的部署架构**：移除会覆写控制台绑定的根目录 `wrangler.toml`，使用 Pages 控制台管理 KV 与环境变量，GitHub 每次推送不会重置任何绑定。

## 目录结构

```text
aff-nav/
├── data/seed.json              # 初始 JSON 种子数据
├── functions/
│   ├── _lib/handler.js         # 核心后端 API（KV 读写、CORS、Cookie/Bearer 鉴权、捐赠审核）
│   ├── api/[[path]].js         # Cloudflare Pages Functions API 路由
│   └── go/[id].js              # AFF 302 跳转与点击计数
├── public/
│   ├── index.html              # 前台导航主页
│   ├── admin/index.html        # 后台管理页面
│   └── assets/                 # config.js（分离 API 配置）、style.css、app.js、admin.js
├── src/worker.js               # 独立 API Worker 入口（用于纯前后端分离时单独部署后端）
├── wrangler.api.example.toml   # 独立 API Worker 部署配置模板（含 keep_vars = true）
├── .dev.vars.example           # 本地开发环境变量模板
└── package.json
```

## 本地开发运行

1. 确认存在 `.dev.vars`（可由 `.dev.vars.example` 复制）：
   ```powershell
   cd aff-nav
   Copy-Item .dev.vars.example .dev.vars
   ```
2. 启动 Cloudflare Pages 本地开发服务（自动模拟 `NAV_KV`）：
   ```powershell
   npx wrangler pages dev public --kv NAV_KV --port 8788
   ```
   - 前台：`http://127.0.0.1:8788/`
   - 后台：`http://127.0.0.1:8788/admin/`

## 部署方式

### 方式一：Cloudflare Pages 导入 GitHub 一键部署（推荐，永不掉 KV 与变量）

1. 在 Cloudflare 控制台进入 **Workers & Pages → Create → Pages → Connect to Git**，选择本 GitHub 仓库：
   - **Framework preset**：`None`
   - **Build command**：留空
   - **Build output directory**：`public`
2. 首次部署完成后，进入该 Pages 项目的 **Settings**：
   - **Bindings → Add → KV namespace**：Variable name 填 `NAV_KV`，关联一个新建的 KV 命名空间。
   - **Environment variables → Add**：添加 `ADMIN_PASSWORD`（建议 Encrypt 加密）和 `SESSION_SECRET`。
   - **Custom domains**：绑定你任意的自定义域名。
3. 保存后点击 **Retry deployment** 生效一次即可；**此后每次推送 GitHub，绑定的 `NAV_KV`、机密变量与域名均永久保留。**

### 方式二：纯前后端分离（跨账号绑定域名）

1. **后端**：在 A 账号使用 `wrangler.api.example.toml` 复制为 `wrangler.api.toml` 部署独立 Worker（或直接使用 A 账号的 Pages 项目只部署后端），绑定 `NAV_KV`、`ADMIN_PASSWORD`、`SESSION_SECRET`，并配置 `CORS_ORIGINS`（如 `https://your-frontend-domain.com`）。
2. **前端**：修改 `public/assets/config.js` 中的 `API_BASE` 为 A 账号的后端地址，然后把 `public/` 部署到 B 账号的 Cloudflare Pages / 静态托管空间并绑定 B 账号域名即可。
