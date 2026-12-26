# 组件演示页

每个组件有一个演示页，路径是 `pages/demo/<分包>/<组件名>.uvue`。

例如按钮的演示页是 `pages/demo/basic/button.uvue`。

## 分包

微信小程序对包的体积有限制，所以演示页按组件的分组拆成 6 个分包。主包里只有首页 `pages/index/index`。

| 分包名 | 目录 | 分组 | 页数 |
| --- | --- | --- | --- |
| `demo-basic` | `pages/demo/basic` | 基础 | 15 |
| `demo-form` | `pages/demo/form` | 表单 | 24 |
| `demo-nav` | `pages/demo/nav` | 导航布局 | 17 |
| `demo-display` | `pages/demo/display` | 展示 | 26 |
| `demo-feedback` | `pages/demo/feedback` | 反馈 | 16 |
| `demo-media` | `pages/demo/media` | 交互与调试，以及可选插件 | 14 |

场景页在 `pages/scene/`，是另一个分包。

## 新增一个演示页

1. 按组件的分组，把页面文件放进对应的 `pages/demo/<分包>/` 目录。
2. 在 `pages.json` 的 `subPackages` 里，给对应的分包加上这个页面。
3. 在首页 `pages/index/index.uvue` 的分组列表里加一项，地址写 `/pages/demo/<分包>/<组件名>`。
4. 用 HBuilderX 编译到微信小程序，确认分包没有报错。

## 可选插件的演示页

`ms-chart`、`ms-markdown` 这些可选插件是独立的 `uni_modules` 目录，演示页都在 `pages/demo/media/`。

演示工程装了全部 8 个可选插件。自己的工程里用到哪个复制哪个，列表见[根目录的 README](../../README.md#有哪些组件)。

## 维护者的验收

维护者在本机另有一份分包地图 `demo-subpackages.json` 和检查脚本 `verify-mp-package.mjs`，合入前会运行。

这两个文件不在仓库里，贡献者不需要运行。

验收脚本的参数仍然可以写 `pages/demo/<组件名>` 这种不带分包的路径，脚本会按分包地图找到实际的文件。
