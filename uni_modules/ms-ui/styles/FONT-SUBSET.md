# ms-icons 图标字体

## 来源与许可

- 图标来源：[Remix Icon](https://remixicon.com/) 4.6.0，取自 npm 包 `remixicon@4.6.0` 的 `fonts/remixicon.ttf` 与 `fonts/remixicon.glyph.json`。
- 许可：Apache-2.0，版权归 Remix Design（https://remixicon.com/）。
- 风格规范：清单内成对图标默认无后缀为线性（`-line`），显式加 `-fill` 为实心；旧版 `-outline` 与 `-line` 名称通过 `aliases` 兼容。清单见 `reference/icons/icons.json`。

## 文件

| 文件 | 用在哪 | 说明 |
| --- | --- | --- |
| `static/app/fonts/ms-icons.ttf` | App（Android / iOS / 鸿蒙） | 原生 TrueType 子集 |
| `static/web/fonts/ms-icons.woff2` | Web | WOFF2 压缩子集（< 20KB） |
| `styles/ms-icons-mp-face.scss` | 微信小程序 | woff2 转 base64 内嵌 `@font-face` |
| `components/ms-icon/icons.ts` | 全端共用 | 码表、别名与自定义字体注册表 |

这四个文件都由 `reference/scripts/build-icon-font.py` 和 `reference/scripts/gen-icons.mjs` 生成，不要手改。

## 各端加载方式

字体的 family 是 `ms-icons`，在工程的 `App.uvue` 里加载一次：

```ts
// #ifdef APP || WEB
let iconFont = "url('/uni_modules/ms-ui/static/web/fonts/ms-icons.woff2?v=2')"
// #ifdef APP
iconFont = "url('/uni_modules/ms-ui/static/app/fonts/ms-icons.ttf')"
// #endif
uni.loadFontFace({ global: true, family: 'ms-icons', source: iconFont })
// #endif
```

```scss
/* #ifdef MP-WEIXIN */
@import '@/uni_modules/ms-ui/styles/ms-icons-mp-face.scss';
/* #endif */
```

## 接入自定义图标字体

除内置 `ms-icons` 外，`ms-icon` 支持通过 `font-family` + `code` 或 `registerIconFont(family, map)` + `family:name` 接入任意自定义 iconfont（如阿里矢量图标库）。
