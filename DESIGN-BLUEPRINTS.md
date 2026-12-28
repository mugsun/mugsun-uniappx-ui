# ms-ui 设计系统治理宪法与视觉参照蓝图（DESIGN-BLUEPRINTS）

> 本文件由设计系统总负责人（Design Systems Lead）制定，是 `ms-ui` + `ms-kits` + `ms-markdown` 全库 **151 个组件 × 5 端 + Demo 页** 的视觉美学、空间几何、交互手感、组合嵌套与 0~100 评分验收的唯一标尺。
> **任何静态脚本只能作为防退化护栏，绝不能替代逐个组件的真实操作、实拍审图与独立视觉评审。**

---

## 一、8 大核心形态视觉参照蓝图（Visual Reference Blueprints）

审图时禁止用「看起来挺干净」等主观感受放水，必须逐项对照对应蓝图的像素边界与结构规则核验。

### 蓝图 1 · 底部弹层（Bottom Sheet：`ms-popup(bottom)` / `ms-share-sheet` / `ms-action-sheet` / `ms-pay-sheet` / `ms-citation`）
- **参照基准**：Apple iOS Sheet / 微信原生底部面板
- **容器零侵入**：所有基于 `<ms-popup>` 封装的衍生面板必须显式传 `:body-padding="false"`（`0px` 通栏），由子面板独占空间排版；**严禁**叠加 `<ms-popup>` 默认 `16px` padding 造成 `32px` 双重缩进，**严禁**用负 margin 抵消父级 padding。
- **顶部节奏**：拖拽把手 `36×4px` 圆角胶囊，距弹层顶缘 `8–10px`，把手底缘到标题/首行内容净距 `4–8px`（绝不允许超过 `16px` 的顶部大白洞）。
- **水平边距**：内容主体统一单层 `16px`（或卡片态 `16–20px`），左右严格对称（误差 `<= 1px`），内容吃满视口宽度减去 `32px`（390px 屏有效宽 `358px`）。
- **取消栏与分割线**：底部取消栏必须使用 **通栏 `8px` 浅灰隔离带**（`background-color: var(--ms-color-bg-page, #{$ms-color-bg-page})`）或 **通栏 `0px` 贴边 `0.5px` 细线**（`scaleY(0.5)`），加通栏 `50px` 高度取消条；**严禁出现左右悬空的「断头分割线」**。
- **底部安全区**：取消条或底栏紧贴安全区起算线，额外底边距 `0–4px`，绝不允许「安全区 + body padding + 内部 padding」叠出空白荒漠。

### 蓝图 2 · 居中弹窗（Center Modal：`ms-modal` / `ms-privacy-modal` / `ms-auth-bar` 确认层）
- **参照基准**：Apple HIG Alert / 微信原生确认框
- **容器零侵入**：封装 `<ms-popup placement="center">` 必须传 `:body-padding="false"`，禁止 `16 + 28 = 44px` 双重内边距。
- **尺寸与圆角**：宽 `300–320px`（320px 窄屏自动约束为 `calc(100% - 48px)`），圆角 `12px`（`$ms-radius-lg`）。
- **内容节奏**：主体内边距 `24px 20px 20px`；标题 `17px / 600`、正文 `14–15px / 行高 1.55`、超长正文限高 `<scroll-view :show-scrollbar="false">` 滚动且不撑破屏幕。
- **操作按钮**：通栏双按钮高 `>= 48px`（带贴边 `0.5px` 顶线与中线），或内嵌等宽圆角按钮高 `>= 44px` 与正文左右缘对齐；异步确认加载态禁止按钮跳宽或返回键误关。

### 蓝图 3 · 滚轮、日期与级联选择器（`ms-picker*` / `ms-calendar` / `ms-cascader` / `ms-between-time`）
- **参照基准**：iOS Picker / 原生日期面板
- **容器零侵入**：弹窗模式必须传 `:body-padding="false"`，顶栏「取消 / 标题 / 确定」高 `44–50px`、水平边距 `16px`，下方 `0.5px` 细线分割线 **0px 贴边通栏**。
- **有效宽度**：滚轮列 / 7 列日历网格 / 级联列表吃满 100% 弹窗宽度，绝不因外层白边导致窄屏文字折行或错位；内嵌滚轮选中指示条亮暗柔和、无生硬白带。

