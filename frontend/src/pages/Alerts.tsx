import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchAlerts } from '../lib/api';
import type { AlertItem, AlertSeverity } from '../types.d';
import {
  AlertIcon,
  ClockIcon,
  RefreshIcon,
  SearchIcon,
  ShieldCheckIcon,
} from '../components/Icons';

type FilterTab = 'all' | AlertSeverity;

const SEVERITY_STYLES: Record<
  AlertSeverity,
  { badge: string; bar: string; dot: string }
> = {
  high: {
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
    bar: 'bg-rose-500',
    dot: 'bg-rose-500',
  },
  medium: {
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    bar: 'bg-amber-500',
    dot: 'bg-amber-500',
  },
  low: {
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    bar: 'bg-emerald-500',
    dot: 'bg-emerald-500',
  },
  info: {
    badge: 'bg-sky-50 text-sky-700 border-sky-200',
    bar: 'bg-sky-500',
    dot: 'bg-sky-500',
  },
};

export default function Alerts() {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [query, setQuery] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [justSynced, setJustSynced] = useState(false);
  const feedbackTimerRef = useRef<number | null>(null);

  const loadAlerts = useCallback(async (isManual = false) => {
    if (isManual) {
      setRefreshing(true);
      setJustSynced(false);
    }
    try {
      const minSpin = isManual
        ? new Promise((resolve) => setTimeout(resolve, 380))
        : Promise.resolve();
      const [data] = await Promise.all([fetchAlerts(), minSpin]);
      setAlerts(data);
      setLastUpdated(new Date());
      if (isManual) {
        setJustSynced(true);
        if (feedbackTimerRef.current) {
          window.clearTimeout(feedbackTimerRef.current);
        }
        feedbackTimerRef.current = window.setTimeout(() => {
          setJustSynced(false);
        }, 2000);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAlerts();
    const interval = setInterval(() => loadAlerts(false), 10_000);
    return () => {
      clearInterval(interval);
      if (feedbackTimerRef.current) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, [loadAlerts]);

  const counts = useMemo(() => {
    return {
      all: alerts.length,
      high: alerts.filter((a) => a.severity === 'high').length,
      medium: alerts.filter((a) => a.severity === 'medium').length,
      low: alerts.filter((a) => a.severity === 'low').length,
      info: alerts.filter((a) => a.severity === 'info').length,
    };
  }, [alerts]);

  const filteredAlerts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return alerts
      .filter((a) => (filter === 'all' ? true : a.severity === filter))
      .filter((a) => {
        if (!q) return true;
        return (
          a.stage.toLowerCase().includes(q) ||
          a.message.toLowerCase().includes(q) ||
          (a.activity || '').toLowerCase().includes(q) ||
          a.id.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const rank: Record<AlertSeverity, number> = {
          high: 3,
          medium: 2,
          low: 1,
          info: 0,
        };
        const d = (rank[b.severity] ?? 0) - (rank[a.severity] ?? 0);
        if (d !== 0) return d;
        return (b.score ?? 0) - (a.score ?? 0);
      });
  }, [alerts, filter, query]);

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Severity Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          {
            key: 'all' as FilterTab,
            label: 'Total Alerts',
            value: counts.all,
            ring: 'border-slate-200',
            text: 'text-slate-900',
            dot: 'bg-slate-500',
          },
          {
            key: 'high' as FilterTab,
            label: 'High Risk',
            value: counts.high,
            ring: 'border-rose-200/80',
            text: 'text-rose-700',
            dot: 'bg-rose-500',
          },
          {
            key: 'medium' as FilterTab,
            label: 'Medium Risk',
            value: counts.medium,
            ring: 'border-amber-200/80',
            text: 'text-amber-700',
            dot: 'bg-amber-500',
          },
          {
            key: 'info' as FilterTab,
            label: 'Info / Insights',
            value: counts.info + counts.low,
            ring: 'border-sky-200/80',
            text: 'text-sky-700',
            dot: 'bg-sky-500',
          },
        ].map((card) => {
          const isActive = filter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setFilter(card.key)}
              className={`text-left p-4 rounded-2xl bg-white border transition-all shadow-soft hover:shadow-elevated ${
                isActive
                  ? 'ring-2 ring-teal-500/40 border-teal-500'
                  : card.ring
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {card.label}
                </span>
                <span className={`w-2 h-2 rounded-full ${card.dot}`} />
              </div>
              <div
                className={`mt-2 font-display text-2xl sm:text-3xl font-bold tabular-nums ${card.text}`}
              >
                {card.value}
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by stage, activity, or anomaly reason..."
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-teal-500/25 focus:border-teal-500 transition-all"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex max-w-full overflow-x-auto p-1 rounded-xl bg-slate-100 border border-slate-200/70">
            {(['all', 'high', 'medium', 'low', 'info'] as FilterTab[]).map(
              (tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`shrink-0 px-2.5 sm:px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-all ${
                    filter === tab
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {tab}
                </button>
              )
            )}
          </div>

          <button
            type="button"
            onClick={() => loadAlerts(true)}
            disabled={refreshing}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-all disabled:opacity-60 ${
              justSynced
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <RefreshIcon
              className={`w-3.5 h-3.5 ${
                refreshing
                  ? 'animate-spin text-teal-600'
                  : justSynced
                  ? 'text-emerald-600'
                  : ''
              }`}
            />
            {refreshing ? 'Syncing...' : justSynced ? 'Synced ✓' : 'Sync'}
          </button>
        </div>
      </div>

      {/* Main Content */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft p-8 text-center text-sm text-slate-400">
          Loading anomaly alerts...
        </div>
      ) : filteredAlerts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft p-12 text-center flex flex-col items-center">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
            <ShieldCheckIcon className="w-6 h-6" />
          </div>
          <div className="font-display text-base font-bold text-slate-900">
            {alerts.length === 0
              ? 'No anomalies detected'
              : 'No matching alerts'}
          </div>
          <p className="text-xs text-slate-500 mt-1 max-w-sm">
            {alerts.length === 0
              ? 'Your current supply chain graph shows no active risk alerts.'
              : 'Try adjusting your search query or switching the severity filter.'}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="hidden md:block bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 px-5">Stage / Scope</th>
                    <th className="py-3.5 px-5">Finding &amp; Anomaly Score</th>
                    <th className="py-3.5 px-5">Severity</th>
                    <th className="py-3.5 px-5 text-right">Detected</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAlerts.map((a) => {
                    const style = SEVERITY_STYLES[a.severity] ?? SEVERITY_STYLES.info;
                    return (
                      <tr
                        key={a.id}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="py-4 px-5 align-top whitespace-nowrap">
                          <div className="font-semibold text-slate-900">
                            {a.stage}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                            {a.id}
                          </div>
                        </td>
                        <td className="py-4 px-5 align-top max-w-xl">
                          <div className="text-slate-700 leading-relaxed">
                            {a.message}
                          </div>
                          {a.score > 0 && (
                            <div className="mt-2 flex items-center gap-2.5 max-w-xs">
                              <div className="flex-1 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${style.bar}`}
                                  style={{
                                    width: `${Math.min(
                                      100,
                                      Math.round(a.score * 100)
                                    )}%`,
                                  }}
                                />
                              </div>
                              <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                                {Math.round(a.score * 100)}% risk
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="py-4 px-5 align-top whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border ${style.badge}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
                            {a.severity}
                          </span>
                        </td>
                        <td className="py-4 px-5 align-top whitespace-nowrap text-right text-xs text-slate-500 font-mono tabular-nums">
                          {new Date(a.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                          <div className="text-[11px] text-slate-400">
                            {new Date(a.timestamp).toLocaleDateString()}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {lastUpdated && (
              <div className="px-5 py-2.5 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                <span>
                  Showing {filteredAlerts.length} of {alerts.length} alerts
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ClockIcon className="w-3.5 h-3.5" />
                  Auto-sync every 10s • Last updated{' '}
                  {lastUpdated.toLocaleTimeString()}
                </span>
              </div>
            )}
          </div>

          {/* Mobile Stacked Card View */}
          <div className="md:hidden space-y-3">
            {filteredAlerts.map((a) => {
              const style = SEVERITY_STYLES[a.severity] ?? SEVERITY_STYLES.info;
              return (
                <div
                  key={a.id}
                  className="bg-white rounded-2xl border border-slate-200/80 shadow-soft p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <AlertIcon className="w-4 h-4 text-slate-400 shrink-0" />
                      <span className="font-semibold text-sm text-slate-900 truncate">
                        {a.stage}
                      </span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border shrink-0 ${style.badge}`}
                    >
                      {a.severity}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    {a.message}
                  </p>

                  {a.score > 0 && (
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${style.bar}`}
                          style={{
                            width: `${Math.min(100, Math.round(a.score * 100))}%`,
                          }}
                        />
                      </div>
                      <span className="text-[11px] font-mono text-slate-500">
                        {Math.round(a.score * 100)}%
                      </span>
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 font-mono">
                    <span>{a.id}</span>
                    <span>{new Date(a.timestamp).toLocaleString()}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
