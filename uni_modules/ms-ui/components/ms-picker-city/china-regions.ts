/**
 * 内置精简中国主要省市区默认数据（未传 :options 时开箱即用；显式传 :options="[]" 走空态；
 * 业务如需完整全国 3300+ 区划或四级街道，可通过 :options 传入扁平或 children 树结构覆盖）。
 */
export type DefaultRegionRow = {
	value: string
	label: string
	parent: string
}

export const DEFAULT_CHINA_REGIONS: DefaultRegionRow[] = [
	// 北京市
	{ value: '110000', label: '北京市', parent: '' },
	{ value: '110100', label: '北京城区', parent: '110000' },
	{ value: '110101', label: '东城区', parent: '110100' },
	{ value: '110102', label: '西城区', parent: '110100' },
	{ value: '110105', label: '朝阳区', parent: '110100' },
	{ value: '110106', label: '丰台区', parent: '110100' },
	{ value: '110108', label: '海淀区', parent: '110100' },
	// 上海市
	{ value: '310000', label: '上海市', parent: '' },
	{ value: '310100', label: '上海城区', parent: '310000' },
	{ value: '310101', label: '黄浦区', parent: '310100' },
	{ value: '310104', label: '徐汇区', parent: '310100' },
	{ value: '310106', label: '静安区', parent: '310100' },
	{ value: '310115', label: '浦东新区', parent: '310100' },
	// 天津市
	{ value: '120000', label: '天津市', parent: '' },
	{ value: '120100', label: '天津城区', parent: '120000' },
	{ value: '120101', label: '和平区', parent: '120100' },
	{ value: '120104', label: '南开区', parent: '120100' },
	{ value: '120116', label: '滨海新区', parent: '120100' },
	// 重庆市
	{ value: '500000', label: '重庆市', parent: '' },
	{ value: '500100', label: '重庆城区', parent: '500000' },
	{ value: '500103', label: '渝中区', parent: '500100' },
	{ value: '500105', label: '江北区', parent: '500100' },
	{ value: '500112', label: '渝北区', parent: '500100' },
	// 广东省
	{ value: '440000', label: '广东省', parent: '' },
	{ value: '440100', label: '广州市', parent: '440000' },
	{ value: '440104', label: '越秀区', parent: '440100' },
	{ value: '440106', label: '天河区', parent: '440100' },
	{ value: '440105', label: '海珠区', parent: '440100' },
	{ value: '440300', label: '深圳市', parent: '440000' },
	{ value: '440304', label: '福田区', parent: '440300' },
	{ value: '440305', label: '南山区', parent: '440300' },
	{ value: '440306', label: '宝安区', parent: '440300' },
	{ value: '440400', label: '珠海市', parent: '440000' },
	{ value: '440402', label: '香洲区', parent: '440400' },
	// 浙江省
	{ value: '330000', label: '浙江省', parent: '' },
	{ value: '330100', label: '杭州市', parent: '330000' },
	{ value: '330106', label: '西湖区', parent: '330100' },
	{ value: '330108', label: '滨江区', parent: '330100' },
	{ value: '330110', label: '余杭区', parent: '330100' },
	{ value: '330200', label: '宁波市', parent: '330000' },
	{ value: '330203', label: '海曙区', parent: '330200' },
	{ value: '330212', label: '鄞州区', parent: '330200' },
	// 江苏省
	{ value: '320000', label: '江苏省', parent: '' },
	{ value: '320100', label: '南京市', parent: '320000' },
	{ value: '320102', label: '玄武区', parent: '320100' },
	{ value: '320106', label: '鼓楼区', parent: '320100' },
	{ value: '320105', label: '建邺区', parent: '320100' },
	{ value: '320500', label: '苏州市', parent: '320000' },
	{ value: '320508', label: '姑苏区', parent: '320500' },
	{ value: '320506', label: '吴中区', parent: '320500' },
	// 福建省
	{ value: '350000', label: '福建省', parent: '' },
	{ value: '350100', label: '福州市', parent: '350000' },
	{ value: '350102', label: '鼓楼区', parent: '350100' },
	{ value: '350103', label: '台江区', parent: '350100' },
	{ value: '350200', label: '厦门市', parent: '350000' },
	{ value: '350203', label: '思明区', parent: '350200' },
	{ value: '350205', label: '海沧区', parent: '350200' },
	// 四川省
	{ value: '510000', label: '四川省', parent: '' },
	{ value: '510100', label: '成都市', parent: '510000' },
	{ value: '510104', label: '锦江区', parent: '510100' },
	{ value: '510107', label: '武侯区', parent: '510100' },
	{ value: '510112', label: '龙泉驿区', parent: '510100' },
	// 湖北省
	{ value: '420000', label: '湖北省', parent: '' },
	{ value: '420100', label: '武汉市', parent: '420000' },
	{ value: '420106', label: '武昌区', parent: '420100' },
	{ value: '420111', label: '洪山区', parent: '420100' },
	{ value: '420102', label: '江岸区', parent: '420100' },
	// 陕西省
	{ value: '610000', label: '陕西省', parent: '' },
	{ value: '610100', label: '西安市', parent: '610000' },
	{ value: '610113', label: '雁塔区', parent: '610100' },
	{ value: '610103', label: '碑林区', parent: '610100' },
	// 山东省
	{ value: '370000', label: '山东省', parent: '' },
	{ value: '370100', label: '济南市', parent: '370000' },
	{ value: '370102', label: '历下区', parent: '370100' },
	{ value: '370200', label: '青岛市', parent: '370000' },
	{ value: '370202', label: '市南区', parent: '370200' },
	// 湖南省
	{ value: '430000', label: '湖南省', parent: '' },
	{ value: '430100', label: '长沙市', parent: '430000' },
	{ value: '430102', label: '芙蓉区', parent: '430100' },
	{ value: '430104', label: '岳麓区', parent: '430100' },
]
