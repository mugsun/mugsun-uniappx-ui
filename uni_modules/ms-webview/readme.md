# ms-webview

`ms-ui` 的可选网页容器组件，基于官方 `<web-view>` 封装，提供定高容器、导航工具条（后退、前进、刷新与可选复制链接）以及默认拒绝的主机白名单校验。

## 安装

将 `ms-webview` 目录和 `ms-ui` 一起放进工程的 `uni_modules/`。

## 使用

```vue
<template>
  <ms-webview src="https://docs.mugsun.com/" :allow-hosts="hosts" :height="260" />
</template>

<script setup lang="ts">
const hosts: string[] = ['docs.mugsun.com']
</script>
```

## 主机白名单

`allow-hosts` 默认为空数组，此时组件拒绝打开任何外部地址。地址未命中白名单时，组件不会将其交给 `<web-view>`，而是展示拦截状态并触发 `blocked` 与 `error` 事件。

| 规则写法 | 匹配范围 |
| --- | --- |
| `docs.mugsun.com` | 精确匹配单个主机 |
| `.mugsun.com` | 匹配 `mugsun.com` 及其所有子域名 |

仅允许 `http` 与 `https` 协议，自动拒绝 `javascript:`、`file:`、`data:` 以及包含认证信息（如 `https://a@b.com/`）的地址。`allow-any-host` 可跳过组件层白名单，仅建议在地址完全受控时使用。

微信小程序另须在公众平台配置合法业务域名，工程的 `urlCheck` 建议保持开启。

## 各平台说明

- `src` 与 `load` 事件在 Web、微信小程序、Android、iOS 与 HarmonyOS 均可用。
- App 端支持原生导航控制与顶部加载进度条配色（`progress-color`），暴露 `back()`、`forward()`、`reload()`、`stop()`、`evalJS(js)` 与 `copyUrl()` 方法。
- Web 端不触发 `message` 与网页加载失败的 `error` 事件，可通过 `load-timeout`（默认 `12000` ms）防止目标站点禁止嵌入时无限等待；导航按钮仅保留刷新并触发 `navigate` 事件。
- 微信小程序 `<web-view>` 默认铺满页面，组件会自动隐藏会被覆盖的工具条与状态栏。

## 文档

全部属性、插槽、事件和方法见 [components/ms-webview/LLM.md](./components/ms-webview/LLM.md)。

带演示的文档见 [docs.mugsun.com/uniappx/components/webview](https://docs.mugsun.com/uniappx/components/webview)。
