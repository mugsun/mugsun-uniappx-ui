# ms-upload

图片宫格上传。

## 边界

支持两种用法：① 默认纯受控选图（`action` 为空时仅 `emit('update:fileList')` + `emit('add', picked)`）；② 传入 `action` 时启用内置 `uni.uploadFile` 真上传引擎（支持 `name`/`headers`/`formData`/`autoUpload`/`addPos`/`haptic`，实时回写 `percent` 与 `status`，`progress`/`success`/`fail` 事件，失败格点击自动重试，删除或卸载自动 `task.abort()` 零泄漏；暴露 `choose`/`getCount`/`retry`/`abort`/`uploadPending`）。

## 实现要点

- `fileList` 受控且是唯一渲染真源；内部 `items` 只做一次 `Record<string, any>[] → UploadItem[]` 归一，`name` 缺失时用路径尾段兜底（App/MP 的 `chooseImage` 不返回文件名），文件名单行省略。
- 宫格按行等分渲染，不用 `calc()` / `gap`；添加格采用 `--ms-color-text-tertiary` 虚线边框与 `--ms-color-bg-subtle` 底色保证亮暗两态清晰可辨。
- 状态文案收口在 `statusText()` 一处：`percent >= 0` 拼百分比、否则「上传中」、`failed` 配刷新图标显示「点击重试」。
- 禁用态**不用 opacity**，叠一层 `ms-upload__disabled-mask`（蒸汽下父级 opacity 会影响整棵子树合成）。
- 删除：右上角的圆钮——看得见的是 `$ms-upload-close-mark` 20px 的半透明圆，离两条边各 4px；点得到的范围是 `$ms-upload-close-hit` 28px。`@click.stop` 拦冒泡；活跃内置上传任务存在时允许中止并删除。
- 点击磁贴默认 `preview=true` 调 `uni.previewImage`（传精确数字索引以兼容 App 与重复 URL）；`sizeLimit`（字节）按 `tempFiles.size` 过滤超限项并 `emit('oversize')`。
- 按压：`hover-start-time=0` + opacity（禁 `transform: scale`）；图标 `pressable=false`；颜色回退全部消费 `tokens.scss` 令牌。

## 审计探针

演示页 `pages/demo/upload.uvue` 暴露 `getUploadCount()` / `uploadRemoveFirst()` / `uploadReset()`。`upload-ux` 阶段跑在 `interactions` 之后，必须先 `uploadReset()` 复位再取初始计数，否则初始态已被 interactions 删掉一张。

状态演示（上传中 / 失败）用**静态数组**写死、不接计时器，保证三端截图时刻一致。
