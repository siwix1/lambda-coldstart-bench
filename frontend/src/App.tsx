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
      Rust: data.cold_starts.rust.init_duration?.avg ?? 0,
      "Node.js": data.cold_starts.node.init_duration?.avg ?? 0,
    },
  ];

  const coldLatencyData = [
    {
      name: "Cold Start Total",
      Rust: data.cold_starts.rust.total_latency.avg,
      "Node.js": data.cold_starts.node.total_latency.avg,
    },
  ];

  const warmLatencyData = [
    {
      name: "Warm Start Total",
      Rust: data.warm_starts.rust.total_latency.avg,
      "Node.js": data.warm_starts.node.total_latency.avg,
    },
  ];

  const scatterData =
    data.cold_starts.rust.init_duration?.values.map((v, i) => ({
      index: i + 1,
      rust: v,
    })) ?? [];

  const nodeScatterData =
    data.cold_starts.node.init_duration?.values.map((v, i) => ({
      index: i + 1,
      node: v,
    })) ?? [];

  const speedup =
    data.cold_starts.node.init_duration && data.cold_starts.rust.init_duration
      ? (data.cold_starts.node.init_duration.avg / data.cold_starts.rust.init_duration.avg).toFixed(1)
      : "N/A";

  return (
    <div className="app">
      <header>
        <h1>Lambda Cold Start Benchmark</h1>
        <p className="subtitle">Rust vs Node.js</p>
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
          <div className="stat-label">Rust cold start faster</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{data.cold_starts.rust.init_duration?.avg ?? "—"}ms</div>
          <div className="stat-label">Rust avg init</div>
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
              <Bar dataKey="Rust" fill="#f7931a" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Node.js" fill="#68a063" radius={[4, 4, 0, 0]} />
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
              <Bar dataKey="Rust" fill="#f7931a" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Node.js" fill="#68a063" radius={[4, 4, 0, 0]} />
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
              <Bar dataKey="Rust" fill="#f7931a" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Node.js" fill="#68a063" radius={[4, 4, 0, 0]} />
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
              <Scatter name="Rust" data={scatterData} fill="#f7931a" dataKey="rust" />
              <Scatter name="Node.js" data={nodeScatterData} fill="#68a063" dataKey="node" />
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
