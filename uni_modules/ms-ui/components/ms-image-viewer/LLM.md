# ms-image-viewer

全屏大图预览：支持左右滑动翻页、安全区自适应顶栏、胶囊页码、轻触关闭、可选关闭/删除按钮与编程切页。

## Props

| 名称 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `visible` | `boolean` | `false` | 是否显示（支持 `v-model:visible`） |
| `images` | `string[]` | `[]` | 图片地址列表 |
| `initialIndex` | `number` | `0` | 打开时的初始页索引 |
| `showIndex` | `boolean` | `true` | 是否显示顶部胶囊页码 |
| `safeTop` | `boolean \| null` | `null` | 自动按视口避让状态栏和微信胶囊。`true` 强制开启，`false` 关闭 |
| `closeBtn` | `boolean` | `true` | 是否显示顶部关闭按钮 |
| `deleteBtn` | `boolean` | `false` | 是否显示顶部删除按钮 |
| `saveBtn` | `boolean` | `false` | 是否显示底部「保存图片」胶囊按钮（非 Web 走 `uni.saveImageToPhotosAlbum`，远程图自动 `uni.downloadFile` 中转；Web 触发下载） |
| `captions` | `string[]` | `[]` | 与 `images` 对齐的可选底部图注列表 |
| `circular` | `boolean` | `false` | 是否允许首尾衔接循环翻页 |
| `closeOnClick` | `boolean` | `true` | 轻触画面或遮罩是否关闭预览 |
| `zIndex` | `number` | `0` | 自定义叠层 `z-index`（`<= 0` 使用默认令牌） |
| `haptic` | `boolean` | `true` | 切页、保存与删除触发语义轻触觉 |

## Events

- `update:visible(open: boolean)`
- `close()`
- `change(index: number)`
- `delete(index: number)`
- `save({ index, src, ok, errMsg? })`

## Expose

- `open()`：打开预览
- `close()`：关闭预览
- `goTo(index: number)`：跳转至指定图片索引
- `saveCurrent(): Promise<boolean>`：保存当前图片至相册（Web 端触发下载）

## 实现说明

- 开合动效走 `UniElement.animate` opacity（带 `animSeq` 连点竞态守卫，全屏叠层禁用 `transform`），遮罩使用纯黑不透明令牌杜绝透底
- 顶栏上边距依据 `safeAreaInsets.top` 自适应，避免原生导航栏页双重留白；Web 端支持 `Escape`/`ArrowLeft`/`ArrowRight` 键盘导航并在关闭/卸载时自动解绑
- 按钮与胶囊均带细白描边提升暗底可读性；卸载时自动中止未完成的远程图片 `DownloadTask`
