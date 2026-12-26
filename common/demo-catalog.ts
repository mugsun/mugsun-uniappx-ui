/**
 * 示例工程的目录：首页的分组、搜索都读这里。
 * 新增一个演示页：在对应分组里加一行 entry()，再到 pages.json 的分包里注册页面。
 * 这是示例工程自己的代码，不属于组件库。
 */

export type DemoEntry = {
	/** 组件名，不带 ms- 前缀 */
	name: string
	/** 中文名 */
	zh: string
	/** 英文名 */
	en: string
	/** 一句话说明用途 */
	desc: string
	url: string
}

export type DemoGroup = {
	key: string
	title: string
	/** 分组图标，取自 ms-icon 的码表 */
	icon: string
	/** 图标块的色调：首页按它挑渐变色，可取的值见首页样式里的 home-tint--* */
	tone: string
	items: DemoEntry[]
}

export type DemoScene = {
	key: string
	title: string
	desc: string
	icon: string
	/** 图标块的色调，取值同 DemoGroup.tone */
	tone: string
	url: string
}

function entry(pack: string, name: string, zh: string, en: string, desc: string): DemoEntry {
	return { name, zh, en, desc, url: '/pages/demo/' + pack + '/' + name } as DemoEntry
}

function scene(key: string, title: string, icon: string, tone: string, desc: string): DemoScene {
	return { key, title, desc, icon, tone, url: '/pages/scene/' + key } as DemoScene
}

export const DEMO_SCENES: DemoScene[] = [
	scene('app-shell', '工作台', 'dashboard-line', 'blue', '数据卡、应用宫格、待办和底部导航'),
	scene('form-login', '登录', 'shield-line', 'indigo', '验证码与密码双方式登录'),
	scene('settings', '设置', 'settings-3-line', 'teal', '账号卡片、分组开关和确认弹层'),
	scene('feed-list', '消息列表', 'chat-3-line', 'green', '下拉刷新、未读徽标和左滑操作'),
	scene('form-create', '信息填写', 'edit-line', 'orange', '表单校验、本地草稿和吸底提交栏'),
	scene('content-waterfall', '内容发现', 'image-line', 'pink', '选项卡与瀑布流图文浏览'),
	scene('nav-search-header', '搜索', 'search-line', 'violet', '搜索历史、热门词和结果列表'),
	scene('drawer-panel', '筛选', 'filter-line', 'amber', '排序、快捷条件和底部筛选面板'),
	scene('perf-lab', '性能实验室', 'sparkles-fill', 'violet', '4K 列表、1K 瀑布与 120Hz 拖拽'),
]

