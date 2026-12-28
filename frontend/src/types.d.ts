// src/types.d.ts
export type StageId =
  | 'Research & Development'
  | 'Manufacturing'
  | 'Distribution'
  | 'Sales'
  | 'Post-Market';

export type ActivityItem = {
  id?: string;
  activity: string;
  description?: string;
  cost: number;
  revenue: number;
  time: number;
};

export type RawNodeType = {
  id: string;
  Activity?: string;
  Stage?: string;
  label?: string;
  type?: string;
  description?: string;
  cost?: number;
  revenue?: number;
  time?: number;
  Supplier?: string;
  DelayDays?: number;
  Complaints?: number;
};

export type StageSummary = {
  id: StageId;
  label: StageId;
  cost: number;
  revenue: number;
  time: number;
  activities: ActivityItem[];
};

export type NodeType = {
  id: string;
  label: string;
  type?: string;
  cost?: number;
  revenue?: number;
  time?: number;
  activities?: ActivityItem[];
};

export type EdgeType = {
  from: string;
  to: string;
  source?: string;
  target?: string;
  weight?: number;
  activities?: Array<{
    activity: string;
    count?: number;
    cost?: number;
    revenue?: number;
    time?: number;
  }>;
};

export type GraphPayload = {
  nodes: RawNodeType[];
  edges: EdgeType[];
};

export type AlertSeverity = 'high' | 'medium' | 'low' | 'info';

export type AlertItem = {
  id: string;
  stage: string;
  nodeId?: string;
  activity?: string;
  type?: string;
  message: string;
  reason?: string;
  level?: string;
  severity: AlertSeverity;
  score: number;
  timestamp: string;
};

export type MetricsPayload = {
  nodes: number;
  edges: number;
  alerts: number;
  recent_alerts: Array<Record<string, any>>;
};

export type UploadResult = {
  ok: boolean;
  nodes: number;
  edges: number;
  alerts: number;
};
