# backend/app/main.py
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel  # bisa dipakai nanti kalau perlu model request/response
import json
import os
import re
import pandas as pd
from datetime import datetime

from app.anomaly import detect_stage_alerts  # pakai rules anomaly.py

app = FastAPI()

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
# PATH DATA
# ===========================
DATA_DIR = "app/data"
os.makedirs(DATA_DIR, exist_ok=True)

NODES_FILE = os.path.join(DATA_DIR, "nodes.json")
EDGES_FILE = os.path.join(DATA_DIR, "edges.json")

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
def load_json(path):
    if not os.path.exists(path):
        return []
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return []


def build_graph_from_files() -> dict:
    """
    Graph untuk anomaly detector:
    pakai raw nodes & raw edges apa adanya dari file,
    supaya field seperti Supplier / DelayDays / Complaints tetap ada.
    """
    raw_nodes = load_json(NODES_FILE) or []
    raw_edges = load_json(EDGES_FILE) or []
    return {"nodes": raw_nodes, "edges": raw_edges}


# ===========================
# HELPER: PARSE ANGKA ROBUST
# ===========================
def parse_number(value) -> float:
    """
    Ubah berbagai format angka (dengan currency, koma, titik) ke float.

    Contoh yg di-handle:
    - 1200000
    - "1,200,000"
    - "1.200.000"
    - "GHS 1,200,000"
    - "1,200,000.50"
    - "1.200.000,50"
    """
    if value is None:
        return 0.0

    # Kalau sudah numeric, langsung convert
    if isinstance(value, (int, float)):
        try:
            return float(value)
        except Exception:
            return 0.0

    s = str(value).strip()
    if s == "":
        return 0.0

    # ambil hanya digit, koma, titik, minus
    cleaned = re.sub(r"[^0-9,\.\-]", "", s)

    if cleaned == "" or cleaned == "-" or cleaned == "--":
        return 0.0

    # CASE 1: hanya koma, tidak ada titik
    if "," in cleaned and "." not in cleaned:
        # asumsi koma = pemisah ribuan -> hapus koma
        cleaned = cleaned.replace(",", "")

    # CASE 2: hanya titik, tidak ada koma
    elif "." in cleaned and "," not in cleaned:
        parts = cleaned.split(".")
        if len(parts) > 2:
            # banyak titik: anggap semua titik kecuali terakhir = pemisah ribuan
            cleaned = "".join(parts[:-1]) + "." + parts[-1]
        # kalau cuma satu titik -> langsung dipakai sebagai desimal

    # CASE 3: ada koma dan titik sekaligus
    elif "," in cleaned and "." in cleaned:
        last_comma = cleaned.rfind(",")
        last_dot = cleaned.rfind(".")
        if last_comma > last_dot:
            # koma di belakang -> anggap koma = desimal
            # hapus semua titik (pemisah ribuan), koma terakhir jadi titik
            cleaned = cleaned.replace(".", "")
            # ganti hanya koma terakhir menjadi titik
            idx = cleaned.rfind(",")
            cleaned = cleaned[:idx] + "." + cleaned[idx + 1:]
            # hapus koma lain (kalau masih ada)
            cleaned = cleaned.replace(",", "")
        else:
            # titik di belakang -> anggap titik = desimal, koma = ribuan
            cleaned = cleaned.replace(",", "")

    try:
        return float(cleaned)
    except Exception:
        return 0.0


