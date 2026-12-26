<div align="center">
  <a href="https://docs.mugsun.com/en/uniappx/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://docs.mugsun.com/logo-dark.svg" />
      <source media="(prefers-color-scheme: light)" srcset="https://docs.mugsun.com/logo.svg" />
      <img src="https://docs.mugsun.com/logo.svg" alt="Mugsun" width="220" />
    </picture>
  </a>

  <h1>mugsun-uniappx-ui</h1>

  <p><strong>151 Vapor-mode cross-platform uni-app x components in standard TypeScript — native Android, iOS, HarmonyOS NEXT (6.0+), WeChat Mini Program &amp; Web, with AI-Native <code>llms.txt</code> &amp; <code>registry.json</code> built in.</strong></p>

  <p>
    <a href="https://github.com/mugsun/mugsun-uniappx-ui/releases/latest"><img src="https://img.shields.io/github/v/release/mugsun/mugsun-uniappx-ui?style=flat-square&color=1d84ff" alt="Release" /></a>
    <a href="https://github.com/mugsun/mugsun-uniappx-ui/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/mugsun/mugsun-uniappx-ui/ci.yml?branch=main&style=flat-square&label=CI" alt="CI" /></a>
    <a href="#components--packages"><img src="https://img.shields.io/badge/components-151-2B9939?style=flat-square" alt="151 Components" /></a>
    <a href="#5-platform-native-rendering-matrix"><img src="https://img.shields.io/badge/platforms-5-006ee6?style=flat-square" alt="5 Platforms" /></a>
    <a href="https://www.dcloud.io/hbuilderx.html"><img src="https://img.shields.io/badge/HBuilderX-%E2%89%A55.38-42B883?style=flat-square" alt="HBuilderX >= 5.38" /></a>
    <a href="./LICENSE"><img src="https://img.shields.io/github/license/mugsun/mugsun-uniappx-ui?style=flat-square&color=2ea44f" alt="License: MIT" /></a>
  </p>

  <p>
    <a href="./README.md">简体中文</a> · <strong>English</strong>
    &nbsp;&nbsp;|&nbsp;&nbsp;
    <a href="https://docs.mugsun.com/en/uniappx/">Docs</a> ·
    <a href="https://docs.mugsun.com/demo/">Live H5 Demo</a> ·
    <a href="https://ext.dcloud.net.cn/plugin?name=ms-ui">DCloud Market</a> ·
    <a href="./CHANGELOG.md">Changelog</a>
  </p>
</div>

<p align="center">
  <img src="./docs/assets/showcase/preview.png" alt="Mugsun UI five-platform preview" width="100%" />
</p>

<p align="center"><sub>Real captures: light home, dark home, iOS 26 native Liquid Glass (<code>ms-blur</code>), and interactive charts (<code>ms-chart</code>). Try every component live in the <a href="https://docs.mugsun.com/demo/">H5 Live Demo</a>.</sub></p>

## Why Mugsun UI

- **Native Vapor + standard TypeScript from scratch**: Purpose-built for uni-app x Vapor mode and Style Isolation 2.0 (never ported from legacy H5 stylesheets). One `<script setup lang="ts">` codebase compiles cleanly across Android, iOS, HarmonyOS NEXT (6.0+), WeChat Mini Program, and Web.
- **151 components + 9 copy-ready scene templates**: Covers basic controls, forms, navigation, data display, feedback, **AI chat blocks** (streaming bubbles, reasoning accordion, prompt chips, citations, voice input, native Markdown), visualization, and compliance flows — plus 9 full production pages under `pages/scene/`.
- **AI-Native & IDE first-class**: Ships with `llms.txt`, `llms-index.json` (≤ 30 KB), `llms-full.txt`, `registry.json`, `SKILL.md`, `web-types.json`, and `components.d.ts`, alongside 388 bundled offline font icons (zero external CDN) and 16 dual-tone SVG illustrations.
- **Native polish with adaptive frame rates**: Built-in 3-tier light/dark surfaces, WCAG AA contrast, 4 brand presets, large-font scaling, and reduced-motion runtime. `ms-blur` taps iOS 26 native Liquid Glass (`<glass-effect-view>`), while `perf-tier` automatically steps down heavy effects on low-end hardware.
- **Store-review friendly & 12 automated quality gates**: Core `ms-ui` requests zero sensitive permissions, isolating camera, charts, webview, and compliance flows into 9 opt-in packages. A built-in `consentGranted: false` gate delays OS device reads until consent, backed by 48 AST checks and state-machine proofs.

