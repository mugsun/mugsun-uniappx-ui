## 1.0.4 (2026-12-27)

- 修复内置 2D Canvas 引擎非堆叠对比柱状图、堆叠柱状图、折线/面积对比序列与通用 `:option` 降级渲染
- 补齐 `chartTotal` 英文国际化、TS 类型入口、插件市场徽章与中文标签

## 1.0.3 (2026-12-27)
- 同步套件版本至 1.0.3。
## 1.0.2 (2026-12-27)
- Web 端默认改为零依赖内置 2D Canvas 引擎直出，空白 HBuilderX 工程无需安装 echarts 即可编译运行。
- 新增 index.ts 导出 registerMsChartEngine / getMsChartEngine，并保留 enableMsChartECharts() 供 Web 端可选开启 Apache ECharts 6。
- 校准插件市场快速上手文案与配置说明。
## 1.0.1 (2026-12-26)
- 更新开源许可协议版权署名并优化插件市场文档排版。
## 1.0.0 (2026-12-26)

- 首个正式版本发布：支持折线、面积、柱状、饼图、环形、雷达、散点、漏斗 8 种常用图表；App 与微信小程序走原生 2D Canvas，Web 端支持 Apache ECharts 6 标准 option，自动适配亮暗主题。
