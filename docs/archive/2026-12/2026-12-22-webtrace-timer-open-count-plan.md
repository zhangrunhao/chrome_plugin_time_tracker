# WebTrace 浮窗「今日打开」Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` to implement this plan task-by-task after approval. Steps use checkbox (`- [ ]`) syntax for tracking. 仅在另获委派授权时使用 `superpowers:subagent-driven-development`。

**Goal:** 在网页浮窗第三行显示「今日打开 N 次」，与同站分析页的今日概览一致。

**Architecture:** 后台把 `todaySummary.openCount` 加到已有快照。`src/background/timer-messages.js` 和 `content.js` 可原样透传，前者展开快照，后者把 `project()` 结果交给视图。

**Tech Stack:** Chrome MV3（Chrome 102+）、原生 JavaScript、闭合 Shadow DOM、IndexedDB、`node:test`、`fake-indexeddb`、Playwright。无构建步骤，不加依赖。

**Spec:** [网页浮窗：今日打开次数（A1–A7）](./2026-12-22-webtrace-timer-open-count-spec.md) · 2026-12-22，已在 `main` 实施并通过自动化验收；本 Change 不包含发布。

**验证结果：** [当前项目状态](../../current/project.md)记录了 186/186 自动测试、12/12 纽约时区专项及隔离 Chrome for Testing `151.0.7922.34` 的结果。2026-12-22 用户明确采用全自动化测试验收，取消原计划的人工测试步骤。人工确认仅用于启动本次发布。

## Global Constraints

- 顺序固定为「今日」「本次」「今日打开」；前两行保留 `HH:MM:SS`，第三行包含空格和单位，如 `0 次`、`12 次`。
- 不修改访问、报表、计时和删除规则；不新增查询、存储、权限、网络请求、消息类型或定时器。保留当前顶层文档校验和无访问时的 `null` 响应。
- 从仓库根目录执行，先检查 `git status --short --branch`，保留已有修改。每项通过后检查差异；未经单独授权不提交、不推送、不发布。

## Review Focus

1. 今日有新访问但还没有观看区间：已经算一次，其他网站不计入（任务 1）。
2. 继承子标签与独立标签并存：次数共享，「本次」不串用（任务 1）。
3. 午夜尚未收到新快照，或暂停跨日：不残留昨日次数，也不清掉本次时长（任务 2）。
4. 心跳失败或旧回复晚到：不回退次数，不复活已删除的浮窗（任务 2）。
5. 四字标签、多位数字和底边锚点：三行不挤压，旧位置偏好仍可用（任务 2、3）。

---

### Task 1：快照与分析页使用同一个次数（A1–A4、A6）

**Files:** `src/background/timer-snapshot.js`；测试 `tests/timer-snapshot.test.js`、`tests/webtrace-flow.test.js`。

**Interfaces:** `readTimerSnapshot(repository, target, now)` 异步返回 `null` 或 `{ at, running, todayMs, visitMs, todayOpenCount }`，新字段为非负整数。消息层另附 `position`。

- [x] **1. 快照断言。** 在 `timer-snapshot.test.js` 的前三个完整快照依次加 `todayOpenCount: 2`、`0`、`0`。`a restored visit…` 另有一条同日已结束的访问，应断言 `assert.equal((await readTimerSnapshot(repo, target, 20_000)).todayOpenCount, 2)`。另测跨日样本加两条不同 ID 的今日零时长访问（本站、异站各一），原标签应读到 `1`。
- [x] **2. 消息断言。** `only current top-level content…` 的两处快照均加 `todayOpenCount: 1`。新增 `inherited and independent tabs share only the site count`：用 `createWebTraceHarness` 在本地正午进入新配置的 `bilibili.com`，标签 1 确认、前进 4000 ms 再确认。`createTab` 创建继承标签 2（`openerTabId: 1`），仍为 `1`；再创建无 opener 的同站标签 3。依序把 `WEBTRACE_TIMER_READ` 的 `reply.data` 放入 `cards`：

