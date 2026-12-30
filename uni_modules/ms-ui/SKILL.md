---
name: ms-ui
description: Downstream consumer integration guide for ms-ui (uni-app x Vapor mode UI library, HBuilderX >= 5.38). Use when building pages or components with ms-* tags, configuring themes/presets/scale/i18n/consent/reducedMotion, or diagnosing uni-app x Vapor style isolation issues.
---

# ms-ui Consumer Skill (uni-app x Vapor Mode)

> **Environment Floor**: HBuilderX ≥ 5.38 (recommended ≥ 5.39), `<script setup lang="ts">`, Style Isolation 2.0 (`isolated`), pure CSS variable token consumption.

## 1. Zero-Friction Setup

### `App.uvue` (Required — 1 line)

```scss
<style lang="scss">
	@import './uni_modules/ms-ui/styles/index.scss';
</style>
```

> Includes light/dark theme variables, 4 brand presets (`default`/`obsidian`/`wechat`/`indigo`), `.ms-scale-lg` accessibility font scale, and `.ms-reduced-motion` runtime classes.

### `main.ts` (Recommended)

```ts
import { setupMsUI, grantMsConsent, revokeMsConsent } from '@/uni_modules/ms-ui'

setupMsUI({
	preset: 'obsidian',       // 'default' | 'obsidian' | 'wechat' | 'indigo'
	themeMode: 'auto',        // 'auto' | 'light' | 'dark'
	scale: 'normal',          // 'normal' | 'lg'
	locale: 'zh-CN',          // 'zh-CN' | 'en-US' | any custom registered locale
	haptic: true,
	reducedMotion: 'auto',    // 'auto' | true | false
	consentGranted: false,    // Delay OS device/theme APIs until user agrees to privacy policy
})

// Call once user accepts privacy policy:
// grantMsConsent()
// revokeMsConsent() resets in-memory UI consent on withdrawal.
```

### `pages.json` (Optional — Global Top-Level Dialogs)

Register `ms-feedback-dialog` in `pages.json` to enable `uni.openDialogPage` overlays above native navbar & tabBar:

```json
{
	"path": "uni_modules/ms-ui/pages/ms-feedback-dialog/ms-feedback-dialog",
	"style": { "navigationStyle": "custom", "disableScroll": true }
}
```

If omitted, `showMsToast` / `showMsModal` / `showMsActionSheet` / `showMsLoading` automatically fall back to `<ms-feedback-host />` (if mounted) or native `uni.show*` APIs.

## 2. `<ms-page>` v2 Best Practices

- **Decoupled Bundle**: `<ms-page>` no longer statically bundles `<ms-toast>`/`<ms-modal>`/`<ms-action-sheet>`. On MP-Weixin, mount `<ms-feedback-host ref="hostRef" />` only on pages that need in-page custom feedback fallback.
- **Auto Theme Root**: Pass `auto-theme` to automatically attach `msThemeClass()` (`ms-theme-dark`, `ms-preset-*`, `ms-scale-lg`, `ms-reduced-motion`) to the page root.
- **Persistent `#overlay` Slot**: Put page-level `<ms-popup>` / `<ms-modal>` / `<ms-drawer>` inside `#overlay` so they render outside `<scroll-view>` and survive `status="loading" | "empty" | "error"` switches without clipping or destruction.
- **Navigation Interception**: Use `:before-back="confirmLeave"` and wire `onBackPress((opts) => pageRef.value?.handleBackPress(opts) ?? false)` (loop-safe).
- **TabBar Multi-Page Host**: Call `pageRef.value?.activateFeedbackHost()` (or `hostRef.value?.activateFeedbackHost()`) inside `onPageShow` on TabBar pages.

## 3. API Conventions & Global Capabilities

- **Unified `v-model` & Aliases**: Interactive controls accept both `v-model` (`modelValue`) and `:value`; overlays accept `v-model` and `v-model:visible`. Compatible prop aliases: `border`↔`bordered`, `position`↔`placement`, `danger`↔`error`, `primary`↔`brand`, `closeOnClickOverlay`↔`closeOnOverlayClick`, `desc`↔`description`.
- **Contrast Rule**: On dark scrims/overlays/inverse icons, always use `var(--ms-color-on-overlay, #{$ms-color-on-overlay})` (`#ffffff`), NEVER `--ms-color-on-primary` (which flips dark in Obsidian Dark). Elevated overlays use `var(--ms-color-bg-elevated, #{$ms-color-bg-elevated})`.
- **v1.1.0 Tokens & Optical Hairlines**: Use dedicated `--ms-color-control-border` (unselected control borders), `--ms-color-placeholder` (placeholder text), and high-contrast semantic text tokens `--ms-color-danger-text` / `--ms-color-success-text` / `--ms-color-warning-text`; dividers and separators use `0.5px` optical hairlines (`scaleY(0.5)` / `scaleX(0.5)`).
- **v1.1.0 Defaults & New Props**:
  - `ms-button`: default `shape="rectangle"` (`8px` radius; pass `shape="round"` for pill).
  - `ms-modal`: default `buttonLayout="flush"` (full-bleed `0.5px` hairline action bar; `inset` / `vertical` supported).
  - `ms-divider`: default `hairline=true`; `ms-overlay`: default `fullScreen=true` (covers Web 44px navbar; pass `:full-screen="false"` to leave navbar uncovered).
  - `ms-form` / `ms-form-item`: new `errorIcon` (default `false`) and `errorAlign` (`'auto' | 'left' | 'right'`) with context inheritance.
  - `ms-card`: new `headerBorder` (default `false`); `ms-title`: new `tone="tertiary"`; `ms-permission-banner` (`ms-kits`): new `tone` (`'default' | 'primary' | 'warning' | 'danger'`).
- **Custom 3rd-Language i18n**: Call `registerMsMessages('ja-JP', { ... })` + `setMsLocale('ja-JP')`; un-overridden keys automatically fall back to `en-US` (never leaking Chinese).
- **Motion Sensitivity**: Control globally via `setMsReducedMotion(true)` or locally via `<ms-config-provider :reduced-motion="true">`. NEVER write `@media (prefers-reduced-motion)` in Vapor `.uvue`/`.scss`.

## 4. Vapor Mode Redlines (Do Not Violate)

1. Use `==` / `!=` (not `===` / `!==`) in `.uvue`/`.ts` compiled by UTS/Vapor strict checks.
2. Never put `flatten` on nodes with `v-if` / `v-else` / `v-show` / `ref` / `@click` / `:flatten` / `selectable` / `hover-class` / CSS `@keyframes`.
3. Every `var(--ms-*, fallback)` must include a fallback token from `tokens-core.scss` or `tokens.scss`; never nest `--a: var(--b)`.
4. `@keyframes` names must be lowercase kebab-case; never use relational CSS selectors (`.a .b`, `.a > .b`).
5. `word-break: break-word` is forbidden on App Vapor (use `normal` / `break-all` or guard with `#ifndef APP`).
6. Keep `uni_modules/ms-ui` free of sensitive permission APIs (location/payment/share/record belong in `uni_modules/ms-kits`).

## 5. Self-Diagnosis

Run the zero-dependency doctor script against your app root before shipping:

```bash
node uni_modules/ms-ui/scripts/ms-ui-doctor.mjs .
```

Use `llms-index.json` for lookup. Its `p` and `e` fields are previews. The comma-separated `x` field lists all exposed method names, matching `registry.json` → `items[].expose`. See `llms-full.txt` for all props and events and each component's `LLM.md` for usage.