### 蓝图 4 · 列表行与分组（`ms-cell` / `ms-cell-group` / `ms-swipe-cell`）
- **参照基准**：iOS Grouped Settings / 微信设置列表
- **行高与对齐**：单行最小高 `48px`（带描述自适应增高，上下留白严格对称）；左图标、标题、右备注、右箭头（`md` 16px / `lg` 18px）光学中轴对齐。
- **分组与分割线**：分组卡圆角 `12px`（`$ms-radius-lg`）；行间 `0.5px` 细线分割线（`scaleY(0.5)`）默认采用双侧对称 `16px` 内缩（`dividerAlign="inset"`，兼容 HarmonyOS / iOS / `<ms-form-item>` 统一竖轴，混排不同宽度图标与缩略图永不压图错位，右端不撞卡片圆角），同宽图标组可选 `dividerAlign="title"`（左齐标题、右留 `16px`）或 `full`（通栏），末行绝不出现多余底线。
- **长文截断**：右侧备注必须尾部省略（`text-overflow: ellipsis`），严禁鸿蒙/App 出现从左侧截断；大字模式（`.ms-scale-lg`）下标题、备注、描述同步等比放大不挤爆。

### 蓝图 5 · 卡片与表面容器（`ms-sheet` / `ms-card` / `ms-descriptions` / `ms-collapse`）
- **参照基准**：Apple Grouped Inset Surface
- **三层表面阶梯**：页面底色 `--ms-color-bg-page` < 卡片表面 `--ms-color-bg` < 浮层表面 `--ms-color-bg-elevated`；暗黑模式浮层必须带微高光描边 `--ms-color-border-elevated`，绝不与底层卡片融成一团。
- **防套娃铁律**：严禁卡片套卡片双层实线边框（两层边框间距 `<= 12px`），严禁外层 `16px` + 内层 `16px` 叠加超过 `24px` 的无效空白。

### 蓝图 6 · 表单输入与校验（`ms-input` / `ms-textarea` / `ms-search` / `ms-form` / `ms-china-input`）
- **参照基准**：现代原生表单控件
- **高度与触控**：单行输入框高 `44px`，清空键/密码切换键热区 `>= 36×36px`；清空键默认 `clearTrigger="focus"`，避免未聚焦时满屏 `×` 噪音。
- **视觉与联动**：光标走品牌色 `caret-color`；`<ms-form :disabled="true">` / `:readonly="true"` 100% 透传至所有子输入控件（含 `ms-china-input`）；校验错误文案紧贴输入框下方 `4px`，输入即清错；占位符与正文在暗黑与大字下清晰可读。

### 蓝图 7 · 导航栏、标签页与底栏（`ms-navbar` / `ms-tabbar` / `ms-tabs` / `ms-segmented` / `ms-page`）
- **参照基准**：iOS Navigation Bar / 微信小程序原生导航规范
- **跨端吞差异**：`ms-navbar` 自动吞掉状态栏高度与微信小程序右上角胶囊避让；`fixed: true` 默认占位防遮挡；`ms-page` 独立 `#overlay` 槽位于 `<scroll-view>` 与四态 `v-if` 之外。
- **细节精度**：徽标红点/数字不撞上沿或分隔线；`ms-tabs` / `ms-segmented` 指示条与选项文字绝对光学居中且位移连续。

### 蓝图 8 · 反馈、空态与数据展示（`ms-toast` / `ms-empty` / `ms-result` / `ms-skeleton` / `ms-image` / `ms-qrcode`）
- **参照基准**：原生轻反馈与高质感媒体展示
- **跨端完整文案**：微信小程序 `showMsToast` 回退超过 7 汉字（14 显示单位）自动降级 `icon: 'none'`，绝不丢字截断；空态/引导文案 100% 说人话，严禁泄露 `shareUrl`、`modelValue` 等内部 prop 名。
- **单层干净介质**：`ms-qrcode`、`ms-image`、`ms-avatar` 绝不出现双层嵌套边框；加载态与失败态图标明确区分；金额/倒计时/验证码/步进器使用等宽数字防抖。

---

## 二、组件嵌套组合铁律（Composition Stress Rules）

