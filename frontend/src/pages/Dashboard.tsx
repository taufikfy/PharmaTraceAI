import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import MetricCard from '../components/MetricCard';
import {
  aggregateStages,
  fetchAlerts,
  fetchGraph,
  fetchMetrics,
  formatCurrencyCompact,
  formatNumber,
  MAIN_STAGES,
} from '../lib/api';
import type { AlertItem, GraphPayload, MetricsPayload } from '../types.d';
import {
  AlertIcon,
  ArrowRightIcon,
  ClockIcon,
  DollarIcon,
  GraphIcon,
  RefreshIcon,
  ShieldCheckIcon,
  UploadIcon,
} from '../components/Icons';

const STAGE_COLORS: Record<string, { bar: string; dot: string; pill: string }> = {
  'Research & Development': {
    bar: 'from-indigo-500 to-blue-500',
    dot: 'bg-indigo-500',
    pill: 'bg-indigo-50 text-indigo-700 border-indigo-200/70',
  },
  Manufacturing: {
    bar: 'from-teal-500 to-cyan-500',
    dot: 'bg-teal-500',
    pill: 'bg-teal-50 text-teal-700 border-teal-200/70',
  },
  Distribution: {
    bar: 'from-sky-500 to-blue-500',
    dot: 'bg-sky-500',
    pill: 'bg-sky-50 text-sky-700 border-sky-200/70',
  },
  Sales: {
    bar: 'from-emerald-500 to-teal-500',
    dot: 'bg-emerald-500',
    pill: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
  },
  'Post-Market': {
    bar: 'from-violet-500 to-purple-500',
    dot: 'bg-violet-500',
    pill: 'bg-violet-50 text-violet-700 border-violet-200/70',
  },
};

const SEVERITY_BADGE: Record<string, string> = {
  high: 'bg-rose-100 text-rose-700 border-rose-200',
  medium: 'bg-amber-100 text-amber-800 border-amber-200',
  low: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  info: 'bg-sky-100 text-sky-700 border-sky-200',
};

