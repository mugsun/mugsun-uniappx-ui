#!/usr/bin/env node
/**
 * F0 Android audit regression contracts.
 *
 * This is a deliberately red, source-level baseline.  Every contract reads the
 * checked-in component implementation directly and describes the invariant that
 * the subsequent fix turn must satisfy.  No page is mounted and no network is
 * used, so the suite is deterministic and safe while device screenshots are
 * being collected.
 */
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const argv = process.argv.slice(2)
const json = argv.includes('--json')

function read(rel) {
	return fs.readFileSync(path.resolve(ROOT, rel), 'utf8')
}

function lines(text) {
	return text.split('\n')
}

function excerpt(rel, matcher) {
	const text = read(rel)
	const list = lines(text)
	const index = typeof matcher === 'string' ? list.findIndex((line) => line.includes(matcher)) : list.findIndex((line) => matcher.test(line))
	const start = Math.max(0, index < 0 ? 0 : index - 1)
	return { line: index < 0 ? 0 : index + 1, text: list.slice(start, start + 3).join('\n') }
}

function functionBody(text, name) {
	const start = text.indexOf('function ' + name)
	if (start < 0) return ''
	let depth = 0
	let opened = false
	for (let i = start; i < text.length; i++) {
		if (text[i] === '{') {
			depth++
			opened = true
		}
		if (text[i] === '}') {
			depth--
			if (opened && depth === 0) return text.slice(start, i + 1)
		}
	}
	return text.slice(start)
}

function between(text, startNeedle, endNeedle) {
	const start = text.indexOf(startNeedle)
	if (start < 0) return ''
	const end = endNeedle == null ? text.length : text.indexOf(endNeedle, start + startNeedle.length)
	return text.slice(start, end < 0 ? text.length : end)
}