业务方永远在组合使用组件，单测通过不代表拼装好看。每次治理必须重点手测以下 **5 大高频组合场景**，专杀 4 类组合病（**双重留白、双层边框、手势打架、层级遮挡**）：

1. **弹层衍生组合**：`<ms-popup>` 嵌套全部 15 个衍生组件（`ms-share-sheet`、`ms-action-sheet`、`ms-pay-sheet`、`ms-modal`、`ms-picker`、`ms-picker-date`、`ms-picker-city`、`ms-picker-selected`、`ms-between-time`、`ms-cascader`、`ms-calendar`、`ms-drawer`、`ms-citation`、`ms-privacy-modal`、`ms-auth-bar`）。
2. **页面与滚动壳组合**：`<ms-page>` + `<ms-navbar>` + `<ms-tabs>` + `<ms-list-page>` / `<ms-waterfall>` + `#overlay` 弹层 + `<ms-footer-bar>`。
3. **重表单提交流程组合**：`<ms-form>` + `<ms-cell-group>` + `<ms-input>` + `<ms-china-input>` + `<ms-picker>` + `<ms-upload>` + `<ms-sign-board>` + `<ms-footer-bar>`。
4. **卡片与多媒体组合**：`<ms-sheet>` / `<ms-card>` 嵌套 `<ms-image-group>` / `<ms-descriptions>` / `<ms-qrcode>` / 按钮组。
5. **多浮层嵌套与手势组合**：`<ms-popup>` 内嵌 `<scroll-view>`、`<ms-dropdown>`、`<ms-popover>`、`<ms-keyboard>`（验证防滚动穿透、拖拽关闭不与内滚冲突、z-index 层级递增、系统返回键逐层关闭）。

---

## 三、6 交互态 × 5 环境态正交验收矩阵（6×5 Matrix）

每个组件逐个手测时，必须按以下正交矩阵检查（不适用该组件的态在台账注明 `N/A`）：

| 6 交互态 | 5 环境态 |
| --- | --- |
| 1. **默认态**（零属性或最小必填，开箱即好看） | 1. **默认亮色**（390×844） |
| 2. **按压 / 聚焦态**（`0ms` 瞬时反馈、品牌色光标、无粘滞） | 2. **曜石黑暗黑**（`ms-theme-dark ms-preset-obsidian-dark`，重点查白底反色与浮层层级） |
| 3. **选中 / 展开 / 弹出态**（完整触发态真图，非静止首屏） | 3. **品牌色切换**（如 `wechat` / `indigo`，查主色/顶条/图标/光标同步） |
| 4. **禁用 / 只读态**（点击拦截、统一禁用透明度） | 4. **适老化大字**（`.ms-scale-lg`，查字号真放大且不折行爆框） |
| 5. **加载 / 进行中态**（防连点、不跳宽、超时可恢复无死锁） | 5. **320px 窄屏 + 英文 `en-US`**（查 0 溢出、0 漏中文、0 截断破版） |
| 6. **空值 / 极端超长文本 / 异常错误态**（优雅占位、禁导出废图） | — |

---

## 四、统一手感与 Token 收口规范

- **按压态透明度**：统一消费 `$ms-opacity-pressed`（`0.72`），消除 13 种碎片化按压透明度；所有 `hover-class` 必须配 `:hover-start-time="0"` 保证零延迟响应。
- **禁用态透明度**：统一消费 `$ms-opacity-disabled`（`0.45`），消除 13 种碎片化禁用透明度。
- **圆角阶梯**：统一走 `$ms-radius-xs(4)` / `$ms-radius-sm(6)` / `$ms-radius-md(10)` / `$ms-radius-lg(12)` / `$ms-radius-sheet(18)` / `$ms-radius-pill(999)`（默认按钮圆角 `$ms-btn-radius: 8px`），禁止 `7px`/`9px`/`14px` 等魔数。
- **四阶文本灰阶单调层次**：亮色严格递增 `L(--ms-color-text: #1d2129) < L(--ms-color-text-secondary: #646566) < L(--ms-color-text-tertiary: #969799) < L(--ms-color-placeholder: #b8bcc4)`，暗色严格递减 `L(#ffffff) > L(#98989f) > L(#7c7c82) > L(#636366)`，由 `theme-check.mjs` 机器门禁强制守护；未选中单选/复选等控件描边独立消费 `--ms-color-control-border`（亮 `#c8c9cc` / 暗 `#48484a`），绝不混用文本灰阶。
- **全局 `0.5px` 细线分割规范**：列表、表单项、导航栏、底栏与弹层分割线优先使用 `1px` + `transform: scaleY(0.5)`（水平）/ `scaleX(0.5)`（垂直）细线与轻透 `--ms-color-border`（亮 `#ebedf0` / 暗 `#2e2e32`），消除厚重黑硬边。
- **微信小程序兼容**：所有组件统一声明 `externalClasses: ['custom-class']`（`#ifdef MP-WEIXIN` 或通用配置）。

