# ms-page

页面骨架，集成导航栏、四态内容、安全区、键盘避让和独立弹层槽。

在 `App.uvue` 的 `onLaunch` 或 `main.ts` 调用一次 `setupMsUI({ themeMode: 'auto' })`，让 `manifest.json` 的 `app.defaultAppTheme` 与之相同。`<ms-page>` 默认开启 `autoTheme`，无需再套主题容器。自定义根节点时，从 `@/uni_modules/ms-ui` 导入 `msThemeClass` 并绑定 `:class="msThemeClass('page')"`。两种页面均在 `onPageShow` 调用 `syncMsNavBar()` 同步原生导航栏。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `title` | `string` | `''` | 内置导航栏标题（传入非空标题且未显式关闭 `showNavbar` 时自动开启导航栏） |
| `showNavbar` | `boolean \| null` | `null` | 是否渲染内置导航栏（不传时：有 `title` 自动开启，无 `title` 关闭） |
| `leftArrow` | `boolean` | `true` | 导航栏返回箭头（别名 `showBack`） |
| `autoBack` | `boolean` | `true` | 导航栏自动判断页面栈深度返回或回首页 |
| `beforeBack` | `(() => boolean \| Promise<boolean>) \| null` | `null` | 返回前同步/异步拦截钩子，返回 `false` 阻止返回 |
| `homeUrl` | `string` | `''` | `autoBack` 首页兜底路径（留空走全局 `setupMsUI` 配置） |
| `navbarTheme` | `'light' \| 'brand'` | `'light'` | 内置导航栏主题 |
| `navbarBorder` | `boolean` | `true` | 内置浅色导航栏底部分割线 |
| `navbarSafeAreaTop` | `boolean` | `true` | 内置导航栏顶部安全区留白 |
| `navbarTransparent` | `boolean` | `false` | 导航栏透明悬浮模式 |
| `navbarFixed` | `boolean \| null` | `null` | 导航栏是否固定定位（不传时随 `navbarTransparent`） |
| `surface` | `'page' \| 'card'` | `'page'` | 底色层级 |
| `autoTheme` | `boolean` | `true` | 自动在页面根节点挂载 `msThemeClass()`（暗色、品牌预设、适老化大字、性能降级与减弱动效）；如需禁用可显式传 `:auto-theme="false"` |
| `scrollable` | `boolean` | `true` | 内容区是否内置纵向滚动。支持运行时切换，关闭时取消未完成的表单定位 |
| `scrollTop` | `number` | `0` | 滚动区纵向位置 |
| `scrollIntoView` | `string` | `''` | 滚动到指定子元素 id |
| `scrollWithAnimation` | `boolean` | `false` | 设置 `scrollTop` / `scrollIntoView` 时是否开启动画 |
| `showScrollbar` | `boolean` | `false` | 是否显示滚动条 |
| `bounces` | `boolean \| null` | `null` | 是否开启越界回弹（不传时仅在 `refresherEnabled=true` 时开启） |
| `refresherEnabled` | `boolean` | `false` | 是否开启下拉刷新 |
| `refresherTriggered` | `boolean` | `false` | 下拉刷新受控触发态 |
| `status` | `'ready' \| 'loading' \| 'empty' \| 'error'` | `'ready'` | 页面四态 |
| `emptyTitle` | `string` | `'暂无内容'` | 空态标题 |
| `emptyDescription` | `string` | `''` | 空态描述 |
| `errorTitle` | `string` | `'加载失败'` | 错误态标题 |
| `errorDescription` | `string` | `'请检查网络后重试'` | 错误态描述 |
| `retryText` | `string` | `'重新加载'` | 重试按钮文案 |
| `safeAreaInsetBottom` | `boolean` | `true` | 底部安全区适配（自动区分有无 `#footer`，绝不双倍叠加） |
| `keyboardAvoid` | `boolean` | `false` | 软键盘弹起时底部区（或无 `#footer` 时的正文尾部）自动抬起 |
| `feedbackHost` | `boolean` | `false` | 兼容保留字段；App/Web 命令式反馈走 `openDialogPage`，小程序或页内宿主按需在 `#overlay` 挂载 `<ms-feedback-host />` |
| `networkWatch` | `boolean` | `false` | 是否监听系统网络状态变化并在断网时显示顶部提示条 |
| `offline` | `boolean` | `false` | 强制展示断网提示条 |
| `offlineText` | `string` | `'当前网络不可用，请检查网络连接'` | 断网提示条文案 |
| `responsive` | `boolean` | `false` | 宽屏（折叠屏/平板 `>=600px`）时自动限宽居中内容区 |
| `haptic` | `boolean` | `true` | 重试按钮点击轻触觉反馈 |

## Events

- `go-back` / `go-home` / `retry` / `scroll` / `scrolltolower` / `refresherrefresh` / `refresherrestore` / `refresherabort` / `network-change(payload: { isConnected: boolean, networkType: string })`

## Methods

- `scrollToTop()`: 将内置滚动区平滑复位至顶部（带序号守卫）
- `refreshNetwork()`: 主动重新查询当前网络状态
- `activateFeedbackHost()`: 置顶激活本页 `#overlay` 内的 `<ms-feedback-host />`（多 TabBar 页在 `onPageShow` 调用）
- `handleBackPress(options?)`: 供页面 `onBackPress` 接入，优先逐层关闭页内弹层（`handleMsBackPress` LIFO），再执行 `beforeBack` 拦截钩子

## Slots

- `backdrop` / `navbar` / `navbar-right` / `header` / `default` / `loading` / `empty` / `error` / `footer` / `overlay`
