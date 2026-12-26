---
name: vapor-component-development
description: 在本仓按蒸汽模式加标准 ts 新增或修改 ms-* 组件及其演示页时的写法与自检：文件结构、脚本骨架、模板与样式约束、主题变量、条件编译、演示页测试探针、文档与注册、提交前检查。写 uni_modules/ms-* 或 pages/demo 下的 .uvue / .ts 之前调用。规格卡、对标、验收这些流程门禁仍以 deliver-ms-component 和 AGENTS.md 为准，本技能只管「怎么写才能在蒸汽模式下跑」。
project: uniappx
---

# 蒸汽模式下写 ms-* 组件

开工前先读 `AGENTS.md` 的「硬性禁止」和 `.cursor/rules/ms-redline.mdc`。没有 `approved` 规格卡不新建、不修改 `ms-*` 组件，除非仓库所有者明确交代。

## 动手之前：先看对标库怎么做

新建组件、重写组件、修缺陷之前，先按 `peer-reference` 技能走一遍，再写代码（自己已经量出原因的也不跳过）：

```bash
P=.hbuilderx/uni-agent/skills/peer-reference/scripts
node $P/peer-find.mjs <组件英文名> <功能中文名>      # 找到对标库里对应的实现，读完记对照笔记
```

- **有现成的成熟做法就用，不重新造。** 遇到问题先查 uni-app x 官方文档（连同公开的已知问题）和对标库里同类组件的写法；查到成熟做法就用它，照下一条改写，两处都没有才自己设计。
- **可以借，但要改写。** 先看懂：它解决了什么问题、为什么这样解决、哪里没处理好。它的写法可以借，落笔时命名、函数拆分、逻辑走向、常数、样式都换成本库自己的；原样搬过来的、只换了名字的不算改写。
- **要写得比它好**：它没处理的情况本库要处理，并拿实测数字证明（边界情况、平台覆盖、暗色、节点数、依赖）；标准答案只有一种时，至少一项指标更好、其余不变差。拿不出数字就写「未比较」，不写「更好」。
- 对标库的做法代替不了官方文档和本库的实测：三者冲突时以官方文档和实测为准。
- 对标库的名字、路径、源码都不进仓库，提交说明、更新日志、注释、组件文档里不提它。

## 文件放哪里

| 内容 | 路径 |
| --- | --- |
| 组件 | `uni_modules/ms-ui/components/ms-<名>/ms-<名>.uvue` |
| 组件说明（给人和 Agent 看的接口表） | 同目录 `LLM.md` |
| 组件私有的纯逻辑 | 同目录 `<用途>.ts`，如 `tree-util.ts`。导入时不写后缀：`from './tree-util'` |
| 独立插件（体积大或可选） | `uni_modules/ms-<名>/components/ms-<名>/`，另有 `readme.md` 和 `package.json` |
| 演示页 | `pages/demo/<分类>/<名>.uvue`，并在 `pages.json` 对应分包里注册 |
| 尺寸、圆角、间距 | `uni_modules/ms-ui/styles/tokens.scss`（SCSS 变量） |
| 颜色 | `uni_modules/ms-ui/styles/theme-vars.scss`（CSS 变量的取值，亮暗各一份；`theme.scss` 把它们铺在 `page {}` 和 `.ms-theme-dark {}` 上） |

组件由 easycom 自动注册，不要手工 import 组件。

## 脚本骨架

```vue
<script setup lang="ts">
	defineOptions({
		name: 'MsTag',
		styleIsolation: 'isolated',
	})

	type Theme = 'default' | 'primary' | 'danger'

	type Props = {
		/** 主题色 */
		theme?: Theme
		/** 是否禁用 */
		disabled?: boolean
		/** 数据项；每项用 label / value */
		items?: Record<string, any>[]
	}

	const props = withDefaults(defineProps<Props>(), {
		theme: 'default',
		disabled: false,
		items: (): Record<string, any>[] => [] as Record<string, any>[],
	})

	const emit = defineEmits(['click', 'change'])

	const rootClass = computed((): string => {
		const parts: string[] = ['ms-tag', 'ms-tag--' + props.theme]
		if (props.disabled) {
			parts.push('ms-tag--disabled')
		}
		return parts.join(' ')
	})

	function onClick(): void {
		if (props.disabled) {
			return
		}
		emit('click')
	}
</script>
```

