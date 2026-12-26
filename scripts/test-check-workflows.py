#!/usr/bin/env python3
"""check-workflows.py 自测：正例须通过，反例须失败。"""
import importlib.util, pathlib, sys, tempfile

SHA = "actions/checkout@" + "a" * 40
HEAD = "on: push\npermissions:\n  contents: read\n"
cases = {
    # 名称: (文件名, 内容, 期望通过)
    "白名单 2 格": ("scheduled-scan.yml", HEAD + f"jobs:\n  report-failure:\n    permissions:\n      issues: write\n    steps:\n      - uses: {SHA}\n", True),
    "白名单 4 格": ("scheduled-scan.yml", "on: push\npermissions:\n    contents: read\njobs:\n    report-failure:\n        permissions:\n            issues: write\n        steps:\n            - uses: " + SHA + "\n", True),
    "4 格缩进越权": ("ci.yml", "on: push\npermissions:\n    contents: read\njobs:\n    build:\n        runs-on: x\n        permissions:\n            contents: write\n        steps:\n            - uses: " + SHA + "\n", False),
    "白名单 job 多要权限": ("scheduled-scan.yml", HEAD + f"jobs:\n  report-failure:\n    permissions:\n      issues: write\n      contents: write\n    steps:\n      - uses: {SHA}\n", False),
    "一行 write-all": ("ci.yml", HEAD + f"jobs:\n  a:\n    permissions: write-all\n    steps:\n      - uses: {SHA}\n", False),
    "值带引号": ("ci.yml", HEAD + f"jobs:\n  a:\n    permissions:\n      packages: \"write\"\n    steps:\n      - uses: {SHA}\n", False),
    "非 write 值不误报": ("ci.yml", HEAD + f"jobs:\n  rewrite-docs:\n    permissions:\n      contents: read\n    steps:\n      - uses: {SHA}\n", True),
    "未钉 SHA": ("ci.yml", HEAD + "jobs:\n  a:\n    steps:\n      - uses: actions/checkout@v4\n", False),
    "pull_request_target": ("ci.yml", "on: pull_request_target\npermissions:\n  contents: read\njobs:\n  a:\n    steps:\n      - run: echo\n", False),
    "带引号的键": ("ci.yml", HEAD + f"jobs:\n  a:\n    \"permissions\":\n      \"contents\": write\n    steps:\n      - uses: {SHA}\n", False),
    "jobs 一行流式": ("ci.yml", HEAD + "jobs: {a: {permissions: {contents: write}}}\n", False),
    "值换行写下一行": ("ci.yml", HEAD + f"jobs:\n  a:\n    permissions:\n      contents:\n        write\n    steps:\n      - uses: {SHA}\n", False),
    "兜底 write-all": ("ci.yml", HEAD + f"jobs:\n  a:\n    permissions:\n      contents: write-all\n    steps:\n      - uses: {SHA}\n", False),
    "run 里的 write 不误报": ("ci.yml", HEAD + f"jobs:\n  a:\n    steps:\n      - uses: {SHA}\n      - run: echo write the file\n      - run: echo write-all\n", True),
    "合并键别名": ("ci.yml", HEAD + f"jobs:\n  a:\n    env: &p {{contents: write}}\n    permissions:\n      <<: *p\n    steps:\n      - uses: {SHA}\n", False),
    "permissions 直接引用别名": ("ci.yml", HEAD + f"jobs:\n  a:\n    env: &p {{contents: write}}\n    permissions: *p\n    steps:\n      - uses: {SHA}\n", False),
    "顶层 permissions 引用别名": ("ci.yml", "on: push\nx: &p {contents: write}\npermissions: *p\njobs:\n  a:\n    steps:\n      - uses: " + SHA + "\n", False),
    "权限值含反斜杠": ("ci.yml", HEAD + f"jobs:\n  a:\n    permissions:\n      contents: \"wr\\\\x69te\"\n    steps:\n      - uses: {SHA}\n", False),
    "permissions 行含反斜杠": ("ci.yml", HEAD + f"jobs:\n  a:\n    permissions: \"\\\\x77\"\n    steps:\n      - uses: {SHA}\n", False),
    "job 行内写 permissions 映射": ("ci.yml", HEAD + "jobs:\n  a: {runs-on: x, permissions: {contents: write}}\n", False),
    "job 行内写 write-all": ("ci.yml", HEAD + "jobs:\n  a: {runs-on: x, permissions: write-all}\n", False),
    "workflow_run 触发": ("ci.yml", "on:\n  workflow_run:\n    workflows: [ci]\npermissions:\n  contents: read\njobs:\n  a:\n    steps:\n      - uses: " + SHA + "\n", False),
    "secrets inherit": ("ci.yml", HEAD + "jobs:\n  a:\n    uses: ./.github/workflows/x.yml\n    secrets: inherit\n", False),
    "行内 steps 未钉 SHA": ("ci.yml", HEAD + "jobs:\n  a:\n    runs-on: x\n    steps: [{uses: actions/checkout@v4}]\n", False),
    "行内 - {uses} 未钉 SHA": ("ci.yml", HEAD + "jobs:\n  a:\n    runs-on: x\n    steps:\n      - {name: c, uses: actions/checkout@v4}\n", False),
    "行内 steps 钉了 SHA": ("ci.yml", HEAD + "jobs:\n  a:\n    runs-on: x\n    steps: [{uses: " + SHA + "}]\n", True),
    "jobs 内锚点": ("ci.yml", HEAD + f"jobs:\n  a:\n    env: &e {{X: 1}}\n    steps:\n      - uses: {SHA}\n", False),
    "jobs 内别名": ("ci.yml", HEAD + f"jobs:\n  a:\n    env:\n      X: *e\n    steps:\n      - uses: {SHA}\n", False),
    "jobs 内合并键": ("ci.yml", HEAD + f"jobs:\n  a:\n    env:\n      <<: {{X: 1}}\n    steps:\n      - uses: {SHA}\n", False),
    "run 里通配符不误报": ("ci.yml", HEAD + f"jobs:\n  a:\n    steps:\n      - uses: {SHA}\n      - run: ls *.txt && echo a&b\n      - run: |\n          *.md\n          &x << EOF\n      - name: c\n        run: echo ok\n", True),
    # —— 以下为真解析层（T3）反例，第 4 项是期望出现的报错片段 ——
    "转义值 \\x77rite": ("ci.yml", HEAD + f"jobs:\n  a:\n    permissions:\n      contents: \"\\x77rite\"\n    steps:\n      - uses: {SHA}\n", False, "[解析] job a 不允许 contents: write"),
    "转义键 permi\\x73sions": ("ci.yml", HEAD + f"jobs:\n  a:\n    \"permi\\x73sions\":\n      contents: write\n    steps:\n      - uses: {SHA}\n", False, "[解析] job a 不允许 contents: write"),
    "? 复杂键": ("ci.yml", HEAD + f"jobs:\n  a:\n    ? permissions\n    : {{contents: write}}\n    steps:\n      - uses: {SHA}\n", False, "[解析] job a 不允许 contents: write"),
    "重复 permissions 键": ("ci.yml", HEAD + f"jobs:\n  a:\n    permissions:\n      contents: read\n    permissions:\n      contents: write\n    steps:\n      - uses: {SHA}\n", False, "重复键"),
    "空 permissions {}": ("ci.yml", HEAD + f"jobs:\n  a:\n    permissions: {{}}\n    steps:\n      - uses: {SHA}\n", False, "[解析] job a 的 permissions 须逐项列出"),
    "on 列表含 workflow_run": ("ci.yml", "on: [push, workflow_run]\npermissions:\n  contents: read\njobs:\n  a:\n    steps:\n      - uses: " + SHA + "\n", False, "[解析] 禁用触发 workflow_run"),
    "on 转义 pull_request_target": ("ci.yml", "\"on\": \"pull_request_t\\x61rget\"\npermissions:\n  contents: read\njobs:\n  a:\n    steps:\n      - uses: " + SHA + "\n", False, "[解析] 禁用触发 pull_request_target"),
    "true 键当 on": ("ci.yml", "true:\n  pull_request_target: {}\npermissions:\n  contents: read\njobs:\n  a:\n    steps:\n      - uses: " + SHA + "\n", False, "[解析] 禁用触发 pull_request_target"),
    "解析层 行内 job": ("ci.yml", HEAD + "jobs:\n  a: {runs-on: x, permissions: {contents: write}, steps: [{uses: actions/checkout@v4}]}\n", False, "[解析] job a 不允许 contents: write"),
    "解析层 行内 steps 未钉": ("ci.yml", HEAD + "jobs:\n  a:\n    runs-on: x\n    steps: [{uses: actions/checkout@v4}]\n", False, "[解析] job a step 0 uses 未钉"),
    "解析层 write-all": ("ci.yml", HEAD + "jobs:\n  a: {runs-on: x, permissions: write-all}\n", False, "[解析] job a 的 permissions 须逐项列出"),
    "解析层 别名": ("ci.yml", HEAD + f"jobs:\n  a:\n    env: &p {{contents: write}}\n    permissions:\n      <<: *p\n    steps:\n      - uses: {SHA}\n", False, "[解析] 不许用别名"),
    "解析层 secrets inherit": ("ci.yml", HEAD + "jobs:\n  a:\n    uses: ./.github/workflows/x.yml\n    \"secr\\x65ts\": inherit\n", False, "[解析] job a 禁用 secrets: inherit"),
    "id-token 白名单但缺 environment": ("selftest-oidc.yml", HEAD + f"jobs:\n  deploy:\n    permissions:\n      id-token: write\n    steps:\n      - uses: {SHA}\n", False, "必须设非空 environment"),
    "id-token environment 只有空白": ("selftest-oidc.yml", HEAD + f"jobs:\n  deploy:\n    environment: \"  \"\n    permissions:\n      id-token: write\n    steps:\n      - uses: {SHA}\n", False, "必须设非空 environment"),
    "id-token environment 不匹配": ("selftest-oidc.yml", HEAD + f"jobs:\n  deploy:\n    environment: staging\n    permissions:\n      id-token: write\n    steps:\n      - uses: {SHA}\n", False, "不在白名单"),
    "id-token environment 写成映射": ("selftest-oidc.yml", HEAD + f"jobs:\n  deploy:\n    environment:\n      name: prod\n    permissions:\n      id-token: write\n    steps:\n      - uses: {SHA}\n", True),
    "id-token 白名单且有 environment": ("selftest-oidc.yml", HEAD + f"jobs:\n  deploy:\n    environment: prod\n    permissions:\n      id-token: write\n    steps:\n      - uses: {SHA}\n", True),
    "id-token 不在白名单": ("ci.yml", HEAD + f"jobs:\n  deploy:\n    environment: prod\n    permissions:\n      id-token: write\n    steps:\n      - uses: {SHA}\n", False, "不允许 id-token: write"),
    "docker 只写 tag": ("ci.yml", HEAD + "jobs:\n  a:\n    steps:\n      - uses: docker://alpine:3.20\n", False, "docker 镜像须钉"),
    "docker 摘要位数不足": ("ci.yml", HEAD + "jobs:\n  a:\n    steps:\n      - uses: docker://alpine@sha256:abc123\n", False, "docker 镜像须钉"),
    "docker 行内写法只写 tag": ("ci.yml", HEAD + "jobs:\n  a:\n    steps: [{uses: \"docker://alpine:3.20\"}]\n", False, "[解析] job a step 0 docker 镜像须钉"),
    "docker 钉了 sha256 摘要": ("ci.yml", HEAD + "jobs:\n  a:\n    steps:\n      - uses: " + "docker://alpine@sha256:" + "0" * 64 + "\n", True),
    "run 里提到 workflow_run 不误报": ("ci.yml", HEAD + f"jobs:\n  a:\n    steps:\n      - uses: {SHA}\n      - run: echo workflow_run is banned\n", True),
    "on 映射含 workflow_run": ("ci.yml", "on:\n  push:\n  workflow_run:\n    workflows: [ci]\npermissions:\n  contents: read\njobs:\n  a:\n    steps:\n      - uses: " + SHA + "\n", False, "默认禁用 workflow_run 触发"),
    "引号 on 含 workflow_run": ("ci.yml", "'on':\n  workflow_run: {}\npermissions:\n  contents: read\njobs:\n  a:\n    steps:\n      - uses: " + SHA + "\n", False, "默认禁用 workflow_run 触发"),
    "job 未知键": ("ci.yml", HEAD + f"jobs:\n  a:\n    runs-on: x\n    permision:\n      contents: write\n    steps:\n      - uses: {SHA}\n", False, "[解析] job a 有未知键 'permision'"),
    "job 转义成未知键": ("ci.yml", HEAD + f"jobs:\n  a:\n    runs-on: x\n    \"perm\\x69ssions \": {{contents: write}}\n    steps:\n      - uses: {SHA}\n", False, "有未知键"),
    "job 全部合法键": ("ci.yml", HEAD + f"jobs:\n  a:\n    name: n\n    runs-on: x\n    needs: []\n    if: true\n    env: {{A: 1}}\n    defaults:\n      run:\n        shell: bash\n    timeout-minutes: 5\n    continue-on-error: false\n    concurrency: g\n    outputs: {{}}\n    strategy:\n      matrix:\n        n: [1]\n    steps:\n      - uses: {SHA}\n", True),
    "引号 on 与裸 on 并存": ("ci.yml", "on: push\n\"o\\x6e\": workflow_run\npermissions:\n  contents: read\njobs:\n  a:\n    steps:\n      - uses: " + SHA + "\n", False, "同时出现带引号的"),
    "只用引号 on": ("ci.yml", "\"on\": push\npermissions:\n  contents: read\njobs:\n  a:\n    steps:\n      - uses: " + SHA + "\n", True),
    "container 字符串只写 tag": ("ci.yml", HEAD + f"jobs:\n  a:\n    runs-on: x\n    container: node:22\n    steps:\n      - uses: {SHA}\n", False, "container 镜像须钉"),
    "container 映射只写 tag": ("ci.yml", HEAD + f"jobs:\n  a:\n    runs-on: x\n    container:\n      image: node:22\n    steps:\n      - uses: {SHA}\n", False, "container 镜像须钉"),
    "services 字符串只写 tag": ("ci.yml", HEAD + f"jobs:\n  a:\n    runs-on: x\n    services:\n      db: postgres:16\n    steps:\n      - uses: {SHA}\n", False, "services.db 镜像须钉"),
    "services 映射缺摘要": ("ci.yml", HEAD + f"jobs:\n  a:\n    runs-on: x\n    services:\n      db:\n        image: postgres@sha256:abc\n    steps:\n      - uses: {SHA}\n", False, "services.db 镜像须钉"),
    "container 映射缺 image": ("ci.yml", HEAD + f"jobs:\n  a:\n    runs-on: x\n    container:\n      options: --cpus 1\n    steps:\n      - uses: {SHA}\n", False, "container 镜像须钉"),
    "container/services 钉了摘要（含 tag）": ("ci.yml", HEAD + "jobs:\n  a:\n    runs-on: x\n    container: node:22@sha256:" + "a" * 64 + "\n    services:\n      db:\n        image: postgres:16@sha256:" + "b" * 64 + "\n      cache: redis@sha256:" + "c" * 64 + "\n    steps:\n      - uses: " + SHA + "\n", True),
    "environment 用表达式": ("ci.yml", HEAD + f"jobs:\n  a:\n    runs-on: x\n    environment: ${{{{ inputs.env }}}}\n    steps:\n      - uses: {SHA}\n", False, "environment 不许含"),
    "environment 映射里用表达式": ("ci.yml", HEAD + f"jobs:\n  a:\n    runs-on: x\n    environment:\n      name: prod\n      url: ${{{{ steps.x.outputs.url }}}}\n    steps:\n      - uses: {SHA}\n", False, "environment 不许含"),
    "container alpine:latest": ("ci.yml", HEAD + f"jobs:\n  a:\n    runs-on: x\n    container: alpine:latest\n    steps:\n      - uses: {SHA}\n", False, "container 镜像须钉"),
    "container 镜像含表达式": ("ci.yml", HEAD + "jobs:\n  a:\n    runs-on: x\n    container: ${{ inputs.img }}@sha256:" + "a" * 64 + "\n    steps:\n      - uses: " + SHA + "\n", False, "container 镜像不许含"),
    "services 映射镜像含表达式": ("ci.yml", HEAD + "jobs:\n  a:\n    runs-on: x\n    services:\n      db:\n        image: \"postgres:${{ matrix.v }}@sha256:" + "b" * 64 + "\"\n    steps:\n      - uses: " + SHA + "\n", False, "services.db 镜像不许含"),
}
# 生产白名单之外，自测额外放行一个测试用 job（只在本文件内传参，不影响生产调用）
spec = importlib.util.spec_from_file_location(
    "check_workflows", pathlib.Path(__file__).with_name("check-workflows.py"))
