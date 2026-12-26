# ms-devtool

页内调试面板：记录列表 + 环境信息 + 清空，折叠/展开两态。记录由宿主喂入。

## props

| 名 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| title | `string` | `'调试面板'` | 标题 |
| host | `string` | `''` | 请求域名，空则不显示 |
| entries | `Record<string, any>[]` | `[]` | `api` / `status` / `time` / `result` |
| open | `boolean` | `false` | 展开态（`v-model:open`） |
| showEnv | `boolean` | `true` | 环境信息段（含请求域名、平台、窗口与原生实时网络状态） |
| showCopy | `boolean` | `true` | 底部是否展示一键「复制报告」按钮 |
| maxHeight | `number` | `220` | 记录区最大高度 px |
| haptic | `boolean` | `true` | 展开收起、行点击、复制报告与清空的轻触觉反馈 |

## emits

| 名 | 载荷 |
| --- | --- |
| update:open | `boolean` |
| clear | `count` |
| entry-click | `index` / `api` / `status` |
| copy | `text` / `count` |

## expose

- `refreshEnv()` / `copyReport()` / `toggle()` / `clear()`

## 约束

- 不与具体请求库耦合，也不自动抓包：宿主自己把记录塞进 `entries`。
- 环境信息取 `uni.getWindowInfo()` / `uni.getDeviceInfo()` / `uni.getNetworkType()` + `uni.onNetworkStatusChange()`（卸载自动解绑），Web/小程序额外监听 `uni.onWindowResize()` 实时刷新窗口尺寸。
- 勿进业务包：仅调试期挂载。
