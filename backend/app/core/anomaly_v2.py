# backend/app/core/anomaly_v2.py
import numpy as np
from sklearn.cluster import KMeans
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler
import networkx as nx

class AnomalyV2:
    def __init__(self, n_clusters=4, contamination=0.15, random_state=42):
        self.n_clusters = n_clusters
        self.contamination = contamination
        self.random_state = random_state

        self.scaler = StandardScaler()
        self.kmeans = KMeans(n_clusters=self.n_clusters, random_state=self.random_state)

        self.cluster_models = {}
        self.stage_models = {}
        self.fitted = False

    def _extract_node_features(self, nodes):
        X = []
        ids = []
        for n in nodes:
            ids.append(str(n["id"]))

            cost = float(n.get("cost", 0))
            rev = float(n.get("revenue", 0))
            days = float(n.get("days", 0))    # ← FIXED
            margin = rev - cost

            X.append([cost, rev, days, margin])

        return ids, np.array(X, dtype=float)

    def fit(self, nodes, edges=None):
        if not nodes:
            return

        ids, X_raw = self._extract_node_features(nodes)
        X = self.scaler.fit_transform(X_raw)

        # adjust cluster count
        n_clusters = min(self.n_clusters, max(1, len(X)))
        self.kmeans = KMeans(n_clusters=n_clusters, random_state=self.random_state)
        self.kmeans.fit(X)
        clusters = self.kmeans.predict(X)

        # per-cluster models
        self.cluster_models = {}
        for c in np.unique(clusters):
            idx = np.where(clusters == c)[0]
            model = IsolationForest(
                n_estimators=250,
                contamination=self.contamination,
                random_state=self.random_state
            )
            model.fit(X[idx] if len(idx) >= 2 else X)
            self.cluster_models[int(c)] = model

        # per-stage models
        stage_groups = {}
        for i, n in enumerate(nodes):
            stage = str(n.get("type", "unknown"))  # ← FIXED
            stage_groups.setdefault(stage, []).append(i)

        self.stage_models = {}
        for stage, idxs in stage_groups.items():
            if len(idxs) >= 3:
                model = IsolationForest(
                    n_estimators=250,
                    contamination=self.contamination,
                    random_state=self.random_state
                )
                model.fit(X[idxs])
                self.stage_models[stage] = model

        self.fitted = True
        self._X = X
        self._clusters = clusters

    def infer(self, nodes, edges=None):
        if not self.fitted:
            return {"node_scores": {}, "edge_scores": {}, "alerts": []}

        ids, X_raw = self._extract_node_features(nodes)
        X = self.scaler.transform(X_raw)
        clusters = self.kmeans.predict(X)

        node_scores = {}
        alerts = []

        for i, nid in enumerate(ids):
            c = int(clusters[i])
            cm = self.cluster_models.get(c)

            base_score = 0
            if cm is not None:
                raw = cm.decision_function(X[i].reshape(1, -1))[0]
                risk = 1 - (1 / (1 + np.exp(-raw)))
                base_score = float(np.clip(risk, 0, 1))

            stage = str(nodes[i].get("type", "unknown"))  # ← FIXED
            sm = self.stage_models.get(stage)
            stage_score = 0
            if sm is not None:
                raw_s = sm.decision_function(X[i].reshape(1, -1))[0]
                stage_score = 1 - (1 / (1 + np.exp(-raw_s)))

            score = 0.6 * base_score + 0.4 * stage_score
            node_scores[nid] = float(score)

            if score > 0.55:   # more sensitive
                alerts.append({
                    "id": f"node-{nid}",
                    "nodeId": nid,
                    "score": float(score),
                    "reason": f"Node anomaly detected (stage={stage})"
                })

        # edges
        edge_scores = {}
        try:
            G = nx.DiGraph()
            for n in nodes:
                G.add_node(str(n["id"]))
            if edges:
                for e in edges:
                    G.add_edge(str(e["from"]), str(e["to"]))
        except:
            G = None

        centrality = {}
        if G is not None:
            try:
                centrality = nx.betweenness_centrality(G)
            except:
                centrality = {}

        for e in (edges or []):
            f = str(e["from"])
            t = str(e["to"])

            diff = abs(node_scores.get(f, 0) - node_scores.get(t, 0))
            cent = (centrality.get(f, 0) + centrality.get(t, 0)) * 0.5

            risk = float(np.clip(0.8 * diff + 0.2 * cent, 0, 1))
            edge_scores[(f, t)] = risk

            if risk > 0.5:
                alerts.append({
                    "id": f"edge-{f}-{t}",
                    "nodeId": f,          # ← ADDED for frontend compatibility
                    "score": risk,
                    "reason": "Edge anomaly due to score gap & centrality"
                })

        return {
            "node_scores": node_scores,
            "edge_scores": edge_scores,
            "alerts": alerts
        }
