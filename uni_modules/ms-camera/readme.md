# Mugsun UI 扩展：原生相机与扫码（ms-camera）

本插件是 [Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui) 的官方相机扩展组件。基于原生 `<camera>` 封装固定高度取景舞台，提供拍照、录像、变焦、前后摄像头翻转、闪光灯切换与实时扫码，并在 Web 与鸿蒙等暂不支持原生 `<camera>` 的平台自动提供选图兜底。

> **核心库**：[Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui)
> **组件文档**：https://docs.mugsun.com/uniappx/components/camera
> **在线演示**：https://docs.mugsun.com/demo/
> **GitHub 源码**：https://github.com/mugsun/mugsun-uniappx-ui

---

## 快速上手

点击右上角 **「使用 HBuilderX 导入插件」**（自动安装依赖的 `ms-ui`），在页面中直接使用：

```vue
<template>
  <ms-camera
    v-model:device-position="position"
    v-model:flash="flash"
    :height="240"
    @photo="onPhoto"
    @scancode="onScan"
  />
</template>

<script setup lang="ts">
import { ref } from 'vue'

const position = ref<'back' | 'front'>('back')
const flash = ref<'auto' | 'on' | 'off' | 'torch'>('auto')

function onPhoto(payload: Record<string, any>): void {
  console.log('照片路径:', payload['tempFilePath'])
}

function onScan(payload: Record<string, any>): void {
  console.log('扫码结果:', payload['result'])
}
</script>
```

---

## 常用能力与方法

- **受控与非受控皆可**：既可通过 `v-model:device-position` / `v-model:flash` 受控同步，也可直接点击内置工具条切换镜头与闪光灯。
- **实时扫码**：设置 `mode="scanCode"` 开启扫码模式，内置 `scan-cooldown` 冷却节流防连续误触，通过 `@scancode` 返回结果。
- **视频录制与引导层**：开启 `show-record` 显示录像控制，支持 `#overlay` 插槽在取景框上方叠加证件框或扫码框。
- **编程式方法**：组件实例暴露 `takePhoto()`、`startRecord()`、`stopRecord()`、`setZoom(zoom)`、`flip()`、`cycleFlash()`。

---

## 各平台说明

| 平台 | 表现 |
| --- | --- |
| 微信小程序 / Android / iOS | 原生 `<camera>` 取景、拍照、录像与扫码（Android 单页建议只挂载一个实例） |
| Web / HarmonyOS | 原生 `<camera>` 暂不支持时自动展示优雅占位区，开启 `fallback-choose-image` 可一键从相册选图兜底 |
| iOS 模拟器 | 无物理摄像头时取景区域显示空白 |

> 权限说明：组件仅在用户主动挂载或操作时按需调用相机/相册；如需在 Android 申请权限前展示用途说明浮层，可搭配 [Mugsun UI 扩展：业务合规与场景套件 (`ms-kits`)](https://ext.dcloud.net.cn/plugin?name=ms-kits) 中的 `ms-permission-banner`。

---

## 相关官方插件

- 核心库：[Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui)
- 权限用途说明浮层：[Mugsun UI 扩展：业务合规与场景套件 (`ms-kits`)](https://ext.dcloud.net.cn/plugin?name=ms-kits)

MIT 开源许可 · 问题反馈：[GitHub Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues)
