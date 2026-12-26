/**
 * ms-chart 可选 Apache ECharts 引擎注册表：
 * - 默认零依赖：未注册 ECharts 时，Web 端自动使用内置 Canvas 2D 渲染器，导入插件即可零配置运行；
 * - 进阶接入：Web 项目安装 echarts 后，调用 registerMsChartEngine(echarts) 或 enableMsChartECharts() 即可开启全量 ECharts 6。
 */
let registeredEChartsEngine: any = null

export function registerMsChartEngine(engine: any): void {
	registeredEChartsEngine = engine
}

export function getMsChartEngine(): any | null {
	if (registeredEChartsEngine != null) {
		return registeredEChartsEngine
	}
	// #ifdef WEB
	if (typeof window != 'undefined' && (window as any)['echarts'] != null) {
		return (window as any)['echarts']
	}
	// #endif
	return null
}
