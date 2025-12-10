import argparse, torch, dgl
from torch.optim import Adam
import torch.nn as nn
from sklearn.model_selection import train_test_split
from gnn.utils import load_graph_from_json, build_node_features, build_labels_from_heuristic
from gnn.model import GraphSAGERegressor

def train(args):
    device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
    g, nodes, edges, id_to_idx = load_graph_from_json(args.nodes, args.edges)
    X, scaler = build_node_features(g, nodes, id_to_idx)
    y = build_labels_from_heuristic(nodes, edges).squeeze(1)
    idx = list(range(len(nodes)))
    train_idx, val_idx = train_test_split(idx, test_size=0.2, random_state=42)
    model = GraphSAGERegressor(in_feats=X.shape[1], hidden_dim=args.hidden, n_layers=args.layers).to(device)
    g = dgl.remove_self_loop(g); g = dgl.add_self_loop(g); g = g.to(device)
    X = X.to(device); y = y.to(device)
    opt = Adam(model.parameters(), lr=args.lr, weight_decay=1e-5)
    loss_fn = nn.MSELoss()
    best_val = 1e9
    for epoch in range(1, args.epochs+1):
        model.train()
        preds = model(g, X).squeeze(1)
        loss = loss_fn(preds[train_idx], y[train_idx])
        opt.zero_grad(); loss.backward(); opt.step()
        model.eval()
        with torch.no_grad():
            val_preds = model(g, X).squeeze(1)
            val_loss = loss_fn(val_preds[val_idx], y[val_idx]).item()
        if epoch % args.log_every == 0:
            print(f"Epoch {epoch} train_loss={loss.item():.4f} val_loss={val_loss:.4f}")
        if val_loss < best_val:
            best_val = val_loss
            torch.save({'model_state': model.state_dict(), 'scaler': scaler}, args.save_path)
    print("Training done. Best val loss:", best_val)

if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--nodes', required=True)
    p.add_argument('--edges', required=True)
    p.add_argument('--epochs', type=int, default=200)
    p.add_argument('--lr', type=float, default=1e-3)
    p.add_argument('--hidden', type=int, default=64)
    p.add_argument('--layers', type=int, default=2)
    p.add_argument('--log_every', type=int, default=10)
    p.add_argument('--save_path', default='gnn_model.pth')
    args = p.parse_args()
    train(args)
