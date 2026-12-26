---
name: ui-style-review
description: 审查 ms-ui 组件的样式与主题：选择器是否符合蒸汽模式、颜色是否走主题变量并带回退、亮色和暗色下文字是否看得清、主题变量是否一致、编译器有没有样式告警。改了组件的 <style>、uni_modules/ms-ui/styles/ 下的文件、新增组件，或处理「暗色下看不清」「样式在 App 上不生效」这类问题时调用。结论必须来自实际运行的截图和对比度测量，不能只读代码下结论。
project: uniappx
---

# 样式与主题审查

脚本在本技能的 `scripts/` 下，下文用 `$S` 表示 `.hbuilderx/uni-agent/skills/ui-style-review/scripts`，用 `$T` 表示 `.hbuilderx/uni-agent/skills/cross-platform-testing/scripts`。命令都在仓库根目录执行，依赖用 `npm ci` 装好，证据输出到仓库外（下文用 `$OUT`）。

## 这个库的主题是怎么工作的

- 颜色变量的取值只写在 `uni_modules/ms-ui/styles/theme-vars.scss` 一处：`ms-theme-vars-light`、`ms-theme-vars-dark` 两个 mixin，变量必须成对。`theme.scss` 用 `@include` 把亮色铺在 `page { … }` 上、暗色铺在 `.ms-theme-dark { … }` 上，宿主在 `App.uvue` 里 `@import` 它。`theme-auto.scss` 是另一个入口，多一段 `@media (prefers-color-scheme: dark)`，给只跟随系统、不做手动切换的宿主用。
- **暗色开关是类名。** 组件只认页面根节点上的 `ms-theme-dark`，或 `<ms-config-provider theme="dark">` 包住的子树，自己不看系统外观。什么时候挂这个类由 `uni_modules/ms-ui/common/theme.ts` 管：它有跟随系统、亮色、暗色三个模式，示例页和场景页都用它的 `msThemeClass()` 拼根节点类名，所以示例工程默认跟随系统（首页右上角的按钮可以改成固定的亮或暗）。`manifest.json` 的 `darkmode` 和 `theme.json` 管的是原生导航栏和窗口背景。
- 组件里颜色只写 `var(--ms-xxx, 回退值)`，回退值用 `tokens.scss` 的同名令牌：`color: var(--ms-color-text, #{$ms-color-text});`。宿主没引入 `theme.scss` 时组件靠回退值显示成亮色，所以回退值必须等于亮色值。
- 脚本里拼样式串（传给内置组件的 `indicator-style`、`mask-style` 这类属性）用不了令牌，回退值只能写字面量；第 1 步的脚本也扫组件目录下的 `.ts` / `.uts`，会把字面量和亮色值比。这类变量的值和回退值都写 8 位十六进制（`#efeff480`），不写 `rgba()`：App 的 `indicator-style` 里，`var()` 的回退值带括号、变量又有定义时，这条声明不生效（iOS 模拟器、Android 真机实测，HBuilderX 5.34）。照 `ms-picker/picker-view-style.ts`。
- App 端对变量的限制（官方 `css/common/function.md`）：变量的值不能是另一个 `var()`；回退值里不能再套 `var()`；不支持 `:root`，蒸汽模式用 `page`。
- `ms-config-provider` 开了样式隔离，全局的 `.ms-theme-dark` 作用不到它内部的节点，所以它在 `.ms-config-provider--dark` 上用 `@include ms-theme-vars-dark` 再铺一遍暗色变量。铺变量的这几处都只能写 `@include`，不能直接写变量。
- 有些颜色不该跟随主题：盖在图片上的遮罩和它上面的字、二维码和条形码（反色后很多扫码器不认）、签名板的纸面。这类颜色要「底和字一起固定」，不能底固定、字跟随主题。它们的变量不进 `theme-vars.scss`，只留给宿主覆盖，并且必须登记在本技能的 `theme-fixed-vars.json` 里写明理由；没登记的会被第 1 步当成漏定义报出来。

## 第 1 步：主题一致性（静态）

```bash
node $S/theme-check.mjs .
```

先打印统计（变量数、令牌配对、回退值写法、已登记的不跟随主题变量），再列出不一致项；有不一致时退出码为 1：

