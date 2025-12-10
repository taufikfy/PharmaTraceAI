# gnn/utils.py
import json, numpy as np, torch
import dgl
from sklearn.preprocessing import StandardScaler

TYPE_ORDER = ['manufacturer','distributor','warehouse','pharmacy','hospital','unknown']

def load_graph_from_json(nodes_path, edges_path):
    with open(nodes_path,'r',encoding='utf-8') as f: nodes = json.load(f)
    with open(edges_path,'r',encoding='utf-8') as f: edges = json.load(f)
    id_to_idx = {n['id']: i for i, n in enumerate(nodes)}
    src = []; dst = []
    for e in edges:
        a = e.get('from') or e.get('from_id')
        b = e.get('to') or e.get('to_id')
        if a in id_to_idx and b in id_to_idx:
            src.append(id_to_idx[a]); dst.append(id_to_idx[b])
    g = dgl.graph((src+dst, dst+src))
    return g, nodes, edges, id_to_idx

def build_node_features(g, nodes, id_to_idx, scaler:StandardScaler=None):
    n = len(nodes)
    types = [nobj.get('type','unknown') for nobj in nodes]
    type_idx = [TYPE_ORDER.index(t) if t in TYPE_ORDER else TYPE_ORDER.index('unknown') for t in types]
    type_oh = np.eye(len(TYPE_ORDER))[type_idx]
    stocks = np.array([ (nobj.get('stock') if (nobj.get('stock') is not None) else np.nan) for nobj in nodes ], dtype=float)
    if np.isnan(stocks).any():
        med = np.nanmedian(stocks)
        stocks = np.where(np.isnan(stocks), med if not np.isnan(med) else 0.0, stocks)
    degrees = g.in_degrees().float().numpy()
    X = np.concatenate([type_oh, stocks.reshape(-1,1), degrees.reshape(-1,1)], axis=1)
    if scaler is None:
        scaler = StandardScaler()
        X[:, -2:] = scaler.fit_transform(X[:, -2:])
    else:
        X[:, -2:] = scaler.transform(X[:, -2:])
    X = torch.tensor(X, dtype=torch.float32)
    return X, scaler

def build_labels_from_heuristic(nodes, edges):
    from collections import defaultdict
    id_to_idx = {n['id']: i for i,n in enumerate(nodes)}
    adj = defaultdict(list)
    for e in edges:
        a = e.get('from') or e.get('from_id'); b = e.get('to') or e.get('to_id')
        if a in id_to_idx and b in id_to_idx:
            adj[a].append(b); adj[b].append(a)
    scores = np.zeros(len(nodes), dtype=float)
    for i, n in enumerate(nodes):
        base = 0.1
        if n.get('type') == 'pharmacy':
            s = n.get('stock') if (n.get('stock') is not None) else 50
            try: s = float(s)
            except: s = 50.0
            if s == 0: base += 0.6
            elif s < 10: base += 0.4
            elif s < 50: base += 0.2
        deg = len(adj.get(n['id'], []))
        if deg <= 1: base += 0.2
        scores[i] = min(0.99, base)
    return torch.tensor(scores, dtype=torch.float32).unsqueeze(1)
