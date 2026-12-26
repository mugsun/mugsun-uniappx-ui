---
name: uniappx-vapor-migration
description: 把 uni-app x 代码迁移到蒸汽模式加标准 ts（HBuilderX 5.33+）的完整流程：体检清单、manifest 配置与编译实证、逐文件 uts 转 ts（先预览再落盘）、分批提交、多端验证。仓库里出现 lang="uts"、.uts 文件或 UTSJSONObject（新贡献的组件、从旧分支合入的改动），宿主工程要把自己的页面改成 ts，或升级 HBuilderX 后要复核迁移状态时调用。不要用全局搜索替换代替本流程。
project: uniappx
---

# uni-app x 蒸汽模式 + 标准 ts 迁移

脚本在本技能的 `scripts/` 下，下文用 `$M` 表示 `.hbuilderx/uni-agent/skills/uniappx-vapor-migration/scripts`。命令都在仓库根目录执行。

判断标准只有一条：**配置改对不算迁移成功，组件在蒸汽模式下真实运行并通过改动前后对比才算。**

## 事实依据（动手前按当前 HBuilderX 版本核对一遍）

出处都在 HBuilderX 安装目录里：发布说明 `ReleaseNote_zh_CN.md`，官方文档快照 `plugins/hbuilderx-ai-chat/uni-agent/knowledges/uni-app-x/docs/`。

| 事实 | 出处 |
| --- | --- |
| uvue 的 script 支持 `lang="ts"` / `lang="js"` 并默认为 ts，独立文件也分开处理：正式版 5.33 起（alpha 为 5.31）。适用 Web、App 蒸汽模式、小程序 | ReleaseNote 5.33 |
| 5.34 修复了 5.33 「部分场景找不到 TypeScript 编译插件导致编译失败」 | ReleaseNote 5.34 |
| `manifest.json` → `uni-app-x`：`vapor`（是否启用蒸汽）、`vapor-default-script-lang`（`ts`/`js`/`uts`，默认 `ts`）、`vapor-render-target`、`styleIsolationVersion` | `collocation/manifest.md` |
| ts 下没有 `UTSJSONObject` 等 uts 专用对象；`type` 只是类型，不再编译成 class；`JSON.parseObject` / `JSON.parseArray` 只在 uts 下可用 | 官方 vue 文档 `#lang` 一节 |
| `Array` 的 `pop/shift/find/findLast/at`、`Map.get`、`WeakMap.get`、`String` 的 `at/codePointAt`：取不到时 uts 返回 `null`，ts 返回 `undefined` | 同上 |
| 蒸汽模式只支持组合式、不支持 mixin；只支持 class 选择器和分组选择器；只支持样式隔离 2.0 | `app-vapor.md`「开发注意」 |
| 蒸汽模式编译到 Web 和小程序时以 VDOM 方式运行 | `app-vapor.md` |

低于 5.33 的 HBuilderX 不要走本流程。

## 守则

- 独立分支，开始前 `git status` 必须干净；有别人没提交的改动先问清楚。
- 不做全局搜索替换。每个文件先预览、再落盘、再核对。
- 一次提交只做一类事：迁移不夹带功能改动、重命名、格式化。属性、事件、插槽的名字和默认值不动。
- 第三方插件（`uni_modules/uni-*`、`uts-*`）不改。它们自带 `lang="uts"`，可以和 ts 文件在同一个工程里一起编译。
- 不许用删用例、加 `// @ts-ignore`、改成 `any`、跳过编译来消除报错。

## 1. 体检（不改代码）

```bash
node $M/audit.mjs . ../.verify/audit-before
```

输出 `summary.txt`（终端也会打印）和 `inventory.json`。重点看：

- `script langs`：`uvue:uts`、`uts:uts` 的数量就是待迁移的文件数（记得扣掉第三方插件）。
- `uts-sensitive constructs`：`UTSJSONObject`、`utsJsonGetters`（`getString` 等）、`jsonParseTyped`、`strictNull`（`=== null`）、`nullableBuiltins`（`pop/shift/find/at`）、`mapGet`、`instanceofUse`。这些是行为会变的地方，数量决定了人工工作量。
- `inventory.json` 里每个组件的 `props`、`emits`、`slots`、`expose`、`deps`：这是迁移前的接口清单，迁移后要逐项相同（见 `ui-component-review`）。

## 2. 基线

按 `cross-platform-testing` 把**改动前**的三端编译、Chrome 巡检与交互、iOS 巡检跑一遍存好。没有基线，后面就分不清哪些是历史问题、哪些是迁移引入的。

## 3. 配置与编译实证

`manifest.json` 的 `uni-app-x` 节点：

```json
"uni-app-x": {
  "styleIsolationVersion": "2",
  "vapor": true,
  "vapor-render-target": "bytecode",
  "vapor-default-script-lang": "ts"
}
```

入口用 `git mv main.uts main.ts`。然后编译 App 端并看日志：

```bash
bash .hbuilderx/uni-agent/skills/cross-platform-testing/scripts/compile.sh "$PWD" ../.verify/step3 app-ios
```

日志开头必须有这三行，缺一行都不算配置生效：