// 仅为以下四条契约提取脚本，屏蔽注释和字符串中的伪代码，保留端点字面量。
function executableScript(rel) {
	const source = read(rel).match(/<script\b[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? ''
	return source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g,
		(token) => token.startsWith('/') ? ' ' : /^['"]start['"]$/.test(token) ? "'start'" : "''")
}

function guardsAsyncChange(rel, handler) {
	const code = executableScript(rel)
	const guard = functionBody(code, 'isCurrentChange')
	const tap = functionBody(code, handler)
	return /return\s+!isDestroyed\s*&&\s*(?:Object\.is\(\s*seq\s*,\s*changeSeq\s*\)|seq\s*==\s*changeSeq)\s*;?\s*}/.test(guard)
		&& /const\s+seq\s*=\s*\+\+changeSeq\b[\s\S]*await\s+props\.beforeChange\([\s\S]*?if\s*\(\s*!isCurrentChange\(seq\)(?:\s*\|\|\s*!allow)?\s*\)\s*return\b[\s\S]*commitSelect\(/.test(tap)
}

function guardsAsyncValidation(rel) {
	const body = functionBody(executableScript(rel), 'validateAsync')
	const afterAwait = between(body, 'await Promise.all', 'finalizeValidate(')
	return /if\s*\(\s*destroyed\s*\|\|\s*\(\s*!silent\s*&&\s*(?:!Object\.is\(\s*seq\s*,\s*validateSeq\s*\)|seq\s*!=\s*validateSeq)\s*\)\s*\)\s*{\s*return\s*{\s*valid:\s*false\b/.test(afterAwait)
}

function writesActiveEndpoint(rel) {
	const code = executableScript(rel)
	const write = functionBody(code, 'updateActiveParts')
	return /const\s+editingStart\s*=\s*computed\(\s*\(\s*\)\s*(?::\s*boolean\s*)?=>\s*(?:Object\.is\(\s*activeTab\.value\s*,\s*'start'\s*\)|activeTab\.value\s*==\s*'start')\s*\)/.test(code)
		&& /if\s*\(\s*editingStart\.value\s*\)\s*draftStart\.value\s*=\s*parts\s*;?\s*else\s+draftEnd\.value\s*=\s*parts\b/.test(write)
}

const cases = [
	// A1 基础与导航
	{ id: 'A1-tabs-strict-name', domain: 'A1', title: 'ms-tabs name matching must distinguish numeric 0 from string v1', files: ['uni_modules/ms-ui/components/ms-tabs/ms-tabs.uvue'], check: () => !read('uni_modules/ms-ui/components/ms-tabs/ms-tabs.uvue').includes('list[i].name == cur') },
	{ id: 'A1-tabbar-strict-name', domain: 'A1', title: 'ms-tabbar name matching must distinguish numeric 0 from string v1', files: ['uni_modules/ms-ui/components/ms-tabbar/ms-tabbar.uvue'], check: () => !read('uni_modules/ms-ui/components/ms-tabbar/ms-tabbar.uvue').includes('list[i].name == cur') },
	{ id: 'A1-tabs-async-stale', domain: 'A1', title: 'ms-tabs async beforeChange must reject an obsolete completion', files: ['uni_modules/ms-ui/components/ms-tabs/ms-tabs.uvue'], check: () => guardsAsyncChange('uni_modules/ms-ui/components/ms-tabs/ms-tabs.uvue', 'onTapItem') },
	{ id: 'A1-tabbar-async-stale', domain: 'A1', title: 'ms-tabbar async beforeChange must reject an obsolete completion', files: ['uni_modules/ms-ui/components/ms-tabbar/ms-tabbar.uvue'], check: () => guardsAsyncChange('uni_modules/ms-ui/components/ms-tabbar/ms-tabbar.uvue', 'onTap') },
	{ id: 'A1-text-copy-call', domain: 'A1', title: 'ms-text copy and call actions must not silently discard one action', files: ['uni_modules/ms-ui/components/ms-text/ms-text.uvue'], check: () => !/\}\s*else if \(props\.copyable/.test(functionBody(read('uni_modules/ms-ui/components/ms-text/ms-text.uvue'), 'onClick')) },
	{ id: 'A1-dropdown-space-budget', domain: 'A1', title: 'ms-dropdown bottom-space measurement must reserve the multi-select footer', files: ['uni_modules/ms-ui/components/ms-dropdown/ms-dropdown.uvue'], check: () => /measureBarBottom[\s\S]*footerH/.test(read('uni_modules/ms-ui/components/ms-dropdown/ms-dropdown.uvue')) },
	{ id: 'A1-dropdown-draft-close', domain: 'A1', title: 'ms-dropdown external modelValue changes must not overwrite an open draft', files: ['uni_modules/ms-ui/components/ms-dropdown/ms-dropdown.uvue'], check: () => /if \(overlayMounted\.value\)[\s\S]*draft\.value/.test(between(read('uni_modules/ms-ui/components/ms-dropdown/ms-dropdown.uvue'), 'watch(', 'onMounted')) },
	{ id: 'A1-indexbar-replace-watch', domain: 'A1', title: 'ms-indexbar must invalidate the last-group scroll map when items are replaced', files: ['uni_modules/ms-ui/components/ms-indexbar/ms-indexbar.uvue'], check: () => /watch\s*\([\s\S]*props\.items/.test(read('uni_modules/ms-ui/components/ms-indexbar/ms-indexbar.uvue')) },
	{ id: 'A1-page-overlay-back', domain: 'A1', title: 'ms-page back handling must close a newly opened overlay before bypassing back', files: ['uni_modules/ms-ui/components/ms-page/ms-page.uvue'], check: () => { const t = read('uni_modules/ms-ui/components/ms-page/ms-page.uvue'); return t.indexOf('if (handleMsBackPress())') < t.indexOf('if (bypassNextBack)') } },
	{ id: 'A1-actionsheet-disabled', domain: 'A1', title: 'native ActionSheet fallback must preserve disabled items', files: ['uni_modules/ms-ui/common/feedback.ts'], check: () => /item\.disabled/.test(between(read('uni_modules/ms-ui/common/feedback.ts'), 'const itemList', 'uni.showActionSheet')) },

	// A2 表单与选择器
	{ id: 'A2-form-sync-async', domain: 'A2', title: 'form synchronous validation must surface a Promise validator instead of skipping it', files: ['uni_modules/ms-ui/components/ms-form-item/form-rule.ts'], check: () => !/if \(!isPromiseLike\(res\)\)/.test(functionBody(read('uni_modules/ms-ui/components/ms-form-item/form-rule.ts'), 'evaluateFormItemSync')) },
	{ id: 'A2-form-async-sequence', domain: 'A2', title: 'ms-form async validation must use strict sequence equality', files: ['uni_modules/ms-ui/components/ms-form/ms-form.uvue'], check: () => guardsAsyncValidation('uni_modules/ms-ui/components/ms-form/ms-form.uvue') },
	{ id: 'A2-form-regexp-state', domain: 'A2', title: 'form RegExp rules must reset lastIndex before every test', files: ['uni_modules/ms-ui/components/ms-form-item/form-rule.ts'], check: () => /pattern\.lastIndex\s*=\s*0/.test(read('uni_modules/ms-ui/components/ms-form-item/form-rule.ts')) },
	{ id: 'A2-keyboard-leading-zero', domain: 'A2', title: "ms-keyboard digit=false must retain the fixture value '007'", files: ['uni_modules/ms-ui/components/ms-keyboard/ms-keyboard.uvue'], check: () => !/return props\.showPreview && !props\.randomOrder/.test(read('uni_modules/ms-ui/components/ms-keyboard/ms-keyboard.uvue')) },
	{ id: 'A2-slide-touchcancel', domain: 'A2', title: 'ms-slide-verify touchcancel must reset instead of completing', files: ['uni_modules/ms-ui/components/ms-slide-verify/ms-slide-verify.uvue'], check: () => /@touchcancel="onTouchCancel"/.test(read('uni_modules/ms-ui/components/ms-slide-verify/ms-slide-verify.uvue')) },
	{ id: 'A2-color-touchcancel', domain: 'A2', title: 'ms-color-picker touchcancel must not emit a color change', files: ['uni_modules/ms-ui/components/ms-color-picker/ms-color-picker.uvue'], check: () => !/function onHueTouchCancel[\s\S]*commit\(/.test(read('uni_modules/ms-ui/components/ms-color-picker/ms-color-picker.uvue')) },
	{ id: 'A2-input-tag-paste-remainder', domain: 'A2', title: 'ms-input-tag must retain every rejected batch-paste item', files: ['uni_modules/ms-ui/components/ms-input-tag/ms-input-tag.uvue'], check: () => /rejected\.join/.test(read('uni_modules/ms-ui/components/ms-input-tag/ms-input-tag.uvue')) },
	{ id: 'A2-picker-empty-confirm', domain: 'A2', title: 'ms-picker confirmation on an empty or fully disabled column must be explicit', files: ['uni_modules/ms-ui/components/ms-picker/ms-picker.uvue'], check: () => /isEmpty[\s\S]*emit\('confirm'/.test(functionBody(read('uni_modules/ms-ui/components/ms-picker/ms-picker.uvue'), 'onConfirm')) },
	{ id: 'A2-picker-city-empty-confirm', domain: 'A2', title: 'ms-picker-city must not emit a late confirm after its popup has closed', files: ['uni_modules/ms-ui/components/ms-picker-city/ms-picker-city.uvue'], check: () => /innerVisible\.value/.test(functionBody(read('uni_modules/ms-ui/components/ms-picker-city/ms-picker-city.uvue'), 'onPickEnd')) },
	{ id: 'A2-picker-date-empty-filter', domain: 'A2', title: 'ms-picker-date must guard an empty filtered column before indexing', files: ['uni_modules/ms-ui/components/ms-picker-date/ms-picker-date.uvue'], check: () => /function onPickChange[\s\S]*column\.items\.length\s*==\s*0/.test(read('uni_modules/ms-ui/components/ms-picker-date/ms-picker-date.uvue')) },
	{ id: 'A2-calendar-shortcut-maxdays', domain: 'A2', title: 'calendar range shortcuts must enforce maxDays', files: ['uni_modules/ms-ui/components/ms-calendar/ms-calendar.uvue'], check: () => /else if \(props\.type == 'range'[\s\S]*maxDays[\s\S]*diffDaysInclusive/.test(read('uni_modules/ms-ui/components/ms-calendar/ms-calendar.uvue')) },
	{ id: 'A2-between-time-endpoint', domain: 'A2', title: 'between-time wheel changes must write the selected start or end endpoint', files: ['uni_modules/ms-ui/components/ms-between-time/ms-between-time.uvue'], check: () => writesActiveEndpoint('uni_modules/ms-ui/components/ms-between-time/ms-between-time.uvue') },

	// A3 展示与反馈
	{ id: 'A3-upload-retry-version', domain: 'A3', title: 'upload preparing validation must carry a generation per UID', files: ['uni_modules/ms-ui/components/ms-upload/ms-upload.uvue'], check: () => /preparingGeneration/.test(read('uni_modules/ms-ui/components/ms-upload/ms-upload.uvue')) },
	{ id: 'A3-list-reload-refresh-lock', domain: 'A3', title: 'list-page reload must release a stale pull-to-refresh lock', files: ['uni_modules/ms-ui/components/ms-list-page/ms-list-page.uvue'], check: () => /function reload[\s\S]*activeRefreshSeq\s*=\s*0/.test(read('uni_modules/ms-ui/components/ms-list-page/ms-list-page.uvue')) },
	{ id: 'A3-modal-page-sync-throw', domain: 'A3', title: 'modal-page must recover when beforeClose throws synchronously', files: ['uni_modules/ms-ui/components/ms-modal-page/ms-modal-page.uvue'], check: () => /function close[\s\S]*try\s*\{[\s\S]*beforeClose/.test(read('uni_modules/ms-ui/components/ms-modal-page/ms-modal-page.uvue')) },
	{ id: 'A3-tree-cancelled-check', domain: 'A3', title: 'tree lazy completion must not restore children from a stale parentWasChecked snapshot', files: ['uni_modules/ms-ui/components/ms-tree/ms-tree.uvue'], check: () => !/if \(props\.parentLink && parentWasChecked\)/.test(read('uni_modules/ms-ui/components/ms-tree/ms-tree.uvue')) },
	{ id: 'A3-table-stable-fallback-key', domain: 'A3', title: 'table selection fallback keys must remain stable across sorting without rowKey', files: ['uni_modules/ms-ui/components/ms-table/table-util.ts'], check: () => !/__ms_row_' \+ index/.test(read('uni_modules/ms-ui/components/ms-table/table-util.ts')) },
	{ id: 'A3-money-safe-integer', domain: 'A3', title: 'money formatting must not round safe integers through toPrecision(15)', files: ['uni_modules/ms-ui/components/ms-money/ms-money.uvue'], check: () => !/toPrecision\(15\)/.test(read('uni_modules/ms-ui/components/ms-money/ms-money.uvue')) },
	{ id: 'A3-countdown-absolute-target', domain: 'A3', title: 'countdown resume must preserve the absolute target timestamp', files: ['uni_modules/ms-ui/components/ms-countdown/ms-countdown.uvue'], check: () => /endAt\s*=\s*props\.targetTime/.test(read('uni_modules/ms-ui/components/ms-countdown/ms-countdown.uvue')) },
	{ id: 'A3-popup-reset-body-start', domain: 'A3', title: 'popup close and scroll-to-top must clear bodyStartY', files: ['uni_modules/ms-ui/components/ms-popup/ms-popup.uvue'], check: () => /function close[\s\S]*bodyStartY\s*=\s*0/.test(read('uni_modules/ms-ui/components/ms-popup/ms-popup.uvue')) },
	{ id: 'A3-modal-line-scroll', domain: 'A3', title: 'modal scrolling must use rendered line height rather than character count', files: ['uni_modules/ms-ui/components/ms-modal/ms-modal.uvue'], check: () => !/props\.content\.length\s*>\s*160/.test(read('uni_modules/ms-ui/components/ms-modal/ms-modal.uvue')) },
	{ id: 'A3-feedback-dialog-line-scroll', domain: 'A3', title: 'feedback dialog scrolling must use rendered line height rather than character count', files: ['uni_modules/ms-ui/pages/ms-feedback-dialog/ms-feedback-dialog.uvue'], check: () => !/modalContent\.length\s*>\s*160/.test(read('uni_modules/ms-ui/pages/ms-feedback-dialog/ms-feedback-dialog.uvue')) },
	{ id: 'A3-swipe-disabled-hold', domain: 'A3', title: 'disabled swipe-cell must return before the long-press hold path', files: ['uni_modules/ms-ui/components/ms-swipe-cell/ms-swipe-cell.uvue'], check: () => /function onContentHold[\s\S]*if \(props\.disabled\) return/.test(read('uni_modules/ms-ui/components/ms-swipe-cell/ms-swipe-cell.uvue')) && !/if \(!props\.disabled && axis != 'none'\)/.test(read('uni_modules/ms-ui/components/ms-swipe-cell/ms-swipe-cell.uvue')) },

	// A4/A5 业务套件与媒体独立包
	{ id: 'A45-pay-pin-channel', domain: 'A4/A5', title: 'pay-sheet must bind the channel used when PIN entry began', files: ['uni_modules/ms-kits/components/ms-pay-sheet/ms-pay-sheet.uvue'], check: () => /pinChannel|channelAtPin/.test(read('uni_modules/ms-kits/components/ms-pay-sheet/ms-pay-sheet.uvue')) },
	{ id: 'A45-pay-brand-tone', domain: 'A4/A5', title: 'pay-sheet must keep distinct WeChat and Alipay icon tones', files: ['uni_modules/ms-kits/components/ms-pay-sheet/ms-pay-sheet.uvue'], check: () => /wechat[\s\S]{0,160}tone|alipay[\s\S]{0,160}tone/.test(read('uni_modules/ms-kits/components/ms-pay-sheet/ms-pay-sheet.uvue')) },
	{ id: 'A45-share-three-grid', domain: 'A4/A5', title: 'share-sheet three-item layout must center a symmetric grid', files: ['uni_modules/ms-kits/components/ms-share-sheet/ms-share-sheet.uvue'], check: () => /list\.value\.length\s*==\s*3|cols\s*=\s*list\.value/.test(read('uni_modules/ms-kits/components/ms-share-sheet/ms-share-sheet.uvue')) },
	{ id: 'A45-china-disabled-input', domain: 'A4/A5', title: 'disabled china-input must reject keyboard update callbacks', files: ['uni_modules/ms-kits/components/ms-china-input/ms-china-input.uvue'], check: () => /effectiveDisabled\.value/.test(functionBody(read('uni_modules/ms-kits/components/ms-china-input/ms-china-input.uvue'), 'onKbUpdate')) },
	{ id: 'A45-china-phone-exact-length', domain: 'A4/A5', title: 'china-input must reject a 12-digit phone as a valid full value', files: ['uni_modules/ms-kits/components/ms-china-input/ms-china-input.uvue'], check: () => /len\s*==\s*11/.test(read('uni_modules/ms-kits/components/ms-china-input/ms-china-input.uvue')) },
	{ id: 'A45-drag-touchcancel', domain: 'A4/A5', title: 'drag touchcancel must cancel without committing a reorder', files: ['uni_modules/ms-ui/components/ms-drag/ms-drag.uvue'], check: () => /@touchcancel="onTouchCancel"/.test(read('uni_modules/ms-ui/components/ms-drag/ms-drag.uvue')) },
	{ id: 'A45-audio-preseek', domain: 'A4/A5', title: 'audio seek before play must be retained until the context exists', files: ['uni_modules/ms-ui/components/ms-audio/ms-audio.uvue'], check: () => /pendingSeek|queuedSeek/.test(read('uni_modules/ms-ui/components/ms-audio/ms-audio.uvue')) },
	{ id: 'A45-chart-option-payload', domain: 'A4/A5', title: 'chart custom-option clicks must expose the option data value', files: ['uni_modules/ms-chart/components/ms-chart/ms-chart.uvue'], check: () => /rawParams\[.data.\]/.test(read('uni_modules/ms-chart/components/ms-chart/ms-chart.uvue')) },
	{ id: 'A45-editor-maxlength', domain: 'A4/A5', title: 'editor toolbar insertion must clip to maxlength', files: ['uni_modules/ms-editor/components/ms-editor/ms-editor.uvue'], check: () => /function insertAt[\s\S]*maxlength[\s\S]*slice/.test(read('uni_modules/ms-editor/components/ms-editor/ms-editor.uvue')) },
	{ id: 'A45-webview-timeout-sequence', domain: 'A4/A5', title: 'webview whitelist changes must invalidate an old load timeout', files: ['uni_modules/ms-webview/components/ms-webview/ms-webview.uvue'], check: () => /loadSeq|navigationSeq/.test(read('uni_modules/ms-webview/components/ms-webview/ms-webview.uvue')) },
	{ id: 'A45-svg-attribute-spacing', domain: 'A4/A5', title: 'svg normalization must recognize xmlns with spaces around the equals sign', files: ['uni_modules/ms-svg/components/ms-svg/ms-svg.uvue'], check: () => /xmlns\\s\*=/.test(read('uni_modules/ms-svg/components/ms-svg/ms-svg.uvue')) },
	{ id: 'V-popover-dark-danger', domain: 'V', title: 'dark popover danger text must use a high-contrast light semantic token', files: ['uni_modules/ms-ui/components/ms-popover/ms-popover.uvue'], check: () => /var\(--ms-color-danger-text/.test(between(read('uni_modules/ms-ui/components/ms-popover/ms-popover.uvue'), '.ms-popover__action-text--danger-dark', '/* 箭头')) },
	{ id: 'V-swipe-cell-radius-clip', domain: 'V', title: 'swipe-cell root must clip overflow while retaining a radius', files: ['uni_modules/ms-ui/components/ms-swipe-cell/ms-swipe-cell.uvue'], check: () => /\.ms-swipe-cell\s*\{[\s\S]*border-radius[\s\S]*overflow:\s*hidden/.test(read('uni_modules/ms-ui/components/ms-swipe-cell/ms-swipe-cell.uvue')) },
	{ id: 'V-picker-selected-bottom-safe', domain: 'V', title: 'picker-selected list must reserve bottom safe-area gesture space', files: ['uni_modules/ms-ui/components/ms-picker-selected/ms-picker-selected.uvue'], check: () => /listStyle[\s\S]*safeArea[\s\S]*paddingBottom/.test(read('uni_modules/ms-ui/components/ms-picker-selected/ms-picker-selected.uvue')) },
	{ id: 'V-action-bar-354px-compact', domain: 'V', title: 'action-bar compact layout must cover a 354px Android viewport', files: ['uni_modules/ms-ui/components/ms-action-bar/ms-action-bar.uvue'], check: () => /<=\s*354/.test(read('uni_modules/ms-ui/components/ms-action-bar/ms-action-bar.uvue')) },
	{ id: 'V-toast-sleek-pill', domain: 'V', title: 'horizontal toast must use the sleek pill radius and translucent surface', files: ['uni_modules/ms-ui/components/ms-toast/ms-toast.uvue'], check: () => /\.ms-toast__box--horizontal[\s\S]*border-radius:\s*\$ms-radius-pill[\s\S]*rgba\(/.test(read('uni_modules/ms-ui/components/ms-toast/ms-toast.uvue')) },
	{ id: 'A1-footer-android-vapor-hardening', domain: 'A1', title: 'ms-footer must guard nullable props and avoid heavy <slot> fallback on Android Vapor', files: ['uni_modules/ms-ui/components/ms-footer/ms-footer.uvue'], check: () => { const t = read('uni_modules/ms-ui/components/ms-footer/ms-footer.uvue'); return t.includes('Array.isArray(props.links)') && t.includes('v-if="hasDefaultSlot"') && !t.includes('flatten') && !t.includes('transform-origin: 50% 50%') } },

	// P0 Android 16 真机闪退永久防线
	{ id: 'P0-image-viewer-style-and-touchcancel', domain: 'P0', title: 'ms-image-viewer stageStyleFor must return {} instead of undefined and bind @touchcancel', files: ['uni_modules/ms-ui/components/ms-image-viewer/ms-image-viewer.uvue'], check: () => { const t = read('uni_modules/ms-ui/components/ms-image-viewer/ms-image-viewer.uvue'); const fn = functionBody(t, 'stageStyleFor'); return !/\|\s*undefined/.test(fn) && /return\s*\{\s*\}/.test(fn) && /@touchcancel="onStageTouchCancel"/.test(t) } },
	{ id: 'P0-devtool-style-and-storage-mask', domain: 'P0', title: 'ms-devtool must bind {} fallback style and mask sensitive storage keys', files: ['uni_modules/ms-ui/components/ms-devtool/ms-devtool.uvue'], check: () => { const t = read('uni_modules/ms-ui/components/ms-devtool/ms-devtool.uvue'); return /:style="floating \? drawerStyle : \{\}"/.test(t) && /function storagePreview/.test(t) } },
	{ id: 'P0-slider-android-no-snap-transition', domain: 'P0', title: 'ms-slider snap CSS transform transition must be excluded on APP-ANDROID', files: ['uni_modules/ms-ui/components/ms-slider/ms-slider.uvue'], check: () => { const t = read('uni_modules/ms-ui/components/ms-slider/ms-slider.uvue'); return /#ifndef APP-ANDROID[\s\S]{0,120}\.ms-slider__fill--snap/.test(t) && /\.ms-slider__thumb--snap\s*\{\s*\/\* #ifndef APP-ANDROID \*\//.test(t) } },
	{ id: 'P0-drag-android-no-dual-transform', domain: 'P0', title: 'ms-drag must disable Android transform transition and skip imperative transform on APP-ANDROID', files: ['uni_modules/ms-ui/components/ms-drag/ms-drag.uvue'], check: () => { const t = read('uni_modules/ms-ui/components/ms-drag/ms-drag.uvue'); return /#ifdef APP-ANDROID[\s\S]{0,160}style\['transition-property'\]\s*=\s*'none'/.test(t) && /function applyDirectChildTransform[\s\S]{0,160}#ifndef APP-ANDROID/.test(t) } },

]

const results = cases.map((item) => {
	let pass = false
	let error = ''
	try {
		pass = item.check() === true
	} catch (err) {
		error = err instanceof Error ? err.message : String(err)
	}
	const evidence = item.files.map((rel) => ({ file: rel, ...excerpt(rel, item.title.split(' ')[0]) }))
	return { id: item.id, domain: item.domain, title: item.title, pass, error, evidence }
})

const failed = results.filter((item) => !item.pass)
const report = {
	suite: 'F0 Android audit regressions',
	mode: 'red-baseline',
	fixtures: ['v1', 's1', 'a1'],
	total: results.length,
	passed: results.length - failed.length,
	failed: failed.length,
	results,
}

if (json) {
	console.log(JSON.stringify(report, null, 2))
} else {
	for (const item of results) {
		console.log(`${item.pass ? 'PASS' : 'FAIL'} [${item.id}] ${item.title}`)
	}
	console.log(`\nF0_RED_BASELINE: ${report.failed}/${report.total} contracts failing, ${report.passed} passing`)
}

process.exitCode = failed.length > 0 ? 1 : 0
