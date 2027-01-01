/// <reference path="./types/components.d.ts" />
/**
 * ms-ui 统一入口：一行按需引入全部运行时能力。
 * 组件本身通过 uni-app x easycom 自动按需扫描，无需在此注册组件。
 */
export {
	setupMsUI,
	getMsConfig,
	getMsNextZIndex,
	ensureMsIconFontLoaded,
	msNavigateBack,
	grantMsConsent,
	revokeMsConsent,
	isMsConsentGranted,
	setMsConsentGranted,
	msConsentGranted,
	msReducedMotion,
	msReducedMotionMode,
	setupMsReducedMotion,
	setMsReducedMotion,
	isMsReducedMotion,
	msMotionDuration,
	msPerfTier,
	msPerfTierMode,
	msHardwarePerfTier,
	msPerfCapabilities,
	msPerfProfile,
	msLiveFps,
	msPerfFpsMonitoring,
	msPerfTierSource,
	setupMsPerfTier,
	setMsPerfTier,
	getMsPerfTier,
	getMsPerfCapabilities,
	refreshMsPerfTier,
	resolveMsPerfCapabilities,
	msPerfMotionDuration,
	startMsFpsMonitor,
	stopMsFpsMonitor,
	reportMsFrameSample,
	resetMsPerfFpsState,
	type MsPerfTier,
	type MsPerfTierMode,
	type MsPerfCapabilities,
	type MsPerfHardwareProfile,
	type MsPerfTierOptions,
	type MsFpsMonitorOptions,
	type MsReducedMotionMode,
	type MsUIConfigOptions,
	type MsRuntimeConfig,
} from './common/config'

export { onMsConsentRevoked } from './common/consent'
export {
	configureMsDiagnostics,
	setMsDiagnosticHandler,
	onMsDiagnostic,
	onMsDiagnosticsChanged,
	getMsDiagnostics,
	clearMsDiagnostics,
	emitMsDiagnostic,
	msWarnOnce,
	attachMsErrorHandler,
	isMsDiagnosticsEnabled,
	type MsDiagnosticLevel,
	type MsDiagnosticCode,
	type MsDiagnosticPhase,
	type MsDiagnosticDuration,
	type MsDiagnosticDetail,
	type MsDiagnosticInput,
	type MsDiagnosticEvent,
	type MsDiagnosticHandler,
	type MsDiagnosticConfig,
	type MsVueErrorHandler,
	type MsDiagnosticApp,
} from './common/diagnostics'

export {
	setupMsTheme,
	setMsTheme,
	toggleMsTheme,
	msThemeClass,
	syncMsNavBar,
	msThemeMode,
	msThemeDark,
	msSystemDark,
	msBrandPreset,
	setMsBrandPreset,
	toggleMsBrandPreset,
	msBrandPresetLabel,
	msFontScale,
	setMsFontScale,
	toggleMsFontScale,
	type MsThemeMode,
	type MsBrandPreset,
	type MsFontScale,
	type MsThemeOptions,
} from './common/theme'

export {
	msBrandVars,
	msPrimaryLight,
	msPrimaryDark,
	setMsActivePrimary,
	msPrimaryHex,
	msPrimaryRgba,
	type MsBrandColors,
} from './common/brand'

export {
	msLocale,
	setMsLocale,
	getMsLocale,
	registerMsMessages,
	msT,
	msTF,
	msTDefault,
	type MsLocale,
} from './common/i18n'

export {
	useWindowSize,
	useMsWindowResizeSync,
	refreshMsWindowSize,
	msWindowWidth,
	msWindowHeight,
	type MsWindowMetrics,
} from './common/window'
export { useSafeArea, getMsSafeArea, refreshMsSafeArea, type MsSafeAreaMetrics } from './common/safe-area'
export { useKeyboard, hideMsKeyboard } from './common/keyboard'

export {
	msHaptic,
	setMsHapticEnabled,
	isMsHapticEnabled,
	type MsHapticStyle,
} from './common/haptic'

export {
	msToast,
	msHideToast,
	msLoading,
	msHideLoading,
	msModal,
	msActionSheet,
	showMsToast,
	hideMsToast,
	showMsLoading,
	hideMsLoading,
	showMsModal,
	showMsActionSheet,
	configureMsFeedback,
	registerMsFeedbackHost,
	activateMsFeedbackHost,
	unregisterMsFeedbackHost,
	getMsFeedbackHostCount,
	type MsToastType,
	type MsToastOptions,
	type MsModalOptions,
	type MsActionSheetOptionItem,
	type MsActionSheetOptions,
	type MsFeedbackConfig,
	type MsFeedbackHost,
} from './common/feedback'

export {
	normalizeMsTone,
	normalizeMsTheme,
	type MsSemanticTone,
	type MsSemanticTheme,
} from './common/semantic'

export {
	useMsConfig,
	useMsZIndex,
	type MsConfigContext,
	type MsConfigConsumer,
} from './common/config-context'
export { syncMsA11y } from './common/a11y'
export { useMsFormField, type MsFormFieldBinding } from './common/form-field'
export {
	pushMsBackHandler,
	removeMsBackHandler,
	getMsBackStackCount,
	handleMsBackPress,
	useMsBackStack,
} from './common/back-stack'

export type {
	MsSize,
	MsCompactSize,
	MsTone,
	MsTheme,
	MsDirection,
	MsAlign,
	MsPlacement,
	MsStyleObject,
	MsOption,
	MsSelectOption,
	MsTabItem,
	MsSegmentedOption,
	MsDropdownOption,
	MsSwiperItem,
	MsStepItem,
	MsCascaderOption,
	MsTreeNode,
	MsUploadFile,
	MsFormRule,
	MsFormRuleTrigger,
	MsFormFieldError,
	MsFormValidateOptions,
	MsFormValidateResult,
	MsChatMessage,
	MsChatMessageInput,
	MsTimelineItem,
	MsDescriptionItem,
	MsActionBarIcon,
	MsActionBarButton,
} from './types/index'
