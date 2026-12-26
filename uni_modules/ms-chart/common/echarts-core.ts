/**
 * ms-chart Apache ECharts 6 按需引擎（仅注册 7 类图表与核心组件，Web 端零冗余导出）。
 */
import * as echarts from 'echarts/core'
import {
	LineChart,
	BarChart,
	PieChart,
	RadarChart,
	FunnelChart,
	ScatterChart,
	GaugeChart,
} from 'echarts/charts'
import {
	GridComponent,
	TooltipComponent,
	LegendComponent,
	TitleComponent,
	DatasetComponent,
	MarkPointComponent,
	MarkLineComponent,
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { registerMsChartEngine } from './engine-registry'

let registered = false

export function ensureMsECharts(): typeof echarts {
	if (!registered) {
		echarts.use([
			LineChart,
			BarChart,
			PieChart,
			RadarChart,
			FunnelChart,
			ScatterChart,
			GaugeChart,
			GridComponent,
			TooltipComponent,
			LegendComponent,
			TitleComponent,
			DatasetComponent,
			MarkPointComponent,
			MarkLineComponent,
			CanvasRenderer,
		])
		registered = true
	}
	return echarts
}

/** 安装 echarts 后在 Web 启动处调用一次即可让全部 <ms-chart> 切换至 Apache ECharts 6 引擎 */
export function enableMsChartECharts(): typeof echarts {
	const ec = ensureMsECharts()
	registerMsChartEngine(ec)
	return ec
}

export { echarts }
