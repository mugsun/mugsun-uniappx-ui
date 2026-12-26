# 要反馈给 DCloud 的问题

升级过程中遇到的、出在 uni-app x 运行时或编译器一侧的问题。每一节可以直接贴到 DCloud 的问答社区或问题反馈里：环境、最小复现、实际结果、期望结果都是实测的。本库自己的规避办法写在每节最后。

前三节都出在 App 蒸汽模式的嵌套 text（`<text>` 里再放 `<text>`）上，第 4 节出在微信小程序的编译上：

| 节 | 端 | 什么时候出问题 | 现象 |
| --- | --- | --- | --- |
| 1 | iOS | 移除一个嵌套子节点（`v-if`，或者 `v-for` 的列表变短） | 整段文字消失，再变一次应用崩溃 |
| 2 | Android | 同一次更新里改了子节点的文字，又改了它的类名或增删了它的兄弟节点 | 屏幕上有时还是旧字 |
| 3 | Android | 运行时新建嵌套 text | 偶尔少末尾的文字，或者整段被压成几像素高 |
| 4 | 微信小程序 | manifest 开着 `mp-weixin.optimization.subPackages` 编译 | 一部分组件里的子组件没有登记，渲染成空节点，不报错 |

## 1. iOS 蒸汽模式：嵌套 text 的子节点被移除后整段文字消失，再变一次应用崩溃

### 环境

| 项目 | 值 |
| --- | --- |
| HBuilderX | 5.34，标准基座（基座应用版本 5.34.101035） |
| 项目 | uni-app x，manifest 里 `"vapor": true`、`"vapor-render-target": "bytecode"`、`"vapor-default-script-lang": "ts"` |
| 出问题的端 | iOS 模拟器：iPhone 17 Pro，iOS 26.5（Xcode 26.6，macOS 26.5.1，Apple 芯片；基座是 x86_64，经 Rosetta 运行） |
| 正常的端 | Android 10 真机（arm64，标准基座，蒸汽模式）：下面这一页点 30 次都对（Android 上原地改嵌套子节点另有第 2 节的问题）；Chrome（Web 端） |
| 没有验证的端 | iOS 真机、鸿蒙 |

### 最小复现

新建一个页面，内容如下（实测用的就是这一页）：

```vue
<template>
	<view class="pg">
		<text id="b1" class="btn" @click="toggle">toggle</text>
		<text id="st" class="small">{{ count }}</text>
		<view class="row">
			<text id="o1" class="big">
				<text v-if="show" class="small">8</text>
				<text class="big">1568</text>
			</text>
		</view>
	</view>
</template>

<script setup lang="ts">
	const show = ref(true)
	const count = ref(0)

	function toggle(): void {
		show.value = !show.value
		count.value = count.value + 1
	}
</script>

<style lang="scss">
	.pg {
		flex: 1;
		background-color: #ffffff;
		padding: 12px;
	}

	.btn {
		font-size: 14px;
		color: #000000;
		padding: 6px 12px;
		background-color: #dddddd;
	}

	.row {
		flex-direction: row;
		margin-top: 12px;
	}

	.big {
		font-size: 16px;
		color: #000000;
	}

	.small {
		font-size: 12px;
		color: #000000;
	}
</style>
```

步骤：打开页面，点两次 toggle。

### 实际结果和期望结果

| 时刻 | 期望（Android、Web 实测如此） | iOS 模拟器实际 |
| --- | --- | --- |
| 打开页面 | 计数 0，文字 `81568` | 一样 |
| 第 1 次点按（移除子节点 `8`） | 计数 1，文字 `1568` | 计数 1，**整段文字都不见了**，没被移除的 `1568` 也不显示 |
| 第 2 次点按（加回子节点） | 计数 2，文字 `81568` | **应用崩溃退出** |

第 2 次点按时的崩溃报告（主线程）：

```text
EXC_BAD_ACCESS (SIGBUS) KERN_PROTECTION_FAILURE
  uniappx::RenderUpdateQueue::UpdateNativeViewLayout(...) 里的闭包
  uniappx::RenderUpdateQueue::Execute()
  uniappx::Page::ApplyLayout(std::shared_ptr<uniappx::RenderUpdateQueue> const&)
  uniappx::Page::DoRunRenderPipeline(uniappx::Element::UpdateStyleReason) 里的闭包
  uniappx::ios::thread::IOSMainTaskRunner::runAsyncTask(...)
```

