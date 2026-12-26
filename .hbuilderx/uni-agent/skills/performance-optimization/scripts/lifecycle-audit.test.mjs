#!/usr/bin/env node
// lifecycle-audit.mjs 的自检：在系统临时目录里摆几份该报和不该报的源码，跑一遍脚本，核对每一份报得对不对。
// 用法：node lifecycle-audit.test.mjs
// 不读也不写仓库里的组件；临时目录用完就删。有一项没通过退出码为 1。
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const script = join(dirname(fileURLToPath(import.meta.url)), 'lifecycle-audit.mjs')

// 共用定时器：句柄挂在传进来的对象上，一个导出函数起（开头先清一次），另一个导出函数停。
const HELPER = `export type Job = { timer: number }

export function fadeJob(): Job {
	return { timer: -1 } as Job
}

export function fadeStop(job: Job): void {
	if (job.timer != -1) {
		clearTimeout(job.timer)
		job.timer = -1
	}
}

export function fadeStart(job: Job, el: UniElement, ms: number): void {
	fadeStop(job)
	function next(): void {
		job.timer = -1
		el.style.setProperty('opacity', '1')
	}
	job.timer = setTimeout(next, ms)
}
`

const IMPORT = `import { fadeJob, fadeStart, fadeStop } from '../shared/fade'`

function component(body) {
	return `<script setup lang="ts">\n${body}\n</script>\n\n<template>\n\t<view />\n</template>\n`
}

// 每份样例：路径（相对 uni_modules/ms-x/components）、内容、是不是「该报」的。
const SAMPLES = [
	{ path: 'shared/fade.ts', bad: false, text: HELPER },
	{
		path: 'ok/ok.uvue',
		bad: false,
		text: component(`${IMPORT}
const jobA = fadeJob()
function stopAll(): void {
	fadeStop(jobA)
}
function show(el: UniElement): void {
	fadeStart(jobA, el, 200)
}
onBeforeUnmount(() => {
	stopAll()
})`),
	},
	{
		path: 'nostop/nostop.uvue',
		bad: true,
		text: component(`${IMPORT}
const jobA = fadeJob()
const shown = ref(false)
function show(el: UniElement): void {
	fadeStart(jobA, el, 200)
}
onBeforeUnmount(() => {
	shown.value = false
})`),
	},
	{
		path: 'otherjob/otherjob.uvue',
		bad: true,
		text: component(`${IMPORT}
const jobA = fadeJob()
const jobB = fadeJob()
function show(a: UniElement, b: UniElement): void {
	fadeStart(jobA, a, 200)
	fadeStart(jobB, b, 200)
}
onBeforeUnmount(() => {
	fadeStop(jobA)
})`),
	},
	{
		path: 'nohook/nohook.uvue',
		bad: true,
		text: component(`${IMPORT}
const jobA = fadeJob()
function show(el: UniElement): void {
	fadeStart(jobA, el, 200)
}
function hide(): void {
	fadeStop(jobA)
}`),
	},
	{
		path: 'field/field.uvue',
		bad: false,
		text: component(`const state = { timer: -1 }
function later(): void {
	state.timer = setTimeout(() => {
		state.timer = -1
	}, 100)
}
onBeforeUnmount(() => {
	clearTimeout(state.timer)
})`),
	},
	{
		path: 'fieldbad/fieldbad.uvue',
		bad: true,
		text: component(`const state = { timer: -1 }
const other = { timer: -1 }
function later(): void {
	state.timer = setTimeout(() => {
		state.timer = -1
	}, 100)
}
onBeforeUnmount(() => {
	clearTimeout(other.timer)
})`),
	},
	{
		path: 'plain/plain.uvue',
		bad: false,
		text: component(`let t = -1
const r = ref(-1)
function later(): void {
	t = setTimeout(() => {
		t = -1
	}, 100)
	r.value = setTimeout(() => {
		r.value = -1
	}, 100)
}
function clearAll(): void {
	clearTimeout(t)
	clearTimeout(r.value)
}
onBeforeUnmount(() => {
	clearAll()
})`),
	},
	{
		// 自己定义了一个同名函数、没有导入共用的那个：不算调用共用定时器
		path: 'samename/samename.uvue',
		bad: false,
		text: component(`function fadeStart(job: number, n: number): number {
	return job + n
}
const total = fadeStart(1, 2)`),
	},
]

