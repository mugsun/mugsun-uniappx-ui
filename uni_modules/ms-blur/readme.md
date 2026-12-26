# Mugsun UI 扩展：磨砂与液态玻璃（ms-blur）

本插件是 [Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui) 的官方磨砂玻璃容器组件，适用于图片说明条、悬浮胶囊、底部操作栏与半透明遮罩等场景。在 **iOS 26+** 原生支持 `<glass-effect-view>` 液态玻璃交互光泽，其余端自动无感降级为毛玻璃或半透明磨砂材质。

> **核心库**：[Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui)
> **组件文档**：https://docs.mugsun.com/uniappx/components/blur
> **在线演示**：https://docs.mugsun.com/demo/
> **GitHub 源码**：https://github.com/mugsun/mugsun-uniappx-ui

---

## 快速上手

点击右上角 **「使用 HBuilderX 导入插件」**（自动安装依赖的 `ms-ui`；体验 iOS 26 原生液态玻璃推荐 HBuilderX ≥ 5.39）：

```vue
<template>
  <!-- 跨端自适应磨砂 -->
  <ms-blur :blur="12" tint="auto" :radius="12">
    <text>覆盖在图片上的说明文字</text>
  </ms-blur>

  <!-- iOS 26 原生液态玻璃（其余端自动降级） -->
  <ms-blur glass glass-style="regular" interactive :radius="16">
    <text>液态玻璃悬浮胶囊</text>
  </ms-blur>
</template>
```

---

## 常用属性

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `blur` | `number` | `12` | 模糊半径（px，Web 与小程序生效） |
| `tint` | `'auto' \| 'light' \| 'dark'` | `'auto'` | 磨砂底色倾向，`auto` 跟随明暗主题 |
| `opacity` | `number` | — | `light` / `dark` 模式下自定义不透明度 |
| `radius` | `number` | `0` | 容器圆角（px） |
| `glass` | `boolean` | `false` | 开启 iOS 原生 `<glass-effect-view>` 材质 |
| `glass-style` | `'regular' \| 'clear'` | `'regular'` | 液态玻璃通透档位 |
| `interactive` | `boolean` | `false` | 开启 iOS 26 触摸交互光泽 |
| `tint-color` | `string` | `''` | 液态玻璃可选着色 |

---

## 各平台表现

| 平台 | 渲染表现 |
| --- | --- |
| iOS 26+ | 开启 `glass` 时渲染系统原生 `<glass-effect-view>` 液态玻璃（支持实时折射与触摸光泽） |
| iOS 15–25 | 开启 `glass` 时自动降级为系统毛玻璃材质 |
| Web / 微信小程序 | 通过 `backdrop-filter: blur()` 实现真实背景模糊 |
| Android / HarmonyOS / 低配机 | 自动降级为高可读半透明磨砂底与微描边，保障流畅帧率 |

---

## 相关官方插件

- 核心库：[Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui)

MIT 开源许可 · 问题反馈：[GitHub Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues)
