#!/bin/bash
# 归纳一份 HBuilderX 编译日志。用法：compile-summary.sh <日志> [标题]
LOG="$1"; TITLE="${2:-$1}"
T=$(tr '\r' '\n' < "$LOG" | sed -E $'s/\x1b\\[[0-9;]*m//g')
MODE=$(echo "$T" | grep -oE '蒸汽模式|VDOM模式' | head -1)
SLANG=$(echo "$T" | grep -oE 'script lang：[a-z]+' | head -1)
TARGET=$(echo "$T" | grep -oE '字节码|原生码|bytecode|nativecode' | head -1)
OK=$(echo "$T" | grep -cE '编译成功|Build complete')
FAILL=$(echo "$T" | grep -E '编译失败|Build failed|error TS[0-9]+|SyntaxError|\[plugin:[^]]+\] *[^WE ]|Cannot find|is not defined|not exported|Could not resolve|Failed to resolve|Unexpected token|^[^[]*(^|[^a-zA-Z])error:' | grep -vE 'uni:app-uvue-css\] (WARNING|ERROR)')
FAIL=$(echo "$FAILL" | grep -c .)
CSSW=$(echo "$T" | grep -cE 'uni:app-uvue-css\] (WARNING|ERROR)')
PROPW=$(echo "$T" | grep -cE "is not supported on '<")
PAGES=$(echo "$T" | grep -oE '当前工程[0-9]+个页面' | head -1)
echo "== $TITLE | 模式=${MODE:-?} ${TARGET:-} ${SLANG:-} ${PAGES:-} | 编译成功标记=$OK 编译错误=$FAIL 样式告警=$CSSW 属性告警=$PROPW"
[ "$FAIL" -gt 0 ] && echo "$FAILL" | cut -c1-300 | sort | uniq -c | sort -rn | head -15
echo "$T" | grep -oE 'uni:app-uvue-css\] (WARNING|ERROR): [^（(]{0,90}' | sed -E 's/uni:app-uvue-css\] //' | sort | uniq -c | sort -rn | head -8
echo "$T" | grep -oE "Property '[a-z-]+' is not supported on '<[a-z-]+>'" | sort | uniq -c | sort -rn | head -6
true
