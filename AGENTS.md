# mugsun-uniappx-ui

uni-app x **蒸汽模式** UI（`ms-`）。标准 TS（`<script setup lang="ts">`）+ 样式隔离 2.0。

## 入口与分层

| 路径 | 作用 |
| --- | --- |
| `uni_modules/ms-*` + `pages/` | 组件库源码、演示页与生产场景页 |
| `scripts/verify-all.mjs` | 一键全量机器门禁（`npm run verify`：AST 48 项 + 负样本自测 + 主题/截断/生命周期/演示/照抄/录屏门禁） |
| `DESIGN-BLUEPRINTS.md` | 8 大视觉参照蓝图、5 大嵌套组合铁律、6 态×5 境矩阵与五端 0~100 评分标准 |
| `.agents/skills/` | `MS-PRIORITY.md`（本仓红线优先）、`ms-verification-before-completion`、`ms-ledger-driven-qa`、`ms-systematic-debugging` |
| `.hbuilderx/uni-agent/skills/` | 项目技能与检查脚本：`vapor-component-development` · `ui-component-review` · `ui-style-review` · `cross-platform-testing` · `performance-optimization` · `peer-reference` · `component-first` · `demo-quality` |
| `.cursor/rules/` | 常驻精简规则入口（`ms-redline` / `ms-uvue` / `ms-component-start` / `ms-peer-gate` / `ms-design-review` / `ms-visual-gate`） |

## 核心工作流

1. **改组件前先对标（`peer-reference`）**：先查官方文档与对标实现；思路可借但必须按本库架构重写，提交前必过 `peer-copy-check`（0 命中、零外部库字样），并实测证明体验或性能不劣于对标。
2. **组件优先（`component-first`）**：页面发现难看或难用，优先改组件默认值/默认外观/属性并删掉页面补丁；组件开箱即好看，不靠额外传参补救。
3. **视觉与多端台账验收**：脚本仅作防退化护栏，不替代真机/模拟器实操与肉眼审图。多端实测用 `node scripts/qa-ledger.mjs` 按 `pages.json` 动态建台账并经 `verify-four-platform-video-qa.mjs` 封口；无本轮新鲜证据严禁宣称通过。

## 事实基线（改前核对官方文档，勿凭记忆）

| 项 | 值 | 出处 |
| --- | --- | --- |
| 版本地板 | **HBuilderX ≥ 5.38**（推荐 **≥ 5.39**） | 支持标准 TS、`caret-color`、`picker-view` `indicator-class`、`android-refresher-color`、Web `@scrollend`、`externalClasses`、iOS 26 `<glass-effect-view>` |
| 脚本语言 | **标准 TS**：`vapor-default-script-lang: "ts"`；`<script setup lang="ts">` + `.ts`；禁 `UTSJSONObject` 等 uts 专用对象 | `doc.dcloud.net.cn/uni-app-x/vue/#lang` |
| 蒸汽最低系统 | Android 6.0（5.23+）· **iOS 15.0**（5.14+）· 鸿蒙 6.0（5.03+） | `docs/app-vapor.md` |
| 支持与实测平台 | **五端全覆盖**：`web` · `mp-weixin` · `app-android` · `app-ios` · `app-harmony`（未实测端须如实标注「未验证」） | 五端编译 + 实机/模拟器验收 |
| 主题与 CSS 变量 | 组件纯消费 `var(--ms-*, #{$ms-*})`（禁止变量引变量），宿主在 `page{}` / `.ms-theme-dark` 切换；页面用 `msThemeClass()` + `syncMsNavBar()`，组件不引入 `theme.ts` | `function.md#customvar` |

## 硬红线（机器门禁 + 人工红线）

- **机器自动拦截（改完必跑 `npm run verify`）**：AST 48 项（`===`/`!==`、大写 `@keyframes`、未隔离 `break-word`、动态 `flatten`、关系选择器、未定义 SCSS/类名/模板绑定、隐私懒读、监听/定时器泄漏、MP 触摸守卫/`globalThis`/`nextTick`/`usingComponents`、静态降级层叠顺序、布局重排过渡等）+ 负样本自测 + `theme-check` + `truncate-check` + `lifecycle-audit --strict` + `demo-audit` + `peer-copy-check` + `check-changelog`。
- **非机器语义红线**：
  - 否定 API/CSS 结论前须交叉查阅官方文档与 CHANGELOG；
  - 文字不脱离 `<text>`；禁 Options API 与样式透传 props；prop 阶梯遵守 `size=xs|sm|md|lg|xl`、`direction=horizontal|vertical`；
  - `@media` **仅允许** `prefers-color-scheme`（HX≥5.26）；`createCanvasContextAsync` 严禁在 `onMounted`/`onReady` 前调用；`animation-timing-function` 禁 `step-end`/`steps()`；禁组件 `props` 与引入子组件同名；
  - 微信小程序生产构建传 `--appid`（禁改 `manifest.json`），主包严格 `< 1850 KB`；
  - 严禁改写已推送历史或修改全局 git config（本地提交一律使用 `git -c user.name=mugsun -c user.email=bydongxin@gmail.com`）。

## 推 main 前防误推

- 核对**完整 40 位 SHA** 已审过且 `gh run list --commit <完整SHA>` 全绿；
- 推送一律写全 refspec：`git push origin <sha>:refs/heads/<分支>`，不用裸 `git push`；
- 未审提交不放在跟踪 `origin/main` 的分支上；改动 `.github/` 须安全官签字。
