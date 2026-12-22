# WebTrace 1.3.0 送审记录

2026-12-22 09:24（Asia/Shanghai）刷新 Chrome Web Store 开发者后台，原条目 `efpighgeknabppbmfjpkfmebmnmckpgj` 显示 `Pending review`，审核通过后自动发布。送审时[公开商店](https://chromewebstore.google.com/detail/webtrace/efpighgeknabppbmfjpkfmebmnmckpgj)仍为 1.2.0。

- 用户确认本次两仓 `main` 推送、官网部署和商店发布。运行代码 `b312206`，发布资料 `d7584f5`。浮窗显示同站今日打开次数，权限及采集范围不变。
- `webtrace-1.3.0.zip`：109,265 字节，SHA-256 `ea54d0443ea53a67e2efa83c0a0c6e8eb21514d93524876f77fea2bc68b7d0c5`，35 个文件逐字节匹配目标提交。186 项自动测试和 12 项纽约时区专项通过；实际解压目录通过隔离 Chrome for Testing 151.0.7922.34 回归。
- 官网前端 `472985a` 已上线，三页及五项静态资源与发布产物一致。核验官网中英政策及 GitHub 主页、支持和隐私链接，公开 raw 政策与本地文件一致。
- 送审前保存并回读详细描述、浮窗/分析页/添加网站三张截图和测试说明。测试账号字段为空。单一用途与五项权限理由一致，数据类别为 `Web history` 和 `User activity`，三项 Limited Use 已勾选。免费、公开、全部地区、非成人内容。
- 提交弹窗勾选 `Publish "WebTrace" automatically after it has passed review`，提交后显示 `Your extension was submitted for review`。刷新后 Status 为 `This draft is pending review.`，Package 显示 Draft 1.3.0、Published 1.2.0。后续以[发布手册](../../current/store-publishing.md#130-送审状态)和商店实际状态为准。
