# 图标字体的清单和重建方法

`ms-icon` 内置 [Remix Icon](https://remixicon.com/) 4.6.0（Apache-2.0）精简子集，统一 24×24 网格与光学粗细，**无后缀默认线性，加 `-fill` 为实心**。

## 文件

| 文件 | 作用 |
| --- | --- |
| `icons.json` | 清单：`pairs`（自动生成线性 + `-fill` 两款）、`single`（单款）、`aliases`（旧名兼容） |
| `codepoints.json` | 图标名 → 字体码点，由脚本维护 |
| `requirements.txt` | 重建字体所需 Python 依赖（`fonttools`、`brotli`） |
| `../scripts/build-icon-font.py` | 从 `remixicon` 官方 TTF 精准提取子集并输出 `ttf` + `woff2` |
| `../scripts/gen-icons.mjs` | 生成 `icons.ts`（含自定义字体注册表）与小程序 base64 样式，并校验与字体一致 |

## 重建步骤

```bash
WORK=$(mktemp -d)
(cd "$WORK" && npm pack remixicon@4.6.0 --silent && tar xzf remixicon-4.6.0.tgz)
python3 -m venv "$WORK/venv"
"$WORK/venv/bin/pip" install -r reference/icons/requirements.txt
"$WORK/venv/bin/python" reference/scripts/build-icon-font.py --source "$WORK/package"
node reference/scripts/gen-icons.mjs
```

> 切换图标集重排码点时给 `build-icon-font.py` 加 `--reset-codepoints`；日常新增图标不加该参数以保持既有码点不变。
