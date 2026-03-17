terraform {
  required_version = ">= 1.5"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.region
}

variable "region" {
  default = "eu-north-1"
}

variable "cold_start_seed" {
  description = "Change this value to force a cold start (redeploys the function)"
  default     = "1"
}

# --- IAM ---

resource "aws_iam_role" "lambda_role" {
  name = "lambda-coldstart-bench-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action = "sts:AssumeRole"
      Effect = "Allow"
      Principal = {
        Service = "lambda.amazonaws.com"
      }
    }]
  })
}

resource "aws_iam_role_policy_attachment" "lambda_basic" {
  role       = aws_iam_role.lambda_role.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

# --- Node.js Lambda ---

data "archive_file" "node_zip" {
  type        = "zip"
  source_dir  = "${path.module}/../lambdas/node-handler"
  output_path = "${path.module}/builds/node-handler.zip"
}

resource "aws_lambda_function" "node_handler" {
  function_name    = "coldstart-bench-node"
  role             = aws_iam_role.lambda_role.arn
  handler          = "index.handler"
  runtime          = "nodejs22.x"
  filename         = data.archive_file.node_zip.output_path
  source_code_hash = data.archive_file.node_zip.output_base64sha256
  memory_size      = 128
  timeout          = 30

  environment {
    variables = {
      COLD_START_SEED = var.cold_start_seed
    }
  }
}

resource "aws_lambda_function_url" "node_url" {
  function_name      = aws_lambda_function.node_handler.function_name
  authorization_type = "NONE"
}

# --- Rust Lambda ---

data "archive_file" "rust_zip" {
  type        = "zip"
  source_file = "${path.module}/builds/bootstrap"
  output_path = "${path.module}/builds/rust-handler.zip"
}

resource "aws_lambda_function" "rust_handler" {
  function_name    = "coldstart-bench-rust"
  role             = aws_iam_role.lambda_role.arn
  handler          = "bootstrap"
  runtime          = "provided.al2023"
  filename         = data.archive_file.rust_zip.output_path
  source_code_hash = data.archive_file.rust_zip.output_base64sha256
  memory_size      = 128
  timeout          = 30

  environment {
    variables = {
      COLD_START_SEED = var.cold_start_seed
    }
  }
}

resource "aws_lambda_function_url" "rust_url" {
  function_name      = aws_lambda_function.rust_handler.function_name
  authorization_type = "NONE"
}

# --- Benchmark orchestrator Lambda (Node.js) ---

data "archive_file" "bench_zip" {
  type        = "zip"
  source_dir  = "${path.module}/../lambdas/bench-orchestrator"
  output_path = "${path.module}/builds/bench-orchestrator.zip"
}

resource "aws_lambda_function" "bench_orchestrator" {
  function_name    = "coldstart-bench-orchestrator"
  role             = aws_iam_role.lambda_role.arn
  handler          = "index.handler"
  runtime          = "nodejs22.x"
  filename         = data.archive_file.bench_zip.output_path
  source_code_hash = data.archive_file.bench_zip.output_base64sha256
  memory_size      = 256
  timeout          = 120

  environment {
    variables = {
      RUST_FUNCTION_NAME = aws_lambda_function.rust_handler.function_name
      NODE_FUNCTION_NAME = aws_lambda_function.node_handler.function_name
    }
  }
}

resource "aws_lambda_function_url" "bench_url" {
  function_name      = aws_lambda_function.bench_orchestrator.function_name
  authorization_type = "NONE"
}

# Allow orchestrator to invoke + update the target lambdas
resource "aws_iam_role_policy" "orchestrator_invoke" {
  name = "orchestrator-invoke-policy"
  role = aws_iam_role.lambda_role.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "lambda:InvokeFunction",
          "lambda:UpdateFunctionConfiguration",
          "lambda:GetFunctionConfiguration"
        ]
        Resource = [
          aws_lambda_function.rust_handler.arn,
          aws_lambda_function.node_handler.arn
        ]
      }
    ]
  })
}

# --- Outputs ---

output "node_lambda_url" {
  value = aws_lambda_function_url.node_url.function_url
}

output "rust_lambda_url" {
  value = aws_lambda_function_url.rust_url.function_url
}

output "bench_orchestrator_url" {
  value = aws_lambda_function_url.bench_url.function_url
}
