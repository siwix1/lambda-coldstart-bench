export interface InvocationResult {
  runtime: string;
  timestamp: string;
  processing_time_us: number;
  message: string;
  total_latency_ms: number;
  init_duration_ms: number | null;
  is_cold_start: boolean;
}

export interface Summary {
  min: number;
  max: number;
  avg: number;
  median: number;
  values: number[];
}

export interface RuntimeResults {
  init_duration?: Summary | null;
  total_latency: Summary;
  raw: InvocationResult[];
}

export interface BenchmarkResult {
  iterations: number;
  cold_starts: {
    rust: RuntimeResults;
    node: RuntimeResults;
    llrt: RuntimeResults;
    python: RuntimeResults;
    c: RuntimeResults;
  };
  warm_starts: {
    rust: RuntimeResults;
    node: RuntimeResults;
    llrt: RuntimeResults;
    python: RuntimeResults;
    c: RuntimeResults;
  };
}
