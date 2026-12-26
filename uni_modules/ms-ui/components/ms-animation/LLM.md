# ms-animation

预设名一次播放动画容器（命令式），与 `ms-transition`（`visible` 进出场）分工。

- `name`：12 值 kebab（`fade-in` / `fade-out` / `zoom-in` / `zoom-out` / `left-in` / `left-out` / `right-in` / `right-out` / `up-in` / `up-out` / `down-in` / `down-out`）
- `playing`：`v-model:playing` 置 true 触发；结束回写 false
- `autoPlay` / `duration` / `delay`
- `ease`：语义缓动档位，枚举 `'linear' | 'ease' | 'ease-in' | 'ease-out' | 'ease-in-out' | 'spring'`，默认 `'ease-out'`；其中 `'spring'` 映射为 `'cubic-bezier(0.22, 1, 0.36, 1)'`，App/Web 与微信小程序共用同一映射函数（注：微信小程序与 iOS 蒸汽端对 `cubic-bezier(...)` 曲线的实测表现以三端验证为准）
- `defineExpose({ play })`：命令式触发一次播放并返回 `boolean`；与 `playing` / `autoPlay` 共享同一状态机（含 `delay` 起始态防闪与卸载定时器清理），播放或延时等待期间重入调用直接返回 `false` 不打断当前动画；触发成功返回 `true` 并按既有流程派发 `before-play` / `update:playing` / `complete`
- 蒸汽：App / Web 用 `UniElement.animate` 驱动 opacity + transform；**禁 `@keyframes`** / rAF 补间
- 微信小程序：组件里的元素调 `animate` 不会放，改用行内 `transition`（先摆起始状态，隔 48ms 带过渡写终态，放完撤掉过渡）；每次播放 6～7 次行内写入，与时长无关
- 延时期间停在起始状态（入场类先藏着），手动播放的延时同样生效
- 一创建就要播放的（`autoPlay`，或 `playing` 初始为 true）首帧就按起始状态画；没播放过的内容照常显示
- Web：根节点绑定的行内样式跟着当前状态走（起始 → 终态）。和 `<ms-animation>` 写在同一层的内容一变（它的属性、旁边的 `v-if`），Web 会把绑定值重新写到节点上，停在起始状态会把放完的内容打回去；App、小程序实测不会重写
- 根节点 id 创建时定好、之后不换（小程序上行内样式按 id 记，中途换 id 会写不到节点上）
- 位移对齐 `$ms-animation-slide-offset`（24px 字面量；禁百分比结束值）
- 勿用于叠层定位（LESSONS L14）

## mp-fade.ts

别的组件在微信小程序上放透明度渐变用的共用函数，只在 `#ifdef MP-WEIXIN` 里引入；本组件自己的播放（还要动位移和缩放）不走它。

- `mpFadeJob()`：每个组件实例建一个记录，定时器挂在它上面
- `mpFadePlay(job, el, stops, spanMs, easing, keep, done)`：透明度依次经过 `stops`，各段平分 `spanMs`；起始值画出来后隔 48ms 才开始渐变
- `keep`：开合类传 `true`（终值留在行内）；闪一下又回到原样的传 `false`（放完把行内值去掉，按下态、禁用态的类才压得住）
- `mpFadeStop(job)`：只停定时器。调了 `mpFadePlay` 的组件要在卸载钩子里调它，`lifecycle-audit.mjs` 会逐个查
- 只在开发者工具模拟器里量过，真机没有量
