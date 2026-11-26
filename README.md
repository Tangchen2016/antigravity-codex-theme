<div align="center">

<h1>antigravity-codex-theme</h1>

<p><strong>Google Antigravity 的 Codex 桌面端昼夜主题、中文界面、原生设置面板与实时会话统计插件</strong></p>

<p>
  <a href="#一键安装">一键安装</a> ·
  <a href="#按需安装">按需安装</a> ·
  <a href="#功能详解">功能详解</a> ·
  <a href="#自定义与卸载">自定义与卸载</a> ·
  <a href="#致谢与协议">致谢与协议</a> ·
  <a href="#english-overview">English</a>
</p>

<p>
  不修改安装包，通过本地 CDP 实时注入 Codex 工作台昼夜主题、中文界面、嵌入式设置面板与四态用量统计。<br>
  38 个独立模块，一行命令自动安装并校验，支持 <code>--only</code> 按需组合、面板内检查更新与自由定制。
</p>

<p>
  <a href="https://github.com/Tangchen2016/antigravity-codex-theme/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/Tangchen2016/antigravity-codex-theme/ci.yml?branch=main&label=CI&labelColor=363636&logo=githubactions&logoColor=white" alt="CI"></a>
  <img src="https://img.shields.io/static/v1?label=Antigravity&message=2.30.x%20~%202.35.1%2B&color=2B7FFF&labelColor=363636" alt="Antigravity 2.30.x ~ 2.35.1+">
  <img src="https://img.shields.io/static/v1?label=Node.js&message=%3E%3D%2022.13.0&color=339933&labelColor=363636&logo=nodedotjs&logoColor=white" alt="Node.js >= 22.13.0">
  <img src="https://img.shields.io/static/v1?label=platform&message=macOS%20%C2%B7%20Windows%20%C2%B7%20Linux&color=4B5563&labelColor=363636" alt="macOS · Windows · Linux">
  <img src="https://img.shields.io/static/v1?label=version&message=v1.3.4&color=2B7FFF&labelColor=363636" alt="version v1.3.4">
  <a href="LICENSE"><img src="https://img.shields.io/static/v1?label=license&message=MIT&color=10B981&labelColor=363636" alt="MIT License"></a>
</p>

<p>
  <a href="#一键安装"><img src="https://img.shields.io/static/v1?label=ONE-LINE%20INSTALL&message=curl%20%7C%20irm%20%7C%20npx&color=2B7FFF&style=for-the-badge&labelColor=181818&logo=gnubash&logoColor=white" alt="One-line Install"></a>
  <a href="#ai-一键安装"><img src="https://img.shields.io/static/v1?label=AI%20ONE-CLICK&message=SKILL.md&color=0D9488&style=for-the-badge&labelColor=181818&logo=googlegemini&logoColor=white" alt="AI One-Click Install"></a>
  <a href="#按需安装"><img src="https://img.shields.io/static/v1?label=SELECTIVE%20INSTALL&message=--only&color=6366F1&style=for-the-badge&labelColor=181818&logo=codesandbox&logoColor=white" alt="Selective Install"></a>
</p>

</div>

https://github.com/user-attachments/assets/749990f3-f2ce-48e7-8f66-3d7c88a7d49d

![Codex 浅色与深色模式对比](assets/light-dark-themes.png)

| 模块 | 核心能力 | 启用方式 |
| :--- | :--- | :--- |
| **Codex 桌面端昼夜主题** | 纯白浅色 (`codex-pure-white`) 与中性炭灰深色 (`codex-dark`)，含 48px 导航栏、分弧额度环、推理滑块与 Sidecars 校准 | 默认开启 |
| **原生设置面板与更新** | 直接嵌入 **设置 → Codex 主题**，可视化管理开关、模型档位、`sshHosts`、手动刷新与 **检查并直接更新** | 默认内置 |
| **会话状态与用量统计** | 紧凑圆形上下文进度环 + 一/二级 Bento 详情面板 + 每轮悬浮详情卡，支持多窗格分屏独立统计与可选 **SSH Remote** | 默认开启（SSH 可选） |
| **中文界面汉化** | `1,940+` 词条与拆分文本节点/额度横幅动态汉化，`WeakMap` 原地替换，不影响 React 交互，保留英文模型名 | 默认开启 |
| **输入框下一句预测** | 回复结束后在空输入框显示 Ghost Text，按 `Tab` / `→` 补全，内置 `agy models` 二级级联模型选择 | **默认关闭**（按需开启） |

