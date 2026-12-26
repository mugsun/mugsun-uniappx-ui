---
name: performance-optimization
description: 分析并优化 ms-ui 组件的性能，结论必须有改动前后的实测数字：页面节点数、一次操作改动了多少节点、画布调用次数、反复开关后是否泄漏、定时器在卸载时是否清理、动画写法、包体积和重复代码。演示页节点数异常多、滚动或书写卡顿、组件要放进长列表大量使用、准备「为了性能重写」某个组件之前调用。没有量过就不动手，量不出改善就不合入。
project: uniappx
---

# 性能分析与优化

三条规矩：

1. **先量后改。** 没有改动前的数字不动手，不为了重写而重写。
2. **一次只改一个因素。** 性能改动和功能改动、迁移分开提交，否则分不清问题是谁带来的。
3. **行为不变。** 接口、截图、交互结果和改动前一致，有差异要能解释。量不出改善就撤回。

下文 `$F` = `.hbuilderx/uni-agent/skills/performance-optimization/scripts`，`$T` = `.hbuilderx/uni-agent/skills/cross-platform-testing/scripts`，`$P` = `.hbuilderx/uni-agent/skills/peer-reference/scripts`。命令在仓库根目录执行，证据输出到仓库外（`$OUT`）。

## 官方依据（动手前按当前 HBuilderX 版本核对）

文档快照在 HBuilderX 安装目录 `plugins/hbuilderx-ai-chat/uni-agent/knowledges/uni-app-x/docs/`。

| 结论 | 出处 |
| --- | --- |
| 节点越多、嵌套越深，渲染越慢；组件作者尤其要控制节点数 | `performance.md`「控制好 dom 的数量和嵌套层数」 |
| 蒸汽模式的 `view` / `text` / `image` 可以加 `flatten`（拍平）：不创建独立元素，直接画在父节点上。是初始化属性，不能动态改 | `component/common.md` 的 flatten 一节 |
| 拍平的节点不支持事件（点按、触摸）、`hover-class`、截图接口 `takeSnapshot`；不支持 `z-index`、`background-image`、`background-clip`、`pointer-events`，`box-shadow` 不支持内阴影和扩散半径；过渡动画不支持渲染类样式（如 `background-color`） | 同上 |
| `view` 拍平后，它的 `transform`、`overflow`、`display`、`opacity` 对没有拍平的子元素不生效；`visibility` 在各平台表现不同；拍平的 `image` 动图只显示第一帧，拍平的 `text` 不能选中文字 | 同上 |
| 自定义组件只有一个根节点且根节点是 `view` / `text` / `image` 时，使用者写在组件上的 `flatten` 会自动传给根节点；不符合时被忽略 | 同上 |
| 鸿蒙上至少两个相邻节点（兄弟，或直接父子）同时拍平才有收益，否则可能更慢 | 同上 |
| 动画和拖动用 `transform`，不要改 `left` / `top` / `width` / `height`：后者每次都要重新排版 | `performance.md`「界面元素动画」 |
| 触摸和滚动回调里直接拿元素调接口改样式，不要经过模板绑定的响应式数据 | 同上 |
| 展开收起：容器高度不做动画，让子元素以动画出现，下方的元素只重新排版一次 | 同上 |
| 开发者代码默认跑在界面主线程；页面进入动画期间不要做重活，复杂计算用 worker | `performance.md`「避免复杂逻辑卡 UI」 |
| 蒸汽模式的长列表直接用 `list-view` / `waterflow`；列表项里的节点数会被条目数放大 | `performance.md`「长列表」 |
| 给元素明确的宽高；单位的排版效率 px 高于 rpx 高于百分比；文字和图片指定尺寸可以减少排版次数 | `performance.md`「优化排版效率」 |
| 减少对大数据的修改；会变的小状态单独存放，或拆成独立组件，让更新只落在最小范围 | `performance.md`「控制 vue 的更新范围」 |

蒸汽模式只在 App 端生效，Web 和小程序按 VDOM 方式运行。拍平这类蒸汽特性的效果**只能在 App 上量**，Web 上的数字证明不了。

