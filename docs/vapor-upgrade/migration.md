# 迁移方案与架构对比

本文记录这次升级改了什么、依据是什么、按什么顺序改。升级前的状态和问题见 [baseline.md](baseline.md)，验证结果见该文件第 3 节（基线运行结果）与第 5 节（迁移有没有引入新问题）。

## 1. 升级的实际内容

升级前工程已经开启蒸汽模式，脚本用的是 UTS。这次改的是脚本语言：由「蒸汽模式 + UTS」改为「蒸汽模式 + 标准 TypeScript」，并在此基础上修掉升级前就存在的问题。

组件的名字、目录、属性、事件、插槽、对外方法都没有改名，也没有删除。

## 2. 官方依据

文档快照在 HBuilderX 安装目录 `plugins/hbuilderx-ai-chat/uni-agent/knowledges/uni-app-x/docs/`，核对时用的是 HBuilderX 5.34.2026102909。

| 结论 | 出处 |
| --- | --- |
| 蒸汽模式去掉了虚拟 DOM，App 端另有一套基于原生渲染管线的渲染引擎 | `app-vapor.md` 开头 |
| 蒸汽模式只在 App 端生效；编译到 Web 和小程序时以 VDOM 方式运行 | 同上 |
| 最低系统：Android 6.0、iOS 15、鸿蒙 6.0 | `app-vapor.md`「运行注意」 |
| 只支持组合式写法，不支持选项式和 mixin | `app-vapor.md`「开发注意」 |
| 运行时只支持简单的 class 选择器和分组选择器；样式隔离只支持 2.0，组件默认不受外部同名 class 影响 | 同上，`css/common/selector.md`、`css/common/style-isolation.md` |
| `scroll-view`、`swiper` 等组件的布尔属性默认值由 true 改为 false | `app-vapor.md`「组件」 |
| 视图层编译目标有机器码和字节码两种，正常情况用字节码 | `app-vapor.md`「视图层编译目标」 |
| `manifest.json` 的 `uni-app-x.vapor-default-script-lang` 决定 `script` 的默认语言，可选 `ts` / `js` / `uts`，默认 `ts` | `collocation/manifest.md` |
| HBuilderX 5.33 起，Web、App 蒸汽模式、小程序的 `script` 支持 `lang="ts"` 和 `lang="js"` 并默认为 ts；ts / js 下不再支持 UTS 专用对象 | HBuilderX 自带 `ReleaseNote_zh_CN.md` 的 5.33.2026102401 一节 |
| 5.34 修复了 5.33 在部分场景下找不到 TypeScript 编译插件、导致编译失败的问题 | 同上，5.34.2026102909 一节 |

由此定下两条：

- 最低 HBuilderX 版本为 5.33，建议 5.34 以上。
- 「蒸汽模式是否正常」只能在 App 端证明。浏览器和小程序里跑通，证明的是同一份源码在 VDOM 方式下正常。

## 3. 配置改动与编译实证

`manifest.json` 只改了一处：在 `uni-app-x` 下显式写明 `"vapor-default-script-lang": "ts"`。原有的 `"vapor-render-target": "bytecode"` 不变。

每一批改动之后都用 HBuilderX 命令行实际编译三端，以编译日志为准：

| 平台 | 编译日志里的模式 | 结果 |
| --- | --- | --- |
| App（iOS） | 蒸汽模式、字节码、script lang：ts | 编译成功，0 个错误 |
| 微信小程序 | VDOM 模式、script lang：ts | 编译成功，0 个错误 |
| Web | VDOM 模式、script lang：ts | 编译成功，0 个错误 |

日志里的「script lang：ts」是工程的默认语言，文件自己声明 `lang="uts"` 时仍按 UTS 编译。所以还要看源码本身，见下一节的盘点。

## 4. 升级前后的架构对比

数字来自迁移技能的盘点脚本 `audit.mjs`，分别对升级前（`main`，`99db49b`）和升级分支执行。

| 项目 | 升级前 | 升级后 |
| --- | --- | --- |
| 运行模式 | 蒸汽模式，字节码 | 不变 |
| 默认脚本语言 | 没有写明 | `manifest.json` 写明 `ts` |
| 自有 `.uvue` 文件的脚本 | `lang="uts"` 241 个 | `lang="ts"` 241 个 |
| 自有的独立逻辑文件 | `.uts` 10 个（含入口 `main.uts`） | `.ts` 11 个（改名 10 个，签名板新拆出 1 个） |
| 数据对象的类型 | `UTSJSONObject`，1232 处、187 个文件 | `Record<string, any>`；自有代码里 0 处 `UTSJSONObject` |
| 读写数据对象 | `obj.set(k, v)`、`obj.getString(k)` 等 UTS 方法 | `obj[k] = v`、`obj[k]` |
| 导入逻辑文件 | `from './x.uts'` | `from './x'` |
| 插件声明的最低 HBuilderX | 5.23 | 5.33 |
| 组件数、属性、事件、插槽 | 119 个组件，属性 892、事件 340、插槽 88 | 相同 |
| 主题 | CSS 变量 + 令牌回退值，宿主切换 | 方案不变，修了变量缺失和写死颜色的地方 |
| 仓库里的验证脚本 | CI 的格式与安全检查，1 个地址白名单测试；没有逐页运行验证 | 新增项目技能自带的脚本：三端编译汇总、Chrome 逐页巡检与点按、iOS 模拟器逐页巡检与真实点按、前后对比、接口对比 |