## 一键安装

> **前置要求**：**Node.js >= 22.13.0**（见 [package.json](package.json)）与 Google Antigravity（`2.30.x` ~ `2.35.1+`）。
> 安装器会自动部署到 `~/.gemini/antigravity/codex-theme`、注册后台自启服务并完成文件完整性与实时注入校验，**不修改应用安装包**。

**macOS / Linux**

```bash
curl -fsSL https://raw.githubusercontent.com/Tangchen2016/antigravity-codex-theme/main/install.sh | bash
```

**Windows (PowerShell)**

```powershell
irm https://raw.githubusercontent.com/Tangchen2016/antigravity-codex-theme/main/install.ps1 | iex
```

**跨平台 `npx`（已安装 Node.js 时任意系统通用）**

```bash
npx -y github:Tangchen2016/antigravity-codex-theme
```

> 若安装时 Antigravity 已在未开启调试端口的状态下运行，按终端提示重启一次 Antigravity，或在外部终端执行 `node ~/.gemini/antigravity/codex-theme/install.mjs relaunch` 即可立即挂载生效。

### AI 一键安装

将下面这段提示词直接发给 Antigravity、Claude Code、Codex 或 Cursor：

> 请读取 `https://github.com/Tangchen2016/antigravity-codex-theme.git`（参考仓库内 `SKILL.md`），使用 `npx -y github:Tangchen2016/antigravity-codex-theme --json`（或按 `SKILL.md` 稀疏拉取核心文件后运行 `node install.mjs install --json`；如只需部分功能可追加 `--only`）完成安装并向我汇报校验与注入状态。

### 按需安装

通过 `--only` 从 `theme`、`i18n`、`metrics`、`fixes`（默认开启）以及 `suggest`（默认关闭）中自由组合：

```bash
# macOS / Linux：仅启用中文界面与实时统计，保留 Antigravity 原生配色
curl -fsSL https://raw.githubusercontent.com/Tangchen2016/antigravity-codex-theme/main/install.sh | bash -s -- --only i18n,metrics

# 或使用 npx
npx -y github:Tangchen2016/antigravity-codex-theme --only i18n,metrics
```

```powershell
# Windows PowerShell：通过环境变量传入参数
$env:AG_CODEX_ARGS="--only i18n,metrics"; irm https://raw.githubusercontent.com/Tangchen2016/antigravity-codex-theme/main/install.ps1 | iex
```

<details>
<summary>查看模块列表、手动 git clone 安装与 Antigravity 2.33.0+ 调试端口说明</summary>

| 模块 | 说明 |
| :--- | :--- |
| `theme` | Codex 浅色 (`codex-pure-white`) 与深色 (`codex-dark`) 昼夜主题 |
| `i18n` | 中文界面本地化（`1,940+` 条词条，`WeakMap` 原地更新，支持拆分文本节点） |
| `metrics` | 实时会话状态指示、紧凑上下文进度环、一/二级用量面板与每轮尾部统计（含旁路提问、多窗格分屏与可选 SSH Remote） |
| `fixes` | 48px 左侧导航栏与分弧额度环、双击 `Esc` 停止生成、分屏拖拽线、设置弹窗路由死锁修复与 `Cmd/Ctrl + -/=/0` 缩放快捷键 |
| `suggest` | 输入框下一句预测（Ghost Text + `Tab` / `→` 补全，默认关闭） |

**手动 `git clone` / 稀疏拉取安装：**

```bash
git clone --depth=1 --filter=blob:none --sparse https://github.com/Tangchen2016/antigravity-codex-theme.git
cd antigravity-codex-theme
git sparse-checkout set core user
node install.mjs
```

也可通过 `node install.mjs sparse-paths --only theme,metrics` 查询任意模块组合的精确文件清单（配合 `git sparse-checkout set --no-cone` 与 `--minimal` 使用）。