| 输出 | 含义 | 怎么处理 |
| --- | --- | --- |
| `暗色缺 …` / `亮色缺 …` | `theme-vars.scss` 的两个 mixin 不成对 | 补齐，暗色值要实际看过效果 |
| `$ms-color-x = …，但亮色变量 --ms-color-x = …` | 回退令牌和亮色值不一致 | 以 `theme-vars.scss` 为准改 `tokens.scss`，或反过来，只留一个值 |
| `… 块直接写了 --ms-…` / `… 块缺 …` / `… 块没找到` | `theme.scss`、`theme-auto.scss` 或 `ms-config-provider` 里有一处没用 `@include` 取变量，或者取的不是该取的那一套 | 删掉直接写的变量，`@include` 对应的 mixin |
| `… 的回退字面量 #xxx 与亮色值 #yyy 不一致` | 组件里抄的字面量和主题对不上 | 改成 `#{$同名令牌}`；确实要用另一个颜色就换变量名 |
| `… 组件在用，但 theme-vars.scss 没定义、也没登记为「不跟随主题」` | 只靠回退值，暗色下不会变 | 该跟随主题的补进 `theme-vars.scss` 的两个 mixin；有意固定的登记到 `theme-fixed-vars.json` 并写明理由，同时检查盖在它上面的字是否也固定 |
| `… 登记为「不跟随主题」，但已经没有组件在用` / `… 但 theme-vars.scss 里又定义了它` | 登记表过期 | 删掉这条登记，或把变量从 `theme-vars.scss` 拿掉，只留一处 |
| `… 在 tokens.scss 里没有同名令牌 …，也没有组件用值相同的令牌做回退` | 组件写回退值时只能抄字面量 | 在 `tokens.scss` 加同名令牌，值等于亮色值 |

补充的两条检索（命中的逐条看，不要批量替换）：

```bash
# 直接写死的颜色。允许：ms-config-provider 自带的暗色变量、有意固定的颜色（见上文）。其余要改成变量。
grep -rnE '^\s*[a-z-]+\s*:\s*#[0-9a-fA-F]{3,8}\s*;' --include=*.uvue uni_modules/ms-*/components
# 颜色属性直接用令牌字面量、没有包一层 var()：暗色下不会变
grep -rnE '^\s*(color|background-color|border-color|border-[a-z]+-color)\s*:\s*#\{\$ms-color-[a-z-]+\}\s*;' --include=*.uvue uni_modules/ms-*/components
```

文字截断的写法另有一个脚本查（只读源码）：

```bash
node $S/truncate-check.mjs .          # 只查一部分目录：--dirs uni_modules/ms-ui/components/ms-cell,pages/demo
```

首行是统计；有不合规的写法时逐条列出，退出码为 1：

| 输出 | 含义 | 怎么处理 |
| --- | --- | --- |
| `CSS 属性 lines 在四端都不截断` | 写了 `lines: n`，哪一端都不截断，文字照常换行或撑出容器 | 单行换成 `overflow: hidden; white-space: nowrap; text-overflow: ellipsis`；多行见下面第三条 |
| `有 text-overflow: ellipsis，缺 overflow: hidden` | 省略号出不来，文字照常溢出 | 补 `overflow: hidden` |
| `只有 max-lines …` / `只有 -webkit-line-clamp …` | 多行截断只在一部分端生效 | 两边都写：模板里 `<text :max-lines="n">`，`/* #ifndef APP */` 的样式块里 `-webkit-line-clamp`，照 `ms-cell.uvue` 的标题 |
| `单行缺 white-space: nowrap；多行缺 max-lines 和 -webkit-line-clamp` | 只有省略号，没有截断条件 | 按想要的行数补齐 |

脚本只看写法。文字在横向排列的容器里还要能收缩（`flex-shrink: 1` 或 `flex: 1`），这一点它看不出来：把演示页的文字临时换成超长的，在浏览器、iOS、Android、小程序各量一遍行数和有没有超出容器。写法细则见 `vapor-component-development` 的「模板与样式规则」。

选择器、`@keyframes`、`:root` 这些红线用 `vapor-component-development` 技能「提交前自检」里的命令查。

## 第 2 步：App 蒸汽模式的编译告警

```bash
bash $T/compile.sh "$PWD" $OUT/after app-ios      # 输出里会按类别统计样式告警和属性告警
```

Web 和小程序编译不报这些告警，只有 App 蒸汽模式编译才报。告警说明这条样式或属性**在 App 上被忽略了**，要逐类确认后果：

