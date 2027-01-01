---
name: cross-platform-testing
description: 对 ms-ui 做真实的多端验证并给出改动前后对比：HBuilderX CLI 三端编译、Chrome 逐页巡检与真实点按输入、iOS 模拟器蒸汽模式逐页巡检与真实点按输入、Android 真机蒸汽模式的真实触摸与拖动测量、微信小程序产物检查与开发者工具运行。改了 uni_modules/ms-*、pages/、样式、manifest.json、pages.json 之后，或要回答「这次改动有没有改坏」「某个平台是否支持」时必须调用。只看编译日志或截图不算验证完成。
project: uniappx
---

# 多端验证（改动前后对比）

脚本在本技能的 `scripts/` 下，下文用 `$S` 表示 `.hbuilderx/uni-agent/skills/cross-platform-testing/scripts`。命令都在仓库根目录执行。

## 先记住四条

1. **蒸汽模式只在 App 端生效。** 编译日志第一行会写明：App 是「蒸汽模式」，Web 和小程序是「VDOM模式」（官方 `app-vapor.md`：编译到小程序和 web 时会以 VDOM 模式运行）。蒸汽相关的结论只能来自 App 端的结果。
2. **编译通过不等于能运行，Web 通过不等于小程序和 App 通过。** 每个平台单独给结论。
3. **先跑基线，再跑改动后。** 差异分三类：历史问题（基线就有）、测试噪声（见文末表）、本次引入。只有第三类要修，前两类要写进报告。
4. **没跑到的平台写「未验证」和原因，不写「支持」。** 不许靠删用例、屏蔽报错、跳过编译来让结果变好看。

## 准备

```bash
export HX_CLI=/Applications/HBuilderX.app/Contents/MacOS/cli   # Windows 是安装目录下的 cli.exe
"$HX_CLI" ver                      # 需要 5.33 或更高
"$HX_CLI" project list             # 项目要在列表里；没有就："$HX_CLI" project open --path "$PWD"
npm ci                             # playwright / pixelmatch / pngjs；浏览器用本机 Chrome，不另外下载
OUT=../.verify/$(date +%Y%m%d)     # 证据放仓库外，不进库
```

脚本遇到不认识的参数会报错并以退出码 2 结束，不会忽略它继续跑。看到退出码 2 先检查参数名有没有写错，不要当成「跑过了」。

基线用独立工作区，不在当前目录来回切分支：

```bash
git worktree add ../ms-ui-baseline <基线提交>
"$HX_CLI" project open --path "$(cd ../ms-ui-baseline && pwd)"
# 全部做完后：在 HBuilderX 里关闭该项目，再 git worktree remove ../ms-ui-baseline
```

下面每一步都对基线和改动后各做一次，输出分别放 `$OUT/before` 和 `$OUT/after`。

## A. 三端编译

```bash
bash $S/compile.sh "$PWD" $OUT/after web mp-weixin app-ios
```

每个平台输出一行归纳，例如 `== app-ios rc=0 … | 模式=蒸汽模式 字节码 script lang：ts 当前工程121个页面 | 编译成功标记=1 编译错误=0 样式告警=N 属性告警=N`，后面跟着告警的分类计数。完整日志在 `compile-<平台>.log`。

判定：

- `编译错误` 必须是 0，`编译成功标记` 必须是 1。
- `app-ios` 那一行必须是 `模式=蒸汽模式`。这是「manifest 配置真的生效」的证据，只看 manifest.json 不算。
- `script lang：ts` 是工程的**默认**脚本语言，文件里显式写了 `lang="uts"` 时它照样显示 ts。要证明源码已经是 ts，用迁移技能的 `audit.mjs` 看各文件的 `lang` 统计。
- 告警数和基线逐类比较，多出来的要处理或在报告里说明。

**Web 预览（B 节起的那个）在跑时，`compile.sh` 会跳过 `web`**：输出 `== web 跳过，没有编译 …`，退出码 3。HBuilderX 5.34 实测，预览在跑时再做「仅编译」，预览会被顶掉（5173 没人监听了），仅编译的进程自己还一直不退出。预览开着时也不需要再单独编译 Web：Web 是按需编译的（日志里有「vite是按需编译」，121 个页面的工程仅编译只要一两秒），「仅编译」只证明工程起得来，每个页面编不编得过要看 B 节的逐页巡检。确实要单独编译就先停掉预览。App、小程序的仅编译在对应的运行开着时实测能正常跑完。

## B. Chrome 逐页巡检

