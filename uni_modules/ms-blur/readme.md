# ms-blur

`ms-ui` 的可选磨砂遮罩层组件，适用于浮层、工具条和图片说明条等功能性遮罩场景。

> [!NOTE]
> 开启 `glass` 时，iOS 26+ 使用原生 `<glass-effect-view>` 渲染液态玻璃材质（iOS 15–25 降级系统毛玻璃）；Web 与微信小程序使用 `backdrop-filter`；Android 与鸿蒙自动降级为半透明磨砂底与微描边。

## 安装

将 `ms-blur` 目录和 `ms-ui` 一起放进工程的 `uni_modules/`，需要 HBuilderX ≥ 5.38（使用 iOS 26 原生液态玻璃推荐 5.39+）。

## 使用

```vue
<template>
  <ms-blur :blur="12" tint="light" :radius="12">
    <text>覆盖在图片上的说明文字</text>
  </ms-blur>
</template>
```

`tint` 支持 `auto`（默认，跟随明暗主题）、`light` 和 `dark` 三档底色；`light` / `dark` 下可通过 `opacity` 调整不透明度。在 iOS 上可开启 `glass` 并按需配置 `glass-style`（`regular` / `clear`）、`interactive` 与 `tint-color`。

## 各平台说明

| 平台 | 表现 |
| --- | --- |
| Web / 微信小程序 | 通过 `backdrop-filter: blur()` 实现真实背景模糊 |
| App (iOS) | 开启 `glass` 时渲染官方原生 `<glass-effect-view>`（iOS 26+ 液态玻璃，iOS 15–25 系统毛玻璃）；未开启时使用半透明底色 |
| App (Android / HarmonyOS) | 系统 CSS 清单暂未提供 `backdrop-filter`，自动降级为半透明磨砂底与微描边 |

## 文档

全部属性与事件见 [components/ms-blur/LLM.md](./components/ms-blur/LLM.md)。

带演示的文档见 [docs.mugsun.com/uniappx/components/blur](https://docs.mugsun.com/uniappx/components/blur)。
