<div align="center">
  <img src="./docs/assets/brand/avatar-144.png" width="76" height="76" alt="ms-ui" />
  <h1>mugsun-uniappx-ui</h1>
  <p>A UI component library for uni-app x Vapor mode. 151 components written in standard TypeScript with Style Isolation 2.0.</p>
  <p>
    <a href="./CHANGELOG.md"><img src="https://img.shields.io/badge/version-v1.0.0-006ee6" alt="Version" /></a>
    <a href="https://www.dcloud.io/hbuilderx.html"><img src="https://img.shields.io/badge/HBuilderX-%E2%89%A55.38-42b883" alt="HBuilderX" /></a>
    <a href="https://github.com/mugsun/mugsun-uniappx-ui/actions/workflows/ci.yml"><img src="https://github.com/mugsun/mugsun-uniappx-ui/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-6b7280" alt="License: MIT" /></a>
  </p>
  <p>
    <a href="./README.md">简体中文</a> · <strong>English</strong>
    &nbsp;&nbsp;|&nbsp;&nbsp;
    <a href="https://docs.mugsun.com/uniappx/">Docs</a> ·
    <a href="https://docs.mugsun.com/demo/">Live Demo</a> ·
    <a href="https://ext.dcloud.net.cn/plugin?name=ms-ui">DCloud Market</a> ·
    <a href="./CHANGELOG.md">Changelog</a>
  </p>
</div>

