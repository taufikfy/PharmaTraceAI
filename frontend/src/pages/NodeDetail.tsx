import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";

export default function NodeDetail() {
  const { id } = useParams();
  const [node, setNode] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;

    axios
      .get(`http://localhost:8000/api/node/${id}`)
      .then((res) => {
        setNode(res.data || null);
      })
      .catch((err) => {
        console.error("Node detail error:", err);
        setNode(null);
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="text-slate-400">Loading...</div>;

  if (!node)
    return <div className="text-red-500">Node not found or no data.</div>;

  return (
    <div className="p-5">
      <h1 className="text-xl font-bold mb-3">{node.label || id}</h1>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
        <div className="p-4 bg-white shadow rounded">
          <h2 className="font-semibold mb-2">Node Information</h2>
          <p><b>ID:</b> {node.id}</p>
          <p><b>Type:</b> {node.type || "-"}</p>
          <p><b>Stock:</b> {node.stock ?? "-"}</p>
          <p><b>Location:</b> {node.location ?? "-"}</p>
        </div>

        <div className="p-4 bg-white shadow rounded">
          <h2 className="font-semibold mb-2">Analytics</h2>
          <p><b>Incoming Edges:</b> {node.incoming ?? 0}</p>
          <p><b>Outgoing Edges:</b> {node.outgoing ?? 0}</p>
          <p><b>Total Risk Score:</b> {node.riskScore ?? 0}</p>
        </div>
      </div>
    </div>
  );
}
