# WebTrace 网站悬浮计时器 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在已配置网站有访问关联的顶层页面，按秒显示「今日」和「本次」有效观看时长，记忆各站浮窗位置，并修复跨窗口移动后漏计的问题。

**Architecture:** 先修复标签归属，再基于已提交的 `Visit`、`ActiveInterval` 生成只读快照。后台沿用 4 秒可见性确认，状态切换时只通知相关页面重新读取；内容脚本在两次确认间按秒推算，使用隔离的浮窗渲染。位置是独立的本机偏好，不写入访问记录。

**Tech Stack:** Chrome MV3（最低 102）、原生 JavaScript、Shadow DOM、Pointer Events、IndexedDB、`chrome.storage.local`、`node:test`、`fake-indexeddb`、Playwright。无构建步骤，无新依赖。

**Spec:** [2026-12-19-webtrace-floating-timer-spec.md](2026-12-19-webtrace-floating-timer-spec.md)（已确认）。已完成本地实现及独立浏览器自动验收，未发布。详见[当前状态](../../current/project.md)。

## Global Constraints

- 本计划是实施建议，不改变规格。获准实施后按顺序执行，默认当前会话自行完成；委派、Git 提交、发布和部署须另获授权。
- 保持现有 HTTP/HTTPS 匹配范围、`document_idle`、仅顶层注入、`TRUSTED_CONTEXTS`、无 `tabs` 权限。无远程代码、网络上报、跨设备同步、日汇总缓存或 IndexedDB schema 变更。
- 仅前台、未最小化、活动、页面可见且设备未锁屏时累计；普通无输入继续。今日按本地日历拆分，本次按关联访问累计。新增不补记，删除历史不删除位置。
- 浮窗 180 × 约 86px、圆角 12px、右 16px、上 80px，深色半透明，标签 14px、白色等宽数字 22px，今日略突出。无站名、Logo、按钮、暂停样式、预警或主动隐藏。
- 每秒只更新显示，不按回调次数计时，不增加每秒消息或存储读写。后台失败时最多预估一个 4 秒确认周期；失败、无访问和确认为零是三种不同结果。
- 不改分析页统计逻辑、网站管理权限、版本号和发布包。每项测试通过后用 `git diff --check`、`git status --short` 核对范围；新文件也要检查，不自动提交。

## Review Focus

1. **R1** 分离后原窗口先关闭，或激活先于附加：访问不能丢失、重复创建或因缺失标签抛错（T1）。
2. **R2** 昨日打开、午夜前暂停，今天的索引查询没有这条访问：「本次」仍保留昨日时长（T2）。
3. **R3** Chrome 102–105 缺少 `documentId`，同标签已换文档：旧页面不能读到新访问或覆盖位置（T4）。
4. **R4** 缩小窗口、全屏切换或拖动中途取消：临时坐标不能覆盖上次主动保存的位置（T5、T6）。
5. **R5** 删除历史、页面回退恢复或重新激活后旧请求才返回：不得复活旧浮窗、累加两次或覆盖新位置（T7）。

---

## 文件分工和执行顺序

| 任务 | 产物 | 依赖 | 对应验收 |
| --- | --- | --- | --- |
| T1 | 浏览器移动事件与计时状态机 | 现有 Tracker | A2、A3、A6 |
| T2 | 标签关联判定与后台时长快照 | T1 | A2、A3、A4、A9 |
| T3 | 本地位置仓库 | 现有存储接口 | A5、A8、A10 |
| T4 | 消息、身份校验与提交后通知 | T1–T3 | A1、A2、A6、A8、A9、A10 |
| T5 | 页面时钟、格式化与位置计算 | T2、T3 的数据契约 | A2、A4、A5 |
| T6 | 浮窗视图、拖动与全屏 | T5 | A1、A5、A7 |
| T7 | 内容脚本接线、生命周期与浏览器回归 | T4–T6 | A1–A9 |
| T8 | 隐私告知与交付验收 | T7 | A1–A10 |

执行前在仓库根目录读取 Spec、[当前状态](../../current/project.md) 与 [项目规则](../../../AGENTS.md)。运行 `git status --short --branch` 和 `npm test`；记录实际基线。缺少依赖或基线失败时先说明，不以已知历史结果代替当次验证。下列行号基于 `b2fdd3d`，以符号名为准。

### Task 1：跨窗口移动保留同一次访问