| 告警 | 官方说明 | 改法 |
| --- | --- | --- |
| `` `lines` is not a standard property name `` | `css/lines.md`：蒸汽模式不支持 CSS 属性 `lines`，已废弃；省略改用 `text` 组件的 `max-lines` 属性（只有 App 蒸汽模式支持） | 单行改成 `overflow: hidden; white-space: nowrap; text-overflow: ellipsis`（四端通用）；多行照 `ms-cell.uvue` 的标题：模板里 `:max-lines`，`#ifndef APP` 的样式块里 `-webkit-line-clamp`。仓库里已经全部改完，第 1 步的 `truncate-check.mjs` 会查，再出现就是新写进来的 |
| `Property 'scroll-y' is not supported on '<scroll-view>'` | `component/scroll-view.md`：`scroll-x` / `scroll-y` 已废弃，方向用 `direction`，默认就是 `vertical`，各端都支持 | 写 `direction="vertical"`（横向写 `direction="horizontal"`）。仓库里已经全部改完，再出现就是新写进来的。小程序编译器会把它转回 `scroll-y="true"`，改完用下面的命令确认产物里没有丢方向的滚动容器 |
| `Property 'show-menu-by-longpress' is not supported on '<image>'` | `component/image.md`：这个属性只有微信小程序支持 | 只在某一端有效的属性，把整个元素按端各写一份：`<!-- #ifdef MP-WEIXIN -->` 里带这个属性，`<!-- #ifndef MP-WEIXIN -->` 里不带，照 `ms-image.uvue`。改完比对小程序产物，属性应该还在 |
| `` property value `baseline` is not supported for `align-items` `` | `css/align-items.md`：App 不支持 `baseline`。写了等于没写，按默认的 `stretch` 排，小字顶着上沿 | 只有一个文字节点、谈不上对齐的，直接改 `flex-start`。大小字要排在一条基线上的，照 `ms-money.uvue`：`#ifdef APP` 用 `flex-end`，小字再加 `margin-bottom` 抬回基线；`#ifndef APP` 保留 `baseline`。只改成 `flex-end` 不算完：小字的基线会比大字低。抬多少按端在设备上量，量法见 `vapor-component-development` 的「模板与样式规则」 |
| `` property value `inherit` is not supported for `border-*-radius` `` | App 不支持 `inherit`，写了等于没有这条样式 | 写具体数值。数值是跟着属性算出来的，就和别的动态样式一起放进行内样式，照 `ms-progress.uvue` 的 `innerStyle` |

```bash
# 小程序产物里每个滚动容器都要带 scroll-x 或 scroll-y，输出应为 0（先编译：bash $T/compile.sh "$PWD" $OUT/after mp-weixin）
grep -rho -e '<scroll-view[^>]*>' unpackage/dist/dev/mp-weixin --include=*.wxml | grep -vc -e 'scroll-[xy]'
```

判定：改动后告警数不能比改动前多。改了告警对应的写法以后，必须在 App（蒸汽模式）上看实际效果，编译不报告警不等于效果对。

## 第 3 步：亮色和暗色实跑截图

先按 `cross-platform-testing` 的 B 节把 Web 跑起来，然后：

```bash
node $T/web-crawl.mjs http://localhost:5173 $OUT/after/web                 # 亮色
node $T/web-crawl.mjs http://localhost:5173 $OUT/after/web --theme dark    # 暗色
node $S/contact-sheet.mjs $OUT/after/web/light-theme-dark $OUT/after/dark-sheets
```

- 暗色必须用 `--theme dark`。`--scheme dark` 只改系统外观，截出来仍是亮色且不报错。跑完用 `cross-platform-testing` B 节的命令确认每页的 `bgVar` 都是暗色值。
- `contact-sheet` 把每页首屏缩小后拼成总览图（默认每张 12 页，旁边的 `.txt` 列出页面顺序）。**每张总览图都要看**，找文字检查发现不了的问题：暗色页面里突兀的白块、白色渐变遮罩、反色的码、边框消失。发现可疑的再打开那一页的原图。
- 和改动前对比：`node $T/web-diff.mjs $OUT/before/web $OUT/after/web $OUT/web-diff`，暗色在后面加 `--theme dark`（和 `web-crawl` 的参数一致；参数写错或那一组截图不存在时脚本以退出码 2 结束）。只改暗色时，亮色的像素差应该是 0。

## 第 4 步：对比度测量

```bash
node $S/contrast-scan.mjs http://localhost:5173 $OUT/after/contrast          # 全部页面
node $S/contrast-scan.mjs http://localhost:5173 $OUT/after/contrast --only form/input   # 只测某些页
```

每页先测亮色，再加暗色类测暗色：对每段文字和每个输入控件，按样式算文字色与逐层背景合成色的对比度（WCAG 算法）；低于门槛（默认 3，`--min` 可调）的文字再用截图像素复核，排除图片背景和兄弟节点垫底造成的误报。输入控件按样式算就作数，因为空输入框没有像素可复核。

