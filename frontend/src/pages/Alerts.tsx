// src/pages/Alerts.tsx
import React, { useEffect, useState } from "react";
import axios from "axios";

const API = "http://localhost:8000";

interface AlertItem {
  id: string;
  stage?: string;
  nodeId?: string;
  message: string;
  severity: string;
  score?: number;
  timestamp: string;
}

export default function Alerts() {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAlerts = async () => {
    try {
      const res = await axios.get(`${API}/api/alerts`);

      const raw = Array.isArray(res.data)
        ? res.data
        : res.data?.alerts ?? [];

      const mapped: AlertItem[] = raw.map((a: any, idx: number) => {
        const severity =
          (a.severity ||
            a.level ||
            (typeof a.score === "number"
              ? a.score >= 0.8
                ? "high"
                : a.score >= 0.5
                ? "medium"
                : "low"
              : "low")
          ).toLowerCase();

        return {
          id: a.id ?? `${a.stage || a.nodeId || "alert"}-${idx + 1}`,
          stage: a.stage,
          nodeId: a.nodeId,
          message: a.message ?? a.reason ?? "Anomaly detected in supply chain",
          severity,
          score: a.score,
          timestamp: a.timestamp ?? new Date().toISOString(),
        };
      });

      setAlerts(mapped);
    } catch (err) {
      console.error("Failed to load alerts:", err);
      setAlerts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAlerts();
    const interval = setInterval(loadAlerts, 10_000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Alerts</h1>

      {loading ? (
        <div className="text-sm text-gray-500">Loading alerts...</div>
      ) : alerts.length === 0 ? (
        <div className="text-sm text-gray-500 bg-white p-4 shadow rounded">
          No alerts detected.
        </div>
      ) : (
        <div className="bg-white shadow rounded p-4">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left border-b">
                <th className="p-2">ID / Stage</th>
                <th className="p-2">Message</th>
                <th className="p-2">Severity</th>
                <th className="p-2">Time</th>
              </tr>
            </thead>
            <tbody>
              {alerts.map((a) => (
                <tr key={a.id} className="border-b hover:bg-gray-50">
                  <td className="p-2">
                    {a.stage || a.nodeId || a.id}
                  </td>
                  <td className="p-2">
                    <div>{a.message}</div>
                    {typeof a.score === "number" && (
                      <div className="text-xs text-slate-500">
                        Score: {Math.round(a.score * 100)}%
                      </div>
                    )}
                  </td>
                  <td className="p-2">
                    <span
                      className={`px-2 py-1 rounded text-white ${
                        a.severity === "high"
                          ? "bg-red-500"
                          : a.severity === "medium"
                          ? "bg-yellow-500"
                          : "bg-emerald-600"
                      }`}
                    >
                      {a.severity}
                    </span>
                  </td>
                  <td className="p-2 text-xs text-slate-500">
                    {new Date(a.timestamp).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
