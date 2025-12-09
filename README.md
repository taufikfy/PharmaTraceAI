# PharmaTrace - Local dev (Frontend + Backend + GNN)

## Prereqs
- Node 16+
- Python 3.10+
- (optional) CUDA + appropriate DGL wheel for GPU training

## Backend
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

## Frontend
cd frontend
npm install
npm run dev
Open http://localhost:5173

## Convert dataset (example)
python3 tools/convert_pharma_to_graph.py --input path/to/Pharmaceutical\ Supply\ Chain\ Optimization.xlsx --outdir backend/data

Put resulting nodes.json & edges.json into backend/app/data (or frontend/public/data for static demo)

## Train GNN
cd gnn
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python train.py --nodes ../backend/data/nodes.json --edges ../backend/data/edges.json --save_path ../backend/data/gnn_model.pth

## Use model from backend
Add endpoint to backend to call gnn/infer.infer and return alerts (sample in prior conversation).