## 脚本规则（每条都有原因）

| 规则 | 原因 |
| --- | --- |
| 只用 `<script setup lang="ts">`，不写 Options API、不用 mixin | 蒸汽模式只支持组合式 |
| 不用 `UTSJSONObject` 及其 `getString` / `set` 等方法，不用 `JSON.parseObject` / `parseArray`、`UTSAndroid` / `UTSiOS` | 标准 ts 下没有这些对象 |
| 数据项、事件参数、动态样式对象用 `Record<string, any>`，按 `obj['key']` 读写 | 与全库一致，宿主也按这个约定使用 |
| 空值判断一律 `== null` / `!= null`，全库不出现 `===` / `!==` | ts 下取不到的键、`pop/shift/find/at`、`Map.get` 返回 `undefined`，`=== null` 会漏判 |
| 从对象里取值后先判空再用：`const v = item['id'] as number \| null` | 类型断言不会在运行时检查 |
| 用 `type`，不用 `interface`；`ref` / `computed` 写明类型；函数先声明后调用 | 仓库约定，保持 119 个组件写法一致 |
| `defineOptions` 写 `name` 和 `styleIsolation: 'isolated'` | 蒸汽只支持样式隔离 2.0，组件默认不受外部同名 class 影响 |
| 不加样式类属性（颜色、字号直接当 props） | 外观由 `theme` / `variant` / `size` 这类语义属性和主题变量决定 |
| 会被原生事件改写的状态（图片的加载中 / 失败这一类），初值在 `setup` 里按 props 定好，不在 `onMounted` 里重置 | App 蒸汽模式下子元素的原生事件可能比组件的 `mounted` 早到：本地图片、缓存过的图片的 `load` 比 `mounted` 早几毫秒（iOS 模拟器、Android 真机实测）。`ms-image` 原先在 `onMounted` 里把状态重置成加载中，盖掉了刚收到的加载完成，图片一直转圈；Web、小程序的 `load` 晚于挂载，看不出这个问题 |

## 模板与样式规则

- 文字必须放在 `<text>` 里，文字样式写在 `<text>` 的 class 上。
- 只用 class 选择器和分组选择器（`.a, .b`）。层级关系用 BEM 命名表达：`.ms-tag__close`、`.ms-tag--disabled`。后代、子代、兄弟选择器在蒸汽模式下不生效，演示页也一样。
- 布局只用 flex。不用 grid、`calc()`、`position: sticky`、`background` 简写。
- 最小尺寸不和同方向的内边距、边框写在同一个容器上（App 端的坑）。Android、iOS 上，容器在交叉轴方向的最小尺寸（横向容器的 `min-height`、纵向容器的 `min-width`）不含自己在这个方向上的内边距和边框，节点比 Web、小程序大出两侧之和，写 `box-sizing: border-box` 也一样（HBuilderX 5.34，Android 真机、iOS 模拟器试验页实测：横向容器 `min-height: 55px` 加上下内边距 12px，Web 55，App 79；`min-height: 50px` 加 1px 下边框，Web 50，App 51）。主轴方向的最小尺寸、写死的 `width` / `height`、`<text>` 节点不受影响；内容本来就超过最小尺寸的也看不出差别。三种写法，各端算出来一样：
  - 行高固定的（里面只有单行文字或固定大小的控件）写 `height`，不写 `min-height`：照 `ms-collapse.uvue` 的标题行、`ms-table.uvue` 的单元格。
  - 行高跟内容走的只写内边距、不写最小尺寸，文字写明 `line-height`，让各端算出同一个数：照 `ms-popup.uvue` 的标题栏、`ms-cascader.uvue` 的选项行。
  - 既要最小值、又要能被内容撑开的，最小尺寸留在容器上，留白改成每个子节点的外边距（对齐按子节点含外边距的盒子算，结果不变）：照 `ms-cell.uvue`、`ms-dropdown.uvue` 的选项。
  - 不为这个写平台条件编译，也不在 App 端单独减掉内边距：那样依赖现在的算法，上游一改又会错。改完在 Web 和一台 App 设备上量同一个节点，两边数值一致才算完。