```bash
"$HX_CLI" launch web --project "$PWD" --continue-on-error true > $OUT/after/web-launch.log 2>&1 &
# 等日志出现「编译成功」，地址在 "Local: http://localhost:5173/" 这一行
node $S/web-crawl.mjs http://localhost:5173 $OUT/after/web                 # 亮色，输出在 web/light
node $S/web-crawl.mjs http://localhost:5173 $OUT/after/web --theme dark    # 暗色，输出在 web/light-theme-dark
node $S/web-crawl.mjs http://localhost:5173 $OUT/after/web --scheme dark   # 系统外观是深色，输出在 web/dark
node $S/web-diff.mjs $OUT/before/web $OUT/after/web $OUT/web-diff --scheme light
node $S/web-diff.mjs $OUT/before/web $OUT/after/web $OUT/web-diff --theme dark
```

**暗色有两种跑法，看的东西不一样。** `--theme dark` 在页面加载后给页面根节点加 `ms-theme-dark`：只有页面内容变暗，原生导航栏还是亮的；它不经过主题运行时，改动前后的对比用这一组。`--scheme dark` 让浏览器上报深色外观：示例工程默认跟随系统（`uni_modules/ms-ui/common/theme.ts`），页面和导航栏一起变暗，和用户看到的一样；每页都是全新的浏览器上下文，没有存下的选择。两种跑完都必须确认真的变暗了（第二种把目录换成 `dark`）：

```bash
node -e 'const r=require(process.argv[1]);console.log([...new Set(r.map(x=>x.bgVar))])' "$(cd $OUT/after/web/light-theme-dark && pwd)/report.json"
# 暗色应输出 [ "#1c1c1e" ]（theme-vars.scss 里暗色的 --ms-color-bg）；输出 #ffffff 说明没切过去
```

`web-crawl` 按 `pages.json` 的全部路由逐页打开（390×844、触摸设备），记录控制台报错、页面异常、失败请求、节点数，截首屏图和长图；最后一行 `SUMMARY … pages= loaded= failed= pagesWithErrors=`。只跑部分页面加 `--only <路由子串>`。

判定：`loaded` 等于 `pages`；逐页报错内容与基线一致；首屏像素差超过阈值（默认 0.5%）的页面逐个打开差异图看原因。

## C. Chrome 真实点按与输入

```bash
node $S/web-interact.mjs http://localhost:5173 $OUT/after/web-interact --concurrency 4
node $S/web-interact-diff.mjs $OUT/before/web-interact $OUT/after/web-interact --out $OUT/web-interact-diff.json
```

每页分三段，用的是真实触摸事件和真实键盘输入，不是直接调函数：

1. 点按测试锚点（`id` 以 `probe-` 开头）和被测组件根节点；
2. 按文档顺序点按页面上绑定了点击或触摸事件的元素（默认每页最多 24 个，`--max-clicks` 可调）；
3. 点按输入框聚焦后敲字。

每一步之后记录：页面探针状态（演示页 `__MS_DEMO_PROBE__` 的 `get*` 方法）、页面文字的增减、节点数变化、是否跳转、新增报错。页面时钟是可控的（加载后暂停，每步固定推进），所以倒计时、自动消失的提示在两轮里表现一致。

判定：`web-interact-diff` 打印的 `有差异的步` 应为 0。不为 0 时按分类（目标、点中、探针状态、页面文字、输入值、跳转、新增报错）逐条看，并用 `--only <页面>` 把那一页前后各重跑一遍确认能否复现。`软差异`（节点增减、仅数字不同）默认不计入，要看加 `--strict`。

同一个版本连跑两遍再互相对比，可以得到这套测试自身的噪声水平；第一次在新机器上用时先做这一步。

## D. iOS 模拟器（蒸汽模式的真实运行）

### D1. 逐页巡检

```bash
xcrun simctl list devices available          # 选一台，记下 UDID
xcrun simctl boot <UDID>
"$HX_CLI" launch app-ios --project "$PWD" --iosTarget simulator --deviceId <UDID> > $OUT/after/ios-launch.log 2>&1 &
# 等日志出现「已启动」
node $S/ios-crawl.mjs "$PWD" <UDID> $OUT/after/ios-launch.log $OUT/after/ios
node $S/ios-diff.mjs $OUT/before/ios $OUT/after/ios $OUT/ios-diff      # 121 页要跑一分钟左右
```

`ios-crawl` 通过 HBuilderX 自带的 `uniappx-vapor-devtools` 逐页 reLaunch、核对路由、截图、读取整棵节点树，并把运行日志按页归档。`ios-diff` 比较每页的节点数、标签构成、文字、日志和首屏像素；两个目录都必须是 `ios-crawl` 的输出目录（里面有 `report.json`），给错目录会报错并以退出码 2 结束。

判定：`navOk`、`routeOk`、`shotOk`、`treeOk` 都等于页数；有报错日志的页数与基线一致；结构或日志有差异的页面逐个解释。怀疑是时序造成的，用 `--only <页面> --settle 4000 --merge` 把基线和改动后各重跑一遍再比（`--merge` 保留报告里的其它页）。`treeOk` 少于页数表示有页面的节点树没读全，这些页的结构和文字「未比较」，不能写成「一致」。

