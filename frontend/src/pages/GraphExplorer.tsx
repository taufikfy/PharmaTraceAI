// frontend/src/pages/GraphExplorer.tsx
import React, { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import axios from "axios";

const API = "http://localhost:8000";

type RawNode = any;
type RawEdge = any;

const MAIN_STAGES = [
  "Research & Development",
  "Manufacturing",
  "Distribution",
  "Sales",
  "Post-Market",
];

export default function GraphExplorer(): JSX.Element {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedStage, setSelectedStage] = useState<string | null>(null);
  const [stageData, setStageData] = useState<Record<string, any>>({});
  const [edgesData, setEdgesData] = useState<Array<any>>([]);
  const [alerts, setAlerts] = useState<any[]>([]);

  // ============================
  // 1. LOAD GRAPH + ALERTS
  // ============================
  useEffect(() => {
    (async () => {
      try {
        const [gRes, aRes] = await Promise.allSettled([
          axios.get(`${API}/api/graph`),
          axios.get(`${API}/api/alerts`),
        ]);

        let graphData: { nodes?: RawNode[]; edges?: RawEdge[] } = {
          nodes: [],
          edges: [],
        };

        if (gRes.status === "fulfilled" && gRes.value?.data) {
          graphData = gRes.value.data;
        } else {
          // fallback ke static file kalau backend belum jalan
          try {
            const resp = await fetch("/pharma_graph.json");
            if (resp.ok) {
              graphData = await resp.json();
            }
          } catch {
            graphData = { nodes: [], edges: [] };
          }
        }

        const rawNodes: RawNode[] = graphData.nodes ?? [];
        const rawEdges: RawEdge[] = graphData.edges ?? [];

        // ============================
        // 2. AGGREGATE NODES BY STAGE
        // ============================
        const stages: Record<string, any> = {};
        MAIN_STAGES.forEach((s) => {
          stages[s] = {
            id: s,
            label: s,
            cost: 0,
            revenue: 0,
            time: 0,
            activities: [] as any[],
          };
        });

        const detectStage = (val: string) => {
          if (!val) return "Other";
          const s = val.toLowerCase();
          if (s.includes("research") || s.includes("trial") || s.includes("clinical"))
            return "Research & Development";
          if (s.includes("manufactur") || s.includes("production") || s.includes("api"))
            return "Manufacturing";
          if (s.includes("distrib") || s.includes("logistic") || s.includes("warehouse"))
            return "Distribution";
          if (s.includes("sale") || s.includes("retail") || s.includes("wholesale"))
            return "Sales";
          if (s.includes("market") || s.includes("vigilance") || s.includes("recall"))
            return "Post-Market";
          return "Other";
        };

        // aggregate per stage
        rawNodes.forEach((n: any) => {
          const stageFromDataset = n.Stage;
          let stage: string | null = null;

          if (stageFromDataset && MAIN_STAGES.includes(stageFromDataset)) {
            stage = stageFromDataset;
          } else {
            const guessField = n.Activity ?? n.label ?? "";
            stage = detectStage(guessField);
          }

          if (!MAIN_STAGES.includes(stage)) return;

          const st = stages[stage];
          st.cost += Number(n.cost ?? 0);
          st.revenue += Number(n.revenue ?? 0);
          st.time += Number(n.time ?? 0);

          st.activities.push({
            id: n.id,
            activity: n.Activity ?? n.label ?? "",
            description: n.description ?? "",
            cost: Number(n.cost ?? 0),
            revenue: Number(n.revenue ?? 0),
            time: Number(n.time ?? 0),
          });
        });

        // ============================
        // 3. BUILD STAGE EDGES
        // ============================
        // Backend sudah kirim edges stage-level, tapi kalau kosong kita bikin default chain.
        let stageEdges: any[] = [];

        if (rawEdges && rawEdges.length > 0) {
          stageEdges = rawEdges.map((e: any) => ({
            from: e.from ?? e.source,
            to: e.to ?? e.target,
            weight: Number(e.weight ?? 1),
          }));
        } else {
          for (let i = 0; i < MAIN_STAGES.length - 1; i++) {
            stageEdges.push({
              from: MAIN_STAGES[i],
              to: MAIN_STAGES[i + 1],
              weight: 1,
            });
          }
        }

        // CUT illegal edge R&D → Post-Market (kalau suatu saat ada)
        stageEdges = stageEdges.filter(
          (e) =>
            !(
              e.from === "Research & Development" &&
              e.to === "Post-Market"
            )
        );

        setStageData(stages);
        setEdgesData(stageEdges);

        // Alerts dari backend
        if (aRes.status === "fulfilled" && Array.isArray(aRes.value?.data)) {
          setAlerts(aRes.value.data);
        } else {
          setAlerts([]);
        }

        setLoading(false);
      } catch (err) {
        console.error("Graph load error:", err);
        setLoading(false);
      }
    })();
  }, []);

  // ============================
  // 4. DRAW GRAPH (5 MAIN NODES)
  // ============================
  useEffect(() => {
    if (loading) return;
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const svg = d3.select(svgEl);
    svg.selectAll("*").remove();

    const width = Math.min(1200, svgEl.parentElement?.clientWidth ?? 1200);
    const height = 460;

    svg.attr("width", width).attr("height", height);

    const margin = { top: 60, right: 40, bottom: 40, left: 40 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const g = svg
      .append("g")
      .attr("class", "viewport")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // zoom / pan
    svg.call(
      d3
        .zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.6, 3])
        .on("zoom", (event) => {
          g.attr("transform", event.transform);
        })
    );

    // posisi fixed 5 stage
    const xScale = d3
      .scalePoint<string>()
      .domain(MAIN_STAGES)
      .range([60, innerW - 60]);

    const nodes = MAIN_STAGES.map((id) => {
      const sd = stageData[id] ?? {
        id,
        label: id,
        cost: 0,
        revenue: 0,
        time: 0,
        activities: [],
      };
      return {
        id,
        label: id,
        x: xScale(id) ?? 100,
        y: innerH / 2,
        ...sd,
      };
    });

    // edges
    const maxWeight =
      d3.max(edgesData, (d: any) => Number(d.weight ?? 1)) ?? 1;

    const linkGroup = g.append("g").attr("class", "links");
    const nodeGroup = g.append("g").attr("class", "nodes");

    linkGroup
      .selectAll("path")
      .data(edgesData)
      .join("path")
      .attr("fill", "none")
      .attr("stroke", "#c7d2fe")
      .attr("stroke-opacity", 0.9)
      .attr("stroke-width", (d: any) =>
        Math.max(6, (Number(d.weight ?? 1) / maxWeight) * 14)
      )
      .attr("d", (d: any) => {
        const s = nodes.find((n) => n.id === d.from)!;
        const t = nodes.find((n) => n.id === d.to)!;
        const midX = (s.x + t.x) / 2;
        const offset = 80;
        return `M${s.x},${s.y} C${midX},${s.y - offset} ${midX},${
          t.y - offset
        } ${t.x},${t.y}`;
      })
      .style("cursor", "pointer")
      .on("click", (_, d: any) => setSelectedStage(d.from));

    // alert set (untuk outline merah)
    const alertSet = new Set(
      (alerts || []).map((a: any) => a.stage ?? a.nodeId)
    );

    // nodes
    const stageNodes = nodeGroup
      .selectAll("g.stage-node")
      .data(nodes)
      .join("g")
      .attr("class", "stage-node")
      .attr("transform", (d: any) => `translate(${d.x},${d.y})`)
      .style("cursor", "pointer")
      .on("click", (_, d: any) => setSelectedStage(d.id));

    // circle
    stageNodes
      .append("circle")
      .attr("r", 48)
      .attr("fill", "#2563eb")
      .attr("stroke", (d: any) => (alertSet.has(d.id) ? "#ff4d4f" : "#0f172a"))
      .attr("stroke-width", (d: any) => (alertSet.has(d.id) ? 4 : 1));

    // LABEL STAGE (di bawah circle, teks hitam)
    stageNodes
      .append("text")
      .attr("y", 78)
      .attr("text-anchor", "middle")
      .style("fill", "#000")
      .style("font-size", 13)
      .style("font-weight", 700)
      .text((d: any) => d.label);

    // legend / instruction
    g.append("text")
      .attr("x", 0)
      .attr("y", -30)
      .style("font-size", 13)
      .style("fill", "#6b7280")
      .text(
        "Click a stage to inspect activities • Red outline = stage with alerts"
      );
  }, [loading, stageData, edgesData, alerts]);

  // ============================
  // 5. SIDEBAR INSPECTOR
  // ============================
  return (
    <div className="p-4 w-full h-full flex flex-col">
      <h1 className="text-xl font-bold mb-4">Supply Chain Graph Explorer</h1>

      <div style={{ display: "flex", gap: 12, flex: 1 }}>
        <div style={{ flex: 1 }}>
          <svg
            ref={svgRef}
            style={{
              width: "100%",
              height: 460,
              background: "#fff",
              borderRadius: 8,
              border: "1px solid #e5e7eb",
            }}
          />
        </div>

        <aside style={{ width: 360 }}>
          <div
            style={{
              background: "#fff",
              borderRadius: 8,
              border: "1px solid #e5e7eb",
              padding: 12,
              height: 520,
              display: "flex",
              flexDirection: "column",
            }}
          >
            <h3 style={{ marginTop: 0 }}>Inspector</h3>

            {!selectedStage && (
              <div style={{ color: "#6b7280", fontSize: 13 }}>
                Click a stage on the graph to inspect aggregated activities.
              </div>
            )}

            {selectedStage &&
              (() => {
                const st: any =
                  stageData[selectedStage] ?? {
                    label: selectedStage,
                    cost: 0,
                    revenue: 0,
                    time: 0,
                    activities: [],
                  };
                const activities: any[] = st.activities ?? [];

                return (
                  <>
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: 16,
                        marginTop: 8,
                        marginBottom: 2,
                      }}
                    >
                      {st.label}
                    </div>

                    <div
                      style={{
                        fontSize: 13,
                        color: "#6b7280",
                        marginBottom: 8,
                      }}
                    >
                      Cost: {(Number(st.cost) || 0).toLocaleString()} • Revenue:{" "}
                      {(Number(st.revenue) || 0).toLocaleString()}
                    </div>

                    <div style={{ fontSize: 13, marginBottom: 4 }}>
                      <strong>Activities</strong>
                    </div>

                    <div style={{ flex: 1, overflow: "auto" }}>
                      <ul style={{ paddingLeft: 18, margin: 0 }}>
                        {activities.length === 0 && (
                          <li style={{ color: "#6b7280", fontSize: 12 }}>
                            No activity details
                          </li>
                        )}

                        {activities.map((a, idx) => (
                          <li key={idx} style={{ marginBottom: 8 }}>
                            <div style={{ fontWeight: 600, fontSize: 13 }}>
                              {a.activity}
                            </div>

                            {a.description && (
                              <div
                                style={{
                                  fontSize: 12,
                                  color: "#6b7280",
                                  marginTop: 2,
                                }}
                              >
                                {a.description}
                              </div>
                            )}

                            <div
                              style={{
                                fontSize: 12,
                                color: "#6b7280",
                                marginTop: 2,
                              }}
                            >
                              Cost: {(Number(a.cost) || 0).toLocaleString()} •
                              Rev: {(Number(a.revenue) || 0).toLocaleString()}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      onClick={() => setSelectedStage(null)}
                      style={{
                        marginTop: 8,
                        alignSelf: "flex-start",
                        padding: "6px 10px",
                        borderRadius: 6,
                        border: "1px solid #d1d5db",
                        background: "#f9fafb",
                        fontSize: 12,
                      }}
                    >
                      Close
                    </button>
                  </>
                );
              })()}
          </div>
        </aside>
      </div>
    </div>
  );
}
