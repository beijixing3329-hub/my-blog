#!/usr/bin/env bash
# Cloudflare Pages 构建脚本：下载 Zola 与 Pagefind(extended)，先构建站点再生成中文搜索索引
set -euo pipefail

ZOLA_VERSION="${ZOLA_VERSION:-0.23.6}"
PAGEFIND_VERSION="${PAGEFIND_VERSION:-1.6.0}"
BIN_DIR="${TMPDIR:-/tmp}/blog-build-tools"
mkdir -p "$BIN_DIR"

if [ ! -x "$BIN_DIR/zola" ]; then
  echo "Downloading zola v${ZOLA_VERSION}..."
  curl -sSL "https://github.com/getzola/zola/releases/download/v${ZOLA_VERSION}/zola-v${ZOLA_VERSION}-x86_64-unknown-linux-gnu.tar.gz" | tar -xz -C "$BIN_DIR"
fi

if [ ! -x "$BIN_DIR/pagefind_extended" ]; then
  echo "Downloading pagefind_extended v${PAGEFIND_VERSION}..."
  curl -sSL "https://github.com/Pagefind/pagefind/releases/download/v${PAGEFIND_VERSION}/pagefind_extended-v${PAGEFIND_VERSION}-x86_64-unknown-linux-musl.tar.gz" | tar -xz -C "$BIN_DIR"
fi

"$BIN_DIR/zola" --version
"$BIN_DIR/pagefind_extended" --version

"$BIN_DIR/zola" build
"$BIN_DIR/pagefind_extended" --site public