- 不写 `@keyframes`、`:root`。`@media` 只允许 `prefers-color-scheme`。动画用 `transition` 或 `UniElement.animate`。
- 点击态用 `hover-class`（配 `:hover-start-time="0"`、`:hover-stay-time="70"`），不靠 `:active`。
- 颜色只写主题变量，回退值用 `tokens.scss` 的同名令牌：`color: var(--ms-color-text, #{$ms-color-text});`（细则和检查脚本见 `ui-style-review`）。变量的值不能再引用变量（`--a: var(--b)` 在 App 端无效）。明暗两套里同一个变量的颜色格式要一致。
- `input` / `textarea` 的 `color`、`background-color`，`loading` 的 `border-color`，都可以直接写主题变量，四端都跟着 `ms-theme-dark` 变（HBuilderX 5.34，iOS 模拟器、Android 真机、Chrome、微信开发者工具截图取像素，亮暗两块分别等于变量的亮色值和暗色值；鸿蒙未验证）。官方 `component/loading.md` 写的是 `border-color`「不支持 css 变量」，以实测为准。
- 每个 `loading` 都要写 `border-color`，和旁边的文字取同一个主题变量。不写是平台默认的黑色，写字面量是固定的亮色值，落在跟随主题的底色上，暗色下看不见或者和文字不同色（开关、按钮、加载、面板都出过这个问题）。固定压在深色底上的（反色、幽灵默认）才写固定白色。
- `picker-view` 的蒙层和选中条默认是亮色的（白色渐变蒙层，App 的选中条带浅灰底），放进暗色容器是两条白带，要跟随主题得自己传样式：App 用 `mask-top-style` / `mask-bottom-style` 和 `indicator-style`，Web、小程序用 `mask-style` 和 `indicator-class`（选中条上下两条线是伪元素，只能靠类名改）。这几个属性串里可以写主题变量，四端都跟着 `ms-theme-dark` 变（iOS 模拟器、Android 真机、Chrome、微信开发者工具实测，HBuilderX 5.34；鸿蒙未验证）。三个选择器共用 `ms-picker/picker-view-style.ts`，新写滚轮直接用它，写法上的坑记在这个文件开头。
- 文字截断不用 CSS 属性 `lines`：它在四端都不截断（官方 `css/lines.md`：已废弃；换成超长文字实测，iOS 模拟器、Android 真机、Chrome、小程序都照常换行或撑出容器）。单行、多行各有一种写法：
  - 单行：在 `<text>` 的 class 上写 `overflow: hidden; white-space: nowrap; text-overflow: ellipsis;`，四端通用，不用按端分开。
  - 单行的前提是文字的宽度受约束。纵向排列的容器里文字默认撑满容器，直接生效；横向排列的容器里要给文字加 `flex-shrink: 1` 或 `flex: 1`，不加的话四端都撑出去。包着文字、宽度跟着内容走的那一层（标签、分隔线的文字区）自己也要能收缩。
  - 实测出来的三个坑：纵向排列的容器写了 `align-items: center` 以后文字宽度跟着内容走，只有 iOS 还截得断；App 不认百分比的 `max-width`（编译告警 `property value '100%' is not supported for 'max-width'`），限宽靠收缩，不靠 `max-width: 100%`；`min-width: 0` 不用补，Web、小程序上 `view` 的 `min-width` 计算值本来就是 `0px`，App 上不写也收缩得了。
  - 多行：模板里写 `<text :max-lines="n">`（只有 App 认，官方 `component/text.md`；Web、小程序会忽略它，不用包条件编译），样式里写 `overflow: hidden; text-overflow: ellipsis;`，再在 `/* #ifndef APP */` 块里补 `display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: n; word-break: break-all;`。行数固定的照 `ms-cell.uvue` 的标题，行数由属性决定的照 `ms-text.uvue`。
  - 写法用「提交前自检」里的 `truncate-check.mjs` 查。它只看写法，看不出宽度有没有被约束：改完把演示页的文字临时换成超长的，在四端各量一遍行数、有没有超出容器，量完换回去。
