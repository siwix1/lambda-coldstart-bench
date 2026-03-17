#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$SCRIPT_DIR/.."

echo "=== Building Rust Lambda ==="
"$SCRIPT_DIR/build-rust.sh"

echo ""
echo "=== Deploying with Terraform ==="
cd "$PROJECT_ROOT/terraform"
terraform init
terraform apply -auto-approve

echo ""
echo "=== Done ==="
terraform output