cw = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cw)
TEST_ALLOW = dict(cw.JOB_WRITE_ALLOW)
TEST_OIDC = frozenset({("selftest-oidc.yml", "deploy", "prod")})

# 生产默认白名单下必须失败的用例（不传 allow_map）
prod_cases = {
    "生产白名单下 selftest-oidc 申请 id-token": ("selftest-oidc.yml", HEAD + f"jobs:\n  deploy:\n    environment: prod\n    permissions:\n      id-token: write\n    steps:\n      - uses: {SHA}\n", False, "不允许 id-token: write"),
    "生产白名单下 selftest-oidc 随便写 environment": ("selftest-oidc.yml", HEAD + f"jobs:\n  deploy:\n    environment: whatever-123\n    permissions:\n      id-token: write\n    steps:\n      - uses: {SHA}\n", False, "不允许 id-token: write"),
}
fail = 0
for group, allow in ((cases, TEST_ALLOW), (prod_cases, None)):
    for name, (fn, body, ok, *want) in group.items():
        with tempfile.TemporaryDirectory() as d:
            pathlib.Path(d, fn).write_text(body, encoding="utf-8")
            bad, _ = (cw.check(d, allow_map=allow, oidc_allow=TEST_OIDC)
                      if allow is not None else cw.check(d))
        out = "\n".join(bad)
        good = (not bad) == ok and all(w in out for w in want)
        if not good:
            print(out)
        fail += not good
        print(("ok  " if good else "FAIL"), name)
