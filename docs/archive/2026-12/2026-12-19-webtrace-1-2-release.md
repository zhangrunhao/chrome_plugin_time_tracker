# WebTrace 1.2.0 商店送审记录

2026-12-19 15:24（Asia/Shanghai），WebTrace `1.2.0` 已在[原商店条目](https://chromewebstore.google.com/detail/webtrace/efpighgeknabppbmfjpkfmebmnmckpgj)提交审核，选定审核通过后自动发布。本记录封存送审结果，不代表审核通过或新版上架。

## 送审材料

- `webtrace-1.2.0.zip`：109,057 字节，35 个运行文件逐字节匹配 `23dd22b`。SHA-256：`2dbf70dd87c6da8906c16bd21a07cea8755f0de7c3f179a23bfd9c0cc8f27e85`。
- 商店截图来自 `4794267`，顺序为浮窗、仪表盘、添加网站。商店字段和审核说明见[送审时的发布手册](https://github.com/zhangrunhao/chrome_plugin_time_tracker/blob/e788ab1/docs/current/store-publishing.md)。分发设置为免费、公开、全部地区；数据披露为 `Web history` 和 `User activity`。
- WebTrace 官网前端 `e12a338` 已发布，三个入口与五个静态资源核验通过，见[官网发布记录](https://github.com/zhangrunhao/zhangrh.shop/blob/0c9cc9d/docs/archive/2026-12/2026-12-19-webtrace-1-2-release.md)。

## 提交与核验

- 使用日常 Google Chrome 159 和 macOS 辅助功能核对 Package：Draft `1.2.0`，Published `1.1.0`。提交后弹窗显示 `Your extension was submitted for review`，刷新 Status 页仍显示 `This draft is pending review.`。
- 随后用户提供的截图显示 `Pending review`。`Unable to publish` 的具体原因是 `You may not edit or publish an item that is in review.`，表示审核期间不能编辑或重复发布，并非拒审。未取消或再次提交。
- 15:39 无登录复核公开商店，HTTP 200，版本仍为 `1.1.0`，更新日期为 2026-10-19。审核结束后的状态以[发布手册](../../current/store-publishing.md#120-送审状态)和商店实际显示为准。
