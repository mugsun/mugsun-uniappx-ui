# ms-html

HTML 富文本渲染组件，适用于公告、商品详情、用户协议与资讯正文等场景。零第三方解析库依赖、零样式 props，纯 CSS 变量驱动明暗主题，双路共用同一 XSS 安全清洗边界。

## props

| 名称 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `content` | `string` | `''` | 待渲染的 HTML 字符串；为空或仅空白时渲染 `#empty` 插槽或 `emptyText` |
| `space` | `'' \| 'ensp' \| 'emsp' \| 'nbsp'` | `''` | 连续空格显示模式（App 透传 `<rich-text :space>`，Web/小程序等价解码） |
| `selectable` | `boolean` | `true` | 文本是否可选中复制 |
| `previewImage` | `boolean` | `true` | 点击富文本内 `<img>` 时是否自动调用 `uni.previewImage` 预览文档内全部图片 |
| `emptyText` | `string` | `''` | `content` 为空且未提供 `#empty` 插槽时的占位文案 |

## emits

- `item-click(payload: { type: 'link' \| 'image'; href: string; src: string })`：点击链接或图片时统一派发
- `link-click(href: string)`：点击安全 `<a>` 链接时派发（组件不静默外跳，由宿主决定跳转策略）
- `image-click(payload: { src: string; urls: string[] })`：点击 `<img>` 时派发，附带当前图地址与文档全部图片列表

## expose

- `getImageUrls()`：返回当前文档提取出的全部安全图片 `src` 列表（`string[]`）

## slot

- `#empty`：`content` 为空时的自定义空态插槽

## 支持标签子集与双路差异

- **白名单标签**：标题 `h1`–`h6`、段落与容器 `p`/`div`/`section`/`article`、行内语义 `strong`/`b`/`em`/`i`/`u`/`ins`/`del`/`s`/`strike`/`code`/`span`/`a`、列表 `ul`/`ol`/`li`、引用 `blockquote`、代码块 `pre`、分隔线 `hr`、换行 `br`、图片 `img`、基础表格 `table`/`thead`/`tbody`/`tr`/`th`/`td`。
- **App 端**：经条件编译直走官方 `<rich-text mode="native" @itemclick>` 原生排版，具体原生标签表现以官方 `<rich-text>` 文档为准。
- **Web / 小程序端**：由内置纯 TS 解析器 `html-parser.ts` 转为扁平块与行内片段渲染，无递归子组件开销，表格自带横向滚动容器，图片默认 `mode="widthFix"` 防拉伸与溢出。

## XSS 安全清洗边界

- 渲染前自动剥离 `<script>`、`<style>`、`<iframe>`、`<object>`、`<embed>`、`<form>`、`<noscript>`、`<svg>`、`<math>` 及其内容。
- 剥离全部 `on*` 事件属性与外源行内 `style` 覆盖；拦截 `javascript:`、`vbscript:`、`file:` 及非安全图片 `data:` 协议。

## 用法

```vue
<template>
	<ms-html :content="htmlStr" @link-click="onLink" @image-click="onImage" />
</template>
```
