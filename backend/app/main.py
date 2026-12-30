# backend/app/main.py
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import csv
import io
import json
import os
import re
from datetime import datetime, timezone

from app.anomaly import detect_stage_alerts

app = FastAPI(title="PharmaTrace AI API")

# ===========================
# CORS
# ===========================
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ===========================
# PATH DATA (Vercel read-only safe)
# ===========================
BUNDLED_DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")
IS_VERCEL = bool(os.getenv("VERCEL"))
WRITABLE_DATA_DIR = "/tmp/pharmatrace_data" if IS_VERCEL else BUNDLED_DATA_DIR
os.makedirs(WRITABLE_DATA_DIR, exist_ok=True)

MAIN_STAGES = [
    "Research & Development",
    "Manufacturing",
    "Distribution",
    "Sales",
    "Post-Market",
]


# ===========================
# UTIL
# ===========================
def _resolve_read_path(filename: str) -> str:
    writable_path = os.path.join(WRITABLE_DATA_DIR, filename)
    if os.path.exists(writable_path):
        return writable_path
    return os.path.join(BUNDLED_DATA_DIR, filename)


def _resolve_write_path(filename: str) -> str:
    os.makedirs(WRITABLE_DATA_DIR, exist_ok=True)
    return os.path.join(WRITABLE_DATA_DIR, filename)


def load_json(filename: str):
    path = _resolve_read_path(filename)
    if not os.path.exists(path):
        return []
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return []


def build_graph_from_files() -> dict:
    raw_nodes = load_json("nodes.json") or []
    raw_edges = load_json("edges.json") or []
    return {"nodes": raw_nodes, "edges": raw_edges}


# ===========================
# HELPER: PARSE ANGKA ROBUST
# ===========================
def parse_number(value) -> float:
    if value is None:
        return 0.0

    if isinstance(value, (int, float)):
        try:
            f = float(value)
            return 0.0 if f != f else f  # guard NaN
        except Exception:
            return 0.0

    s = str(value).strip()
    if s == "" or s.lower() == "nan":
        return 0.0

    cleaned = re.sub(r"[^0-9,\.\-]", "", s)
    if cleaned in ("", "-", "--"):
        return 0.0

    if "," in cleaned and "." not in cleaned:
        cleaned = cleaned.replace(",", "")
    elif "." in cleaned and "," not in cleaned:
        parts = cleaned.split(".")
        if len(parts) > 2:
            cleaned = "".join(parts[:-1]) + "." + parts[-1]
    elif "," in cleaned and "." in cleaned:
        last_comma = cleaned.rfind(",")
        last_dot = cleaned.rfind(".")
        if last_comma > last_dot:
            cleaned = cleaned.replace(".", "")
            idx = cleaned.rfind(",")
            cleaned = cleaned[:idx] + "." + cleaned[idx + 1:]
            cleaned = cleaned.replace(",", "")
        else:
            cleaned = cleaned.replace(",", "")

    try:
        return float(cleaned)
    except Exception:
        return 0.0


def _is_empty(val) -> bool:
    if val is None:
        return True
    s = str(val).strip()
    return s == "" or s.lower() == "nan"


def _parse_tabular_rows(raw_bytes: bytes, ext: str) -> list[dict]:
    if ext == ".csv":
        text = raw_bytes.decode("utf-8-sig", errors="replace")
        reader = csv.DictReader(io.StringIO(text))
        return [dict(row) for row in reader if any(not _is_empty(v) for v in row.values())]

    if ext == ".xlsx":
        try:
            import openpyxl
        except ImportError as exc:
            raise HTTPException(
                status_code=500,
                detail="Parser XLSX (openpyxl) tidak tersedia di server.",
            ) from exc

        wb = openpyxl.load_workbook(io.BytesIO(raw_bytes), read_only=True, data_only=True)
        ws = wb.active
        rows_iter = ws.iter_rows(values_only=True)
        headers_raw = next(rows_iter, None)
        if not headers_raw:
            return []
        headers = [str(h).strip() if h is not None else f"col_{i}" for i, h in enumerate(headers_raw)]
        records: list[dict] = []
        for values in rows_iter:
            if not values or all(_is_empty(v) for v in values):
                continue
            row_dict = {
                headers[i]: values[i] if i < len(values) else None
                for i in range(len(headers))
            }
            records.append(row_dict)
        wb.close()
        return records

    # Legacy .xls fallback if pandas is installed locally
    try:
        import pandas as pd  # type: ignore

        df = pd.read_excel(io.BytesIO(raw_bytes))
        return df.to_dict(orient="records")
    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail="Format .xls lama tidak didukung di mode cloud. Silakan simpan ulang sebagai .xlsx atau .csv.",
        ) from exc


