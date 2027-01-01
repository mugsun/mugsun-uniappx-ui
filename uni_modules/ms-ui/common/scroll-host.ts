/** 表单项与滚动容器的 top 均为相对于可视窗口的坐标（px）。 */
export const MS_SCROLL_HOST = 'ms-scroll-host'

export type MsScrollHostFrame = {
	top: number
	scrollTop: number
	/** 容器测量后等待表单项期间，外部滚动指令可能已取代本次定位。 */
	isCurrent?: () => boolean
}

export type MsScrollHost = {
	measure: () => Promise<MsScrollHostFrame | null>
	scrollTo: (top: number) => void
}