```text
编译器版本：5.34（uni-app x）蒸汽模式
当前视图层编译目标：字节码
当前 uvue/vue 文件默认 script lang：ts
```

Web 和小程序的日志第一行是「VDOM模式」，这是正常的。

## 4. 分批迁移

按模块分批，每批一个提交。顺序：工具文件 → 基础组件 → 导航与反馈 → 表单与展示 → 高级组件和独立插件 → 页面。组件和它的演示页放在同一批，这样每批都能立刻验证。

每批做五步：

```bash
# ① 预览，不写文件
node $M/migrate-uts-to-ts.mjs <这一批的文件...>
# ② 逐条处理 FLAG（见下表），然后落盘
node $M/migrate-uts-to-ts.mjs --apply <这一批的文件...>
# ③ 工具文件改后缀
git mv path/to/x.uts path/to/x.ts
# ④ 核对：除了 lang 和类型替换，还改了什么
node $M/diff-structural.mjs -- <这一批的目录>
# ⑤ 三端编译 + 受影响页面的前后对比（cross-platform-testing），通过后提交
```

预览输出每个文件一行 `PLAN <文件> lang= import= renameRef= newObj= set= keys= type= flags=`，后面跟着 `FLAG L行号: 说明`。自动规则只作用于 `<script>` 里的代码，字符串和注释不动：

| 规则 | 改法 |
| --- | --- |
| `lang` | `<script … lang="uts">` → `lang="ts"` |
| `import` | `from './x.uts'` → `from './x'` |
| `type` | 类型位置的 `UTSJSONObject` → `Record<string, any>` |
| `newObj` | `new UTSJSONObject()` → `{}`，声明处补 `Record<string, any>` |
| `set` | `obj.set(k, v)` → `obj[k] = v`。只在本文件内能确认 `obj` 是 `UTSJSONObject` 时才改，`Map` 不动 |
| `keys` | `UTSJSONObject.keys(x)` → `Object.keys(x)` |
| `renameRef` | 注释里提到的已改名工具文件，需要用 `--renamed=icons,tree-util` 列明 |

`diff-structural` 会把上面这些已知类别计数（`kinds {...}`），其余的列在 `unclassified` 下面。**`unclassified` 的每一条都要人工读一遍并能说出为什么这样改。**

## FLAG 怎么处理（人工判断）

| FLAG 或现象 | 改法 | 要点 |
| --- | --- | --- |
| `data.getString('src')`、`item.getNumber('id')` 等 | `data['src'] as string \| null`、`item['id'] as number \| null` | 后面的空值判断必须是 `== null`，因为实际拿到的是 `undefined` |
| `.set(` 接收者类型未能确认 | 先看声明：是 `Map` 就不动；是对象就改成 `obj[k] = v` | 跨多行的 `.set(` 调用脚本不改，要手工改 |
| `new UTSJSONObject(带参数)` | 直接用对象字面量，标注 `Record<string, any>` | |
| `=== null` / `!== null` | 改成 `== null` / `!= null` | 本仓本来就规定用 `==`，这条规定在 ts 下是必需的 |
| `pop/shift/find/at`、`Map.get` 的返回值 | 确认后面用的是 `== null`，或者键必定存在 | 用 `=== null` 判断会漏掉 `undefined` |
| `JSON.parseObject` / `JSON.parseArray` / `JSON.parse<T>` | `JSON.parse(text) as T`，并检查结果 | ts 下没有运行时类型转换 |
| `instanceof` 用在 `type` 声明的类型上 | 改成判断字段 | ts 下 `type` 不是 class |
| 注释或模板里提到 `UTSJSONObject` | 改写成不依赖该词的说法 | 不影响编译，但会误导后来的人 |

拿不准的地方去查官方文档快照（`uts/uts_diff_ts.md`、`app-vapor.md`），不要凭记忆写。

## 5. 完成判定（全部满足才算完）

1. `node $M/audit.mjs . <目录>`：自有代码里 `uvue:uts`、`uts:uts`、`UTSJSONObject`、`importUtsExt` 都是 0（剩下的只能在第三方插件里）。
2. 接口清单前后一致：`ui-component-review` 的 `api-diff.mjs` 输出 0 处差异。
3. 三端编译 0 错误，告警不比基线多。
4. iOS 模拟器（蒸汽）逐页对比没有未解释的差异。
5. Chrome 逐页巡检和真实点按输入对比没有未解释的差异。
6. 微信小程序在开发者工具里实际运行过。做不到的平台写「未验证」和原因。
7. 文档同步：README、各插件 `readme.md`、组件 `LLM.md`、`AGENTS.md`、`.cursor/rules/ms-uvue.mdc` 里的示例和版本要求；`CHANGELOG.md` 写明破坏性变更；各插件 `package.json` 的 `engines`。

## 宿主工程要注意的变化（写进迁移说明）

- HBuilderX 最低版本变为 5.33。
- 传给组件的数据项和组件抛出的事件参数是普通对象：类型写 `Record<string, any>`，用 `e['direction']` 读，不能再调 `e.getString('direction')`。
- 取不到的键是 `undefined`，空值判断写 `== null`。
