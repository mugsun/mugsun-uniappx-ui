# ms-badge

角标：包裹 default 插槽，支持四象限锚点角（默认 `top-right`）展示红点 / 数字 / 文案。优先级 `label` > `dot` > `count`；未传默认插槽时自动按独立徽标渲染，也可显式传 `standalone`。根节点横排占位、不写 `align-self`，竖排时内容靠左不拉伸，父容器居中时照常居中。禁止 color / fontSize 等样式 props。

## 定位

1. `uni.createSelectorQuery().in(proxy).boundingClientRect()` 实测徽标宽高  
2. 外层按轴对称 `padding`（纵向 `ceil(h/2)`、横向 `ceil(w/2)`）防裁切且同行锚点基准齐平  
3. `position:absolute` + 四象限两轴定位（`top`/`bottom` 配 `left`/`right`，严禁同轴双键）；蒸汽禁 `transform`，用 `offset - 半宽/半高` 等效角心对齐  
4. 演示锚点用定宽块/图标，勿把角心挂在裸汉字上  

cite：官方 `create-selector-query.md`

可用 `offset: [x, y]` 微调：四象限均生效，按所附着角的两条边计算内缩量（`x > 0` 向锚点水平内收、`y > 0` 向锚点垂直内收，负值向外推；与圆形头像四个角对称契合，且与既有 `top-right` 口径 100% 兼容）。

## props

| 名 | 说明 |
| --- | --- |
| count / max / showZero | 数字与封顶；零值可选显 |
| label | 文案徽标（优先） |
| dot | 红点（优先于 count） |
| theme | danger \| primary \| success \| warning |
| shape | circle \| square |
| size | sm \| md |
| placement | 四象限角点：`top-right`（默认）\| `top-left` \| `bottom-right` \| `bottom-left`；独立模式下忽略 |
| offset | `[x, y]` px，四象限均生效（正值沿附着边向内收） |
| standalone | 不包裹锚点 |
| bordered | 是否绘制外圈表面色隔离描边环（叠加头像/色块时防粘连，默认 false） |

## 规格
