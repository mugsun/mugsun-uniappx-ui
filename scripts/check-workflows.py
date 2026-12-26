#!/usr/bin/env python3
"""校验 .github/workflows：uses 钉 40 位 SHA、顶层 permissions: contents: read、
禁用 pull_request_target、workflow_run、secrets: inherit。
文本规则 + PyYAML safe_load 真解析两层都过才算通过。用法: python3 scripts/check-workflows.py [目录]"""
import os, pathlib, re, sys

# job 级 write 权限白名单：(workflow 文件名, job id) -> 允许的权限行
# 新增条目须安全官审。
JOB_WRITE_ALLOW = {
    ("scheduled-scan.yml", "report-failure"): {"issues: write"},
}
# id-token: write 单独白名单：(workflow 文件名, job id, environment 名) 精确匹配。
# 生产暂无条目；新增须安全官审。
OIDC_ALLOW = frozenset()

# 第二层：PyYAML safe_load 真解析（必跑；缺 PyYAML 直接失败）。
# 转义键值（\x77rite、permi\x73sions）、? 复杂键、行内 job/steps 都在解析后按真实结构检查。
try:
    import yaml
except ImportError:
    print("缺 PyYAML：按 CONTRIBUTING 用 scripts/requirements-ci.txt 安装"); sys.exit(1)
# 确认实际加载的是 requirements-ci.txt 钉死的版本
_req_path = pathlib.Path(__file__).with_name("requirements-ci.txt")
try:
    _req = _req_path.read_text(encoding="utf-8")
except OSError as e:
    print(f"读不到 {_req_path}：{e}"); sys.exit(1)
_m = re.findall(r"^PyYAML==([0-9][0-9A-Za-z.]*)(?:\s|$)", _req, re.M)
if len(_m) != 1:
    print(f"{_req_path} 格式不对：须有且只有一行 PyYAML==<版本>（后接 --hash），实际匹配 {len(_m)} 行"); sys.exit(1)
_pin = _m[0]
if yaml.__version__ != _pin:
    print(f"PyYAML 版本不符：加载 {yaml.__version__}（{yaml.__file__}），要求 {_pin}"); sys.exit(1)

SHA_RE = re.compile(r"[^@\s]+@[0-9a-f]{40}")
DOCKER_RE = re.compile(r"docker://[^@\s]+@sha256:[0-9a-f]{64}")
IMAGE_RE = re.compile(r"[^@\s]+@sha256:[0-9a-f]{64}")
BANNED_ON = {"workflow_run", "pull_request_target"}
# job 允许的键（GitHub Actions workflow schema 的 job 级属性）；其他键一律拒绝
JOB_KEYS = frozenset({
    "name", "needs", "permissions", "runs-on", "environment", "concurrency",
    "outputs", "env", "defaults", "if", "steps", "timeout-minutes", "strategy",
    "continue-on-error", "container", "services", "uses", "with", "secrets",
    "snapshot",
})

class UniqueLoader(yaml.SafeLoader):
    """重复键直接报错（防止后写的同名键覆盖被审过的值）。"""
def _map(loader, node, deep=False):
    loader.flatten_mapping(node)
    seen, out = set(), {}
    for kn, vn in node.value:
        k = loader.construct_object(kn, deep=deep)
        if not isinstance(k, (str, bool, int)):
            raise yaml.constructor.ConstructorError(None, None, f"非法键类型 {type(k).__name__}", kn.start_mark)
        if k in seen:
            raise yaml.constructor.ConstructorError(None, None, f"重复键 {k!r}", kn.start_mark)
        seen.add(k)
        out[k] = loader.construct_object(vn, deep=deep)
    return out
UniqueLoader.add_constructor(yaml.resolver.BaseResolver.DEFAULT_MAPPING_TAG, _map)

def check_uses(bad, f, where, ref):
    if not isinstance(ref, str):
        bad.append(f"{f}: [解析] {where} uses 不是字符串"); return
    if ref.startswith("docker://"):
        if not DOCKER_RE.fullmatch(ref):
            bad.append(f"{f}: [解析] {where} docker 镜像须钉 @sha256:<64 位摘要>: {ref}")
        return
    if ref.startswith("./"):
        return
    if not SHA_RE.fullmatch(ref):
        bad.append(f"{f}: [解析] {where} uses 未钉 40 位 SHA: {ref}")

def env_name(env):
    """job.environment 可写成字符串或 {name: …}；取名字，空或只有空白返回 None。"""
    if isinstance(env, dict):
        env = env.get("name")
    if not isinstance(env, str) or not env.strip():
        return None
    return env


