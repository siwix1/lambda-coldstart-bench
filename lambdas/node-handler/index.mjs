export const handler = async (event) => {
  const start = performance.now();

  // Simulate minimal work — same as the Rust handler
  const timestamp = new Date().toISOString();
  const elapsed = Math.round((performance.now() - start) * 1000); // microseconds

  return {
    runtime: "nodejs",
    timestamp,
    processing_time_us: elapsed,
    message: "Hello from Node.js Lambda",
  };
};
