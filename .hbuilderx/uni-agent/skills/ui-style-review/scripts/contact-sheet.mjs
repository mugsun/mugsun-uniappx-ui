// 把巡检截图缩小后拼成总览图，便于逐页过目。
// 用法：node contact-sheet.mjs <截图目录> <输出目录> [--cols 6] [--rows 2] [--scale 4]
// 只取首屏图（不含 .tall. / .diff.）；每张总览图旁边写一个同名 .txt，按从左到右、从上到下列出页面名。
import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'

const [srcDir, outDir, ...rest] = process.argv.slice(2)
if (!srcDir || !outDir) {
	console.error('usage: node contact-sheet.mjs <shotsDir> <outDir> [--cols 6] [--rows 2] [--scale 4]')
	process.exit(2)
}
const knownOpts = ['cols', 'rows', 'scale']
const unknownOpt = rest.find((a) => a.startsWith('--') && !knownOpts.includes(a.slice(2)))
if (unknownOpt != null) {
	console.error('不认识的参数：' + unknownOpt + '（可用：' + knownOpts.map((k) => '--' + k).join(' ') + '）')
	process.exit(2)
}
const opt = (k, d) => {
	const i = rest.indexOf('--' + k)
	return i >= 0 ? rest[i + 1] : d
}
const cols = parseInt(opt('cols', '6'), 10)
const rows = parseInt(opt('rows', '2'), 10)
const scale = parseInt(opt('scale', '4'), 10)
const gap = 6
fs.mkdirSync(outDir, { recursive: true })
const files = fs
	.readdirSync(srcDir)
	.filter((f) => f.endsWith('.png') && !f.includes('.tall.') && !f.includes('.diff.'))
	.sort()
if (files.length == 0) {
	console.error('没有截图：' + srcDir)
	process.exit(2)
}
const first = PNG.sync.read(fs.readFileSync(path.join(srcDir, files[0])))
const tw = Math.floor(first.width / scale)
const th = Math.floor(first.height / scale)
const per = cols * rows
let sheet = 0
for (let start = 0; start < files.length; start += per) {
	const batch = files.slice(start, start + per)
	const W = cols * tw + (cols + 1) * gap
	const H = rows * th + (rows + 1) * gap
	const out = new PNG({ width: W, height: H })
	out.data.fill(128)
	for (let i = 3; i < out.data.length; i += 4) out.data[i] = 255
	batch.forEach((f, idx) => {
		const png = PNG.sync.read(fs.readFileSync(path.join(srcDir, f)))
		const ox = gap + (idx % cols) * (tw + gap)
		const oy = gap + Math.floor(idx / cols) * (th + gap)
		for (let y = 0; y < th; y++) {
			for (let x = 0; x < tw; x++) {
				let r = 0
				let g = 0
				let b = 0
				let n = 0
				for (let dy = 0; dy < scale; dy++) {
					const sy = y * scale + dy
					if (sy >= png.height) break
					for (let dx = 0; dx < scale; dx++) {
						const sx = x * scale + dx
						if (sx >= png.width) break
						const si = (sy * png.width + sx) * 4
						r += png.data[si]
						g += png.data[si + 1]
						b += png.data[si + 2]
						n++
					}
				}
				if (n == 0) continue
				const di = ((oy + y) * W + ox + x) * 4
				out.data[di] = r / n
				out.data[di + 1] = g / n
				out.data[di + 2] = b / n
			}
		}
	})
	sheet++
	const name = 'sheet-' + String(sheet).padStart(2, '0')
	fs.writeFileSync(path.join(outDir, name + '.png'), PNG.sync.write(out))
	fs.writeFileSync(path.join(outDir, name + '.txt'), batch.map((f, i) => `${Math.floor(i / cols) + 1}-${(i % cols) + 1} ${f.replace(/\.png$/, '').replace(/__/g, '/')}`).join('\n') + '\n')
}
console.log(`截图 ${files.length} 张 → 总览图 ${sheet} 张（每张 ${cols}×${rows}，单格 ${tw}×${th}），输出在 ${outDir}`)