输出按「组件部位的类名」归类。下面是某次只测手势演示页（`--only media/finger`）的输出，当时这个演示页把底色写死成了浅色：

```
只在暗色下对比度低于 3：1 类
   14  text ms-finger  #94a3b8 on #f1f5f9 = 2.34  页：media/finger
亮色下对比度低于 3：1 类
    1  text ms-finger (半透明)  #abb5c2 on #f1f5f9 = 1.89  页：media/finger
SUMMARY pages=1 loaded=1 min=3 … lightLow=1 darkLow=15 darkOnly=14 pagesWithDarkOnly=1
```

怎么读：

- **「只在暗色下」的每一类都是暗色适配缺陷**，目标是 0。有这类条目的页面会在输出目录留一张暗色长图。
- 「只在暗色下」按元素本身比对，不按类名：亮色下已经不达标的那个元素不算（上例里禁用态的 1 条），同一个类名下只在暗色下不达标的其它元素照算（上例的 14 条）。两遍之间被框架重建的元素认不出来，会按「只在暗色下」报出，宁可多报，要打开长图确认。
- 带 `(半透明)` 的是禁用态或水印这类有意调淡的内容，亮暗两边都出现时不算缺陷。
- 亮色下不带 `(半透明)` 的条目逐条看：第三级文字色 `--ms-color-text-tertiary` 在白底上是 2.56，只适合非必读的提示；用在正文上就要换成 `--ms-color-text-secondary`。
- 工具测不到的：没有文字的色块、渐变遮罩、图标图片、弹层打开后的内容、超出 3200 像素的长页下半部分（输出里的 `offscreen` 计数）。这些靠第 3 步看图，弹层要用 `cross-platform-testing` 的点按脚本打开后再看。

## 第 5 步：改法和复验

改法拿不准（同一个问题有几种处理办法，或者改了两次还不对）时，先按 `peer-reference` 看对标库怎么处理同一处：

```bash
node .hbuilderx/uni-agent/skills/peer-reference/scripts/peer-find.mjs <组件英文名> dark 暗色
```

它的处理办法可以借（这处颜色跟不跟主题、用什么做开关、画布里的颜色怎么取），但要改写成本库自己的；它的颜色值、类名和样式代码不搬：本库的颜色只能来自 `theme-vars.scss` 和 `tokens.scss`。要用第 4 步的对比度数值和明暗截图证明本库做得更好，拿不出数字就写「未比较」。对标库的名字不进仓库，原样搬来的、只换了名字的代码也不进。

| 问题 | 改法 |
| --- | --- |
| 文字色或背景色写死，暗色下不变 | 改成 `var(--ms-color-xxx, #{$ms-color-xxx})`。文字和它的背景要一起改，只改一个会变成同色 |
| 彩色底上的字写死 `#ffffff` | 用配套的 `--ms-color-on-primary` / `-on-danger` / `-on-success` / `-on-warning`，暗色下底色变浅时字会跟着变深 |
| 字跟随主题、底是固定颜色（图片遮罩、深色气泡） | 字也固定，或者给这对颜色在 `theme-vars.scss` 的两个 mixin 里各定义一组变量 |
| 新增变量 | 跟随主题的：`theme-vars.scss` 亮、暗两个 mixin 都加，`tokens.scss` 加同名令牌（值等于亮色）；`theme.scss`、`theme-auto.scss` 和 `ms-config-provider` 是 `@include` 进去的，不用动。不跟随主题的：只在 `tokens.scss` 加令牌，并登记到 `theme-fixed-vars.json`。两种都要再跑 `theme-check` |

每改一个组件都复验：

1. `node $S/theme-check.mjs .` 不增加不一致项。
2. `contrast-scan --only <该组件的演示页>`：这个组件不再出现在「只在暗色下」里，亮色那一组没有新增。
3. `web-diff` 亮色：只改暗色适配时像素差必须是 0。不是 0 说明亮色也被改了，要解释。
4. App 蒸汽模式：`cross-platform-testing` 的 D 节用 `--only` 跑这个组件的演示页，确认无报错、亮色截图与改动前一致。变量在 App 上有额外限制，Web 上正常不代表 App 正常。

## 报告格式

按组件列：问题、证据（对比度数值、截图路径、告警文本）、是历史问题还是本次引入、改法、复验结果。没有在 App 上看过的要写明「App 未复验」。不要写「暗色已适配」这类没有数字的结论，写「只在暗色下低对比度：改前 N 类，改后 M 类，剩余的是 …」。