## 第 1 步：量，找到值得改的地方

先按 `cross-platform-testing` 把 Web 跑起来，并拿到巡检报告（`web-crawl` 的 `web/light/report.json`，iOS 模拟器上 `ios-crawl` 的 `ios/pages/report.json`）。

### 页面节点数

```bash
node $F/node-budget.mjs $OUT/after/ios/pages/report.json --top 15 --budget 1000   # App 蒸汽模式的真实节点数，带标签构成
node $F/node-budget.mjs $OUT/after/web/light/report.json --top 15 --budget 1000   # Web 的 DOM 节点数
```

输出节点合计、中位数和排行，有页面超过预算时退出码为 1。怎么读：

- 先看离中位数最远的页面。演示页的节点数大多是几百，某一页上千上万，基本是某个组件「一个小格子一个节点」。
- iOS 报告的标签构成（`VIEW×16504`）能看出是哪类节点在放大。
- 组件会被放进列表时，算「每个实例多少节点」：它乘以条目数才是真实代价。

### 一次操作改动了多少节点、调了多少次画布

```bash
node $F/update-scope.mjs http://localhost:5173 pages/demo/form/checkbox --tap .ms-checkbox__body --nth 2
```

`--tap` 是要点的元素的选择器，`--nth` 是第几个可见的匹配元素（从 0 数），`--scope` 是统计范围（默认整个页面内容）。选择器要写**渲染出来的类名**，不是组件标签名：按钮是 `.ms-btn`，复选框能点的部分是 `.ms-checkbox__body`。拿不准就在组件模板里找绑了 `@click` 的那个节点的类名。选择器没匹配到可见元素时脚本等 10 秒后以退出码 2 结束，并打印「没有量完」。

输出长这样（上面这条命令的实测结果）：

```text
页面 pages/demo/form/checkbox  统计范围 uni-page-body（操作前 218 个元素）
第 1 次
  点按 .ms-checkbox__body：新增 0 删除 3 属性 2 文字 0；涉及 2 个元素（范围内共 215 个，0.9%）  ms-checkbox×2  改动的属性：class×2
整页指标  操作前：节点 848 监听器 202 JS 堆 12926KB
          操作后：节点 855 监听器 201 JS 堆 13208KB
单次点按涉及元素最多 2 个
```

这是合格的样子：页面上有十几个复选框，点其中一个只动了它自己的 2 个元素。

真实点按一次，统计之后 DOM 的新增、删除、属性和文字改动，列出涉及的元素个数、占页面元素的比例、按组件归类的分布；页面上有画布时还会给出首次渲染和这次操作的画布方法调用次数。怎么读：

- 点一个条目，涉及的元素应该只和这一个条目有关。涉及数随条目总数增长，说明响应式依赖写宽了：整组条目共用一个每次都重建的数组或对象，或者类名、样式的计算依赖了整组状态。
- 画布组件：改一个数据点就整张重画、同一条路径建两遍（填充一遍、描边一遍），都会让调用次数成倍。
- 量的是 Web 端。绝对数字和 App 不同，但「改一处动全组」这类问题在两端都存在。
- `--max-touched N` 可以把优化结果锁住：超过 N 个时退出码为 1。

### 反复开关后有没有东西没释放

```bash
node $F/update-scope.mjs http://localhost:5173 pages/demo/feedback/popup --tap .ms-btn --nth 3 --then .ms-popup__mask --repeat 20
```

`--then` 是第二步要点的元素（关闭），点的是第一个可见的匹配元素。输出的末尾是整页指标（上面这条命令的实测结果）：

```text
等后台模块加载停下来用了 23 秒（head 里的 style 268 个）
整页指标  操作前：节点 1094 监听器 172 离开页面仍存活的元素 2 JS 堆 17598KB
          第 1 次之后：节点 1098 监听器 172 离开页面仍存活的元素 2 JS 堆 17805KB
          第 20 次之后：节点 1098 监听器 172 离开页面仍存活的元素 2 JS 堆 18105KB
          第 1 次之后平均每次净增：节点 0 监听器 0 离开页面仍存活的元素 0 JS 堆 15.8KB
```

