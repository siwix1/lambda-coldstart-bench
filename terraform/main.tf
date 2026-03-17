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
  architectures    = ["arm64"]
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
  architectures    = ["arm64"]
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

# --- Python Lambda ---

data "archive_file" "python_zip" {
  type        = "zip"
  source_dir  = "${path.module}/../lambdas/python-handler"
  output_path = "${path.module}/builds/python-handler.zip"
}

resource "aws_lambda_function" "python_handler" {
  function_name    = "coldstart-bench-python"
  role             = aws_iam_role.lambda_role.arn
  handler          = "lambda_function.handler"
  runtime          = "python3.13"
  architectures    = ["arm64"]
  filename         = data.archive_file.python_zip.output_path
  source_code_hash = data.archive_file.python_zip.output_base64sha256
  memory_size      = 128
  timeout          = 30

  environment {
    variables = {
      COLD_START_SEED = var.cold_start_seed
    }
  }
}

# --- LLRT Lambda ---
# Requires running scripts/build-llrt.sh first to download the bootstrap binary

data "archive_file" "llrt_zip" {
  type        = "zip"
  source_dir  = "${path.module}/builds/llrt-package"
  output_path = "${path.module}/builds/llrt-handler.zip"
}

resource "aws_lambda_function" "llrt_handler" {
  function_name    = "coldstart-bench-llrt"
  role             = aws_iam_role.lambda_role.arn
  handler          = "index.handler"
  runtime          = "provided.al2023"
  architectures    = ["arm64"]
  filename         = data.archive_file.llrt_zip.output_path
  source_code_hash = data.archive_file.llrt_zip.output_base64sha256
  memory_size      = 128
  timeout          = 30

  environment {
    variables = {
      COLD_START_SEED = var.cold_start_seed
    }
  }
}

# --- C Lambda ---
# Requires running scripts/build-c.sh first to compile the bootstrap binary

data "archive_file" "c_zip" {
  type        = "zip"
  source_dir  = "${path.module}/builds/c-package"
  output_path = "${path.module}/builds/c-handler.zip"
}

resource "aws_lambda_function" "c_handler" {
  function_name    = "coldstart-bench-c"
  role             = aws_iam_role.lambda_role.arn
  handler          = "bootstrap"
  runtime          = "provided.al2023"
  architectures    = ["arm64"]
  filename         = data.archive_file.c_zip.output_path
  source_code_hash = data.archive_file.c_zip.output_base64sha256
  memory_size      = 128
  timeout          = 30

  environment {
    variables = {
      COLD_START_SEED = var.cold_start_seed
    }
  }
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
  architectures    = ["arm64"]
  filename         = data.archive_file.bench_zip.output_path
  source_code_hash = data.archive_file.bench_zip.output_base64sha256
  memory_size      = 256
  timeout          = 120

  environment {
    variables = {
      RUST_FUNCTION_NAME   = aws_lambda_function.rust_handler.function_name
      NODE_FUNCTION_NAME   = aws_lambda_function.node_handler.function_name
      LLRT_FUNCTION_NAME   = aws_lambda_function.llrt_handler.function_name
      PYTHON_FUNCTION_NAME = aws_lambda_function.python_handler.function_name
      C_FUNCTION_NAME      = aws_lambda_function.c_handler.function_name
    }
  }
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
          aws_lambda_function.node_handler.arn,
          aws_lambda_function.llrt_handler.arn,
          aws_lambda_function.python_handler.arn,
          aws_lambda_function.c_handler.arn
        ]
      }
    ]
  })
}

# --- API Gateway HTTP API ---

resource "aws_apigatewayv2_api" "bench_api" {
  name          = "coldstart-bench-api"
  protocol_type = "HTTP"

  cors_configuration {
    allow_origins = ["*"]
    allow_methods = ["POST", "OPTIONS"]
    allow_headers = ["content-type"]
    max_age       = 3600
  }
}

resource "aws_apigatewayv2_integration" "bench_integration" {
  api_id                 = aws_apigatewayv2_api.bench_api.id
  integration_type       = "AWS_PROXY"
  integration_uri        = aws_lambda_function.bench_orchestrator.invoke_arn
  payload_format_version = "2.0"
}

resource "aws_apigatewayv2_route" "bench_route" {
  api_id    = aws_apigatewayv2_api.bench_api.id
  route_key = "POST /bench"
  target    = "integrations/${aws_apigatewayv2_integration.bench_integration.id}"
}

resource "aws_apigatewayv2_stage" "default" {
  api_id      = aws_apigatewayv2_api.bench_api.id
  name        = "$default"
  auto_deploy = true
}

resource "aws_lambda_permission" "apigw_invoke" {
  statement_id  = "AllowAPIGatewayInvoke"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.bench_orchestrator.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.bench_api.execution_arn}/*/*"
}

# --- Outputs ---

output "bench_api_url" {
  value = "${aws_apigatewayv2_api.bench_api.api_endpoint}/bench"
}
