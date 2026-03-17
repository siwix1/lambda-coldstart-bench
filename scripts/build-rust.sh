#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$SCRIPT_DIR/.."

cd "$PROJECT_ROOT/lambdas/rust-handler"

echo "Building Rust Lambda for AL2023 (aarch64)..."
cargo lambda build --release --arm64

echo "Copying bootstrap binary..."
mkdir -p "$PROJECT_ROOT/terraform/builds"
cp target/lambda/rust-handler/bootstrap "$PROJECT_ROOT/terraform/builds/bootstrap"

echo "Done! Bootstrap binary at terraform/builds/bootstrap"