怎么读：

- **节点、监听器、离开页面仍存活的元素**这三项的每次净增都是 0，才算没有东西没释放。「离开页面仍存活的元素」是强制回收之后还被脚本引用着的已删除元素，它持续上涨就是关闭后有引用没放掉（定时器闭包、模块级的数组、没移除的监听器）。
- JS 堆会波动，每次几十 KB 以内不算问题，只作参考。
- **开发服务器会造成假象，脚本已经处理，但要知道原因。** 页面打开后的二十多秒里，开发服务器在后台陆续加载其它页面的模块，每个模块往 `head` 里加一个 `style`。实测什么都不点、空等 26 秒：`style` 从 31 个涨到 268 个，整页节点 621 → 1094，JS 堆 10.7MB → 17.5MB。不等它停下来就量，会得到「每开关一次多 16 个节点、多 270KB」这种和组件无关的数字。所以带 `--repeat` 时脚本会先等后台加载停下来（第一行打印等了多久）；量的过程中 `style` 数量又变了，末尾会打印「注意」，这时重跑一遍。
- 看到增长先怀疑测量，再怀疑组件：用 `--scope` 之外的节点在涨（内容区每次都能恢复原数），多半不是组件的问题。确认是组件的问题之后再去改代码。

### 定时器在卸载时有没有清

```bash
node $F/lifecycle-audit.mjs . --json $OUT/after/lifecycle-audit.json
```

只读源码。逐个组件找出 `setTimeout` / `setInterval`，按下面几种情况报告（本库一次实测输出的节选）：

```text
有定时器的文件 54 个；存了句柄的 57 个：卸载时会清 56，卸载时走不到 1，全文件没清 0；没存句柄的 21 处，其中回调会碰元素、发事件或调接口的 15 处
uni_modules/ms-chart/components/ms-chart/ms-chart.uvue
  没存句柄   setTimeout（第 885 行，延时 16）；回调：发事件、调 uni 接口
uni_modules/ms-ui/components/ms-finger/ms-finger.uvue
  卸载时走不到   setTimeout → longTimer（第 99 行）：文件里没有卸载钩子；回调：发事件
```

怎么读：

- **没清 / 卸载时走不到**：句柄存了，但卸载钩子（连同它调用的本文件函数，往下追 5 层）里没有清它。组件销毁后回调还会执行一次：发事件、改元素。在卸载钩子里清掉。
- **没存句柄**：这个定时器无法取消。脚本只列回调（连同它调用的本文件函数，往下追 3 层）会碰元素、发事件或调 `uni` 接口的；只改响应式状态的不列，加 `--all` 全列。逐条看两件事：组件在延时内销毁，回调还安全吗（重新按 id 取元素并判空的是安全的）；同一个动作会不会安排出两个以上做同一件事的定时器（重复绘制、重复测量）。
- **句柄存进集合**：`xxx.set(键, setTimeout(...))`、`xxx.push(setTimeout(...))`、`xxx.add(setTimeout(...))` 也算存了，输出里标「（集合）」。集合要整个清才算清：`xxx.forEach(...)` 或 `for (... of xxx)` 的循环体里有清除调用；只按键清一个的不算。定时器先经过别的函数、或者是条件表达式的一支再存进去的，脚本认不出，按「没存句柄」报。
- **句柄存在对象的字段里**：`job.timer = setTimeout(...)` 按整条路径认，清的时候也要写成 `clearTimeout(job.timer)`。起和清用的对象名不一样，脚本按「没清」报。
- **共用定时器（交给调用方清）**：没有卸载钩子的 `.ts` 文件里，一个导出函数起定时器、另一个导出函数清它（比如 `ms-animation/mp-fade.ts` 的 `mpFadePlay` / `mpFadeStop`），这个句柄记成「交给调用方清」，本身不算问题。脚本接着查每个具名导入并调用「起」的文件：卸载钩子（往下追 5 层）里没有调「停」的，按「卸载时走不到」报，输出是这样（把标签页副本里的停删掉实测）：

  ```text
  共用定时器 1 个（交给调用方清）：调用的地方 1 处，卸载时停不到的 1 处
  uni_modules/ms-ui/components/ms-tabs/ms-tabs.uvue
    卸载时走不到   共用定时器 mpFadePlay（fadeJob）（第 223 行）：卸载钩子及其调用的函数里没有调 mpFadeStop（fadeJob）
  ```

  句柄挂在参数上的（`mpFadePlay(fadeJob, ...)`），「停」传的要是同一个名字：起了两个、只停一个，报没停的那个。起的函数开头先清一次的不算「停」。用 `import * as` 引入的、经过另一个 `.ts` 转一手再调的、导出的是箭头函数的，脚本认不出。
