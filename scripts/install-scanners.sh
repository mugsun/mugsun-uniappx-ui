#!/usr/bin/env bash
# 下载钉死版本的 gitleaks / osv-scanner（linux x64），校验 sha256，不符即失败。
# 升级：改版本号并从官方 release 的 checksums 文件更新哈希，需安全官审。
set -euo pipefail
GITLEAKS_VERSION=8.30.1
GITLEAKS_SHA256=551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb
OSV_VERSION=2.7.0
OSV_SHA256=160c6253e2922e9e0a6a9771c5c4c40a4b3c6090b34a3cdd5e80c96cc2e4218b
dest="${1:-$RUNNER_TEMP/bin}"
mkdir -p "$dest"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
want="${2:-all}"
github_mirror="${MUGSUN_GITHUB_MIRROR:-}"
resolve_github_url() {
  local upstream="$1"
  if [[ -n "$github_mirror" ]]; then
    printf '%s/%s\n' "${github_mirror%/}" "$upstream"
  else
    printf '%s\n' "$upstream"
  fi
}
if [[ "$want" == all || "$want" == gitleaks ]]; then
  gl_url="$(resolve_github_url "https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS_VERSION}/gitleaks_${GITLEAKS_VERSION}_linux_x64.tar.gz")"
  curl -fsSLo "$tmp/gl.tgz" "$gl_url"
  echo "${GITLEAKS_SHA256}  $tmp/gl.tgz" | sha256sum -c -
  tar -xzf "$tmp/gl.tgz" -C "$dest" gitleaks
fi
if [[ "$want" == all || "$want" == osv ]]; then
  osv_url="$(resolve_github_url "https://github.com/google/osv-scanner/releases/download/v${OSV_VERSION}/osv-scanner_linux_amd64")"
  curl -fsSLo "$dest/osv-scanner" "$osv_url"
  echo "${OSV_SHA256}  $dest/osv-scanner" | sha256sum -c -
  chmod +x "$dest/osv-scanner"
fi
echo "$dest" >> "${GITHUB_PATH:-/dev/null}"