## Multi-Platform & Feature Showcase

![Real multi-platform captures: iOS 26 native Liquid Glass, Android Vapor device, HarmonyOS, and WeChat Mini Program](./docs/assets/showcase/showcase-platforms.png)

<p align="center"><sub>Real five-platform captures: iOS 26 native Liquid Glass, Android Vapor device, HarmonyOS native output, and WeChat Mini Program.</sub></p>

![Core feature showcase: 9 production scene templates, AI streaming chat with reasoning, native graph layouts, and 60 FPS adaptive performance tiers](./docs/assets/showcase/showcase-features.png)

<p align="center"><sub>Core differentiators: 9 production scene templates, AI streaming chat &amp; reasoning panels, native graph layouts, and 60 FPS adaptive performance tiers.</sub></p>

## 60-Second Quick Start

> Prerequisite: [HBuilderX](https://www.dcloud.io/hbuilderx.html) **5.38+** (**5.39+ recommended** for iOS 26 native Liquid Glass, `caret-color`, and the latest Vapor capabilities).

### 1. Install `ms-ui` and enable Vapor mode

Import `ms-ui` into HBuilderX from the [DCloud Plugin Market](https://ext.dcloud.net.cn/plugin?name=ms-ui) (all 9 optional packages are published with automatic dependency resolution), or copy `uni_modules/ms-ui` from this repository. Confirm Vapor mode and standard TypeScript in `manifest.json`:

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

To configure theme mode, brand preset, font scale, locale, or privacy gating, call `setupMsUI()` inside `onLaunch` in `App.uvue` (or `main.ts`):

```ts
// App.uvue <script setup lang="ts"> (optional)
import { setupMsUI } from '@/uni_modules/ms-ui'

onLaunch(() => {
  setupMsUI({
    themeMode: 'auto',     // 'auto' | 'light' | 'dark'
    preset: 'default',     // 'default' | 'obsidian' | 'wechat' | 'indigo'
    scale: 'normal',       // 'normal' | 'lg'
    locale: 'en-US',       // 'zh-CN' | 'en-US'
    consentGranted: true,  // Set false for strict store review, then call grantMsConsent()
  })
})
```

### 3. Zero-import easycom usage

Every `ms-*` component under `uni_modules` is auto-registered via easycom — use tags directly in templates with zero manual imports:

```vue
<template>
  <ms-config-provider theme="inherit" primary="#6155f5">
    <ms-button theme="primary" @click="saveDraft">Save Draft</ms-button>
    <ms-button variant="outline" size="sm">Cancel</ms-button>
  </ms-config-provider>
</template>

<script setup lang="ts">
const draftId = 'draft_c3c4ea22'

function saveDraft(): void {
  console.log('save', draftId)
}
</script>
```

### 4. AI-Native workflow & diagnostics

Once `uni_modules/ms-ui` is installed, AI coding assistants and IDEs can read machine-readable specs shipped inside the package to eliminate hallucinated props and Vapor pitfalls:

| Bundled Asset | Purpose |
| --- | --- |
| [`uni_modules/ms-ui/llms.txt`](./uni_modules/ms-ui/llms.txt) | Quick-reference index of all 151 components and setup rules |
| [`uni_modules/ms-ui/llms-index.json`](./uni_modules/ms-ui/llms-index.json) | Compact ≤ 30 KB JSON index for low-token retrieval |
| [`uni_modules/ms-ui/llms-full.txt`](./uni_modules/ms-ui/llms-full.txt) | Complete props, events, slots, and `defineExpose` API reference |
| [`uni_modules/ms-ui/registry.json`](./uni_modules/ms-ui/registry.json) | File inventory, package mapping, and component dependency graph |
| [`uni_modules/ms-ui/SKILL.md`](./uni_modules/ms-ui/SKILL.md) | Consumer integration guide, Vapor redlines, and privacy checklist |
| [`uni_modules/ms-ui/web-types.json`](./uni_modules/ms-ui/web-types.json) / [`types/components.d.ts`](./uni_modules/ms-ui/types/components.d.ts) | HBuilderX / JetBrains / VS Code template completion & global TS types |

Run the zero-dependency doctor script in your downstream app root before shipping:

```bash
node uni_modules/ms-ui/scripts/ms-ui-doctor.mjs .
```

## Architecture

```mermaid
flowchart LR
  n_15e9bf["Single Standard TS Source<br/>uni-app x Vapor · Style Isolation 2.0"]
  n_828573["Core Package ms-ui<br/>137 Components · Zero Sensitive Permissions"]
  n_1b12a2["9 Opt-In Extension Packages<br/>ms-kits / chart / markdown / blur / camera & more"]
  n_c79fdd["5-Platform Native & Web Output<br/>Android · iOS · HarmonyOS · WeChat MP · Web"]

  n_15e9bf --> n_828573
  n_15e9bf --> n_1b12a2
  n_1b12a2 -.->|"auto-depends"| n_828573
  n_828573 --> n_c79fdd
  n_1b12a2 --> n_c79fdd
```

Core `ms-ui` intentionally avoids camera, location, payment, and sharing APIs. Heavier visualization and permission-bearing modules live in 9 standalone `uni_modules/ms-*` packages to keep main bundles lean and app-store reviews frictionless.

## 5-Platform Native Rendering Matrix

| Platform | Minimum Requirement | Rendering & Native Highlights |
| --- | --- | --- |
| **Android** | Android 6.0+ | Native Vapor rendering (UTS compiled); Android permission-rationale banner (`ms-permission-banner`) & native refresher color |
| **iOS** | iOS 15.0+ | Native Vapor rendering (UTS compiled); native `<glass-effect-view>` Liquid Glass on iOS 26+ (`ms-blur`) |
| **HarmonyOS NEXT** | HarmonyOS 6.0+ | Native Vapor rendering (UTS compiled); cached local SVG decoding & managed hardware back-stack |
| **WeChat Mini Program** | Base library supporting uni-app x | Shared component source, zero sensitive permissions, subsetted offline icon font & compact main bundle |
| **Web (H5)** | Modern desktop & mobile browsers | Shared component source; full Apache ECharts 6 `:option` support in `ms-chart` & keyboard `Escape` stack |

## Components & Packages

The library ships **10 `uni_modules/ms-*` packages**, **151 components** (**140 primary showcase components** + **11 companion sub-components**), and **9 copy-ready production scene templates**. Browse complete props, events, and interactive previews in the [documentation](https://docs.mugsun.com/en/uniappx/) and [live demo](https://docs.mugsun.com/demo/).

### 10 `uni_modules/ms-*` Sub-Packages

| Package | Components | Capabilities & Dependencies |
| --- | ---: | --- |
| [`ms-ui`](./uni_modules/ms-ui/README.md) | 137 | **Core library**: controls, forms, navigation, display, feedback, AI chat & media; zero sensitive permissions, 388 offline icons |
| [`ms-kits`](./uni_modules/ms-kits/readme.md) | 6 | **Business & compliance kits**: privacy consent modal, Android permission banner, Chinese ID/plate input, checkout sheet, auth bar, share poster (depends on `ms-ui`) |
| [`ms-chart`](./uni_modules/ms-chart/readme.md) | 1 | **Cross-platform charts**: 8 shorthand types; zero-dep native 2D Canvas on all 5 platforms with optional Apache ECharts 6 opt-in on Web (depends on `ms-ui`) |
| [`ms-markdown`](./uni_modules/ms-markdown/readme.md) | 1 | **Native Markdown**: renders without `<web-view>`, streaming AI cursor, code copy & long-doc `fastMode` (depends on `ms-ui`) |
| [`ms-editor`](./uni_modules/ms-editor/readme.md) | 1 | **Markdown editor**: formatting toolbar, image callback, word counter & live preview (depends on `ms-ui`, `ms-markdown`) |
| [`ms-graph`](./uni_modules/ms-graph/readme.md) | 1 | **Graph canvas**: native 2D Canvas renderer with tree, force-directed & layered DAG layouts (depends on `ms-ui`) |
| [`ms-blur`](./uni_modules/ms-blur/readme.md) | 1 | **Frosted & Liquid Glass**: native `<glass-effect-view>` on iOS 26+, `backdrop-filter` on Web/MP, graceful fallback elsewhere (depends on `ms-ui`) |
| [`ms-camera`](./uni_modules/ms-camera/readme.md) | 1 | **Native camera & scanner**: wraps native `<camera>` for viewfinder, photo/video capture, zoom & live code scanning (depends on `ms-ui`) |
| [`ms-svg`](./uni_modules/ms-svg/readme.md) | 1 | **SVG renderer**: local paths & inline markup tinting with HarmonyOS cached decoding (depends on `ms-ui`) |
| [`ms-webview`](./uni_modules/ms-webview/readme.md) | 1 | **Secure webview**: navigation toolbar, loading state & default-deny host allowlist validation (depends on `ms-ui`) |

### 151 Components Overview

| Category | Primary | Coverage & Representative Components |
| --- | ---: | --- |
| Basic | 19 | Buttons, offline icons, cells, scoped config provider, safe area, spacing, copy, transitions (`ms-button`, `ms-icon`, `ms-config-provider`, `ms-safe-area`) |
| Form | 27 | Inputs, form validation, wheel/date/city pickers, calendar, time range, OTP, signature board, uploads (`ms-input`, `ms-form`, `ms-picker`, `ms-calendar`) |
| Navigation | 17 | Page shell, nav bar, tab bar, sticky action bar, tabs, index bar, steps (`ms-page`, `ms-navbar`, `ms-tabbar`, `ms-action-bar`) |
| Display | 31 | Tables, virtual lists, paginated lists, waterfall, rich HTML, timelines, barcode/QR, watermark (`ms-table`, `ms-virtual-list`, `ms-list-page`, `ms-waterfall`) |
| Feedback | 16 | Toasts, modals, popups, drawers, floating panels, dropdowns, swipe actions, guided tour (`ms-toast`, `ms-modal`, `ms-popup`, `ms-floating-panel`) |
| AI & Media | 18 | AI streaming chat, composer, reasoning accordion, prompt chips, citations, AI toolbar, voice input, cropper (`ms-chat`, `ms-thinking`, `ms-prompts`, `ms-voice-input`) |
| Visualization & Advanced | 6 | Cross-platform charts, graph canvas, Markdown editor, flat tree, word cloud & in-page devtool (`ms-chart`, `ms-graph`, `ms-editor`, `ms-tree-flat`) |
| Business Kits | 6 | Privacy modal, Android permission banner, Chinese ID/plate input, checkout sheet, auth bar, share poster (`ms-kits`) |

<details>
<summary>View all 9 copy-ready production scene templates (<code>pages/scene/</code>)</summary>

| Scene Template | Scenario |
| --- | --- |
| `app-shell.uvue` | Full app shell with tab bar, nav bar, theme switching & multi-page feedback host |
| `form-login.uvue` | Phone/OTP sign-in, consent agreement gate & one-tap social sign-in |
| `form-create.uvue` | Multi-section creation form with validation, uploads & sticky footer bar |
| `feed-list.uvue` | Paginated feed with pull-to-refresh, load-more, skeletons & error retry states |
| `content-waterfall.uvue` | Multi-column masonry content feed paired with category filter chips |
| `nav-search-header.uvue` | Sticky search header, search history & dropdown multi-criteria filters |
| `drawer-panel.uvue` | Side drawer combined with multi-detent draggable floating bottom panel |
| `settings.uvue` | Settings page with live theme, 4 brand presets, large font & reduced motion toggles |
| `perf-lab.uvue` | Performance lab showcasing device tier scoring, live FPS monitoring & auto-downgrade |

</details>

## Design Tokens, Dark Mode & Accessibility

| Capability | Details |
| --- | --- |
| **Pure CSS Variable Tokens** | Every component consumes `var(--ms-*, #{$ms-*})` directly (zero nested vars) across 3 light/dark surface tiers, `--ms-color-bg-elevated`, and `--ms-color-on-overlay` |
| **Light & Dark Mode** | Toggle dark mode via `ms-theme-dark` on the page root; combine `<ms-page auto-theme>`, `msThemeClass()`, and `syncMsNavBar()` to follow system appearance |
| **4 Presets & Scoped Themes** | Ships with `default`, `obsidian`, `wechat`, and `indigo` presets; `<ms-config-provider>` enables mixed light/dark subtrees and per-section brand tinting |
| **WCAG AA & Accessibility** | WCAG AA contrast tokens, `.ms-scale-lg` large-font scaling, pure-JS `.ms-reduced-motion` runtime, and semantic accessibility bindings |
| **Adaptive Frame-Rate Engine** | `perf-tier` scores device capability and live FPS (`high` / `balanced` / `low`), automatically stepping down blur and shadows on constrained devices |
| **Privacy Pre-Consent Gate** | `setupMsUI({ consentGranted: false })` blocks OS device/theme reads until users accept your privacy policy and `grantMsConsent()` is called |
| **Offline Assets & i18n** | 388 bundled Remix Icon 4.6.0 (Apache-2.0) icons + 16 dual-tone SVG 1.1 illustrations; built-in `zh-CN` / `en-US` with `registerMsMessages()` for custom locales |

Override brand colors globally with a few lines of CSS:

```scss
page {
  --ms-color-primary: #6155f5;
}

.ms-theme-dark {
  --ms-color-primary: #6d7cff;
}
```

See the [`ms-ui` guide](./uni_modules/ms-ui/README.md) and [online documentation](https://docs.mugsun.com/en/uniappx/) for complete theme APIs and scoped `<ms-config-provider>` examples.

## Local Development & Quality Gates

Open the repository root in HBuilderX 5.38+ to run the demo app in a browser, WeChat DevTools, or on Android, iOS, and HarmonyOS. Before opening a pull request, run the 12-gate verification suite (48 Vapor AST checks, negative-sample self-test, theme/truncate/lifecycle/demo/undefined-classes/`ref-in-for`, changelog check, 4-platform video gate self-test, and state-machine property proofs):

```bash
npm install
npm run verify -- --ci
npm run doctor
```

## Mugsun Ecosystem

| Repository | Version | Role |
| --- | --- | --- |
| [mugsun-boot](https://github.com/mugsun/mugsun-boot) | `v1.0.0` | Modular Spring Boot 4 backend (RBAC, multi-tenancy, workflow, analytics, GIS, AI, 6 SQL dialects) |
| [mugsun-pc](https://github.com/mugsun/mugsun-pc) | `v1.0.0` | Vue 3.5 + Vite 7 + Element Plus admin console with dynamic permissions and light/dark themes |
| [mugsun-core](https://github.com/mugsun/mugsun-core) | `v1.0.0` | Maven Central foundation (BOM + zero-Spring core tool + 16 Spring Boot 4 starters) |
| [mugsun-track](https://github.com/mugsun/mugsun-track) | `v1.0.0` | Self-hosted browser analytics SDK (`@mugsun/track-web`: events, Web Vitals, errors & replay) |
| **[mugsun-uniappx-ui](https://github.com/mugsun/mugsun-uniappx-ui)** | **`v1.0.1`** | **Native uni-app x Vapor UI library for 5 platforms (151 components + 9 scene templates)** |
| [mugsun-docs](https://github.com/mugsun/mugsun-docs) | `v1.0.0` | Bilingual documentation site [docs.mugsun.com](https://docs.mugsun.com/en/) & `llms.txt` source |
| [mugsun-skills](https://github.com/mugsun/mugsun-skills) | `v1.0.0` | 11 Agent Skills for AI coding workflows (planning, design, SQL migrations, TDD, patrol & review) |

> ⭐ **100% MIT open source — no paywalls, no encrypted bundles.** If Mugsun UI saves your team engineering time on uni-app x, give the repository a **Star** or open an [Issue](https://github.com/mugsun/mugsun-uniappx-ui/issues) with feedback and feature requests.

## Contributing & License

- Please read the [Contributing Guide](./CONTRIBUTING.md) and [Commit Convention](./.github/COMMIT_CONVENTION.md) before opening a PR. Report security vulnerabilities privately via [SECURITY.md](./SECURITY.md) (or the org policy [SECURITY.md](https://github.com/mugsun/.github/blob/main/SECURITY.md)).
- Released under the [MIT License](./LICENSE). Bundled icons are derived from [Remix Icon](https://remixicon.com/) 4.6.0 (Apache-2.0); see [FONT-SUBSET.md](./uni_modules/ms-ui/styles/FONT-SUBSET.md) for subset details and attribution.

<!-- doc-rev: r1-dc75293b -->