**Antigravity `2.33.0+` 调试端口与各平台验证说明：**

- **实机与 CI 验证**：覆盖 macOS `LaunchAgent`、Windows `schtasks` / VBS / 注册表与 `.lnk` 参数配置、Linux `systemd --user` 与 `.desktop` 启动项；GitHub Actions CI 在 `ubuntu-latest` 上持续执行 `npm run check` 与 `npm test`。
- **Antigravity `2.33.0+` 适配**：新版本默认关闭本地 `DevToolsActivePort`，需携带 `--remote-debugging-port=0` 启动。macOS 默认采用单图标模式，后台服务仅在冷启动前 `12s`（自动更新重启时 `25s`）内补参接力重启，不中断运行中的会话；Windows 与 Linux 自动为快捷方式或 `.desktop` 追加参数，并兼容写入 `~/.antigravity/argv.json`。

</details>

<details>
<summary>查看常用运维、更新、回滚与测试命令</summary>

以下命令在已安装后均可通过 `node ~/.gemini/antigravity/codex-theme/install.mjs <子命令>` 执行（Windows 为 `%USERPROFILE%\.gemini\antigravity\codex-theme\install.mjs`）：

| 命令 | 用途 |
| :--- | :--- |
| `node install.mjs [install] [--channel auto\|stable\|insiders] [--only <features>] [--minimal] [--with-launcher] [--sync-user] [--json]` | 部署或更新插件并注册后台自启服务（`install` 可省略） |
| `node install.mjs update [--check] [--ref <branch\|tag>]` | 检查 GitHub 更新并直接升级（校验 SHA-256、自动备份 `core.prev/`，保留 `user/`） |
| `node install.mjs relaunch [--channel auto\|stable\|insiders] [--force]` | 携带 `--remote-debugging-port=0` 重启 Antigravity 并校验注入（含 15s 活跃会话保护） |
| `node --disable-warning=ExperimentalWarning install.mjs doctor` | 输出完整的 Node 版本、CDP 状态、`core/manifest.json` 哈希及页面挂载诊断 JSON |
| `node --disable-warning=ExperimentalWarning install.mjs verify [--safe-mode]` | 单次注入并校验；`--safe-mode` 跳过 `user/` 自定义脚本以便排障 |
| `node install.mjs sparse-paths --only <features>` | 输出指定模块组合的文件路径清单 |
| `node install.mjs rollback` | 回滚至上一份备份的 `core/` 版本 |
| `node install.mjs uninstall` | 停止服务、清理自启项与启动参数，恢复英文界面与原生样式 |
| `npm run check` / `npm test` | 校验全部 `.mjs` 与拼接后的前端脚本语法，运行 72 项 `node:test` 单元测试 |

</details>

## 功能详解

### Codex 桌面端工作台、侧边栏与模型选择器

- **昼夜双主题校准**：
  - **浅色 (`codex-pure-white`)**：`#FFFFFF` 主画布、`#F7F7F8` 侧边栏与输入外托盘、`#EAEAEB` 选中项、`#0275FF` 主按钮与 `#FFFFFF` 内层输入卡片，搭配同心圆角与扁平提示气泡。
  - **深色 (`codex-dark`)**：中性炭灰方案，包含 `#1B1B1E` 主画布与外托盘、`#141416` 侧边栏、`#26262A` 选中项、`#242428` 输入卡片与 `#3B82F6` 主按钮；同步优化 `Sidecars` 视图与空状态卡片样式。
- **48px 左侧导航栏与账号菜单**：紧凑 48px 窄轨导航、按日期分组的侧边栏会话列表、内联搜索过滤、分弧账号额度环与带退出登录入口的账号菜单。
- **两段式推理滑块与精简模型列表**：支持 2 级与 3 级 Orchestrator 模型菜单，提供 Codex 风格两段式推理强度滑块与中文推理档位标签，同时保持原始英文模型名称完整可辨。
- **交互与窗口实用修复**：支持**双击 `Esc` 停止当前生成**、可见的多窗格分屏拖拽分隔线、设置弹窗路由死锁修复，以及 macOS (`Cmd + -/=/0`) / Windows & Linux (`Ctrl + -/=/0`) 界面缩放快捷键。