export const DEMO_GROUPS: DemoGroup[] = [
	{
		key: 'basic',
		title: '基础',
		icon: 'apps-line',
		tone: 'blue',
		items: [
			entry('basic', 'button', '按钮', 'Button', '触发一个即时操作，如提交、确认、删除。'),
			entry('basic', 'text', '文本', 'Text', '展示文字，统一字号、颜色和省略规则。'),
			entry('nav', 'title', '标题', 'Title', '分级标题，区分内容层次。'),
			entry('basic', 'icon', '图标', 'Icon', '每个图标都有实心和线性两款，可调尺寸、色调和旋转。'),
			entry('basic', 'tag', '标签', 'Tag', '标记状态、类别或属性，也可用于筛选。'),
			entry('basic', 'badge', '徽标', 'Badge', '在图标或头像右上角提示数量与状态。'),
			entry('basic', 'divider', '分割线', 'Divider', '分隔内容区块，可带文字。'),
			entry('basic', 'cell', '单元格', 'Cell', '列表里的一行，承载标题、说明和操作入口。'),
			entry('basic', 'sheet', '容器', 'Sheet', '承载内容的卡片容器，可配圆角、描边和阴影。'),
			entry('basic', 'image', '图片', 'Image', '展示图片，自带加载中和加载失败的占位。'),
			entry('basic', 'empty', '空状态', 'Empty', '没有数据或加载失败时的占位提示。'),
			entry('basic', 'loading', '加载', 'Loading', '表示数据加载中或操作处理中。'),
			entry('basic', 'overlay', '遮罩层', 'Overlay', '盖住页面的半透明遮罩，强调上层内容。'),
			entry('basic', 'link', '链接', 'Link', '文字链接，用于跳转页面或触发操作。'),
			entry('basic', 'transition', '过渡', 'Transition', '元素进场、离场时的过渡效果。'),
			entry('basic', 'safe-area', '安全区', 'SafeArea', '自动适配顶部状态栏与底部操作条留白。'),
			entry('basic', 'space', '间距布局', 'Space', '统一管理横向与纵向排列子项的留白，自动归零尾边距。'),
			entry('basic', 'config-provider', '全局配置', 'ConfigProvider', '为子树局部切换品牌色、变量或独立暗色。'),
			entry('basic', 'copy', '一键复制', 'Copy', '点击写入剪贴板并即时切换对勾成功反馈。'),
		],
	} as DemoGroup,
	{
		key: 'form',
		title: '表单',
		icon: 'edit-line',
		tone: 'green',
		items: [
			entry('form', 'input', '输入框', 'Input', '单行文本输入，支持前后缀、清空和校验状态。'),
			entry('form', 'textarea', '多行输入', 'Textarea', '多行文本输入，支持自动增高和字数统计。'),
			entry('form', 'search', '搜索', 'Search', '搜索输入栏，可带右侧操作按钮。'),
			entry('form', 'form', '表单', 'Form', '统一管理表单项的布局、校验和提交。'),
			entry('form', 'switch', '开关', 'Switch', '在开、关两种状态之间切换。'),
			entry('form', 'checkbox', '复选框', 'Checkbox', '在一组选项中选择多个。'),
			entry('form', 'radio', '单选框', 'Radio', '在一组选项中选择一个。'),
			entry('form', 'stepper', '步进器', 'Stepper', '点击加减按钮，在范围内调整数值。'),
			entry('form', 'rate', '评分', 'Rate', '对事物打分，支持半星和只读。'),
			entry('form', 'slider', '滑块', 'Slider', '拖动滑块在范围内选值，支持双滑块。'),
			entry('form', 'calendar', '日历', 'Calendar', '按月展示日期，选择单日、多日或区间。'),
			entry('form', 'picker', '选择器', 'Picker', '滚轮选择器，从一组或多组选项里选值。'),
			entry('form', 'picker-date', '日期选择', 'PickerDate', '滚轮选择年月日与纯时分秒。'),
			entry('form', 'between-time', '时间区间', 'BetweenTime', '起止时间段选择，内置快捷范围与自动校正。'),
			entry('form', 'picker-city', '城市选择', 'PickerCity', '省、市、区三级联动选择。'),
			entry('form', 'picker-selected', '搜索选择', 'PickerSelected', '在弹层里搜索并选择，适合选项很多时。'),
			entry('form', 'cascader', '级联选择', 'Cascader', '逐级选择有层级关系的数据。'),
			entry('feedback', 'upload', '上传', 'Upload', '选择图片并上传，展示上传状态。'),
			entry('form', 'otp-input', '分格验证码', 'OtpInput', '支持短信自动填充、一键粘贴拆分与密文模式。'),
			entry('form', 'verify-code', '验证码倒计时', 'VerifyCode', '集成发送按钮、加载态与等宽数字倒计时。'),
			entry('form', 'input-tag', '标签输入', 'InputTag', '输入后回车生成标签，可逐个删除。'),
			entry('form', 'mention', '提及', 'Mention', '输入 @ 时弹出候选列表并插入。'),
			entry('form', 'color-picker', '颜色选择', 'ColorPicker', '从色板或色相条里选取颜色。'),
			entry('form', 'weekbar', '周选择条', 'Weekbar', '一行七天，左右切换整周。'),
			entry('form', 'keyboard', '键盘', 'Keyboard', '数字、密码、身份证、车牌专用键盘。'),
			entry('form', 'sign-board', '签名板', 'SignBoard', '手写签名板，用于电子签名。'),
			entry('form', 'slide-verify', '滑动验证', 'SlideVerify', '拖动滑块完成人机验证。'),
		],
	} as DemoGroup,
	{
		key: 'nav',
		title: '导航',
		icon: 'menu-line',
		tone: 'violet',
		items: [
			entry('nav', 'navbar', '导航栏', 'Navbar', '页面顶部导航，含自动返回、标题和胶囊避让。'),
			entry('nav', 'page', '页面容器', 'Page', '整合页面四态、安全区与命令式全局反馈。'),
			entry('nav', 'footer-bar', '底部操作栏', 'FooterBar', '吸底主次动作按钮栏，自动适配底部安全区。'),
			entry('nav', 'action-bar', '详情底栏', 'ActionBar', '左侧快捷图标入口与右侧主次动作按钮一体化底栏。'),
			entry('nav', 'tabbar', '标签栏', 'Tabbar', '页面底部的一级导航。'),
			entry('nav', 'tabs', '选项卡', 'Tabs', '在同一页面内切换不同内容。'),
			entry('nav', 'segmented', '分段器', 'Segmented', '在少量并列选项间快速切换视图。'),
			entry('nav', 'sidebar', '侧边栏', 'Sidebar', '左侧纵向分类导航，联动右侧内容。'),
			entry('nav', 'steps', '步骤条', 'Steps', '展示任务的步骤和当前进度。'),
			entry('nav', 'sticky', '吸顶', 'Sticky', '滚动到顶部时把内容固定住。'),
			entry('nav', 'indexbar', '索引栏', 'Indexbar', '按字母索引快速定位长列表。'),
			entry('nav', 'dropdown', '下拉菜单', 'Dropdown', '列表上方的下拉筛选菜单。'),
			entry('nav', 'grid', '宫格', 'Grid', '等分宫格，用于功能入口导航。'),
			entry('nav', 'row', '栅格行', 'Row', '栅格布局的行，控制列的排列与间距。'),
			entry('nav', 'col', '栅格列', 'Col', '栅格布局的列，设置占比与偏移。'),
			entry('nav', 'pagination', '分页', 'Pagination', '移动端简洁翻页与完整页码浏览跳转。'),
			entry('nav', 'backtop', '回到顶部', 'Backtop', '滚动一段距离后出现，点击回到顶部。'),
		],
	} as DemoGroup,
	{
		key: 'display',
		title: '展示',
		icon: 'pie-chart-line',
		tone: 'orange',
		items: [
			entry('display', 'card', '卡片', 'Card', '结构化的内容卡片，含头图、标题、正文和操作区。'),
			entry('display', 'descriptions', '描述列表', 'Descriptions', '订单详情与账单明细键值展示，支持一键复制与窄屏自适应。'),
			entry('display', 'timeline', '时间轴', 'Timeline', '垂直展示物流轨迹、审批节点与动态记录。'),
			entry('display', 'avatar', '头像', 'Avatar', '用图片、文字或图标表示用户。'),
			entry('display', 'avatar-group', '头像组', 'AvatarGroup', '横排重叠展示一组头像，超出上限自动折叠计数。'),
			entry('display', 'swiper', '轮播', 'Swiper', '支持圆点、页码、缩放与卡片动效的轮播。'),
			entry('display', 'progress', '进度条', 'Progress', '展示操作或任务的当前进度。'),
			entry('display', 'skeleton', '骨架屏', 'Skeleton', '数据加载前用灰色占位勾勒页面结构。'),
			entry('display', 'result', '结果', 'Result', '反馈一次操作的结果，引导下一步。'),
			entry('display', 'collapse', '折叠面板', 'Collapse', '把内容分组收起，点击标题展开。'),
			entry('display', 'table', '表格', 'Table', '移动端轻量表格，支持横向滚动、排序和勾选。'),
			entry('display', 'countdown', '倒计时', 'Countdown', '实时倒计时，可暂停和重置。'),
			entry('display', 'money', '金额', 'Money', '格式化展示金额，支持千分位和大写。'),
			entry('display', 'rolling-number', '数字滚动', 'RollingNumber', '数值变化时滚动过渡到新值。'),
			entry('display', 'paragraph', '段落', 'Paragraph', '多行正文，可限制行数并省略。'),
			entry('display', 'read-more', '展开阅读', 'ReadMore', '多行正文与任意内容块自动折叠，一键展开全文。'),
			entry('display', 'scroll-x', '横向滚动', 'ScrollX', '横向滚动容器，底部带进度指示。'),
			entry('display', 'waterfall', '瀑布流', 'Waterfall', '多列不等高的瀑布流布局。'),
			entry('display', 'virtual-list', '虚拟列表', 'VirtualList', '只渲染可见区域的行，适合超长列表。'),
			entry('display', 'list-page', '分页列表', 'ListPage', '下拉刷新、触底加载与四态合一的列表容器。'),
			entry('display', 'html', '富文本', 'Html', '跨端零插件渲染 HTML 富文本。'),
			entry('display', 'image-group', '图片组', 'ImageGroup', '评论、动态里的多图宫格，点击可预览。'),
			entry('display', 'image-viewer', '图片预览', 'ImageViewer', '全屏查看大图，左右滑动翻页。'),
			entry('display', 'image-resizer', '图片裁剪', 'ImageResizer', '拖动、缩放、翻转后裁剪图片。'),
			entry('display', 'cropper', '头像裁切器', 'Cropper', '内置比例预设、头像圆形提示与相册换图的裁切工作台。'),
			entry('display', 'qrcode', '二维码', 'Qrcode', '把文本或链接生成二维码。'),
			entry('display', 'barcode', '条形码', 'Barcode', '把文本生成一维条形码。'),
			entry('display', 'watermark', '水印', 'Watermark', '给页面区域铺上文字水印。'),
			entry('display', 'tree', '树', 'Tree', '展示层级数据，支持展开和勾选。'),
			entry('display', 'tree-select', '树形选择', 'TreeSelect', '多列树形选择，逐级下钻。'),
			entry('nav', 'footer', '页脚', 'Footer', '页面底部的版权、链接与品牌信息。'),
		],
	} as DemoGroup,
	{
		key: 'feedback',
		title: '反馈',
		icon: 'notification-line',
		tone: 'pink',
		items: [
			entry('feedback', 'popup', '弹出层', 'Popup', '从屏幕四边或中间弹出的内容容器。'),
			entry('feedback', 'modal', '对话框', 'Modal', '需要用户确认或知晓的对话框。'),
			entry('feedback', 'toast', '轻提示', 'Toast', '轻量的操作反馈，自动消失。'),
			entry('feedback', 'action-sheet', '动作面板', 'ActionSheet', '从底部弹出的一组操作选项。'),
			entry('feedback', 'drawer', '抽屉', 'Drawer', '从屏幕四边滑出的面板。'),
			entry('feedback', 'floating-panel', '浮动面板', 'FloatingPanel', '底部多档停靠可拖拽抽屉，滚动无缝交接。'),
			entry('feedback', 'popover', '气泡', 'Popover', '点击元素弹出的气泡提示。'),
			entry('feedback', 'alert', '警告条', 'Alert', '页面内的警示信息，可关闭。'),
			entry('feedback', 'notice-bar', '通知栏', 'NoticeBar', '展示公告与通知，多条时纵向轮播。'),
			entry('feedback', 'snackbar', '消息条', 'Snackbar', '顶部或底部的消息条，可带操作按钮。'),
			entry('feedback', 'pull-refresh', '下拉刷新', 'PullRefresh', '下拉列表刷新数据。'),
			entry('feedback', 'swipe-cell', '滑动单元格', 'SwipeCell', '左右滑动列表项，露出操作按钮。'),
			entry('feedback', 'fab', '悬浮按钮', 'Fab', '悬浮在页面上的操作按钮，可展开更多操作。'),
			entry('feedback', 'guide', '引导', 'Guide', '分步高亮页面元素，引导新用户。'),
			entry('feedback', 'animation', '动画', 'Animation', '按预设名称播放一次动画。'),
			entry('feedback', 'modal-page', '整页模态', 'ModalPage', '覆盖整页的模态层，适合完整流程。'),
		],
	} as DemoGroup,
	{
		key: 'media',
		title: 'AI 与媒体',
		icon: 'magic-line',
		tone: 'teal',
		items: [
			entry('media', 'markdown', 'Markdown', 'Markdown', '原生渲染 Markdown 内容，不依赖网页容器。'),
			entry('media', 'chat', '对话', 'Chat', '对话消息列表，支持 Markdown、智能滚底与流式输出。'),
			entry('media', 'chat-composer', 'AI 输入底栏', 'ChatComposer', '多行自增高对话输入栏，一键发送与停止生成。'),
			entry('media', 'thinking', 'AI 思考过程', 'Thinking', '可折叠深度思考块，实时展示推理状态与耗时。'),
			entry('media', 'prompts', '快捷提示词', 'Prompts', 'AI 引导提问与追问建议胶囊。'),
			entry('media', 'voice-input', 'AI 语音输入', 'VoiceInput', '按住说话波纹动画、秒表计时与上滑取消。'),
			entry('media', 'audio', '音频播放条', 'Audio', '语音消息气泡与可拖动进度条的音频播放卡片。'),
			entry('media', 'ai-toolbar', 'AI 快捷工具条', 'AiToolbar', '重写、翻译、润色、总结等一键指令胶囊条。'),
			entry('media', 'attachment-bar', '多模态附件条', 'AttachmentBar', '图片缩略图预览与文件卡片上传状态管理条。'),
			entry('media', 'citation', 'AI 引用溯源', 'Citation', '行内来源角标与底部溯源链接抽屉。'),
			entry('media', 'camera', '相机', 'Camera', '页面内的相机取景与拍照。'),
			entry('media', 'webview', '网页容器', 'Webview', '页面内嵌网页，带导航工具条。'),
			entry('media', 'svg', '矢量图', 'Svg', '显示 SVG 矢量图，可着色。'),
			entry('media', 'blur', '磨砂', 'Blur', '磨砂效果的遮罩层。'),
			entry('media', 'barrage', '弹幕', 'Barrage', '叠在内容上方的弹幕层。'),
			entry('media', 'drag', '拖拽排序', 'Drag', '长按拖拽，给列表或宫格换序。'),
			entry('media', 'finger', '手势', 'Finger', '识别单击、双击、长按、滑动、捏合和旋转。'),
			entry('media', 'view-tofull', '全屏展开', 'ViewTofull', '点击把一块区域展开到全屏。'),
		],
	} as DemoGroup,
	{
		key: 'advanced',
		title: '进阶与可视化',
		icon: 'pie-chart-line',
		tone: 'amber',
		items: [
			entry('media', 'chart', '图表', 'Chart', '折线、柱状、饼图、雷达等常用图表。'),
			entry('media', 'graph', '关系图', 'Graph', '树、力导向和层次关系图。'),
			entry('display', 'tree-flat', '思维导图', 'TreeFlat', '用画布绘制平面树和思维导图。'),
			entry('display', 'text-cloud', '词云', 'TextCloud', '按权重排布关键词的词云。'),
			entry('media', 'editor', '编辑器', 'Editor', 'Markdown 编辑器，带工具条和实时预览。'),
			entry('media', 'devtool', '调试面板', 'Devtool', '页内调试面板，查看记录与环境信息。'),
		],
	} as DemoGroup,
	{
		key: 'kits',
		title: '业务套件',
		icon: 'shield-line',
		tone: 'indigo',
		items: [
			entry('kits', 'privacy-modal', '隐私合规弹窗', 'PrivacyModal', 'App 与微信小程序隐私授权弹窗及降级回调。'),
			entry('kits', 'permission-banner', '权限用途浮层', 'PermissionBanner', 'Android 绑定系统权限监听，弹出同步展示用途说明。'),
			entry('kits', 'china-input', '证件与号牌', 'ChinaInput', '手机号 3-4-4、身份证国标校验与 7/8 位新能源车牌输入。'),
			entry('kits', 'pay-sheet', '安全收银台', 'PaySheet', '等宽金额、多渠道切换与 6 位支付密码安全键盘。'),
			entry('kits', 'auth-bar', '登录合规栏', 'AuthBar', '一键登录与微信登录组合，未勾选协议自动弹窗引导。'),
			entry('kits', 'share-sheet', '分享海报面板', 'ShareSheet', '微信/朋友圈/复制链接与内置二维码海报预览闭环。'),
		],
	} as DemoGroup,
]

