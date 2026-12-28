<div align="center">

# 海斗年度回顾

**输入游戏 ID，把这一年的海克斯大乱斗翻成一本回忆册。**

[项目主页](https://mouseshuor.github.io/haidou-wrapped/)　·　[单人示例](https://mouseshuor.github.io/haidou-wrapped/solo/)　·　[六人示例](https://mouseshuor.github.io/haidou-wrapped/squad/)　·　[下载最新版](https://github.com/mouseshuor/haidou-wrapped/releases/latest)

[![海斗手记。一个游戏 ID，一个生成按钮。](screenshots/start.webp)](https://mouseshuor.github.io/haidou-wrapped/)

</div>

## 先翻两份回顾

点击图片即可打开互动示例。所有玩家和战绩都是虚构的，无需安装或输入 ID。

| [单人回顾 ↗](https://mouseshuor.github.io/haidou-wrapped/solo/) | [六人开黑 ↗](https://mouseshuor.github.io/haidou-wrapped/squad/) |
| --- | --- |
| [![单人示例中的常用英雄和胜率](screenshots/solo.webp)](https://mouseshuor.github.io/haidou-wrapped/solo/) | [![六人示例中胜率最高的一对搭档](screenshots/squad.webp)](https://mouseshuor.github.io/haidou-wrapped/squad/) |
| 哪个月玩得最多？谁是你的本命英雄？翻到最后，收下一张年度分享卡。 | 谁和谁一起最容易赢？谁的英雄海最深？最后给每位搭档颁一个奖。 |

手机左右滑动，电脑用方向键翻页。点「播放」自动放映，点「目录」直达想看的章节。可以保存单页图片，也可以从客户端导出整份 HTML。

## 生成自己的回顾

| 平台 | 下载 | 使用方式 |
| --- | --- | --- |
| Android | [安装包 APK](https://github.com/mouseshuor/haidou-wrapped/releases/latest/download/Haidou-Wrapped.apk) | 支持 Android 8.0 及以上，建议使用新版系统 WebView。 |
| Windows | [桌面版 EXE](https://github.com/mouseshuor/haidou-wrapped/releases/latest/download/Haidou-Wrapped.exe) | 64 位 Windows，需 .NET Framework 4.8 和 [WebView2](https://developer.microsoft.com/microsoft-edge/webview2/)。EXE 未签名。 |
| Edge 等 Chromium 浏览器 | [扩展 ZIP](https://github.com/mouseshuor/haidou-wrapped/releases/latest/download/Haidou-Browser.zip) | 解压后[加载解压缩的扩展](https://learn.microsoft.com/microsoft-edge/extensions/getting-started/extension-sideloading)，点击扩展图标。 |

**只看自己**　输入国服完整的 `游戏名#编号`，点「生成年度回顾」。无需登录、扫码或选择大区。有本机记录时会直接打开，获取最新战绩可点「查询记录」里的「更新」。

**和好友一起看**　点「批量查询」，每行填一个 ID，每批最多 6 人。每查完一人就保存在本机。再查下一批后，进入「查询记录」即可合看最多 10 人的年度表现。也可以在「搭档」中点选成员，随时重组。

**中断后接着查**　来源页显示「暂时中断」且有可用的「继续读取」按钮时，应用会尝试续读。也可以先看已经完成的成员。关闭应用后，已完成的战绩和待查名单仍在，重启后点「继续查询」。未读完的角色可能需要从来源页重新开始。

## 哪些数据会保留

- **在本机**　公开版没有预设账号。已查询的游戏 ID、战绩和待查名单保存在当前设备，最多 10 人。点「查询记录」可以单独删除或清空全部。卸载应用或清除应用数据会丢失本地记录，请先导出需要的回顾。
- **在来源站**　查询会将你选中的 ID 逐个提交至[海斗实验室](https://www.haidoulab.cn/jicha/report)，由绩查查提供数据。点「清空海斗实验室历史」只影响当前浏览器里的最近查询，不会删除 App 记录。服务方另有缓存，完整年报可能保留约 400 天，详见[来源站隐私政策](https://www.haidoulab.cn/privacy)。
- **在分享文件里**　导出的回顾会展示选中成员的昵称和汇总数据，不附带账号编号。分享前请确认内容。GitHub 项目主页只提供下载和模拟示例，不接收玩家查询。

<details>
<summary>统计范围和常见问题</summary>

**为什么场数可能不同？**

只统计来源站在报告年份提供的海克斯大乱斗，并排除不足 3 分钟的对局。来源记录缺失、隐藏或难以识别时，结果可能不完整。来源页的大区名称有时与常用大区不同，程序按完整游戏 ID 核对。

**6 人以上如何算胜率？**

每两人分别比较同队记录。10 人共有 45 对搭档，无需全员一起打过。来源未提供对局编号，应用使用开局分钟、时长和胜负匹配，可能漏配或误配。无法确认的组合不显示胜率。选择 2 至 5 人并有共同记录时，可点「只看全员同队」。

**为什么没有官方 MVP 和 SVP？**

免登录数据源未提供 WeGame 的官方勋章。年末颁奖是根据游戏表现生成的趣味称号。

**遇到网站验证或限流怎么办？**

请按来源页的提示处理。遇到限流请稍后再试。清空网站历史不会重置服务端限制。

</details>

## 开发与致谢

[构建与测试](DEVELOPMENT.md)　·　[示例数据生成器](examples/season.cjs)　·　[反馈问题](https://github.com/mouseshuor/haidou-wrapped/issues)　·　[校验下载文件](https://github.com/mouseshuor/haidou-wrapped/releases/latest/download/SHA256SUMS.txt)

反馈问题时请遮住游戏 ID、编号和报告链接，不要上传个人战绩、浏览器数据或签名文件。

项目基于时雨遥香制作、[ZZZZAN 维护的海斗手记](https://github.com/ZZZZAN/haidou-diary)改编，版式参考 [T3 Code Wrapped](https://github.com/pingdotgg/t3code)。感谢 [YearIn.LoL](https://yearin.lol/) 和 [rewind.lol](https://docs.rewind.lol/table_color_scales) 提供的搭档统计思路。

代码采用 [GNU AGPL v3](LICENSE.txt)。游戏原画、头像、字体、音乐和数据各自保留原有权利，详见[素材与上游说明](使用说明.txt)。本项目仅供个人非商业使用，与腾讯、Riot Games、海斗实验室及绩查查无隶属关系。

海斗年度回顾 is not endorsed by Riot Games and does not reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties.
