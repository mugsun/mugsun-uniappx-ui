#!/bin/bash
# Android 设备：代码同步之后确认「可以测了」。
# 用法：android-ready.sh <仓库根>
# 做四件事，哪一件不过都退出 1，全过退出 0：
#   1. 屏幕。熄着就点亮；停在不带密码的锁屏界面就划开；带密码的不碰，请人在手机上解锁。
#      实测：屏幕熄着停在锁屏界面时，会话状态照样读得到 connected，但读页面要等约 10 秒然后报
#      CONNECTION_CHANGED，打开页面报 DEVTOOLS_NOT_READY，读过之后连接断开又重连（24 秒里见到一次）。
#      只看会话状态会把这种情况当成「可以测了」。
#   2. 对一下本机编译产物和设备上的文件。设备上缺文件时，进到用了它的页面应用直接退出（failed to open bundle file）。
#      实测：连着保存两个文件会触发两次挨得很近的差量同步，后一次没报成功，设备上 730 个文件少了 31 个。
#      缺文件时停掉 launch 重新跑一次（重新跑会全量同步）。
#   3. 调试会话没有就建一个；没连上就先看设备到电脑的端口转发还在不在，丢了就补上，再按官方流程让应用带着连接信息重启。
#      实测：手机和电脑的连接重连过一次之后，会话端口的那条转发没了，应用重启也连不回来：
#      去掉这条转发再重启应用，18 秒里会话一直是 disconnected；补上再重启，这个脚本 6 秒跑完、状态 connected。
#      转发是建会话时 HBuilderX 建的，设备上和电脑上是同一个端口号；这里只把丢了的那一条补回去，连接信息不动。
#   4. 实际读一次页面，连着两次（隔 1 秒）都读得到才算数，最多等 30 秒左右。
#      实测：屏幕亮着时让应用重启，约 3 秒后读得到，之后 20 秒一直读得到。
# 只在一台 Android 10 真机上验证过。脚本不改手机的任何设置（息屏时间、「充电时保持唤醒」都不动）。
# 补的端口转发不是手机设置：和 HBuilderX 建的那条一样，只在这次连接期间有效。
# 输出里不带会话地址和设备序列号。
set -u
if [ $# -lt 1 ]; then
	echo "usage: android-ready.sh <repo>"
	exit 2
fi
REPO="$1"
ADB="${ADB:-/Applications/HBuilderX.app/Contents/HBuilderX/plugins/launcher-tools/tools/adbs/adb}"
CLI="${HX_CLI:-/Applications/HBuilderX.app/Contents/MacOS/cli}"
SK=/Applications/HBuilderX.app/Contents/HBuilderX/plugins/hbuilderx-ai-chat/uni-agent/skills/uniappx-vapor-devtools
# HBuilderX 标准基座的包名；用自定义基座时设环境变量 ANDROID_PKG
PKG="${ANDROID_PKG:-io.dcloud.uniappx}"

SERIAL=$("$ADB" devices | awk '$2=="device"{print $1; exit}')
if [ -z "$SERIAL" ]; then
	echo "没有已连接并授权的 Android 设备"
	exit 1
fi

# Awake / Asleep / Dozing / Dreaming；读不出来输出空
wakefulness() {
	"$ADB" -s "$SERIAL" shell dumpsys power 2>/dev/null | tr -d '\r' | sed -n 's/.*mWakefulness=\([A-Za-z]*\).*/\1/p' | head -1
}
# 输出「<锁屏界面在不在> <带不带密码>」，各是 true / false；读不出来输出空
keyguard() {
	"$ADB" -s "$SERIAL" shell dumpsys window 2>/dev/null | tr -d '\r' | awk '
		/KeyguardServiceDelegate/ { f = 1; next }
		f && /^ *showing=/ { sub(/^ *showing=/, ""); showing = $0 }
		f && /^ *secure=/ { sub(/^ *secure=/, ""); print showing, $0; exit }'
}

WAKE=$(wakefulness)
if [ -z "$WAKE" ]; then
	echo "屏幕：亮灭状态读不出来，不处理，以最后读不读得到页面为准"
elif [ "$WAKE" != "Awake" ]; then
	"$ADB" -s "$SERIAL" shell input keyevent KEYCODE_WAKEUP > /dev/null 2>&1
	sleep 1
	if [ "$(wakefulness)" != "Awake" ]; then
		echo "屏幕：熄着，点不亮。请在手机上点亮屏幕后再跑一次"
		exit 1
	fi
	echo "屏幕：原先熄着，已点亮"
fi
case "$(keyguard)" in
	"true true")
		echo "屏幕：停在锁屏界面，带锁屏密码。请在手机上解锁后再跑一次"
		exit 1
		;;
	"true false")
		"$ADB" -s "$SERIAL" shell wm dismiss-keyguard > /dev/null 2>&1
		sleep 1.5
		if [ "$(keyguard)" != "false false" ]; then
			echo "屏幕：锁屏界面划不开。请在手机上划开后再跑一次"
			exit 1
		fi
		echo "屏幕：原先停在锁屏界面（不带密码），已划开"
		;;
	"false true" | "false false")
		;;
	*)
		echo "屏幕：锁屏状态读不出来，不处理，以最后读不读得到页面为准"
		;;
esac

