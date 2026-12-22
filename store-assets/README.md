# WebTrace 商店图片

产品截图：WebTrace 1.3.0，2026-12-22；品牌图标和宣传图生成日期：2026-09-03。

三张 1280×800 RGB PNG 均来自真实扩展，使用纯合成数据。生成脚本每次使用临时的隔离 Chrome 配置，不读取日常浏览器的历史、Cookie、账号或扩展数据。发布顺序见[商店手册](../docs/current/store-publishing.md)。

## 文件

- `screenshots/01-dashboard-1280x800.png`：仪表盘首页，展示三个示例网站、今日概览、14 天双线趋势和按周浏览按钮。
- `screenshots/02-add-site-1280x800.png`：网站管理对话框，展示浮窗时长、打开次数及位置的告知与默认未勾选的确认框。
- `screenshots/03-floating-timer-1280x800.png`：在[本地示例文章](../scripts/fixtures/reading.html)上展示实际运行的三行浮窗（今日时长、本次时长、今日打开次数），示例页本身不绘制计时器。
- `promo/small-promo-440x280.png`：商店 440×280 小型宣传图。
- `source/webtrace-brand-master.svg`：可审查的平面品牌图形源文件。
- `source/webtrace-brand-master.png`：1024×1024 透明品牌母版。
- `source/small-promo-imagegen-master.png`：宣传图的 ImageGen 原始母版。

## 重现方式

图标需要 ImageMagick：

```sh
npm run render:icons
```

真实扩展截图需要 Playwright 自带的 Chromium：

```sh
npm ci
npx playwright install chromium
npm run capture:store
```

默认加载仓库源码。验证发布包时，先解压到空目录，再用 `npm run capture:store -- <解压目录>` 和 `node scripts/verify-floating-timer.mjs <解压目录>`。本次截图来自实际解压的 ZIP，浏览器为 Chrome for Testing 151.0.7922.34。

脚本在隔离配置中注册示例网站、写入合成历史，拦截 HTTP(S) 访问，用本地文章模拟一次新的真实访问。第三张截图使用 640×400 视口与 2× 像素密度，确认真实浮窗走时且显示今日打开次数后截取整页可视区域。截图完成后关闭浏览器并删除临时目录。

## 宣传图生成说明

宣传图使用内置 ImageGen 模式生成，随后只做确定性缩放到 440×280。最终提示词为：

```text
Use case: ads-marketing
Asset type: Chrome Web Store small promotional tile, final aspect ratio exactly 11:7 (440×280).
Input images: Image 1 is the exact WebTrace brand mark and must remain visually faithful.
Primary request: Create a calm, premium promotional graphic for WebTrace, a local-only website time tracker.
Scene/backdrop: warm ivory editorial background with a restrained forest-green organic contour or time-trail motif.
Subject: place the WebTrace icon clearly on one side; balance it with the product name and one concise privacy message.
Style/medium: crisp flat graphic design, generous whitespace, strong hierarchy, understated productivity-tool aesthetic.
Color palette: forest green #315F49, warm ivory #FFF4D6, near-black #17211B, with only subtle pale-green accents.
Text (verbatim): "WebTrace" and "仅在本机记录"
Composition/framing: safe margins on all sides; large readable product name; no important detail near the crop edge.
Constraints: preserve the supplied icon design; render both text strings exactly once and exactly as written; no extra words, no tiny text, no fake browser chrome, no Chrome logo, no third-party marks, no screenshots, no gradients, no shadows, no 3D, no watermark.
```
