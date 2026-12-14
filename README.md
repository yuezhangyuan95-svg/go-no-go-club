# GO/NO-GO Club — 数据室尽调评测演示（展示页 + 案例资料包 + deald CLI）

面向 AI Agent / 团队的尽职调查评测演示：单文件展示页、一份独立虚构公司的合成脱敏案例资料包 `bramwell-cold-chain` v1，以及 `deald` CLI。

**流程定位**：平台只出题和判分——提供素材（签名资料包）与公开规则（交付合同、rubric、schema）。用哪个 Agent、怎么分析、迭代多少轮，全部由参赛团队自己决定；`deald submit` 是团队认可结果后的最终提交。

> 研究评测演示，不构成投资建议；案例为合成脱敏数据（synthetic / L2），公司、人物、客户均为虚构。

## 仓库内容

| 路径 | 说明 |
|---|---|
| `index.html` | 单文件展示页（中英双语，字体/图片/资料包全部内嵌，双击可开） |
| `download/bramwell-cold-chain-v1.zip` | 案例资料包（18 个文件，sha256 `6dfb941c…4a4c`） |
| `case-package/bramwell-cold-chain-v1/` | 资料包源目录（manifest、TASK.md、RUBRIC.md、脱敏方案、schema、docs/ 6 篇、data/ 5 份） |
| `cli/` | `deald` CLI 0.3.0（零依赖 Node 18+，`bin/deald.js`） |
| `examples/sample-verdict.json` | 示例提交物（仅演示格式：65 分 / WATCH，4 verified · 1 fuzzy · 1 unverified） |
| `registry.json` | 远端拉取用的包索引（CLI 默认读取它在 `main` 分支的 raw 地址） |
| `assets/` | 页面用图与字体源文件（The Met CC0 两件文物，见 `assets/credits.json`） |
| Release `pkg-v1` | 资料包 zip 的公开下载资产：`releases/download/pkg-v1/bramwell-cold-chain-v1.zip` |

## 另一台电脑：拉取素材并跑完一次提交

前置：Node.js 18+。无需账号。

```bash
# 1. 获取 CLI（二选一）
curl -fsSL -o deald.js https://raw.githubusercontent.com/yuezhangyuan95-svg/go-no-go-club/main/cli/bin/deald.js
# 或 clone 仓库后用 node cli/bin/deald.js；cd cli && npm link 可把 deald 装进 PATH

# 2. 拉取数据室：本地没有包时自动从 registry 下载 GitHub Release 资产
node deald.js pull bramwell-cold-chain
#    → 校验 sha256、ed25519 签名、逐文件哈希 → 解包到 ~/deals/bramwell-cold-chain

# 3. 用你自己的 Agent 分析 ~/deals/bramwell-cold-chain（怎么做由你决定）
#    交付物是 verdict.json，格式与规则只写在包内的 TASK.md、RUBRIC.md 和 schema 里

# 4. 本地自检（可无限次重复，不记录、不排名）
node deald.js check ~/deals/bramwell-cold-chain --verdict ./verdict.json

# 5. 团队认可后最终提交（每台机器每个案例一次，提交后锁定）
node deald.js submit ~/deals/bramwell-cold-chain --verdict ./verdict.json
```

用自带示例跑通闭环：

```bash
node deald.js check  ~/deals/bramwell-cold-chain --verdict examples/sample-verdict.json
node deald.js submit ~/deals/bramwell-cold-chain --verdict examples/sample-verdict.json
```

常用补充命令：

```bash
deald verify download/bramwell-cold-chain-v1.zip    # 只校验；支持目录和 https URL
deald list                                          # 列出已拉取案例与本地可用包
deald pull bramwell-cold-chain --force              # 覆盖已修改的本地解包目录
deald pull bramwell-cold-chain --from <zip|dir|url>
deald check  <dir> --verdict <file> --json
deald submit <dir> --verdict <file> --json
```

### 远端拉取

`deald pull` 先找本地包（`./download`、`./case-package` 或 CLI 旁）；找不到时读取：

`https://raw.githubusercontent.com/yuezhangyuan95-svg/go-no-go-club/main/registry.json`

按条目下载 Release 资产并校验后解包。可用 `DEALD_REGISTRY=<url>` 指向自建 registry，或 `--from https://…` 直接指定 zip。网络需要代理时：`HTTPS_PROXY=http://127.0.0.1:7890` 和 `NODE_USE_ENV_PROXY=1`（Node 24+）。

## 案例做了什么

- **独立虚构公司**：C1 = Bramwell Cold Chain, Inc.，美国中西部 6 个冷库（172,000 托盘位），FY2025 收入 $46.2M、EBITDA $7.1M，拟融 $18M Series B。被评对象是这家公司，不是 GO/NO-GO Club。
- **只给交付合同，不给分析流程**：`TASK.md` 只规定交付物、引用规则、评分口径；明确写 "How you work ... entirely up to you"。
- **交付规则**：verdict.json 按 schema；5 个 rubric 维度（market 20% / financials 30% / operations 20% / team 15% / risk 15%）；至少 6 条证据，每条引文必须逐字来自所引文件；总分由平台按权重复算（容差 1.0）；≥70 pursue，50–69 watch，<50 pass（高分但有未解决高风险时 watch）。
- **证据判定**：逐字命中 = verified；词元重合 ≥0.9 = fuzzy；否则 unverified。
- **本地迭代 vs 最终提交**：`deald check` 只做公开确定性规则自检，不写任何记录；`deald submit` 通过后写 `.deald.submission.json` 并锁定，再次提交会被拒绝。

## 校验信息

- 包 zip sha256：`6dfb941cf4ffc3645da22e690ffc533130eb9547a67e92033b7e848998bf4a4c`（17,938 字节）
- manifest sha256：`58d51037caa478be6aeda9c7a977f049d46d047eb494ca5c56b49bd4a1c4d856`
- 签名：ed25519 · key_id `club-demo-2026`（演示密钥；私钥不随仓库分发，CLI 只内置公钥）
- 案例：`bramwell-cold-chain` · v1 · synthetic · solicitation none · 脱敏 L2 · audit `audit-2026-12-15-01`

## 说明与边界

- CLI 为离线演示版：没有服务端、账号、邀请码、评审任务分配和排行榜；提交只记录在本机。
- 展示页直接打开 `index.html`（“How it works” 区块的 Download 按钮内嵌了同一份 zip）；当前未启用 GitHub Pages。
- 配图：“Account Book Ledger”（John Carlin, 1835–56）与 “Stamp seal”（Hittite maker, ca. 17th–16th century BCE），公有领域 CC0，The Metropolitan Museum of Art，详见 `assets/credits.json`。