**Files:** 修改 `src/domain/runtime-machine.js:97–122,159–456`、`src/background/chrome-events.js:142–240`；测试 `tests/runtime-machine.test.js`、`tests/chrome-events.test.js`、`tests/helpers/webtrace-harness.js`、`tests/webtrace-flow.test.js`。

**Interfaces:** 现有 `reduceRuntimeEvent(state,event,{sites,idFactory}) → {state,effects}` 接收 `TAB_DETACHED {tabId,oldWindowId,at}`、`TAB_ATTACHED {tabId,newWindowId,active,focused,windowState,at}`；`at` 取后台事件入队时间。

- [x] **红测 R1**：用 `stateWithTrackedTab()` 和 `makeRuntimeContext()` 依次送入分离、旧窗关闭、新窗激活、附加，另测附加先于激活及移入后台。累计收集所有 `effects`，断言：

```js
// move keeps v1 when the old window closes before attach
assert.equal(state.tabs[1].windowId, 2);
assert.equal(state.tabs[1].visitId, 'v1');
assert.equal(state.activeVisitId, 'v1'); // 新窗口前台；后台分支为 null
assert.deepEqual(effects.filter(e => ['CREATE_VISIT', 'END_VISIT'].includes(e.type)), []);
```

- [x] 两套 Chrome fake 补 `tabs.onDetached/onAttached`；验证同步注册、等待 `tabs.get` 期间后续事件不得超车。运行 `node --test tests/runtime-machine.test.js tests/chrome-events.test.js tests/webtrace-flow.test.js`，应因未处理移动而失败。
- [x] 在 `registerChromeEvents` 中同步注册事件，先占用 `reserveLifecycle` 再读取 `tabs.get(tabId)`、`windows.get(newWindowId)`。忽略已移往别处的附加结果；查询时已关闭则交给移除事件收尾，不阻断队列。
- [x] 在 reducer 中分离只清对应旧窗的活动映射，将已知标签暂置为无所属窗口（`windowId:null`），保留文档、可见性和访问；旧窗清理不得移除它。附加更新真实窗口、激活、焦点及最小化状态。修正 `deriveActiveVisitId` 对缺失标签的判断，复用已有暂停/恢复效果，不伪造导航。
- [x] 在端到端 fake 增加 `moveTab(tabId,newWindowId,{active,focused})`；确认移动前观看 4 秒、后台停留 8 秒、恢复后再观看 4 秒，`assert.equal(report.todaySummary.activeMs, 8000)` 且仅一次打开。复跑本任务命令，预期全绿。

### Task 2：读取与分析页同口径的时长

**Files:** 修改 `src/background/tracker.js:548–588`；新增 `src/background/timer-snapshot.js`、`tests/timer-snapshot.test.js`；补 `tests/tracker.test.js`。

**Interfaces:** `tracker.getTimerTarget({tabId,documentId,url}) → {siteId,visitId,running} | null` 只读已提交内存，供后台串行队列调用。`readTimerSnapshot(repository,target,now) → Promise<Totals | null>`；`Totals = {at,todayMs,visitMs,running}`，前三项均为毫秒，`at` 为时间基准。

- [x] **红测 R2**：用 `tests/helpers/storage-fakes.js` 的 `makeTrackingRepository()` 和 `fake-indexeddb/auto` 写入合成访问。覆盖规格两个示例及昨天暂停、今天无活动的访问，分别取快照 `a,b,c`：

```js
// totals agree with the report, including a paused visit absent from today's index
assert.deepEqual([a.todayMs, a.visitMs], [2100000, 900000]);
assert.deepEqual([b.todayMs, b.visitMs], [600000, 1200000]);
assert.deepEqual([c.todayMs, c.visitMs, c.running], [0, 600000, false]);
```

