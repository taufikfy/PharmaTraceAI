import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import {
  aggregateStages,
  fetchAlerts,
  fetchGraph,
  formatCurrencyCompact,
  formatNumber,
  MAIN_STAGES,
} from '../lib/api';
import type { AlertItem, StageId, StageSummary } from '../types.d';
import {
  AlertIcon,
  ClockIcon,
  CloseIcon,
  MaximizeIcon,
  SearchIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from '../components/Icons';

const STAGE_PALETTE: Record<
  StageId,
  { start: string; end: string; short: string; badge: string }
> = {
  'Research & Development': {
    start: '#6366f1',
    end: '#3b82f6',
    short: 'R&D',
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  Manufacturing: {
    start: '#0d9488',
    end: '#06b6d4',
    short: 'MFG',
    badge: 'bg-teal-50 text-teal-700 border-teal-200',
  },
  Distribution: {
    start: '#0284c7',
    end: '#2563eb',
    short: 'DIST',
    badge: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  Sales: {
    start: '#059669',
    end: '#14b8a6',
    short: 'SALES',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  'Post-Market': {
    start: '#7c3aed',
    end: '#a855f7',
    short: 'POST',
    badge: 'bg-violet-50 text-violet-700 border-violet-200',
  },
};

export default function GraphExplorer(): JSX.Element {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);

  const [loading, setLoading] = useState(true);
  const [selectedStage, setSelectedStage] = useState<StageId | null>('Research & Development');
  const [stageData, setStageData] = useState<Record<StageId, StageSummary>>(
    () => aggregateStages([])
  );
  const [edgesData, setEdgesData] = useState<Array<{ from: string; to: string; weight: number }>>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [containerWidth, setContainerWidth] = useState<number>(880);

  // Track responsive canvas width
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width;
      if (w && w > 200) setContainerWidth(Math.round(w));
    });
    observer.observe(el);
    setContainerWidth(Math.round(el.clientWidth || 880));
    return () => observer.disconnect();
  }, []);

  // Load graph + alerts
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [graphData, alertList] = await Promise.all([
          fetchGraph(),
          fetchAlerts(),
        ]);
        if (!active) return;

        const stages = aggregateStages(graphData.nodes ?? []);
        let stageEdges =
          graphData.edges && graphData.edges.length > 0
            ? graphData.edges.map((e) => ({
                from: e.from ?? e.source ?? '',
                to: e.to ?? e.target ?? '',
                weight: Number(e.weight ?? 1),
              }))
            : MAIN_STAGES.slice(0, -1).map((s, idx) => ({
                from: s,
                to: MAIN_STAGES[idx + 1],
                weight: 1,
              }));

        // Filter out illegal R&D -> Post-Market shortcut if present
        stageEdges = stageEdges.filter(
          (e) =>
            !(
              e.from === 'Research & Development' &&
              e.to === 'Post-Market'
            ) &&
            e.from &&
            e.to
        );

        setStageData(stages);
        setEdgesData(stageEdges);
        setAlerts(alertList);
      } catch (err) {
        console.error('Graph load error:', err);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const alertsByStage = useMemo(() => {
    const map: Record<string, AlertItem[]> = {};
    alerts.forEach((a) => {
      if (!map[a.stage]) map[a.stage] = [];
      map[a.stage].push(a);
    });
    return map;
  }, [alerts]);

  const riskAlertStages = useMemo(() => {
    const set = new Set<string>();
    alerts.forEach((a) => {
      if (a.severity === 'high' || a.severity === 'medium') {
        set.add(a.stage);
      }
    });
    // Fallback: if all alerts are info/low, still mark stages that have any alert
    if (set.size === 0) {
      alerts.forEach((a) => set.add(a.stage));
    }
    return set;
  }, [alerts]);

  // Draw responsive interactive D3 supply chain graph
  useEffect(() => {
    if (loading) return;
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const width = Math.max(640, containerWidth);
    const height = containerWidth < 640 ? 360 : 470;

    svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('preserveAspectRatio', 'xMidYMid meet');

    // SVG defs: gradients, shadow filter, arrow marker
    const defs = svg.append('defs');

    MAIN_STAGES.forEach((stage, i) => {
      const p = STAGE_PALETTE[stage];
      const grad = defs
        .append('linearGradient')
        .attr('id', `stage-grad-${i}`)
        .attr('x1', '0%')
        .attr('y1', '0%')
        .attr('x2', '100%')
        .attr('y2', '100%');
      grad.append('stop').attr('offset', '0%').attr('stop-color', p.start);
      grad.append('stop').attr('offset', '100%').attr('stop-color', p.end);
    });

    const edgeGrad = defs
      .append('linearGradient')
      .attr('id', 'edge-grad')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '100%')
      .attr('y2', '0%');
    edgeGrad.append('stop').attr('offset', '0%').attr('stop-color', '#94a3b8');
    edgeGrad.append('stop').attr('offset', '100%').attr('stop-color', '#0d9488');

    const filter = defs
      .append('filter')
      .attr('id', 'node-shadow')
      .attr('x', '-30%')
      .attr('y', '-30%')
      .attr('width', '160%')
      .attr('height', '160%');
    filter
      .append('feDropShadow')
      .attr('dx', 0)
      .attr('dy', 8)
      .attr('stdDeviation', 8)
      .attr('flood-color', '#0f172a')
      .attr('flood-opacity', 0.14);

    defs
      .append('marker')
      .attr('id', 'flow-arrow')
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 8)
      .attr('refY', 0)
      .attr('markerWidth', 6)
      .attr('markerHeight', 6)
      .attr('orient', 'auto')
      .append('path')
      .attr('d', 'M0,-4.5L9,0L0,4.5Z')
      .attr('fill', '#0d9488');

    const viewport = svg.append('g').attr('class', 'viewport');

    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.65, 2.4])
      .on('zoom', (event) => {
        viewport.attr('transform', event.transform);
      });

    zoomBehaviorRef.current = zoom;
    svg.call(zoom);

    const padX = width < 720 ? 64 : 95;
    const centerY = height / 2 - 12;

    const xScale = d3
      .scalePoint<StageId>()
      .domain(MAIN_STAGES)
      .range([padX, width - padX]);

    const nodes = MAIN_STAGES.map((id, idx) => {
      const sd = stageData[id];
      return {
        ...sd,
        idx,
        x: xScale(id) ?? padX,
        y: centerY + (idx % 2 === 0 ? -16 : 16),
      };
    });

    const nodeById = new Map(nodes.map((n) => [n.id, n]));
    const validEdges = edgesData.filter(
      (e) => nodeById.has(e.from as StageId) && nodeById.has(e.to as StageId)
    );
    const maxWeight = d3.max(validEdges, (d) => d.weight) ?? 1;

    const linkGroup = viewport.append('g').attr('class', 'links');
    const nodeGroup = viewport.append('g').attr('class', 'nodes');

    const nodeRadius = 44;

    // Curved directional links
    linkGroup
      .selectAll('path')
      .data(validEdges)
      .join('path')
      .attr('fill', 'none')
      .attr('stroke', 'url(#edge-grad)')
      .attr('stroke-opacity', 0.65)
      .attr('stroke-linecap', 'round')
      .attr('stroke-width', (d) => Math.max(3, (d.weight / maxWeight) * 6))
      .attr('marker-end', 'url(#flow-arrow)')
      .attr('d', (d) => {
        const s = nodeById.get(d.from as StageId)!;
        const t = nodeById.get(d.to as StageId)!;
        const dx = t.x - s.x;
        const dy = t.y - s.y;
        const dist = Math.hypot(dx, dy) || 1;
        const startX = s.x + (dx / dist) * (nodeRadius + 6);
        const startY = s.y + (dy / dist) * (nodeRadius + 6);
        const endX = t.x - (dx / dist) * (nodeRadius + 12);
        const endY = t.y - (dy / dist) * (nodeRadius + 12);
        const midX = (startX + endX) / 2;
        const arch = (startY + endY) / 2 - 46;
        return `M${startX},${startY} Q${midX},${arch} ${endX},${endY}`;
      })
      .style('cursor', 'pointer')
      .on('mouseover', function () {
        d3.select(this).transition().duration(150).attr('stroke-opacity', 1);
      })
      .on('mouseout', function () {
        d3.select(this).transition().duration(150).attr('stroke-opacity', 0.65);
      })
      .on('click', (_, d) => {
        if (MAIN_STAGES.includes(d.from as StageId)) {
          setSelectedStage(d.from as StageId);
        }
      });

    // Stage nodes
    const stageNodes = nodeGroup
      .selectAll('g.stage-node')
      .data(nodes)
      .join('g')
      .attr('class', 'stage-node')
      .attr('transform', (d) => `translate(${d.x},${d.y})`)
      .style('cursor', 'pointer')
      .on('click', (_, d) => setSelectedStage(d.id));

    // Selection halo
    stageNodes
      .filter((d) => d.id === selectedStage)
      .append('circle')
      .attr('r', nodeRadius + 13)
      .attr('fill', 'rgba(13, 148, 136, 0.12)')
      .attr('stroke', '#0d9488')
      .attr('stroke-width', 2)
      .attr('stroke-dasharray', '5 4');

    // Alert outer ring
    stageNodes
      .filter((d) => riskAlertStages.has(d.id))
      .append('circle')
      .attr('r', nodeRadius + 6)
      .attr('fill', 'none')
      .attr('stroke', '#f43f5e')
      .attr('stroke-width', 2.5)
      .attr('stroke-opacity', 0.85);

    // Main circle
    stageNodes
      .append('circle')
      .attr('r', nodeRadius)
      .attr('fill', (d) => `url(#stage-grad-${d.idx})`)
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 3)
      .attr('filter', 'url(#node-shadow)');

    // Stage short code inside circle
    stageNodes
      .append('text')
      .attr('y', -4)
      .attr('text-anchor', 'middle')
      .style('fill', '#ffffff')
      .style('font-family', '"Plus Jakarta Sans", Inter, sans-serif')
      .style('font-size', '14px')
      .style('font-weight', '800')
      .style('letter-spacing', '0.04em')
      .text((d) => STAGE_PALETTE[d.id].short);

    // Activity count inside circle
    stageNodes
      .append('text')
      .attr('y', 15)
      .attr('text-anchor', 'middle')
      .style('fill', 'rgba(255,255,255,0.88)')
      .style('font-size', '11px')
      .style('font-weight', '500')
      .text((d) => `${d.activities.length} act.`);

    // Alert count badge on top-right of node
    const badgeNodes = stageNodes.filter((d) => (alertsByStage[d.id]?.length ?? 0) > 0);
    badgeNodes
      .append('circle')
      .attr('cx', 32)
      .attr('cy', -32)
      .attr('r', 12)
      .attr('fill', '#e11d48')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 2);

    badgeNodes
      .append('text')
      .attr('x', 32)
      .attr('y', -28)
      .attr('text-anchor', 'middle')
      .style('fill', '#ffffff')
      .style('font-size', '10px')
      .style('font-weight', '700')
      .text((d) => alertsByStage[d.id]?.length ?? 0);

    // Full stage name below circle
    stageNodes
      .append('text')
      .attr('y', nodeRadius + 24)
      .attr('text-anchor', 'middle')
      .style('fill', '#0f172a')
      .style('font-family', '"Plus Jakarta Sans", Inter, sans-serif')
      .style('font-size', '12.5px')
      .style('font-weight', '700')
      .text((d) => d.label);

    // Compact cost label below stage name
    stageNodes
      .append('text')
      .attr('y', nodeRadius + 41)
      .attr('text-anchor', 'middle')
      .style('fill', '#64748b')
      .style('font-family', '"JetBrains Mono", monospace')
      .style('font-size', '11px')
      .style('font-weight', '500')
      .text((d) => formatCurrencyCompact(d.cost));
  }, [loading, stageData, edgesData, alertsByStage, riskAlertStages, selectedStage, containerWidth]);

  const handleZoom = (factor: number) => {
    if (!svgRef.current || !zoomBehaviorRef.current) return;
    d3.select(svgRef.current)
      .transition()
      .duration(220)
      .call(zoomBehaviorRef.current.scaleBy, factor);
  };

  const handleResetZoom = () => {
    if (!svgRef.current || !zoomBehaviorRef.current) return;
    d3.select(svgRef.current)
      .transition()
      .duration(250)
      .call(zoomBehaviorRef.current.transform, d3.zoomIdentity);
  };

  const activeStage = selectedStage ? stageData[selectedStage] : null;
  const activeStageAlerts = selectedStage ? alertsByStage[selectedStage] ?? [] : [];

  const filteredActivities = useMemo(() => {
    if (!activeStage) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeStage.activities;
    return activeStage.activities.filter(
      (a) =>
        a.activity.toLowerCase().includes(q) ||
        (a.description || '').toLowerCase().includes(q)
    );
  }, [activeStage, searchQuery]);

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Quick Stage Pill Selector (super handy on mobile & desktop) */}
      <div className="flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto pb-1 sm:pb-0 -mx-1 px-1">
        {MAIN_STAGES.map((stage) => {
          const isSelected = selectedStage === stage;
          const count = alertsByStage[stage]?.length ?? 0;
          return (
            <button
              key={stage}
              type="button"
              onClick={() => {
                setSelectedStage(stage);
                setSearchQuery('');
              }}
              className={`shrink-0 inline-flex items-center gap-2 px-3 sm:px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
                isSelected
                  ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
              }`}
            >
              <span>{stage}</span>
              {count > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                    isSelected
                      ? 'bg-rose-500 text-white'
                      : 'bg-rose-50 text-rose-600'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Main Responsive Split Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Interactive Canvas Card */}
        <div className="xl:col-span-8 bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
          <div className="px-3.5 sm:px-5 py-3 sm:py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                <span className="w-2.5 h-2.5 rounded-full bg-teal-500" />
                Stage Node
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full ring-2 ring-rose-500 bg-white" />
                Alert Flagged
              </span>
              <span className="sm:hidden text-[11px] text-slate-400">
                Swipe horizontally &amp; tap stage
              </span>
              <span className="hidden sm:inline text-slate-400">
                Scroll to zoom • Drag to pan • Click stage to inspect
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleZoom(1.2)}
                title="Zoom in"
                className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              >
                <ZoomInIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleZoom(0.82)}
                title="Zoom out"
                className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              >
                <ZoomOutIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleResetZoom}
                title="Reset view"
                className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              >
                <MaximizeIcon className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            ref={containerRef}
            className="relative w-full bg-slate-50/60 bg-grid-pattern overflow-x-auto"
          >
            {loading ? (
              <div className="h-[320px] sm:h-[470px] flex items-center justify-center text-sm text-slate-400">
                Rendering supply chain topology...
              </div>
            ) : (
              <svg
                ref={svgRef}
                className="w-full min-w-[640px] h-[320px] sm:h-[470px] block"
              />
            )}
          </div>
        </div>

        {/* Stage Inspector Sidebar */}
        <aside className="xl:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-soft flex flex-col xl:h-[526px]">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Stage Inspector
              </div>
              <h3 className="font-display text-base font-bold text-slate-900 truncate">
                {activeStage ? activeStage.label : 'No Stage Selected'}
              </h3>
            </div>
            {activeStage && (
              <button
                type="button"
                onClick={() => setSelectedStage(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                aria-label="Clear selection"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            )}
          </div>

          {!activeStage ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-slate-500">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                <SearchIcon className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-slate-700">
                Select a lifecycle stage
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Click any node on the graph or pill above to inspect activities, costs, and alerts.
              </p>
            </div>
          ) : (
            <div className="flex-1 flex flex-col min-h-0 p-3.5 sm:p-5 gap-3.5 sm:gap-4">
              {/* Stage KPI Strip */}
              <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                <div className="p-2.5 sm:p-3 rounded-xl bg-slate-50 border border-slate-200/60">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Cost
                  </div>
                  <div className="mt-1 font-mono text-xs sm:text-sm font-bold text-slate-900 tabular-nums truncate">
                    {formatCurrencyCompact(activeStage.cost)}
                  </div>
                </div>
                <div className="p-2.5 sm:p-3 rounded-xl bg-slate-50 border border-slate-200/60">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Revenue
                  </div>
                  <div className="mt-1 font-mono text-xs sm:text-sm font-bold text-emerald-700 tabular-nums truncate">
                    {formatCurrencyCompact(activeStage.revenue)}
                  </div>
                </div>
                <div className="p-2.5 sm:p-3 rounded-xl bg-slate-50 border border-slate-200/60">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Lead Time
                  </div>
                  <div className="mt-1 font-mono text-xs sm:text-sm font-bold text-slate-900 tabular-nums truncate">
                    {formatNumber(Math.round(activeStage.time))}d
                  </div>
                </div>
              </div>

              {/* Stage-specific Alerts */}
              {activeStageAlerts.length > 0 && (
                <div className="rounded-xl bg-rose-50/70 border border-rose-200/70 p-3 space-y-2 xl:max-h-36 xl:overflow-y-auto">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-700">
                    <AlertIcon className="w-3.5 h-3.5" />
                    {activeStageAlerts.length} Stage Alert
                    {activeStageAlerts.length > 1 ? 's' : ''}
                  </div>
                  {activeStageAlerts.map((al) => (
                    <div
                      key={al.id}
                      className="text-xs text-rose-900/90 leading-snug bg-white/80 rounded-lg px-2.5 py-1.5 border border-rose-100"
                    >
                      {al.message}
                    </div>
                  ))}
                </div>
              )}

              {/* Activity Search */}
              <div className="relative">
                <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${activeStage.activities.length} activities...`}
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-teal-500/25 focus:border-teal-500 transition-all"
                />
              </div>

              {/* Scrollable Activities List */}
              <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 max-h-[320px] xl:max-h-none">
                {filteredActivities.length === 0 ? (
                  <div className="text-center py-8 text-xs text-slate-400">
                    No matching activities found.
                  </div>
                ) : (
                  filteredActivities.map((a, idx) => (
                    <div
                      key={a.id ?? idx}
                      className="p-3 rounded-xl border border-slate-200/70 bg-slate-50/50 hover:bg-white hover:border-slate-300/80 transition-all"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-xs text-slate-900">
                          {a.activity}
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-500 shrink-0">
                          <ClockIcon className="w-3 h-3 text-slate-400" />
                          {a.time}d
                        </span>
                      </div>

                      {a.description && (
                        <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                          {a.description}
                        </p>
                      )}

                      <div className="mt-2 pt-2 border-t border-slate-200/60 flex items-center justify-between text-[11px] font-mono tabular-nums">
                        <span className="text-slate-600">
                          Cost:{' '}
                          <strong className="text-slate-900">
                            ${formatNumber(a.cost)}
                          </strong>
                        </span>
                        <span className="text-slate-600">
                          Rev:{' '}
                          <strong className="text-emerald-700">
                            ${formatNumber(a.revenue)}
                          </strong>
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
