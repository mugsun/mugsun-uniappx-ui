# ms-switch

开关：在开、关两种状态之间切换。用 `v-model`（布尔值）/ `size` / `disabled` / `loading` / `beforeChange` / `label` / `activeIcon` / `voidIcon` / `haptic`（默认 `true`）。

外形和颜色按现代原生开关：正圆形白色滑块，开启时轨道是绿色，关闭时是灰色。

## 尺寸

| `size` | 轨道 | 滑块 |
| --- | --- | --- |
| `sm` | 42 × 24 | 20 × 20 |
| `md`（默认） | 50 × 30 | 26 × 26 |
| `lg` | 58 × 34 | 30 × 30 |

- 滑块四周离轨道 2
- 根节点宽度固定与对应档位轨道等宽，竖排时不被父容器拉成整行宽，点击热区与开关本体一致
- 这些值在 `tokens.scss` 的 `$ms-switch-*` 里

## 颜色

- 开启的轨道读 `--ms-color-switch-on`（亮色 `#34c759`，暗色 `#30d158`）
- 关闭的轨道读 `--ms-color-switch-off`（亮色 `#c5c5c7`，暗色 `#656569`）
- 开启色不跟主色走。要让开关用品牌色，在页面或外层容器的类上改 `--ms-color-switch-on`
- 滑块两套主题都是白色（`--ms-color-switch-thumb`，默认 `#ffffff`）
- 滑块里的文字、图标、加载圈按白底取色：开启时是成功色，关闭时是灰色，暗色页面里也不变浅
- 没有 `color`、`bgColor` 这类样式属性，颜色只通过主题变量改

```scss
/* 页面自己的样式：这个容器里的开关用品牌色 */
.my-brand-area {
	--ms-color-switch-on: #0088ff;
}
```

变量的值写颜色字面量：App 上不支持用 `var()` 给变量赋值（<https://doc.dcloud.net.cn/uni-app-x/css/common/function.html#customvar>）。

## 滑块里的内容

- `label`：两项的数组 `[开启时的字, 关闭时的字]`，如 `['开', '关']`；不是两项就不显示。字号 10，每项放一个字
- `activeIcon` / `voidIcon`：支持单独或同时配置开启、关闭态图标
- 同时传了文字和图标，显示文字
- `loading`：滑块里显示加载圈，盖过文字和图标

## 交互

- 点一下切换；`disabled` 或 `loading` 时点了不切换，也不发事件
- 滑块的位置和轨道的颜色有过渡；按下时整体变淡
- `beforeChange`：切换前拦截函数 `(next: boolean) => boolean | Promise<boolean>`；返回 Promise 期间自动展示滑块加载圈并阻止重复点击，通过时触发 `light` 触觉并提交，拒绝或抛错时触发 `medium` 触觉并维持原态
- `disabled` 时整体透明度 0.45
- 开关显示的状态只跟传进来的值走：父组件不改值，点了也不会变

## emits

- `update:modelValue(value: boolean)`
- `change(value: boolean)`：参数是点击后要变成的值
- `click(value: boolean)`：点击开关时触发（参数为当前状态）

## 示例

放在列表行的右侧：

```html
<ms-cell title="消息通知">
	<template #note>
		<ms-switch v-model="notifyOn" />
	</template>
</ms-cell>
```

先问服务器、成功了再切：不用 `v-model`，传 `:model-value` 和 `loading`，在 `change` 里发请求，成功后自己改值。

```html
<ms-switch :model-value="pushOn" :loading="saving" @change="savePush" />
```

```ts
const pushOn = ref(false)
const saving = ref(false)

function savePush(next: boolean): void {
	saving.value = true
	// 这里换成自己的请求；成功后再改值，失败就保持原样
	setTimeout(() => {
		pushOn.value = next
		saving.value = false
	}, 600)
}
```
