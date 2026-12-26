# ms-blur

磨砂遮罩层：半透明底 + 明暗两档，用于浮层、工具条、图片说明条这类**功能性遮罩**（不做装饰性玻璃拟态）。

## props

| 名 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| blur | `number` | `12` | 模糊半径 px（Web / 小程序生效） |
| tint | `string` | `auto` | 底色档：`auto`（跟随明暗主题）/ `light` / `dark` |
| opacity | `number` | `0.85` | 底色不透明度 0–1，越界自动夹取 |
| radius | `number` | `12` | 圆角 px（显式传 `0` 可得直角） |
| padding | `number` | `12` | 内边距 px |
| pressable | `boolean` | `false` | 开启按压态反馈与 Web 手型光标 |
| haptic | `boolean` | `true` | 开启 `pressable` 时点击是否触发轻触觉 |
| glass | `boolean` | `false` | iOS 26+ 启用原生 `<glass-effect-view>` 液态玻璃（iOS 15–25 自动降级系统毛玻璃，其余端降级高透磨砂） |
| glassStyle | `'regular' \| 'clear'` | `'regular'` | 液态玻璃材质风格（常规 / 更通透） |
| interactive | `boolean` | `false` | iOS 26+ 液态玻璃原生触摸交互光泽 |
| tintColor | `string` | `''` | 液态玻璃着色（空串表示无着色） |

## emits

- `click()`：点击磨砂层时触发

## slots

默认插槽：遮罩层内容。

## 平台结论（实测）

- **Web**：`backdrop-filter: blur()` 生效，真实模糊（实测截图仅维护者本机保存）。
- **App 蒸汽（iOS 26.5 实测）**：开启 `glass` 时渲染官方原生 `<glass-effect-view>`（HBuilderX 5.25+），iOS 26+ 呈现真液态玻璃折光与交互光泽，iOS 15–25 自动降级系统毛玻璃；未开 `glass` 时维持半透明磨砂底色。
- **App 蒸汽（Android / 鸿蒙）**：官方 CSS 清单尚无 `backdrop-filter`，自动降级为高质感半透明磨砂底与微边。
- **小程序**：同 Web 走 `backdrop-filter`（条件编译 `WEB || MP`），已通过微信小程序实测。

## 不做

原生插件真实模糊、`into=self` 自身内容模糊、滚动重算、任意样式注入。