---

## 五、单组件 × 5 端（各 0~100）+ Demo（0~100）评分宪法

> 每个组件有 **6 个彼此独立的 0~100 分**：`web`、`mpWeixin`、`android`、`ios`、`harmony`、`demo`。绝不合并成一个总分掩盖短板。

### 1. 单端 0~100 分构成（机器事实 60 分 + 独立视觉手感 40 分）
- **A. 编译与工程红线（15 分）**：0 编译错/样式告警/属性告警、AST 门禁 0 违例、`mp-using-check` 0 漏登记、0 监听/定时器泄漏。
- **B. 真交互与端专属原生能力（25 分）**：主流程真实点击/输入/滑动闭环、6 交互态边界全过、0 运行时异常，且满足该端专属要求：
  - `web`：键盘 `Esc`/焦点、鼠标手势、320px/宽屏自适应、`0 console.error`；
  - `mpWeixin`：胶囊避让、`open-type` 原生能力、7 字 Toast 保护、Canvas 2D 导出、`externalClasses`、分包登记；
  - `android`：三键/手势导航栏安全区、物理返回键优先关弹层、`scroll-view` 裁切、原生刷新色；
  - `ios`：灵动岛/Home 安全区、`UITextField` 密码回显、原生渐变/SVG/环形渲染、液态玻璃降级；
  - `harmony`：ArkUI 渲染保真、`pointer-events`、文本截断方向、坏图回退、`compatibleSdkVersion >= 20`。
- **C. 空间几何与排版精度（20 分）**：对照 8 大蓝图——0 双重留白（`<= 24px`）、0 断头线、0 头尾空洞、左右对称误差 `<= 1.5px`、0 双层套框、触控热区 `>= 40px`、320px 0 溢出。
- **D. 视觉美学与多态质感（25 分 · 独立 `DesignDirectorCritic` 逐图扣分）**：亮色/曜石黑暗黑三层表面阶梯、呼吸感与比例、品牌同步、大字与英文优雅度。
- **E. 动效、触觉与开箱体验（15 分）**：进出场空间连续性、0ms 按压反馈、合理 `haptic`、`reducedMotion`、API 顺手度与零配置美观度。

### 2. Demo 演示页独立 0~100 分构成
- 默认态即好看（20）+ 真实交互闭环（25）+ 人话文案零代码腔（15）+ 排版对称零页面补丁（20）+ 高频形态与多态适配（20）。

### 3. 防作弊与一票否决硬封顶（Hard Caps，由 `scripts/build-scorecard.mjs` 强制计算）
- **零猜分铁律**：该端未真实启动运行并附带**新鲜实拍截图路径**，分数强制为 `null`（`未实测`），禁止凭编译通过估分。
- **硬封顶红线**（触发任意一条，最终分自动取 `min(原始分, 封顶值)`）：
  - `runtimeError`（有运行时异常/崩溃/功能失效）：封顶 **`55`**
  - `staticOnly`（仅截静止首屏未真实操作触发）：封顶 **`60`**
  - `visualDefect`（双重留白/断头线/头尾空洞/文字裁切/暗黑对比度失效/双层套框）：封顶 **`69`**
  - `platformGap`（缺该端专属原生闭环或胶囊/安全区/Toast/返回键缺陷）：封顶 **`72`**
  - `matrixDefect`（320px / 适老化大字 / `en-US` 破版或漏中文）：封顶 **`78`**
