#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$SCRIPT_DIR/.."

cd "$PROJECT_ROOT/lambdas/rust-handler"

echo "Building Rust Lambda for AL2023 (aarch64)..."
cargo lambda build --release --arm64

echo "Packaging zip..."
mkdir -p "$PROJECT_ROOT/terraform/builds"
cp target/lambda/rust-handler/bootstrap /tmp/bootstrap
cd /tmp
zip -j "$PROJECT_ROOT/terraform/builds/rust-handler.zip" bootstrap
rm bootstrap

echo "Done! Rust Lambda packaged at terraform/builds/rust-handler.zip"