![ms-ui demo preview](https://docs.mugsun.com/readme/uniappx-demo.png)

<p align="center"><sub>Demo app preview: home (dark mode), buttons, charts, and settings. Try every component in the <a href="https://docs.mugsun.com/demo/">live demo</a>.</sub></p>

## Features

- Built for uni-app x Vapor mode using standard TypeScript (`<script setup lang="ts">`) and Style Isolation 2.0, with `ms-` prefixed component tags.
- One component codebase targeting five platforms: Web, WeChat Mini Program, Android, iOS, and HarmonyOS 6.0+. The core `ms-ui` package requests no sensitive system permissions.
- Covers basic controls, forms, navigation, data display, feedback, and AI chat interfaces. Heavier modules such as charts, Markdown, graphs, and camera ship as separate opt-in packages.
- Light and dark themes powered by CSS variables, with four built-in presets (`default`, `obsidian`, `wechat`, `indigo`), a large-font mode (`.ms-scale-lg`), and Chinese/English localization.
- Bundled icon font subset from Remix Icon 4.6.0 (`ttf`, `woff2`, and an embedded WeChat Mini Program stylesheet), with no external CDN dependency.
- Ships with TypeScript declarations, `web-types.json`, and `llms.txt` metadata for IDE completion and AI coding tools.

## Platform Support

Requires [HBuilderX](https://www.dcloud.io/hbuilderx.html) **5.38 or later**, with **5.39+ recommended** (enables iOS 26 native `<glass-effect-view>`, `caret-color`, `picker-view` `indicator-class`, and related Vapor features).

| Platform | Minimum Requirement | Notes |
| --- | --- | --- |
| Web | Modern desktop & mobile browsers | Renders in VDOM mode from the same component source |
| WeChat Mini Program | Base library supporting uni-app x | Renders in VDOM mode; icons load via embedded `@font-face` |
| Android | Android 6.0+ | Native Vapor rendering |
| iOS | iOS 15.0+ | Native Vapor rendering; `ms-blur` supports `<glass-effect-view>` on iOS 26+ |
| HarmonyOS | HarmonyOS 6.0+ | Native Vapor rendering |

## Quick Start

### 1. Install the package

Import `ms-ui` directly into HBuilderX from the [DCloud Plugin Market](https://ext.dcloud.net.cn/plugin?name=ms-ui) (all 9 optional packages are also published with dependency resolution), or copy `uni_modules/ms-ui` from this repository into your project's `uni_modules/` directory.

Enable Vapor mode, Style Isolation 2.0, and standard TypeScript in your project's `manifest.json`:

```json
{
  "uni-app-x": {
    "vapor": true,
    "styleIsolationVersion": "2",
    "vapor-default-script-lang": "ts"
  }
}
```

### 2. Import styles and initialize (optional)

Import the stylesheet entry in `App.uvue`:

```scss
/* App.uvue <style lang="scss"> */
@import './uni_modules/ms-ui/styles/index.scss';
```

To configure the theme mode, preset, font scale, or default locale, call `setupMsUI()` inside `onLaunch` in `App.uvue` (optional):

```ts
// App.uvue <script setup lang="ts">
import { setupMsUI } from '@/uni_modules/ms-ui'

onLaunch(() => {
  setupMsUI({
    themeMode: 'auto', // 'auto' | 'light' | 'dark'
    preset: 'default', // 'default' | 'obsidian' | 'wechat' | 'indigo'
    scale: 'normal',   // 'normal' | 'lg'
    locale: 'en-US',   // 'zh-CN' | 'en-US'
  })
})
```

The built-in icon font loads per platform (`ttf` on App, `woff2` on Web, and the embedded stylesheet above on WeChat Mini Program). Even if you skip `setupMsUI()`, `<ms-icon>` loads the font automatically on first render.

### 3. Use components in pages

Components inside `uni_modules` are auto-registered through easycom, so you can write tags directly in templates:

```vue
<template>
  <ms-button theme="primary" @click="save">Save</ms-button>
  <ms-button variant="outline" size="sm">Cancel</ms-button>
</template>

<script setup lang="ts">
function save(): void {
  console.log('save')
}
</script>
```

## Components & Packages

| Category | Count | Examples |
| --- | --- | --- |
| Basic | 19 | `ms-button`, `ms-icon`, `ms-cell`, `ms-safe-area`, `ms-space`, `ms-copy` |
| Form | 27 | `ms-input`, `ms-form`, `ms-picker`, `ms-calendar`, `ms-between-time`, `ms-otp-input` |
| Navigation | 17 | `ms-navbar`, `ms-tabbar`, `ms-page`, `ms-footer-bar`, `ms-action-bar` |
| Display | 31 | `ms-table`, `ms-list-page`, `ms-virtual-list`, `ms-html`, `ms-timeline`, `ms-descriptions` |
| Feedback | 16 | `ms-toast`, `ms-modal`, `ms-popup`, `ms-drawer`, `ms-floating-panel` |
| AI & Media | 18 | `ms-chat`, `ms-chat-composer`, `ms-thinking`, `ms-prompts`, `ms-audio`, `ms-voice-input` |
| Visualization & Advanced | 6 | `ms-chart`, `ms-graph`, `ms-editor`, `ms-tree-flat`, `ms-text-cloud`, `ms-devtool` |
| Business Kits (`ms-kits`) | 6 | `ms-privacy-modal`, `ms-permission-banner`, `ms-china-input`, `ms-pay-sheet`, `ms-auth-bar`, `ms-share-sheet` |

The table lists the 140 primary components featured in the demo home catalog. Including 3 backward-compatible entries (`ms-code-input`, `ms-more`, `ms-swiper-fx`) and 8 companion sub-components (such as `ms-form-item`, `ms-cell-group`, `ms-feedback-host`), the repository contains **151 components** in total (`ms-ui`: 137, `ms-kits`: 6, plus 8 separate single-component packages). The `pages/scene/` directory also provides 9 complete scene pages. Full props, events, and interactive previews are available in the [documentation](https://docs.mugsun.com/uniappx/).

### Optional Packages

Alongside the core [`ms-ui`](./uni_modules/ms-ui/README.md) package, 9 optional packages live as separate directories under `uni_modules/` so you can copy only what you need. All 9 depend on `ms-ui`; `ms-editor` also requires `ms-markdown` for live preview, and `ms-chart` requires `echarts` installed in your project root when targeting Web.

| Package | Description |
| --- | --- |
| [`ms-kits`](./uni_modules/ms-kits/readme.md) | Privacy consent modal, Android permission-rationale banner, Chinese ID/phone/license-plate input, checkout sheet, auth bar, and share poster sheet |
| [`ms-chart`](./uni_modules/ms-chart/readme.md) | 8 shorthand chart types (native 2D `<canvas>` on App and Mini Program; powered by Apache ECharts 6 with full `:option` support on Web) |
| [`ms-graph`](./uni_modules/ms-graph/readme.md) | Native `<canvas>` graph renderer with tree, force-directed, and layered layouts |
| [`ms-markdown`](./uni_modules/ms-markdown/readme.md) | Native Markdown renderer with no `<web-view>` dependency |
| [`ms-editor`](./uni_modules/ms-editor/readme.md) | Markdown source editor with formatting toolbar and live preview |
| [`ms-camera`](./uni_modules/ms-camera/readme.md) | Native `<camera>` wrapper for viewfinder, photo capture, and code scanning |
| [`ms-webview`](./uni_modules/ms-webview/readme.md) | `<web-view>` wrapper with navigation toolbar and host allowlist checks |
| [`ms-svg`](./uni_modules/ms-svg/readme.md) | SVG display supporting local paths and inline source tinting |
| [`ms-blur`](./uni_modules/ms-blur/readme.md) | Frosted-glass surface (`<glass-effect-view>` on iOS 26+, `backdrop-filter` on Web and Mini Program, translucent fallback elsewhere) |

## Theming & Dark Mode

Components read colors from CSS variables with built-in fallback values. Add the `ms-theme-dark` class to a page root to switch to dark mode, or use `msThemeClass()` and `syncMsNavBar()` to follow system appearance, support manual toggling, and keep the native navigation bar in sync.

Override variables in global styles to customize brand colors. App targets do not support `:root`, so define light overrides on `page`, and do not reference one CSS variable from another:

```scss
page {
  --ms-color-primary: #6155f5;
}

.ms-theme-dark {
  --ms-color-primary: #6d7cff;
}
```

If you only need to follow system appearance without manual switching, use `styles/theme-auto.scss` in place of `styles/theme.scss` (see [system-only mode](./uni_modules/ms-ui/README.md#只跟随系统)). See the [ms-ui guide](./uni_modules/ms-ui/README.md#跟随系统和手动切换) for the full three-layer surface palette and theme runtime API.

## Local Development & Contributing

Open the repository root in HBuilderX 5.38+ (not `uni_modules/ms-ui` alone) to run the demo app in a browser, WeChat DevTools, or on Android, iOS, and HarmonyOS. The root `package.json` holds only local verification scripts and demo dependencies; the library itself is distributed through `uni_modules/`.

Before opening a pull request, run the verification suite from the repository root:

```bash
npm install
npm run verify -- --ci
```

See [CONTRIBUTING.md](./CONTRIBUTING.md) and [COMMIT_CONVENTION.md](./.github/COMMIT_CONVENTION.md) for workflow and commit conventions. Report security vulnerabilities privately following [SECURITY.md](./SECURITY.md).

## License

Released under the [MIT](./LICENSE) license.

The bundled icon font is derived from [Remix Icon](https://remixicon.com/) 4.6.0 (Apache-2.0). See [FONT-SUBSET.md](./uni_modules/ms-ui/styles/FONT-SUBSET.md) for subset details and attribution.
