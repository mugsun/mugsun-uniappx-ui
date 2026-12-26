#!/usr/bin/env python3
"""图标字体度量回归检查: 每个字形的 hmtx 左边距必须等于其 glyf xMin。

背景: 源字体 Remix 的 hmtx 里 lsb 全是 0 而轮廓 xMin 非零, 照抄过去会让
按左边距定位的渲染器把字形整体左移 xMin(窄字形如箭头偏左最明显)。
build-icon-font.py 已在构建期写入 lsb=xMin; 本脚本在提交/CI 时复查已提交的
字体文件, 防止有人回退构建脚本或手改字体二进制后无人发现。

用法:
    python3 reference/scripts/check-icon-font-metrics.py [字体文件...]
    默认检查 static/app/fonts/ms-icons.ttf 与 static/web/fonts/ms-icons.woff2。
退出码: 0 全部一致; 1 有不一致(逐个打印); 2 文件读不到或缺少 fontTools。
"""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
UI = ROOT / "uni_modules/ms-ui"
DEFAULT_FONTS = [
    UI / "static/app/fonts/ms-icons.ttf",
    UI / "static/web/fonts/ms-icons.woff2",
]


def check_font(path: Path) -> list[str]:
    from fontTools.ttLib import TTFont

    font = TTFont(path, lazy=True)
    glyf = font["glyf"]
    hmtx = font["hmtx"]
    bad: list[str] = []
    for name in font.getGlyphOrder():
        glyph = glyf[name]
        expected = getattr(glyph, "xMin", 0)
        lsb = hmtx[name][1]
        if lsb != expected:
            bad.append(f"{path.name}: {name} lsb={lsb} != xMin={expected}")
    font.close()
    return bad


def main(argv: list[str]) -> int:
    try:
        import fontTools  # noqa: F401
    except ImportError:
        print("错误：缺少 fontTools，请先 pip install fonttools brotli", file=sys.stderr)
        return 2
    fonts = [Path(a) for a in argv[1:]] or DEFAULT_FONTS
    problems: list[str] = []
    for font_path in fonts:
        if not font_path.exists():
            print(f"错误：字体文件不存在 {font_path}", file=sys.stderr)
            return 2
        problems.extend(check_font(font_path))
    if problems:
        print(f"不一致 {len(problems)} 项（前 20 条）：")
        for line in problems[:20]:
            print("  " + line)
        return 1
    print("OK: 全部字形 lsb == xMin（%s）" % ", ".join(p.name for p in fonts))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