def check(directory=".github/workflows", allow_map=None, oidc_allow=None):
    """返回 (问题列表, 文件数)。allow_map / oidc_allow 只给自测传测试白名单；
    生产调用一律用默认，不读环境变量或命令行。"""
    if allow_map is None:
        allow_map = JOB_WRITE_ALLOW
    if oidc_allow is None:
        oidc_allow = OIDC_ALLOW
    bad = []
    files = sorted(pathlib.Path(directory).glob("*.y*ml"))
    if not files:
        return ["未找到 workflow"], 0
    # 块写法与行内写法（steps: [{uses: …}]、- {uses: …}）都要查
    uses_re = re.compile(r"""(?:^|[\s{,\[])['"]?uses['"]?\s*:\s*['"]?([^'"\s,}\]#]+)""")
    for f in files:
        text = f.read_text(encoding="utf-8")
        lines = text.splitlines()
        in_on = False
        for i, line in enumerate(lines, 1):
            code = line.split("#")[0]
            if re.match(r"^\s*(?:-\s*)?\?(\s|$)", code):
                bad.append(f"{f}:{i} 不许用 ? 复杂键")
            for m in uses_re.finditer(code):
                ref = m.group(1)
                if ref.startswith("docker://"):
                    if not DOCKER_RE.fullmatch(ref):
                        bad.append(f"{f}:{i} docker 镜像须钉 @sha256:<64 位摘要>: {ref}")
                    continue
                if ref.startswith("./"):
                    continue
                if not re.fullmatch(r"[^@]+@[0-9a-f]{40}", ref):
                    bad.append(f"{f}:{i} uses 未钉 40 位 SHA: {ref}")
            if re.search(r"\bpull_request_target\b", line.split("#")[0]):
                bad.append(f"{f}:{i} 禁用 pull_request_target")
            # workflow_run 只在 on: 区域查（含 "on"/'on'/true 写法）；最终以解析层为准
            if code.strip() and not code.startswith((" ", "\t")):
                in_on = bool(re.match(r"""^['"]?(on|true|True|TRUE|yes|Yes|y)['"]?\s*:""", code))
            if in_on and re.search(r"(?<![\w-])workflow_run(?![\w-])", code):
                bad.append(f"{f}:{i} 默认禁用 workflow_run 触发")
            if re.search(r"""['"]?secrets['"]?\s*:\s*['"]?inherit\b""", code):
                bad.append(f"{f}:{i} 禁用 secrets: inherit")
        # 顶层 permissions 块（无缩进）
        top = None
        for i, line in enumerate(lines):
            if re.match(r"^permissions:", line):
                top = i; break
        if top is None:
            bad.append(f"{f}: 缺顶层 permissions")
            continue
        head = lines[top].split("#")[0].split(":", 1)[1].strip()
        body = []
        for line in lines[top + 1:]:
            if line.strip() == "" or line.lstrip().startswith("#"):
                continue
            if not line.startswith(" "):
                break
            body.append(line.split("#")[0].strip())
        if head or body != ["contents: read"]:
            bad.append(f"{f}: 顶层 permissions 必须只有 contents: read")
        # 全文任何位置的 permissions 都不许引用锚点/别名
        for i, raw in enumerate(lines, 1):
            m = re.match(r"""^\s*(?:-\s*)?['"]?permissions['"]?\s*:(.*)$""", raw.split("#")[0])
            if m and re.search(r"[&*]|<<", m.group(1)):
                bad.append(f"{f}:{i} permissions 不许用锚点/别名/合并键")
            if m and "\\" in m.group(1):
                bad.append(f"{f}:{i} permissions 的值不许含反斜杠")
        # job 级权限：不写死缩进。进入 jobs: 后，第一行的缩进就是 job id 层级；
        # job 内任意层级的 permissions: 都检查，键去引号，值取冒号后精确比较。
        # 兜底：permissions 块内 write / write-all 只能出现在白名单允许的权限行上。
        word = re.compile(r"(?<![\w-])write(?:-all)?(?![\w-])")
        job, in_jobs, job_ind, perm_ind, blk_ind = None, False, None, None, None
        for i, raw in enumerate(lines, 1):
            if blk_ind is not None:  # 块标量（run: | 等）正文：不按 YAML 结构解析
                if not raw.strip() or len(raw) - len(raw.lstrip()) > blk_ind:
                    continue
                blk_ind = None
            line = raw.split("#")[0].rstrip()
            if not line.strip():
                continue
            ind = len(line) - len(line.lstrip())
            if re.search(r":\s*[|>][-+0-9]*\s*$", line):
                blk_ind = ind
            # jobs 范围内全面禁用锚点 &、别名 *、合并键 <<（块标量正文除外）
            if in_jobs and ind > 0 and (
                re.search(r"(?:^|[\s\[{,]|:\s)[&*][\w-]", line.strip().lstrip("- ")
                          if line.strip().startswith(("&", "*")) else line)
                or re.match(r"""^\s*(?:-\s*)?['"]?<<['"]?\s*:""", line)):
                bad.append(f"{f}:{i} jobs 内不许用锚点/别名/合并键")
            key, _, val = line.strip().partition(":")
            key = key.strip().lstrip("-").strip().strip("'\"")
            val = val.strip().strip("'\"")
            if ind == 0:
                in_jobs, job_ind, perm_ind = key == "jobs", None, None
                if in_jobs and val:
                    bad.append(f"{f}:{i} jobs: 不许写成一行（流式写法）")
                continue
            if not in_jobs:
                continue
            allowed_line = False
            if job_ind is None:
                job_ind = ind
            if ind <= job_ind:
                job, perm_ind = key, None
                if val:
                    bad.append(f"{f}:{i} job {job} 必须用块写法")
            else:
                if perm_ind is not None and ind <= perm_ind:
                    perm_ind = None
                if perm_ind is None and key == "permissions":
                    if re.search(r"[&*]|<<", val):
                        bad.append(f"{f}:{i} job {job} 的 permissions 不许用锚点/别名/合并键")
                    elif val:  # write-all / read-all / {…} 一行写法
                        bad.append(f"{f}:{i} job {job} 的 permissions 须逐项列出")
                    perm_ind = ind
                elif perm_ind is not None:
                    body_txt = line.strip()
                    if "\\" in body_txt:
                        bad.append(f"{f}:{i} job {job} 的 permissions 值不许含反斜杠")
                    if key == "<<" or re.search(r"(^|[\s:\[{,])[&*][\w-]", body_txt):
                        bad.append(f"{f}:{i} job {job} 的 permissions 不许用锚点/别名/合并键")
                    nxt = next((l.split("#")[0].rstrip() for l in lines[i:]
                                if l.split("#")[0].strip()), "")
                    nind = len(nxt) - len(nxt.lstrip())
                    if not val and nind > ind:
                        bad.append(f"{f}:{i} job {job} 权限 {key} 的值须写在同一行")
                    elif val == "write":
                        allow = allow_map.get((f.name, job), set())
                        # id-token 由解析层按 (文件, job, environment) 精确判定
                        oidc_ok = key == "id-token" and any(
                            o[0] == f.name and o[1] == job for o in oidc_allow)
                        if f"{key}: write" in allow or oidc_ok:
                            allowed_line = True
                        else:
                            bad.append(f"{f}:{i} job {job} 不允许 {key}: write")
            # 兜底只看 permissions 块内的行，run: 等普通文本里的 write 不算
            if perm_ind is not None and not allowed_line and word.search(line):
                bad.append(f"{f}:{i} permissions 块内出现白名单以外的 write")
    for f in files:
        text = f.read_text(encoding="utf-8")
        # 事件级预检：拒绝锚点、别名、合并键
        try:
            for ev in yaml.parse(text, Loader=yaml.SafeLoader):
                if isinstance(ev, yaml.AliasEvent):
                    bad.append(f"{f}:{ev.start_mark.line + 1} [解析] 不许用别名 *{ev.anchor}")
                elif getattr(ev, "anchor", None):
                    bad.append(f"{f}:{ev.start_mark.line + 1} [解析] 不许用锚点 &{ev.anchor}")
                elif isinstance(ev, yaml.ScalarEvent) and ev.value == "<<" and ev.style is None:
                    bad.append(f"{f}:{ev.start_mark.line + 1} [解析] 不许用合并键 <<")
        except yaml.YAMLError as e:
            bad.append(f"{f}: YAML 解析失败：{str(e).splitlines()[0]}"); continue
        try:
            doc = yaml.load(text, Loader=UniqueLoader)
        except yaml.YAMLError as e:
            bad.append(f"{f}: YAML 解析失败：{' '.join(str(e).split())[:160]}"); continue
        if not isinstance(doc, dict):
            bad.append(f"{f}: 顶层不是映射"); continue
        # on 可能被 YAML 1.1 解析成 True
        # 不带引号的 on 解析成 True，带引号（含转义）的是 'on'，两者可同时存在，直接拒绝
        if "on" in doc and True in doc:
            bad.append(f"{f}: [解析] 同时出现带引号的 \"on\" 和不带引号的 on")
        on = doc.get("on", doc.get(True))
        if isinstance(on, str):
            trig = {on}
        elif isinstance(on, list):
            trig = {str(x) for x in on}
        elif isinstance(on, dict):
            trig = {str(k) for k in on}
        else:
            trig = set(); bad.append(f"{f}: [解析] 缺 on 触发器")
        for t in sorted(trig & BANNED_ON):
            bad.append(f"{f}: [解析] 禁用触发 {t}")
        if doc.get("permissions") != {"contents": "read"}:
            bad.append(f"{f}: [解析] 顶层 permissions 必须只有 contents: read")
        jobs = doc.get("jobs")
        if not isinstance(jobs, dict) or not jobs:
            bad.append(f"{f}: [解析] jobs 不是非空映射"); continue
        for jid, job in jobs.items():
            jid = str(jid)
            if not isinstance(job, dict):
                bad.append(f"{f}: [解析] job {jid} 不是映射"); continue
            for k in job:
                if k not in JOB_KEYS:
                    bad.append(f"{f}: [解析] job {jid} 有未知键 {k!r}")
            # environment 不许用表达式（白名单按字面名匹配，表达式可被输入左右）
            if "environment" in job and "${{" in str(job["environment"]):
                bad.append(f"{f}: [解析] job {jid} 的 environment 不许含 ${{{{ 表达式")
            # container / services 镜像须钉摘要（字符串或 {image: …}）
            imgs = []
            if "container" in job:
                imgs.append(("container", job["container"]))
            svcs = job.get("services") or {}
            if not isinstance(svcs, dict):
                bad.append(f"{f}: [解析] job {jid} 的 services 不是映射"); svcs = {}
            for sn, sv in svcs.items():
                imgs.append((f"services.{sn}", sv))
            for where, v in imgs:
                img = v.get("image") if isinstance(v, dict) else v
                if isinstance(img, str) and "${{" in img:
                    bad.append(f"{f}: [解析] job {jid} {where} 镜像不许含 ${{{{ }}}} 表达式: {img!r}")
                elif not isinstance(img, str) or not IMAGE_RE.fullmatch(img):
                    bad.append(f"{f}: [解析] job {jid} {where} 镜像须钉 @sha256:<64 位摘要>: {img!r}")
            if job.get("secrets") == "inherit":
                bad.append(f"{f}: [解析] job {jid} 禁用 secrets: inherit")
            if "uses" in job:
                check_uses(bad, f, f"job {jid}", job["uses"])
            steps = job.get("steps", [])
            if not isinstance(steps, list):
                bad.append(f"{f}: [解析] job {jid} 的 steps 不是列表"); steps = []
            for n, st in enumerate(steps):
                if isinstance(st, dict) and "uses" in st:
                    check_uses(bad, f, f"job {jid} step {n}", st["uses"])
            if "permissions" not in job:
                continue
            perms = job["permissions"]
            if not isinstance(perms, dict) or not perms:
                bad.append(f"{f}: [解析] job {jid} 的 permissions 须逐项列出（不许 write-all/read-all/{{}}）"); continue
            allow = allow_map.get((f.name, jid), set())
            for k, v in perms.items():
                if not isinstance(k, str) or v not in ("read", "write", "none"):
                    bad.append(f"{f}: [解析] job {jid} 权限 {k!r} 的值非法：{v!r}")
                elif v == "write" and k == "id-token":
                    env = env_name(job.get("environment"))
                    if env is None:
                        bad.append(f"{f}: [解析] job {jid} 用 id-token: write 必须设非空 environment")
                    elif (f.name, jid, env) not in oidc_allow:
                        bad.append(f"{f}: [解析] job {jid} 不允许 id-token: write（environment={env!r} 不在白名单）")
                elif v == "write" and f"{k}: write" not in allow:
                    bad.append(f"{f}: [解析] job {jid} 不允许 {k}: write")
    return bad, len(files)


def main():
    # 生产入口：只接受目录参数，白名单不能从命令行或环境变量覆盖
    bad, n = check(sys.argv[1] if len(sys.argv) > 1 else ".github/workflows")
    if bad:
        print("\n".join(bad)); sys.exit(1)
    print(f"workflow 检查通过（{n} 个文件）")


if __name__ == "__main__":
    main()
