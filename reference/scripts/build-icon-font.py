#!/usr/bin/env python3
"""把 reference/icons/icons.json 列出的 Remix Icon 图标做成 ms-icon 用的精简字体。

用法：
    python reference/scripts/build-icon-font.py --source <remixicon 包根目录>

做的事：
1. 从官方 remixicon.ttf + remixicon.glyph.json 中精确提取清单内每个图标的 TrueType 字形；
2. 统一写入原生 1200×1200（ascent 1020 / descent -180）正方字框，不改变图形轮廓与视觉居中；
3. 输出 static/app/fonts/ms-icons.ttf（App 用）与 static/web/fonts/ms-icons.woff2（Web 用）；
4. 维护 reference/icons/codepoints.json：重映射码点从 U+E900 起，轮廓完全相同的图标共用码点。

跑完后接着运行：node reference/scripts/gen-icons.mjs
"""
from __future__ import annotations

import argparse
import copy
import hashlib
import json
import os
import re
import sys
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.misc.timeTools import epoch_diff
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[2]
ICON_DIR = ROOT / 'reference/icons'
UI = ROOT / 'uni_modules/ms-ui'
TTF_OUT = UI / 'static/app/fonts/ms-icons.ttf'
WOFF2_OUT = UI / 'static/web/fonts/ms-icons.woff2'

DEFAULT_EPOCH = 1767225600  # 2026-01-01T00:00:00Z


def fail(message: str) -> None:
    print('错误：' + message, file=sys.stderr)
    sys.exit(1)


def collect_entries(manifest: dict) -> list[tuple[str, str]]:
    """返回 [(ms图标名, remixicon源图标名)]，按 ms 图标名升序。"""
    entries: dict[str, str] = {}
    for group in manifest['pairs'].values():
        for ms_name, remix_base in group.items():
            line_name = ms_name
            fill_name = ms_name + '-fill'
            if line_name in entries or fill_name in entries:
                fail('清单里重复列了图标 ' + ms_name)
            entries[line_name] = remix_base + '-line'
            entries[fill_name] = remix_base + '-fill'
    for group in manifest['single'].values():
        for ms_name, remix_name in group.items():
            if ms_name in entries:
                fail('清单里重复列了图标 ' + ms_name)
            entries[ms_name] = remix_name
    return sorted(entries.items(), key=lambda item: item[0])


def check_aliases(manifest: dict, names: list[str]) -> None:
    known = set(names)
    for old, new in manifest['aliases'].items():
        if old in known:
            fail('旧名 ' + old + ' 和现有图标名相同，去掉这条对应关系')
        if new not in known:
            fail('旧名 ' + old + ' 指向的 ' + new + ' 不在清单里')


def parse_unicode(raw: str) -> int:
    m = re.match(r'^&#x([0-9a-fA-F]+);$', raw.strip())
    if not m:
        fail('无法解析 unicode：' + raw)
    return int(m.group(1), 16)


def glyph_signature(glyph) -> str:
    if glyph.numberOfContours <= 0:
        return 'empty'
    h = hashlib.sha256()
    h.update(repr(list(glyph.coordinates)).encode())
    h.update(repr(list(glyph.endPtsOfContours)).encode())
    h.update(bytes(glyph.flags))
    return h.hexdigest()


def assign_codepoints(
    names: list[str], sigs: dict[str, str], first: int, reset: bool
) -> tuple[dict[str, int], int]:
    file = ICON_DIR / 'codepoints.json'
    old: dict[str, int] = {}
    next_cp = first
    if file.exists() and not reset:
        data = json.loads(file.read_text(encoding='utf-8'))
        old = {name: int(code, 16) for name, code in data['icons'].items()}
        next_cp = max(int(data['next'], 16), first)
    result: dict[str, int] = {}
    owner: dict[int, str] = {}
    by_sig: dict[str, int] = {}
    for name in names:
        if name in old and owner.get(old[name], sigs[name]) == sigs[name]:
            result[name] = old[name]
            owner[old[name]] = sigs[name]
            by_sig.setdefault(sigs[name], old[name])
    for name in names:
        if name in result:
            continue
        if sigs[name] in by_sig:
            result[name] = by_sig[sigs[name]]
            continue
        result[name] = next_cp
        owner[next_cp] = sigs[name]
        by_sig[sigs[name]] = next_cp
        next_cp += 1
    if next_cp > 0xF8FF:
        fail('码点排到了私用区之外')
    text = json.dumps(
        {
            '说明': '图标名 → 字体码点。由 reference/scripts/build-icon-font.py 维护，不要手改。',
            'next': format(next_cp, '04x'),
            'icons': {name: format(result[name], '04x') for name in names},
        },
        ensure_ascii=False,
        indent='\t',
    )
    file.write_text(text + '\n', encoding='utf-8')
    return result, next_cp