LOCAL="$REPO/unpackage/dist/dev/app-android/bytes"
APPID=$(python3 -c '
import json, re, sys
with open(sys.argv[1], encoding="utf-8-sig") as manifest:
    appid = json.load(manifest).get("appid")
    if isinstance(appid, str) and re.fullmatch(r"[A-Za-z0-9_-][A-Za-z0-9_.-]*", appid):
        print(appid)
' "$REPO/manifest.json" 2>/dev/null)
if [ -n "$APPID" ] && "$ADB" -s "$SERIAL" shell run-as "$PKG" ls -d "/data/data/$PKG/apps/$APPID/" >/dev/null 2>&1; then
	APPDIR="$APPID"
else
	APPDIR=$("$ADB" -s "$SERIAL" shell run-as "$PKG" ls "/data/data/$PKG/apps" 2>/dev/null | tr -d '\r' | head -1)
fi
if [ -z "$APPDIR" ] || [ ! -d "$LOCAL" ]; then
	echo "读不到编译产物：本机目录或设备上的应用目录不存在（先跑 launch app-android）"
	exit 1
fi
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
ls "$LOCAL" | sort > "$TMP/local.txt"
"$ADB" -s "$SERIAL" shell run-as "$PKG" ls "/data/data/$PKG/apps/$APPDIR/www/bytes" 2>/dev/null | tr -d '\r' | sort > "$TMP/device.txt"
MISSING=$(comm -23 "$TMP/local.txt" "$TMP/device.txt" | wc -l | tr -d ' ')
echo "编译产物：本机 $(wc -l < "$TMP/local.txt" | tr -d ' ') 个，设备上缺 $MISSING 个"
if [ "$MISSING" != "0" ]; then
	comm -23 "$TMP/local.txt" "$TMP/device.txt" | head -5
	exit 1
fi

port_of() {
	"$CLI" uniappx-vapor-devtools --command list 2>/dev/null | python3 -c "
import sys, json, os
want = os.path.realpath(sys.argv[1])
port = ''
for line in sys.stdin:
    line = line.strip()
    if not line.startswith('{'):
        continue
    for s in json.loads(line).get('data', {}).get('sessions', []):
        if s.get('platform') == 'app-android' and os.path.realpath(s.get('projectPath', '')) == want:
            port = str(s.get('port'))
print(port)
" "$REPO"
}
state_of() {
	"$CLI" uniappx-vapor-devtools --command status --port "$1" 2>/dev/null | grep -o '"runtimeState":"[a-z]*"' | head -1 | sed 's/.*:"//; s/"//'
}
# 应用连回电脑用的端口：连接地址指向设备本机时输出端口号，其它情况输出空。地址本身带令牌，不输出
runtime_port() {
	"$CLI" uniappx-vapor-devtools --command status --port "$1" 2>/dev/null | python3 -c "
import sys, json, re
port = ''
for line in sys.stdin:
    line = line.strip()
    if not line.startswith('{'):
        continue
    url = ((json.loads(line).get('data') or {}).get('runtimeInfo') or {}).get('runtimeUrl') or ''
    m = re.match(r'^wss?://(?:127\.0\.0\.1|localhost):(\d+)', url)
    if m:
        port = m.group(1)
print(port)
"
}
# 设备上的这个端口有没有转发到电脑上的同号端口
has_reverse() {
	"$ADB" -s "$SERIAL" reverse --list 2>/dev/null | tr -d '\r' | grep -q -E "(^|[[:space:]])tcp:$1 tcp:$1\$"
}
# 读得到页面输出 page，读不到输出错误码
probe() {
	local out
	out=$("$CLI" uniappx-vapor-devtools --command dom --port "$1" --action get-document --depth 2 2>/dev/null)
	if echo "$out" | grep -q '"nodeName":"PAGE"'; then
		echo page
	else
		echo "$out" | grep -o '"code":"[A-Z_]*"' | head -1 | sed 's/"code"://; s/"//g'
	fi
}

PORT=$(port_of)
if [ -z "$PORT" ]; then
	"$CLI" uniappx-vapor-devtools --command start --project "$REPO" --platform app-android --deviceId "$SERIAL" > /dev/null 2>&1
	PORT=$(port_of)
fi
if [ -z "$PORT" ]; then
	echo "调试会话建不起来"
	exit 1
fi
STATE=$(state_of "$PORT")
if [ "$STATE" != "connected" ]; then
	RPORT=$(runtime_port "$PORT")
	if [ -n "$RPORT" ] && ! has_reverse "$RPORT"; then
		"$ADB" -s "$SERIAL" reverse "tcp:$RPORT" "tcp:$RPORT" > /dev/null 2>&1
		if has_reverse "$RPORT"; then
			echo "端口转发：设备到电脑 ${RPORT} 端口的转发不在了，已补上"
		else
			echo "端口转发：设备到电脑 ${RPORT} 端口的转发不在了，补不上"
			exit 1
		fi
	fi
	node "$SK/restartApp.js" --cli "$CLI" --port "$PORT" > /dev/null 2>&1
fi

GOOD=0
LAST=''
DEADLINE=$((SECONDS + 30))
while [ "$SECONDS" -lt "$DEADLINE" ]; do
	STATE=$(state_of "$PORT")
	LAST=$(probe "$PORT")
	if [ "$STATE" = "connected" ] && [ "$LAST" = "page" ]; then
		GOOD=$((GOOD + 1))
		[ "$GOOD" -ge 2 ] && break
	else
		GOOD=0
	fi
	sleep 1
done
if [ "$GOOD" -ge 2 ]; then
	# 变量后面紧跟中文标点时要加花括号。实测 bash 5.3、UTF-8 环境：写成 $STATE 紧跟全角逗号，
	# 逗号的第一个字节被算进变量名，报 unbound variable；LC_ALL=C 下不会
	echo "端口 ${PORT} 状态 ${STATE}，页面读得到"
	exit 0
fi
echo "端口 ${PORT} 状态 ${STATE:-读不出来}，页面读不到（最后一次：${LAST:-没有返回}）"
exit 1