### 嵌入式设置面板与一键更新

在 Antigravity 原生设置弹窗的侧边栏（`内置浏览器` 下方）直接嵌入 **Codex 主题** 页签，日常切换无需手改 JSON：

- **可视化控制全部模块**：分组管理核心模块（昼夜主题 / 中文汉化 / 实时统计）、可选增强（输入预测与 `agy models` 二级级联模型选择器、SSH Remote 与 `sshHosts` 主机标签）及状态栏密度与缓存口径；关闭汉化后设置页也会同步切回英文。
- **头部快捷栏**：标题旁内置 **手动刷新 (`↻`)** 按钮，一键强制重建并热重载当前窗口；右上角直达 GitHub 仓库与反馈入口。
- **检查与直接更新**：底部 **版本与更新** 卡片支持一键检查 GitHub 新版本或 `main` 差异；点击 **立即更新** 后自动校验文件完整性、备份 `core.prev/` 与 `backups/`、保留 `user/` 个人配置，并在后台平滑重启热重载，无需重启 Antigravity。

![原生嵌入式 Codex 主题设置面板与二级模型选择器](assets/settings-panel.png)

### 输入框下一句预测（可选）

回复结束后根据当前对话上下文预测下一句指令，以幽灵灰字（Ghost Text）显示在空输入框中：

- **默认关闭，零额外消耗**：未开启时不启动后台 `agy` 进程、不消耗模型额度；可在 **设置 → Codex 主题** 随时开关（或安装时通过 `--only suggest` 启用），关闭后立即终止后台进程。
- **快捷补全与模型分级**：按 `Tab`、`→` 或点击 `Tab` 角标直接填入，开始输入或按 `Esc` 隐藏；支持在设置面板中按基础模型与 `Thinking effort` 档位自由切换预测模型（默认推荐 `Gemini 3.8 Flash Low`）。

![输入框下一句预测 Ghost Text 与 Tab 补全](assets/prompt-suggestions.png)

### 实时会话状态与用量统计

输入框底部工具栏嵌入状态圆点与实时指标（紧凑模式默认展示极简圆形上下文进度环与指标摘要，悬停即可预览一级 Bento 面板，点击逐级展开或固定）：

| 会话状态 | 圆点样式 | 触发条件 |
| :--- | :--- | :--- |
| 就绪 | **蓝色常亮** | 连接正常且空闲；主动取消生成后立即恢复 |
| 执行中 | **蓝色闪烁** | 模型流式输出、`/compact` 压缩或工具调用进行中 |
| 等待或重试 | **黄色脉冲** | 首字/单步等待 `>= 60s`（如跨模型 `/compact` 重算 KV 缓存）、模型自动重试或建连耗时 `3s ~ 11s` |
| 连接或执行异常 | **红色脉冲** | 网络离线、建连超时 `>= 12s`、API/步骤报错（不含主动取消）或后台心跳超时 `>= 90s` |

![会话状态：就绪、执行中、等待或重试、连接或执行异常](assets/led-status-states.png)

- **一/二级用量面板与上下文预警**：一级面板展示生成速度（含端到端均值）、上下文占比与剩余容量、累计缓存命中率及分段进度条；再次点击或点「展开明细」进入二级面板，补充首字延迟（TTFT）、思考/正文输出拆分、本轮多步汇总与会话累计用量。上下文达到 `>= 75%` 黄色预警、`>= 90%` 红色提醒，`/compact` 期间实时显示压缩提示与完成后的摘要体积。

![一级概览、二级详情、上下文预警及每轮对话尾部统计](assets/telemetry-bento-panels.png)

- **多窗格分屏与自适应布局**：支持原生多窗格平铺独立挂载各自会话统计，新建对话首页自动隔离侧边栏历史 ID；提供 `compact`（默认紧凑，宽屏内嵌工具栏、窄屏自动换至底部居中行）与 `detailed`（固定底部独立行，完整呈现 `TTFT`、精确上下文与 `Out`）两种布局。

