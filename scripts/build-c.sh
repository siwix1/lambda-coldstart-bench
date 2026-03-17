#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$SCRIPT_DIR/.."

echo "=== Building C Lambda for AL2023 (aarch64) ==="
mkdir -p "$PROJECT_ROOT/terraform/builds/c-package"

# Cross-compile for aarch64-linux using zig cc (already installed via cargo-lambda)
zig cc \
    -target aarch64-linux-musl \
    -Os \
    -s \
    -static \
    -o "$PROJECT_ROOT/terraform/builds/c-package/bootstrap" \
    "$PROJECT_ROOT/lambdas/c-handler/bootstrap.c"

ls -lh "$PROJECT_ROOT/terraform/builds/c-package/bootstrap"
echo "Done! C bootstrap binary at terraform/builds/c-package/bootstrap"
