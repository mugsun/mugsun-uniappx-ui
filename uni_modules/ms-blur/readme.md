# ms-blur

磨砂遮罩层，用在浮层、工具条和图片说明条上。它是 mugsun 的可选插件，不依赖 `ms-ui`，可以单独使用。

> [!NOTE]
> 开启 `glass` 时，iOS 26+ 使用原生 `<glass-effect-view>` 呈现真液态玻璃折光（iOS 15–25 降级系统毛玻璃）；Web 与小程序走 `backdrop-filter`；Android 与鸿蒙自动降级为高质感半透明磨砂底与微边。

## 安装

把 `ms-blur` 目录放进工程的 `uni_modules/`。

## 使用

```vue
<template>
  <ms-blur :blur="12" tint="light" :radius="12">
    <text>覆盖在图片上的说明文字</text>
  </ms-blur>
</template>
```

`tint` 有 `auto`（默认，跟随明暗主题）、`light` 和 `dark` 三档底色；`light`/`dark` 下可用 `opacity` 调整底色的不透明度。

## 各平台的情况

| 平台 | 情况 |
| --- | --- |
| Web | 用 `backdrop-filter` 实现，有真实模糊 |
| 小程序 | 用 `backdrop-filter` 实现（已在微信小程序通过构建与产物核验） |
| App (iOS) | 开启 `glass` 时渲染官方原生 `<glass-effect-view>`（iOS 26+ 真液态玻璃，iOS 15–25 系统毛玻璃，已在 iOS 26.5 模拟器实测）；未开 `glass` 时为半透明底色 |
| App (Android / 鸿蒙) | 官方 CSS 清单尚无 `backdrop-filter`，自动降级为半透明磨砂底与微边 |

## 文档

全部属性见 [components/ms-blur/LLM.md](./components/ms-blur/LLM.md)。

带演示的文档在 [docs.mugsun.com/uniappx/components/blur](https://docs.mugsun.com/uniappx/components/blur)。
