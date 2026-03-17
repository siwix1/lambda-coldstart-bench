use chrono::Utc;
use lambda_runtime::{service_fn, Error, LambdaEvent};
use serde::{Deserialize, Serialize};
use std::time::Instant;

#[derive(Deserialize, Default)]
struct Request {}

#[derive(Serialize)]
struct Response {
    runtime: String,
    timestamp: String,
    processing_time_us: u128,
    message: String,
}

async fn handler(_event: LambdaEvent<Request>) -> Result<Response, Error> {
    let start = Instant::now();

    // Simulate minimal work — same as the Node.js handler
    let timestamp = Utc::now().to_rfc3339();
    let elapsed = start.elapsed().as_micros();

    Ok(Response {
        runtime: "rust".to_string(),
        timestamp,
        processing_time_us: elapsed,
        message: "Hello from Rust Lambda".to_string(),
    })
}

#[tokio::main]
async fn main() -> Result<(), Error> {
    lambda_runtime::run(service_fn(handler)).await
}
