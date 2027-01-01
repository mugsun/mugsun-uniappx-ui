# ms-sign-board

手写签名板：官方 Canvas 2D + 触摸（Web 另补鼠标），支持确定性多笔型重绘、撤销与重做，零第三方原生插件。

## props

| 名 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| penType | `'default' \| 'pen' \| 'pencil'` | `'default'` | 笔型：`default` 变速圆润 / `pen` 刀峰 / `pencil` 均匀颗粒；落笔时定下，一笔之内不变；运行时未知值回退 `'default'` |
| strokeWidth | `number` | `8` | 基准笔宽 px |
| strokeColor | `string` | `''` | 留空按纸色选墨。指定颜色会随笔画保存，支持混色撤销重做 |
| backgroundColor | `string` | `''` | 留空跟随主题，`transparent` 为真时忽略 |
| disabled | `boolean` | `false` | 禁用：不接受落笔，整体半透明；写到一半被禁用时就地收笔 |
| placeholder | `string` | `''` | 还没落笔时画布中间的提示文字；第一笔落下就收起，`clear()` 或撤销至空后再出来；空串不显示 |
| haptic | `boolean` | `true` | 撤销、重做、清空与存相册触发语义轻触觉 |

## emits

| 名 | 载荷 | 时机 |
| --- | --- | --- |
| start | 无 | 落笔 |
| end | 无 | 抬笔，这一笔已计入笔画数 |
| clear | 无 | `clear()` 清空之后 |
| history-change | `{ canUndo: boolean, canRedo: boolean, lineCount: number }` | 落笔完成、`undo`、`redo`、`clear` 任意导致历史栈变化时触发 |

## expose

- `clear()` — 清空画板与重做栈，抛 `clear` 与 `history-change`
- `undo(steps?: number): boolean` — 撤销最近 `steps` 笔（默认 `1`），越界或书写中返回 `false` 无副作用；弹出笔迹压入重做栈，铺白底并确定性重绘剩余笔迹
- `redo(steps?: number): boolean` — 重做最近撤销的 `steps` 笔（默认 `1`），重做栈空或书写中返回 `false`；恢复笔迹并确定性重绘
- `canUndo(): boolean` — 当前是否可撤销（非空且未在落笔书写中）
- `canRedo(): boolean` — 当前是否可重做（重做栈非空且未在落笔书写中）
- `getLineCount(): number` — 当前可见有效笔画数
- `isEmpty(): boolean` — 当前可见笔画是否为空
- `getImage()` — 返回 `{ src, width, height }`：`src` 是 png dataURL（画布还没就绪时为空串），宽高是画板的 CSS 像素
- `exportFile(): Promise<string>` — 跨端原生导出 PNG：App 端调用画布节点 `takeSnapshot` 产出纯净临时文件路径，微信小程序走 Canvas 2D `uni.canvasToTempFilePath`，Web 端返回 PNG dataURL
- `saveToAlbum(filename?: string): Promise<boolean>` — 导出并保存至系统相册（非 Web 走 `uni.saveImageToPhotosAlbum`，Web 触发浏览器下载 PNG）
- `preview(): Promise<boolean>` — 导出后调用 `uni.previewImage` 全屏预览签名

## 用法

```vue
<ms-sign-board
	ref="boardRef"
	pen-type="pen"
	:stroke-width="10"
	@end="onStrokeEnd"
	@history-change="onHistoryChange"
/>
```

```ts
const boardRef = ref<MsSignBoardComponentPublicInstance | null>(null)
const canUndo = ref(false)
const canRedo = ref(false)

function onHistoryChange(e: Record<string, any>): void {
	canUndo.value = e['canUndo'] == true
	canRedo.value = e['canRedo'] == true
}

function onUndo(): void {
	boardRef.value?.undo()
}

function onRedo(): void {
	boardRef.value?.redo()
}
```

## 实现要点

- 笔迹几何在 `ink-path.ts` 纯数值计算；组件内每笔记录固化 `penType`、`strokeWidth`、`seed` 与完整采样点。
- `undo` / `redo` 整板铺白底并逐笔调用同一渲染链路确定性重绘，切换笔型混画再撤回重做时每笔原笔型、原粗细、原铅笔颗粒 100% 复现。
- 新落笔自动清空重做栈；书写过程中调用 `undo`/`redo` 安全返回 `false`，不破坏画布上下文。
- 越界撤销/重做不弹系统 toast，由 `boolean` 返回值与 `history-change` 让宿主按钮自然置灰。
- `backgroundColor` 和 `strokeColor` 的对比度计算支持不透明 CSS 命名色（如 `navy`、`ivory`）、`#RGB`、`#RRGGBB`（可附全不透明的 `F` 或 `FF`）和整数通道的 `rgb(0, 0, 128)`、`rgba(0, 0, 128, 1)`、`rgb(0 0 128)`、`rgb(0 0 128 / 1)`。透明画布保留显式墨色。