- [x] 执行 `node --test tests/timer-snapshot.test.js tests/tracker.test.js tests/report.test.js`，预期缺少新接口。
- [x] `getTimerTarget` 用 `matchSiteUrl` 对照当前网站；拒绝缺失、待继承、文档不匹配、无访问或已删除的关联。`running` 必须同时匹配 `activeVisitId` 和前台窗口的活动标签，不能仅比较共享的访问 ID。不得在生产代码调用 `getStateForTest()`。
- [x] 用 `getVisit(visitId)` 独立读取本次，校验网站和未结束状态。运行中以 `lastConfirmedAt` 为 `at`，暂停时用 `now`；用 `getVisitDurationMs(visit,{asOf:at})` 求本次。按 `localDateKey(at)` 和 `resolveDateRange` 构造单日本地窗口，`queryVisitsForReport` 只查该窗口，复用 `aggregateReport` 的 `todaySummary.activeMs`，不把本次再加一遍。
- [x] 验证关联子标签只有前台一页 `running:true`、独立访问不共享本次、空关联不读库、读快照不提交。扩展 `tests/tracker.test.js` 的两种重启用例：同会话 `assert.equal(target.visitId,'v1')`，新会话恢复后 `assert.equal(target.visitId,'foreground')`、`assert.equal(visits.old.endedAt,5000)`。在 `tests/timer-snapshot.test.js` 用相同的 20000ms 恢复时点验证新访问 `assert.equal(snapshot.visitMs,0)`。
- [x] 复跑本任务命令，另用 `TZ=America/New_York node --test tests/local-date-range.test.js tests/timer-snapshot.test.js` 检查本地日边界，均应通过。

### Task 3：隔离保存网站位置

**Files:** 新增 `src/storage/timer-position-repository.js`；补 `tests/storage.test.js`。

**Interfaces:** `Position = {xEdge:'left'|'right',yEdge:'top'|'bottom',dx,dy}`，偏移为非负有限 CSS 像素。`createTimerPositionRepository(area)` 提供 `get(siteId) → Promise<Position|null>`、`save(siteId,position) → Promise<void>`。

- [x] 用 `createStorageAreaFake()` 验证按网站隔离，重建仓库仍可读取，不能写入任意附加字段：

```js
// saved position is site-local and independent of visit history
const p = {xEdge:'right', yEdge:'bottom', dx:16, dy:28};
await repo.save('a', p);
assert.deepEqual(await createTimerPositionRepository(area).get('a'), p);
assert.equal(await repo.get('b'), null);
await assert.rejects(repo.save('a', {...p, dx:-1}));
assert.deepEqual(area.snapshot(), {'webtraceTimerPositionV1:a': p}); // 初始为空
```

- [x] 执行 `node --test tests/storage.test.js`，预期缺少仓库。再覆盖非法边、非有限值、附加字段、损坏的已有值和写失败。
- [x] 每站一个 `webtraceTimerPositionV1:${siteId}` 键，不改 `webtraceSitesV1`、session 或 IndexedDB。损坏/缺失返回 `null`，非法写入拒绝且保留原值，存储错误上抛。复跑并确认原有存储测试通过。

### Task 4：后台接线、消息校验与失效通知

**Files:** 修改 `background.js:100–152`、`src/shared/protocol.js`、`src/background/chrome-events.js:142–304`、`src/background/tracker.js:212–226,334–347`；新增 `src/background/timer-messages.js`。测试 `tests/chrome-events.test.js`、`tests/tracker.test.js`、`tests/helpers/webtrace-harness.js`、`tests/webtrace-flow.test.js`。

**Interfaces:** `createTimerMessages({chrome,tracker,trackingRepository,positions,clock})` 返回 `{handle}`，作为 `timerMessages` 传入 `registerChromeEvents`。`handle(message,sender,at) → Promise<Snapshot|null|true>`，`at` 是入队前的后台时钟值；`Snapshot = {...Totals,position:Position|null}`。后台沿用 `createSuccessResponse` / `createErrorResponse`。`createTracker` 新增可选 `onTimerInvalidated(tabIds:number[])`，默认空操作。

| 内容脚本消息 | 后台结果 |
| --- | --- |
| `WEBTRACE_PAGE_VISIBILITY {visible,pageKey}` | `handle` 校验后先 `await tracker.dispatch({type:'PAGE_VISIBILITY',tabId,documentId,visible,at})`，`true` 在提交后读快照或返回 `null`；`false` 只上报。 |
| `WEBTRACE_TIMER_READ {pageKey}` | 只读快照或 `null`，不确认时长、不产生访问。 |
| `WEBTRACE_TIMER_POSITION_SET {pageKey,position}` | 只允许更新当前关联网站，成功返回 `true`。 |

- [x] **红测 R3**：两套 fake 补 `runtime.id`、`sender.id/frameId/url`、`tabs.sendMessage` 和异步 `sendResponse`。更新原可见消息的 `false` 断言为可见请求返回 `true`，保留原时钟、排队、访问限制与管理命令断言。测试错文档、子框架、跨站 URL、伪造 `siteId`、缺少关联、旧 `pageKey`：

