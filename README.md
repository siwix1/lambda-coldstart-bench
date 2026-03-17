# Lambda Cold Start Benchmark

Benchmark comparing AWS Lambda cold start performance across **C**, **Rust**, **Node.js**, **LLRT**, and **Python** runtimes.

![Dashboard](docs/screenshot.png)

## Results

All Lambdas run on **arm64** (Graviton) with **128MB** memory in `eu-north-1`.

| Runtime | Avg Cold Init | Binary Size | Notes |
|---------|--------------|-------------|-------|
| **C** | ~3.9ms | 65 KB | Static musl binary, raw Lambda Runtime API over sockets |
| **Rust** | ~14.7ms | 1.0 MB | `lambda_runtime` crate |
| **LLRT** | ~61.9ms | 5.3 MB | Amazon's lightweight JS runtime (QuickJS-based) |
| **Python** | ~82.7ms | managed | Python 3.13 |
| **Node.js** | ~115.7ms | managed | Node.js 22 |

C is **3.8x faster than Rust** and **30x faster than Node.js** on cold starts.

## Architecture

```
┌─────────────┐     ┌──────────────────────┐     ┌─────────────────┐
│   React UI  │────▶│  API Gateway (HTTP)  │────▶│  Orchestrator   │
│  (Recharts) │     │   POST /bench        │     │  (Node.js)      │
└─────────────┘     └──────────────────────┘     └────────┬────────┘
                                                          │
                           Forces cold starts (env var update),
                           invokes all 5 Lambdas, extracts
                           Init Duration from CloudWatch logs
                                                          │
                    ┌─────────┬─────────┬─────────┬───────┴───────┐
                    ▼         ▼         ▼         ▼               ▼
                ┌───────┐ ┌───────┐ ┌───────┐ ┌───────┐   ┌───────────┐
                │   C   │ │ Rust  │ │ LLRT  │ │Python │   │  Node.js  │
                │ 65KB  │ │ 1.0MB │ │ 5.3MB │ │  mgd  │   │    mgd    │
                └───────┘ └───────┘ └───────┘ └───────┘   └───────────┘
```

## How cold starts are forced

The orchestrator updates a `COLD_START_SEED` environment variable on each target Lambda before invoking it. This forces AWS to create a fresh execution environment, guaranteeing a cold start. Init duration is extracted from the `REPORT` log line via `LogType: "Tail"`.

## Deploy

### Prerequisites

- AWS CLI configured
- Terraform >= 1.5
- Rust + [cargo-lambda](https://www.cargo-lambda.info/)
- [Zig](https://ziglang.org/) (for cross-compiling C)
- Node.js >= 20

### Build & deploy

```bash
# Build native binaries
./scripts/build-rust.sh
./scripts/build-c.sh
./scripts/build-llrt.sh

# Deploy infrastructure
cd terraform
terraform init
terraform apply
```

### Run the frontend

```bash
cd frontend
npm install
npm run dev
```

Paste the `bench_api_url` from Terraform output into the UI and click **Run Benchmark**.

## Stack

- **Infrastructure**: Terraform (AWS Lambda, API Gateway HTTP API, IAM)
- **Frontend**: React + TypeScript + Vite + Recharts
- **Lambdas**: C (musl), Rust (lambda_runtime), LLRT (QuickJS), Python 3.13, Node.js 22
