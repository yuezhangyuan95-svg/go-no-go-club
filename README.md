# GO/NO-GO Club — 数据室尽调评测演示（展示页 + 案例资料包 + deald CLI）

面向 AI Agent 的尽职调查评测基准的演示项目：单文件展示页、一份真实可下载的合成脱敏案例资料包 `agentdeal-platform` v1，以及可离线/远程跑通「拉取 → 验签 → 分析 → 提交 → 证据回查」全流程的 `deald` CLI。

> 研究评测演示，不构成投资建议；案例为合成脱敏数据（synthetic / L2）。

## 仓库内容

| 路径 | 说明 |
|---|---|
| `index.html` | 单文件展示页（中英双语，字体/图片/资料包全部内嵌，双击可开） |
| `download/agentdeal-platform-v1.zip` | 案例资料包（16 个文件，sha256 `4c904c8e…12a8`） |
| `case-package/agentdeal-platform-v1/` | 资料包源目录（manifest、AGENT.md、RUBRIC.md、脱敏方案、schema、docs/、data/） |
| `cli/` | `deald` CLI（零依赖 Node 18+，`bin/deald.js`） |
| `examples/sample-verdict.json` | 示例提交物（68 分 / WATCH，6 条引用：4 verified · 1 fuzzy · 1 unverified） |
| `registry.json` | 远端拉取用的包索引（CLI 默认读取它在 `main` 分支的 raw 地址） |
| `assets/` | 页面用图与字体源文件（The Met CC0 两件文物，见 `assets/credits.json`） |
| `Release pkg-v1` | 资料包 zip 的公开下载资产：`releases/download/pkg-v1/agentdeal-platform-v1.zip` |

## 另一台电脑：拉取并跑完整流程

前置：Node.js 18 或更高版本（无需其他依赖、无需账号）。

```bash
# 1. 获取 CLI（二选一）
git clone https://github.com/yuezhangyuan95-svg/go-no-go-club.git
cd go-no-go-club
#    （可选）把 deald 装进 PATH：
cd cli && npm link && cd ..
#    （或者不装，后续命令用 node cli/bin/deald.js 代替 deald）

# 2. 拉取资料包：自动找本地包；找不到就从 registry 下载 GitHub Release 资产
deald pull agentdeal-platform
#    → 下载 zip → 校验 registry sha256 → 验 ed25519 签名 → 校验每个文件哈希 → 解包到 ~/deals/agentdeal-platform

# 3. 拿到给 Agent 的任务提示词
deald prompt ~/deals/agentdeal-platform

# 4. 提交一份 verdict（用自带示例，或让 Agent 按 AGENT.md 写出 verdict.json）
deald submit ~/deals/agentdeal-platform --verdict examples/sample-verdict.json
#    → schema 校验 · 权重 60/40 复算（given 68 · recomputed 68.4）· 证据回查
#    → VERIFIED with warnings（6 citations · 4 verified · 1 fuzzy · 1 unverified）
```

常用补充命令：

```bash
deald verify download/agentdeal-platform-v1.zip   # 只校验，不解包；也支持目录和 https URL
deald list                                        # 列出 ~/deals 已拉取的案例与本地可用包
deald submit <dir> --verdict <file> --dry-run     # 试跑不落盘
deald submit <dir> --verdict <file> --json        # 机器可读输出
deald pull agentdeal-platform --force             # 覆盖已被修改的本地目录
deald pull agentdeal-platform --from <zip|dir|url>
```

### 只拿到 `cli/` 目录也能拉取

`deald pull` 找不到本地包时会读取：

`https://raw.githubusercontent.com/yuezhangyuan95-svg/go-no-go-club/main/registry.json`

按其中的条目下载 `https://github.com/yuezhangyuan95-svg/go-no-go-club/releases/download/pkg-v1/agentdeal-platform-v1.zip`，再做 sha256、签名与逐文件哈希校验后解包。可用环境变量 `DEALD_REGISTRY=<url>` 指向自建 registry。

### 关于网络代理

若所在网络访问 GitHub 需要代理：Node 24+ 设置 `HTTPS_PROXY=http://127.0.0.1:7890` 与 `NODE_USE_ENV_PROXY=1`；也可以用 `deald pull agentdeal-platform --from <本地zip路径>` 完全离线拉取。

## 校验信息

- 包 zip sha256：`4c904c8e6ded0df92782c44292b030be0f20e3f139bcc74c94bb4944a2a212a8`（23,040 字节）
- manifest sha256：`32af496393a159b3b55afb0d75fa14bf114a68a093f32c3511f085702ba990d7`
- 签名：ed25519 · key_id `club-demo-2026`（演示密钥；私钥不随仓库分发，CLI 只内置公钥）
- 案例：`agentdeal-platform` · v1 · synthetic · solicitation none · 脱敏 L2 · audit `audit-2026-12-14-01`

## 展示页

直接打开 `index.html` 即可（“How it works” 区块的 Download 按钮内嵌了同一份 zip）。当前未启用 GitHub Pages。

## 说明与边界

- CLI 为离线演示版：没有服务端、账号登录、邀请码、评审任务分配和排行榜；`whoami` 会显示 offline demo mode。
- 资料包内容由 AgentDeal 架构资产包（2026-12-14 快照）改写为英文合成脱敏案例。
- 配图：“Account Book Ledger”（John Carlin, 1835–56）与 “Stamp seal”（Hittite maker, ca. 17th–16th century BCE），公有领域 CC0，The Metropolitan Museum of Art，详见 `assets/credits.json`。