没有改的部分：`uni_modules` 里官方的 `uni-*` 插件（18 个 `.uvue`、3 个 `.uts`）和原生插件 `uts-openSchema`（5 个 `.uts`）。它们不是本库的代码，文件自己声明了 `lang="uts"`，编译器仍按 UTS 处理，三端编译通过。

## 5. 文件分类统计

动手前用迁移脚本的预览模式（不写文件）把所有自有文件过了一遍，按需要的改动分成三类。共 251 个文件：

| 分类 | 文件数 | 含义 |
| --- | --- | --- |
| A 保留 | 52 | 只改语言声明，代码不动 |
| B 适配 | 183 | `UTSJSONObject` 相关写法按规则改成普通对象，逻辑不变 |
| C 人工改写 | 7 | 用了 `getString` / `getNumber` 等 UTS 专有方法，或者写法超出规则能判断的范围，共 13 处，逐处人工处理 |
| 只改后缀 | 9 | 入口 `main.uts` 和 8 个工具文件，内容已经是合法的 TS，只由 `.uts` 改名为 `.ts` |

C 类的 7 个文件：

| 文件 | 需要人工判断的地方 |
| --- | --- |
| `pages/demo/form/sign-board.uvue` | `.getString(` 2 处 |
| `pages/demo/media/chat.uvue` | `.set(` 的接收者类型无法自动确认，2 处 |
| `pages/demo/media/drag.uvue` | `.getNumber(` 1 处 |
| `pages/demo/media/finger.uvue` | `.getString(` 3 处、`.getNumber(` 2 处 |
| `ms-camera.uvue` | `new UTSJSONObject()` 不在声明处，1 处 |
| `ms-action-sheet.uvue` | 注释里提到 `UTSJSONObject`，1 处 |
| `ms-drag-item.uvue` | `new UTSJSONObject()` 不在声明处，1 处 |

按组件展开的清单未另行成文，本节 C 类文件表即为需要人工处理的文件清单。

## 6. 迁移规则

没有做全局查找替换。迁移脚本 `migrate-uts-to-ts.mjs` 逐文件执行，只认下面 6 条规则，只作用于 `<script>` 里的代码，字符串、注释、模板、样式都不动：

| 规则 | 改法 | 改动处数 |
| --- | --- | --- |
| lang | `<script ... lang="uts">` 改为 `lang="ts"` | 241 |
| import | `from './x.uts'` 改为 `from './x'` | 10 |
| newObj | `new UTSJSONObject()` 改为 `{}`，声明处补 `Record<string, any>` 类型 | 142 |
| set | `obj.set(k, v)` 改为 `obj[k] = v`，仅当 `obj` 在本文件内能确认是 `UTSJSONObject`；`Map` 不动 | 267 |
| keys | `UTSJSONObject.keys(x)` 改为 `Object.keys(x)` | 2 |
| type | 其余类型位置的 `UTSJSONObject` 改为 `Record<string, any>` | 1087 |

判断不了的地方脚本不改，只报告，由人处理：`getString` 等 UTS 专有方法、接收者类型不明的 `.set(`、返回值可能由 `null` 变成 `undefined` 的内置接口、严格的 `null` / `undefined` 比较、`instanceof`、`JSON.parseObject` / `parseArray`。

## 7. 批次与提交

每一批的做法相同：预览改动 → 处理需要人工判断的地方 → 落盘 → 核对「除了语言声明和类型替换还改了什么」 → 三端编译 → 和基线逐页对比 → 单独提交。

| 提交 | 内容 |
| --- | --- |
| `7df2e7b` | 工程配置与入口：默认脚本语言写明为 ts，`main.uts` 改名 `main.ts`，`App.uvue` 改 `lang="ts"` |
| `856921d` | 组件工具文件由 `.uts` 改为 `.ts`（用 `git mv`，保留文件历史），引用它们的组件同步调整 |
| `497499a` | 基础组件与演示页 |
| `d3764a9` | 导航与反馈组件 |
| `3a99973` | 表单与展示组件 |
| `5930ad5` | 高级组件与独立插件（图表、关系图、编辑器、相机等） |
| `e38057d` | 首页与场景页 |
| `559452b` | 插件声明的最低 HBuilderX 版本提到 5.33 |
| `21da797` | 文档与编码规则按标准 TS 更新 |

架构迁移到 `21da797` 为止。之后的提交是问题修复、性能优化、项目技能和文档，每项单独提交，明细见 `CHANGELOG.md`。新增功能不和架构迁移混在同一个提交里。

## 8. 使用方需要知道的变化

组件的属性、事件、插槽、对外方法的名字和默认值没有变。接口前后对比的结果：119 个组件、892 个属性、340 个事件、88 个插槽、127 个对外方法，删除或改名 0 个；类型写法有变化的属性 40 个，都是 `UTSJSONObject[]` 改为 `Record<string, any>[]`。

需要留意三点，`README.md` 的「从 uts 版本升级」一节有同样的说明：

1. HBuilderX 最低版本从 5.23 提高到 5.33。
2. 传给组件的数据项和组件抛出的事件参数都是普通对象。原来写 `e.getString('x')` 的地方要改成 `e['x']`；原来就写 `e['x']` 的不受影响。
3. 取不到的键返回 `undefined`，不再是 `null`。判断空值写 `== null`，对两种情况都成立。