![状态栏三种自适应布局](assets/telemetry-layouts.png)

- **每轮对话尾部统计**：每轮回复操作栏左侧附带当轮摘要，悬停即可弹出详情卡，展示步数、上下文占比、思考与正文/工具拆分、新增与读缓存输入及流式/总耗时。

![每轮对话尾部统计与悬浮详情卡](assets/turn-hover-card.png)

#### SSH Remote 远端只读统计

连接远端开发机时，可在 **设置 → Codex 主题** 中开启 **SSH Remote 远端只读统计** 并添加主机别名（默认关闭，不扫描 `~/.ssh/config`）。后台通过单条常驻 `ssh` 会话执行 `~/.gemini/antigravity/codex-theme-remote/metrics_reader.py --serve`（纯明文只读脚本，无 `base64`/`exec`/`-c`，企业 HIDS 友好）以 `sqlite3` `mode=ro` 读取最新 WAL，**在远端剥离全部正文、Prompt 与 Checkpoint 文本**，仅回传脱敏数值元数据并在本地纯内存解析，不调用 `scp`，不在本地拷贝或残留任何 `.db` 文件。

<details>
<summary>查看 SSH Remote 手动配置示例（user/config.json）</summary>

前置要求远端具备 `python3` 且本地可无密码 SSH 登录：

```json
{
  "modules": {
    "sshRemote": true
  },
  "sshHosts": ["node032"]
}
```

</details>

### 中文界面汉化

内置 `1,940+` 条词条，覆盖 Antigravity `2.30.x` ~ `2.35.1+` 的设置面板（含 Orchestrator 设置、输入框发送快捷键与沙箱权限）、菜单、权限选项、侧边栏、旁路提问、插件管理、工具审批状态，以及**模型额度耗尽与 AI 点数不足的动态时间/点数拼接提示**（自动保留英文模型名与思考档位）。采用 `WeakMap` 原地更新文本节点并兼容 React 拆分文本叶子节点，不破坏交互绑定；可通过 [user/i18n.override.json](user/i18n.override.json) 覆盖词条，或在设置面板一键关闭恢复英文。

## 自定义与卸载

### 日常配置与高级定制（`user/`）

日常模块开关、模型切换、主机白名单和状态栏偏好推荐直接在 **设置 → Codex 主题** 中修改，保存后实时写入 `~/.gemini/antigravity/codex-theme/user/config.json` 并热重载生效，升级插件时不会覆盖 `user/` 目录。

<details>
<summary>查看 user/ 目录与 config.json 高级字段说明</summary>

- [user/config.json](user/config.json)
  - `preset`：`"codex-pure-white"` 或 `"codex-dark"`
  - `themeVars`：按需覆盖 `--background`、`--sidebar`、`--primary`、`--ag-composer-*`、`--ag-dark-*` 等 CSS 变量
  - `telemetryLayout`：`"compact"`（默认）或 `"detailed"`
  - `telemetryCacheMode`：`"session"`（会话累计命中率）或 `"step"`（单步命中率）
  - `modules`：独立控制 `theme`、`i18n`、`metrics`、`sshRemote`、`promptSuggestions`、`deadlockHealer`、`zoomShortcuts`、`cdpAutoRelaunch`、`customCss`、`customJs`
  - `promptSuggestionModel`：输入框预测模型 ID（默认 `"gemini-3.8-flash-low"`）
  - `sshHosts`：显式允许探测的远端 SSH 主机列表（如 `["node032"]`）
- [user/i18n.override.json](user/i18n.override.json)：追加或覆盖翻译词条。
- [user/custom.css](user/custom.css) 与 [user/custom.js](user/custom.js)：注入自定义样式与脚本钩子，热重载时自动清理旧副作用。

</details>

### 源码定制（`core/`）

核心代码拆分为 38 个独立模块，配套 72 项 `node:test` 单元测试：

