# Mugsun UI 扩展：原生相机与扫码（ms-camera）

开箱即用的原生相机取景与节流扫码组件：内置拍照、录像、变焦、前后摄翻转、闪光灯切换与自定义引导叠加层，Web 及无原生相机端自动提供相册选图兜底。

[![GitHub Stars](https://img.shields.io/github/stars/mugsun/mugsun-uniappx-ui?style=flat&logo=github&color=006ee6&label=Star)](https://github.com/mugsun/mugsun-uniappx-ui)

属于 [Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui) 官方扩展 · [组件文档](https://docs.mugsun.com/uniappx/components/camera) · [在线演示](https://docs.mugsun.com/demo/) · [GitHub 源码](https://github.com/mugsun/mugsun-uniappx-ui)

## 核心优势

- **受控与非受控皆可**：支持 v-model 双向同步镜头与闪光灯，也可直接点内置工具条快速切换。
- **实时扫码防误触**：设置 mode 为 scanCode 开启扫码，内置 scan-cooldown 冷却节流防连扫抖动。
- **录像与证件框叠加**：开启 show-record 展示录像控制，通过 overlay 插槽叠加证件框或扫码框；实例暴露 takePhoto、startRecord、stopRecord、setZoom、flip、cycleFlash 方法。
- **缺省端平滑兜底**：无原生相机环境自动展示占位，开启 fallback-choose-image 可一键从相册选图。

## 快速上手

点击右上角 **「使用 HBuilderX 导入插件」**（自动安装依赖的 ms-ui），页面直接使用：

```vue
<template>
  <ms-camera
    v-model:device-position="pos"
    v-model:flash="flash"
    :height="240"
    @photo="onPhoto"
    @scancode="onScan"
  />
</template>

<script setup lang="ts">
import { ref } from 'vue'

type Flash = 'auto' | 'on' | 'off' | 'torch'
const pos = ref<'back' | 'front'>('back')
const flash = ref<Flash>('auto')

function onPhoto(e: Record<string, any>): void {
  console.log(e['tempFilePath'])
}
function onScan(e: Record<string, any>): void {
  console.log(e['result'])
}
</script>
```

## 平台与权限说明

| 平台 | 表现 |
| --- | --- |
| **微信 / Android / iOS** | 原生取景、拍照、录像与扫码（Android 单页建议单实例） |
| **Web / HarmonyOS** | 自动展示优雅占位，开启 fallback-choose-image 可选图兜底 |
| **iOS 模拟器** | 无物理摄像头时取景区域显示空白 |

仅在用户主动挂载或操作时按需调用相机或相册；Android 申请权限前如需顶部用途浮层，可搭配 [ms-kits 业务合规套件](https://ext.dcloud.net.cn/plugin?name=ms-kits)。

## 相关扩展

- 核心库：[Mugsun UI (ms-ui)](https://ext.dcloud.net.cn/plugin?name=ms-ui)（137 个核心组件，全量 MIT 开源）
- 权限说明浮层：[业务合规与场景套件 (ms-kits)](https://ext.dcloud.net.cn/plugin?name=ms-kits)

> 觉得好用？欢迎去 [GitHub 给 Mugsun UI 点个 Star ⭐](https://github.com/mugsun/mugsun-uniappx-ui) 支持持续维护，有问题随时提 [Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues)。
