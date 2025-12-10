# tools/convert_pharma_to_graph.py
import pandas as pd
import json
import re
from pathlib import Path

# Column map candidates (look for the first matching column in dataframe)
COLUMN_CANDIDATES = {
    "id": ["id", "ID", "Id", "node", "Node"],
    "activity": ["activity", "Activity", "label", "Label", "Name", "name"],
    "stage": ["stage", "Stage", "process", "Process", "phase", "Phase", "Category", "category"],
    "description": ["description", "Description", "desc", "Desc"],
    "cost": ["cost", "Cost", "Cost (GHS)", "Cost_GHS", "expense"],
    "revenue": ["revenue", "Revenue", "Revenue (GHS)", "income"],
    "time": ["time", "Time", "Time (Days)", "Duration", "Days"],
    "region": ["region", "Region", "location", "Location", "area"]
}

# Stage detection fallback based on text
def detect_stage_text(s: str) -> str:
    if not s:
        return "Other"
    t = str(s).lower()
    if any(k in t for k in ["research", "trial", "preclinical", "clinical", "approval", "r&d"]):
        return "Research & Development"
    if any(k in t for k in ["manufactur", "production", "quality", "api", "factory", "packag"]):
        return "Manufacturing"
    if any(k in t for k in ["distrib", "logistic", "warehouse", "inventory", "freight", "transport"]):
        return "Distribution"
    if any(k in t for k in ["sale", "retail", "wholesale", "export", "marketing", "pricing"]):
        return "Sales"
    if any(k in t for k in ["post", "market", "pharmaco", "recall", "vigilance", "adverse"]):
        return "Post-Market"
    return "Other"

def find_column(df, candidates):
    for c in candidates:
        if c in df.columns:
            return c
    return None

def normalize_number(val):
    if pd.isna(val):
        return 0.0
    if isinstance(val, str):
        # remove commas and non-numeric characters (keep minus, dot)
        cleaned = re.sub(r"[^\d\.\-]", "", val)
        try:
            return float(cleaned) if cleaned != "" else 0.0
        except:
            return 0.0
    try:
        return float(val)
    except:
        return 0.0

def convert_file(uploaded_path: str, output_dir: str, verbose=True):
    p = Path(uploaded_path)
    outdir = Path(output_dir)
    outdir.mkdir(parents=True, exist_ok=True)

    # read csv / xlsx
    try:
        if str(p).lower().endswith((".xls", ".xlsx")):
            df = pd.read_excel(p, engine="openpyxl")
        else:
            # try csv
            df = pd.read_csv(p)
    except Exception as e:
        # try with engine hints
        if str(p).lower().endswith(".csv"):
            df = pd.read_csv(p, engine="python", encoding="utf-8", sep=None)
        else:
            raise

    # detect columns
    cols = {}
    for key, candidates in COLUMN_CANDIDATES.items():
        match = find_column(df, candidates)
        cols[key] = match

    nodes = []
    # ensure there's an id column — if not, create sequential ids
    id_col = cols.get("id")
    if id_col is None:
        # create synthetic ID
        df = df.reset_index().rename(columns={"index": "ID_auto"})
        id_col = "ID_auto"

    for i, row in df.iterrows():
        nid = row.get(id_col)
        # ensure string id
        nid_s = str(nid) if not pd.isna(nid) else f"node-{i+1}"

        activity = row.get(cols.get("activity")) if cols.get("activity") else None
        stage_raw = None
        if cols.get("stage"):
            stage_raw = row.get(cols.get("stage"))
        # if stage not present, try detect from activity or description
        if not stage_raw:
            cand = ""
            if activity:
                cand += " " + str(activity)
            if cols.get("description"):
                cand += " " + str(row.get(cols.get("description")))
            stage = detect_stage_text(cand)
        else:
            stage = detect_stage_text(stage_raw) if isinstance(stage_raw, str) else detect_stage_text(str(stage_raw))

        cost = normalize_number(row.get(cols.get("cost"))) if cols.get("cost") else 0.0
        revenue = normalize_number(row.get(cols.get("revenue"))) if cols.get("revenue") else 0.0
        timed = normalize_number(row.get(cols.get("time"))) if cols.get("time") else 0.0
        region = row.get(cols.get("region")) if cols.get("region") else None
        desc = row.get(cols.get("description")) if cols.get("description") else None

        node = {
            "id": str(nid_s),
            "label": str(activity) if activity and not pd.isna(activity) else f"node-{i+1}",
            "Activity": str(activity) if activity and not pd.isna(activity) else f"node-{i+1}",
            "Stage": stage,
            "description": str(desc) if desc and not pd.isna(desc) else "",
            "cost": float(cost),
            "revenue": float(revenue),
            "time": float(timed),
            "region": str(region) if region and not pd.isna(region) else None,
            "row_index": int(i)
        }
        nodes.append(node)

    # Build edges: prefer if dataset has explicit edges (columns like from/to), otherwise create stage-flow edges
    # look for obvious edge columns 'from','to','source','target'
    edge_cols = None
    for c in ["from", "From", "FROM", "source", "Source", "SRC", "src", "target", "to", "To", "TARGET"]:
        if c in df.columns:
            edge_cols = True
            break

    edges = []
    # if explicit edges exist, try to read them
    if edge_cols:
        # try to find best source/target column pair
        possible_sources = [c for c in df.columns if c.lower() in ("from", "source", "src", "origin")]
        possible_targets = [c for c in df.columns if c.lower() in ("to", "target", "dst", "destination")]
        if possible_sources and possible_targets:
            src_col = possible_sources[0]
            tgt_col = possible_targets[0]
            for _, r in df.iterrows():
                s = r.get(src_col)
                t = r.get(tgt_col)
                if pd.isna(s) or pd.isna(t):
                    continue
                edges.append({"source": str(s), "target": str(t), "label": "edge"})
    # else build edges by grouping per stage and linking sequence (simple pipeline)
    if not edges:
        # group nodes by stage in desired order
        order = [
            "Research & Development",
            "Manufacturing",
            "Distribution",
            "Sales",
            "Post-Market",
            "Other",
        ]
        # map stage -> nodes sorted by row_index
        bucket = {}
        for n in nodes:
            bucket.setdefault(n["Stage"], []).append(n)
        # ensure order present
        for st in bucket:
            bucket[st] = sorted(bucket[st], key=lambda x: x.get("row_index", 0))
        # create linear flow between layers based on order
        # connect last of layer i -> first of layer i+1
        for i in range(len(order) - 1):
            a = bucket.get(order[i], [])
            b = bucket.get(order[i + 1], [])
            if a and b:
                # link each node in a to each in b (or just last->first)
                # do last(a) -> first(b)
                edges.append({"source": a[-1]["id"], "target": b[0]["id"], "label": "process_flow"})
        # if still empty (single stage), create sequential edges inside same stage by row index
        if not edges:
            for st_nodes in bucket.values():
                for j in range(len(st_nodes) - 1):
                    edges.append({"source": st_nodes[j]["id"], "target": st_nodes[j + 1]["id"], "label": "seq"})
    # final write
    nodes_path = outdir / "nodes.json"
    edges_path = outdir / "edges.json"
    with open(nodes_path, "w", encoding="utf-8") as f:
        json.dump(nodes, f, indent=2)
    with open(edges_path, "w", encoding="utf-8") as f:
        json.dump(edges, f, indent=2)

    return {"nodes_count": len(nodes), "edges_count": len(edges), "nodes_path": str(nodes_path), "edges_path": str(edges_path)}
