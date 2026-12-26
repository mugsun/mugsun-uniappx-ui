# ms-safe-area

安全区占位组件：自动适配顶部状态栏、底部全面屏黑条与自定义导航总高度，内置 `uni.onWindowResize` 监听响应旋转与折叠屏变化，四端开箱即用。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `position` | `'top' \| 'bottom' \| 'header'` | `'bottom'` | 安全区位置（`header` = 状态栏 + 导航栏总高） |
| `minHeight` | `number` | `0` | 最小保底高度（px），解决安卓/Web `bottom=0` 紧贴底边又不撑高 iPhone |
| `extra` | `number` | `0` | 额外追加高度（px） |

## Expose

- `refresh()`：手动重新读取当前窗口安全区尺寸
