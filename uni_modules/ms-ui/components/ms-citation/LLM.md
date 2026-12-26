# ms-citation

AI 来源引用角标与底部溯源弹层：展示引用汇总胶囊与数字序号角标，点击打开底部来源列表并支持一键复制链接。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `sources` | `CitationSource[]` | 示例 2 篇 | 来源列表（含 `title`、`domain`、`url`、`snippet`） |
| `title` | `string` | `''` | 自定义汇总文案（默认「已引用 N 篇来源」） |
| `sheetTitle` | `string` | `'引用来源'` | 底部弹层标题 |
| `haptic` | `boolean` | `true` | 轻触觉反馈 |

## Events

- `open(index: number)` / `close()` / `select(source: CitationSource, index: number)`

## Expose

- `open(index: number)` / `close()`
