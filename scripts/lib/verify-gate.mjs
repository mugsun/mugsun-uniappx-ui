import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'

export function resolveTsc(root, override = process.env.MS_TSC_BIN) {
	const args = ['--noEmit', '-p', 'tsconfig.contracts.json']
	let cmd = override?.trim()
	if (!cmd) {
		const script = path.join(root, 'node_modules/typescript/bin/tsc')
		if (existsSync(script)) return { cmd: process.execPath, args: [script, ...args] }
		const shim = process.platform === 'win32' ? 'tsc.cmd' : 'tsc'
		const local = path.join(root, 'node_modules/.bin', shim)
		cmd = existsSync(local) ? local : 'tsc'
	}
	// Windows 的 .cmd 垫片必须通过命令解释器运行。固定参数，不拼接用户输入。
	if (process.platform === 'win32' && (cmd === 'tsc' || /\.(cmd|bat)$/i.test(cmd))) {
		return {
			cmd: process.env.ComSpec || 'cmd.exe',
			args: ['/d', '/s', '/c', '""%MS_TSC_COMMAND%" ' + args.join(' ') + '"'],
			options: { windowsVerbatimArguments: true, env: { ...process.env, MS_TSC_COMMAND: cmd } },
		}
	}
	return { cmd, args }
}

export function runGate(gate, cwd, isCi) {
	const result = spawnSync(gate.cmd, gate.args, { cwd, encoding: 'utf8', ...gate.options })
	const { error, signal, status } = result
	let failure = ''
	let skipped = false
	if (error) {
		failure = `${gate.name} (${gate.cmd}: ${error.code || 'launch error'} — ${error.message})`
	} else if (signal) {
		failure = `${gate.name} (${gate.cmd}: signal ${signal})`
	} else if (isCi && gate.allowSkipInCiOnCode2 && status === 2) {
		skipped = true
	} else if (status !== 0) {
		failure = `${gate.name} (${gate.cmd}: exit ${status})`
	}
	return { ...result, failure, skipped }
}
