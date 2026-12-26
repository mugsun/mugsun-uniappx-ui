---
name: ui-component-review
description: 审查 ms-* 组件的改动并给出可执行的结论：接口兼容性（属性、事件、插槽、对外方法与改动前逐项对比）、标准 ts 与蒸汽模式下的行为风险、条件编译、文档与演示页同步。组件代码改完准备提交前、评审别人的组件改动、合入外部贡献时调用。输出必须是「问题、证据位置、严重程度、改法」，不要泛泛的建议。
project: uniappx
---

# ms-* 组件改动审查

下文 `$M` = `.hbuilderx/uni-agent/skills/uniappx-vapor-migration/scripts`，`$R` = `.hbuilderx/uni-agent/skills/ui-component-review/scripts`，`$P` = `.hbuilderx/uni-agent/skills/peer-reference/scripts`。命令在仓库根目录执行。

审查对象是一段改动：`git diff <基线>...HEAD -- <路径>`。先跑机器能查的，再读代码。

## 第一步：接口对比（机器）

```bash
git worktree add ../ms-ui-base <基线提交>              # 已有基线工作区就复用
node $M/audit.mjs ../ms-ui-base ../.verify/api-before
node $M/audit.mjs . ../.verify/api-after
node $R/api-diff.mjs ../.verify/api-before/inventory.json ../.verify/api-after/inventory.json
```

`api-diff` 逐组件列出 `删除` / `新增` / `改动` 的属性、事件、插槽、对外方法，最后一行是总数。默认把 `UTSJSONObject` 和 `Record<string, any>` 当作同一类型，加 `--strict-types` 按字面比较。

判定：

- **删除或改动**是破坏性变更。没有充分理由就退回；有理由的，`CHANGELOG.md` 必须有以「破坏性：」开头的条目和迁移写法。
- **新增**要有对应的演示和 `LLM.md` 说明，并且和架构类改动（迁移、重构）分开提交。
- 清单脚本不记录默认值和事件参数的形状，这两项在第二步人工查。

## 第二步：读改动，逐项核对

| 查什么 | 怎么查 | 不合格的样子 |
| --- | --- | --- |
| 默认值 | `git diff <基线>...HEAD -- <文件>` 里 `withDefaults(` 那一段 | 属性名没变但默认值变了，没有写进更新日志 |
| 事件参数 | 改动里所有 `emit(` 行，前后对照参数个数、类型、对象里的键 | 事件名没变但参数从字符串变成了对象，或者少了键 |
| uts 残留 | `vapor-component-development` 的自检命令 | 出现 `UTSJSONObject`、`getString(`、`lang="uts"` |
| 空值安全 | 改动里每个 `obj['k'] as T`、`pop()`、`shift()`、`find(`、`at(`、`.get(` | 取值后没判空就用；用 `=== null` 判空（ts 下拿到的是 `undefined`） |
| 类型断言 | 改动里的 `as any`、`as number` 等 | 用断言盖住类型错误；对可能不存在的值直接断言成非空 |
| 条件编译 | 改动里新增的 `#ifdef` / `#ifndef` | 新增了某平台分支但没在该平台跑过 |
| 资源清理 | 新增的 `setTimeout` / `setInterval` / 监听器 | 组件卸载时没有清理 |
| 循环里的模板引用 | `node $R/ref-in-for.mjs`（首行给出总数，有没按数组处理的就退出码 1） | `v-for` 里的 `ref` 被当成单个元素直接调方法。它拿到的是数组，运行时报 `is not a function`（`ms-sidebar` 的选中条动画出过这个问题，Chrome 点按巡检里报了 10 条 `el.animate is not a function`） |
| 嵌套 text | `node $R/nested-text-scan.mjs <组件目录>`（首行给出总数，有会增删的、或者文字和类名都是动态的嵌套子节点就退出码 1） | `<text>` 里的 `<text>` 建好以后还在原地增删、改动。App 蒸汽模式下 iOS 移除子节点后整段文字消失、再变一次崩溃，Android 文字和类名一起变时留旧字（`ms-markdown` 改之前就是这样）。唯一允许命中的是 `ms-markdown`：它按内容换 key 整块重建。规则见 `vapor-component-development` 的「模板与样式规则」 |
| 依赖 | `inventory.json` 里该组件的 `deps`、`imports` 前后对比 | 为小功能引入新的组件依赖或第三方代码 |
| 默认外观 | 演示页里不传属性的那一行的截图；用到它的页面有没有为它写补丁（`component-first` 的 `page-patch-scan.mjs`） | 好看的样子要额外传属性才有；演示页、场景页为它包一层、补样式、手写占位文字。按 `component-first` 回组件里改，页面里的补丁删掉 |
| 样式 | 转交 `ui-style-review` | — |
| 来源 | `node $P/peer-copy-check.mjs . --changed <基线>`（见 `peer-reference`） | 有未豁免的命中：和对标库有连续雷同的代码行，或者改了名字但结构一样。它的写法可以借，但要改写成本库自己的（命名、拆分、逻辑都换），原样搬、只换名字的要重写；对标材料和它的名字不进库。退出码 2 是没检查成，结论里写「照抄检查未做」 |
| 对标 | 新组件、重写、修疑难问题的改动，问作者要对照笔记（`../.verify/peer-notes/`） | 没看过对标库就动手（笔记是事后补的要注明）；借了它的写法却说不出比它好在哪里；属于「标准答案只有一种」却拿不出比对标库更好的实测数字；把对标库的做法当成依据而没有核对官方文档 |

每发现一处，记下文件和行号。没有行号的问题不算问题。

## 第三步：文档和演示

```bash
node $R/doc-coverage.mjs ../.verify/api-after/inventory.json . --only ms-<名>
```

列出该组件在 `LLM.md` 里没有提到的属性和事件。现状是很多 `LLM.md` 只写了摘要（全库 1227 项里有 482 项没提到），所以审查时的要求是：**这次新增或修改的属性和事件必须出现在 `LLM.md` 里**，类型和默认值与代码一致。历史遗漏可以顺手补，但单独提交。

演示页：每个新增的属性和事件在 `pages/demo/<分类>/<名>.uvue` 里至少有一个用例；需要点按才能触发的，给目标元素加 `id="probe-…"`，并在探针里用 `get*` 方法暴露结果状态。

## 第四步：运行验证

按 `cross-platform-testing`，用 `--only <组件名>` 对受影响的演示页做改动前后对比（Chrome 巡检与点按、iOS 模拟器）。被其它组件依赖的基础组件（`inventory.json` 里反查 `deps`）要把依赖它的组件的演示页一起跑。

## 输出格式

```text
[阻塞] uni_modules/ms-ui/components/ms-x/ms-x.uvue:120 — change 事件参数从 string 改成了对象，宿主代码会坏
        证据：git diff 第 120 行 emit('change', { value })，基线是 emit('change', value)
        改法：保持原参数，新信息另加事件；或写入 CHANGELOG 的破坏性条目
[应改] …
[可选] …
接口对比：破坏性差异 N，新增 N
照抄检查：未豁免命中 N / 未做（原因）
运行验证：做了哪些平台、结果、证据路径；没做的写「未验证」
结论：可以合入 / 修改后再审
```

严重程度只有三档：**阻塞**（会改坏现有用法、会报错、违反红线）、**应改**（有风险或与约定不一致）、**可选**（可读性）。不确定的地方写成问题去问，不要猜。
