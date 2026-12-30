// src/components/SankeyChart.tsx
import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { sankey as d3Sankey, SankeyLink, SankeyNode, sankeyLinkHorizontal } from 'd3-sankey';
import type { GraphPayload, NodeType, EdgeType } from '../types.d';

type Props = {
  data: GraphPayload;
  width?: number;
  height?: number;
  onSelectStage?: (id: string | null) => void;
  anomalies?: any[];
};

export default function SankeyChart({ data, width = 900, height = 520, onSelectStage, anomalies = [] }: Props) {
  const ref = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (!data || !data.nodes) return;
    const svg = d3.select(ref.current);
    svg.selectAll('*').remove();

    const margin = { top: 10, right: 10, bottom: 10, left: 10 };
    const w = width - margin.left - margin.right;
    const h = height - margin.top - margin.bottom;

    const sankeyGen = d3Sankey<NodeType, EdgeType>()
      .nodeId((d: any) => d.id)
      .nodeWidth(24)
      .nodePadding(18)
      .extent([[1, 1], [w - 1, h - 6]]);

    // Build sankey input: nodes are the main stage labels
    const nodes = data.nodes.map((n) => ({ id: n.id, label: n.label, value: Math.max(1, (n.cost ?? n.revenue ?? 1)) }));
    const links = data.edges.map((e) => ({ source: e.from, target: e.to, value: Math.max(1, e.weight ?? 1), activities: e.activities }));

    const graph = sankeyGen({
      nodes: nodes.map((d) => Object.assign({}, d)),
      links: links.map((d) => Object.assign({}, d)),
    } as any);

    // color scale
    const color = d3.scaleOrdinal(d3.schemeCategory10 as any);

    svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('preserveAspectRatio', 'xMidYMid meet')
      .style('width', '100%')
      .style('height', 'auto')
      .style('min-height', '260px')
      .style('max-height', '520px')
      .style('font-family', 'Inter, system-ui, -apple-system, "Segoe UI", Roboto');

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    // links
    const link = g.append('g')
      .attr('fill', 'none')
      .selectAll('path')
      .data(graph.links)
      .join('path')
      .attr('d', sankeyLinkHorizontal())
      .attr('stroke', '#94a3b8')
      .attr('stroke-width', (d: any) => Math.max(2, d.width))
      .attr('opacity', 0.8)
      .on('mouseover', function (e: any, d: any) {
        d3.select(this).attr('opacity', 1).attr('stroke', '#6b7280');
      })
      .on('mouseout', function () {
        d3.select(this).attr('opacity', 0.8).attr('stroke', '#94a3b8');
      })
      .on('click', (e, d: any) => {
        // show activities detail
        if (onSelectStage) onSelectStage(d.source.id);
      });

    // nodes
    const node = g.append('g')
      .selectAll('g')
      .data(graph.nodes)
      .join('g')
      .attr('transform', (d: any) => `translate(${d.x0},${d.y0})`)
      .style('cursor', 'pointer');

    node.append('rect')
      .attr('height', (d: any) => Math.max(12, d.y1 - d.y0))
      .attr('width', (d: any) => Math.max(12, d.x1 - d.x0))
      .attr('rx', 6)
      .attr('fill', (d: any) => String(color(String(d.id))))
      .attr('stroke', '#0f172a')
      .attr('stroke-width', 0.6)
      .on('click', (e, d: any) => {
        if (onSelectStage) onSelectStage(d.id);
      })
      .on('mouseover', function () { d3.select(this).attr('opacity', 0.9); })
      .on('mouseout', function () { d3.select(this).attr('opacity', 1); });

    node.append('text')
      .attr('x', (d: any) => (d.x1 - d.x0) / 2)
      .attr('y', (d: any) => (d.y1 - d.y0) / 2)
      .attr('dy', '0.35em')
      .attr('text-anchor', 'middle')
      .style('pointer-events', 'none')
      .style('font-size', 12)
      .text((d: any) => d.id);

    // optionally highlight nodes with anomalies
    const anomalousNodeIds = new Set((anomalies || []).map((a: any) => a.nodeId || a.stage));

    node.select('rect').attr('stroke', (d: any) => anomalousNodeIds.has(d.id) ? '#ff4d4f' : '#0f172a')
      .attr('stroke-width', (d: any) => anomalousNodeIds.has(d.id) ? 3 : 0.6);

    // small legend
    const legend = svg.append('g').attr('transform', `translate(${10},${height - 40})`);
    legend.append('rect').attr('width', 10).attr('height', 10).attr('fill', '#2563eb').attr('rx', 2);
    legend.append('text').attr('x', 16).attr('y', 9).text('Stage nodes (click to inspect)').style('font-size', 12);

    // responsive: recompute sizes if window resizes (simple)
    const resizeObserver = new ResizeObserver(() => {
      // keep current viewBox; sankey already computed for fixed width
    });
    const el = ref.current;
    if (el) resizeObserver.observe(el);
    return () => resizeObserver.disconnect();
  }, [data, width, height, onSelectStage, anomalies]);

  return <svg ref={ref} />;
}
