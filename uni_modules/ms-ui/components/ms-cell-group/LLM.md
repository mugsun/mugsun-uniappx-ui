# ms-cell-group

把几行 `ms-cell` 收成一组。用 `theme`（default|card）、`title`、`footer`；default 插槽放 `ms-cell`。

- `theme="default"`：通栏，行铺满整行宽度；`theme="card"`：圆角卡片，左右各留 16
- `title`：组头，写在这组行的上方；`footer`：组尾说明，写在下方，可以折行。都是 13 号的次要文字色，不传就不占地方
- 最后一行的分隔线由分组去掉，行增删以后也一样：组里的 `ms-cell` 不用写 `:bordered="false"`，`v-for` 里也不用按下标判断
- 组和组上下排在一起时，中间的间距由使用方留
- 组里也能放 `ms-form-item`（外面套 `ms-form`）：表单项自动留左右 16 的边距、里面的输入框去掉外框，最后一项的底线一样由分组去掉；`ms-cell` 和 `ms-form-item` 可以混着放

```html
<ms-cell-group theme="card" title="已配对的设备" footer="设备在附近并打开蓝牙时会自动连接。">
	<ms-cell v-for="device in devices" :key="device.id" :title="device.name" :note="device.state" arrow />
</ms-cell-group>
```

## 实现要点

- 去掉最后一条线的做法：里层把整列往下多排一条线的高度（底部外边距取负值），外层 `overflow: hidden` 裁掉。不靠选择器找「最后一个」，所以四端一致，行增删时也不用重算
- 代价：插槽里最后一个节点最底下的 1px 总会被裁掉。它是带分隔线的 `ms-cell` 时裁掉的正好是那条线；是关了 `bordered` 的行或别的内容时，少的是它自己的 1px
- 卡片的圆角也靠这一层裁切，按下最后一行时底色铺到卡片底边，圆角处不露白

## 规格
