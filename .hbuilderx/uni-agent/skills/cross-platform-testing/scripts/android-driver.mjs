// Android 设备（蒸汽模式）的真实操作：
//   - 打开页面、读节点树、读节点位置和计算样式：和 iOS 一样走 uniappx-vapor-devtools（见 ios-driver.mjs）；
//   - 点按、拖动、截屏：adb。触摸用 monkey 的脚本模式逐个注入「按下 / 移动 / 抬起 / 打断」，
//     能走折线、能在中途停住、能发「触摸被系统打断」。`adb shell input swipe` 只会匀速走一条直线，松手时带惯性，
//     量「页面滚了多少」会偏大；`input tap` 按下和抬起之间没有间隔，和手指点一下不一样。
// 节点位置的单位是 CSS 像素，注入触摸用设备像素，两者差一个倍数（屏幕密度 / 160），这里统一按 CSS 像素收参数。
// 只在一台 Android 10 真机上验证过。
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createDriver } from './ios-driver.mjs'

export * from './ios-driver.mjs'

/** HBuilderX 自带 adb，不要求另装 Android SDK；想用别的 adb 就设环境变量 ADB */
const bundledAdb = '/Applications/HBuilderX.app/Contents/HBuilderX/plugins/launcher-tools/tools/adbs/adb'
export const ADB = process.env.ADB ?? (fs.existsSync(bundledAdb) ? bundledAdb : 'adb')
const CLI = process.env.HX_CLI ?? '/Applications/HBuilderX.app/Contents/MacOS/cli'

const DOWN = 0
const UP = 1
const MOVE = 2
const CANCEL = 3
const REMOTE_SCRIPT = '/data/local/tmp/ms-touch-script.txt'
/**
 * 触摸注入完再等这么久才返回：页面脚本在另一个线程里处理触摸，adb 返回时它不一定处理完。
 * 不等就读页面，16 次点按里有 1 次读到的还是点之前的内容；等 400 毫秒，24 次都读到点之后的
 */
const SETTLE_MS = 400

/** 已连接并授权的设备序列号；一台都没有返回空数组 */
export function androidDevices() {
	const out = execFileSync(ADB, ['devices'], { encoding: 'utf8', timeout: 15000 })
	return out
		.split('\n')
		.map((l) => l.trim().split(/\s+/))
		.filter((p) => p.length == 2 && p[1] === 'device')
		.map((p) => p[0])
}

/** 这个工程在 Android 上已经连通的调试会话端口；没有返回 0 */
export function androidSessionPort(project, serial = '') {
	let out = ''
	try {
		out = execFileSync(CLI, ['uniappx-vapor-devtools', '--command', 'list'], { encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'pipe', 'pipe'] })
	} catch {
		return 0
	}
	const line = out.split('\n').map((l) => l.trim()).filter((l) => l.startsWith('{')).pop()
	if (!line) return 0
	const sessions = JSON.parse(line).data?.sessions ?? []
	const want = path.resolve(project)
	const hit = sessions.find((s) => s.platform === 'app-android' && s.runtimeState === 'connected' && path.resolve(s.projectPath) === want && (!serial || s.deviceId === serial))
	return hit?.port ?? 0
}

/**
 * adb 触摸后端，交给 createDriver 的 touch 参数用。
 * @param serial 设备序列号；只连了一台设备时可以不传
 */
