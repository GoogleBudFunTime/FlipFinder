#!/usr/bin/env bash
set -euo pipefail

root="$(dirname "$(realpath "$0")")"
mode="${1:-dev}"
if [[ "$mode" != dev && "$mode" != check ]]; then
  printf 'Usage: ./init.sh [dev|check]\n' >&2
  exit 2
fi
for tool in pnpm uv; do
  command -v "$tool" >/dev/null || { printf 'Install %s before running init.sh\n' "$tool" >&2; exit 1; }
done
pnpm --dir "$root" install --frozen-lockfile
uv sync --project "$root" --locked --all-packages --group dev
if [[ "$mode" == check ]]; then
  pnpm --dir "$root" format:check
  pnpm --dir "$root" lint
  pnpm --dir "$root" test
  pnpm --dir "$root" build
  uv run --project "$root" --package flipfinder-engine ruff check "$root"
  uv run --project "$root" --package flipfinder-engine ruff format --check "$root"
  uv run --project "$root" --package flipfinder-engine pytest -c "$root/pyproject.toml" "$root/engine/tests"
else
  exec pnpm --dir "$root" dev --host 127.0.0.1
fi