function run(samples) {
	const root = mkdtempSync(join(tmpdir(), 'lifecycle-audit-'))
	try {
		for (const s of samples) {
			const file = join(root, 'uni_modules', 'ms-x', 'components', s.path)
			mkdirSync(dirname(file), { recursive: true })
			writeFileSync(file, s.text)
		}
		const jsonFile = join(root, 'out.json')
		const done = spawnSync(process.execPath, [script, root, '--json', jsonFile, '--strict'], { encoding: 'utf8' })
		const byPath = new Map()
		for (const r of JSON.parse(readFileSync(jsonFile, 'utf8'))) byPath.set(r.file.split('\\').join('/').replace('uni_modules/ms-x/components/', ''), r)
		return { code: done.status, lines: done.stdout.trim().split('\n'), byPath }
	} finally {
		rmSync(root, { recursive: true, force: true })
	}
}

let checks = 0
let failed = 0
function same(what, actual, expected) {
	checks++
	const a = JSON.stringify(actual)
	const e = JSON.stringify(expected)
	if (a === e) {
		console.log(`通过    ${what}`)
		return
	}
	failed++
	console.log(`没通过  ${what}\n        期望 ${e}\n        实际 ${a}`)
}
const calls = (r) => (r?.sharedCalls ?? []).map((c) => `${c.starter}(${c.key}) ${c.stoppedOnUnmount ? '停得到' : '停不到'}`)
const handles = (r) => (r?.handles ?? []).map((h) => `${h.name} ${!h.cleared ? '没清' : h.shared != null ? '交给调用方' : h.clearedOnUnmount ? '卸载时清' : '卸载时走不到'}`)

// 一、该报的和不该报的摆在一起
const red = run(SAMPLES)
same('有问题的样例在场时 --strict 退出码为 1', red.code, 1)
same(
	'第一行的合计',
	red.lines[0],
	'有定时器的文件 4 个；存了句柄的 5 个：卸载时会清 3，卸载时走不到 0，全文件没清 1，交给调用方清 1；没存句柄的 0 处，其中回调会碰元素、发事件或调接口的 0 处',
)
same('共用定时器的合计', red.lines[1], '共用定时器 1 个（交给调用方清）：调用的地方 5 处，卸载时停不到的 3 处')
same('共用文件：句柄按整条路径认，记成交给调用方', handles(red.byPath.get('shared/fade.ts')), ['job.timer 交给调用方'])
same(
	'共用文件：起的函数开头先清一次，不算停；句柄在第 1 个参数上',
	red.byPath.get('shared/fade.ts')?.handles[0]?.shared,
	{ starters: [{ name: 'fadeStart', arg: 0 }], stoppers: [{ name: 'fadeStop', arg: 0 }] },
)
same('卸载钩子经过本文件函数走到停：正常', calls(red.byPath.get('ok/ok.uvue')), ['fadeStart(jobA) 停得到'])
same('有卸载钩子但没调停：报', calls(red.byPath.get('nostop/nostop.uvue')), ['fadeStart(jobA) 停不到'])
same('起了两个、只停了一个：报没停的那个', calls(red.byPath.get('otherjob/otherjob.uvue')), ['fadeStart(jobA) 停得到', 'fadeStart(jobB) 停不到'])
same('停写在别的函数里、文件没有卸载钩子：报', calls(red.byPath.get('nohook/nohook.uvue')), ['fadeStart(jobA) 停不到'])
same('句柄存在字段里、按同一条路径清：正常', handles(red.byPath.get('field/field.uvue')), ['state.timer 卸载时清'])
same('句柄存在字段里、清的是另一个对象的字段：报没清', handles(red.byPath.get('fieldbad/fieldbad.uvue')), ['state.timer 没清'])
same('变量和 ref 存的句柄照旧认得', handles(red.byPath.get('plain/plain.uvue')), ['t 卸载时清', 'r 卸载时清'])
same('自己定义的同名函数不算调用共用定时器', red.byPath.has('samename/samename.uvue'), false)

// 二、只留不该报的
const green = run(SAMPLES.filter((s) => !s.bad))
same('只有正常样例时 --strict 退出码为 0', green.code, 0)
same('只有正常样例时共用定时器的合计', green.lines[1], '共用定时器 1 个（交给调用方清）：调用的地方 1 处，卸载时停不到的 0 处')
same('只有正常样例时不列任何文件', green.lines.length, 2)

console.log(`${checks} 项检查，没通过 ${failed} 项`)
process.exit(failed > 0 ? 1 : 0)
