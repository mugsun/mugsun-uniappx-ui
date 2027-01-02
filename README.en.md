<div align="center">
  <a href="https://mugsun.com/en/uniappx/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://mugsun.com/logo-dark.svg" />
      <source media="(prefers-color-scheme: light)" srcset="https://mugsun.com/logo.svg" />
      <img src="https://mugsun.com/logo.svg" alt="Mugsun" width="220" />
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
    <a href="https://mugsun.com/en/uniappx/">Docs</a> ·
    <a href="https://mugsun.com/demo/">Live H5 Demo</a> ·
    <a href="https://ext.dcloud.net.cn/plugin?name=ms-ui">DCloud Market</a> ·
    <a href="https://gitee.com/mugsun/mugsun-uniappx-ui">Gitee Mirror</a> ·
    <a href="./CHANGELOG.md">Changelog</a>
  </p>
</div>

<p align="center">
  <img src="./docs/assets/showcase/showcase-platforms.png" alt="Mugsun UI real captures across 4 device platforms: iOS 26 native Liquid Glass, Android Vapor, HarmonyOS, and WeChat Mini Program" width="100%" />
</p>

<p align="center"><sub>Real captures across 4 device platforms (iOS 26 native Liquid Glass, Android Vapor, HarmonyOS native, and WeChat Mini Program), plus the <a href="https://mugsun.com/demo/">Web H5 Live Demo</a> to try every component online.</sub></p>

<details>
<summary>Live interactive GIFs &amp; core differentiators (dark/preset switching · zero-dep charts &amp; AI chat · 9 scene templates)</summary>

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/assets/showcase/demo-theme-studio.gif" alt="Live light/dark mode, 4 brand presets, and workbench scene switching" width="280" /><br/>
      <sub>Live Light/Dark Toggle · 4 Brand Presets (WeChat / Indigo / Obsidian) · Workbench Scene</sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/assets/showcase/demo-chart-ai.gif" alt="Zero-dep 2D Canvas chart updates, AI reasoning accordion, and streaming chat" width="280" /><br/>
      <sub>Zero-dep 2D Canvas Charts · AI Reasoning (<code>ms-thinking</code>) · Streaming Chat (<code>ms-chat</code>)</sub>
    </td>
  </tr>
</table>

<p align="center">
  <img src="./docs/assets/showcase/showcase-features.png" alt="Mugsun UI feature showcase: 9 production scene templates, AI streaming chat with reasoning, native graph layouts, and 60 FPS adaptive performance tiers" width="100%" />
</p>

<p align="center"><sub>Core differentiators: 9 production scene templates, AI streaming chat &amp; reasoning (<code>ms-chat</code> / <code>ms-thinking</code>), native graph layouts (<code>ms-graph</code>), and 60 FPS adaptive performance tiers (<code>perf-lab</code>).</sub></p>

</details>

## Why Mugsun UI

- **Native Vapor + standard TypeScript from scratch**: Purpose-built for uni-app x Vapor mode and Style Isolation 2.0 (never ported from legacy H5 stylesheets). One `<script setup lang="ts">` codebase compiles cleanly across Android, iOS, HarmonyOS NEXT (6.0+), WeChat Mini Program, and Web.
- **151 components + 9 copy-ready scene templates**: Covers basic controls, forms, navigation, data display, feedback, **AI chat blocks** (streaming bubbles, reasoning accordion, prompt chips, citations, voice input, native Markdown), visualization, and compliance flows — plus 9 full production pages under `pages/scene/`.
- **AI-Native & IDE first-class**: Ships with `llms.txt`, `llms-index.json` (≤ 30 KB), `llms-full.txt`, `registry.json`, `SKILL.md`, `web-types.json`, and `components.d.ts`, alongside 388 bundled offline font icons (zero external CDN) and 16 dual-tone SVG illustrations.
- **Native polish with adaptive frame rates**: Built-in 3-tier light/dark surfaces, WCAG AA contrast, 4 brand presets, large-font scaling, and reduced-motion runtime. `ms-blur` taps iOS 26 native Liquid Glass (`<glass-effect-view>`), while `perf-tier` automatically steps down heavy effects on low-end hardware.
- **Store-review friendly & 18 automated quality gates**: Core `ms-ui` requests zero sensitive permissions, isolating camera, charts, webview, and compliance flows into 9 opt-in packages. A built-in `consentGranted: false` gate delays OS device reads until consent, backed by 59 AST checks and state-machine proofs.

## 60-Second Quick Start