export function adbTouch({ serial = '' } = {}) {
	const base = serial ? ['-s', serial] : []

	function adb(args, opts = {}) {
		return execFileSync(ADB, [...base, ...args], { encoding: 'utf8', timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024, ...opts })
	}

	let info = null
	/**
	 * 屏幕信息，换算成 CSS 像素。高度取「应用能用到的区域的下边缘」：底部有系统导航栏时它不算在内，
	 * 这样 createDriver 里「页面贴着底边」的推算在 Android 上同样成立。
	 * 读不到这条下边缘的系统版本按整屏高度算，stableKnown 为假：点不准时给 createAndroidDriver 传 offsetY
	 */
	async function screen() {
		if (info != null) return info
		const size = adb(['shell', 'wm', 'size'])
		const density = adb(['shell', 'wm', 'density'])
		// 改过分辨率或密度的设备会多一行 Override，系统实际按它排版和收触摸
		const sm = /Override size:\s*(\d+)x(\d+)/.exec(size) ?? /Physical size:\s*(\d+)x(\d+)/.exec(size)
		const dm = /Override density:\s*(\d+)/.exec(density) ?? /Physical density:\s*(\d+)/.exec(density)
		if (sm == null || dm == null) throw new Error('读不到屏幕尺寸或密度')
		const scale = Number(dm[1]) / 160
		const stable = /mStable=\[\d+,\d+\]\[\d+,(\d+)\]/.exec(adb(['shell', 'dumpsys', 'window', 'displays']))
		const bottom = stable != null ? Number(stable[1]) : Number(sm[2])
		info = { screenSize: { width: Number(sm[1]) / scale, height: bottom / scale }, scale, stableKnown: stable != null }
		return info
	}

	/**
	 * 屏幕熄着或停在锁屏界面时，注入的触摸到不了应用，monkey 却照样报「全部注入」，页面也还读得到。
	 * 实测：息屏 3 秒后拖一段普通文字，页面滚了 0（屏幕亮着时滚 45），不拦的话量出来全是「没反应」。
	 * 所以每次注入前先看一眼（约 0.15 秒）。这两项状态读不出来的系统不拦
	 */
	function assertScreenReady() {
		let out = ''
		try {
			out = adb(['shell', 'dumpsys power | grep mWakefulness=; dumpsys window | grep -E "KeyguardServiceDelegate|^ *showing="'])
		} catch {
			return
		}
		const wake = /mWakefulness=(\w+)/.exec(out)?.[1]
		const locked = /KeyguardServiceDelegate[\s\S]*?^\s*showing=(\w+)/m.exec(out)?.[1]
		if (wake != null && wake !== 'Awake') throw new Error('屏幕熄着，触摸到不了应用：先跑 android-ready.sh')
		if (locked === 'true') throw new Error('手机停在锁屏界面，触摸到不了应用：先跑 android-ready.sh')
	}

	let gesture = 0
	/**
	 * 注入一串触摸事件。steps 的每一项是 { action, x, y }（屏幕坐标，CSS 像素）或 { wait: 毫秒 }。
	 * 同一次按下到抬起之间的事件要带同一个「按下时刻」，monkey 会把它换成真实时刻；这个值不能是 0，
	 * 否则系统认为手指已经按了很久。事件之间的间隔只能靠 UserWait，写在事件时刻里的间隔不生效
	 */
	async function inject(steps) {
		assertScreenReady()
		const s = (await screen()).scale
		const lines = []
		let pointers = 0
		let downTime = 0
		for (const e of steps) {
			if (e.wait != null) {
				if (e.wait >= 1) lines.push(`UserWait(${Math.round(e.wait)})`)
				continue
			}
			if (e.action === DOWN) downTime = 1000 + ++gesture
			pointers++
			lines.push(`DispatchPointer(${downTime},${downTime},${e.action},${Math.round(e.x * s)},${Math.round(e.y * s)},1,1,0,1,1,0,0)`)
		}
		const text = ['type= raw events', 'count= ' + lines.length, 'speed= 1.0', 'start data >>', ...lines].join('\n') + '\n'
		const local = path.join(os.tmpdir(), `ms-touch-${process.pid}.txt`)
		fs.writeFileSync(local, text)
		let out = ''
		try {
			adb(['push', local, REMOTE_SCRIPT])
			out = adb(['shell', 'monkey', '-f', REMOTE_SCRIPT, '1'], { timeout: 120000 })
		} finally {
			fs.rmSync(local, { force: true })
		}
		const done = /Events injected:\s*(\d+)/.exec(out)
		if (done == null || Number(done[1]) < pointers || /Injection Failed/i.test(out)) {
			throw new Error('触摸没有全部注入：' + out.trim().split('\n').slice(-3).join(' / ').slice(0, 200))
		}
		await new Promise((resolve) => setTimeout(resolve, SETTLE_MS))
	}

	/** 点一下：按下 60 毫秒后抬起，和手指轻点的时长接近 */
	async function tap(x, y) {
		await inject([{ action: DOWN, x, y }, { wait: 60 }, { action: UP, x, y }])
	}

	/**
	 * 沿一串点连续移动手指（一笔），stepMs 是相邻两点间的用时。
	 * cancel 为真时最后不抬起，改发「触摸被系统打断」，用来测组件会不会卡在拖动状态
	 */
	async function stroke(points, stepMs = 16, { cancel = false } = {}) {
		const steps = [{ action: DOWN, x: points[0].x, y: points[0].y }]
		for (const p of points.slice(1)) steps.push({ wait: stepMs }, { action: MOVE, x: p.x, y: p.y })
		const last = points[points.length - 1]
		steps.push({ action: cancel ? CANCEL : UP, x: last.x, y: last.y })
		await inject(steps)
	}

	/** 拖动：按下后停 hold 秒，分 10 步走到终点，停一下再抬起（不带惯性） */
	async function drag(x1, y1, x2, y2, hold = 0.05) {
		const points = [{ x: x1, y: y1 }]
		for (let k = 1; k <= 10; k++) points.push({ x: x1 + ((x2 - x1) * k) / 10, y: y1 + ((y2 - y1) * k) / 10 })
		const steps = [{ action: DOWN, x: x1, y: y1 }, { wait: Math.max(30, hold * 1000) }]
		for (const p of points.slice(1)) steps.push({ wait: 20 }, { action: MOVE, x: p.x, y: p.y })
		steps.push({ wait: 150 }, { action: UP, x: x2, y: y2 })
		await inject(steps)
	}

	/** 只能输入英文、数字和常见符号；中文要靠输入法，adb 送不进去 */
	async function keys(text) {
		if (!/^[\x20-\x7e]*$/.test(text)) throw new Error('adb 只能输入英文、数字和常见符号')
		if (text.length == 0) return
		assertScreenReady()
		// 设备上的 shell 还会再解析一遍：整段用单引号包住，空格按 input 的约定写成 %s
		const quoted = "'" + text.replace(/'/g, "'\\''").replace(/ /g, '%s') + "'"
		adb(['shell', 'input', 'text', quoted])
	}

	async function shot() {
		return execFileSync(ADB, [...base, 'exec-out', 'screencap', '-p'], { timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 })
	}

	return { adb, screen, inject, tap, stroke, drag, keys, shot }
}

/**
 * @param port     Android 的 devtools 会话端口（androidSessionPort 可查）
 * @param serial   设备序列号；只连了一台设备时可以不传
 * @param offsetY  页面坐标到屏幕坐标的纵向偏移；不传时按「页面贴着系统导航栏上沿」推算
 * @param home     要重开当前页面时，先绕过去的另一个页面（路由），默认是首页
 * 返回值和 createDriver 一样；只有 WebDriverAgent 才有的几项（系统弹窗、切应用）在 Android 上不能用
 */
export function createAndroidDriver({ port, serial = '', offsetY = null, scrollX = 6, home = 'pages/index/index' }) {
	const d = createDriver({ port, offsetY, scrollX, touch: adbTouch({ serial }) })
	const reopen = d.open
	// Android 上同一个页面同时有两个实例时，新实例里的画布不显示；reLaunch 到当前页也算，新旧实例会短暂并存。
	// 这是运行时的现象，和被测组件无关：要重开当前页面就先绕到另一个页面，免得把空白算到组件头上
	d.open = async (page, settle) => {
		if (page !== home && d.route() === page) await reopen(home, 300)
		return reopen(page, settle)
	}
	return d
}
