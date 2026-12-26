// 对标库目录从哪里来，按顺序取第一个有值的：
//   1. 命令行 --peer <目录>
//   2. 环境变量 MS_PEER_DIR
//   3. 技能目录下的 peer-dir.local（每行一个目录，# 开头是注释；本机文件，已被 .gitignore 忽略）
// 前两种写多个目录时用系统的路径分隔符隔开：macOS / Linux 是冒号，Windows 是分号。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const skillDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')

export function peerDirs(flagValue) {
	const given = (flagValue ?? process.env.MS_PEER_DIR ?? '').trim()
	let list = given.length > 0 ? given.split(path.delimiter) : []
	if (list.length === 0) {
		const local = path.join(skillDir, 'peer-dir.local')
		if (fs.existsSync(local)) {
			list = fs
				.readFileSync(local, 'utf8')
				.split('\n')
				.filter((s) => !s.trim().startsWith('#'))
		}
	}
	return list.map((s) => s.trim()).filter((s) => s.length > 0)
}
