# app/anomaly.py

from collections import defaultdict
from typing import Dict, Any, List


def _num(val: Any) -> float:
    """Safely convert to float."""
    try:
        if val is None or val == "":
            return 0.0
        return float(val)
    except Exception:
        return 0.0


def detect_stage_alerts(graph: Dict[str, Any]) -> List[Dict[str, Any]]:
    """
    Analisis sederhana untuk menghasilkan alert dari graph.
    - Menggunakan field yang memang ada di dataset: Stage, Activity, cost, revenue, time.
    - Mengembalikan list alert, tiap alert minimal punya:
        stage, reason/message, score (0-1 optional), level, type, optional nodeId/activity.
    """

    alerts: List[Dict[str, Any]] = []
    nodes = graph.get("nodes", []) or []

    if not nodes:
        return alerts

    # --- 1) Agregasi per stage ---
    stage_cost = defaultdict(float)
    stage_rev = defaultdict(float)
    stage_time = defaultdict(float)
    stage_count = defaultdict(int)

    for n in nodes:
        stage = n.get("Stage") or n.get("stage") or "Unknown"
        c = _num(n.get("cost") or n.get("Cost"))
        r = _num(n.get("revenue") or n.get("Revenue"))
        t = _num(n.get("time") or n.get("Time"))

        stage_cost[stage] += c
        stage_rev[stage] += r
        stage_time[stage] += t
        stage_count[stage] += 1

    stage_avg_cost = {
        s: (stage_cost[s] / stage_count[s]) if stage_count[s] else 0.0
        for s in stage_count
    }
    stage_avg_time = {
        s: (stage_time[s] / stage_count[s]) if stage_count[s] else 0.0
        for s in stage_count
    }

    # --- 2) Node-level anomaly (biaya & waktu sangat tinggi dibanding rata-rata stage) ---
    for n in nodes:
        stage = n.get("Stage") or n.get("stage") or "Unknown"
        activity = n.get("Activity") or n.get("label") or "Unknown activity"

        c = _num(n.get("cost") or n.get("Cost"))
        r = _num(n.get("revenue") or n.get("Revenue"))
        t = _num(n.get("time") or n.get("Time"))

        avg_c = stage_avg_cost.get(stage, 0.0)
        avg_t = stage_avg_time.get(stage, 0.0)

        # High cost vs stage average
        if avg_c > 0 and c > 2.0 * avg_c:
            score = min(c / (avg_c * 3.0), 1.0)  # skala kasar 0-1
            alerts.append(
                {
                    "stage": stage,
                    "nodeId": n.get("id"),
                    "activity": activity,
                    "type": "cost",
                    "level": "High",
                    "score": round(score, 2),
                    "reason": f"Cost untuk '{activity}' jauh di atas rata-rata di stage {stage}.",
                }
            )

        # High time vs stage average
        if avg_t > 0 and t > 2.0 * avg_t:
            score = min(t / (avg_t * 3.0), 1.0)
            alerts.append(
                {
                    "stage": stage,
                    "nodeId": n.get("id"),
                    "activity": activity,
                    "type": "time",
                    "level": "Medium",
                    "score": round(score, 2),
                    "reason": f"Lead time untuk '{activity}' jauh di atas rata-rata di stage {stage}.",
                }
            )

        # Node dengan biaya besar tapi revenue 0 (khusus stage Sales)
        if stage == "Sales" and c > 0 and r == 0:
            alerts.append(
                {
                    "stage": stage,
                    "nodeId": n.get("id"),
                    "activity": activity,
                    "type": "margin",
                    "level": "Medium",
                    "score": 0.6,
                    "reason": f"Aktivitas sales '{activity}' mengeluarkan cost tetapi belum mencatat revenue.",
                }
            )

    # --- 3) Stage-level insight & anomaly ---
    for s in stage_count:
        total_c = stage_cost[s]
        total_r = stage_rev[s]
        total_t = stage_time[s]

        # Base info alert per stage (supaya selalu ada minimal 1 alert per stage)
        msg = (
            f"{s}: total cost {total_c:,.0f}, total revenue {total_r:,.0f}, "
            f"total time {total_t:,.0f} hari."
        )
        alerts.append(
            {
                "stage": s,
                "type": "stage_summary",
                "level": "Info",
                "score": 0.3,
                "reason": msg,
            }
        )

        # Stage dengan cost besar tapi revenue 0 (tipikal R&D, Distribution, dll.)
        if total_c > 0 and total_r == 0:
            alerts.append(
                {
                    "stage": s,
                    "type": "margin",
                    "level": "Medium",
                    "score": 0.7,
                    "reason": f"Stage {s} mengeluarkan biaya signifikan tetapi belum mencatat revenue.",
                }
            )

        # Stage dengan margin sangat rendah
        if total_c > 0 and total_r > 0:
            margin = total_r - total_c
            margin_ratio = margin / total_r if total_r else 0
            if margin_ratio < 0.1:  # <10% margin
                alerts.append(
                    {
                        "stage": s,
                        "type": "margin",
                        "level": "High",
                        "score": 0.8,
                        "reason": f"Margin stage {s} sangat rendah (~{margin_ratio:.0%}).",
                    }
                )

    # Sort biar yang paling penting di atas
    alerts.sort(key=lambda a: a.get("score", 0), reverse=True)
    return alerts