### D2. 真实点按与输入

devtools 只能导航、截图、读节点和样式，不能点按。点按用 WebDriverAgent（开源，Apache-2.0）：它装在模拟器里，通过系统的测试框架发触摸和键盘事件，和手指点屏幕走同一条路径。它只是测试工具，装在仓库外，不进库。

```bash
# 一次性准备（需要 Xcode；首次编译几分钟，产物约 200 MB）
mkdir -p ../.verify/wda && (cd ../.verify/wda && npm init -y >/dev/null && npm i appium-webdriveragent)
W=$(cd ../.verify/wda && pwd)
xcodebuild build-for-testing -project $W/node_modules/appium-webdriveragent/WebDriverAgent.xcodeproj \
  -scheme WebDriverAgentRunner -destination "platform=iOS Simulator,id=<UDID>" \
  -derivedDataPath $W/dd CODE_SIGNING_ALLOWED=NO > $W/build.log 2>&1      # 末尾要有 TEST BUILD SUCCEEDED

# 每次验证：起服务并保持运行
xcodebuild test-without-building -project $W/node_modules/appium-webdriveragent/WebDriverAgent.xcodeproj \
  -scheme WebDriverAgentRunner -destination "platform=iOS Simulator,id=<UDID>" \
  -derivedDataPath $W/dd > $OUT/wda.log 2>&1 &
curl -s http://127.0.0.1:8100/status | grep -c 'ready to accept commands'   # 输出 1 才算起来

"$HX_CLI" uniappx-vapor-devtools --command list      # 找到本项目那条会话的 port（跑过 ios-crawl 就有）
node $S/ios-touch.mjs $OUT/after/ios-launch.log $OUT/after/ios-touch --port <port> \
  --skip feedback/upload,display/image-group,media/camera
node $S/ios-touch-vs-web.mjs $OUT/after/web-interact/interact-report.json $OUT/after/ios-touch/touch-report.json
node $S/ios-touch-diff.mjs $OUT/before/ios-touch $OUT/after/ios-touch     # 基线也跑过时
```

`ios-touch` 每页分三段：

1. 点按测试锚点（`id` 以 `probe-` 开头）的中心；中心没落在可点的元素上时，改点锚点里带按压态的元素（报告里的 `via`）；
2. 点按页面上带按压态（`hover-class`）的元素，同一种元素每页最多 3 个、合计最多 6 个（`--per-class`、`--max-press`）。iOS 的节点树里读不到事件监听，按压态是「这个元素设计成可点」的标记，所以组件的可点元素要写 `hover-class`，否则这一段点不到；
3. 点按输入框聚焦后用系统键盘敲 `Ab12`，读输入框的值；值没变但页面上多出了文字也算敲进去了（验证码框把字画在格子里），报告里的 `evidence` 写明依据是 `value` 还是 `text`。

每一步在点按前后各读一次完整节点树，结论分三种：`dom`（文字、节点数、class / style / value 有变化，或跳转、弹出系统弹窗）、`visual`（节点树没变但截图变了，比如画布和原生提示）、`none`（完全没反应，留一张 `*.none.png`）。有反应的步骤之后会重新打开页面，下一步从干净状态开始。最后一行 `SUMMARY … steps= hit= dom= visual= none= notHit= stepsWithErrLines= idleNoisePages=`。

判定：

- `stepsWithErrLines` 为 0，或报错内容与基线一致。
- `none` 逐条解释。合理的只有：禁用态、已经是选中项、纯展示元素。解释不了的用 `--only <页面>` 重跑，对着 `*.none.png` 看点按落在哪里。
- `ios-touch-vs-web` 打印的「浏览器有反应、iOS 没反应」应为 0。这一类是只在蒸汽模式下出问题的候选，要逐个查到原因。浏览器那份报告里的节点数只在页面记录带 `nodeScope: "body"` 时采信，旧报告会打印一行「注意」。
- 输入框 `none` 要对着 `*.none.png` 看：实测过一次是输入框整个被固定导航栏盖住（占位比导航栏矮），点到的是导航栏。这类问题在 Chrome 里看不出来，因为浏览器的状态栏高度是 0。
- 标了「自己会变」的页面（倒计时、轮播、动画）不碰它也在变，这些页上的「有反应」不能直接采信，要看报告里变化的文字是不是点按带来的。

范围和限制（要写进报告）：