- 大小字要排在一条基线上（金额的符号、小数和整数），照 `ms-money.uvue` 按端分开写：App 不支持 `align-items: baseline`（官方 `css/align-items.md`），用 `flex-end`，小字再加 `margin-bottom` 抬回基线；Web、小程序保留 `baseline`。抬多少取决于两个字号和系统字体，iOS 和 Android 不一样，只能实测：把符号临时换成整数里也有的数字，在设备上截图，量同一个字在小字和大字里的字形底边，调到相差不足 1 个设备像素。只看盒子位置不算数：盒子底边对齐时字形并不对齐。iOS 会把不足 1 个设备像素的部分舍掉（3 倍屏上 `0.5px` 实际只抬 1 个设备像素），取值时按设备像素算。没有设备可量的端不写猜的值。
- 嵌套 `<text>`（`<text>` 里再放 `<text>`）能不用就不用，用了也不要在建好以后原地增删、改动它的子节点。App 蒸汽模式下实测有三个问题（HBuilderX 5.34，复现页和数字见 `docs/vapor-upgrade/upstream-issues.md`）：
  - iOS 模拟器：移除一个子节点（`v-if`，或者 `v-for` 的列表变短）后整段文字不显示，再变一次应用崩溃或卡死。
  - Android 真机：同一次更新里一个子节点的文字变了，同时它的类名也变了或者兄弟节点有增删，屏幕上有时还是旧字（30 次里 5～7 次）。
  - Android 真机：运行时新建的嵌套 `<text>`（换 key 重建、列表新增一行、`v-if` 整段加回来）偶尔少末尾的文字，或者整段被压成几像素高，不会自己恢复（一批新建 10 行，54 批里 5 批有一行出错）。
  - 大小字、不同颜色排在一行，用并列的几个 `<text>` 加对齐，不嵌套（`ms-money` 就是这么写的）。
  - 只能嵌套时（要和前后文字接着排、一起折行的行内片段）照 `ms-markdown`：外层的 `:key` 带上内容，内容一变整段重建，不原地改；Android 再在建好约 100ms 后给外层 `<text>` 换一次类名，让它重排一遍（`nestClass`）。实测 Android 真机 144 步内容切换：只重建 9 步出错，加上重排 0 步。
  - 两端都实测正常的原地改动只有一种：只改子节点的文字，包括在空串和有字之间切换（iOS 各 4 次，Android 各 30 次）。要让其中一小段时有时无，子节点一直留着，文字绑成空串。
  - 检查：`node .hbuilderx/uni-agent/skills/ui-component-review/scripts/nested-text-scan.mjs <目录>` 列出运行时会变的嵌套子节点。
- `v-for` 里的 `ref` 拿到的是数组，每个循环项一个元素（iOS 蒸汽模式实测 `Array.isArray` 为 true）。类型写 `ref<UniElement[] | UniElement | null>`，先判断是不是数组再取元素；当成单个元素直接调 `animate` 会报 `is not a function`。检查：`node .hbuilderx/uni-agent/skills/ui-component-review/scripts/ref-in-for.mjs`。
- `v-for` 的循环体里有子组件时，循环变量不要用单个字母（小程序端的坑）。循环体里只带静态属性的子组件，属性会被编译器提到页面级的 `a`、`b`、`c`…变量里；循环变量恰好同名时，循环体里读到的是循环项，子组件拿不到属性，运行时报 `up.split is not a function`（HBuilderX 5.34，微信开发者工具实测：`v-for="b in blocks"` 里第一个 `<loading class="…" />` 报错并按默认样式显示，循环变量改名后 0 报错；同一页在 iOS、Android、Chrome 上正常）。
- 动态样式用计算属性返回 `Record<string, any>`，键用 CSS 属性名，数值拼上单位：`style['max-width'] = n.toString() + 'px'`。
- `scroll-view`、`swiper`、`list-view` 的属性在蒸汽下有变化（布尔属性默认值、`list-item` 复用条件等），用之前读官方 `app-vapor.md` 的「开发注意」。

## 条件编译

平台差异用 `// #ifdef WEB`、`// #ifdef MP-WEIXIN`、`// #ifdef APP`、`// #ifndef APP` 包起来。只写实际跑过的平台分支；Android、鸿蒙没有验证环境时不要凭推测写专门分支，也不要在文档里声称支持。

## 默认值就是最好的样子

不传任何属性，组件就要好看、能用；页面不该为它包一层、补样式、手写占位文字（规则和判断方法见 `component-first`）。

