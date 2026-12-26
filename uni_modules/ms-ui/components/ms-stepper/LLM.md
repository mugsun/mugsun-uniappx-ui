# ms-stepper

步进器：四种外观，三档尺寸，支持步长、上下限与小数位。

- `theme`：`normal`（默认）圆形灰底按钮；`filled` 方块，按钮和输入框都有灰底；`outline` 圆形描边；`plain` 没有底色
- `size`：按钮边长 `sm` 28 / `md` 32 / `lg` 40，数字字号 14 / 16 / 17；`precision > 0` 时固定补零格式化并启用 `tabular-nums` 防跳动
- `auto-hide-minus`：当前值等于 `min` 时隐藏减号与输入框（仅留加号），适配购物车/点单场景
- `before-change`：变更前拦截函数 `(next: number) => boolean | Promise<boolean>`；异步校验期间锁定重复点击，通过时触发 `light` 触觉，拒绝/异常时触发 `medium` 触觉并回滚
- `haptic`（默认 `true`）：步进成功触发 `light`，触达 `min`/`max` 越界或拦截拒绝触发 `medium`
- 越界不静默：触达 `min`/`max` 时发 `overlimit`（`'minus'` / `'plus'`），按钮同时置灰；动态变更 `min`/`max`/`precision` 自动重钳位
- 对外方法（`defineExpose`）：`focus()`、`blur()`（非 Web 同步调用 `uni.hideKeyboard()`）；动态切为禁用/禁输时同步中止长按并收焦
- `disable-input` 只锁输入框，加减按钮仍可用；`disabled` 锁全部
- 点一下的步进走 `click`；触摸事件只管长按，按下时不步进（手指从按钮上划走滚页面时平台不发 `click`，值不变）
- `longPress` 默认开：按住 400ms 步进第一次，之后每 100ms 一次；按住期间手指挪开超过 10px 就停
  - 长按步进过的那一轮，松手时平台补来的 `click` 不再步进（松手后 400ms 内；期间又按下算新的一轮）
  - 按住到上下限：步进不动了就停，`overlimit` 只报这一次，不跟着定时器反复报；到头后再点、再按住，各报一次
  - 按钮的 `touchmove` 不加 `.stop`：小程序里 `.stop` 会编成 `catchtouchmove`，页面就滚不动了
  - Web 上浏览器在手指挪出二十多像素之前不派发 `touchmove`：划得很慢（60px 用 1 秒以上）仍会先走一两步
- 加减号是图标（`remove` / `add`），档位跟着 `size` 走；外观、尺寸算出来的 class 直接落到 `__btn` / `__input`
- 按压：拒 `transform: scale`；`hover-start-time=0` + `__btn--pressed` opacity
- 输入框聚焦与键盘避让：
  - `autoFocus`：挂载时自动聚焦内部输入框，默认 `false`；`disabled` 或 `disableInput` 为真时自动拦截
  - `adjustPosition`：键盘弹起时是否自动上推页面，默认 `true`（Web 端无效）
  - `cursorSpacing`：光标与键盘间距（px，负数钳位至 `0`），默认 `0`
  - 事件：`focus(event)`、`blur(event)`（先完成非法回滚与越界钳位规整后再触发）、`keyboardheightchange(event)` 全量转发
