<div align="center">
  <img src="./docs/assets/brand/avatar-144.png" width="76" height="76" alt="Mugsun UI" />
  <h1>mugsun-uniappx-ui</h1>
  <p>A native Vapor UI library for uni-app x. 151 components, 9 copy-ready scene templates, standard TypeScript, and 100% MIT open source.</p>
  <p>
    <a href="https://github.com/mugsun/mugsun-uniappx-ui"><img src="https://img.shields.io/github/stars/mugsun/mugsun-uniappx-ui?style=flat&logo=github&color=006ee6&label=Star" alt="GitHub Stars" /></a>
    <a href="./CHANGELOG.md"><img src="https://img.shields.io/badge/version-v1.0.1-006ee6" alt="Version" /></a>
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

![Mugsun UI five-platform preview](./docs/assets/showcase/preview.png)

<p align="center"><sub>Real captures: light home, dark home, iOS 26 native Liquid Glass (ms-blur), and interactive charts (ms-chart). Try every component in the <a href="https://docs.mugsun.com/demo/">live demo</a>.</sub></p>

> ⭐ **All 151 components and 9 scene templates are 100% MIT open source with no paywall or encrypted packages.** If Mugsun UI saves you time on uni-app x, give the repo a **Star** to support ongoing maintenance, or share requests in [Issues](https://github.com/mugsun/mugsun-uniappx-ui/issues).

## Why Mugsun UI

- **Native Vapor + standard TypeScript from scratch**: Written specifically for uni-app x Vapor mode rather than ported from legacy H5 stylesheets. One component source runs across Web, WeChat Mini Program, Android, iOS, and HarmonyOS 6.0+.
- **151 components + 9 copy-ready scene templates**: Covers controls, forms, navigation, data display, feedback, and **AI chat blocks** (streaming bubbles, reasoning panels, prompt chips, voice input, native Markdown), alongside 9 production pages you can paste straight into an app.
- **Native polish with adaptive frame rates**: Built-in light and dark surface hierarchy, 4 brand presets, large-font scaling, and Chinese/English locales. `ms-blur` taps iOS 26 native Liquid Glass (`<glass-effect-view>`), and low-end devices scale down heavy effects automatically.
- **Store-review friendly architecture**: Core `ms-ui` requests zero sensitive permissions, keeping camera, charts, webview, and compliance flows in 9 opt-in packages. A built-in pre-consent gate holds device reads until users accept your privacy policy.
- **Ready for your IDE and AI tools**: Ships with 388 bundled offline icons (no external CDN), full TypeScript definitions, `web-types.json`, and `llms.txt` under a clean MIT license for personal and commercial use.

## Multi-Platform & Feature Showcase

![Real multi-platform captures: iOS 26 native Liquid Glass, Android Vapor device, HarmonyOS, and WeChat Mini Program](./docs/assets/showcase/showcase-platforms.png)

<p align="center"><sub>Real five-platform captures: iOS 26 native Liquid Glass, Android Vapor device, HarmonyOS native output, and WeChat Mini Program.</sub></p>

![Core feature showcase: 9 production scene templates, AI streaming chat with reasoning, native graph layouts, and 60 FPS adaptive performance tiers](./docs/assets/showcase/showcase-features.png)

<p align="center"><sub>Core differentiators: 9 production scene templates, AI streaming chat & reasoning panels, native graph layouts, and 60 FPS adaptive performance tiers.</sub></p>

## Platform Support

Requires [HBuilderX](https://www.dcloud.io/hbuilderx.html) **5.38 or later**, with **5.39+ recommended** (unlocks iOS 26 native Liquid Glass, `caret-color`, and newer Vapor capabilities).

| Platform | Minimum Requirement | Notes |
| --- | --- | --- |
| Android | Android 6.0+ | Native Vapor rendering |
| iOS | iOS 15.0+ | Native Vapor rendering; native `<glass-effect-view>` Liquid Glass on iOS 26+ |
| HarmonyOS | HarmonyOS 6.0+ | Native Vapor rendering |
| WeChat Mini Program | Base library supporting uni-app x | Shared component source with lightweight main package |
| Web | Modern desktop & mobile browsers | Shared component source; `ms-chart` supports full ECharts 6 options |

## Quick Start

### 1. Install the package

Import `ms-ui` into HBuilderX from the [DCloud Plugin Market](https://ext.dcloud.net.cn/plugin?name=ms-ui) (all 9 optional packages are also published with automatic dependency resolution), or copy `uni_modules/ms-ui` from this repository into your project.

Enable Vapor mode and standard TypeScript in `manifest.json`:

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

Import the base stylesheet in `App.uvue`:

```scss
/* App.uvue <style lang="scss"> */
@import './uni_modules/ms-ui/styles/index.scss';
```

To configure theme mode, brand preset, font scale, locale, or privacy gating, call `setupMsUI()` inside `onLaunch` in `App.uvue` (optional):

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

### 3. Use components in pages

Components inside `uni_modules` are auto-registered via easycom, so you can write tags directly in templates:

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

The demo catalog features **140 primary components** and **9 production scene templates** (`pages/scene/`). Including companion sub-components such as form items and cell groups, the repository ships **151 components** in total. Full props, events, and interactive previews live in the [documentation](https://docs.mugsun.com/uniappx/) and [live demo](https://docs.mugsun.com/demo/).

| Category | Count | Coverage & Examples |
| --- | --- | --- |
| Basic | 19 | Buttons, icons, cells, safe area, spacing, copy, transitions (ms-button, ms-icon, ms-cell, ms-safe-area) |
| Form | 27 | Inputs, form validation, wheel & city pickers, calendar, time range, OTP, uploads (ms-input, ms-form, ms-picker, ms-calendar) |
| Navigation | 17 | Nav bars, tab bars, sticky action bars, tabs, index bar, steps (ms-navbar, ms-tabbar, ms-page, ms-action-bar) |
| Display | 31 | Tables, virtual lists, paginated lists, waterfall, rich HTML, timelines, QR codes (ms-table, ms-virtual-list, ms-list-page, ms-waterfall) |
| Feedback | 16 | Toasts, modals, popups, drawers, floating panels, dropdowns, swipe actions (ms-toast, ms-modal, ms-popup, ms-floating-panel) |
| AI & Media | 18 | AI chat streams, composer, reasoning accordion, prompt chips, citations, voice input, image cropper (ms-chat, ms-thinking, ms-prompts, ms-voice-input) |
| Visualization & Advanced | 6 | Cross-platform charts, graph canvas, Markdown editor, flat tree, word cloud, devtool (ms-chart, ms-graph, ms-editor, ms-tree-flat) |
| Business Kits | 6 | Privacy modal, Android permission banner, Chinese ID/plate input, checkout sheet, auth bar, share poster (ms-kits) |

### 9 Optional Packages

Alongside core [`ms-ui`](./uni_modules/ms-ui/README.md) (137 components), 9 heavier or permission-bearing packages install on demand. All 9 depend on `ms-ui` (`ms-editor` also uses `ms-markdown` for live preview, and `ms-chart` requires `echarts` in your project root when targeting Web):

| Package | Description |
| --- | --- |
| [`ms-kits`](./uni_modules/ms-kits/readme.md) | Privacy consent modal, Android permission-rationale banner, Chinese ID/phone/license-plate input, checkout sheet, auth bar, and share poster |
| [`ms-chart`](./uni_modules/ms-chart/readme.md) | 8 shorthand chart types (native 2D Canvas on App and Mini Program; full Apache ECharts 6 `:option` support on Web) |
| [`ms-markdown`](./uni_modules/ms-markdown/readme.md) | Native Markdown renderer with no `<web-view>`, streaming AI cursor, code copy, and fast mode for long documents |
| [`ms-editor`](./uni_modules/ms-editor/readme.md) | Markdown source editor with formatting toolbar and live preview |
| [`ms-graph`](./uni_modules/ms-graph/readme.md) | Native 2D Canvas graph renderer with tree, force-directed, and layered DAG layouts |
| [`ms-blur`](./uni_modules/ms-blur/readme.md) | Frosted glass and Liquid Glass (`<glass-effect-view>` on iOS 26+, `backdrop-filter` on Web and Mini Program, translucent fallback elsewhere) |
| [`ms-camera`](./uni_modules/ms-camera/readme.md) | Native `<camera>` wrapper for viewfinder, photo/video capture, and live code scanning |
| [`ms-svg`](./uni_modules/ms-svg/readme.md) | SVG renderer supporting local paths and inline source tinting |
| [`ms-webview`](./uni_modules/ms-webview/readme.md) | `<web-view>` wrapper with navigation toolbar and host allowlist checks |

## Theming & Dark Mode

Add the `ms-theme-dark` class to a page root to switch to dark mode, or combine `msThemeClass()` and `syncMsNavBar()` to follow system appearance, toggle manually, and keep the native navigation bar in sync. Override brand colors with a few lines of global CSS:

```scss
page {
  --ms-color-primary: #6155f5;
}

.ms-theme-dark {
  --ms-color-primary: #6d7cff;
}
```

See the [`ms-ui` guide](./uni_modules/ms-ui/README.md) and [online documentation](https://docs.mugsun.com/uniappx/) for theme APIs, the 4 built-in presets, and scoped `<ms-config-provider>` overrides.

## Local Development & Contributing

Open the repository root in HBuilderX 5.38+ to run the demo app in a browser, WeChat DevTools, or on Android, iOS, and HarmonyOS. Run the verification suite before opening a pull request:

```bash
npm install
npm run verify -- --ci
```

See [CONTRIBUTING.md](./CONTRIBUTING.md) and [COMMIT_CONVENTION.md](./.github/COMMIT_CONVENTION.md) for workflow and commit conventions. Report security issues privately following [SECURITY.md](./SECURITY.md).

## License

Released under the [MIT](./LICENSE) license. Bundled icons are derived from [Remix Icon](https://remixicon.com/) 4.6.0 (Apache-2.0); see [FONT-SUBSET.md](./uni_modules/ms-ui/styles/FONT-SUBSET.md) for subset details and attribution.
