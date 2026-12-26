# ms-cropper

开箱即用的图片/头像裁切器：在 `ms-image-resizer` 引擎之上内置 `1:1 头像` / `4:3` / `16:9` / `自由` 比例预设、圆形头像提示与一键相册换图。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `src` | `string` | `'/static/demo-cover-arch.jpg'` | 待裁切图片地址 |
| `ratio` | `'1:1' \| '4:3' \| '16:9' \| 'free'` | `'1:1'` | 默认裁切宽高比 |
| `circleGuide` | `boolean` | `false` | 头像圆形裁切提示态 |
| `height` | `number` | `280` | 裁切舞台高度（px） |
| `showRatios` | `boolean` | `true` | 是否显示比例与换图工具栏 |
| `allowChoose` | `boolean` | `true` | 是否显示内置相册换图按钮 |
| `haptic` | `boolean` | `true` | 轻触觉反馈 |

## Events

- `confirm(payload)` / `cancel()` / `error(err)` / `change(payload)` / `choose(path: string)`

## Expose

- `setSource(src: string)` / `chooseImage()`
