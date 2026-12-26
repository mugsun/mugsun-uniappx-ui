# ms-text

语义化文本组件。统一字号阶梯、语义色、对齐、装饰线、关键词/正则高亮、多行省略与一键复制。

## props

| 名 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| text | `string` | `''` | 文本内容（传入时支持高亮与一键复制；留空走默认插槽） |
| variant | `'default' \| 'secondary' \| 'tertiary' \| 'primary' \| 'danger' \| 'success' \| 'warning'` | `'default'` | 语义色调 |
| size | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | 字号阶梯 |
| bold | `boolean` | `false` | 加粗 |
| align | `'left' \| 'center' \| 'right'` | `'left'` | 对齐方式 |
| decoration | `'none' \| 'underline' \| 'line-through'` | `'none'` | 下划线或删除线 |
| lines | `number` | `0` | 最大行数（`>0` 启用多行省略：App 走 `:max-lines`，Web/MP 走 `-webkit-line-clamp`） |
| selectable | `boolean` | `false` | 是否允许长按/拖选（同步绑微信 `user-select`） |
| highlight | `string[]` | `[]` | 字面关键词高亮数组（安全忽略大小写并保留原文大小写） |
| highlightReg | `string[]` | `[]` | 正则高亮数组（如手机号、邮箱、《协议》，带非法正则与零宽防护） |
| highlightTone | `'primary' \| 'danger' \| 'success' \| 'warning'` | `'primary'` | 高亮片段语义色 |
| copyable | `boolean` | `false` | 点击一键复制 `text` 内容 |
| copyTip | `string` | `'已复制'` | 复制成功提示文案（空串不弹） |
| call | `boolean` | `false` | 一键拨号（自动去空白；App/小程序调 `uni.makePhoneCall`，Web 走 `tel:`） |
| breakAll | `boolean` | `false` | 开启长英文/URL/哈希按字符断行（`word-break: break-all`） |
| haptic | `boolean` | `true` | 复制、高亮片段点击与拨号时触发轻触觉反馈 |

## emits

`click()` · `highlight-click({ text, index })` · `copy(text)` · `call(phone)`