| 定制方向 | 对应文件 |
| :--- | :--- |
| 昼夜主题配色与布局 | [core/styles/00-base.css](core/styles/00-base.css)、[10-light-codex.css](core/styles/10-light-codex.css)、[20-dark-codex.css](core/styles/20-dark-codex.css) |
| 侧边栏导航、悬停与额度环 | [core/runtime/15-sidebar-rail.js](core/runtime/15-sidebar-rail.js)、[05-sidebar-hover.css](core/styles/05-sidebar-hover.css)、[account-quota.mjs](core/daemon/account-quota.mjs) |
| 原生设置面板与自更新 | [core/runtime/75-settings-ui.js](core/runtime/75-settings-ui.js)、[45-settings-ui.css](core/styles/45-settings-ui.css)、[updater.mjs](core/daemon/updater.mjs) |
| 状态机、上下文环与用量面板 | [core/runtime/40-status-machine.js](core/runtime/40-status-machine.js)、[50-telemetry-ui.js](core/runtime/50-telemetry-ui.js)、[30-telemetry.css](core/styles/30-telemetry.css) |
| 交互守卫、双击 Esc 与模型同步 | [core/runtime/10-guards.js](core/runtime/10-guards.js)、[20-theme-sync.js](core/runtime/20-theme-sync.js) |
| 输入预测与模型解析 | [core/daemon/prompt-suggest.mjs](core/daemon/prompt-suggest.mjs)、[70-prompt-suggestions.js](core/runtime/70-prompt-suggestions.js) |
| 词典与按需分组 | [core/i18n.json](core/i18n.json)、[60-i18n-engine.js](core/runtime/60-i18n-engine.js)、[features.mjs](core/installer/features.mjs) |

修改 `core/` 后运行以下命令即可重建哈希清单、跑完校验与测试并部署至本机：

```bash
node install.mjs build-manifest && npm run check && npm test && node install.mjs
```

<details>
<summary>查看仓库目录结构</summary>

```text
antigravity-codex-theme/
├── assets/                     # README 展示图
├── core/
│   ├── daemon/                 # 后台同步服务（热加载 / Protobuf / 账号额度 / 渲染 / SQLite / SSH Remote / 下一句预测 / 自更新 / CDP / 2.33.0 接力）
│   ├── runtime/                # 按序注入的前端脚本（生命周期 / 额度桥 / 守卫 / 侧边导航 / 明暗与模型同步 / 状态机 / 统计界面 / 汉化 / 输入预测 / 设置面板）
│   ├── styles/                 # 样式模块（基础 / 侧边栏悬停 / 浅色 / 深色 / 状态与统计 / 输入预测 / 设置面板）
│   ├── installer/              # 模块分组 / Manifest 校验打包 / 环境探测 / 跨平台自启与 CDP 管理
│   ├── daemon.mjs              # 后台服务入口
│   ├── shared.mjs              # 公共工具函数
│   ├── i18n.json               # 1,940+ 界面词典
│   └── manifest.json           # core/ 文件完整性哈希清单
├── tests/                      # 72 项 node:test 单元测试
├── user/                       # 个人配置与热重载目录
├── install.mjs                 # 跨平台安装、更新、重启与运维 CLI（支持 npx）
├── install.sh                  # macOS / Linux 一行安装脚本
├── install.ps1                 # Windows PowerShell 一行安装脚本
├── SKILL.md                    # AI Agent 操作指南
└── LICENSE                     # MIT License
```

</details>

### 卸载与保留

执行一键卸载（或已安装目录下的 `node ~/.gemini/antigravity/codex-theme/install.mjs uninstall`）：

```bash
# macOS / Linux
curl -fsSL https://raw.githubusercontent.com/Tangchen2016/antigravity-codex-theme/main/install.sh | bash -s -- uninstall
```

```powershell
# Windows PowerShell
$env:AG_CODEX_ARGS="uninstall"; irm https://raw.githubusercontent.com/Tangchen2016/antigravity-codex-theme/main/install.ps1 | iex
```

- **移除与还原**：停止后台进程，清理系统自启项（macOS `LaunchAgent`、Linux `systemd --user`、Windows 计划任务/启动脚本）及托管的 CDP 启动参数，将当前窗口恢复为默认英文界面与原生样式。
- **默认保留**：保留 `~/.gemini/antigravity/codex-theme/user/` 个人配置、`backups/` 与 `core.prev/` 备份，以及 `~/.antigravity/argv.json` 中的 `"remote-debugging-port"` 字段；如需彻底清除，手动删除即可。