- 会调起系统界面的页面（相册、相机、原生图片预览）用 `--skip` 跳过：系统界面盖在应用上面，重新打开页面关不掉它，后面的点按会全落在系统界面上。这几页单独手工点，没点就写「未验证」。
- 逐页点按只做「点一下」和「敲字」。「在组件里拖动时页面有没有跟着滚」用 `app-drag-scroll.mjs` 量（用法见 F1；iOS 上不带 `--android`，用 `--port` 指定会话）。别的拖动、滑动、画一笔用 `ios-driver.mjs` 的 `dragScreen` / `stroke` 另写场景脚本。
- 页面坐标换算成屏幕坐标时假定页面贴着屏幕底边，带底部标签栏的页面要给 `createDriver` 传 `offsetY`。

### D3. devtools 命令行的实测行为（HBuilderX 5.34，手工调用时要知道）

| 行为 | 后果 | 做法 |
| --- | --- | --- |
| 输出超过约 0.5 MB 时什么都不打印、退出码 0（实测 3866 个节点的页面整树 2.1 MB，约一半的调用读空；0.5 MB 以下连读几十次没读空过） | 把「读空」当成「页面是空的」 | 脚本已改成读空就分块读（`get-document --depth 8` 加逐个 `describe-node`）；手工读大页面时深度不要超过 10 |
| `describe-node` 返回的是上一次 `get-document` 时的快照（实测：点按把文字从 `none` 改成 `click danger` 后直接读，还是 `none`） | 把「读到的没变」当成「点按没生效」 | 交互之后先调一次 `get-document`（只读两层也算），再读节点 |
| `box-model` 的坐标相对页面可视区域（导航栏下方），随滚动实时变化 | 直接拿去当屏幕坐标会点偏一个导航栏的高度 | 屏幕纵坐标 = 节点纵坐标 +（屏幕高 − 页面高），`ios-driver.mjs` 的 `measure()` 已算好 |
| `page capture-screenshot --full-page` 只截到可见区域 | 以为拿到了长图 | iOS 上只比首屏；要看下方内容就先滚动再截 |
| 节点树里没有事件监听信息 | 找不出「哪些元素可点」 | 用 `uniProperties.properties.hoverClass` 找带按压态的元素 |
| `--command status` 的输出里带本地会话地址和令牌 | 整段贴进日志或报告会把令牌带出去 | 只取需要的字段（如 `runtimeState`） |

## E. 微信小程序

### E1. 编译、组件登记检查、运行

```bash
bash $S/compile.sh "$PWD" $OUT/after mp-weixin      # 产物在 unpackage/dist/dev/mp-weixin
node $S/mp-using-check.mjs unpackage/dist/dev/mp-weixin            # 退出码 0：用到的组件都登记了
/Applications/wechatwebdevtools.app/Contents/MacOS/cli islogin     # 必须是 {"login":true}
/Applications/wechatwebdevtools.app/Contents/MacOS/cli open --project "$PWD/unpackage/dist/dev/mp-weixin"
```

- **编译完先查组件登记。** 模板里用到的自定义组件要在同名 `.json` 的 `usingComponents` 里登记（或在 `app.json` 里全局登记）。没登记的标签小程序不渲染，编译和 Console 都不报错，看到的只是组件里少了图标、图片、按钮。`mp-using-check.mjs` 逐个模板核对，列出没登记的标签，有就以退出码 1 结束。实测（HBuilderX 5.34）：`manifest.json` 的 `mp-weixin.optimization.subPackages` 开着时，每次编译都有十几个模板丢登记，数量不固定（13–18 个）；关掉以后 244 个模板一个不丢。本项目已经把它关掉，所以结果应为 0 个；不是 0 先看这个开关有没有被打开，报告里列出受影响的组件。关掉的代价是组件全部留在主包：主包原始大小 1166 KB → 2497 KB，压缩后估算 699 KB → 1233 KB（上限 2048 KB；估算方法和推测的成因见 `docs/vapor-upgrade/upstream-issues.md` 第 4 节）。
- 开发者工具**必须已登录**。未登录时模拟器不会启动，自动化接口会全部超时，这种情况的结论只能写「编译通过，运行未验证（开发者工具未登录）」。登录要扫码，只能由人完成。
- 登录后在模拟器里逐个进入改动涉及的演示页，实际点按和输入，看调试器 Console 有没有报错，并截图。演示页在小程序端把探针挂在 `getApp().globalData['__MS_DEMO_PROBE__']`，可用来读状态。
- 组件在小程序端按虚拟节点编译，写在组件标签上的 `id` 会落到组件内部的根 `view` 上，写选择器时按这个结构找。

### E2. 自动化的实测行为（基础库 3.17.6，miniprogram-automator 0.13.0）

`miniprogram-automator` 不在 `package.json` 里，需要时 `npm i --no-save miniprogram-automator`。先让开发者工具打开自动化端口，再用 `automator.connect({ wsEndpoint: 'ws://localhost:9420' })` 连：

```bash
/Applications/wechatwebdevtools.app/Contents/MacOS/cli auto --project "$PWD/unpackage/dist/dev/mp-weixin" --auto-port 9420
```