- 这是读代码得出的候选，不是结论。定性之前要量：用上面的 `update-scope.mjs` 看一次操作的画布调用次数和反复开关后的净增；在 App 上进页面后立刻离开，看运行日志有没有报错。
- `--strict`：有「没清」或「卸载时走不到」（包括共用定时器停不到）时退出码为 1，改完之后用它把结果锁住。
- 改了这个脚本之后跑 `node $F/lifecycle-audit.test.mjs`：在系统临时目录摆该报和不该报的样例各几份，核对 16 项，有一项没通过退出码为 1。
- 脚本不检查帧回调、观察器、全局事件监听，这几类用下面的检索。

### 静态检索（命中的逐条看，不批量改）

```bash
# 过渡动画改的是排版属性：逐条看能否换成 transform / opacity
grep -rnE 'transition(-property)?\s*:[^;]*\b(width|height|left|top|right|bottom|margin|padding)' --include=*.uvue uni_modules/ms-*/components
# 触摸、滚动回调：逐个看回调里是不是每次都在改响应式数据
grep -rnE '@(touchmove|scroll)=' --include=*.uvue uni_modules/ms-*/components
# 帧回调、观察器、全局事件监听（定时器由 lifecycle-audit.mjs 检查）：逐个确认卸载时有对应的取消
grep -rnE 'requestAnimationFrame\(|createIntersectionObserver|Observer\(|uni\.\$on\(|uni\.on[A-Z]|addEventListener\(' --include=*.uvue --include=*.ts uni_modules/ms-*/components
# 多个组件里重复定义的同名函数：可以提成公共 .ts 的候选
grep -rhoE '^\s*function [A-Za-z0-9_]+' --include=*.uvue uni_modules/ms-*/components | sed -E 's/^\s+//' | sort | uniq -c | sort -rn | head -20
# 源码最大的组件
find uni_modules/ms-* -name '*.uvue' -size +16k -exec wc -c {} + | sort -rn | head -15
```

依赖关系用迁移技能的 `audit.mjs` 生成 `inventory.json`，看每个组件的 `deps` 和 `imports`：为一个小功能引入另一个重组件，会把它的节点和体积一起带进来。

### 包体积

```bash
bash $T/compile.sh "$PWD" $OUT/after mp-weixin
du -sk unpackage/dist/dev/mp-weixin
find unpackage/dist/dev/mp-weixin -maxdepth 1 -type d -exec du -sk {} + | sort -rn | head    # 主包和各分包
```

开发版产物没有压缩，只用来做改动前后的相对比较。分包调整用 uni-agent 自带的 `optimize-subpackage` 技能。

## 第 2 步：先看对标库怎么做

定改法之前按 `peer-reference` 走一遍：

```bash
node $P/peer-find.mjs <组件英文名> <功能中文名>
```

看它用什么办法控制节点和重绘（画布、原生插件、合并节点、虚拟列表），记进对照笔记。它的办法可以借，但要改写成本库自己的（命名、拆分、逻辑都换），不原样搬；并用第 4 步的数字证明本库做得更好。对标库靠原生插件解决的，本库不跟：不为一个组件引入原生依赖。

## 第 3 步：选改法