def main() -> None:
    parser = argparse.ArgumentParser(description='生成 ms-icon 的 Remix Icon 子集字体')
    parser.add_argument('--source', required=True, help='remixicon npm 包解开后的根目录')
    parser.add_argument('--reset-codepoints', action='store_true', help='从 firstCodepoint 重新分配码点（切换图标集时使用）')
    args = parser.parse_args()

    manifest = json.loads((ICON_DIR / 'icons.json').read_text(encoding='utf-8'))
    font_cfg = manifest['font']
    src_cfg = manifest['source']
    upm = int(font_cfg['unitsPerEm'])
    ascent = int(font_cfg['ascent'])
    descent = int(font_cfg['descent'])
    if ascent - descent != upm:
        fail('ascent - descent 必须等于 unitsPerEm，字框才刚好是一行高')

    source = Path(args.source).resolve()
    package = json.loads((source / 'package.json').read_text(encoding='utf-8'))
    if package.get('name') != src_cfg['package'] or package.get('version') != src_cfg['version']:
        fail(
            '图标包应为 %s@%s，实际是 %s@%s'
            % (src_cfg['package'], src_cfg['version'], package.get('name'), package.get('version'))
        )

    src_ttf = TTFont(source / src_cfg['ttfFile'])
    src_cmap = src_ttf.getBestCmap()
    src_glyf = src_ttf['glyf']
    src_hmtx = src_ttf['hmtx']
    glyph_meta = json.loads((source / src_cfg['glyphJson']).read_text(encoding='utf-8'))

    if src_ttf['head'].unitsPerEm != upm:
        fail('源字体 unitsPerEm=%d 与清单 %d 不一致' % (src_ttf['head'].unitsPerEm, upm))

    entries = collect_entries(manifest)
    names = [name for name, _ in entries]
    check_aliases(manifest, names)

    glyphs = {}
    hmtx_map: dict[str, tuple[int, int]] = {}
    sigs: dict[str, str] = {}
    for ms_name, remix_name in entries:
        info = glyph_meta.get(remix_name)
        if info is None:
            fail('Remix Icon 里找不到 ' + remix_name + '（对应 ' + ms_name + '）')
        src_cp = parse_unicode(info['unicode'])
        src_gname = src_cmap.get(src_cp)
        if src_gname is None:
            fail('源字体 cmap 缺少 U+%04X（%s）' % (src_cp, remix_name))
        g = copy.deepcopy(src_glyf[src_gname])
        if g.numberOfContours <= 0:
            fail(remix_name + ' 是空字形')
        g.recalcBounds(src_glyf)
        adv, _lsb = src_hmtx[src_gname]
        # 居中对齐到 upm 正方字框并令 lsb == xMin，避免 TrueType 光栅器把字形整体左移 xMin
        dx = round((upm - adv) / 2)
        if dx != 0 and hasattr(g, 'coordinates') and g.coordinates is not None:
            g.coordinates.translate((dx, 0))
            g.recalcBounds(src_glyf)
        glyphs[ms_name] = g
        hmtx_map[ms_name] = (upm, g.xMin)
        sigs[ms_name] = glyph_signature(g)

    codepoints, _ = assign_codepoints(
        names, sigs, int(font_cfg['firstCodepoint'], 16), args.reset_codepoints
    )

    order = ['.notdef']
    table = {'.notdef': TTGlyphPen(None).glyph()}
    metrics: dict[str, tuple[int, int]] = {'.notdef': (upm, 0)}
    cmap: dict[int, str] = {}
    for name in names:
        cp = codepoints[name]
        if cp in cmap:
            continue
        gname = 'uni%04X' % cp
        order.append(gname)
        table[gname] = glyphs[name]
        # 左边距必须等于字形自身的 xMin，不能照抄源字体的 hmtx：
        # Remix 的 hmtx 里 lsb 全是 0，而轮廓的 xMin 非零，按左边距定位的
        # 渲染器会把字形整体左移 xMin，于是窄字形（如箭头）明显贴左。
        metrics[gname] = (hmtx_map[name][0], glyphs[name].xMin)
        cmap[cp] = gname

    fb = FontBuilder(upm, isTTF=True)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(table)
    fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=ascent, descent=descent, lineGap=0)
    fb.setupNameTable(
        {
            'familyName': font_cfg['family'],
            'styleName': 'Regular',
            'uniqueFontIdentifier': '%s;%s %s' % (font_cfg['family'], src_cfg['name'], src_cfg['version']),
            'fullName': font_cfg['family'],
            'psName': font_cfg['family'],
            'version': 'Version 2.0',
            'copyright': src_cfg['copyright'],
            'description': 'Icons from %s %s, subset for ms-ui.' % (src_cfg['name'], src_cfg['version']),
            'licenseDescription': src_cfg['license'],
        }
    )
    fb.setupOS2(
        sTypoAscender=ascent,
        sTypoDescender=descent,
        sTypoLineGap=0,
        usWinAscent=ascent,
        usWinDescent=-descent,
        achVendID='MSUI',
        fsType=0,
    )
    fb.setupPost(keepGlyphNames=False)
    stamp = int(os.environ.get('SOURCE_DATE_EPOCH', DEFAULT_EPOCH)) - epoch_diff
    fb.font['head'].flags |= 0x0002
    fb.font['head'].created = stamp
    fb.font['head'].modified = stamp
    fb.font.recalcTimestamp = False

    TTF_OUT.parent.mkdir(parents=True, exist_ok=True)
    WOFF2_OUT.parent.mkdir(parents=True, exist_ok=True)
    fb.font.save(TTF_OUT)
    web = TTFont(TTF_OUT, recalcTimestamp=False)
    web.flavor = 'woff2'
    web.save(WOFF2_OUT)

    print(
        '%d 个图标名，%d 个字形，码点 U+%04X – U+%04X'
        % (len(names), len(order) - 1, min(cmap), max(cmap))
    )
    print('%s  %d 字节' % (TTF_OUT.relative_to(ROOT), TTF_OUT.stat().st_size))
    print('%s  %d 字节' % (WOFF2_OUT.relative_to(ROOT), WOFF2_OUT.stat().st_size))
    print('接着跑：node reference/scripts/gen-icons.mjs')


if __name__ == '__main__':
    main()