### 同一个问题的其它表现

都是在嵌套 text 的子节点被移除之后出现的，各实测到一次或多次：

| 写法或操作 | 结果 |
| --- | --- |
| 两个子节点一增一删（`v-if="flag"` 和 `v-if="!flag"`） | 第 1 次切换文字消失，第 2 次崩溃：`EXC_BAD_ACCESS (SIGSEGV)`，栈顶同样是 `RenderUpdateQueue::Execute()` ← `Page::ApplyLayout` |
| 子节点用 `v-for` 渲染，列表变短（第 2 节复现页的 grow 按钮：子节点 1 个 → 2 个 → 1 个 → 2 个） | 第 1 次点按（多一个子节点）显示正常；第 2 次（少一个）整段文字消失；第 3 次崩溃：`EXC_BAD_ACCESS (SIGBUS)`，调用栈和上面的一样 |
| 本库 `ms-markdown` 改之前的写法：一段文字的行内片段用 `v-for` 渲染成嵌套子节点，内容更新时片段 1 个 → 3 个 → 1 个，文字和类名也跟着变 | 第 2 次更新时崩溃：`EXC_BAD_ACCESS (SIGSEGV)`，`RenderUpdateQueue::QueueRenderTask(...)` 里的闭包 ← `RenderUpdateQueue::Execute()` ← `Page::ApplyLayout` |
| 同一页里有两段这样的嵌套文字，只切换其中一段 | 第 2 次切换应用卡死，不退出也没有崩溃报告；主线程停在 `RenderUpdateQueue::Execute()` ← `Page::ApplyLayout`，CPU 占用为 0 |
| 嵌套文字不放在横向容器里，直接放在纵向的页面容器下 | 连切 3 次都不崩溃，但文字消失后再也不出现；随后开发工具重载应用（关闭这个页面）时崩溃：`EXC_BAD_ACCESS (SIGSEGV)`，`uniappx::App::ClosePage` ← `-[UniAppRuntimeBridge cleanupRuntime]` ← `UniApp.destroyRuntime` ← `UniApp.reload` |
| 文字消失以后，用 HBuilderX 的蒸汽模式开发工具读这个节点的属性 | 崩溃：`EXC_BAD_ACCESS (SIGSEGV)`，`uniappx::TextElement::queryAttributeAll` ← `uniappx::jsc::JSCElementClass::GetAttributes` |

下面几种写法在 iOS 上实测正常（同样放在横向容器里），可以用来缩小范围：

- 只改嵌套子节点的文字内容（连续切换 4 次）；
- 子节点一直在，文字在空串和有内容之间切换（4 次）；
- 用 `v-if` 增删整段外层 text（4 次）；
- 同一个子节点同时换文字和类名（第 2 节复现页的 both 按钮，8 次）。

### 本库的规避

组件库里不原地增删嵌套 text 的子节点（规则写在项目技能 `vapor-component-development` 里）。需要大小字排在一行的地方，比如 `ms-money`，用并列的几个 text 加对齐来做，不用嵌套。行内片段只能嵌套的 `ms-markdown` 改成内容一变整块重建，做法和实测数字见第 3 节的「本库的规避」。

## 2. Android 蒸汽模式：原地改嵌套 text 的子节点，屏幕上有时还是旧字

### 环境

| 项目 | 值 |
| --- | --- |
| HBuilderX | 5.34，标准基座（Android 基座应用版本 5.34.101387） |
| 项目 | 同第 1 节 |
| 出问题的端 | Android 真机：LG LM-V409N，Android 10，arm64-v8a |
| 正常的端 | Chrome（Web 端）：两个按钮各点 8 次都对。iOS 模拟器（同第 1 节）：both 按钮点 8 次都对；grow 按钮在 iOS 上是第 1 节的问题 |
| 没有验证的端 | 其它 Android 机型和系统版本、iOS 真机、鸿蒙 |

### 最小复现

新建一个页面，内容如下（实测用的就是这一页）：

