# ms-segmented

分段选择：在少量并列的选项之间切换视图。用 `options` / `v-model:value`（选中项的下标）/ `size` / `block` / `disabled`。

外形按 iOS 的分段控件：胶囊形的半透明轨道，选中项是一块浮起来的胶囊。

## options

数组，每一项可以直接写字符串（如 `['日', '周', '月']`），也可以写成对象：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `label` | string | 文字 |
| `icon` | string | 图标名，显示在文字前面；不传就只有文字 |
| `disabled` | boolean | 这一项不可选 |

`value` 是下标，从 0 起，默认 0。

## 尺寸

| `size` | 轨道高 | 选中块高 | 字号 |
| --- | --- | --- | --- |
| `sm` | 28 | 24 | 12 |
| `md`（默认） | 32 | 28 | 13 |
| `lg` | 40 | 36 | 15 |

- 三档指的是整条轨道的高；选中块四周离轨道 2
- 默认按内容占宽，每项左右内边距 12；`block` 撑满父容器，各项均分宽度
- 这些值在 `tokens.scss` 的 `$ms-segmented-*` 里

## 颜色

- 轨道读 `--ms-color-fill`（亮色 `rgba(118,118,128,0.12)`，暗色 `rgba(118,118,128,0.24)`）
  - 半透明：放在白卡片上和灰页面上都比底深一档
- 选中块读 `--ms-color-segmented-thumb`（亮色 `#ffffff`，暗色 `#69696f`），带一道很轻的投影
- 文字选中和未选中都是正文色，选中的加粗；图标跟文字同色。靠选中块和字重区分，不靠颜色
- 选中块切换时连续滑动（`transform, width` 过渡），首帧未测前由项内 `.ms-segmented__thumb` 兜底防闪，窗口缩放（`#ifdef WEB || MP-WEIXIN`）或属性变化自动重测（带卸载守卫）；暴露 `resize()` 供弹层内重算
- 支持 `haptic`（默认 `true`）：切换选项时触发轻触觉反馈

## 禁用

- `disabled`：整组不可选；`options` 里单项的 `disabled`：只有那一项不可选
- 不可选的项变淡，点了不发事件

## emits

- `update:value(index: number)`
- `change(index: number)`

点已经选中的项不发事件。

## 示例

```html
<ms-segmented v-model:value="tabIndex" :options="tabs" block @change="onTabChange" />
```

```ts
const tabIndex = ref(0)
const tabs = [
	{ label: '全部订单' } as Record<string, any>,
	{ label: '待付款' } as Record<string, any>,
	{ label: '待收货', icon: 'cube-outline' } as Record<string, any>,
] as Record<string, any>[]

function onTabChange(index: number): void {
	// index 是新选中项的下标
}
```

选项多、文字长或者要横向滚动时用 `ms-tabs`。
