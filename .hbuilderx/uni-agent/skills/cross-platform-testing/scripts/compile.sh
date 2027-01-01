#!/bin/bash
# 用 HBuilderX CLI 逐个平台做「仅编译」验证，日志落盘并归纳成一行结论。
# 用法：compile.sh <项目绝对路径> <输出目录> <平台...>
#   平台：web | mp-weixin | app-ios | app-android | app-harmony
# 环境变量：HX_CLI  HBuilderX 命令行路径，默认 /Applications/HBuilderX.app/Contents/MacOS/cli
#           COMPILE_WEB_FORCE=1  这个项目的 Web 预览在跑时也照样编译 web（预览会被顶掉，见下面的说明）
# 前提：项目已在 HBuilderX 里导入（cli project list 能看到；没有就 cli project open --path <目录>）。
# 退出码：0 全部成功；1 编译器或日志校验失败；3 无失败但有平台跳过；2 参数不对。
set -u
if [ $# -lt 3 ]; then
	echo "usage: compile.sh <project> <outDir> <platform...>" >&2
	exit 2
fi
P="$1"
OUT="$2"
shift 2
CLI="${HX_CLI:-/Applications/HBuilderX.app/Contents/MacOS/cli}"
HERE="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$OUT"

# 这个项目的 Web 预览是不是在跑。预览是 HBuilderX 起的 node 进程（uni.js -p h5），项目目录在它的环境变量 UNI_INPUT_DIR 里。
web_preview_running() {
	local pid envs
	for pid in $(pgrep -f 'vite-plugin-uni/bin/uni.js -p h5' 2>/dev/null); do
		envs="$(ps eww -o command= -p "$pid" 2>/dev/null) "
		case "$envs" in *"UNI_INPUT_DIR=$1 "*) return 0 ;; esac
	done
	return 1
}
PROJ="$(cd "$P" 2>/dev/null && pwd)"
SKIPPED=0
FAILED=0

for PLAT in "$@"; do
	# Web 预览在跑时不做「仅编译」。HBuilderX 5.34 实测：预览会被顶掉（原来的端口没人监听了），
	# 仅编译的进程自己还一直不退出。预览每次保存都会重新编译，结果直接看它的日志。
	if [ "$PLAT" = "web" ] && [ "${COMPILE_WEB_FORCE:-0}" != "1" ] && web_preview_running "$PROJ"; then
		echo "== web 跳过，没有编译 | 这个项目的 Web 预览正在运行，仅编译会把它顶掉、自己还卡住不退出。编译结果看预览的日志；要单独编译先停掉预览"
		SKIPPED=1
		continue
	fi
	LOG="$OUT/compile-$PLAT.log"
	EXTRA=""
	[ "$PLAT" = "app-ios" ] && EXTRA="--iosTarget simulator"
	START=$(date +%s)
	"$CLI" launch "$PLAT" --project "$P" --compile true --continue-on-error true $EXTRA > "$LOG" 2>&1
	RC=$?
	END=$(date +%s)
	COMPILE_SECONDS=$((END - START)) bash "$HERE/compile-summary.sh" "$LOG" "$PLAT" "$RC"
	SUMMARY_RC=$?
	if [ "$RC" -ne 0 ] || [ "$SUMMARY_RC" -ne 0 ]; then
		FAILED=1
	fi
done
[ "$FAILED" = "1" ] && exit 1
[ "$SKIPPED" = "1" ] && exit 3
exit 0
