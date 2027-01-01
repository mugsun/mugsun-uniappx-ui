# ms-devtool

开发期的页内调试面板。宿主通过 `entries` 传入记录。组件不抓取请求，也不会启动诊断采集。请勿向记录或存储写入凭据和个人数据。

## props

| 名 | 类型 | 默认 | 用途 |
| --- | --- | --- | --- |
| title | `string` | `'调试面板'` | 标题 |
| host | `string` | `''` | 环境栏的请求域名，留空隐藏 |
| entries | `Record<string, any>[]` | `[]` | 记录列表。建议提供稳定的 `id` 或 `key` |
| open | `boolean` | `false` | 展开状态，支持 `v-model:open` |
| modelValue | `boolean \| null` | `null` | 默认 `v-model`，非空时优先于 `open` |
| showEnv | `boolean` | `true` | 显示平台、版本、窗口、网络和域名 |
| showCopy | `boolean` | `true` | 显示复制按钮 |
| filterable | `boolean` | `true` | 显示筛选和页签工具条 |
| expandable | `boolean` | `true` | 点击记录切换详情 |
| floating | `boolean` | `false` | 使用悬浮按钮和抽屉 |
| maxHeight | `number` | `220` | 列表最大高度，单位 px |
| haptic | `boolean` | `true` | 启用触觉反馈 |
| customClass | `string` | `''` | 自定义根节点类名 |

## 页签

- **记录（Records）** 显示 `api`、`status` 和 `time`，附加字段在详情中展示。显式 `level`（success、warn、warning、error）优先，再按 HTTP 状态码或中英文状态分类。未知状态按警告显示。仅错误筛选和错误数使用同一分类。10 位秒、13 位毫秒和 ISO 时间戳按本地时间显示为 `HH:mm:ss`。带 ms 或 s 单位且至少 500 ms 的耗时会高亮。
- **存储（Storage）** 展示本机存储键及值预览，最多 50 项，汇总数量按全部键计算。切换到该页可刷新。记录与存储页复制环境、存储摘要和全部记录的简报，保留原始时间。清空操作请求宿主清空记录，保留本机存储。
- **诊断（Diagnostics）** 仅在已同意且面板打开并选中该页时订阅诊断快照。可按全部、info、warn、error 筛选。复制仅包含筛选后的诊断固定字段，每行一个 JSON 对象。清空会清除诊断缓存。

## emits

- `update:open(boolean)` 和 `update:modelValue(boolean)` 同步展开状态。
- `entry-click({ index, api, status, time, row })` 返回原列表索引、原时间文本和记录。
- `clear({ count })` 请求宿主清空记录。清除诊断缓存时不发此事件。
- `copy({ text, count, ok: true })` 表示复制成功，`copy-error({ errMsg })` 表示失败。

## expose

- `refreshEnv()` 更新环境信息，`refreshStorage()` 刷新存储预览。
- `copyReport()` 复制当前页签对应的报告，`toggle()` 切换展开状态，`clear()` 执行当前页签的清空操作。

无公开插槽。
