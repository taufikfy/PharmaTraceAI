import React, { useEffect, useState } from "react";
import MetricCard from "../components/MetricCard";
import axios from "axios";

const API = "http://localhost:8000";

export default function Dashboard() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios
      .get(`${API}/api/metrics`)
      .then((res) => setData(res.data))
      .catch((err) => {
        console.error("Metrics error:", err);
        setData({ nodes: 0, edges: 0, alerts: 0, recent_alerts: [] });
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return <div className="text-slate-400">Loading dashboard...</div>;
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Dashboard</h1>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <MetricCard title="Total Nodes" value={data.nodes.toString()} />
        <MetricCard title="Total Edges" value={data.edges.toString()} />
        <MetricCard title="Active Alerts" value={data.alerts.toString()} />
      </section>

      <section className="bg-white rounded shadow p-4">
        <h2 className="font-semibold mb-3">Recent Alerts</h2>

        {data.recent_alerts.length === 0 && (
          <div className="text-sm text-slate-400">No alerts.</div>
        )}

        {data.recent_alerts.map((a: any, i: number) => (
          <div
            key={i}
            className="border border-red-200 bg-red-50 p-3 rounded mb-2"
          >
            <div className="font-bold text-red-600">
              {a.stage ?? a.nodeId}
            </div>
            <div className="text-sm">{a.reason}</div>
            <div className="text-[11px] text-slate-500">
              Score: {Math.round((a.score ?? 0) * 100)}%
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
