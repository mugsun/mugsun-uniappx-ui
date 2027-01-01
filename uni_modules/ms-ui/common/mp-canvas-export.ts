/**
 * 微信小程序 Canvas 2D 导出统一适配：
 * 优先走 uni.canvasToTempFilePath({ canvas })；若基础库因 2D 节点封装返回 fail（如 canvasNumber 缺失），
 * 自动回退至 canvas.toDataURL('image/png') 并经 FileSystemManager 写入本地临时 PNG 文件，
 * 保证预览 <image> 与 uni.saveImageToPhotosAlbum 均直接拿到可用文件路径。
 */

let mpCanvasSeq = 0

// #ifdef MP-WEIXIN
declare const wx: Record<string, any> | undefined
// #endif

export function exportMpCanvasPng(
	canvasEl: any,
	proxy: any,
	prefix: string,
): Promise<string> {
	return new Promise<string>((resolve) => {
		if (canvasEl == null) {
			resolve('')
			return
		}
		// #ifdef MP-WEIXIN
		let settled = false
		let guardTimer: number = -1
		const finish = (val: string): void => {
			if (settled) {
				return
			}
			settled = true
			if (guardTimer != -1) {
				clearTimeout(guardTimer)
				guardTimer = -1
			}
			resolve(val)
		}

		const fallbackToDataUrl = (): void => {
			if (settled) {
				return
			}
			try {
				const fn = canvasEl.toDataURL
				if (typeof fn != 'function') {
					finish('')
					return
				}
				const dataUrl = canvasEl.toDataURL('image/png') as string
				if (typeof dataUrl != 'string' || dataUrl.length == 0) {
					finish('')
					return
				}
				const marker = 'base64,'
				const idx = dataUrl.indexOf(marker)
				const b64 = idx >= 0 ? dataUrl.slice(idx + marker.length) : ''
				const envObj = (typeof wx != 'undefined' && wx != null ? (wx as any).env : null) ?? (uni as any).env
				const userPath = envObj != null && typeof envObj.USER_DATA_PATH == 'string' ? (envObj.USER_DATA_PATH as string) : ''
				if (b64.length > 0 && userPath.length > 0 && typeof uni.getFileSystemManager == 'function') {
					mpCanvasSeq = mpCanvasSeq + 1
					const safePrefix = prefix.length > 0 ? prefix : 'ms_canvas'
					const filePath = userPath + '/' + safePrefix + '_' + Date.now().toString() + '_' + mpCanvasSeq.toString() + '.png'
					const fsm = uni.getFileSystemManager()
					fsm.writeFile({
						filePath: filePath,
						data: b64,
						encoding: 'base64',
						success: () => {
							finish(filePath)
						},
						fail: () => {
							finish(dataUrl)
						},
					} as any)
					return
				}
				finish(dataUrl)
			} catch (_err) {
				finish('')
			}
		}

		guardTimer = setTimeout(() => {
			guardTimer = -1
			fallbackToDataUrl()
		}, 5000) as unknown as number

		try {
			uni.canvasToTempFilePath(
				{
					canvas: canvasEl,
					fileType: 'png',
					success: (res: any) => {
						const fp = res != null && typeof res.tempFilePath == 'string' ? (res.tempFilePath as string) : ''
						if (fp.length > 0) {
							finish(fp)
						} else {
							fallbackToDataUrl()
						}
					},
					fail: () => {
						fallbackToDataUrl()
					},
				} as any,
				proxy,
			)
		} catch (_err) {
			fallbackToDataUrl()
		}
		// #endif
		// #ifndef MP-WEIXIN
		resolve('')
		// #endif
	})
}
