# ms-list-page

蒸汽原生分页列表容器：App 端基于 `list-view` 回收复用，Web/小程序平滑降级 `scroll-view`，内置下拉刷新、触底与不满屏点击分页、首屏骨架、空态、错误重试与安全区。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `data` | `any[]` | `[]` | 推荐的数据驱动列表源，配合 `#item="{ item, index }"` 零条件编译直通 App 原生 `<list-view>` / `<list-item>` |
| `keyField` | `string` | `'id'` | `data` 模式下 `#item` 插槽项主键字段名 |
| `typeKey` | `string` | `''` | `data` 模式下 `#item` 插槽项复用类型字段名（App 端 `<list-item :type>`） |
| `pageSize` | `number` | `20` | 每页条数 |
| `autoLoad` | `boolean` | `true` | 挂载后自动请求第 1 页 |
| `refresherEnabled` | `boolean` | `true` | 是否开启下拉刷新 |
| `refresherColor` | `string` | `''` | Android 蒸汽下拉刷新指示器颜色（留空自动跟随当前品牌主色） |
| `itemCount` | `number` | `-1` | 当前列表条数（`-1` 时自动取 `data.length`） |
| `emptyTitle` | `string` | `'暂无数据'` | 空态标题 |
| `emptyDescription` | `string` | `''` | 空态描述 |
| `errorTitle` | `string` | `'加载失败，请重试'` | 首屏失败提示 |
| `moreText` | `string` | `'加载更多'` | 空闲待加载态底栏可点文案（空串隐藏） |
| `loadingText` | `string` | `'正在加载…'` | 底部加载中文案 |
| `finishedText` | `string` | `'没有更多了'` | 底部无更多文案 |
| `errorMoreText` | `string` | `'加载失败，点击重试'` | 底部失败重试文案 |
| `lowerThreshold` | `number` | `60` | 距底触发触底加载阈值（px） |
| `showScrollbar` | `boolean` | `false` | 是否显示滚动条 |
| `safeAreaInsetBottom` | `boolean` | `true` | 底部安全区适配 |
| `haptic` | `boolean` | `true` | 下拉刷新、加载更多/重试与回顶时是否触发轻触觉 |

## Events

- `load(page: number, pageSize: number)`：触发请求
- `scroll(event: UniScrollEvent)`：转发滚动事件
- `scrollend(event: UniScrollEvent)`：转发滚动结束事件

## Expose

- `reload()`：重新加载第 1 页
- `complete(hasMore: boolean)`：结束本轮加载
- `fail()`：标记本轮加载失败
- `scrollToTop()`：回到列表顶部
- `getStatus()`：返回 `'idle' | 'loading' | 'finished' | 'error'`

## Slots

- `top` / `item({ item, index })`（推荐，五端含鸿蒙原生 `<list-item>` 回收） / `default` / `loading` / `empty({ reload })` / `error({ reload })` / `bottom`
