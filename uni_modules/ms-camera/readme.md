# ms-camera

`ms-ui` 的可选相机组件，基于官方 `<camera>` 封装，提供固定高度取景框、拍照、录像、实时扫码、翻转镜头与闪光灯切换，在不支持相机的平台自动展示占位或选图兜底。

## 安装

将 `ms-camera` 目录和 `ms-ui` 一起放进工程的 `uni_modules/`。

## 使用

```vue
<template>
  <ms-camera
    v-model:device-position="position"
    v-model:flash="flash"
    :height="220"
    @photo="onPhoto"
  />
</template>

<script setup lang="ts">
import { ref } from 'vue'

const position = ref<'back' | 'front'>('back')
const flash = ref<'auto' | 'on' | 'off' | 'torch'>('auto')

function onPhoto(payload: Record<string, any>): void {
  console.log(payload['tempFilePath'])
}
</script>
```

组件同时支持受控（`v-model:device-position` / `v-model:flash`）与非受控用法，直接点击工具条即可切换前后镜头与闪光灯，同时会触发 `position-change` 与 `flash-change` 事件。

- 设置 `mode="scanCode"` 可开启实时扫码，识别结果通过 `scancode` 事件返回（内置 `scan-cooldown` 冷却防重复触发）。
- 设置 `show-record` 可在工具条显示录像按钮，触发 `record-start` / `record-complete` 事件。
- 可通过组件引用调用 `takePhoto()`、`startRecord()`、`stopRecord()`、`setZoom(zoom)`、`flip()`、`cycleFlash()` 等方法，并用 `#overlay` 插槽在取景框上叠加自定义引导层。

## 各平台说明

| 平台 | 表现 |
| --- | --- |
| 微信小程序、Android、iOS | 支持原生 `<camera>` 取景、拍照、录像与扫码（Android 同页建议只挂载一个实例） |
| Web、HarmonyOS | 官方 `<camera>` 暂不支持，默认展示占位区；`fallback-choose-image` 开启时提供从相册选图兜底 |
| iOS 模拟器 | 无物理摄像头，取景区域显示空白 |

组件不提供 `onCameraFrame` 原始帧回调，也不自带权限用途弹窗（Android 权限说明可配合 `ms-kits` 的 `ms-permission-banner` 使用）。

## 文档

全部属性、事件和方法见 [components/ms-camera/LLM.md](./components/ms-camera/LLM.md)。

带演示的文档见 [docs.mugsun.com/uniappx/components/camera](https://docs.mugsun.com/uniappx/components/camera)。
