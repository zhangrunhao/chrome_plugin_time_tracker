# Chrome Web Store 发布手册

> 2026-12-22 起：[自动验收](../../AGENTS.md#自动化验收)通过 → 用户一次性确认发布范围 → Agent [自动发布并同步官网](#提交与更新步骤)。无需人工测试。`1.3.0` 已送审，2026-12-22 回读为 `Pending review`，已选择审核通过后自动发布。

## 1.3.0 送审状态

- 2026-12-22：`release/webtrace-1.3.0.zip`，109,265 字节，SHA-256 `ea54d0443ea53a67e2efa83c0a0c6e8eb21514d93524876f77fea2bc68b7d0c5`。35 个运行文件逐字节匹配 `b312206`，权限和采集范围不变。
- 自动测试 186/186，纽约时区专项 12/12；实际解压目录通过 Chrome for Testing `151.0.7922.34` 隔离回归。三张 1280×800 截图来自该包；浮窗和分析页均为同一组 4 次合成访问。
- 官网 WebTrace 前端 `472985a` 已部署；三页和五项资源与产物逐字节一致。官网中英隐私政策及 GitHub 政策已核验，GitHub raw 与 `PRIVACY.md` 一致。
- 2026-12-22 09:24（Asia/Shanghai），[原条目](https://chromewebstore.google.com/detail/webtrace/efpighgeknabppbmfjpkfmebmnmckpgj)送审后刷新状态为 `Pending review`；Package 显示 Draft `1.3.0`、Published `1.2.0`。无登录核验仍为 `1.2.0`（Updated December 20, 2026）。[送审记录](../archive/2026-12/2026-12-22-webtrace-1-3-release.md)。
- 审核中不重复送审。待公开条目实际显示 `1.3.0` 后再记录上架。

## 1.2.0 送审状态

- [x] 发布包 `release/webtrace-1.2.0.zip`：109,057 字节，SHA-256 `2dbf70dd87c6da8906c16bd21a07cea8755f0de7c3f179a23bfd9c0cc8f27e85`。35 个运行文件与 `23dd22b` 逐字节一致；权限、匹配范围和最低版本与 1.1.0 一致。旧 ZIP 保留。
- [x] 对实际解压目录运行 `node scripts/verify-floating-timer.mjs <解压目录>`，在隔离 Chrome for Testing 151.0.7922.34 验证计时、暂停恢复、全屏、拖动、双向移窗和删除。用同一解压目录生成并目视检查三张 1280×800 RGB 截图。
- [x] 商店使用的 GitHub 主页、Issues 和隐私政策均无登录返回 200；公开 raw 政策与 `PRIVACY.md` 逐字节一致（8,980 字节，2026-12-19）。
- [x] WebTrace 官网本地构建已核对：支持页注明 1.2.0 版本要求，新版中英隐私正文与扩展仓库一致。
- [x] `zhangrh.shop` 的 `e12a338` 已仅发布 WebTrace 前端。三个入口和五个静态资源均已核对；2026-12-19 日常 Chrome 159 实测扩展内的[政策链接](https://zhangrh.shop/webtrace/privacy)可打开新版中英政策，正文与 `PRIVACY.md` 一致。
- [x] 在日常 Chrome 159 中通过 macOS 辅助功能操作[开发者后台](https://chrome.google.com/webstore/devconsole/)，更新 `efpighgeknabppbmfjpkfmebmnmckpgj`。Package 确认 Draft `1.2.0`、Published `1.1.0`，权限一致。本次未启动测试浏览器。
- [x] 保存并刷新回读：详细描述、三张截图（浮窗、仪表盘、添加网站）、三个 GitHub 链接、单一用途、五项权限理由、数据披露和三项 Limited Use 认证。审核测试说明与下文一致，凭据为空。免费、公开、全部地区，成人内容关闭。
- [x] 提交成功，已勾选审核通过后自动发布。`Pending review` 期间后台禁止编辑或再次发布，无需重复送审。主机权限可能触发深入审核。见[送审凭据与审核提示](../archive/2026-12/2026-12-19-webtrace-1-2-release.md)。
- [x] 2026-12-22 无登录核验公开版本 `1.2.0`、三张截图、`Web history` 与 `User activity` 披露；后台 Published `1.2.0`。下方可复制字段已针对 `1.3.0` 更新。

WebTrace `1.1.0` 已公开发布。2026-10-19 无登录读取 [Chrome Web Store](https://chromewebstore.google.com/detail/webtrace/efpighgeknabppbmfjpkfmebmnmckpgj) 返回 HTTP 200，页面名称 WebTrace、版本 `1.1.0`、更新日期 October 19, 2026，并显示 `Add to Chrome`。扩展 ID 保持 `efpighgeknabppbmfjpkfmebmnmckpgj`；商店三链接继续使用 GitHub，官网和扩展内隐私链接保留。

## 已发布 1.1.0 的核验状态

| 项目 | 状态 | 当前证据 |
| --- | --- | --- |
| 扩展代码与权限 | 已准备 | `manifest.json` 版本 `1.1.0` |
| 采集前显著告知与确认 | 已准备 | 添加网站表单默认未勾选，未确认不能提交 |
| 16/32/48/128 图标 | 已准备 | `images/` 和 `store-assets/source/` |
| 1280×800 截图与 440×280 宣传图 | 已上传保存 | 两张截图于 2026-09-29 更新为当前双线图和隐私告知，宣传图沿用；只含真实界面与合成数据 |
| 日常 Chrome 人工验收 | 用户已确认五项通过 | 2026-09-29；具体范围与版本边界见下文 |
| 上传 ZIP | 已上传并审计 | `release/webtrace-1.1.0.zip`，逐字节匹配提交 `f2bcd90` 的运行文件 |
| 主页、支持、隐私 URL | GitHub 链接已保存回读 | 2026-10-18 用户决定使用仓库首页、Issues 和 PRIVACY.md；官网保留，扩展内链接不变 |
| 公开商店 | WebTrace `1.1.0` 已发布 | 2026-10-19 无登录 HTTP 200，版本 `1.1.0`、更新日期 October 19, 2026、`Add to Chrome` |
| Google 问题反馈 | 已发送，没有支持工单号 | 2026-09-29 16:54，通过后台 Give Feedback 发送；页面确认 `Report sent, thank you!` |

### 商店条目与审核状态

- [现有条目](https://chromewebstore.google.com/detail/webtrace/efpighgeknabppbmfjpkfmebmnmckpgj)的扩展 ID 为 `efpighgeknabppbmfjpkfmebmnmckpgj`；本次作为更新发布，不创建新条目。
- 已在独立 Chrome for Testing 中逐页回读草稿：描述、分类、语言、四张图片、权限理由、Remote code、数据类别、Limited Use 认证和隐私政策一致；审核说明已保存。定价、可见性和地区仍为免费、公开、全部地区。
- WebTrace `1.1.0` 相比旧 TimeTracker `1.0.0` 新增 `idle`、`unlimitedStorage`、`webNavigation`，已逐项填写本地统计用途。公开页面核验确认当前版本已是 `1.1.0`，并非仅依据旧条目的全局 Published 状态判断。
- 原官网链接曾使 `Why can't I submit?` 列出三项 `Timeout while connecting`。2026-10-18 改用 GitHub 链接并保存后，提交按钮启用；10:11 成功弹窗显示 `Your extension was submitted for review`，关闭后显示 `Pending review`、`Item submitted.`，当日进入审核，当前公开版本已更新为 `1.1.0`。
- 2026-10-18 原官网三个 URL 本机 GET/HEAD 均为 HTTP 200、TLS 有效；Google/Cloudflare DNS 一致且无 AAAA，美国、德国和新加坡节点对隐私页 HEAD 均为 200。已确认 80/443 公开、UFW 未启用，未发现 nginx 或 iptables 来源拦截；这些证据不能证明 Google 校验节点可达，原超时根因仍未定位。
- 2026-09-29 在用户日常 Google Chrome 中核验，一站式支持与后台 Contact Us 均进入帮助页；`Other`、`Item status`、`Policy clarification` 相关分类没有提供邮件工单入口，并提示支持专员无法处理该问题。随后通过后台 `Give Feedback` 发送三条超时报错原文、公开 URL、当日排查结果、联系入口异常说明和后台截图，并允许 Google 就此次问题通过邮件联系。16:54（Asia/Shanghai）页面显示 `Report sent, thank you!`；此为问题反馈成功，不等同于创建正式支持工单、收到人工回复或提交扩展审核。
- 2026-10-18 已回读商店三条 GitHub 链接和 Package（Draft `1.1.0`、Published `1.0.0`）。提交确认保留 `Publish WebTrace automatically after it has passed review`；旧版 `Published - public` 不代表新版本已审核通过。
- 用户明确决定仅替换商店三链接，官网及扩展内政策链接保留。公开隐私镜像提交为 `53b80a6`，与官网原文保持一致；raw 与本地文件逐字节一致（7,423 字节），公开 HTML 返回 200。
- 2026-10-18 没有扩展代码改动，未运行新的自动测试或扩展功能人工验收；当前本机 Chrome bundle 为 `155.0.8059.84`。下列 2026-09-29 验证边界保持不变，最终 ZIP 校验与当日一致。
- 2026-10-19 仅核验公开发布状态并同步文档和安装入口，未重复自动测试、安装或扩展功能人工验收。

### 1.1.0 历史验收与最终发布包

- 2026-09-29，用户在日常 Google Chrome 中逐项确认：重新加载、隐私政策确认、网站新增、实际计时测试、隐私政策页面均没有问题。
- 这是用户人工验收证据；Agent 当次未能连接日常 Chrome，未独立核验加载目录或验收会话的浏览器版本。本机 Chrome bundle 为 `154.0.8037.58`，供环境参考。
- 最终 ZIP 于同日从提交 `f2bcd90` 的已跟踪运行文件生成，共 30 个文件、101,723 字节，SHA-256 为 `a50fa052c4dcf26149ccf2b656de392b4b37843040ce3aaee860b93b83c62cf4`。完整性、允许清单、解压后全部 JavaScript 语法和文件逐字节一致性均通过，已上传此包。
- 使用最终包的实际解压目录，在隔离 Chromium `151.0.7922.34` 验证启动、隐私告知、确认框默认未勾选且必填、新增 `wikipedia.org`、周切换、历史导航按钮、回到最新和宽屏无溢出。这是自动化验证；用户此前五项人工确认仍未绑定具体包校验值，未将其扩大为时间轴专项人工验收。

## Store Listing 可复制字段

- 名称：`WebTrace`（来自 manifest，不改为 TimeTracker）
- 摘要：`WebTrace 在本机统计你配置的网站打开次数与有效观看时长，提供可按周回看的 14 天双线趋势和访问明细。`
- 分类：`Productivity / Workflow & Planning`（Dashboard 选项为 `Workflow & Planning`）
- 主要语言：`Chinese (China)`（简体中文）
- 定价：`Free`
- 可见性：`Public`
- 分发区域：全部可用地区
- 成人内容：`No`
- 主页：`https://github.com/zhangrunhao/chrome_plugin_time_tracker`
- 支持：`https://github.com/zhangrunhao/chrome_plugin_time_tracker/issues`
- 隐私政策：`https://github.com/zhangrunhao/chrome_plugin_time_tracker/blob/main/PRIVACY.md`
- 官方网址：2026-12-19 回读 `Official URL` 为空，后台提示 `No registered URLs found`。

详细描述：

```text
WebTrace 只统计你添加的网站。浏览时，在网页浮窗里就能看到今天看了多久、本次看了多久、今天打开了几次。点击扩展图标可以查看使用趋势和每次访问的明细。

1.3.0 新增「今日打开」：显示本站当天的总打开次数，与分析页一致。刷新、站内跳转和继承同一次访问的子标签不会重复计数。跨过本地午夜，「今日」时长和次数归零，「本次」时长继续累计。

主要功能：
• 自行添加需要统计的网站名称、域名或 HTTP/HTTPS 页面地址
• 区分新的有效打开与刷新、站内跳转和同站子标签继承
• 仅在目标标签页活动、Chrome 窗口位于前台、页面可见且设备未锁屏时累计有效时长
• 拖动浮窗避开正文，每个网站分别记住位置，子域名共享位置
• 查看今日打开次数和有效使用时长
• 在同一张图查看打开次数与有效时长，默认展示最近 14 天，支持按周回看更早记录和一键回到最新
• 悬停折线或图例，突出对应指标及每日数值；日期浮层显示完整日期
• 查看所选日期的逐次访问明细
• 管理多个网站并通过长按拖动调整顺序
• 按网站永久删除访问历史

隐私边界：
WebTrace 记录你主动配置的网站名称和主域名、打开与结束时间、有效观看区间和时长。拖动浮窗后，按网站记住靠边方向和距离，不保存拖动轨迹。全部数据仅保存在当前 Chrome 配置文件的扩展本地存储中，不会上传给开发者或第三方。WebTrace 不保存完整 URL、路径、查询参数、页面标题、网页内容、输入内容或 Cookie，不出售数据，也不用于广告。

记录默认长期保留。你可以按网站永久删除访问历史；网站配置和浮窗位置会保留并继续统计。再次拖动可覆盖已存位置，卸载扩展会移除扩展的本地数据。

从 TimeTracker 1.0.0 升级：旧版汇总记录不会自动迁移到新分析页。升级后请在“管理网站”中配置需要统计的网站。
```

### 图片上传顺序

1. [网页计时浮窗](../../store-assets/screenshots/03-floating-timer-1280x800.png)：1.3.0 在示例阅读页显示今日和本次时长、今日打开次数。
2. [本地统计仪表盘](../../store-assets/screenshots/01-dashboard-1280x800.png)：今日概览与 14 天双线趋势。
3. [添加网站及隐私告知](../../store-assets/screenshots/02-add-site-1280x800.png)：位置偏好、删除边界与主动确认。

商店图标沿用 `images/icon_128.png`，Small promo tile 沿用 `store-assets/promo/small-promo-440x280.png`；视频与 Marquee promo tile 留空。

## Privacy practices 可复制字段

### 单一用途

```text
在用户设备本地统计其主动配置网站的打开次数和有效观看时长，并提供网页计时浮窗、双线趋势与访问明细。趋势默认展示最近 14 天，支持按周回看更早记录。
```

### 权限理由

`idle`

```text
用于判断设备是否锁屏。WebTrace 只在设备未锁屏时累计有效观看时长；普通无输入状态不会停止计时，也不会保存用户输入行为。
```

`storage`

```text
用于在 chrome.storage.local 保存用户配置的网站及各站浮窗位置，并在 chrome.storage.session 保存当前浏览器会话中的标签关联和恢复 checkpoint。数据只保存在本机。
```

`unlimitedStorage`

```text
用于让扩展自己的 IndexedDB 长期保存网站访问记录。WebTrace 不设自动过期，需要避免浏览器因普通扩展存储配额删除用户历史；该权限不用于缓存网页内容。
```

`webNavigation`

```text
用于识别进入、离开、刷新、站内跳转和跨子域名跳转，从而正确区分一次新的有效打开与同一访问中的导航。Chrome 提供的导航 URL 只在内存中用于解析和匹配主机名；WebTrace 不保存完整 URL、路径、查询参数或页面标题。
```

`Host access: http://*/* and https://*/*`

```text
用户可以主动配置任意 HTTP/HTTPS 网站，因此 WebTrace 需要在这些页面确认可见状态，并把当前页面主机名与配置域名及其子域名匹配。内容脚本使用必要的页面结构挂载和定位浮窗、适配全屏，不采集网页正文、表单输入或 Cookie；完整 URL 仅被临时解析，持久化记录不包含路径、查询参数或页面标题。只有用户配置的网站会生成访问记录。
```

### Remote code

若后台显示该字段，选择 `No, I am not using remote code.`。2026-12-19 回读 1.2.0 隐私表单时未见独立的 Remote code 控件。

扩展不加载远程 JavaScript、WebAssembly、字体或其他可执行资源；运行代码均包含在 ZIP 中。

### 数据类别与使用

- 必须勾选：`Web history / browsing activity`。主域名、打开/结束时间与观看时长属于网站浏览活动；即使仅存本机也必须披露。
- `User activity`：2026-12-22 核对 1.3.0 与 1.2.0 均已勾选。2026-12-19 后台示例明确包含 `mouse position`。浮窗仅在拖动时临时处理指针坐标，松开后保存网站标识、靠边方向与距离，不保存轨迹。
- `Website content`：未勾选。只操作浮窗和必要的挂载结构，不采集或保存正文、图片、音视频、表单输入或页面标题。
- 不勾选：身份、认证、个人通信、位置、财务、健康及其他用户内容类别。
- 数据传输：没有。无开发者服务器、分析服务、广告服务、账号同步或第三方接收方。
- 用途：只为扩展核心统计功能；不出售、不用于广告、个性化推荐、信用评估或与第三方共享。

勾选 Dashboard 中全部 Limited Use 认证，确认：

1. 不在政策允许范围之外出售或转移用户数据。
2. 不把用户数据用于与扩展单一用途无关的目的。
3. 不把用户数据用于信用评估或借贷。

公开隐私政策必须与以上选择一致，并覆盖采集范围、用途、本地存储、长期保留、按网站删除、卸载删除和不共享规则。

浮窗版须同时核对扩展内告知、[本地中英政策](../../PRIVACY.md)、GitHub 公共链接和扩展实际打开的官网政策；本地文件更新不代表外部页面已同步。

### Test instructions

```text
WebTrace 不需要账号、付费或测试凭据。No login or test credentials required.
安装后点击工具栏图标，打开“管理网站”，阅读并勾选本地数据处理确认，添加网站名称 Wikipedia、域名 wikipedia.org。
从其他网站进入 https://www.wikipedia.org/，保持标签页在前台约 10 秒，观察浮窗今日和本次时长逐秒更新，第三行显示今日打开次数。拖动浮窗并刷新，核对位置恢复且次数不变；离站后再次进入，次数加一。返回 WebTrace 核对本站今日打开次数、有效时长和访问明细。
点击“前一周”回看，再用“后一周”或“回到最新”返回；悬停折线或图例可高亮指标及每日数值，日期浮层只显示完整日期。全部数据仅存本机。
从 TimeTracker 1.0.0 升级后，请重新配置需要统计的网站；旧版汇总不会自动导入新分析页。
```

## 打包与审计

仅在本次发布获确认后执行。按已测试的目标提交打包，不从工作区混入未提交文件。核对 `manifest.json`、`package.json` 和锁文件版本一致，且新版本高于之前的上传版本。不可复用旧包名或覆盖旧包；若本次已有同一提交的已验收包，先核对校验值和内容。以下命令在仓库根目录执行，`RELEASE_COMMIT` 为本次确定的提交：

```sh
set -eo pipefail
ref=$(git rev-parse --verify "${RELEASE_COMMIT:?请指定本次发布提交}^{commit}")
git diff --exit-code "$ref" -- manifest.json background.js content.js analysis.html analysis.css analysis.js src vendor images
version=$(node -p 'require("./manifest.json").version')
package="release/webtrace-${version}.zip"
mkdir -p release
test ! -e "$package"
git ls-tree -r --name-only "$ref" -- manifest.json background.js content.js analysis.html analysis.css analysis.js src vendor images | zip -X -q -9 "$package" -@
unzip -t "$package"
unzip -Z1 "$package" | sort
```

根目录须直接包含 `manifest.json`。允许的顶层内容只有六个入口文件和 `src/`、`vendor/`、`images/`；不得出现 `.git`、`.env`、`node_modules`、`tests`、`docs`、`store-assets`、`release` 或浏览器 profile。自动比对解压文件与目标提交，记录版本、提交和包校验值；用实际解压目录运行 `node scripts/verify-floating-timer.mjs <解压目录>` 及本次相关自动化场景。失败不上传。

## 提交与更新步骤

1. **一次发布确认。** 全部必要自动化测试通过后，报告变更、测试证据、未覆盖风险、目标版本及官网同步项。一次性列明涉及的仓库、分支、提交与推送范围、商店送审及官网生产部署，询问是否确认本次发布。确认前不启动发布。确认只对本次列明范围有效，不要求用户再测或分步放行。
2. **自动预检和打包。** 确认后检查两仓工作区、目标条目的公开版本、待审版本及可编辑状态。更新版本、权限说明、扩展内告知、`PRIVACY.md`、商店文案、审核测试步骤及截图中受影响的内容，重跑自动化测试。仅提交本次已授权内容，按[打包与审计](#打包与审计)验证候选包，通过后再按确认范围推送。
3. **同步 `zhangrh.shop`。** 遵循该仓库的 `AGENTS.md`、`docs/current` 与 `RUNBOOK.md`。逐项核对并更新 WebTrace 项目介绍、版本要求、支持说明、安装链接、截图及中英隐私政策（`frontend/project/webtrace`），涉及 Hub 作品卡时同步更新。政策正文与本仓库、GitHub 公开政策及扩展内告知保持一致；无变化的政策不虚改日期。审核期间标清功能所需版本，不提前宣称已上架。
4. **自动验证并部署官网。** 在官网仓库使用 Node.js 24 按其规则运行 `npm run check`。通过后按确认范围提交、推送官网改动。核对发布脚本会执行的 Git 拉取范围，显式指定 `npm --prefix frontend run publish -- webtrace`；仅在 Hub 受影响且纳入确认范围时发布 `hub`。无登录自动检查 `/webtrace/`、`/webtrace/support/`、`/webtrace/privacy/`、相关素材及商店所用 GitHub 链接，核验实际内容、可访问性和政策一致性，不只看 HTTP 状态码。
5. **自动送审。** 在原条目上传已校验包，回读版本、权限、`Store Listing`、`Privacy practices`、`Distribution` 和 `Test instructions`。保留免费、公开、全部地区及成人内容关闭设置。确认字段已保存且无阻断错误，选择审核通过后自动发布并执行 `Submit for Review`，记录时间、扩展 ID 和回执。
6. **分开核验结果。** 分别记录官网部署、商店上传、送审、审核和公开上架状态。`Pending review` 不是上架；审核后以公开条目核对版本，按实际结果更新官网版本说明及两仓文档。未核验时写明最后核验时间，不声称已上线。

必要验证失败、登录或权限受阻、已有版本锁定审核、远端状态不明时，暂停相关步骤并报告已完成项、阻塞原因和恢复条件；先回读状态再续跑，不重复提交，不自行撤审或绕过平台验证。已确认范围内继续执行无需二次放行；发布内容或范围实质改变时，重新自动验证并取得针对新范围的确认。

## 已发布 1.1.0 的提交清单（不含浮窗）

- [x] 三个公开 URL 已在无登录窗口验证。
- [x] ZIP 清单和解压后语法检查通过。
- [x] 2026-09-29 用户确认日常 Chrome 重新加载、隐私确认、网站新增、实际计时与隐私页面五项通过。
- [x] 最终上传包匹配已提交运行代码，已记录提交、大小和校验值；实际解压目录的隔离浏览器验证通过，人工验收版本边界另行注明。
- [x] 新草稿名称为 WebTrace，摘要与 manifest 一致。
- [x] 128px 图标、两张截图和 440×280 宣传图上传成功，回读时全部可加载。
- [x] 单一用途、五类权限理由、Remote code、数据类别和三项 Limited Use 认证填写保存完成。
- [x] 2026-09-29 官网更新已发布，公开隐私政策与扩展内显著告知一致，趋势展示说明已同步。
- [x] Distribution 已核对，Test instructions 已保存并回读一致；不需要账号凭据。
- [x] 用户授权更新现有条目并提交，Agent 已逐页复核资料。
- [x] 2026-10-18 GitHub 三链接保存回读，提交按钮可用且提交成功。
- [x] 已选择审核通过后自动发布。
- [x] 2026-10-18 10:11 完成 `Submit for Review`，当时后台状态 `Pending review`。
- [x] 2026-10-19 公开商店确认 WebTrace `1.1.0` 已发布并提供 `Add to Chrome`。

## 官方依据

2026-12-19 核对公开的[更新流程](https://developer.chrome.com/docs/webstore/update)、[截图规范](https://developer.chrome.com/docs/webstore/images)、商店字段、隐私披露与本地数据 FAQ。登录后的表单核验结果见[送审状态](#120-送审状态)。

- [Store Listing 字段与图片](https://developer.chrome.com/docs/webstore/cws-dashboard-listing)
- [Privacy practices 填写](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy)
- [首次上传、审核与延迟发布](https://developer.chrome.com/docs/webstore/publish)
- [本机数据仍需披露](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq)
