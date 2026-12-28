# ms-permission-banner

Android 应用市场上架权限用途顶部浮层（位于 `ms-kits`）：深度绑定 HX 5.39 官方 `uni.createRequestPermissionListener()`，系统弹窗出现时自动顶部滑出中文用途说明并随授权完成自动关闭；iOS / Web / 微信小程序支持手动 `show()`/`hide()` 触发。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `autoListen` | `boolean` | `true` | Android 下是否自动挂载全局权限监听 |
| `visible` | `boolean` | `false` | 受控显隐（支持 `v-model:visible`） |
| `title` | `string` | `'相机权限使用说明'` | 默认标题 |
| `desc` | `string` | 默认说明 | 默认用途说明 |
| `descriptions` | `Record<string, PermissionGuideEntry>` | `{}` | 自定义 Android 权限文案映射 |
| `tone` | `'default' \| 'primary' \| 'warning' \| 'danger'` | `'default'` | 浮层语义色调（浅色语义底与对应图标/标题色） |

## Events

- `show({ title, desc })` / `hide()`

## Expose

- `show(title?: string, desc?: string)` / `hide()`
