#!/usr/bin/env bash
set -euo pipefail

REPO="${AG_CODEX_REPO:-Tangchen2016/antigravity-codex-theme}"
REF="${AG_CODEX_REF:-main}"
INSTALLED_CLI="${HOME}/.gemini/antigravity/codex-theme/install.mjs"

if ! command -v node >/dev/null 2>&1; then
  echo "[ERROR] 需要 Node.js >= 22.13.0，当前未找到 node。" >&2
  echo "  macOS: brew install node 或使用 nvm install 22" >&2
  echo "  Linux / 官网: https://nodejs.org/" >&2
  exit 1
fi

NODE_VER="$(node -p "process.versions.node")"
if ! node -e "const [maj, min] = process.versions.node.split('.').map(Number); process.exit(maj > 22 || (maj === 22 && min >= 13) ? 0 : 1)"; then
  echo "[ERROR] 需要 Node.js >= 22.13.0，当前版本为 ${NODE_VER}。" >&2
  echo "  请升级 Node.js（如 nvm install 22 或 brew upgrade node）后重试。" >&2
  exit 1
fi

FIRST_ARG="${1:-}"
case "$FIRST_ARG" in
  uninstall|rollback|doctor|verify|relaunch|update)
    if [ -f "$INSTALLED_CLI" ]; then
      exec node --disable-warning=ExperimentalWarning "$INSTALLED_CLI" "$@"
    fi
    ;;
esac

TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/ag-codex-theme.XXXXXX")"
cleanup() {
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

echo "正在获取 ${REPO} (${REF})..."

downloaded=0
if command -v git >/dev/null 2>&1; then
  if git clone --depth=1 --filter=blob:none --sparse --branch "$REF" "https://github.com/${REPO}.git" "$TMP_DIR" >/dev/null 2>&1; then
    if git -C "$TMP_DIR" sparse-checkout set core user >/dev/null 2>&1 && [ -f "$TMP_DIR/install.mjs" ] && [ -f "$TMP_DIR/package.json" ]; then
      downloaded=1
    fi
  fi
fi

if [ "$downloaded" -ne 1 ]; then
  rm -rf "$TMP_DIR"
  mkdir -p "$TMP_DIR"
  if command -v curl >/dev/null 2>&1; then
    curl -fsSL "https://codeload.github.com/${REPO}/tar.gz/${REF}" | tar -xz --strip-components=1 -C "$TMP_DIR"
  elif command -v wget >/dev/null 2>&1; then
    wget -qO- "https://codeload.github.com/${REPO}/tar.gz/${REF}" | tar -xz --strip-components=1 -C "$TMP_DIR"
  else
    echo "[ERROR] 需要 git、curl 或 wget 以下载安装包。" >&2
    exit 1
  fi
fi

node --disable-warning=ExperimentalWarning "$TMP_DIR/install.mjs" "$@"