# requirements-ci.txt 格式不对：须明确报错 exit 1，不许抛异常
import shutil, subprocess
for name, req in {"requirements 缺 PyYAML 行": "# empty\n",
                  "requirements 版本不是 ==": "PyYAML>=6 \\\n    --hash=sha256:00\n",
                  "requirements 重复 PyYAML 行": "PyYAML==6.0.3\nPyYAML==6.0.2\n",
                  "requirements 文件缺失": None}.items():
    with tempfile.TemporaryDirectory() as d:
        shutil.copy(pathlib.Path(__file__).with_name("check-workflows.py"), d)
        if req is not None:
            pathlib.Path(d, "requirements-ci.txt").write_text(req, encoding="utf-8")
        r = subprocess.run([sys.executable, str(pathlib.Path(d, "check-workflows.py")), d],
                           capture_output=True, text=True)
    good = r.returncode == 1 and "Traceback" not in r.stderr and "requirements-ci.txt" in r.stdout
    if not good:
        print(r.stdout, r.stderr)
    fail += not good
    print(("ok  " if good else "FAIL"), name)
assert ("selftest-oidc.yml", "deploy") not in cw.JOB_WRITE_ALLOW, "生产白名单不许含测试条目"
assert not any(o[0] == "selftest-oidc.yml" for o in cw.OIDC_ALLOW), "生产 OIDC 白名单不许含测试条目"
sys.exit(1 if fail else 0)
