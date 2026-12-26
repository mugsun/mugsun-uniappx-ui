# ms-icon

字体图标。内置 [Remix Icon](https://remixicon.com/) 4.6.0（Apache-2.0）精简子集，支持自定义图标字体（如阿里 iconfont）与图片地址。

## 命名与风格规范

- **无后缀默认线性**：`home`、`search`、`add-circle`、`settings`、`heart`、`star` 等默认均为统一粗细的线性图标，避免混用导致的风格割裂。
- **实心款加 `-fill`**：选中态 Tabbar、评分星标、实底色块需要实心时显式写 `-fill`（如 `home-fill`、`heart-fill`、`star-fill`、`person-fill`）。
- **兼容旧别名**：原有 `-outline` 与 RemixIcon `-line` 名称均自动兼容映射，不破坏既有页面；新代码统一用简洁线性名（如 `search`、`settings`）。
- 方向箭头：`chevron-back` / `chevron-forward` / `chevron-up` / `chevron-down`；品牌图标：`logo-wechat`、`logo-alipay`、`logo-apple`、`logo-android`、`logo-github`、`logo-google`、`logo-tiktok`、`logo-markdown`。

## 自定义图标字体（阿里 iconfont 等）

1. 在 `App.uvue` 用 `uni.loadFontFace` 加载自定义字体（微信小程序内嵌 base64 `@font-face`）。
2. 方式一（直接传码点）：`<ms-icon font-family="iconfont" code="e601" size="24" />`
3. 方式二（注册映射表，全组件通用）：

```ts
import { registerIconFont } from '@/uni_modules/ms-ui/components/ms-icon/icons'
registerIconFont('iconfont', { vip: 'e601', coupon: 'e602' })
```

注册后可在任意支持 `icon` 属性的组件中直接用 `字体名:图标名`：
- `<ms-icon font-family="iconfont" name="vip" />`
- `<ms-icon name="iconfont:vip" />`
- `<ms-button icon="iconfont:vip">开通会员</ms-button>`
- `<ms-cell icon="iconfont:coupon" title="优惠券" arrow />`

## 颜色与尺寸

- `tone`：`inherit` / `primary` / `secondary` / `tertiary` / `danger` / `success` / `warning` / `inverse` / `on-primary` / `on-danger` / `on-success` / `on-warning` / `on-surface`
- `size`：`xs`（12）/ `sm`（14）、`md`（16）、`lg`（18）、`xl`（48），数字档 `20` / `24` / `32`（px）
- `spin` / `spinDuration` / `rotate` / `pressable`