连上以后先确认模拟器里跑的是刚编译的这份产物：`await mp.evaluate(() => __wxConfig.pages.length)` 要等于产物 `app.json` 里主包加分包的页面数。

| 行为 | 后果 | 做法 |
| --- | --- | --- |
| `page.$`、`page.$$` 只选得到页面模板里写的 `id` 和类名（写在组件标签上的也算）；组件自己模板里的类名选不到（`.ms-tag`、`.ms-icon`、`.ms-badge` 都是 0 个） | 把「选不到」当成「没渲染」 | 用 XPath：`page.xpath('//*[contains(@class,"ms-icon")]')` 返回第一个 |
| `page.getElementsByXpath()` 抛 `Cannot read properties of undefined (reading 'map')` | 一次取不了多个节点 | 用 `page.send('Page.getElementsByXpath', { selector })`，返回节点描述的数组；要调节点的方法，用 `miniprogram-automator/out/Element` 的 `Element.create(page.connection, { ...描述, pageId: page.id }, page.elementMap)` 包一层 |
| `tap()`、`touchstart()`、`touchmove()`、`touchend()` 是向节点派发事件，不是物理触摸 | 「派发了有反应」不等于「手指点得到」 | 报告里写明用的是派发事件；要按坐标发触摸，用 `mp.CDP().sendCommand('Input', 'dispatchTouchEvent', { type, touchPoints: [{ x, y, id: 0 }] })`，`type` 是 `touchStart`、`touchMove`、`touchEnd`（实测滑块横拖 60：值 40 → 68，`change` 8 次）。演示页整页放在 `scroll-view` 里，页面本身不滚，坐标直接用 `element.offset()` 加上尺寸的一半 |
| 向节点派发一对 `touchstart`、`touchend`，中间没有挪动，开发者工具自己会补一次 `tap`；中间用 `touchmove` 挪了 14px 就不补（实测步进器按钮：只派发触摸加 1，再调一次 `tap()` 加 2） | 带触摸的一轮再手工调 `tap()`，一次点按算成两次 | 带触摸的一轮不再另外调 `tap()`；只想触发点击处理时单独调 `tap()` |
| 编译完模拟器有时停在半加载状态：Console 报 `Cannot read properties of undefined (reading '$vm')`，页面上组件的类名和文字全是空的（实测 3 次编译遇到 1 次，等了 3 分钟没有恢复） | 选不到节点，被当成组件没渲染 | 重新执行一次上面的 `cli auto …` 再连（实测执行后节点都选得到，报错消失）；开测前先数一下目标节点，是 0 个先看 Console |
| 按坐标发触摸时，`touchEnd` 传空的 `touchPoints`，手指不算松开 | 下一次按下被当成接着拖，页面先跳一段（实测：上一次停在纵坐标 229，下一次从 106 按下再往上拖 30，滚了 153） | `touchEnd` 也带上最后那个点（带上以后拖 60 滚 60，拖 30 滚 30） |
| 两种触摸都带着外层 `scroll-view` 一起滚，元素上绑的是 `catchtouchmove` 也照滚（8 个组件里竖着拖 60，其中 7 个绑的是 `catchtouchmove`：派发事件都滚 64，按坐标都滚 60，和拖普通文字一样） | 「在组件里拖动，页面跟不跟着滚」在模拟器里用自动化量不出来 | 这一项写「未验证」；要结论就在真机上由人拖着看 |
| `page.$('#id')` 选写在组件标签上的 `id`，拿到的是组件的宿主节点：`tagName` 是 `component`，尺寸是 0，对它 `tap()` 组件没有反应（实测 `ms-switch`：点宿主节点不切换，点里面的根 `view` 才切换） | 把「点了没反应」当成组件坏了 | 对拿到的节点再选一次组件的根类名：`(await page.$('#id')).$('.ms-switch')`，对它 `tap()` |
| `page.$$('#外层 >>> .里层')` 返回的是外层节点，不是里层那个 | 以为点到了组件里面，实际点的是外层 | 先 `page.$('#外层')` 拿到组件的根节点，再对它 `.$('.里层')`；或者用上面的 XPath |
| `element.input(v)` 是把输入框的值整个换成 `v` | 想模拟「接着敲一个字」，组件却当成整段替换（实测 `ms-mention`：整个换掉时候选项不出来，接在原值后面才出来） | 先读当前值，再 `input(当前值 + 新敲的字)` |
| `element.style('white-space')`、`element.style('overflow')` 读出来是 `null` | 没法用计算样式判断截断有没有生效 | 看尺寸：`element.size()` 的高度除以行高得行数，`offset()` 加宽度和容器的比，看有没有超出 |

## F. Android 真机、鸿蒙

### F1. Android 真机（蒸汽模式的真实运行）

用 HBuilderX 自带的 adb，不用另装 Android SDK。手机要打开「USB 调试」并在弹窗里允许这台电脑，这一步只能由人完成。