# ===========================
# /api/health
# ===========================
@app.get("/api/health")
def health_check():
    raw_nodes = load_json("nodes.json") or []
    return {"ok": True, "nodes": len(raw_nodes), "serverless": IS_VERCEL}


# ===========================
# /api/upload  (Excel + CSV)
# ===========================
@app.post("/api/upload")
async def upload_dataset(file: UploadFile = File(...)):
    filename = file.filename or ""
    ext = os.path.splitext(filename)[1].lower()

    if ext not in [".csv", ".xls", ".xlsx"]:
        raise HTTPException(
            status_code=400,
            detail="File harus CSV, XLS, atau XLSX",
        )

    try:
        raw_bytes = await file.read()
        rows = _parse_tabular_rows(raw_bytes, ext)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail=f"Gagal membaca file: {e}",
        )

    if not rows:
        raise HTTPException(status_code=400, detail="File kosong atau tidak memiliki baris data.")

    cols = {str(c).strip().lower(): c for c in rows[0].keys()}

    def col(*names):
        for n in names:
            key = n.lower()
            if key in cols:
                return cols[key]
        return None

    col_id = col("id")
    col_activity = col("Activity", "activity", "Name", "name", "Label", "label")
    col_stage = col("Stage", "stage", "Category", "category")
    col_desc = col("description", "Description", "Desc")

    col_cost = col("cost", "Cost", "Cost (USD)", "Cost (GHS)")
    col_revenue = col("revenue", "Revenue", "Revenue (USD)", "Revenue (GHS)")
    col_time = col("time", "Time", "Time (Days)", "Duration")

    col_supplier = col("Supplier", "supplier")
    col_delay = col("DelayDays", "delaydays", "Delay", "Delay_Days")
    col_complaints = col("Complaints", "complaints")

    nodes = []
    for idx, row in enumerate(rows):
        node_id = str(row[col_id]) if (col_id and not _is_empty(row.get(col_id))) else str(idx + 1)
        activity = (
            str(row[col_activity]).strip()
            if (col_activity and not _is_empty(row.get(col_activity)))
            else f"Activity {idx + 1}"
        )
        stage = (
            str(row[col_stage]).strip()
            if (col_stage and not _is_empty(row.get(col_stage)))
            else "Other"
        )
        desc = (
            str(row[col_desc]).strip()
            if (col_desc and not _is_empty(row.get(col_desc)))
            else ""
        )

        cost = parse_number(row.get(col_cost)) if col_cost else 0.0
        revenue = parse_number(row.get(col_revenue)) if col_revenue else 0.0
        time_v = parse_number(row.get(col_time)) if col_time else 0.0

        supplier = (
            str(row[col_supplier]).strip()
            if (col_supplier and not _is_empty(row.get(col_supplier)))
            else None
        )
        delay_days = parse_number(row.get(col_delay)) if col_delay else 0.0
        complaints = parse_number(row.get(col_complaints)) if col_complaints else 0.0

        node_obj = {
            "id": node_id,
            "Activity": activity,
            "Stage": stage,
            "description": desc,
            "cost": cost,
            "revenue": revenue,
            "time": time_v,
        }

        if supplier is not None:
            node_obj["Supplier"] = supplier
        if col_delay:
            node_obj["DelayDays"] = delay_days
        if col_complaints:
            node_obj["Complaints"] = complaints

        nodes.append(node_obj)

    edges: list[dict] = []

    with open(_resolve_write_path("nodes.json"), "w", encoding="utf-8") as f:
        json.dump(nodes, f, ensure_ascii=False, indent=2)

    with open(_resolve_write_path("edges.json"), "w", encoding="utf-8") as f:
        json.dump(edges, f, ensure_ascii=False, indent=2)

    graph = {"nodes": nodes, "edges": edges}
    alerts = detect_stage_alerts(graph)

    return {
        "ok": True,
        "nodes": len(nodes),
        "edges": len(edges),
        "alerts": len(alerts),
    }


