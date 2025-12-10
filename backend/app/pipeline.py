# app/pipeline.py
import json
import pandas as pd
from app.anomaly import detect_stage_alerts

GRAPH_PATH = "app/graph.json"

STAGE_ORDER = {
    "Research & Development": 0,
    "Manufacturing": 1,
    "Distribution": 2,
    "Sales": 3,
    "Post-Market": 4,
    "Other": 5,
}


def detect_stage(raw):
    s = str(raw).lower()

    if "research" in s or "trial" in s or "clinical" in s:
        return "Research & Development"
    if "manufactur" in s or "api" in s or "production" in s:
        return "Manufacturing"
    if "distrib" in s or "logistic" in s or "warehouse" in s:
        return "Distribution"
    if "sale" in s or "retail" in s:
        return "Sales"
    if "market" in s or "vigilance" in s or "recall" in s:
        return "Post-Market"
    return "Other"


def convert_file_to_graph(file_path: str):
    df = pd.read_excel(file_path)

    nodes = []
    edges = []

    # Auto node list
    for idx, row in df.iterrows():
        activity = row.get("Activity", row.get("Name", f"Node {idx}"))
        stage = detect_stage(row.get("Stage"))

        node_id = str(idx + 1)

        nodes.append({
            "id": node_id,
            "Activity": activity,
            "Stage": stage,
            "layer": STAGE_ORDER.get(stage, 5),
            "Supplier": row.get("Supplier"),
            "DelayDays": row.get("DelayDays", 0),
            "Complaints": row.get("Complaints", 0)
        })

        # Simple chain: row i → row i+1
        if idx < len(df) - 1:
            edges.append({
                "source": str(idx + 1),
                "target": str(idx + 2)
            })

    # Generate alerts
    alerts = detect_stage_alerts({"nodes": nodes, "edges": edges})

    data = {"nodes": nodes, "edges": edges, "alerts": alerts}

    with open(GRAPH_PATH, "w") as f:
        json.dump(data, f, indent=2)

    return data


def load_graph():
    try:
        with open(GRAPH_PATH, "r") as f:
            return json.load(f)
    except:
        return {"nodes": [], "edges": [], "alerts": []}