```bash
ADB=/Applications/HBuilderX.app/Contents/HBuilderX/plugins/launcher-tools/tools/adbs/adb
$ADB devices          # 要有一行的状态是 device；unauthorized 表示手机上还没点允许
# 只连了一台设备时 --deviceId 可以不写（CLI 帮助：不指定时用第一台）
"$HX_CLI" launch app-android --project "$PWD" --deviceId <序列号> > $OUT/after/android-launch.log 2>&1 &
# 等日志出现「已启动」；日志开头「编译器版本」那一行要写着「蒸汽模式」
bash $S/android-ready.sh "$PWD"          # 退出码 0 才往下做；每一轮测试前都跑一次
node $S/app-drag-scroll.mjs "$PWD" form/sign-board \
  '.ms-sign-board__canvas~0=0,-60' '.demo-part-desc~0=0,-60' --android
```

`android-ready.sh` 依次确认四件事，哪一件不过都退出 1 并写明原因：

1. 屏幕亮着，不在锁屏界面。熄着就点亮，不带密码的锁屏界面就划开；带密码的不碰，由人在手机上解锁。脚本不改手机的设置，息屏时间到了屏幕照样会熄。
2. 本机的编译产物在设备上一个不缺。
3. 调试会话在，并且连着；没连上就先看设备到电脑的端口转发在不在，丢了就补上，再让应用带着连接信息重启。
4. 页面实际读得到。只看会话状态不够：屏幕熄着时状态照样是 `connected`。

`app-drag-scroll.mjs` 量「在元素里按下拖动，页面跟着滚了多少」，每个目标打印一行拖动前后的位置。上面那条命令在实测的手机上打印：签名板画布里拖 60，页面滚了 0.0；对照的普通文字上拖 60，页面滚了 45.3。参数说明在脚本开头，要点：

- 目标里要带一个对照：同一页上不处理触摸的普通元素（例子里的 `.demo-part-desc~0`）。对照滚了，「组件里拖动页面没滚」才算数。整轮没有一个目标出现变化时脚本以退出码 1 结束，因为分不清是组件拦住了，还是触摸没到页面。
- `--read <选择器>` 在每次拖动前后读一段文字，用来看组件自己的状态（当前值、事件次数）。匹配到的是输入框时读它的当前值；`<选择器>~n` 只读第 n 个。
- `--steps 24` 是慢拖；`--hold 800` 是按住 0.8 秒再拖；`--tail 800` 是拖到终点后再按住 0.8 秒才松手；`--cancel` 是拖完不松手，改发「触摸被系统打断」，只有 Android 发得出来。
- 写的时长是下限，实际按得更久：实测 `--hold 1000 --steps 1 --tail 40`，手指实际按住约 1.1 秒（Android）和 1.3 秒（iOS）。要看精确的节奏，让页面自己记下每次事件的时刻，再用 `--read` 读出来。
- 脚本只给数字，「该不该滚」由人对着数字判断。
- iOS 模拟器上同样能用：不带 `--android`，用 `--port` 指定会话，触摸走 WebDriverAgent（见 D2）。

别的场景（点按、敲字、画一笔、截屏）用 `android-driver.mjs` 写：`createAndroidDriver({ port: androidSessionPort(仓库根) })` 的返回值和 `ios-driver.mjs` 的 `createDriver` 一样，只有 WebDriverAgent 才有的几项（系统弹窗、切应用）不能用。

范围和限制（要写进报告）：

- 只在一台 Android 10 真机上验证过。模拟器、别的系统版本没试过。
- 已启动蒸汽调试会话后可运行 `node $S/android-crawl.mjs --project "$PWD" --out "$OUT/after/android" --launch-log "$OUT/after/android-launch.log"`。多设备指定 `--serial`，非默认基座指定 `--package`。可用 `--only`、`--skip`、`--limit` 小批运行，`--resume` 续跑，`--merge` 保留未重跑页面。每轮用独立目录，切勿跨版本续跑。
- 检查 `report.json` 的路由、焦点、PID、截图、DOM 和日志状态。静态巡检不计入交互录屏台账，仍须逐页实操与审帧。
- 触摸用 monkey 的脚本模式逐个注入；量滚动距离时到终点停一下再松手。不用 `adb shell input swipe`：它松手时带惯性，量出来的滚动距离偏大，还随用时变（实测同样拖 60：用时 300 毫秒滚 55.6 和 56.8，600 毫秒 49.5，1000 毫秒 46.5；逐个注入两次都是 45.3）。也不用 `input tap`：它的按下和抬起之间没有间隔。
- 屏幕熄着或停在锁屏界面时，驱动拒绝注入并报错。这时触摸到不了应用，系统却照样报「全部注入」（实测：息屏 3 秒后拖一段普通文字，页面滚了 0，屏幕亮着时滚 45.3）。
- `typeText` 只能输入英文、数字和常见符号。
- 读节点的文字时，Android 给的是屏幕上实际显示的字：被截断的 `<text>` 读到的是截断以后带「…」的那一段，iOS 读到的是完整文字（实测同一批超长文字：iOS 按整段找得到；Android 按整段去找，图片组标签和表格单元格都是 0 个，改成只比开头 4 个字就找到了）。按文字找节点时只比开头几个字。

