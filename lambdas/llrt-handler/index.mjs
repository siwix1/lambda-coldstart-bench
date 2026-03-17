export const handler = async (event) => {
  const start = performance.now();

  // Simulate minimal work — same as the other handlers
  const timestamp = new Date().toISOString();
  const elapsed = Math.round((performance.now() - start) * 1000); // microseconds

  return {
    runtime: "llrt",
    timestamp,
    processing_time_us: elapsed,
    message: "Hello from LLRT Lambda",
  };
};