```js
// foreign or superseded documents never obtain totals or write a position
assert.equal(rejectedReplies.some(r => r?.ok && r.data !== null), false);
assert.equal(positionWrites.length, 0);
assert.deepEqual(Object.keys(validReply.data).sort(), ['at','position','running','todayMs','visitMs']);
```

- [x] 运行 `node --test tests/chrome-events.test.js tests/tracker.test.js tests/webtrace-flow.test.js`，预期无快照或缺少通知。
- [x] 在 `background.js` 复用同一个 `deferredTrackingRepository`、`chrome.storage.local` 的位置仓库与 `backgroundReady` 门禁。`registerChromeEvents` 同步注册，按到达顺序在 `reserveLifecycle` 内处理，事件时间入队前取后台时钟；异步响应只调用一次 `sendResponse` 并同步 `return true`。不要在队列里等待另一个需要同一队列的操作。
- [x] 在 `timer-messages.js` 校验扩展自身、顶层 `frameId:0`、数字标签 ID 和 HTTP(S) 发送方，拒绝消息指定网站、访问或标签。用 T2 核实关联；无关联返回空、不得写位置，文档不匹配不分发旧可见性。保留未配置页面原有可见性处理，不为其查询历史。URL 仅内存匹配。
- [x] 当双方可用时严格比较 `documentId`。缺失时用 `tabs.sendMessage(tabId,{type:'WEBTRACE_TIMER_PROBE'},{frameId:0})` 向当前顶层脚本核对其随机 `pageKey`，不在探测中传入期望值。顶层脚本同步回复 `{pageKey}`，不回调后台。无接收端、超过 500ms 或不符时拒绝本次读写，清理计时器并允许后续事件继续。依据：[Chrome tabs](https://developer.chrome.com/docs/extensions/reference/api/tabs)、[MessageSender](https://developer.chrome.com/docs/extensions/reference/api/runtime#type-MessageSender)（2026-12-19 核验，`documentId` 自 Chrome 106 起支持）。
- [x] 在 `commitReduction` 成功后比较新旧关联、前台活动标签与计时状态，仅对受影响标签发送无数据的 `WEBTRACE_TIMER_INVALIDATE`（顶层帧），含失焦、锁屏、移动、切换及删除。仅时间戳或 revision 改变不通知。不等待内容端重读，发送失败不回滚提交。删除失败不通知。
- [x] 在 `tests/helpers/webtrace-harness.js` 将 `setVisible` 改为通过已有 `dispatchRuntimeMessage` 取得响应，保留 `drainLifecycle`；用真实站点服务和测试 IndexedDB 验证新增不补记、删除后读空、重进归零但位置保留、拒绝后队列可用。复跑本任务命令，应全部通过。

### Task 5：页面按秒显示及边缘定位

**Files:** 新增 `src/content/timer-model.js`、`tests/timer-model.test.js`、`tests/helpers/content-harness.js`。

**Interfaces:** 静态内容脚本为经典脚本，用 IIFE 在扩展隔离世界的 `globalThis.WebTraceTimer` 下提供 `project(totals,now) → {todayMs,visitMs}`、`format(ms) → string`、`anchor({left,top},box) → Position`、`place(position,box) → {left,top}`。`box={width,height,w,h}` 前两项为视口，后两项为浮窗实际尺寸。测试用 `node:vm` 在独立上下文按文件顺序加载，不向网页主世界导出。

- [x] **红测 R4**：本地 `at` 取 23:59:58，`s={at,todayMs:600000,visitMs:600000,running:true}`。宿主断言跨 VM 对象前先 `structuredClone`：

```js
// project from confirmed time only; resizing must not change the anchor
assert.deepEqual(structuredClone(project(s, at+3000)), {todayMs:1000, visitMs:603000});
assert.equal(project(s, at+60000).visitMs, 604000);
assert.equal(project({...s,running:false}, at+3000).todayMs, 0);
assert.equal(format(90061999), '25:01:01');
assert.equal(place(null,{width:1000,height:600,w:180,h:86}).left, 804);
```

- [x] 运行 `node --test tests/timer-model.test.js`，预期缺少模型。增加亚秒取整、时钟回拨、四角拖动、缩小再放大、极小视口用例。
- [x] `project` 以确认值为基准，运行时仅加 `clamp(now-at,0,4000)`，暂停加零。跨本地午夜时今日只取估算区间与新日的交集，不按固定 24 小时拆日。下一快照直接替换基准。`format` 总毫秒向下取整到秒，小时至少两位且不回绕。
- [x] 各轴独立选最近边保存距离。`place(null,box)` 默认右 16、上 80；将实际坐标限制在 `[0,max(0,视口−浮窗)]`，不修改存储锚点。复跑本任务命令，预期通过。

### Task 6：隔离浮窗、拖动与全屏

**Files:** 新增 `src/content/timer-view.js`、`tests/timer-view.test.js`，扩充 `tests/helpers/content-harness.js` 的 DOM、指针捕获和全屏 fake。

**Interfaces:** 同一隔离命名空间提供 `createView({document,window,onSave}) → {render(values,position),remove()}`。`values` 是 T5 的毫秒对；`onSave(position) → Promise<boolean>` 只在有效拖动结束时触发。

- [x] **红测 R4**：测试同页重复渲染、拖动中收到心跳、取消捕获、全屏容器切换和解绑。fake 记录宿主、内部文本与保存调用：

```js
// one host, no save on cancel or fullscreen relocation
assert.equal(hosts.length, 1);
assert.deepEqual(labels, ['今日','本次']);
assert.deepEqual(numbers, ['01:32:45','00:12:36']);
assert.equal(saves.length, 0); // pointercancel、失去捕获、缩放、全屏切换
```

- [x] 运行 `node --test tests/timer-view.test.js`，预期缺少视图。
- [x] 首次有效快照才创建单个 `position:fixed` 宿主和 closed Shadow Root，内置本地样式，按全局约束排版。仅改数字文本，不将时长或标识写入网页可读的宿主属性；不创建全屏遮罩或全局样式。
- [x] 仅在浮窗处理可信主键指针拖动；捕获指针、限制坐标，松开且发生移动才保存一次。拖动和保存期间旧快照不覆盖本地位置；取消、保存失败恢复已确认位置。`resize` 用 T5 重排，不保存临时坐标。
- [x] `fullscreenchange` 时将同一宿主移到可容纳子节点的全屏容器或恢复普通挂载点。原生视频等不可覆盖时不修改播放状态、不退出全屏。`remove()` 幂等释放监听、捕获和宿主。复跑测试，断言成功拖动只写一次及移除后监听数归零。

### Task 7：接入内容脚本并验证真实扩展

**Files:** 修改 `content.js:1–48`、`manifest.json` 的脚本顺序、`tests/manifest.test.js:24`、`tests/chrome-events.test.js` 原内容脚本用例；新增 `tests/content-timer.test.js`、`scripts/verify-floating-timer.mjs`，复用 T5 的测试上下文。

**Interfaces:** 静态脚本顺序见下。`content.js` 管理 T4 消息、T5 时钟和 T6 视图。每个文档用 `crypto.getRandomValues` 生成一次临时 `pageKey`，仅响应本扩展的探测，不写入存储或网页。

- [x] **红测 R5**：将原「内容脚本一律不建 DOM」限定为无关联或无有效响应；保留静默、单心跳和 BFCache 断言。用可控时钟、延迟响应和伪消息按实际顺序加载脚本：

```js
// no stale render after delete, no duplicate loops after pageshow
assert.deepEqual(manifest.content_scripts[0].js, ['src/content/timer-model.js','src/content/timer-view.js','content.js']);
assert.equal(visibilityCalls.length, 3); // 稳定可见，0、4、8 秒；非每秒轮询
assert.equal(hostCountAfterLateReply, 0);
assert.deepEqual(activeIntervalsMs.sort((a,b)=>a-b), [1000,4000]); // 恢复且有访问时
```

- [x] 执行 `node --test tests/manifest.test.js tests/chrome-events.test.js tests/content-timer.test.js`，预期脚本清单和显示断言失败。保留原版本、权限、无额外 CSS、无弹窗断言，禁止新增 `all_frames:true` 或网页可访问资源。
- [x] 按上述顺序加载经典脚本。先注册探测与失效监听，再立即上报可见性；可见时仅一个 4000ms 心跳，有快照时仅一个 1000ms 本地显示循环。失效时冻结旧推算并只读重取；明确 `null` 移除浮窗，临时失败不伪造零值，下一心跳重试。保存位置走独立写消息。
- [x] 用页面生命周期代次和请求序号过滤过期结果。`visibilitychange` 隐藏和 `pagehide` 停止两个循环、清理视图并上报不可见；再次可见或 `pageshow.persisted` 幂等恢复。删除或切站后晚到的旧响应无效；位置保存成功时同步更新显示缓存，丢弃保存前发起的请求，下次激活重新读取位置。退出全屏时重读一次快照并校准。复跑本任务单测，预期全绿。
- [x] 编写并运行 `node scripts/verify-floating-timer.mjs`：用 Playwright 自带 Chromium、临时 profile、拦截 HTTP(S) 的合成站点（如 `demo-site-123456.org`、子域名及另一可注册域名），通过真实管理页添加。以 CDP `DOM.getDocument({depth:-1,pierce:true})` 检查闭合影子树，不给产品加测试入口。验证 A1–A3、A5–A8 的可自动化部分，尤其移动后无需刷新且下一次确认时 IndexedDB 时长继续增长、打开数不变。失败非零退出，结束关闭上下文并清理临时数据，不接触日常配置。

### Task 8：同步隐私告知与交付验收

**Files:** 修改 `src/analysis/view.js` 的新增/删除提示、`tests/analysis-view.test.js` 的告知与删除测试、`README.md`、`PRIVACY.md`、`docs/current/project.md`、`docs/current/store-publishing.md`；完成时更新 `docs/README.md` 并归档本 Change。

**Interfaces:** 沿用 `createAnalysisView({document})` 的 `render(model)` 和既有同意、删除指令。仅变更告知内容，不增加配置字段或管理命令。

- [x] 在已有告知与删除确认测试中增加 `assert.match(dialog.textContent,/浮窗位置/)`、`assert.match(dialog.textContent,/不保存拖动轨迹/)`，删除确认另断言位置保留。先跑 `node --test tests/analysis-view.test.js`，应因缺少新告知失败。
- [x] 告知浮窗用途、按网站本地长期保存边和偏移、重拖覆盖、删历史保留、卸载移除；保留默认未选中且必填的同意框。中英隐私政策和本地商店文案区分必要 DOM 挂载与网页内容采集，不再笼统声称不接触 DOM。记录旧公开版本与待发布文案的区别，外部政策、商店分类和官网同步未核验不得称已完成。
- [x] 从根目录执行以下检查，要求语法与 JSON 解析成功、测试零失败、浏览器脚本零退出、无空白错误。记录实际覆盖，不以历史通过数量为门槛。

```sh
set -e
node --check background.js
node --check content.js
for file in src/*/*.js; do node --check "$file"; done
node -e 'JSON.parse(require("fs").readFileSync("manifest.json", "utf8"))'
npm test
node scripts/verify-floating-timer.mjs
git diff --check
```

- [x] 2026-12-19 按用户选择改用独立浏览器自动验收，在 `chrome://extensions` 重新加载未打包扩展并刷新测试页面，记录覆盖和限制。未操作日常 Chrome，未将自动化结果记为人工通过。
- [x] 先更新 `docs/current`，再将同名 spec、plan 移至 `docs/archive/2026-12/`，修复索引和相对链接，检查 current 行数及工作区。

### 验收记录（2026-12-19）

- 隔离 Chrome for Testing `151.0.7922.34`，临时用户目录和合成页面。A1–A3、A5–A8：单浮窗、刷新与导航、独立及继承标签、拖动与缩放、双向移窗、最小化与恢复、浏览器/网页/HTML 视频全屏、删除与隔离通过。
- A2 追加修复：最小化时曾出现页面仍可见且无焦点、窗口事件的情况。复现后增加回归，使用既有可见性心跳核对活动目标窗口状态，漏报时按最后确认时间暂停，恢复后接续同一次访问。`tests/webtrace-flow.test.js` 与 `scripts/verify-floating-timer.mjs` 均先失败、修复后通过。
- A4 使用隔离的模拟时钟，连续跨午夜和暂停跨午夜均与规格一致。A9 实际停止再唤醒后台、重启隔离浏览器，确认访问身份、时长及位置恢复。A10 由消息、存储、权限和告知回归覆盖。全量 `npm test` 182/182 通过。
- 限制：应用失焦、锁屏逻辑由模拟事件测试覆盖；未实际切换系统应用、锁定设备或验证系统专属全屏。未修改系统时间，未使用真实用户数据。
