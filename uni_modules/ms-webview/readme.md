# Mugsun UI 扩展：安全网页容器（ms-webview）

本插件是 [Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui) 的官方网页容器组件。基于原生 `<web-view>` 封装定高嵌入容器、导航工具条（后退、前进、刷新、复制链接）、加载与异常状态页，并内置 **默认拒绝的主机白名单校验**，防止业务页被恶意跳转或加载非法协议。

> **核心库**：[Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui)
> **组件文档**：https://docs.mugsun.com/uniappx/components/webview
> **在线演示**：https://docs.mugsun.com/demo/
> **GitHub 源码**：https://github.com/mugsun/mugsun-uniappx-ui

---

## 快速上手

点击右上角 **「使用 HBuilderX 导入插件」**（自动安装依赖的 `ms-ui`），在页面中直接使用：

```vue
<template>
  <ms-webview
    src="https://docs.mugsun.com/uniappx/"
    :allow-hosts="hosts"
    :height="320"
    @blocked="onBlocked"
  />
</template>

<script setup lang="ts">
const hosts: string[] = ['docs.mugsun.com', '.mugsun.com']

function onBlocked(payload: Record<string, any>): void {
  console.log('已拦截非白名单地址:', payload['url'])
}
</script>
```

---

## 主机白名单机制

`allow-hosts` 默认为空数组，未配置白名单时拒绝加载任何外部地址；未命中规则时展示拦截提示页并触发 `blocked` 与 `error` 事件：

| 规则写法 | 匹配范围 |
| --- | --- |
| `docs.mugsun.com` | 精确匹配单个主机 |
| `.mugsun.com` | 匹配 `mugsun.com` 及所有子域名 |

- 仅允许 `http` 与 `https` 协议，自动拒绝 `javascript:`、`file:`、`data:` 及带认证信息的地址（如 `https://user@host/`）。
- 如地址完全受控，可显式开启 `allow-any-host` 跳过组件层白名单；微信小程序端仍需在微信公众平台配置合法业务域名。

---

## 各平台说明

- **App（Android / iOS / HarmonyOS）**：支持完整导航工具条、顶部加载进度条配色（`progress-color`），暴露 `back()`、`forward()`、`reload()`、`stop()`、`evalJS(js)` 与 `copyUrl()` 方法。
- **Web**：提供 `load-timeout`（默认 `12000` ms）避免目标站禁止 iframe 嵌入时无限等待，工具条保留刷新与复制链接。
- **微信小程序**：原生 `<web-view>` 默认全屏铺满，组件自动隐藏会被覆盖的工具条与状态栏。

---

## 相关官方插件

- 核心库：[Mugsun UI (`ms-ui`)](https://ext.dcloud.net.cn/plugin?name=ms-ui)
- 隐私合规弹窗：[Mugsun UI 扩展：业务合规与场景套件 (`ms-kits`)](https://ext.dcloud.net.cn/plugin?name=ms-kits)

MIT 开源许可 · 问题反馈：[GitHub Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues)