# ===========================
# /api/upload  (Excel + CSV)
# ===========================
@app.post("/api/upload")
async def upload_dataset(file: UploadFile = File(...)):
    """
    Upload dataset (CSV / XLS / XLSX), simpan ke nodes.json & edges.json.

    Struktur node yang disimpan:
      - id
      - Activity
      - Stage
      - description
      - cost
      - revenue
      - time
      - optional: Supplier, DelayDays, Complaints (untuk anomaly)
    """
    filename = file.filename or ""
    ext = os.path.splitext(filename)[1].lower()

    if ext not in [".csv", ".xls", ".xlsx"]:
        raise HTTPException(
            status_code=400,
            detail="File harus CSV, XLS, atau XLSX",
        )

    try:
        if ext == ".csv":
            df = pd.read_csv(file.file)
        else:
            df = pd.read_excel(file.file)
    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail=f"Gagal membaca file: {e}",
        )

    # Normalisasi nama kolom
    cols = {c.lower(): c for c in df.columns}

    def col(*names):
        """Ambil nama kolom asli dari beberapa kemungkinan nama."""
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
    for idx, row in df.iterrows():
        node_id = str(row[col_id]) if col_id else str(idx + 1)
        activity = (
            str(row[col_activity])
            if col_activity and not pd.isna(row[col_activity])
            else f"Activity {idx + 1}"
        )
        stage = (
            str(row[col_stage])
            if col_stage and not pd.isna(row[col_stage])
            else "Other"
        )
        desc = (
            str(row[col_desc])
            if col_desc and not pd.isna(row[col_desc])
            else ""
        )

        # ===== gunakan parser angka baru =====
        cost = parse_number(row[col_cost]) if col_cost else 0.0
        revenue = parse_number(row[col_revenue]) if col_revenue else 0.0
        time_v = parse_number(row[col_time]) if col_time else 0.0

        supplier = (
            str(row[col_supplier]) if col_supplier and not pd.isna(row[col_supplier]) else None
        )
        delay_days = parse_number(row[col_delay]) if col_delay else 0.0
        complaints = parse_number(row[col_complaints]) if col_complaints else 0.0

        node_obj = {
            "id": node_id,
            "Activity": activity,
            "Stage": stage,
            "description": desc,
            "cost": cost,
            "revenue": revenue,
            "time": time_v,
        }

        # field utk anomaly
        if supplier is not None:
            node_obj["Supplier"] = supplier
        if col_delay:
            node_obj["DelayDays"] = delay_days
        if col_complaints:
            node_obj["Complaints"] = complaints

        nodes.append(node_obj)

    # edges: dikosongkan, GraphExplorer akan buat default chain antar stage
    edges: list[dict] = []

    with open(NODES_FILE, "w", encoding="utf-8") as f:
        json.dump(nodes, f, ensure_ascii=False, indent=2)

    with open(EDGES_FILE, "w", encoding="utf-8") as f:
        json.dump(edges, f, ensure_ascii=False, indent=2)

    # Hitung alerts setelah upload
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
    """
    Frontend GraphExplorer EXPECT:
      - nodes: list of activity-level nodes (id, Activity, Stage, description, cost, revenue, time, ...)
      - edges: stage-level chain (from, to, weight) atau kosong (frontend akan chain sendiri)
    """
    raw_nodes = load_json(NODES_FILE) or []
    raw_edges = load_json(EDGES_FILE) or []

    # Kalau belum pernah upload, balikin kosong
    if not raw_nodes:
        return {"nodes": [], "edges": []}

    # Pastikan tiap node punya field yang dibutuhkan frontend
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

    # Edges: kalau file edges kosong, bikin default R&D → ... → Post-Market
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
# /api/alerts  (pakai anomaly.py)
# ===========================
@app.get("/api/alerts")
def get_alerts():
    """
    Dipakai oleh:
      - halaman Alerts
      - panel Alerts di GraphExplorer

    anomaly.detect_stage_alerts() saat ini return list dict
    contoh:
      { "stage": "Manufacturing", "message": "...", "level": "Medium" }

    Di sini kita tambahkan:
      - id: string
      - severity: lower-case dari level
      - timestamp: ISO string
      - reason: alias message (buat GraphExplorer)
    """
    graph = build_graph_from_files()
    raw_alerts = detect_stage_alerts(graph) or []

    iso_now = datetime.utcnow().isoformat() + "Z"

    enriched = []
    for i, a in enumerate(raw_alerts):
        stage = a.get("stage") or a.get("Stage") or "Unknown"
        level = a.get("level") or a.get("severity") or "info"
        msg = a.get("message") or a.get("reason") or ""

        enriched.append(
            {
                "id": f"alert-{i+1}",
                "stage": stage,
                "nodeId": stage,  # supaya GraphExplorer bisa pakai
                "message": msg,
                "reason": msg,
                "level": level,
                "severity": str(level).lower(),
                "timestamp": a.get("timestamp", iso_now),
                # optional score (0-1) kalau suatu saat mau dipakai
                "score": a.get("score", 0.0),
            }
        )

    return enriched


# ===========================
# /api/metrics  (Dashboard)
# ===========================
@app.get("/api/metrics")
def get_metrics():
    """
    Metrics untuk dashboard:
    - nodes          : total nodes (dari nodes.json)
    - edges          : total edges (dari edges.json, default 4 kalau kosong)
    - alerts         : total active alerts (dari anomaly.py)
    - recent_alerts  : beberapa alert terakhir
    """
    raw_nodes = load_json(NODES_FILE) or []
    raw_edges = load_json(EDGES_FILE) or []

    graph = {"nodes": raw_nodes, "edges": raw_edges}
    alerts = detect_stage_alerts(graph) or []

    return {
        "nodes": len(raw_nodes),
        "edges": len(raw_edges) if raw_edges else 4,
        "alerts": len(alerts),
        "recent_alerts": alerts[:5],
    }