- 默认外观选最常用、最好看的那一种，别的做成可选值；演示页第一行放不传属性的默认样子。
- 子项间距、对齐、窄屏收缩和换行、安全区、空状态、禁用态、按压态由组件自己处理。
- 演示页里如果每一行都要传同一个属性才好看，说明默认值选错了，改默认值。

## 演示页与测试探针

演示页要让验证脚本能读到状态、能找到点按目标：

- 给要点按的元素加 `id="probe-<用途>"`。
- 在 `onMounted` 里安装探针，读状态的方法以 `get` 开头：

```ts
function installDemoProbe(): void {
	const api = {
		getLastClick: (): string => lastClick.value,
		tagClick: onTagClick,
	}
	// #ifdef WEB
	;(globalThis as any).__MS_DEMO_PROBE__ = api
	// #endif
	// #ifdef MP-WEIXIN
	const app = getApp({ allowDefault: true })
	if (app.globalData == null) {
		app.globalData = {}
	}
	;(app.globalData as Record<string, any>)['__MS_DEMO_PROBE__'] = api
	// #endif
}

onMounted(() => {
	installDemoProbe()
})
```

- 演示页样式开头 `@import '../../../uni_modules/ms-ui/styles/demo-common.scss';`，选择器同样只用 class。
- 每个属性、每个事件在演示页里至少出现一次，否则验证脚本点不到。

## 提交前自检

```bash
F=uni_modules/ms-ui/components/ms-<名>          # 连同对应的演示页一起查
# 这两条必须没有输出
grep -rnE 'lang="uts"|UTSJSONObject|\.get(String|Number|Boolean|Array|JSON)\(|JSON\.parse(Object|Array)|UTS(Android|iOS)' $F
grep -rnE '[!=]==|^\s*(export\s+)?interface\s|export default \{' $F
# 样式红线：只允许命中写在非 App 条件编译块里的 @keyframes（现有唯一一处是 ms-icon 在 #ifdef MP-WEIXIN 里的旋转）
grep -rnE '^\s*@keyframes|^\s*:root|^\s*\.[A-Za-z0-9_-]+\s+[.>+~]\s*[.A-Za-z]' $F
# 颜色变量都带回退：只允许命中注释
grep -rnE 'var\(--[A-Za-z0-9_-]+\)' $F
# 截断的写法四端都生效：首行的「不合规」必须是 0 处（只看写法；宽度有没有被约束要换成长文字实测）
node .hbuilderx/uni-agent/skills/ui-style-review/scripts/truncate-check.mjs . --dirs $F
# v-for 里的 ref 都按数组处理：首行的「没有按数组处理的」必须是 0 处
node .hbuilderx/uni-agent/skills/ui-component-review/scripts/ref-in-for.mjs $F
# 嵌套 text 的子节点不在运行时增删、不同时改文字和类名：首行这两项必须是 0 个（唯一的例外是 ms-markdown，它按内容换 key 整块重建）
node .hbuilderx/uni-agent/skills/ui-component-review/scripts/nested-text-scan.mjs $F
```

然后：

1. `ui-component-review`：生成接口清单并和改动前对比，确认没有意外的接口变化。
2. `ui-style-review`：明暗两套截图和编译告警。
3. `cross-platform-testing`：三端编译，用 `--only <名>` 跑这个组件的演示页（Chrome 巡检与点按、iOS 模拟器巡检与点按），小程序在开发者工具里实际点一遍。
4. `peer-reference`：`node $P/peer-copy-check.mjs . --changed <基线提交>`，确认这次改动和对标库没有雷同的代码段。退出码 2 表示没检查成（本机没有对标库），要在说明里写「照抄检查未做」。
5. 同步 `LLM.md`（属性表、事件、插槽），有破坏性变更时写 `CHANGELOG.md`。

## 算完成的条件

- 自检命令全部通过，三端编译 0 错误且没有新增告警。
- App 端（蒸汽）实际打开并点按过演示页：渲染正常、点按有反应、无报错日志。蒸汽模式只在 App 端生效，浏览器里点过不算。
- 属性、事件、插槽与 `LLM.md` 一致。
- 照抄检查没有未豁免的命中；属于「标准答案只有一种」的实现，有比对标库更好的实测记录。
- 没验证的平台在说明里写明「未验证」。
