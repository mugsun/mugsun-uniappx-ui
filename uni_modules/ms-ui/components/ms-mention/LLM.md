# ms-mention

输入触发符（默认 `@`）弹候选面板，选中插入 `@名字 `；退格一次整词删掉一个提及。

## props

| 名 | 类型 | 默认 |
| --- | --- | --- |
| modelValue | `string` | `''` |
| options | `string[]` | `[]`（为空则只抛 `mention`，宿主自绘面板） |
| trigger | `string` | `'@'`（取首字符） |
| filterable | `boolean` | `true` |
| placeholder | `string` | `'输入 @ 提及成员'` |
| emptyText | `string` | `'无匹配成员'` |
| disabled | `boolean` | `false` |
| clearable | `boolean` | `false`（有内容时显示右侧清空按钮） |
| autoFocus | `boolean` | `false`（挂载时自动聚焦） |
| beforeRemove | `((name: string) => boolean) \| null` | `null`（整词回删前拦截，返回 `false` 阻止删除） |
| confirmType | `string` | `'send'` |
| adjustPosition | `boolean` | `true`（键盘弹起时是否自动上推页面；Web 端无效） |
| cursorSpacing | `number` | `0`（光标与键盘间距 px，负数钳位至 `0`） |
| holdKeyboard | `boolean` | `false`（聚焦时点击页面/滚动不收起键盘） |
| haptic | `boolean` | `true`（选中/清空/整词回删轻触觉反馈） |

无颜色/字号/宽高/圆角 props。

## emits

- `update:modelValue(string)` / `change(string)` / `input(string)` / `confirm(string)`
- `focus(event)` / `blur(event)` / `keyboardheightchange(event)`
- `mention(keyword)`：触发符输入后及后续过滤词变化
- `select(name)` / `removemention(name)` / `clear()`

## slots

- `#option="{ item, index, keyword }"`：自定义候选行内容；未传时展示默认 `trigger + item` 文本行

## expose

- `getMentions(): string[]`：当前文本里仍存在的提及名
- `closePanel()`：关闭候选面板
- `focus()`：命令聚焦（禁用态静默拒绝）
- `blur()`：命令收焦并关闭候选面板
- `clear()`：清空文本与候选面板

## 用法

```vue
<ms-mention v-model="text" :options="members" @select="onSelect" />
<ms-mention v-model="topic" trigger="#" :options="topics" />
```

## 行为

- 面板为输入框下方的内联定高块（每行 40px，上限 4 行 = 160px，超 4 行展示滚动条，规避 Android 蒸汽坍塌与半行裁切）；外部变更 `modelValue` 时自动收起面板
- 触发符后输入空格即关闭面板
- 整词删除优先匹配已选池与 `options` 池（按名称长度倒序，支持含空格名），未命中且面板未展开时自动走触发符正则兜底，可整词删除外部回填的 `@词`
- 放在 `ms-form-item` 里（标签在左右两侧，或者表单项在 `ms-cell-group` 里）时输入框自动去掉外框和底色；带框模式自动响应 `msFormItemStatus` 红框提示；要留着外框在 `ms-form` 或 `ms-form-item` 上写 `field-box="show"`
- 输入文字和占位文字都是 16px，和 `ms-input` 一样
