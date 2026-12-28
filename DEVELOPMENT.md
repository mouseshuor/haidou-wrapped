# 构建与测试

本项目基于[海斗手记的这次提交](https://github.com/ZZZZAN/haidou-diary/tree/930947492696379f37397db6eb49bd96fc3458fd)改编。原作者为 Bilibili 时雨遥香，ZZZZAN 维护上游仓库。

## 免登录查询

使用 Node.js 24 或更高版本。在仓库根目录执行命令。默认构建结果保存在 `outputs`。

- `scripts/build-guest.mjs` 读取字体、英雄素材、回顾模板和两份模拟示例。公开版从空名单启动，不内置玩家账号。开发时可用 `node scripts/build-guest.mjs windows` 或 `node scripts/build-guest.mjs android` 单独构建页面资源。
- `guest/query.js` 打开[海斗实验室的年度总结页](https://www.haidoulab.cn/jicha/report)。每个角色最多自动提交一次新查询。出现「暂时中断」时，客户端会核对游戏 ID、页码和已读场数，确认「继续读取」可以点击后再续读。同一进度点最多尝试 3 次，每次查询累计最多 8 次。遇到手动停止、验证或限流时不自动续读。
- `guest/library.js` 管理本机记录。每批最多 6 人，本机最多 10 人。每查完一人，就把已确认的战绩和未完成名单写入当前应用的本地存储。启动只恢复本机记录。点击「继续查询」才会请求未完成的角色。旧版本没有保存的记录无法恢复。
- `guest/manage.js` 区分删除本机记录和清空来源站历史。两种操作都需要用户确认。清空网站历史仅使用来源页面公开的操作按钮，不修改网站的缓存或服务端限制。
- `guest/source.js` 只读取上述页面显示的年报。它核对完整 ID、年份和明细行数，然后提取时间、英雄、胜负、击杀、死亡、助攻、伤害和时长。服务方负责从绩查查取数。项目不直接调用数据商的后端接口，不读取密码、令牌或 Cookie。来源站变更页面结构、关闭查询或限制访问时，客户端可能无法生成回顾。
- `guest/data.js` 校验数据并排除不足 3 分钟的记录。缺失和无法识别的记录在「搭档」里注明。来源未提供官方 MVP、SVP，不用其他数字替代。服务方可能[缓存年报约 400 天](https://www.haidoulab.cn/privacy)。
- `web/records.js` 和 `web/connections.js` 以北京时间的开局分钟、时长秒数和胜负匹配同队记录。来源没有提供对局编号，该方法可能漏配或误配。1 至 10 人可以比较各自的全年表现，2 至 5 人还可单独查看全员同队的交集。只查到一局也会显示战绩，无记录时胜率留空。
- `source/annual` 绘制互动回顾。保存时仅保留所选成员的昵称和回顾内容。适配新来源时，先检查生成的 HTML 中有无完整 ID、逐局明细或无关成员的数据。
- `node scripts/build-downloads.mjs` 生成 GitHub Pages 主页和两份互动示例，文件位于 `outputs/downloads`。示例由 `examples/season.cjs` 以固定种子生成，玩家 A 至 F 均为虚构角色。静态页面不接收玩家 ID。

## 构建客户端

### Windows

需要 64 位 Windows、.NET Framework 4.8、PowerShell 和 Microsoft Edge WebView2 运行时。

```powershell
./windows/build.ps1
```

也可双击 `build.cmd`。脚本从 NuGet 下载指定版本的 Microsoft.Web.WebView2，核对文件摘要后编译 `Haidou-Wrapped.exe`。本机回顾和来源页使用独立的 WebView2 环境。来源窗口禁用主机对象和 Web 消息通道。程序默认将浏览器文件保存在当前用户目录，必要时使用程序同级目录下的 `Haidou-Data`。请勿上传或转发此目录。

### Android

需要 JDK 21、Android SDK Platform 36 和 Build Tools 36.0.0。配置 `JAVA_HOME` 和 `ANDROID_HOME` 后执行以下命令。

```powershell
node android/build.mjs
```

开发版为 `outputs/Haidou-Wrapped-dev.apk`。签名发布时，在本机配置 `HAIDOU_KEYSTORE`、`HAIDOU_KEY_ALIAS`、`HAIDOU_KEY_PASS`，运行 `node android/build.mjs --release`。不要提交签名文件和密码。

`android/src/AnnualSource.java` 负责打开来源网页。远程网页没有原生接口。本机页面只能访问程序资源。下载回顾时，用户通过系统文件选择器指定位置。

### Edge 等 Chromium 浏览器

```powershell
node scripts/build-guest.mjs edge
```

[在 Edge 中加载解压后的扩展](https://learn.microsoft.com/microsoft-edge/extensions/getting-started/extension-sideloading)，选择 `outputs/guest/edge`。内容脚本只匹配 `https://www.haidoulab.cn/jicha/report*`，再核对来源和路径。扩展只处理来自自身查询页的消息。

### 自定义默认角色

在仓库外新建目录，放入 `role.json`，包含字符串字段 `id` 和 `region`。大区仅用于提示差异。可在同一目录中放置 `shortcuts.json`，内容为完整游戏 ID 的数组。默认角色与快捷名单合计不超过 10 人。以下命令把专用版和临时文件写入该目录。请勿公开这些文件或由此生成的安装包。

```powershell
node android/build.mjs --release --personal ../personal
./windows/build.ps1 -PersonalFolder ../personal
node scripts/build-guest.mjs edge --personal ../personal
```

## 测试

```powershell
node tests/privacy.mjs
node tests/lineups.cjs
node tests/mobile.cjs
node --test tests/guest.cjs
node tests/guest-browser.cjs outputs/guest/windows
node tests/guest-browser.cjs outputs/guest/android
node tests/guest-browser.cjs outputs/guest/android --batch
node tests/guest-browser.cjs outputs/guest/windows --batch
node tests/guest-edge.cjs
node scripts/build-downloads.mjs
node tests/previews.cjs
```

页面测试需要 Playwright、Microsoft Edge 和 Playwright 的 Chromium。先构建相应平台的资源。可用 `npm install --no-save --package-lock=false playwright` 和 `npx playwright install chromium` 准备测试环境。

测试通过本机模拟页面和虚构角色，覆盖第 6 人中断续读、重启恢复、清空网站历史、合并两批共 10 人、单条删除、清空 App 记录和离线重开。线上实测请先取得账号使用者授权。

更新预览图时，先运行 `node scripts/build-downloads.mjs --prepare-previews`，再运行 `node tests/previews.cjs --capture`。截图需要额外安装 `sharp`。重新构建下载页即可使用新图。发布前在全新检出目录里构建，运行 `node tests/privacy.mjs` 核对公开版空名单和模拟数据。不要把本机应用数据、调试配置、真实查询截图或个人版包提交到公开仓库。

## 旧版导出工具

以下为早期战绩文件和桌面客户端的兼容工具，与在线版查询分开。使用这些工具前可运行 `node source/build-win.mjs` 构建旧版，它会占用旧程序的输出路径。打包在线版前请重新执行 `./windows/build.ps1`。


「导入和高级工具」保留原版的报告导入、多人统计、海克斯查询、图片和 PDF 导出。原版 HTML 可能包含详细记录和其他人的昵称，分享前请确认范围。

### 从原版 HTML 离线导出

构建项目后，在仓库根目录运行以下命令。没有好友导出目录时，用 `-` 占位。命令不会覆盖已有文件。

```powershell
node source/export-year.mjs 年度回顾.html - 个人.html 多人.html
node source/export-year.mjs 好友版.html 好友战绩/批次 个人.html 多人.html --members members.json --badges badges.json
```

- `--members` 读取完整游戏 ID 的 JSON 数组，仅保留所选成员和本人，移除账号编号。选择同名昵称时会提示冲突。
- `--badges` 读取本人及所选好友已核实的 WeGame 或手机战绩标识。数组中每条记录包含 `t`（开局时间戳，毫秒）、`h`（英雄编号）、`k`、`d`、`a`、`w`（布尔值）、`member`（无编号游戏昵称）、`source`（`wegame` 或 `phone`）和 `badge`。胜方 MVP 用 `win`，败方 SVP 用 `loss`，已确认没有标识用 `none`。未核实的对局不填。时间、英雄、胜负和击杀、死亡、助攻必须与该成员的实际战绩完全一致。

### WeGame 战绩核对与本地 MCP

`wegame-mcp` 是本地查询程序。它读取已核实的逐局结果，不会自行登录 WeGame 或读取登录信息。实际勋章必须来自获授权的 WeGame 战绩详情或玩家提供的记录。先按开局时间、英雄、击杀、死亡、助攻和队伍核实获奖人。涉及多个来源时，直接核对的 WeGame 对局优先，避免混计。

准备独立目录，其中包含「数据」和「待核对」两个子目录。使用 Node.js 24 或更新版本，执行以下命令。

```powershell
npm ci --prefix wegame-mcp --ignore-scripts
node wegame-mcp/evidence.mjs index 核对目录 好友版.html
node wegame-mcp/verify.mjs 核对目录
node wegame-mcp/evidence.mjs export 核对目录 已核对勋章.json
```

可以把 UTF-8 CSV 文件放入「待核对」目录，按开局时间（北京时间，格式为 `MM-DD HH:mm`）、英雄、击杀/死亡/助攻、勋章和可选的昵称分列。若有已核对的「数据/WeGame对局勋章.json」，系统只读这份文件。每项包含本人对局字段 `t,h,k,d,a,w` 和 `recipient`，后者为我方获奖人昵称，本局勋章属于名单外玩家时填 `null`。未读到的对局不填入文件。

以 `node wegame-mcp/server.mjs 核对目录` 作为 MCP 标准输入输出服务，提供 `wegame_badge_totals`、`wegame_match_list` 和 `wegame_import_status` 三个只读工具。默认只看好友同队局，将 `sharedOnly` 设为 `false` 可以统计本人所有已核实对局。`scan_pages.py` 可选用 OpenCV 和 RapidOCR 识别本机保存的截图。服务不会采集屏幕，也不会把个人战绩打包进源码。

### 从年度版 HTML 导出视频

视频脚本需要 Node.js 24 或更高版本，以及支持 H.264 和 AAC 的 FFmpeg。可在仓库根目录安装渲染依赖，将 FFmpeg 加入可执行文件搜索路径，或用环境变量 `FFMPEG` 指定其完整路径。

```powershell
npm install --no-save --package-lock=false @napi-rs/canvas@1.2.1
node source/export-video.cjs 年度回顾.html 横屏.mp4
node source/export-video.cjs 年度回顾.html 竖屏.mp4 --portrait
node source/export-video.cjs 年度回顾.html 匿名版.mp4 --anonymous --30fps
```

默认以横屏 1920 × 1080、每秒 60 帧导出。竖屏为 1080 × 1920。匿名版用编号代替昵称，依然保留日期和比赛表现。导出只在本机运行，不会自动投稿。

## 来源和许可

年度回顾参考 [T3 Code](https://github.com/pingdotgg/t3code) 的年度回顾版式。原画与头像沿用海斗手记收录的游戏素材，配乐为本地改版所用的生成式器乐曲。

程序源码采用 [GNU AGPL v3](LICENSE.txt)。战力算法和历史查询参考 [Sona](https://github.com/WJZ-P/sona)，装备判定参考 [HexPrism](source/HexPrism-LICENSE.txt)。中文数据参考 [AramHex](https://github.com/czgreat/aramhex)，相关数据按 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) 标注。游戏原画、图标、音乐和字体各自保留原许可与权利归属。游戏素材仅供非商业用途。版本、改动、素材出处、使用方法及排错请见[使用说明](使用说明.txt)。

这是玩家制作的独立工具，与腾讯和 Riot Games 无官方关联。

海斗手记 is not endorsed by Riot Games and does not reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
