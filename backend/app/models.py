from pydantic import BaseModel
from typing import Optional, List

class Node(BaseModel):
    id: str
    label: str
    type: Optional[str] = None
    stock: Optional[float] = None
    location: Optional[str] = None

class Edge(BaseModel):
    from_id: str
    to_id: str
    qty: Optional[float] = None

class AlertModel(BaseModel):
    id: int
    nodeId: str
    score: float
    reason: str
    severity: str
