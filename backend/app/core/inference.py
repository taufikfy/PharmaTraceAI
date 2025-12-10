import random

def mock_infer(nodes, edges):
    metrics = {
        "total_nodes": len(nodes),
        "total_edges": len(edges),
        "high_risk_nodes": 0,
        "avg_cost": 0
    }

    alerts = []
    total_cost = 0

    for n in nodes:
        cost = n.get("cost", 0)
        total_cost += cost

        score = random.uniform(0, 1)

        if score > 0.7:
            metrics["high_risk_nodes"] += 1
            alerts.append({
                "id": f"alert-{n['id']}",
                "nodeId": n["id"],
                "score": score,
                "reason": "High operational risk detected"
            })

    metrics["avg_cost"] = total_cost / len(nodes) if nodes else 0
    return metrics, alerts
