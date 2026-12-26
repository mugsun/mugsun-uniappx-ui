# ms-input-tag

标签输入：回车或按钮添加，点标签上的关闭图标删除。

## props

| 名 | 类型 | 默认 |
| --- | --- | --- |
| modelValue | `string[]` | `[]` |
| placeholder | `string` | `'输入后回车添加'` |
| position | `string` | `'outside'`（`inside` 标签与输入同框） |
| showButton | `boolean` | `true`（`inside` 时忽略） |
| buttonText | `string` | `'添加'` |
| maxCount | `number` | `-1`（不限） |
| maxLength | `number` | `-1`（单个标签最大字符数，不限） |
| allowDuplicate | `boolean` | `false`（是否允许重复标签） |
| showCount | `boolean` | `false`（设置 `maxCount > 0` 时显示 `N/max` 计数） |
| disabled | `boolean` | `false` |
| confirmType | `string` | `'done'` |
| adjustPosition | `boolean` | `true`（键盘弹起时是否自动上推页面；Web 端无效） |
| cursorSpacing | `number` | `0`（光标与键盘间距 px，负数钳位至 `0`） |
| separators | `string[]` | `[]`（自动分隔符列表，如 `[',', '，']`，支持混合多分隔符拆分） |
| haptic | `boolean` | `true`（新增/删除/清空 `light`，超限/重复 `medium`） |

无颜色/字号/宽高/圆角 props，样式全走 token。

## emits

- `update:modelValue(string[])` / `change(string[])`
- `add(tag)` / `remove(tag, index)` / `duplicate(tag)` / `focus(event)` / `blur(event)`
- `exceed(max)`：触达 `maxCount` 被拒（组件不弹 toast，由宿主决定提示）
- `keyboardheightchange(event)`：原生键盘高度变化事件全量转发

## expose

- `focus()` / `blur()` / `clear()` / `add(tag)`

## slots

- `#tag="{ tags, remove, disabled }"`：自定义已选标签列表渲染；`tags` 为只读副本数组，`remove(index)` 复用内部守卫删除逻辑；未传时使用内置标签芯片列表

## 用法

```vue
<ms-input-tag v-model="tags" :max-count="5" @exceed="onExceed" />
<ms-input-tag v-model="tags" position="inside" />
```

## 行为

- 空串与重复标签直接丢弃（重复时也清空输入框）
- `outside` 新标签插到最前，`inside` 追加到末尾
- `inside` 开 `confirm-hold`，连续输入不收键盘
- v-model 用 `join` 比较后再同步，避免回环
- 标签关闭：`hover-start-time=0`；icon `pressable=false`
- `blur()` 在非 Web 端同步调用 `uni.hideKeyboard()`；动态切为 `disabled` 自动收焦；超限时分隔符拆分保留被拒文本不丢失
- 放在 `ms-form-item` 里（标签在左右两侧，或者表单项在 `ms-cell-group` 里）时输入框自动去掉外框和底色；带框模式自动响应 `msFormItemStatus` 红框提示；要留着外框在 `ms-form` 或 `ms-form-item` 上写 `field-box="show"`
- 输入文字和占位文字都是 16px，和 `ms-input` 一样
