# ms-more

内容超过收起高度时自动折叠，点击操作条展开/收起；内容未超高时原样显示，不出现展开按钮和遮罩。

## props

| 名 | 类型 | 默认 |
| --- | --- | --- |
| opened | `boolean` | `false`（支持非受控与 `v-model:opened`） |
| collapsedSize | `'sm' \| 'md' \| 'lg'` | `'md'`（48 / 72 / 120px） |
| collapsedHeight | `number` | `0`（`>0` 时以自定义 px 覆盖 `collapsedSize`） |
| expandText | `string` | `'展开更多'` |
| collapseText | `string` | `'收起'` |
| disabled | `boolean` | `false` |
| showAction | `boolean` | `true` |
| showIcon | `boolean` | `true` |

## emits / slots / expose

- emits：`update:opened(boolean)` · `change(boolean)` · `click(boolean)`（切换前）
- slots：默认插槽与 `#action` 均透传 `{ opened: boolean }`
- expose：`refresh()`（重新测量） · `toggle()`（程序化切换展开态）

- 收起态用 `max-height` 限高，不写死固定高度，短内容不留空白
- App / Web 用 `UniResizeObserver` 监听内容高度变化；小程序用 `createIntersectionObserver` 配合尺子与末尾标记检测是否超高
- 收起遮罩用三层纯色半透明阶梯羽化（无 `linear-gradient`、`pointer-events: none`，亮/暗双主题自动随 `--ms-color-bg` 过渡）
