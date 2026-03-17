import { useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ScatterChart,
  Scatter,
} from "recharts";
import type { BenchmarkResult } from "./types";
import "./App.css";

const COLORS = {
  C: "#e44d26",
  Rust: "#f7931a",
  "Node.js": "#68a063",
  LLRT: "#3b82f6",
  Python: "#fbbf24",
};

const DEMO_DATA: BenchmarkResult = {
  iterations: 5,
  cold_starts: {
    rust: {
      init_duration: { min: 12, max: 18, avg: 14.5, median: 14, values: [12, 13, 14, 16, 18] },
      total_latency: { min: 45, max: 62, avg: 52.3, median: 51, values: [45, 48, 51, 56, 62] },
      raw: [],
    },
    node: {
      init_duration: { min: 145, max: 210, avg: 172.4, median: 168, values: [145, 155, 168, 184, 210] },
      total_latency: { min: 180, max: 255, avg: 212.8, median: 208, values: [180, 195, 208, 230, 255] },
      raw: [],
    },
    llrt: {
      init_duration: { min: 28, max: 42, avg: 34.2, median: 33, values: [28, 30, 33, 38, 42] },
      total_latency: { min: 60, max: 85, avg: 71.4, median: 70, values: [60, 65, 70, 77, 85] },
      raw: [],
    },
    python: {
      init_duration: { min: 95, max: 140, avg: 115.6, median: 112, values: [95, 105, 112, 126, 140] },
      total_latency: { min: 130, max: 185, avg: 155.2, median: 152, values: [130, 142, 152, 167, 185] },
      raw: [],
    },
    c: {
      init_duration: { min: 5, max: 9, avg: 6.8, median: 7, values: [5, 6, 7, 8, 9] },
      total_latency: { min: 38, max: 52, avg: 44.2, median: 43, values: [38, 41, 43, 47, 52] },
      raw: [],
    },
  },
  warm_starts: {
    rust: {
      total_latency: { min: 2, max: 5, avg: 3.2, median: 3, values: [2, 3, 3, 4, 5] },
      raw: [],
    },
    node: {
      total_latency: { min: 3, max: 8, avg: 5.1, median: 5, values: [3, 4, 5, 6, 8] },
      raw: [],
    },
    llrt: {
      total_latency: { min: 2, max: 6, avg: 3.8, median: 4, values: [2, 3, 4, 5, 6] },
      raw: [],
    },
    python: {
      total_latency: { min: 4, max: 10, avg: 6.4, median: 6, values: [4, 5, 6, 7, 10] },
      raw: [],
    },
    c: {
      total_latency: { min: 1, max: 4, avg: 2.4, median: 2, values: [1, 2, 2, 3, 4] },
      raw: [],
    },
  },
};