```js
assert.equal((await h.getReport(site.id)).todaySummary.openCount, 2);
assert.deepEqual(cards.map(c => c.todayOpenCount), [2, 2, 2]);
assert.deepEqual(cards.map(c => c.visitMs), [4000, 4000, 0]);
```

- [x] **3. 验证失败。** `node --test tests/timer-snapshot.test.js tests/webtrace-flow.test.js`，预期缺少 `todayOpenCount`，而非测试环境错误。
- [x] **4. 实现。** 在 `readTimerSnapshot` 的非空返回对象加入 `todayOpenCount: todaySummary.openCount`。不使用 `todayVisits.length`，它可能包含昨天打开的访问。
- [x] **5. 验证通过。** 重跑步骤 3，所有用例通过，包括非顶层、旧文档和越权请求仍无法读取快照。

### Task 2：显示第三行，保持跨日、刷新和定位行为（A1–A7）

**Files:** `src/content/timer-model.js`、`src/content/timer-view.js`；测试 `tests/timer-model.test.js`、`tests/timer-view.test.js`、`tests/content-timer.test.js`、`tests/helpers/content-harness.js`。

**Interfaces:** `project({ at, running, todayMs, visitMs, todayOpenCount }, now)` 返回三个数字 `{ todayMs, visitMs, todayOpenCount }`；`createView().render(values, position)` 接收该对象及原位置，返回 `void`。

- [x] **1. 写跨日测试。** 在 `project only the last confirmation gap…` 中给 23:59:58 的 `s` 加 `todayOpenCount: 12`，完整对象断言补次数。覆盖运行、暂停、超过外推上限和收到新日快照：

```js
assert.equal(project(s, at + 1000).todayOpenCount, 12);
assert.equal(project(s, at + 2000).todayOpenCount, 0);
assert.deepEqual(structuredClone(project(s, at + 3000)), { todayMs: 1000, visitMs: 603000, todayOpenCount: 0 });
assert.equal(project({ ...s, running: false }, at + 60000).todayOpenCount, 0);
assert.equal(project({ ...s, at: at + 3000, todayOpenCount: 1 }, at + 4000).todayOpenCount, 1);
```

- [x] **2. 写视图测试。** 在 `one closed timer…` 传入 `todayOpenCount: 12`，断言 `assert.deepEqual(texts(), ["今日", "01:32:45", "本次", "00:12:36", "今日打开", "12 次"])`；原位更新为 0 和 1234，断言 `texts()[5]` 依次为 `"0 次"`、`"1234 次"` 且宿主不变。
- [x] **3. 对齐布局夹具。** 采用 180×112px。将 `content-harness.js` 的 `offsetHeight`、模型测试的 `box.h` 改为 112。600px 高视口底距 10px 对应 `top: 478`；`drag retains…` 的移动和释放点改为 `(30, 484)`，拖动及恢复后 `top` 均为 474，底距仍为 14。
- [x] **4. 刷新断言。** `content-timer.test.js` 的 `snapshot()` 默认加 `todayOpenCount: 1`，补齐两处文本数组，时长从 `.at(-1)` 改读 `[3]`。`visible timer updates…` 的失败循环中检查 `assert.equal(page.texts()[5], "1 次")`；保留 `[1000, 4000]`、消息次数及删除后不重挂的断言。
- [x] **5. 乱序断言。** 新增 `late heartbeat cannot replace a newer count`：挂起第 4 秒心跳，`page.deliver(invalidate)` 读回 `2`，再释放旧请求返回 `1`；两次回复后各 `await setImmediate()` 并检查 `assert.equal(page.texts()[5], "2 次")`。
- [x] **6. 验证失败。** `node --test tests/timer-model.test.js tests/timer-view.test.js tests/content-timer.test.js`，预期模型缺少次数、视图仍为两行。
- [x] **7. 传递次数。** `project` 复用本地午夜判断，返回 `todayOpenCount: at < midnight ? 0 : todayOpenCount`。次数不外推，时长保持原 4 秒上限。
- [x] **8. 渲染第三行。** `createClock(document, window)` 高度改为 112px。第三行独立跨两列，flex 两端对齐，左为「今日打开」，右为普通文本而非 `<time>`。首行强调只作用于直接子元素。`render` 按需更新 `${todayOpenCount} 次`，不重建宿主，定位继续使用实测宽高。
- [x] **9. 验证通过。** 重跑步骤 6，三组测试全部通过。

