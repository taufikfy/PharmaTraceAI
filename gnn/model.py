import torch, torch.nn as nn
import dgl.nn as dglnn

class GraphSAGERegressor(nn.Module):
    def __init__(self, in_feats, hidden_dim=64, n_layers=2, aggregator='mean', dropout=0.2):
        super().__init__()
        self.layers = nn.ModuleList()
        self.layers.append(dglnn.SAGEConv(in_feats, hidden_dim, aggregator))
        for _ in range(n_layers-1):
            self.layers.append(dglnn.SAGEConv(hidden_dim, hidden_dim, aggregator))
        self.dropout = nn.Dropout(dropout)
        self.readout = nn.Sequential(
            nn.Linear(hidden_dim, hidden_dim//2),
            nn.ReLU(),
            nn.Dropout(dropout),
            nn.Linear(hidden_dim//2, 1)
        )

    def forward(self, g, x):
        h = x
        for conv in self.layers:
            h = conv(g, h)
            h = torch.relu(h)
            h = self.dropout(h)
        out = self.readout(h)
        return torch.sigmoid(out)
