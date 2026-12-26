/**
 * ms-chart 统一入口（零三方依赖，可安全在任意平台按需引入）。
 * 如需在 Web 端启用 Apache ECharts 6，请安装 echarts 后调用 registerMsChartEngine(echarts)
 * 或引入 '@/uni_modules/ms-chart/common/echarts-core' 中的 enableMsChartECharts()。
 */
export { registerMsChartEngine, getMsChartEngine } from './common/engine-registry'