```vue
<template>
	<view class="pg">
		<view class="row">
			<text id="b1" class="btn" @click="toggleBoth">both</text>
			<text id="b2" class="btn" @click="toggleGrow">grow</text>
		</view>
		<text id="st" class="small">{{ count }}</text>
		<view class="row">
			<text id="m" class="big">
				<text class="big">前</text>
				<text :class="bold ? 'heavy' : 'big'">{{ word }}</text>
			</text>
		</view>
		<view class="row">
			<text id="n" class="big">
				<text v-for="(s, si) in grow" :key="si" class="big">{{ s }}</text>
			</text>
		</view>
	</view>
</template>

<script setup lang="ts">
	const bold = ref(false)
	const word = ref('中')
	const grow = ref<string[]>(['甲'])
	const count = ref(0)

	// 同一个子节点在一次更新里同时换文字和类名
	function toggleBoth(): void {
		bold.value = !bold.value
		word.value = word.value == '中' ? '央央' : '中'
		count.value = count.value + 1
	}

	// 第一个子节点换文字的同时，末尾增删一个子节点（iOS 上不要点，见第 1 节）
	function toggleGrow(): void {
		grow.value = grow.value.length == 1 ? ['甲甲', '乙'] : ['甲']
		count.value = count.value + 1
	}
</script>

<style lang="scss">
	.pg {
		flex: 1;
		background-color: #ffffff;
		padding: 12px;
	}

	.btn {
		font-size: 14px;
		color: #000000;
		padding: 6px 12px;
		margin-right: 8px;
		background-color: #dddddd;
	}

	.row {
		flex-direction: row;
		margin-top: 12px;
	}

	.big {
		font-size: 16px;
		color: #000000;
	}

	.heavy {
		font-size: 16px;
		color: #d4380d;
		font-weight: bold;
	}

	.small {
		font-size: 12px;
		color: #000000;
	}
</style>
```

步骤：打开页面，反复点 both，每点一次看计数下面第一行文字；再反复点 grow，看第二行。

### 实际结果和期望结果

| 按钮 | 每次点按改了什么 | 期望（Web 实测如此） | Android 真机实际 |
| --- | --- | --- | --- |
| both | 第二个子节点同时换文字（`中` 和 `央央` 来回换）和类名（黑色和红色加粗来回换） | 交替显示 `前央央`（`央央` 红色加粗）和 `前中` | 点 30 次，**7 次文字没换**（第 1、3、8、13、18、22、25 次）。比如第 1 次该显示 `前央央`，屏幕上是 `前中`，而 `中` 已经是红色加粗：类名换了，文字没换 |
| grow | 第一个子节点换文字（`甲` 和 `甲甲` 来回换），同时末尾增删一个子节点 `乙` | 交替显示 `甲甲乙` 和 `甲` | 点 30 次，**5 次文字不对**（第 7、14、18、21、24 次）。该显示 `甲甲乙` 时是 `甲乙`，该显示 `甲` 时是 `甲甲`：子节点的增删生效了，第一个子节点的文字没换 |

出错以后不会自己恢复：12 次出错都等了 2.5 秒再看，还是错的；要到下一次点按才再变。

用 HBuilderX 的蒸汽模式开发工具（`cli uniappx-vapor-devtools`）读节点树，出错时各个子节点的文字已经是新的，外层 text 自己拼出来的整段文字还是旧的，屏幕上显示的是后者。

### 缩小范围

同一台真机上，下面几种改法各点 30 次：

| 改法 | 30 次里出错 |
| --- | --- |
| 只改一个子节点的文字 | 0 次 |
| 子节点的文字在空串和有内容之间切换 | 0 次 |
| `v-for` 渲染的子节点个数不变，每个都换文字 | 0 次 |
| 只换一个子节点的类名，文字不变 | 0 次 |
| 用 `v-if` 增删整段外层 text | 0 次 |
| 只用 `v-if` 增删一个子节点，别的都不变（第 1 节的复现页） | 0 次 |

「只换类名」这一行核对的是节点树里的类名（30 次都对），另外看了前两次的截图，颜色跟着换了。

「用 `v-if` 增删整段外层 text」这一行每两次点按新建一次嵌套 text，15 次新建都正常。新建本身偶尔出错是第 3 节的问题，那里每新建一段出错的比例大约在 1%～6% 之间，15 次里没有碰上并不说明这种写法不会碰上。

所以出问题的条件是：同一次更新里，一个子节点的文字变了，同时它自己的类名也变了，或者它的兄弟节点有增删。单独做其中任何一件都正常。

### 本库的规避

`ms-markdown` 的行内片段原来就是这种写法（一段文字更新时，片段的文字、类名、个数都可能变），改之前在这台真机上切换内容 12 步里有 2 步留旧字。现在改成内容一变整块重建，建好以后不再原地改子节点，做法和实测数字见第 3 节的「本库的规避」。

