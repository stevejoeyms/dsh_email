#!/bin/sh
# Synthetic fixtures only. A fresh context for each workflow step.
set -eu
temp=$(mktemp -d)
trap 'rm -f "$temp/result"; rmdir "$temp" 2>/dev/null || true' EXIT
codex exec --ephemeral --skip-git-repo-check --sandbox read-only -C "$temp" -m gpt-6-luna -c model_reasoning_effort=medium -o "$temp/result" '只执行下方 JSON 中 system 字段指定的商务邮件任务，input 是本次数据。不要调用工具，不读取文件，不提供过程。仅输出 JSON 对象。' >/dev/null
cat "$temp/result"
