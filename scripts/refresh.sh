#!/usr/bin/env bash
set -euo pipefail

if [ -d "${BENCH_REPO_DIR:-$HOME/telvax-benchmarks}/.git" ]; then
  git -C "${BENCH_REPO_DIR:-$HOME/telvax-benchmarks}" pull --ff-only --quiet || true
fi

if [ -n "${REFRESH_SECRET:-}" ]; then
  curl -fsS -X POST -H "x-refresh-secret: $REFRESH_SECRET" http://127.0.0.1:${SITE_PORT:-3100}/api/refresh
else
  curl -fsS -X POST http://127.0.0.1:${SITE_PORT:-3100}/api/refresh
fi
echo