### F2. 鸿蒙

需要对应的设备或模拟器和开发环境（`"$HX_CLI" launch app-harmony --help`）。环境不具备时不做任何推断，报告里写「未验证：本机没有 …」。没有 Android 设备时 F1 也这样写。

## G. 自己处理触摸的组件：除了「点一下」必测的三种手势

逐页点按（C、D2）只做「点一下」。组件绑了 `touchstart`、`touchend`，或者靠触摸来算点按、长按的，「点一下」全过也可能有下面的问题。改动后三种手势都用真实触摸各测一次：App 两端用 `app-drag-scroll.mjs`，目标里带一个普通文字做对照，`--read` 读组件的值或事件次数。

| 手势 | 目标怎么写 | 应该看到 |
| --- | --- | --- |
| 在它上面划过去 | `'<目标>=0,-60'`，快划一次，加 `--steps 36` 慢划一次 | 页面滚的距离和对照一样；组件的值、事件次数不变 |
| 按下，挪开一点再松手 | `'<目标>=14,0'` 和 `'<目标>=0,-14'` | 不算点按；`'<目标>=6,0'` 这样的小抖动仍算点按 |
| 按住不动再松手 | `'<目标>=0,0' --hold 1000 --steps 1 --tail 40` | 有长按功能的按自己的节奏动作，松手后不多算一次；没有的最多算一次点按 |

- 浏览器里手指挪出二十多像素之前页面收不到 `touchmove`（Chrome 按触屏打开实测）。靠 `touchmove` 判断「挪开了」的逻辑在 Web 上慢划时会晚一拍，结论按端分开写。
- iOS 上按住约 1.5 秒再松手，平台不发 `click`（实测关掉长按的步进器，步进只靠 `click`：iOS 不步进，Android、Web、小程序各加 1）。这是平台行为，不算组件的问题。
- 小程序用派发事件测（见 E2），报告里写明不是物理触摸。

来历：图表、平面树只听抬起，划过去被当成点按；步进器开着长按时一按下就步进，手指从按钮上划走数值跟着变。两处的「点一下」都正常，逐页点按没有发现。

## 测试自身的噪声（遇到先对照，不要当成回归，也不要拿来掩盖回归）

