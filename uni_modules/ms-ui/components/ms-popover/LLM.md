# ms-popover

气泡提示与快捷操作菜单。触发元素放默认插槽，内容支持三种写法：`content` 纯文本、`actions` 内置图标菜单、`#content` 自定义插槽。

## props

| 名 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| visible | `boolean` | `false` | 是否显示（支持 `v-model:visible` 受控；不传也可点击触发器自行开关） |
| content | `string` | `''` | 纯文本提示内容 |
| actions | `any[]` | `[]` | 快捷操作菜单项：`{ text, icon?, value?, disabled?, danger? }[]` |
| placement | `'top' \| 'top-left' \| 'top-right' \| 'bottom' \| 'bottom-left' \| 'bottom-right'` | `'top'` | 期望弹出方向 |
| theme | `'dark' \| 'light' \| 'brand' \| 'success' \| 'warning' \| 'error'` | `'dark'` | 语义主题（暗色自动联动） |
| showArrow | `boolean` | `true` | 是否显示指向触发器中心的箭头 |
| offset | `number` | `8` | 气泡与触发器间距（px） |
| overlay | `boolean` | `false` | 是否显示柔和半透明背景蒙层（菜单聚焦场景） |
| closeOnClickOutside | `boolean` | `true` | 点击或拖动外部区域关闭 |
| autoFlip | `boolean` | `true` | 垂直视口空间不足时自动翻向（含 Web `windowTop` 导航栏高度扣减） |
| closeOnContentClick | `boolean` | `false` | 点击自定义内容区后是否自动关闭 |
| closeOnActionClick | `boolean` | `true` | 点击内置 `actions` 菜单项后是否自动关闭 |
| disabled | `boolean` | `false` | 禁用触发弹出 |
| maxWidth | `number` | `0` | 最大气泡宽度（px，0 表示使用默认上限） |
| haptic | `boolean` | `true` | 开启原生轻触觉反馈（`uni.vibrateShort`） |
| zIndex | `number` | `900` | 层级 |

## emits

`update:visible(boolean)` · `visible-change(boolean)` · `select({ item, index, value, text })`

## expose

`open()` · `close()` · `reposition()`

## 用法

```vue
<!-- 零 v-model 开箱即用 -->
<ms-popover content="复制成功">
	<ms-button size="sm" variant="soft" theme="primary">点我提示</ms-button>
</ms-popover>

<!-- 一行内置动作菜单 + 聚焦蒙层 -->
<ms-popover
	:actions="[{ text: '发起群聊', icon: 'chatbubble' }, { text: '扫一扫', icon: 'scan' }, { text: '删除', icon: 'trash', danger: true }]"
	placement="bottom-right"
	:overlay="true"
	@select="onSelect"
>
	<ms-button size="sm" shape="circle" icon="add" />
</ms-popover>
```

## 实现要点

- 气泡层采用 `position: fixed` 全视口坐标系，彻底脱离窄触发按钮宽度约束与父容器 `overflow: hidden` 裁切；保留在组件子树内以完整继承页面 `.ms-theme-dark` 与 `ms-config-provider` 令牌。
- 打开时先以 `scale(1)` 离屏挂载，通过单次 `SelectorQuery`（含 Android 蒸汽首帧重试）同时测得触发器与气泡真实宽高，完成水平视口钳位、垂直自动翻向与动态箭头中心追踪；外层固定层仅控 `opacity`、内层容器执行空间缩放弹入（全端无 `@keyframes`）；浅色主题采用双层带边框箭头无缝衔接。
