# ms-webview

ms-ui 的可选插件，封装了官方的 `<web-view>` 组件。它是一个固定高度的网页容器，带后退、前进和刷新三个按钮，只打开白名单里的主机。

## 安装

把 `ms-webview` 目录和 `ms-ui` 一起放进工程的 `uni_modules/`。

## 使用

```vue
<template>
  <ms-webview src="https://docs.mugsun.com/" :allow-hosts="hosts" :height="260" />
</template>

<script setup lang="ts">
const hosts = ['docs.mugsun.com'] as string[]
</script>
```

## 主机白名单

`allow-hosts` 默认是空数组，这时组件拒绝打开任何地址。

地址不在白名单里时，组件不会把它交给 `<web-view>`，并触发 `blocked` 和 `error` 两个事件。

| 写法 | 含义 |
| --- | --- |
| `docs.mugsun.com` | 只匹配这一个主机 |
| `.mugsun.com` | 匹配 `mugsun.com` 和它的所有子域名 |

地址只能是 `http` 或 `https`。`javascript:`、`file:` 和 `data:` 这类地址一律拒绝，带用户名的地址（`https://a@b.com/`）也一样。

`allow-any-host` 可以跳过组件的白名单，请只在地址完全由你控制时使用。

微信小程序还要在公众平台配置业务域名，工程的 `urlCheck` 建议保持 `true`。

## 各平台的情况

- `src` 和 `load` 事件在 Web、微信小程序、App 和鸿蒙上都能用。
- `message` 事件和网页加载失败时的 `error` 事件在 Web 上不触发。
- Web 上点导航按钮只触发 `navigate` 事件，组件不操作网页。

## 文档

全部属性、事件和方法见 [components/ms-webview/LLM.md](./components/ms-webview/LLM.md)。

带演示的文档在 [docs.mugsun.com/uniappx/components/webview](https://docs.mugsun.com/uniappx/components/webview)。