function App() {
  const [benchUrl, setBenchUrl] = useState("");
  const [iterations, setIterations] = useState(5);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<BenchmarkResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const data = result ?? DEMO_DATA;
  const isDemo = result === null;

  const runBenchmark = async () => {
    if (!benchUrl) {
      setError("Please enter the orchestrator Lambda URL");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(benchUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ iterations }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      setResult(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  };

  const coldInitData = [
    {
      name: "Cold Start Init",
      C: data.cold_starts.c.init_duration?.avg ?? 0,
      Rust: data.cold_starts.rust.init_duration?.avg ?? 0,
      "Node.js": data.cold_starts.node.init_duration?.avg ?? 0,
      LLRT: data.cold_starts.llrt.init_duration?.avg ?? 0,
      Python: data.cold_starts.python.init_duration?.avg ?? 0,
    },
  ];

  const coldLatencyData = [
    {
      name: "Cold Start Total",
      C: data.cold_starts.c.total_latency.avg,
      Rust: data.cold_starts.rust.total_latency.avg,
      "Node.js": data.cold_starts.node.total_latency.avg,
      LLRT: data.cold_starts.llrt.total_latency.avg,
      Python: data.cold_starts.python.total_latency.avg,
    },
  ];

  const warmLatencyData = [
    {
      name: "Warm Start Total",
      C: data.warm_starts.c.total_latency.avg,
      Rust: data.warm_starts.rust.total_latency.avg,
      "Node.js": data.warm_starts.node.total_latency.avg,
      LLRT: data.warm_starts.llrt.total_latency.avg,
      Python: data.warm_starts.python.total_latency.avg,
    },
  ];

  const runtimeScatterData = {
    c: data.cold_starts.c.init_duration?.values.map((v, i) => ({ index: i + 1, value: v })) ?? [],
    rust: data.cold_starts.rust.init_duration?.values.map((v, i) => ({ index: i + 1, value: v })) ?? [],
    node: data.cold_starts.node.init_duration?.values.map((v, i) => ({ index: i + 1, value: v })) ?? [],
    llrt: data.cold_starts.llrt.init_duration?.values.map((v, i) => ({ index: i + 1, value: v })) ?? [],
    python: data.cold_starts.python.init_duration?.values.map((v, i) => ({ index: i + 1, value: v })) ?? [],
  };

  // Find fastest and slowest runtimes by cold start init
  const initAvgs = [
    { name: "C", avg: data.cold_starts.c.init_duration?.avg },
    { name: "Rust", avg: data.cold_starts.rust.init_duration?.avg },
    { name: "Node.js", avg: data.cold_starts.node.init_duration?.avg },
    { name: "LLRT", avg: data.cold_starts.llrt.init_duration?.avg },
    { name: "Python", avg: data.cold_starts.python.init_duration?.avg },
  ].filter((r) => r.avg != null) as { name: string; avg: number }[];

  initAvgs.sort((a, b) => a.avg - b.avg);
  const fastest = initAvgs[0];
  const slowest = initAvgs[initAvgs.length - 1];
  const speedup = fastest && slowest ? (slowest.avg / fastest.avg).toFixed(1) : "N/A";

  return (
    <div className="app">
      <header>
        <h1>Lambda Cold Start Benchmark</h1>
        <p className="subtitle">C vs Rust vs Node.js vs LLRT vs Python</p>
      </header>

      <section className="controls">
        <input
          type="text"
          placeholder="Orchestrator Lambda URL"
          value={benchUrl}
          onChange={(e) => setBenchUrl(e.target.value)}
        />
        <label>
          Iterations:
          <input
            type="number"
            min={1}
            max={20}
            value={iterations}
            onChange={(e) => setIterations(Number(e.target.value))}
          />
        </label>
        <button onClick={runBenchmark} disabled={loading}>
          {loading ? "Running..." : "Run Benchmark"}
        </button>
        {error && <p className="error">{error}</p>}
      </section>

      {isDemo && (
        <div className="demo-banner">
          Showing demo data — enter your orchestrator URL and run a benchmark for real results
        </div>
      )}

      <div className="stats-row">
        <div className="stat-card highlight">
          <div className="stat-value">{speedup}x</div>
          <div className="stat-label">{fastest?.name ?? "—"} faster than {slowest?.name ?? "—"}</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{data.cold_starts.c.init_duration?.avg ?? "—"}ms</div>
          <div className="stat-label">C avg init</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{data.cold_starts.rust.init_duration?.avg ?? "—"}ms</div>
          <div className="stat-label">Rust avg init</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{data.cold_starts.llrt.init_duration?.avg ?? "—"}ms</div>
          <div className="stat-label">LLRT avg init</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{data.cold_starts.python.init_duration?.avg ?? "—"}ms</div>
          <div className="stat-label">Python avg init</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{data.cold_starts.node.init_duration?.avg ?? "—"}ms</div>
          <div className="stat-label">Node.js avg init</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{data.iterations}</div>
          <div className="stat-label">Iterations</div>
        </div>
      </div>

      <div className="charts-grid">
        <div className="chart-card">
          <h3>Cold Start — Init Duration (avg ms)</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={coldInitData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#333" />
              <XAxis dataKey="name" stroke="#888" />
              <YAxis stroke="#888" />
              <Tooltip contentStyle={{ background: "#1a1a2e", border: "1px solid #333" }} />
              <Legend />
              <Bar dataKey="C" fill={COLORS.C} radius={[4, 4, 0, 0]} />
              <Bar dataKey="Rust" fill={COLORS.Rust} radius={[4, 4, 0, 0]} />
              <Bar dataKey="Node.js" fill={COLORS["Node.js"]} radius={[4, 4, 0, 0]} />
              <Bar dataKey="LLRT" fill={COLORS.LLRT} radius={[4, 4, 0, 0]} />
              <Bar dataKey="Python" fill={COLORS.Python} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-card">
          <h3>Cold Start — Total Latency (avg ms)</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={coldLatencyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#333" />
              <XAxis dataKey="name" stroke="#888" />
              <YAxis stroke="#888" />
              <Tooltip contentStyle={{ background: "#1a1a2e", border: "1px solid #333" }} />
              <Legend />
              <Bar dataKey="C" fill={COLORS.C} radius={[4, 4, 0, 0]} />
              <Bar dataKey="Rust" fill={COLORS.Rust} radius={[4, 4, 0, 0]} />
              <Bar dataKey="Node.js" fill={COLORS["Node.js"]} radius={[4, 4, 0, 0]} />
              <Bar dataKey="LLRT" fill={COLORS.LLRT} radius={[4, 4, 0, 0]} />
              <Bar dataKey="Python" fill={COLORS.Python} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-card">
          <h3>Warm Start — Total Latency (avg ms)</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={warmLatencyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#333" />
              <XAxis dataKey="name" stroke="#888" />
              <YAxis stroke="#888" />
              <Tooltip contentStyle={{ background: "#1a1a2e", border: "1px solid #333" }} />
              <Legend />
              <Bar dataKey="C" fill={COLORS.C} radius={[4, 4, 0, 0]} />
              <Bar dataKey="Rust" fill={COLORS.Rust} radius={[4, 4, 0, 0]} />
              <Bar dataKey="Node.js" fill={COLORS["Node.js"]} radius={[4, 4, 0, 0]} />
              <Bar dataKey="LLRT" fill={COLORS.LLRT} radius={[4, 4, 0, 0]} />
              <Bar dataKey="Python" fill={COLORS.Python} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-card">
          <h3>Cold Start Init — Per Iteration (ms)</h3>
          <ResponsiveContainer width="100%" height={300}>
            <ScatterChart>
              <CartesianGrid strokeDasharray="3 3" stroke="#333" />
              <XAxis dataKey="index" name="Iteration" stroke="#888" />
              <YAxis name="Init Duration (ms)" stroke="#888" />
              <Tooltip contentStyle={{ background: "#1a1a2e", border: "1px solid #333" }} />
              <Legend />
              <Scatter name="C" data={runtimeScatterData.c} fill={COLORS.C} dataKey="value" />
              <Scatter name="Rust" data={runtimeScatterData.rust} fill={COLORS.Rust} dataKey="value" />
              <Scatter name="Node.js" data={runtimeScatterData.node} fill={COLORS["Node.js"]} dataKey="value" />
              <Scatter name="LLRT" data={runtimeScatterData.llrt} fill={COLORS.LLRT} dataKey="value" />
              <Scatter name="Python" data={runtimeScatterData.python} fill={COLORS.Python} dataKey="value" />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </div>

      <section className="raw-data">
        <details>
          <summary>Raw Data (JSON)</summary>
          <pre>{JSON.stringify(data, null, 2)}</pre>
        </details>
      </section>
    </div>
  );
}

export default App;