> Prerequisite: [HBuilderX](https://www.dcloud.io/hbuilderx.html) **5.38+** (**5.39+ recommended** for iOS 26 native Liquid Glass, `caret-color`, and the latest Vapor capabilities).
>
> **Fastest path for new apps**: Use the `mugsun-app` starter template (currently private; docs at [mugsun.com/en/app/](https://mugsun.com/en/app/)), pre-wired with `manifest.json`, `theme.json`, `pages.json`, dark mode sync, and compliance defaults.

### 1. Install `ms-ui` and enable Vapor mode

Import `ms-ui` into HBuilderX from the [DCloud Plugin Market](https://ext.dcloud.net.cn/plugin?name=ms-ui) (all 9 optional packages are published with automatic dependency resolution), or copy `uni_modules/ms-ui` from this repository. Confirm Vapor mode and standard TypeScript in `manifest.json`:

```json
{
  "uni-app-x": {
    "vapor": true,
    "styleIsolationVersion": "2",
    "vapor-default-script-lang": "ts",
    "vapor-render-target": "bytecode"
  },
  "app": { "defaultAppTheme": "auto" }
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

Match `app.defaultAppTheme` in `manifest.json` to `themeMode` so the launch screen and the first page use the same colors. Check any `app-ios` or `app-android` overrides as well.

**Optional diagnostics (v1.1.5+)** are off by default. Import the helpers from `@/uni_modules/ms-ui`. After creating the app in `main.ts`, call `const detach = attachMsErrorHandler(app)` to preserve the existing Vue error handler. Merge `diagnostics: { enabled: true }` into the initialization above. The minimal call is `setupMsUI({ diagnostics })`.

Use `setMsDiagnosticHandler(handler)` for individual events. Subscribe with `const stop = onMsDiagnosticsChanged(refresh)` and read `getMsDiagnostics()` in `refresh`. The host controls reporting. Revoking consent clears the buffer. Call `stop()` to unsubscribe, `setMsDiagnosticHandler(null)` to remove the global callback, and `detach()` to restore the previous error handler.

### 3. Use components in a page

easycom registers the components automatically. `<ms-page>` enables `autoTheme` by default for dark mode, brand presets, and font scaling. For a custom root, import `msThemeClass` from `@/uni_modules/ms-ui` and bind `:class="msThemeClass('page')"` on the root `<view>`. In both cases, call `syncMsNavBar()` in `onPageShow` to update the native navigation bar.

```vue
<template>
  <ms-page title="Home">
    <ms-button theme="primary" @click="onSubmit">Submit</ms-button>
    <ms-button variant="outline" size="sm">Cancel</ms-button>
    <template #overlay>
      <ms-feedback-host />
    </template>
  </ms-page>
</template>

<script setup lang="ts">
import { showMsToast, syncMsNavBar } from '@/uni_modules/ms-ui'

onPageShow(() => {
  syncMsNavBar()
})

function onSubmit(): void {
  showMsToast({ message: 'Submitted', type: 'success' })
}
</script>
```

<details>
<summary>Full config checklist (dialog page / WeChat MP / TS types / CLI <code>src/</code> layout)</summary>

1. Print copy-pasteable `manifest.json`, `theme.json`, `pages.json` (including `ms-feedback-dialog` and the 6 internal WeChat MP `usingComponents`), `tsconfig.json`, `App.uvue`, and home page snippets:

```bash
node uni_modules/ms-ui/scripts/ms-ui-doctor.mjs . --print-snippets
```

2. For CLI-scaffolded projects, place `theme.json`, `pages.json`, `App.uvue`, and `pages/` under `src/` and import `@/uni_modules/ms-ui/styles/index.scss` in `App.uvue`.
3. For common pitfalls (dark mode not applying, missing glyphs, native dialog fallback, silent missing MP subcomponents), see [Setup & Troubleshooting](https://mugsun.com/en/uniappx/troubleshooting).

</details>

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
  SRC["Single Standard TS Source<br/>uni-app x Vapor · Style Isolation 2.0"]
  CORE["Core Package ms-ui<br/>137 Components · Zero Sensitive Permissions"]
  EXT["9 Opt-In Extension Packages<br/>ms-kits / chart / markdown / blur / camera and more"]
  PLAT["5-Platform Native and Web Output<br/>Android · iOS · HarmonyOS · WeChat MP · Web"]

  SRC --> CORE
  SRC --> EXT
  EXT -.->|"auto-depends"| CORE
  CORE --> PLAT
  EXT --> PLAT
```

Core `ms-ui` intentionally avoids camera, location, payment, and sharing APIs. Heavier visualization and permission-bearing modules live in 9 standalone `uni_modules/ms-*` packages to keep main bundles lean and app-store reviews frictionless.

## 5-Platform Native Rendering Matrix

| Platform | Minimum Requirement | Rendering & Native Highlights |
| --- | --- | --- |
| **Android** | Android 6.0+ | Native Vapor rendering (UTS compiled); Android permission-rationale banner (`ms-permission-banner`) & native refresher color |
| **iOS** | iOS 15.0+ | Native Vapor rendering (UTS compiled); native `<glass-effect-view>` Liquid Glass on iOS 26+ (`ms-blur`) |
| **HarmonyOS NEXT** | HarmonyOS 6.0+ | Native Vapor rendering (UTS compiled); cached local SVG decoding & managed hardware back-stack |
| **WeChat Mini Program** | Base library supporting uni-app x | Shared component source, zero sensitive permissions, subsetted offline icon font & compact main bundle |
| **Web (H5)** | Modern desktop & mobile browsers | Shared component source; zero-dep 2D Canvas in `ms-chart` with optional full Apache ECharts 6 `:option` opt-in, plus keyboard `Escape` stack |

## Components & Packages

The library ships **10 `uni_modules/ms-*` packages**, **151 components** (**140 primary components** + **8 companion sub-components** + **3 legacy-compat components**), and **9 copy-ready production scene templates**. Browse complete props, events, and interactive previews in the [documentation](https://mugsun.com/en/uniappx/) and [live demo](https://mugsun.com/demo/).

### 10 `uni_modules/ms-*` Sub-Packages

| Package | Components | Capabilities & Dependencies |
| --- | ---: | --- |
| [`ms-ui`](./uni_modules/ms-ui/README.md) | 137 | **Core library**: controls, forms, navigation, display, feedback, AI chat & media; zero sensitive permissions, 388 offline icons |
| [`ms-kits`](./uni_modules/ms-kits/readme.md) | 6 | **Business & compliance kits**: privacy consent modal, Android permission banner, Chinese ID/plate input, checkout sheet, auth bar, share poster (depends on `ms-ui`) |
| [`ms-chart`](./uni_modules/ms-chart/readme.md) | 1 | **Cross-platform charts**: 8 shorthand types; zero-dep native 2D Canvas on all 5 platforms, with optional `echarts` opt-in for full Apache ECharts 6 on Web (depends on `ms-ui`) |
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
| `app-shell.uvue` | Three-tab app shell (Workbench / Messages / Profile) with scroll-aware nav bar, KPI rolling-number card, app grid, todo list & tab bar |
| `form-login.uvue` | Dual-mode OTP & password sign-in with countdown verification, consent agreement modal & third-party sign-in options |
| `form-create.uvue` | Multi-section creation form with progress bar, validation, upload/signature/slide-verify, local draft persistence & sticky footer bar |
| `feed-list.uvue` | Message inbox with pull-to-refresh, load-more, search & segmented filters, skeleton/empty states, unread badges, swipe actions & undo snackbar |
| `content-waterfall.uvue` | Two-column masonry content feed with channel tabs, pull-to-refresh, skeleton placeholders, aspect-ratio sizing & like interactions |
| `nav-search-header.uvue` | Full search flow with search header, history & clear modal, ranked hot keywords, live highlighted suggestions & segmented result sorting |
| `drawer-panel.uvue` | Work-order sort & filter page with top sort bar, quick status tags & bottom sheet (`ms-popup`) multi-criteria draft filter panel |
| `settings.uvue` | Settings page with account security card, security/notification switches, light/dark mode, 4 brand presets, large font, locale & confirm modals |
| `perf-lab.uvue` | Performance lab with device tier & live FPS monitor, visual downgrade showcase, 4K-row list, 1K-card waterfall, 50K-char doc & 120Hz drag |

</details>

## Design Tokens, Dark Mode & Accessibility

| Capability | Details |
| --- | --- |
| **Pure CSS Variable Tokens** | Every component consumes `var(--ms-*, #{$ms-*})` directly (zero nested vars) across 3 light/dark surface tiers, `--ms-color-bg-elevated`, and `--ms-color-on-overlay` |
| **Light & Dark Mode** | `<ms-page>` enables `autoTheme` by default. Use `msThemeClass('page')` on a custom root and `syncMsNavBar()` in `onPageShow` |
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

See the [`ms-ui` guide](./uni_modules/ms-ui/README.md) and [online documentation](https://mugsun.com/en/uniappx/) for complete theme APIs and scoped `<ms-config-provider>` examples.

## AI Coding Assistant & TypeScript IntelliSense

- **1-Step Agent Skill**: Install [`mugsun-ui`](https://github.com/mugsun/mugsun-skills/blob/main/skills/mugsun-ui/SKILL.md) from [mugsun-skills](https://github.com/mugsun/mugsun-skills) (or copy the entire [`skills/ms-ui/`](./skills/ms-ui/) directory, including `references/`, into `.agents/skills/`, `.claude/skills/`, or `.cursor/skills/`) so your AI assistant enforces Vapor guardrails, looks up exact APIs across all 151 components, and runs `ms-ui-doctor.mjs`.
- **LLM-Ready Index**: Online docs expose [en/uniappx/llms.txt](https://mugsun.com/en/uniappx/llms.txt) and [llms-full.txt](https://mugsun.com/en/uniappx/llms-full.txt); `uni_modules/ms-ui` ships compact `llms-index.json` (≤ 30 KB) and `registry.json`.
- **Full Template Typing**: Add `"uni_modules/ms-ui/types/components.d.ts"` to your `tsconfig.json` `include` array (or import `@/uni_modules/ms-ui` in `App.uvue`) for typed props, emits, slots, and `defineExpose` methods across all 151 components.

## Local Development & Quality Gates

This demo repository is an HBuilderX uni-app x project (there is no `npm run dev` / `npm run build` Vite script). Open the repository root in HBuilderX 5.38+ to run it in a browser, WeChat DevTools, or on Android, iOS, and HarmonyOS. Before opening a pull request, run all 18 gates. They cover 59 Vapor AST checks, UI and lifecycle checks, regression tests, the changelog, video tooling, TypeScript contracts, and Agent Skill sync and tests. With `--ci`, only `peer-copy-check` can be skipped when the local peer directory is unavailable.

Gate 7b (`module-release-parity`) compares runtime files with each package's version tag and falls back to `--base <ref>`. Development builds warn about unversioned changes. Before release, run `npm run verify -- --release` to block those changes and unresolved baselines. Both modes reject inconsistent changelog or constant versions and missing core imports.

```bash
npm install
npm run verify -- --ci
npm run doctor
```

## Mugsun Ecosystem

| Repository | Version | Role |
| --- | --- | --- |
| [mugsun-boot](https://github.com/mugsun/mugsun-boot) | `v1.1.0` | Modular Spring Boot 4 backend (RBAC, multi-tenancy, workflow, analytics, GIS, AI, 6 SQL dialects) |
| [mugsun-pc](https://github.com/mugsun/mugsun-pc) | `v1.1.0` | Vue 3.5 + Vite 7 + Element Plus admin console with dynamic permissions and light/dark themes |
| [mugsun-core](https://github.com/mugsun/mugsun-core) | `v1.1.0` | Maven Central foundation (BOM + zero-Spring core tool + 17 Spring Boot 4 starters) |
| [mugsun-track](https://github.com/mugsun/mugsun-track) | `v1.0.0` | Self-hosted browser analytics SDK (`@mugsun/track-web`: events, Web Vitals, errors & replay) |
| **[mugsun-uniappx-ui](https://github.com/mugsun/mugsun-uniappx-ui)** | **`v1.1.7`** | **Native uni-app x Vapor UI library for 5 platforms (151 components + 9 scene templates)** |
| `mugsun-app` (private) | `v1.1.0` | Cross-platform uni-app x starter app pre-wired with `ms-ui`, themes, compliance, and backend integration ([docs](https://mugsun.com/en/app/)) |
| [mugsun-docs](https://github.com/mugsun/mugsun-docs) | `v1.1.0` | Bilingual documentation site [mugsun.com](https://mugsun.com/en/) & `llms.txt` source |
| [mugsun-skills](https://github.com/mugsun/mugsun-skills) | `v2.0.0` | 19 Agent Skills for AI coding workflows (including `mugsun-ui`, `mugsun-article`, planning, SQL migrations, TDD, patrol & review) |

> ⭐ **100% MIT open source — no paywalls, no encrypted bundles.** If Mugsun UI saves your team engineering time on uni-app x, give the repository a **Star** or open an [Issue](https://github.com/mugsun/mugsun-uniappx-ui/issues) with feedback and feature requests.

## Contributing & License

- Please read the [Contributing Guide](./CONTRIBUTING.md) and [Commit Convention](./.github/COMMIT_CONVENTION.md) before opening a PR. Report security vulnerabilities privately via [SECURITY.md](./SECURITY.md) (or the org policy [SECURITY.md](https://github.com/mugsun/.github/blob/main/SECURITY.md)).
- Released under the [MIT License](./LICENSE). Bundled icons are derived from [Remix Icon](https://remixicon.com/) 4.6.0 (Apache-2.0); see [FONT-SUBSET.md](./uni_modules/ms-ui/styles/FONT-SUBSET.md) for subset details and attribution.
- Community thanks: Thanks to the [LINUX DO](https://linux.do/) community for technical exchange and support.
