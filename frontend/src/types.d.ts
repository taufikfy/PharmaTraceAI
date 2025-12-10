// src/types.d.ts
export type StageId = 'Research & Development' | 'Manufacturing' | 'Distribution' | 'Sales' | 'Post-Market';

export type NodeType = {
  id: string;
  label: string;
  type?: string;
  // aggregated metrics (optional)
  cost?: number;
  revenue?: number;
  time?: number;
  activities?: Array<{ id?: string; activity: string; description?: string; cost?: number; revenue?: number; time?: number }>;
};

export type EdgeType = {
  from: string; // stage id (label)
  to: string;   // stage id (label)
  weight?: number; // aggregated weight
  activities?: Array<{ activity: string; count?: number; cost?: number; revenue?: number; time?: number }>;
};

export type GraphPayload = {
  nodes: NodeType[];
  edges: EdgeType[];
};
