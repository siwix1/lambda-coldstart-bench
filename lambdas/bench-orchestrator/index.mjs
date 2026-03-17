import {
  LambdaClient,
  InvokeCommand,
  UpdateFunctionConfigurationCommand,
  GetFunctionConfigurationCommand,
} from "@aws-sdk/client-lambda";

const lambda = new LambdaClient();
const { RUST_FUNCTION_NAME, NODE_FUNCTION_NAME } = process.env;

async function forceColdStart(functionName) {
  // Update an env var to force Lambda to create a new execution environment
  const seed = Date.now().toString();
  await lambda.send(
    new UpdateFunctionConfigurationCommand({
      FunctionName: functionName,
      Environment: {
        Variables: { COLD_START_SEED: seed },
      },
    })
  );

  // Wait for the update to propagate
  let state = "InProgress";
  while (state !== "Active") {
    await new Promise((r) => setTimeout(r, 1000));
    const config = await lambda.send(
      new GetFunctionConfigurationCommand({ FunctionName: functionName })
    );
    state = config.State;
  }
}

async function invokeAndMeasure(functionName) {
  const start = performance.now();
  const result = await lambda.send(
    new InvokeCommand({
      FunctionName: functionName,
      Payload: JSON.stringify({}),
      LogType: "Tail",
    })
  );
  const totalLatency = performance.now() - start;

  const payload = JSON.parse(Buffer.from(result.Payload).toString());

  // Parse init duration from log tail
  const logTail = Buffer.from(result.LogResult, "base64").toString();
  const initMatch = logTail.match(/Init Duration:\s*([\d.]+)\s*ms/);
  const initDuration = initMatch ? parseFloat(initMatch[1]) : null;

  return {
    ...payload,
    total_latency_ms: Math.round(totalLatency * 100) / 100,
    init_duration_ms: initDuration,
    is_cold_start: initDuration !== null,
  };
}

export const handler = async (event) => {
  const iterations = event.iterations || 5;
  const results = { rust: [], node: [] };

  for (let i = 0; i < iterations; i++) {
    // Force cold starts
    await Promise.all([
      forceColdStart(RUST_FUNCTION_NAME),
      forceColdStart(NODE_FUNCTION_NAME),
    ]);

    // Small buffer after config update
    await new Promise((r) => setTimeout(r, 500));

    // Invoke both in parallel
    const [rustResult, nodeResult] = await Promise.all([
      invokeAndMeasure(RUST_FUNCTION_NAME),
      invokeAndMeasure(NODE_FUNCTION_NAME),
    ]);

    results.rust.push(rustResult);
    results.node.push(nodeResult);
  }

  // Also do warm invocations
  const warmResults = { rust: [], node: [] };
  for (let i = 0; i < iterations; i++) {
    const [rustResult, nodeResult] = await Promise.all([
      invokeAndMeasure(RUST_FUNCTION_NAME),
      invokeAndMeasure(NODE_FUNCTION_NAME),
    ]);
    warmResults.rust.push(rustResult);
    warmResults.node.push(nodeResult);
  }

  const summarize = (arr, key) => {
    const values = arr.map((r) => r[key]).filter((v) => v !== null);
    if (values.length === 0) return null;
    values.sort((a, b) => a - b);
    return {
      min: values[0],
      max: values[values.length - 1],
      avg: Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 100) / 100,
      median: values[Math.floor(values.length / 2)],
      values,
    };
  };

  return {
    iterations,
    cold_starts: {
      rust: {
        init_duration: summarize(results.rust, "init_duration_ms"),
        total_latency: summarize(results.rust, "total_latency_ms"),
        raw: results.rust,
      },
      node: {
        init_duration: summarize(results.node, "init_duration_ms"),
        total_latency: summarize(results.node, "total_latency_ms"),
        raw: results.node,
      },
    },
    warm_starts: {
      rust: {
        total_latency: summarize(warmResults.rust, "total_latency_ms"),
        raw: warmResults.rust,
      },
      node: {
        total_latency: summarize(warmResults.node, "total_latency_ms"),
        raw: warmResults.node,
      },
    },
  };
};