/** 保留向后兼容的旧双胞胎组件入口（目录主推单一最强组件，搜索仍可直达） */
export const LEGACY_DEMO_ENTRIES: DemoEntry[] = [
	entry('form', 'code-input', '验证码输入（兼容）', 'CodeInput', '兼容旧版分格验证码，推荐优先使用 ms-otp-input。'),
	entry('nav', 'more', '内容折叠（兼容）', 'More', '兼容旧版内容折叠，推荐优先使用 ms-read-more。'),
	entry('display', 'swiper-fx', '动效轮播（兼容）', 'SwiperFx', '兼容旧版动效轮播，推荐优先使用 ms-swiper effect。'),
]

/** 组件总数，首页的统计数字用 */
export function demoEntryCount(): number {
	let total = 0
	for (let index = 0; index < DEMO_GROUPS.length; index++) {
		total = total + DEMO_GROUPS[index].items.length
	}
	return total
}

/** 常用口语搜索别名（支持中文同义词与高频场景词直达） */
const SEARCH_SYNONYMS: Record<string, string[]> = {
	弹窗: ['popup', 'modal', 'action-sheet', 'drawer', 'popover', 'modal-page', 'privacy-modal'],
	弹框: ['popup', 'modal', 'action-sheet', 'popover', 'privacy-modal'],
	提示: ['toast', 'snackbar', 'alert', 'popover', 'notice-bar', 'result'],
	下拉: ['dropdown', 'pull-refresh', 'picker', 'cascader', 'picker-selected'],
	上传: ['upload', 'camera', 'attachment-bar'],
	加载: ['loading', 'skeleton', 'progress', 'pull-refresh', 'list-page'],
	骨架: ['skeleton', 'loading'],
	日历: ['calendar', 'weekbar', 'picker-date', 'between-time'],
	日期: ['picker-date', 'calendar', 'between-time', 'weekbar'],
	时间: ['picker-date', 'between-time', 'countdown', 'timeline'],
	图标: ['icon', 'svg', 'badge'],
	表格: ['table', 'descriptions'],
	聊天: ['chat', 'chat-composer', 'thinking', 'prompts', 'voice-input', 'ai-toolbar', 'citation'],
	对话: ['chat', 'chat-composer', 'thinking', 'prompts', 'modal'],
	开关: ['switch', 'checkbox', 'radio'],
	表单: ['form', 'input', 'textarea', 'china-input', 'otp-input', 'verify-code'],
	进度: ['progress', 'steps', 'loading'],
	轮播: ['swiper', 'swiper-fx'],
	折叠: ['collapse', 'read-more', 'more', 'thinking'],
	抽屉: ['drawer', 'popup', 'floating-panel'],
	按钮: ['button', 'fab', 'action-bar', 'footer-bar', 'auth-bar'],
	输入: ['input', 'textarea', 'search', 'china-input', 'otp-input', 'input-tag', 'mention', 'keyboard'],
	头像: ['avatar', 'avatar-group', 'cropper'],
	图片: ['image', 'image-group', 'image-viewer', 'image-resizer', 'cropper', 'upload'],
	相机: ['camera', 'upload'],
	音频: ['audio', 'voice-input'],
	语音: ['voice-input', 'audio'],
	支付: ['pay-sheet', 'money', 'keyboard'],
	隐私: ['privacy-modal', 'permission-banner', 'auth-bar'],
	分享: ['share-sheet', 'action-sheet', 'qrcode'],
	复制: ['copy', 'descriptions'],
	验证: ['otp-input', 'verify-code', 'slide-verify', 'code-input'],
	导航: ['navbar', 'tabbar', 'tabs', 'sidebar', 'segmented', 'steps', 'indexbar'],
	菜单: ['dropdown', 'drawer', 'action-sheet', 'popover'],
	分页: ['pagination', 'list-page', 'virtual-list'],
	列表: ['list-page', 'virtual-list', 'cell', 'waterfall', 'indexbar'],
	瀑布: ['waterfall'],
	安全: ['safe-area', 'privacy-modal', 'permission-banner', 'pay-sheet'],
	主题: ['config-provider'],
	暗黑: ['config-provider'],
	ai: ['chat', 'chat-composer', 'thinking', 'prompts', 'voice-input', 'ai-toolbar', 'attachment-bar', 'citation', 'markdown'],
}