| 现象 | 原因 | 怎么确认 |
| --- | --- | --- |
| 某一页多一条 `/favicon.ico` 404 | 浏览器每个进程只在打开的第一页请求一次，落在哪页取决于排队 | 按「去掉 favicon 后的报错内容」逐页比 |
| `pages/demo/basic/image` 有加载失败 | 该页故意用 `invalid.ms-ui.example` 演示失败状态 | 前后条数相同；iOS 上用 `--settle 4000` 重跑 |
| 倒计时、滚动数字只有数字不同 | 取样时刻不同 | `web-interact-diff` 归入「仅数字不同」 |
| 点按后节点数差几个 | 过渡动画还没结束时取的样 | `web-interact-diff` 归入「节点增减」 |
| 整页节点数、JS 堆在页面打开后的二十多秒里一直涨 | 开发服务器在后台陆续加载其它页面的模块，每个模块往 `head` 加一个 `style`（实测空等 26 秒：31 → 268 个） | 节点数只在 `body` 或内容区里数；巡检和点按脚本已经这样做，性能测量脚本会先等它停下来 |
| 和早先的基线比，很多步都报「节点增减」 | 早先的 `web-interact` 把 `head` 里的 `style` 也数进了节点数 | 属于软差异，不影响结论；要消掉就用现在的脚本重跑基线 |
| `media/webview` 显示「加载中」或「已加载」 | 取决于当时网络 | 加大 `--settle` 重跑 |
| `display/swiper-fx` 长图有像素差，首屏没有 | 自动轮播正好翻到不同的一张 | 同一版本用 `--only display/swiper-fx` 连跑两遍互相对比，差异一样即为噪声 |
| iOS 巡检某页 `节点树没读全` | devtools 输出太大时读空（见 D3），分块也没补齐 | `--only <页面> --merge` 重跑；还读不全就写「结构未比较」 |
| iOS 点按报 `visual`，变化在屏幕右侧一竖条 | 刚滚动完，滚动条还没淡出（约一秒） | 脚本滚动后会先等一秒再取点按前的截图；还出现就加大 `--settle` |
| iOS 点按锚点 `none`，浏览器里同一个锚点有反应 | 两边屏幕宽度不同，锚点中心落在了不可点的地方（比如标签条和内容区的交界） | 脚本会改点锚点里带按压态的元素；仍是 `none` 才算候选问题 |
| iOS 点按带按压态的元素 `none` | 演示页没给这个元素绑点击处理，或它已经是选中项；按压态在取样前已经恢复 | 看演示页源码有没有 `@click`；要让它可验证，就在演示页加处理函数和探针文字 |
| 标签页、底部导航、分段器的第一项：浏览器里点了有反应，iOS 上 `none` | 浏览器那轮不重开页面，前面点锚点时已经把选中项切走了；iOS 每个有反应的步骤之后都重开页面，点到的是初始选中项 | 在 iOS 上先点别的项再点回来，能切换并触发事件就不是问题（实测三个组件都正常） |
| 同一个类名的元素浏览器里有反应、iOS 上 `none` | 两边点到的不是同一个实例：演示页里同类元素有的绑了事件，有的没绑 | 按「页面 + 类名 + 文字」找到浏览器里有反应的那一个，在 iOS 上单独点它 |
| 拖拽排序：浏览器里轻点就触发 `change`，iOS 上 `none` | 组件在 App 端要长按才开始拖，逐页点按只是点一下 | 用 `dragScreen(x1, y1, x2, y2, 0.8)`（按住 0.8 秒再拖）写场景，读拖完以后各项的位置顺序 |
| 改了源码以后 devtools 报 `CONNECTION_CHANGED` 或 `DEVTOOLS_NOT_READY` | 运行中的应用随差量编译重启，调试会话的连接断了 | 跑一次 `ios-crawl.mjs --only <任意一页>`，它会重连；所以源码改动不要和正在跑的巡检、点按重叠 |
| Android 上拖动、点按全都「没反应」，或者源码没动过 devtools 却报 `CONNECTION_CHANGED` / `DEVTOOLS_NOT_READY` | 手机屏幕熄了或停在锁屏界面：触摸到不了应用；熄久了页面也读不出来，而会话状态还是 `connected` | 跑 `android-ready.sh`；驱动在注入前也会检查，屏幕熄着或锁屏时直接报错 |
| Android 上进到某一页应用直接退出，日志里有 `failed to open bundle file` | 连着保存两个文件触发两次挨得很近的差量同步，后一次没同步全（实测设备上 730 个文件少了 31 个） | `android-ready.sh` 会对文件；缺了就停掉 `launch` 重新跑一次 |
| Android 上会话一直是 `disconnected`，让应用重启也连不上 | 手机和电脑的连接重连过，建会话时设的端口转发没了（`adb reverse --list` 里少了会话端口那一条）。实测去掉这条转发后重启应用，18 秒里一直连不上 | 跑 `android-ready.sh`，它会把丢了的那一条补上再重启应用（实测 6 秒连上） |
| Android 上重开当前页面后画布是空白 | 同一个页面同时有两个实例时，新实例里的画布不显示；reLaunch 到当前页时新旧实例会短暂并存 | `createAndroidDriver` 的 `open` 会先绕到首页再回来；手工调 devtools 时也这样做 |
| Android 上点按之后马上读页面，读到的还是点之前的内容 | 页面脚本在另一个线程里处理触摸，adb 返回时它不一定处理完（实测不等就读：16 次里 1 次读到旧内容；等 400 毫秒：24 次都对） | `android-driver.mjs` 每次注入后已经等 400 毫秒；自己写注入时也要等 |
| 小程序里组件少了图标、图片、按钮，编译和 Console 都没有报错 | 这个组件的 `.json` 里没登记用到的子组件（HBuilderX 5.34 开着分包优化时，每次编译有十几个模板这样，基线也有） | 跑 `mp-using-check.mjs`，数量和基线比；基线就有的算历史问题，照样写进报告 |
| 小程序模拟器里，在组件里拖动时页面跟着滚 | 模拟器对自动化发出的触摸一律滚动外层 `scroll-view`，不看组件拦没拦（见 E2） | 不能据此判回归，也不能据此判通过；这一项写「未验证」 |

判断是不是噪声的唯一办法是**重跑并对照基线**，不能靠猜。

## 报告怎么写

每个平台一行，列：编译结果、打开的页数、有报错的页数（前/后）、交互步数与差异数、每条差异的归类、证据路径、结论。结论只用三个词：**通过**、**有回归**、**未验证（原因）**。用到的点按方式（真实触摸、派发事件、人工）要写明。

收尾：停掉 `launch` 起的进程和 WebDriverAgent（`xcodebuild test-without-building` 那个进程），`"$HX_CLI" uniappx-vapor-devtools --command list` 确认没有遗留会话，关闭模拟器，删除基线工作区。
