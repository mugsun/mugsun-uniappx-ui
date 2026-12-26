# ms-watermark

纯视图防泄密文字水印，支持局部包裹与全页悬浮覆盖、双行防泄密文案、三档密度与砖墙错位排布，零原生插件依赖。

## props

| 名 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| content | `string` | `'Mugsun'` | 主水印文案 |
| subContent | `string` | `''` | 可选副行文案（如工号、时间戳、环境标识） |
| density | `'sm' \| 'md' \| 'lg'` | `'md'` | 密度档位 |
| layout | `'rectangular' \| 'stagger'` | `'rectangular'` | 规整网格或奇数行砖墙错位排布 |
| fullPage | `boolean` | `false` | 是否以 `fixed` 全页悬浮覆盖且不拦截点击 |

## 用法

```vue
<ms-watermark content="仅内部使用" sub-content="工号 1024">
	<view>敏感内容区</view>
</ms-watermark>
```