### Task 3：核对展示说明和真实浮窗，完成验收（A1–A7）

**Files:** `src/analysis/view.js`、`tests/analysis-view.test.js`、`scripts/verify-floating-timer.mjs`、`PRIVACY.md`、`README.md`、`CHROMEWEBSTORE.md`（仅标注未发布差异）、`docs/current/project.md`、`docs/README.md` 及本 Change 两份文档。

**Interfaces:** `inspectTimer(context, page)` 仍返回异步读取函数；非空结果在 `today`、`visit` 和原几何字段之外增加 `opens: string`（带单位）。不向网页暴露测试接口。

- [x] **1. 写告知测试。** 在 `renders a required local-only privacy confirmation…` 增加 `assert.match(dialog.textContent, /网页浮窗显示本站今日和本次有效观看时长，以及今日打开次数/)`。运行 `node --test tests/analysis-view.test.js`，预期旧文案不匹配。
- [x] **2. 校准文案。** 将 `src/analysis/view.js` 的浮窗告知首句改为「网页浮窗显示本站今日和本次有效观看时长，以及今日打开次数。」保留位置说明和主动勾选。同步 `PRIVACY.md` 第 3 节中英文及实际更新日、`README.md` 本地功能说明；不改采集范围，不暗示已发布。重跑步骤 1，预期通过。
- [x] **3. 检查真实浮窗。** `inspectTimer` 保留原识别条件，断言 `assert.equal(lines[4], "今日打开")`，返回 `opens: lines[5]`。首访检查 `assert.equal(card.opens, "1 次")` 和 `[x, y, width, height]` 为 `[1084, 80, 180, 112]`。首访后再刷新，连同子域名、继承子标签和移窗均检查 `1 次`。
- [x] **4. 比对独立访问。** 实测 `context.newPage()` 可能带同站 `openerTabId`，直接进入会继承原访问。最小化恢复后让新标签先进入合成异站 `other` 再进入 `home`，确认有两条独立访问；依次前置新旧标签，用 `until`（限 10 秒）等到各为 `"2 次"`。分析页默认选中最后添加的异站，先点击 `ui.locator(".site-option").first()`，再等本站 `#summary` 中「今日打开次数」的 `.summary-value` 为 `"2"`。关闭新增标签，继续删除流程，断言旧浮窗消失、异站首访和本站重进各为 `"1 次"`，本站位置保留。
- [x] **5. 执行回归。** 下列命令应全部退出 0，测试无失败，隔离浏览器走完所有断言；记录实际结果，不把浏览器缺失或跳过当通过。

```sh
node --check background.js
node --check content.js
node -e 'JSON.parse(require("fs").readFileSync("manifest.json", "utf8"))'
npm test
TZ=America/New_York node --test tests/local-date-range.test.js tests/timer-model.test.js tests/timer-snapshot.test.js
node scripts/verify-floating-timer.mjs
git diff --check
```

- [x] **6. Chrome 自动化验收。** 隔离配置的 `chrome://extensions` 已自动重载未打包扩展。合成页面验证 A1–A3、A6；A7 在 12 次独立进入后与分析页比对，拖到右下角、刷新、缩放至 125% 再恢复及切换网页全屏后仍保留 24px 右、下边距。A4、A5 由可控时钟、失败恢复及乱序测试覆盖。未操作日常 Chrome。
- [x] **7. 收尾。** 验收后先更新 `docs/current/project.md` 的本地实现与验证边界，不改写既有送审事实。按项目规则将本 spec 和 plan 一起移到 `docs/archive/2026-12/`，修复相对链接及 `docs/README.md` 索引。核对 `wc -l docs/current/*.md` 每份不超过 300 行、`git diff --check` 无错误、`git status --short` 仅有预期变更。外部政策、商店文案和截图随确认后的自动发布流程同步。
