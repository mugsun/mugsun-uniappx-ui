# ms-image-group

评论/详情图集网格：支持 1–4 列自适应比例网格、贴边零外边距对齐、可选内嵌/外置标签、超量折叠遮罩与一键大图预览。

## props

| 名 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| list | `Record<string, any>[]` | `[]` | 图集项，字段支持 `url` / `label?` / `temp?` |
| columns | `1 \| 2 \| 3 \| 4` | `3` | 列数；自动匹配对应比例高度且末行未满保持等宽 |
| mode | `string` | `'aspectFill'` | 图片裁剪模式 |
| radius | `'sm' \| 'md' \| 'lg'` | `'md'` | 宫格圆角档位 |
| labelMode | `'inset' \| 'outer'` | `'inset'` | 标签位置：图内底栏叠层或图外下方 |
| maxCount | `number` | `-1` | 最大展示数量，超出时在末格叠加 `+N` 遮罩；`-1` 为不限 |
| preview | `boolean` | `true` | 点击是否自动调用 `uni.previewImage` 预览全量图集（按原始下标映射防重复 URL 错位） |
| lazy | `boolean` | `false` | 是否开启图片懒加载 |
| showMenuByLongpress | `boolean` | `false` | 微信小程序长按识别菜单 |
| haptic | `boolean` | `true` | 点击图片触发轻触觉 |
| disabled | `boolean` | `false` | 是否禁用点击与预览 |

## emits

- `click({ index, item })`：点击某张图片时派发
- `error(index)`：某格图片加载失败时派发（同步切换为 `image-line` 图标兜底）

## slots

- 默认插槽：自定义超量 `+N` 遮罩内容

## 用法

```vue
<ms-image-group :list="list" :columns="3" @click="onTap" />
```

预览走 `uni.previewImage`，`current` 传索引以兼容 App；仅含 `temp` 路径时同样支持回退预览。