## 致谢与协议

本仓库基于上游项目 [nkjDSLcvanv/antigravity-codex-theme](https://github.com/nkjDSLcvanv/antigravity-codex-theme)（MIT）继续演进，感谢原作者及以下社区贡献者：

- [@isdou](https://github.com/isdou)（[PR #1](https://github.com/nkjDSLcvanv/antigravity-codex-theme/pull/1)）：贡献输入框下一句预测（Ghost Text + `Tab` / `→` 补全）
- [@xiaoxiami-zyx](https://github.com/xiaoxiami-zyx)（[PR #3](https://github.com/nkjDSLcvanv/antigravity-codex-theme/pull/3)）：贡献 SSH Remote 远端只读统计元数据提取与纯内存解析
- [@chunbin1](https://github.com/chunbin1)（[PR #6](https://github.com/nkjDSLcvanv/antigravity-codex-theme/pull/6)）：贡献冷启动目标退避重试机制，修复主窗口附着失败导致的心跳超时

上游项目早期调研 Antigravity 的 CDP 运行时注入、`WeakMap` 原地文本替换、SQLite 增量读取及 `2.33.0` `--remote-debugging-port=0` 启动接力方案时参考了 [Anarcadia/chuanban-antigravity-theme-patch](https://github.com/Anarcadia/chuanban-antigravity-theme-patch)（MIT），在此一并致谢。

基于 [MIT License](LICENSE) 开源，欢迎 Fork 与定制。

## English Overview

`antigravity-codex-theme` brings Codex Desktop light and dark themes, Chinese UI localization, an embedded native Settings panel, and live session telemetry to Google Antigravity (`2.30.x` – `2.35.1+`) without modifying the application bundle. Built as 38 independent modules under `core/` with 72 `node:test` unit tests (requires Node.js `>= 22.13.0`, verified on macOS, Windows, and Linux desktops).

- **One-Line Install**: Run `curl -fsSL https://raw.githubusercontent.com/Tangchen2016/antigravity-codex-theme/main/install.sh | bash` (macOS/Linux), `irm https://raw.githubusercontent.com/Tangchen2016/antigravity-codex-theme/main/install.ps1 | iex` (Windows PowerShell), or `npx -y github:Tangchen2016/antigravity-codex-theme` — automatic integrity and live-injection verification included.
- **Codex Desktop Calibration**: Pure white (`codex-pure-white`) and charcoal dark (`codex-dark`) surfaces, 48px left navigation rail, date-grouped sidebar, split-arc quota ring, two-stage reasoning-effort slider, visible tiling splitters, and double-`Esc` stop generation.
- **Embedded Settings Panel & Self-Updater**: Mounts directly under **Settings → Codex Theme** to toggle modules, select prompt-suggestion models via a 2-level `agy models` menu, edit `sshHosts`, trigger manual hot-reloads, and check/apply in-panel updates with SHA-256 verification and `core.prev/` rollback backups.
- **Live Session Status & Telemetry**: Compact circular context progress ring + expandable L1/L2 Bento panels, per-turn hover breakdown cards, multi-pane tiling telemetry, and opt-in read-only SSH Remote sessions (zero local `.db` copy).
- **Chinese Localization & Opt-In Prompt Suggestions**: `1,940+` `WeakMap` in-place UI translations (including split text-node leaves and dynamic quota/AI Credits banners), plus opt-in Ghost Text + `Tab` prompt suggestions (`--only suggest`, off by default).

Based on [nkjDSLcvanv/antigravity-codex-theme](https://github.com/nkjDSLcvanv/antigravity-codex-theme) (MIT), with thanks to [@isdou](https://github.com/isdou), [@xiaoxiami-zyx](https://github.com/xiaoxiami-zyx), [@chunbin1](https://github.com/chunbin1), and [Anarcadia/chuanban-antigravity-theme-patch](https://github.com/Anarcadia/chuanban-antigravity-theme-patch) (MIT). Licensed under the [MIT License](LICENSE).
