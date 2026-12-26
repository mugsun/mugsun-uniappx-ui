# ms-drawer

四向通用抽屉：头部（标题 / 关闭钮）+ 可滚菜单列表 + 主体内容槽 + 底部操作槽，支持从左 / 右 / 上 / 下四个方向弹出。

- 底座是 `ms-popup`（默认 `zIndex=960`）：`placement` 支持 `'left' | 'right' | 'top' | 'bottom'`（默认 `'right'`），左右向宽度取 `$ms-popup-side-width`，上下向超过 6 项自动切换定高 `<scroll-view>` 防溢出；`placement="bottom"` 自动展示顶部拖拽条并支持跟手下滑关闭
- `activeIndex`：`number`，默认 `-1`；高亮当前激活菜单项（主题浅底 + 主题文字）
- `showClose`：`boolean`，默认 `false`；为真时在头部右侧展示 `close-line` 关闭按钮（28×28 触控区），与 `beforeClose` / `destroyOnClose` / `haptic` 统一经 `popupRef.close()` 驱动
- 三槽分离（空槽不渲染多余容器与留白）：
  - `#title`：自定义头部标题区（缺省渲染 `title` 文本），与右侧 `showClose` 同行排布
  - `#default`：抽屉主内容区；无 `items` 时作为正文容器，与 `items` 并存时位于列表之后（向后兼容旧版把操作按钮放默认槽的写法，新代码推荐放入 `#footer`）
  - `#footer`：底部操作栏槽，仅在传入时渲染 `.ms-drawer__footer` 与顶部留白
- `items` 是 `Record<string, any>[]`，支持 `title`（或别名 `label`）、`icon`（icons.ts 注册名）、`tone`（`default/primary/danger/success/warning`）、`badge`（复用 `<ms-badge standalone>` 展示数字或短文本）、`disabled`
- `closeOnBack` 默认 `true`，透传给底座 `ms-popup` 接入页面隔离返回栈
- 菜单区是 `scroll-view` 内滚，项高 `$ms-drawer-item`（50px）满足触达线
- 默认点项即关（`closeOnSelect`），禁用项不抛 `item-click`；`closeOnOverlayClick=false` 时建议开启 `showClose` 或在 `#footer` 中放关闭按钮