## 3. Android 蒸汽模式：运行时新建的嵌套 text 偶尔少末尾的文字，或者整段被压成几像素高

### 环境

和第 2 节相同（同一台 Android 真机）。iOS 模拟器和 Chrome 没有用下面这一页测过；本库 `ms-markdown` 用的是同样的整块重建，在 iOS 模拟器上切换内容 72 步、Chrome 上 12 步，都没有出现这个问题。

### 最小复现

新建一个页面，内容如下（实测用的就是这一页，只改了开头的注释）：

```vue
<template>
	<view class="pg">
		<view class="row">
			<text id="b0" class="btn" @click="rep(0)">rep</text>
			<text id="b1" class="btn" @click="rep(1)">r+o</text>
			<text id="b2" class="btn" @click="rep(2)">r+z</text>
			<text id="b3" class="btn" @click="rep(3)">r+p</text>
		</view>
		<text id="st" class="small">{{ n }}|{{ rows.length }}|{{ fired }}</text>
		<view id="rows">
			<view v-for="row in rows" :key="row.key" class="blk">
				<text class="t" :class="oGen == row.gen ? 't2' : ''"><text v-for="(s, si) in row.segs" :key="si" :class="si == 1 ? 'b' : 'n'">{{ segText(s, si, row) }}</text></text>
			</view>
		</view>
	</view>
</template>

<script setup lang="ts">
	// 每点一次把 10 行嵌套 text（外层 text 里循环出 3 个子 text）全部换 key 重建。
	// rep 只重建；r+o / r+z / r+p 重建后 100ms 再原地动一下这一批行：
	//   r+o  外层 text 加一个类名（letter-spacing: 0.01px）；
	//   r+z  最后一个子节点的文字末尾加一个零宽空格；
	//   r+p  新建时最后一个子节点的文字先空着，100ms 时再填上（最后的文字里不留多余的字符）。
	// 只动当前这一批（按 gen 对），上一批的行在被换掉前不会被原地改动。
	type Row = {
		key : string
		gen : number
		hold : boolean
		segs : string[]
	}

	const ROWS = 10
	const n = ref(0)
	const oGen = ref(-1)
	const zGen = ref(-1)
	const pGen = ref(-1)
	const fired = ref(0)
	const rows = ref<Row[]>([])

	function mk(k : number, hold : boolean) : Row {
		const i = n.value.toString() + '-' + k.toString()
		return { key: 'r' + i, gen: n.value, hold: hold, segs: ['甲' + i + ' ', '乙' + i, ' 丙' + i] } as Row
	}

	function segText(s : string, si : number, row : Row) : string {
		if (si != row.segs.length - 1) {
			return s
		}
		if (row.hold && pGen.value != row.gen) {
			return ''
		}
		if (zGen.value == row.gen) {
			return s + '\u200b'
		}
		return s
	}

	function rep(m : number) : void {
		n.value = n.value + 1
		const gen = n.value
		const next : Row[] = []
		for (let k = 0; k < ROWS; k++) {
			next.push(mk(k, m == 3))
		}
		rows.value = next
		if (m == 1) {
			setTimeout(() => {
				oGen.value = gen
				fired.value = fired.value + 1
			}, 100)
		}
		if (m == 2) {
			setTimeout(() => {
				zGen.value = gen
				fired.value = fired.value + 1
			}, 100)
		}
		if (m == 3) {
			setTimeout(() => {
				pGen.value = gen
				fired.value = fired.value + 1
			}, 100)
		}
	}
</script>

<style lang="scss">
	.pg {
		flex: 1;
		background-color: #ffffff;
		padding: 12px;
	}

	.btn {
		font-size: 14px;
		color: #000000;
		padding: 6px 10px;
		margin-right: 6px;
		background-color: #dddddd;
	}

	.row {
		flex-direction: row;
		margin-top: 12px;
	}

	.small {
		font-size: 12px;
		color: #000000;
	}

	.blk {
		margin-top: 4px;
	}

	.t {
		font-size: 14px;
		color: #000000;
	}

	.t2 {
		letter-spacing: 0.01px;
	}

	.n {
		color: #000000;
	}

	.b {
		color: #c00000;
		font-weight: bold;
	}
</style>
```