# ===========================
# /api/graph  (dipakai GraphExplorer)
# ===========================
@app.get("/api/graph")
def get_graph():
    raw_nodes = load_json("nodes.json") or []
    raw_edges = load_json("edges.json") or []

    if not raw_nodes:
        return {"nodes": [], "edges": []}

    cleaned_nodes = []
    for n in raw_nodes:
        cleaned_nodes.append(
            {
                "id": str(n.get("id")),
                "Activity": n.get("Activity"),
                "Stage": n.get("Stage"),
                "description": n.get("description"),
                "cost": float(n.get("cost", 0)),
                "revenue": float(n.get("revenue", 0)),
                "time": float(n.get("time", 0)),
            }
        )

    cleaned_edges = []
    if raw_edges:
        for e in raw_edges:
            cleaned_edges.append(
                {
                    "from": e.get("from"),
                    "to": e.get("to"),
                    "weight": float(e.get("weight", 1)),
                    "activities": e.get("activities", []),
                }
            )
    else:
        for i in range(len(MAIN_STAGES) - 1):
            cleaned_edges.append(
                {
                    "from": MAIN_STAGES[i],
                    "to": MAIN_STAGES[i + 1],
                    "weight": 1,
                    "activities": [],
                }
            )

    return {
        "nodes": cleaned_nodes,
        "edges": cleaned_edges,
    }


# ===========================
# /api/node/{node_id}
# ===========================
@app.get("/api/node/{node_id}")
def get_node_detail(node_id: str):
    raw_nodes = load_json("nodes.json") or []
    for n in raw_nodes:
        if str(n.get("id")) == str(node_id):
            return {
                "id": str(n.get("id")),
                "label": n.get("Activity") or str(node_id),
                "type": n.get("Stage") or "-",
                "stock": n.get("cost"),
                "location": n.get("description") or "-",
                "incoming": 1,
                "outgoing": 1,
                "riskScore": 0.4,
            }
    raise HTTPException(status_code=404, detail="Node not found")


# ===========================
# /api/alerts  (pakai anomaly.py)
# ===========================
@app.get("/api/alerts")
def get_alerts():
    graph = build_graph_from_files()
    raw_alerts = detect_stage_alerts(graph) or []

    iso_now = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")

    enriched = []
    for i, a in enumerate(raw_alerts):
        stage = a.get("stage") or a.get("Stage") or "Unknown"
        level = a.get("level") or a.get("severity") or "info"
        msg = a.get("message") or a.get("reason") or ""

        enriched.append(
            {
                "id": f"alert-{i+1}",
                "stage": stage,
                "nodeId": a.get("nodeId") or stage,
                "activity": a.get("activity"),
                "type": a.get("type"),
                "message": msg,
                "reason": msg,
                "level": level,
                "severity": str(level).lower(),
                "timestamp": a.get("timestamp", iso_now),
                "score": a.get("score", 0.0),
            }
        )

    return enriched


# ===========================
# /api/metrics  (Dashboard)
# ===========================
@app.get("/api/metrics")
def get_metrics():
    raw_nodes = load_json("nodes.json") or []
    raw_edges = load_json("edges.json") or []

    graph = {"nodes": raw_nodes, "edges": raw_edges}
    alerts = detect_stage_alerts(graph) or []

    return {
        "nodes": len(raw_nodes),
        "edges": len(raw_edges) if raw_edges else 4,
        "alerts": len(alerts),
        "recent_alerts": alerts[:5],
    }
