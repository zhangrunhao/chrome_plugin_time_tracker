# WebTrace · Chrome Web Store 发布入口

> 最后更新：2026-12-22。使用[原商店条目](https://chromewebstore.google.com/detail/webtrace/efpighgeknabppbmfjpkfmebmnmckpgj)进行更新，不创建新条目。上传、提交审核和上架是三个不同状态。

## 版本与材料

| 版本 | 日期 | 变更 | 进度 |
| --- | --- | --- | --- |
| 1.3.0 | 2026-12-22 | 浮窗增加「今日打开」，同步告知、隐私说明及截图，采集范围不变 | [已送审](docs/archive/2026-12/2026-12-22-webtrace-1-3-release.md)，`Pending review`，审核通过后自动发布；官网已同步 |
| 1.2.0 | 2026-12-19 | 网页计时浮窗、按网站记忆位置、跨窗口及最小化计时修复 | 已上架，2026-12-22 核验公开条目版本 1.2.0 |
| 1.1.0 | 2026-10-19 | 双线趋势、按周回看、访问明细 | 已上架 |

## 开发者后台

[自动验收](AGENTS.md#自动化验收)通过后无需人工测试。用户明确确认本次发布后，由 Agent [自动发布并同步官网](docs/current/store-publishing.md#提交与更新步骤)。历史版本的发布授权不适用于新版本。

[发布手册](docs/current/store-publishing.md)集中维护下列可复制字段与核验结果，避免多处维护不同版本的声明：

- [上传包、校验值和审核状态](docs/current/store-publishing.md#130-送审状态)
- [商店文案、语言、分类及联系链接](docs/current/store-publishing.md#store-listing-可复制字段)
- [截图顺序与图标](docs/current/store-publishing.md#图片上传顺序) · [图片重现说明](store-assets/README.md)
- [单一用途、权限和数据分类](docs/current/store-publishing.md#privacy-practices-可复制字段) · [公开隐私政策](https://github.com/zhangrunhao/chrome_plugin_time_tracker/blob/main/PRIVACY.md)
- [审核测试说明](docs/current/store-publishing.md#test-instructions) · [发布范围与提交步骤](docs/current/store-publishing.md#提交与更新步骤)