/** 轻量模糊子序列匹配（如 btn -> button、pkr -> picker、收银 -> 安全收银台） */
function isSubsequence(needle: string, haystack: string): boolean {
	if (needle.length < 2 || needle.length > haystack.length) {
		return false
	}
	let ni = 0
	for (let hi = 0; hi < haystack.length && ni < needle.length; hi++) {
		if (haystack.charCodeAt(hi) == needle.charCodeAt(ni)) {
			ni++
		}
	}
	return ni == needle.length
}

function collectSynonymTargets(word: string): Set<string> {
	const set = new Set<string>()
	const keys = Object.keys(SEARCH_SYNONYMS)
	for (let i = 0; i < keys.length; i++) {
		const key = keys[i]
		if (key == word || (word.length >= 2 && (key.includes(word) || word.includes(key)))) {
			const list = SEARCH_SYNONYMS[key]
			for (let j = 0; j < list.length; j++) {
				set.add(list[j])
			}
		}
	}
	return set
}

/** 按关键字找组件：精确/子串/中文同义词优先，随后补充模糊子序列匹配；关键字为空返回空数组 */
export function searchDemoEntries(keyword: string): DemoEntry[] {
	const word = keyword.trim().toLowerCase()
	const exactFound: DemoEntry[] = []
	const fuzzyFound: DemoEntry[] = []
	if (word.length == 0) {
		return exactFound
	}
	const seen = new Set<string>()
	const aliasSet = collectSynonymTargets(word)
	const scanList = (items: DemoEntry[]): void => {
		for (let i = 0; i < items.length; i++) {
			const item = items[i]
			if (seen.has(item.url)) {
				continue
			}
			const tag = 'ms-' + item.name
			const zhLow = item.zh.toLowerCase()
			const enLow = item.en.toLowerCase()
			const descLow = item.desc.toLowerCase()
			const hitExact =
				aliasSet.has(item.name) ||
				tag.includes(word) ||
				zhLow.includes(word) ||
				enLow.includes(word) ||
				descLow.includes(word)
			if (hitExact) {
				seen.add(item.url)
				exactFound.push(item)
				continue
			}
			if (isSubsequence(word, item.name) || isSubsequence(word, zhLow) || isSubsequence(word, enLow)) {
				seen.add(item.url)
				fuzzyFound.push(item)
			}
		}
	}
	for (let groupIndex = 0; groupIndex < DEMO_GROUPS.length; groupIndex++) {
		scanList(DEMO_GROUPS[groupIndex].items)
	}
	scanList(LEGACY_DEMO_ENTRIES)
	for (let i = 0; i < fuzzyFound.length; i++) {
		exactFound.push(fuzzyFound[i])
	}
	return exactFound
}