- **放行门槛**：已实测的任意一端及 Demo 页必须 **`>= 85` 分**（核心高频与 15 大弹层组件必须 **`>= 90` 分**；**V11 终极工艺要求全量 151 组件 × 6 格 = 906 格 100% 实测且全部 `>= 98` 分**），否则必须打回修改源码并重新实拍复评。

---

## 六、V11 98+ 顶级工艺扣分宪法与防刷分铁律

> 达到 `>= 98` 分意味着五维总扣分必须 `<= 2` 分。以下任何一项细节未达标，独立 Critic 必须直接判 **`<= 96`（`VERDICT: REJECT`）**，禁止送人情分。

### 1. 任意触发即 `<= 96`（REJECT）的细微瑕疵清单
1. **光学与几何精度**：图标与文字垂直基线偏移 `> 1px`；左右对称留白误差 `> 1px`；嵌套圆角非同心（`R_outer - pad != R_inner`）；徽标/角标紧贴边缘或压线；交互控件触控热区 `< 40px`（次级图标键 `< 36px`）；窄屏 320px 出现任何横向滚动、贴边挤压或半字硬切。
2. **暗黑模式光学质感**：曜石黑暗黑（`ms-theme-dark ms-preset-obsidian-dark`）下表面与底色融成一团、浮层缺少 `--ms-color-border-elevated` 微高光描边、语义/辅助文字发灰对比度不足、Canvas 或原生子组件露白边/白闪。
3. **微交互与触感连续性**：可点击元素漏配 `:hover-start-time="0"` 或按压态不是统一的 `$ms-opacity-pressed`（`0.72`）；关键开关/确认/步进/滑动选择缺失克制的 `msHaptic`；展开/收起/切换动画生硬跳变或触发宽跳/抖动。
4. **多态与全球化**：`.ms-scale-lg` 适老化大字下字号未同步放大或换行爆框；`en-US` 存在任何漏译中文、文案生硬或按钮折行难看；空值/超长文本/禁用态/加载态处理粗糙。
5. **Demo 页顶级质感**：首屏零属性默认态不够惊艳；存在任何页面级补丁样式；存在 prop 名/事件名等代码腔；缺少核心交互闭环或布局左右失衡留大块空白。

### 2. 五端原生体验 98+ 必查清单
| 平台 | 98+ 专属硬要求（缺一不可） |
| --- | --- |
| **Web (Chrome)** | 键盘 `Esc`/`Enter`/`Space`/`Tab` 焦点与无障碍语义、`hover` 质感与按压态、320px/390px/宽屏自适应、`0 console.error` / `0 pageerror` |
| **Android 蒸汽真机** | 物理/手势返回键（`keyevent 4`）优先逐层关弹层、底部三键/手势导航栏安全区、`android-refresher-color` 随品牌、触控瞬时反馈与 `logcat` 零异常 |
| **iOS 26.5 蒸汽模拟器** | 液态玻璃/系统毛玻璃材质与降级、灵动岛/Home Indicator 安全区、弹簧动效与等宽数字、密码框/Canvas/SVG/渐变无原生渲染残缺、暗黑分层清晰 |
| **HarmonyOS 6.0+ 模拟器** | ArkUI 渲染与 `backdrop-filter` 保真、文字尾部省略方向正确、坏图回退文字稳定、侧滑返回关弹层、`compatibleSdkVersion >= 20` 与 `hilog` 零异常 |
| **微信小程序** | 右上角胶囊精准避让、原生 `open-type` 闭环、`<= 7` 字 Toast 降级保护、Canvas 2D 真导出、单层干净边框、`externalClasses`、分包 0 漏登记、主包 `< 1850 KB` |

### 3. 严禁空口涨分（No Free Score Inflation）
- 凡 V10 基线分数 `< 98` 的评分格升级至 `>= 98`，必须在 `SCORECARD.json` 中同时提供：
  1. 完整五维 `breakdown` 且加总严格等于 `rawScore`；
  2. 真实 `improvements` 改造列表与有效本地 git `fixCommit` SHA；
  3. `beforeShots`（改进前旧图）与新鲜生成的 `evidenceShots`（不同于旧图且磁盘真实存在）。
- `node scripts/build-scorecard.mjs --strict-98` 将在机器层强硬拦截任何 `null` 格、`< 98` 格、硬封顶格、缺分项格或无代码/无新图的空口涨分。