export default function Dashboard() {
  const [metrics, setMetrics] = useState<MetricsPayload | null>(null);
  const [graph, setGraph] = useState<GraphPayload>({ nodes: [], edges: [] });
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [justRefreshed, setJustRefreshed] = useState(false);
  const feedbackTimerRef = useRef<number | null>(null);

  const loadAll = async (isManual = false) => {
    if (isManual) {
      setRefreshing(true);
      setJustRefreshed(false);
    }
    try {
      const minSpin = isManual
        ? new Promise((resolve) => setTimeout(resolve, 380))
        : Promise.resolve();
      const [m, g, a] = await Promise.all([
        fetchMetrics(),
        fetchGraph(),
        fetchAlerts(),
        minSpin,
      ]);
      setMetrics(m);
      setGraph(g);
      setAlerts(a);
      setLastUpdated(new Date());
      if (isManual) {
        setJustRefreshed(true);
        if (feedbackTimerRef.current) {
          window.clearTimeout(feedbackTimerRef.current);
        }
        feedbackTimerRef.current = window.setTimeout(() => {
          setJustRefreshed(false);
        }, 2000);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadAll();
    return () => {
      if (feedbackTimerRef.current) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const stageSummary = useMemo(
    () => aggregateStages(graph.nodes || []),
    [graph.nodes]
  );

  const totals = useMemo(() => {
    let cost = 0;
    let revenue = 0;
    let time = 0;
    let maxStageCost = 0;

    MAIN_STAGES.forEach((s) => {
      const st = stageSummary[s];
      if (!st) return;
      cost += st.cost;
      revenue += st.revenue;
      time += st.time;
      if (st.cost > maxStageCost) maxStageCost = st.cost;
    });

    const highCount = alerts.filter((a) => a.severity === 'high').length;
    const medCount = alerts.filter((a) => a.severity === 'medium').length;

    return {
      cost,
      revenue,
      time,
      maxStageCost: maxStageCost || 1,
      highCount,
      medCount,
    };
  }, [stageSummary, alerts]);

  const alertsByStage = useMemo(() => {
    const map: Record<string, number> = {};
    alerts.forEach((a) => {
      map[a.stage] = (map[a.stage] || 0) + 1;
    });
    return map;
  }, [alerts]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-white border border-slate-200/80" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-96 rounded-2xl bg-white border border-slate-200/80" />
          <div className="lg:col-span-5 h-96 rounded-2xl bg-white border border-slate-200/80" />
        </div>
      </div>
    );
  }

  const prioritizedAlerts = [...alerts]
    .sort((a, b) => {
      const rank = { high: 3, medium: 2, low: 1, info: 0 };
      const diff = (rank[b.severity] ?? 0) - (rank[a.severity] ?? 0);
      if (diff !== 0) return diff;
      return (b.score ?? 0) - (a.score ?? 0);
    })
    .slice(0, 6);

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Top Action Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-teal-600">
            Executive Telemetry
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
            Supply Chain Health Overview
          </h2>
          {lastUpdated && (
            <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-slate-500 font-mono tabular-nums">
              <ClockIcon className="w-3.5 h-3.5 text-slate-400" />
              Last updated {lastUpdated.toLocaleTimeString()}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => loadAll(true)}
            disabled={refreshing}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold shadow-sm transition-all disabled:opacity-60 ${
              justRefreshed
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <RefreshIcon
              className={`w-3.5 h-3.5 ${
                refreshing
                  ? 'animate-spin text-teal-600'
                  : justRefreshed
                  ? 'text-emerald-600'
                  : ''
              }`}
            />
            {refreshing ? 'Refreshing...' : justRefreshed ? 'Updated ✓' : 'Refresh'}
          </button>

          <Link
            to="/upload"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-sm transition-all"
          >
            <UploadIcon className="w-3.5 h-3.5 text-teal-600" />
            Import Dataset
          </Link>

          <Link
            to="/graph"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-blue-600 hover:from-teal-500 hover:to-blue-500 text-xs font-semibold text-white shadow-glow transition-all"
          >
            <GraphIcon className="w-3.5 h-3.5" />
            Explore Graph
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <MetricCard
          title="Tracked Activities"
          value={formatNumber(metrics?.nodes ?? graph.nodes.length)}
          subtitle={`Across ${MAIN_STAGES.length} stages • ${metrics?.edges ?? 4} stage links`}
          tone="teal"
          icon={<GraphIcon className="w-5 h-5" />}
        />

        <MetricCard
          title="Cumulative Cost"
          value={formatCurrencyCompact(totals.cost)}
          subtitle={`Total lead time: ${formatNumber(Math.round(totals.time))} days`}
          tone="blue"
          icon={<DollarIcon className="w-5 h-5" />}
        />

        <MetricCard
          title="Total Revenue"
          value={formatCurrencyCompact(totals.revenue)}
          subtitle={
            totals.revenue >= totals.cost
              ? `Net positive +${formatCurrencyCompact(totals.revenue - totals.cost)}`
              : `Net investment ${formatCurrencyCompact(totals.revenue - totals.cost)}`
          }
          tone="emerald"
          icon={<ShieldCheckIcon className="w-5 h-5" />}
        />

        <MetricCard
          title="Active Alerts"
          value={formatNumber(metrics?.alerts ?? alerts.length)}
          subtitle={`${totals.highCount} high • ${totals.medCount} medium priority`}
          tone={totals.highCount > 0 ? 'rose' : 'amber'}
          icon={<AlertIcon className="w-5 h-5" />}
        />
      </section>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Stage Performance Breakdown */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-soft p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Lifecycle Stage Breakdown
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Cost distribution, activity volume, and lead time across each supply chain stage
              </p>
            </div>
            <Link
              to="/graph"
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 hover:text-teal-700"
            >
              Inspect pipeline
              <ArrowRightIcon className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-4 flex-1">
            {MAIN_STAGES.map((stageName, idx) => {
              const st = stageSummary[stageName];
              const style = STAGE_COLORS[stageName] ?? STAGE_COLORS['Manufacturing'];
              const pct = Math.max(
                st.cost > 0 ? 4 : 0,
                Math.round((st.cost / totals.maxStageCost) * 100)
              );
              const stageAlerts = alertsByStage[stageName] || 0;

              return (
                <div
                  key={stageName}
                  className="p-3.5 rounded-xl bg-slate-50/70 hover:bg-slate-50 border border-slate-200/60 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className="w-6 h-6 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-600 flex items-center justify-center shrink-0">
                        0{idx + 1}
                      </span>
                      <span className="font-semibold text-[13px] sm:text-sm text-slate-800 truncate">
                        {stageName}
                      </span>
                      <span
                        className={`hidden sm:inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium border shrink-0 ${style.pill}`}
                      >
                        {st.activities.length} activities
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2.5 text-xs tabular-nums shrink-0">
                      {stageAlerts > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 border border-rose-200/70 font-semibold">
                          {stageAlerts} alert{stageAlerts > 1 ? 's' : ''}
                        </span>
                      )}
                      <span className="font-mono font-semibold text-slate-800">
                        {formatCurrencyCompact(st.cost)}
                      </span>
                    </div>
                  </div>

                  {/* Proportional Cost Bar */}
                  <div className="h-2 w-full rounded-full bg-slate-200/70 overflow-hidden mb-2">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${style.bar} transition-all duration-500`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 tabular-nums">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <ClockIcon className="w-3.5 h-3.5 text-slate-400" />
                        {formatNumber(Math.round(st.time))} days
                      </span>
                      <span className="sm:hidden">
                        {st.activities.length} activities
                      </span>
                    </div>
                    <span>
                      Revenue:{' '}
                      <strong className="text-slate-700 font-semibold">
                        {formatCurrencyCompact(st.revenue)}
                      </strong>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Priority Alerts Feed */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-soft p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Priority Anomaly Alerts
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Highest-risk findings from the supply chain engine
              </p>
            </div>
            <Link
              to="/alerts"
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 hover:text-teal-700 shrink-0"
            >
              View all
              <ArrowRightIcon className="w-3.5 h-3.5" />
            </Link>
          </div>

          {prioritizedAlerts.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12 px-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/50">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
                <ShieldCheckIcon className="w-6 h-6" />
              </div>
              <div className="text-sm font-semibold text-slate-800">
                All systems nominal
              </div>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                No anomalies detected across your current supply chain dataset.
              </p>
            </div>
          ) : (
            <div className="space-y-3 flex-1 lg:overflow-y-auto lg:max-h-[470px] lg:pr-1">
              {prioritizedAlerts.map((a) => (
                <div
                  key={a.id}
                  className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/50 hover:bg-white hover:shadow-sm transition-all"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs font-bold text-slate-800 truncate">
                      {a.stage}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border shrink-0 ${
                        SEVERITY_BADGE[a.severity] ?? SEVERITY_BADGE.info
                      }`}
                    >
                      {a.severity}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {a.message}
                  </p>
                  {a.score > 0 && (
                    <div className="mt-2.5 flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            a.severity === 'high'
                              ? 'bg-rose-500'
                              : a.severity === 'medium'
                              ? 'bg-amber-500'
                              : 'bg-teal-500'
                          }`}
                          style={{ width: `${Math.min(100, Math.round(a.score * 100))}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-mono font-medium text-slate-500 tabular-nums">
                        {Math.round(a.score * 100)}%
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
