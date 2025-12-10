import torch, dgl
from gnn.utils import load_graph_from_json, build_node_features
from gnn.model import GraphSAGERegressor

def infer(nodes_path, edges_path, model_path='gnn/gnn_model.pth'):
    device = 'cuda' if torch.cuda.is_available() else 'cpu'
    g, nodes, edges, id_to_idx = load_graph_from_json(nodes_path, edges_path)
    X, scaler = build_node_features(g, nodes, id_to_idx)
    g = dgl.remove_self_loop(g); g = dgl.add_self_loop(g); g = g.to(device)
    X = X.to(device)
    ckpt = torch.load(model_path, map_location=device)
    model = GraphSAGERegressor(in_feats=X.shape[1], hidden_dim=64, n_layers=2)
    model.load_state_dict(ckpt['model_state'])
    model.to(device).eval()
    with torch.no_grad():
        preds = model(g, X).squeeze(1).cpu().numpy()
    return [{'id': n['id'], 'score': float(preds[i])} for i,n in enumerate(nodes)]
