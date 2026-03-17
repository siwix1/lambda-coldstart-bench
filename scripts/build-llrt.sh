#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
BUILD_DIR="$PROJECT_ROOT/terraform/builds"
LLRT_DIR="$BUILD_DIR/llrt-package"

echo "=== Building LLRT Lambda package ==="

mkdir -p "$BUILD_DIR" "$LLRT_DIR"

# Download LLRT bootstrap binary (arm64) from GitHub releases
LLRT_URL="https://github.com/awslabs/llrt/releases/latest/download/llrt-lambda-arm64.zip"
LLRT_ZIP="$BUILD_DIR/llrt-lambda-arm64.zip"

if [ ! -f "$LLRT_ZIP" ]; then
  echo "Downloading LLRT bootstrap from $LLRT_URL ..."
  curl -fSL -o "$LLRT_ZIP" "$LLRT_URL"
else
  echo "LLRT zip already downloaded, skipping download."
fi

# Extract bootstrap binary from the zip
echo "Extracting bootstrap binary..."
unzip -o "$LLRT_ZIP" -d "$LLRT_DIR"

# Copy handler code alongside the bootstrap
echo "Copying handler code..."
cp "$PROJECT_ROOT/lambdas/llrt-handler/index.mjs" "$LLRT_DIR/index.mjs"

echo "=== LLRT package ready at $LLRT_DIR ==="
echo "Contents:"
ls -la "$LLRT_DIR"
