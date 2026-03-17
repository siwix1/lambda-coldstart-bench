import {
  LambdaClient,
  InvokeCommand,
  UpdateFunctionConfigurationCommand,
  GetFunctionConfigurationCommand,
} from "@aws-sdk/client-lambda";

const lambda = new LambdaClient();
const {
  RUST_FUNCTION_NAME,
  NODE_FUNCTION_NAME,
  LLRT_FUNCTION_NAME,
  PYTHON_FUNCTION_NAME,
  C_FUNCTION_NAME,
} = process.env;

const RUNTIMES = [
  { key: "rust", functionName: RUST_FUNCTION_NAME },
  { key: "node", functionName: NODE_FUNCTION_NAME },
  { key: "llrt", functionName: LLRT_FUNCTION_NAME },
  { key: "python", functionName: PYTHON_FUNCTION_NAME },
  { key: "c", functionName: C_FUNCTION_NAME },
];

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
  const results = {};
  const warmResults = {};

  for (const rt of RUNTIMES) {
    results[rt.key] = [];
    warmResults[rt.key] = [];
  }

  for (let i = 0; i < iterations; i++) {
    // Force cold starts for all runtimes in parallel
    await Promise.all(RUNTIMES.map((rt) => forceColdStart(rt.functionName)));

    // Small buffer after config update
    await new Promise((r) => setTimeout(r, 500));

    // Invoke all in parallel
    const invocations = await Promise.all(
      RUNTIMES.map((rt) => invokeAndMeasure(rt.functionName))
    );

    for (let j = 0; j < RUNTIMES.length; j++) {
      results[RUNTIMES[j].key].push(invocations[j]);
    }
  }

  // Also do warm invocations
  for (let i = 0; i < iterations; i++) {
    const invocations = await Promise.all(
      RUNTIMES.map((rt) => invokeAndMeasure(rt.functionName))
    );

    for (let j = 0; j < RUNTIMES.length; j++) {
      warmResults[RUNTIMES[j].key].push(invocations[j]);
    }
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

  const cold_starts = {};
  const warm_starts = {};

  for (const rt of RUNTIMES) {
    cold_starts[rt.key] = {
      init_duration: summarize(results[rt.key], "init_duration_ms"),
      total_latency: summarize(results[rt.key], "total_latency_ms"),
      raw: results[rt.key],
    };
    warm_starts[rt.key] = {
      total_latency: summarize(warmResults[rt.key], "total_latency_ms"),
      raw: warmResults[rt.key],
    };
  }

  return {
    iterations,
    cold_starts,
    warm_starts,
  };
};
