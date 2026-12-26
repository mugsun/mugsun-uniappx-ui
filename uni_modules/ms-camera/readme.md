# ms-camera

ms-ui 的可选插件，封装了官方的 `<camera>` 组件。它是一个固定高度的取景框，下面带拍照和翻转两个按钮。

## 安装

把 `ms-camera` 目录和 `ms-ui` 一起放进工程的 `uni_modules/`。

## 使用

```vue
<template>
  <ms-camera
    :device-position="position"
    :height="220"
    @photo="onPhoto"
    @position-change="onPositionChange"
  />
</template>

<script setup lang="ts">
const position = ref('back')

function onPhoto(payload: Record<string, any>): void {
  console.log(payload['tempFilePath'])
}

function onPositionChange(payload: Record<string, any>): void {
  const p = payload['devicePosition']
  position.value = p == null ? 'back' : (p as string)
}
</script>
```

点翻转按钮时，组件只触发 `position-change`，不会自己切换。要像上面那样把新的朝向写回 `device-position`。

不显示工具条时，可以调用组件的 `takePhoto()` 方法拍照。

## 各平台的情况

| 平台 | 情况 |
| --- | --- |
| 微信小程序、Android、iOS | 可以取景 |
| Web、鸿蒙 | 官方不支持，组件显示占位块，`takePhoto()` 触发 `error` |
| iOS 模拟器 | 没有摄像头，取景区是空白 |

真机上的取景还没有验证过。组件不做录像、扫码和变焦，也不弹权限引导。

## 文档

全部属性、事件和方法见 [components/ms-camera/LLM.md](./components/ms-camera/LLM.md)。

带演示的文档在 [docs.mugsun.com/uniappx/components/camera](https://docs.mugsun.com/uniappx/components/camera)。
