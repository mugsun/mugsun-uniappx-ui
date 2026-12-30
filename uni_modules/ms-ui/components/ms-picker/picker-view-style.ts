/**
 * 滚轮（picker-view）蒙层和选中条的样式串，ms-picker、ms-picker-date、ms-picker-city、ms-between-time 共用。
 * 各端默认的蒙层是白色渐变、选中条是浅灰，放进暗色容器是两条白带。这里把颜色换成主题变量。
 * 各端认的属性不同（cite: component/picker-view.md）：
 * - 蒙层：App 认 mask-top-style / mask-bottom-style，Web、小程序认 mask-style。
 *   mask-class 不能用：App 上两块蒙层拿到同一个方向的渐变，Web、小程序上只剩上面一块。
 * - 选中条：HBuilderX 5.38+ App 蒸汽支持 indicator-class（配合各组件 __indicator 类实现统一圆角质感），
 *   同时在 indicator-style 保留行高与 8 位十六进制兜底确保老版本与跨端一致。
 * 回退值写 8 位十六进制，不写 rgba()：App 的 indicator-style 里，var() 的回退值带括号、变量又有定义时，
 * 这条声明不生效（iOS 模拟器、Android 真机实测）。
 */
const EDGE = 'var(--ms-color-picker-mask-edge, #fffffff2)'
const INNER = 'var(--ms-color-picker-mask-inner, #ffffff4d)'
const ELEVATED_EDGE = 'var(--ms-color-picker-mask-elevated-edge, #fffffff2)'
const ELEVATED_INNER = 'var(--ms-color-picker-mask-elevated-inner, #ffffff4d)'

// #ifdef APP
export const pickerMaskStyle = ''
export const pickerMaskTopStyle = 'background-image: linear-gradient(to bottom, ' + EDGE + ', ' + INNER + ');'
export const pickerMaskBottomStyle = 'background-image: linear-gradient(to top, ' + EDGE + ', ' + INNER + ');'
export const pickerElevatedMaskStyle = ''
export const pickerElevatedMaskTopStyle = 'background-image: linear-gradient(to bottom, ' + ELEVATED_EDGE + ', ' + ELEVATED_INNER + ');'
export const pickerElevatedMaskBottomStyle = 'background-image: linear-gradient(to top, ' + ELEVATED_EDGE + ', ' + ELEVATED_INNER + ');'
// #endif
// #ifndef APP
export const pickerMaskStyle =
	'background-image: linear-gradient(to bottom, ' + EDGE + ', ' + INNER + '), linear-gradient(to top, ' + EDGE + ', ' + INNER + ');'
export const pickerMaskTopStyle = ''
export const pickerMaskBottomStyle = ''
export const pickerElevatedMaskStyle =
	'background-image: linear-gradient(to bottom, ' + ELEVATED_EDGE + ', ' + ELEVATED_INNER + '), linear-gradient(to top, ' + ELEVATED_EDGE + ', ' + ELEVATED_INNER + ');'
export const pickerElevatedMaskTopStyle = ''
export const pickerElevatedMaskBottomStyle = ''
// #endif

export function pickerIndicatorStyle(itemHeight: number): string {
	let style = 'height: ' + itemHeight.toString() + 'px;'
	// #ifdef APP-ANDROID
	style += ' border-radius: 0; border-top-color: var(--ms-color-border, #ebedf0); border-bottom-color: var(--ms-color-border, #ebedf0);'
	style += ' background-color: var(--ms-color-picker-indicator, #efeff480);'
	// #endif
	// #ifdef APP-IOS || APP-HARMONY
	style += ' border-radius: 6px; border-top-color: var(--ms-color-border, #ebedf0); border-bottom-color: var(--ms-color-border, #ebedf0);'
	style += ' background-color: var(--ms-color-picker-indicator, #efeff480);'
	// #endif
	// #ifndef APP
	style += ' border-top: 1px solid var(--ms-color-border, #ebedf0); border-bottom: 1px solid var(--ms-color-border, #ebedf0);'
	style += ' background-color: var(--ms-color-picker-indicator, #efeff480);'
	// #endif
	return style
}
