// src/lib/api.ts
import axios from 'axios';
import type {
  AlertItem,
  AlertSeverity,
  GraphPayload,
  MetricsPayload,
  RawNodeType,
  StageId,
  StageSummary,
  UploadResult,
} from '../types.d';

export const MAIN_STAGES: StageId[] = [
  'Research & Development',
  'Manufacturing',
  'Distribution',
  'Sales',
  'Post-Market',
];

const RAW_API_BASE =
  (import.meta as any).env?.VITE_API_BASE?.replace(/\/$/, '') || '';

const isLocalhostUrl = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(
  RAW_API_BASE
);

const API_BASE =
  (import.meta as any).env?.PROD && isLocalhostUrl ? '' : RAW_API_BASE;

export const apiClient = axios.create({
  baseURL: API_BASE,
  timeout: 15000,
});

export function normalizeSeverity(raw: any): AlertSeverity {
  const val = String(raw?.severity || raw?.level || '').toLowerCase();
  if (val === 'high' || val === 'critical') return 'high';
  if (val === 'medium' || val === 'warning' || val === 'warn') return 'medium';
  if (val === 'low') return 'low';
  if (val === 'info') return 'info';
  if (typeof raw?.score === 'number') {
    if (raw.score >= 0.75) return 'high';
    if (raw.score >= 0.45) return 'medium';
    if (raw.score > 0) return 'low';
  }
  return 'info';
}

export function normalizeAlert(a: any, idx: number): AlertItem {
  const severity = normalizeSeverity(a);
  return {
    id: a.id ?? `${a.stage || a.nodeId || 'alert'}-${idx + 1}`,
    stage: a.stage || a.nodeId || 'Unknown',
    nodeId: a.nodeId ?? a.stage,
    activity: a.activity,
    type: a.type,
    message:
      a.message || a.reason || 'Anomaly detected in pharmaceutical supply chain',
    reason: a.reason || a.message,
    level: a.level || severity,
    severity,
    score: typeof a.score === 'number' ? a.score : 0,
    timestamp: a.timestamp || new Date().toISOString(),
  };
}

export async function fetchGraph(): Promise<GraphPayload> {
  try {
    const res = await apiClient.get('/api/graph');
    return {
      nodes: res.data?.nodes ?? [],
      edges: res.data?.edges ?? [],
    };
  } catch (e) {
    try {
      const resp = await fetch('/pharma_graph.json');
      if (!resp.ok) throw e;
      const data = await resp.json();
      return {
        nodes: data?.nodes ?? [],
        edges: data?.edges ?? [],
      };
    } catch {
      return { nodes: [], edges: [] };
    }
  }
}

export async function fetchAlerts(): Promise<AlertItem[]> {
  try {
    const res = await apiClient.get('/api/alerts');
    const raw = Array.isArray(res.data) ? res.data : res.data?.alerts ?? [];
    return raw.map((a: any, idx: number) => normalizeAlert(a, idx));
  } catch (e) {
    console.error('Failed to fetch alerts:', e);
    return [];
  }
}

export async function fetchMetrics(): Promise<MetricsPayload> {
  try {
    const res = await apiClient.get('/api/metrics');
    return {
      nodes: res.data?.nodes ?? 0,
      edges: res.data?.edges ?? 0,
      alerts: res.data?.alerts ?? 0,
      recent_alerts: res.data?.recent_alerts ?? [],
    };
  } catch (e) {
    console.error('Failed to fetch metrics:', e);
    return { nodes: 0, edges: 0, alerts: 0, recent_alerts: [] };
  }
}

export async function uploadDataset(file: File): Promise<UploadResult> {
  const form = new FormData();
  form.append('file', file);
  const res = await apiClient.post('/api/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return {
    ok: Boolean(res.data?.ok ?? true),
    nodes: res.data?.nodes ?? 0,
    edges: res.data?.edges ?? 0,
    alerts: res.data?.alerts ?? 0,
  };
}

export function detectStageFromText(val?: string): StageId | 'Other' {
  if (!val) return 'Other';
  const s = val.toLowerCase();
  if (s.includes('research') || s.includes('trial') || s.includes('clinical') || s.includes('discovery'))
    return 'Research & Development';
  if (s.includes('manufactur') || s.includes('production') || s.includes('api') || s.includes('packag'))
    return 'Manufacturing';
  if (s.includes('distrib') || s.includes('logistic') || s.includes('warehouse') || s.includes('cold'))
    return 'Distribution';
  if (s.includes('sale') || s.includes('retail') || s.includes('wholesale') || s.includes('pharmacy'))
    return 'Sales';
  if (s.includes('market') || s.includes('vigilance') || s.includes('recall') || s.includes('post'))
    return 'Post-Market';
  return 'Other';
}

export function aggregateStages(rawNodes: RawNodeType[]): Record<StageId, StageSummary> {
  const stages = {} as Record<StageId, StageSummary>;
  MAIN_STAGES.forEach((s) => {
    stages[s] = {
      id: s,
      label: s,
      cost: 0,
      revenue: 0,
      time: 0,
      activities: [],
    };
  });

  rawNodes.forEach((n) => {
    const stageFromDataset = n.Stage as StageId | undefined;
    const stage =
      stageFromDataset && MAIN_STAGES.includes(stageFromDataset)
        ? stageFromDataset
        : detectStageFromText(n.Activity ?? n.label ?? '');

    if (stage === 'Other' || !MAIN_STAGES.includes(stage)) return;

    const st = stages[stage];
    const cost = Number(n.cost ?? 0);
    const revenue = Number(n.revenue ?? 0);
    const time = Number(n.time ?? 0);

    st.cost += cost;
    st.revenue += revenue;
    st.time += time;
    st.activities.push({
      id: n.id,
      activity: n.Activity ?? n.label ?? 'Untitled Activity',
      description: n.description ?? '',
      cost,
      revenue,
      time,
    });
  });

  return stages;
}

export function formatCurrencyCompact(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}$${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1)}K`;
  return `${sign}$${abs.toLocaleString()}`;
}

export function formatNumber(value: number): string {
  return (Number(value) || 0).toLocaleString();
}