| 量到的问题 | 改法 | 要注意的 |
| --- | --- | --- |
| 成片的小格子，每格一个节点（码点、刻度、点阵） | 只给有内容的部分建节点，把同一行里相邻的同色格子合成一段 | 合并后边缘位置不能比合并前差，用像素对比或功能检查（二维码就用解码库实际识别）确认 |
| 静态的装饰节点很多，App 上慢 | 在不需要事件的 `view` / `text` / `image` 上加 `flatten` | 先对照上表的限制；必须在 App 蒸汽模式上看效果和节点数；Web 和小程序不受影响 |
| 使用者想把整个组件拍平 | 纯展示的组件保持单一根节点（`view` / `text` / `image`），`flatten` 才传得进去 | 根节点上有事件或 `hover-class` 的组件不适用，文档里要说明 |
| 列表项节点多 | 列表项里不嵌套层层封装的组件；评分、图标这类用一个 `text` 加字体图标；长列表用 `list-view` | 每项省 1 个节点，乘以条目数才是收益 |
| 点一处，整组都更新 | 让每个条目的类名和样式只依赖自己的状态；不在每次变化时重建整个数组；会变的小状态拆成独立的 `ref` 或子组件 | 对外的 `v-model` 值和事件参数不能变 |
| 拖动、滚动时掉帧 | 位移用 `transform`；回调里直接调元素的 `style.setProperty`，松手后再同步响应式状态 | 小程序端拿不到同样的元素接口时用条件编译保留原写法 |
| 展开收起时下方内容跟着抖 | 容器高度直接到位，子元素做透明度或位移动画 | — |
| 画布调用次数多 | 一条路径只建一次，填充和描边共用；颜色、线宽没变就不重设；能增量画就不整张重画；同一帧内的多次请求合并成一次 | 圆弧的方向参数显式传，不依赖默认值；改完做前后像素对比 |
| 开关多次后节点或监听器只增不减 | 在 `onBeforeUnmount` 里清定时器、帧回调、观察器；弹层关闭后移除不再需要的节点 | — |
| 定时器没存句柄，或卸载时清不到 | 存句柄；再次安排前先清掉上一个，同一轮里的重复安排自然合并成一次；卸载钩子里清 | 合并后最终画面要和合并前一致；回调里用到的元素重新取并判空 |
| 多个组件重复同一段工具函数 | 提成组件库内的公共 `.ts`，各组件导入 | 这是重构：单独提交，接口清单和交互对比必须 0 差异 |

## 第 4 步：验证（缺一项都不算完成）

1. **指标改善。** 同一份输入，改动前后各量一遍：

   ```bash
   node $F/node-budget.mjs $OUT/before/web/light/report.json $OUT/after/web/light/report.json   # 逐页对比，列出变多和变少的页面
   node $F/update-scope.mjs … --json $OUT/after/update-scope-<组件>.json
   ```

2. **行为不变。** `ui-component-review` 的接口对比 0 差异；`cross-platform-testing` 的截图对比和交互对比没有未解释的差异；组件有自己的功能标准时按标准验（二维码能被解码库识别，签名板同一段笔迹的墨迹量不变）。
3. **App 蒸汽模式实测。** 用 `ios-crawl --only <页面>` 拿改动前后的节点数和截图。没在 App 上量过的，结论里写「App 未验证」。
4. **亮色和暗色都看。** 合并节点、改用画布之后，颜色可能不再跟随主题，按 `ui-style-review` 复查。
5. **单独提交。** 每项优化一个提交，说明里写改前改后的数字。

## 记录格式

```text
组件：ms-<名>
问题：（量到的现象，带数字）
改法：（一句话）
指标：页面节点 <改前> → <改后>（注明 Web 还是 App）；单个实例 <改前> → <改后>；一次操作涉及元素 <改前> → <改后>
行为验证：接口对比结果；功能标准的结果；截图和交互对比的结果
平台：Web 已量；App 蒸汽模式 已量 / 未验证；小程序 已量 / 未验证
证据：（报告和截图的路径）
```

## 不要做的

- 没有改动前的数字就开始重写。
- 用 Web 上的数字宣称 App 上变快了。
- 为了省节点丢掉功能：事件、按压反馈、暗色、文字可读性。
- 把 `flatten` 加在要响应事件、要 `hover-class`、要 `z-index` 或背景图的节点上。
- 把性能改动和功能改动、迁移混在一个提交里。
