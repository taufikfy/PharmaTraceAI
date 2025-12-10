// src/lib/api.ts
import axios from 'axios';
import type { GraphPayload } from '../types.d';

const API = axios.create({
  baseURL: '',
  timeout: 8000,
});

export async function fetchGraph(): Promise<GraphPayload> {
  try {
    const res = await API.get('/api/graph');
    return res.data;
  } catch (e) {
    // fallback: local static file (useful in dev)
    const resp = await fetch('/pharma_graph.json');
    if (!resp.ok) throw e;
    const data = await resp.json();
    return data;
  }
}

export async function fetchAnomalies() {
  try {
    const res = await API.get('/api/anomaly'); // if backend exposes
    return res.data;
  } catch (e) {
    return []; // graceful fallback
  }
}

export async function fetchMetrics() {
  try {
    const res = await API.get('/api/metrics');
    return res.data;
  } catch (e) {
    return null;
  }
}