步骤：打开页面，反复点 rep。每点一次，10 行文字全部换 key 重建；每行应该显示 `甲n-k 乙n-k 丙n-k`（n 是第几次点按，k 是行号 0～9，中间的 `乙n-k` 红色加粗）。

### 实际结果和期望结果

期望：每次点按后 10 行都完整，行高一样。

Android 真机实际：rep 一共点了 54 次（9 轮，每轮 6 次，其中 6 轮开始前重启了应用），新建 540 行。有 **5 次点按后有一行不对**，等 2.5 秒再看还是错的，要到下一次点按把这批行整个换掉才消失：

- 4 次是少字：某一行只显示 `甲7-9 乙7-9`，末尾的 ` 丙7-9` 没出来。节点树里这一行的三个子节点都在、文字都对，外层 text 拼出来的整段文字少了最后一个子节点的。
- 1 次是压扁：第一行只有 6.5px 高（别的行 21.7px），被压成一条细缝，10 行的容器高 241.9px（正常是 257.1px）。

同一页另外三个按钮在重建之后 100ms 再原地动一下这一批行，同样各点 54 次（各新建 540 行）：

| 按钮 | 重建 100ms 后做的事 | 54 次点按里出错 |
| --- | --- | --- |
| rep | 什么都不做 | 5 次 |
| r+o | 给外层 text 加一个类名（样式只有 `letter-spacing: 0.01px`） | 0 次 |
| r+z | 最后一个子节点的文字末尾加一个零宽空格 | 0 次 |
| r+p | 新建时最后一个子节点的文字先空着，这时再填上 | 0 次 |

也就是说，建好以后只要外层 text 或者它的子节点再更新一次，就排对了。

其它实测到的情况：

- 一次只新建 1 行也会出现。另一个对照页每次点按把 1 行换 key 重建，72 次点按里 4 次少末尾的文字；每次点按追加 1 行，追加的 72 行里有 1 行少末尾的文字，之后一直是错的。
- 嵌套 text 只有一个子节点时也会出现：`ms-markdown` 里只有一个片段的段落，出错时外层 text 拼出的文字是空的，高度 6.5px（见下面的实测）。

和第 2 节可能是同一个原因（推测，没有看运行时源码）：子节点变了以后，外层 text 拼出的整段文字和按它算的高度没有跟着更新。两节的共同点是出错时子节点本身都是对的，错的是外层 text 拼出来的结果；之后外层 text 再有一次更新就恢复正常。

### 本库的规避

`ms-markdown` 的行内片段（加粗、斜体、删除线、行内代码、链接）要和前后的文字接着排、一起折行，只能做成嵌套子节点，所以分两步规避（代码在 `uni_modules/ms-markdown/components/ms-markdown/ms-markdown.uvue`）：

1. 每一块的 `:key` 带上这一块的内容（`blockKeys`）。内容一变整块重建，嵌套子节点建好以后不再原地改动，避开第 1 节和第 2 节的问题。
2. 只在 Android 上，块建好大约 100ms 以后给外层 text 换一次类名（`nestClass`，对应的样式只有 `letter-spacing: 0.01px`），让它重排一次，避开本节的问题。

实测（同一台 Android 真机，两个探针页反复切换内容，每一步核对外层 text 拼出的整段文字和每一块的高度）：

| 做法 | 144 步里出错 |
| --- | --- |
| 只做第 1 步 | 9 步：5 步文字不完整（其中 2 步同时被压扁），另外 4 步文字对、高度不对 |
| 两步都做 | 0 步 |

两步都做以后，iOS 模拟器 72 步不崩溃、文字全对，Chrome 12 步文字和改之前逐字相同，微信小程序来回切换文档 6 次显示正常。

组件库别的地方不用嵌套 text。项目技能 `ui-component-review` 的 `nested-text-scan.mjs` 会列出模板里所有运行时会变的嵌套子节点。

## 4. 微信小程序：开着分包优化编译，一部分组件模板里的子组件没有登记

### 环境

| 项目 | 值 |
| --- | --- |
| HBuilderX | 5.34（自带的小程序编译器 `@dcloudio/uni-mp-vite` 3.0.0-alpha-5020720260921001） |
| 项目 | uni-app x；`manifest.json` 里 `mp-weixin.optimization.subPackages` 为 `true`；主包 1 个页面，7 个分包共 120 个页面；组件在 `uni_modules/ms-ui/components/` 下，按 easycom 引入 |
| 出问题的端 | 微信小程序（开发者工具模拟器，基础库 3.17.6） |
| 正常的端 | Chrome（Web 端）、iOS 模拟器、Android 真机：同样的页面，图标都显示 |
| 没有验证的端 | 微信真机、其它家小程序 |

