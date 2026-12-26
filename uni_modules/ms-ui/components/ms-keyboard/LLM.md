# ms-keyboard

自定义键盘：`type` 为 `number` / `password` / `idcard` / `car`，底部 `ms-popup` 弹出。

- `v-model` 绑定输入串，`v-model:visible` 控开合，`zIndex`（默认 `960`）、`haptic`（默认 `true`，超限中触觉）；App/小程序打开时自动 `uni.hideKeyboard()` 防系统键盘重叠；提供 `#top` 插槽可在标题栏与键区之间直接嵌入 `ms-code-input` 等定制输入视图；确认抛 `confirm`（身份证带校验布尔），超限抛 `exceed`（`'length'` / `'max'`）
- 长按「删除」支持连续退格（380ms 启动、85ms 步进，抬手防多删，关窗/卸载自动清定时器）
- 数字：`digit=true` 控小数/`00` 并自动规整前导零（`digit=false` 完整保留 `0` 开头验证码/支付密码），右侧删+确认底缘严密齐平；`max`/`maxLen` 截断；`randomOrder` 支持每次弹出（含初始即展开）随机打乱 0–9；`showPreview=false` 可隐藏自带预览栏以配合 `ms-code-input`
- 密码：QWERTY + 123 符号层（含 `@` 等常用符）+ shift；预览打点掩码；高密行「删除」加宽防折行
- 车牌：省份 → 字母数字自动切换；身份证确认跑省码/生日/校验位
- 样式 props / 系统键盘劫持不在本组件范围