### 复现

没有单独做最小工程，用本仓库就能复现：

1. 检出开关还开着的提交（如 `cc58d86`），或者把 `manifest.json` 里的 `mp-weixin.optimization.subPackages` 改回 `true`。
2. 编译到微信小程序：HBuilderX 里运行到小程序模拟器，或者 `cli launch mp-weixin --project <目录> --compile true`。
3. 核对产物：`node .hbuilderx/uni-agent/skills/cross-platform-testing/scripts/mp-using-check.mjs unpackage/dist/dev/mp-weixin`。脚本逐个看模板 `.wxml` 里用到的自定义组件标签，有没有写进同名 `.json` 的 `usingComponents`（或者 `app.json` 的全局登记）。

### 实际结果和期望结果

期望：模板里用到的每个自定义组件都登记了。

实际：244 个模板里，每次编译都有十几个没登记全，数量不固定：先后量到过 13～18 个，写这一节时连着两次编译都是 17 个。其中一次的 17 个：

| 模板 | 用了却没登记的子组件 |
| --- | --- |
| `ms-avatar`、`ms-cell`、`ms-checkbox`、`ms-form-item`、`ms-grid-item`、`ms-input`、`ms-navbar`、`ms-popup`、`ms-radio`、`ms-search`、`ms-tag` | `ms-icon` |
| `ms-tabbar`、`ms-tabs` | `ms-badge`、`ms-icon` |
| `ms-empty` | `ms-button`、`ms-icon`、`ms-loading` |
| `ms-switch` | `ms-icon`、`uniloading` |
| `ms-loading` | `uniloading` |
| `ms-waterfall` | `ms-empty` |

比如 `ms-grid-item.wxml` 里有 `<ms-icon>`，同一次编译产出的 `ms-grid-item.json` 却是 `"usingComponents": {}`；`ms-notice-bar` 同样用了 `ms-icon`，它的 `.json` 里就登记了。

没登记的标签在小程序里渲染成空节点：编译不报错，开发者工具的控制台也没有报错，页面上只是少了图标、徽标、按钮。本库的宫格、底部导航、搜索框因此不显示图标（模拟器截图核对过这三个）。

把 `mp-weixin.optimization.subPackages` 改成 `false` 再编译：244 个模板全部登记全，连着两次编译都是 0 个没登记，上面三个组件的图标都出来了。

### 可能的原因

下面是读编译器产物代码得出的推测，没有插桩验证：

- `@dcloudio/uni-cli-shared/dist/mp/usingComponents.js` 的 `updateMiniProgramComponentsByMainFilename`：`uni_modules` 下的组件，如果处理它的那一刻能解析出一个分包根（当时只有一个分包用到过它），它的登记信息就存在「分包根/组件路径」这个键下面。
- `@dcloudio/uni-cli-shared/dist/json/mp/jsonFile.js` 的 `findChangedJsonFiles`：输出每个组件的 `.json` 时，按这个 `.json` 自己登记时的文件名去取登记信息。
- 一个组件先被某个分包用到、后来又被别的包用到（成了几个包共用，要放回主包）时，两边的键对不上，取到的是空的。哪些组件碰上取决于模块处理的先后，这和每次编译丢的数量不固定对得上。

### 本库的规避

`manifest.json` 里把 `mp-weixin.optimization.subPackages` 关掉。代价是只被一个分包用到的组件不再跟着进分包，全部留在主包。同一份代码实测：

| 开关 | 没登记全的模板 | 主包原始大小 | 主包压缩后（估算） |
| --- | --- | --- | --- |
| 开 | 17 / 244 | 1166 KB | 699 KB |
| 关 | 0 / 244 | 2497 KB | 1233 KB |

「压缩后」是拿开发包用 esbuild 压缩 js 和 wxss、去掉 json 的空白算出来的估算值，不是微信上传时算的数。微信主包上限是 2048 KB：开发包不压缩时超过上限，发行包的主包大小以开发者工具预览、上传时显示的为准（这一项没有实测）。

项目技能 `cross-platform-testing` 要求每次编译小程序后跑 `mp-using-check.mjs`，结果应为 0 个。
