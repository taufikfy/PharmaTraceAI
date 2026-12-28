// src/components/ForceGraph.tsx
import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import type { GraphPayload } from '../types.d';

type Props = {
  data: GraphPayload;
  onSelectStage?: (id: string | null) => void;
  width?: number;
  height?: number;
  anomalies?: any[];
};

export default function ForceGraph({ data, onSelectStage, width = 900, height = 520, anomalies = [] }: Props) {
  const ref = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const svg = d3.select(ref.current);
    svg.selectAll('*').remove();
    const w = width;
    const h = height;

    const nodes = data.nodes.map((n) => ({ ...n }));
    const links = data.edges.map((e) => ({ source: e.from, target: e.to, value: e.weight ?? 1, activities: e.activities ?? [] }));

    const color = d3.scaleOrdinal(d3.schemeCategory10 as any);

    const sim = d3.forceSimulation(nodes as any)
      .force('link', d3.forceLink(links as any).id((d: any) => d.id).distance(120).strength(0.8))
      .force('charge', d3.forceManyBody().strength(-500))
      .force('center', d3.forceCenter(w / 2, h / 2))
      .on('tick', ticked);

    svg.attr('viewBox', `0 0 ${w} ${h}`).style('width', '100%').style('height', `${h}px`);

    const g = svg.append('g');

    const link = g.append('g').attr('stroke', '#94a3b8').attr('stroke-opacity', 0.8)
      .selectAll('line')
      .data(links)
      .join('line')
      .attr('stroke-width', (d: any) => Math.max(1, Math.sqrt(d.value)));

    const node = g.append('g')
      .selectAll('g')
      .data(nodes)
      .join('g')
      .call((d3.drag<SVGGElement, any>()
        .on('start', (event: any, d: any) => {
          if (!event.active) sim.alphaTarget(0.3).restart();
          d.fx = d.x; d.fy = d.y;
        })
        .on('drag', (event: any, d: any) => {
          d.fx = event.x; d.fy = event.y;
        })
        .on('end', (event: any, d: any) => {
          if (!event.active) sim.alphaTarget(0);
          d.fx = null; d.fy = null;
        })) as any);

    node.append('circle')
      .attr('r', 22)
      .attr('fill', (d: any) => color(d.id) as string)
      .attr('stroke', '#0f172a')
      .attr('stroke-width', 0.6)
      .on('click', (e, d: any) => onSelectStage && onSelectStage(d.id));

    node.append('text')
      .attr('dy', 4)
      .attr('text-anchor', 'middle')
      .style('font-size', 11)
      .text((d: any) => d.id);

    function ticked() {
      link
        .attr('x1', (d: any) => (d.source as any).x)
        .attr('y1', (d: any) => (d.source as any).y)
        .attr('x2', (d: any) => (d.target as any).x)
        .attr('y2', (d: any) => (d.target as any).y);

      node.attr('transform', (d: any) => `translate(${d.x},${d.y})`);
    }

    // highlight anomalies
    const anomalous = new Set((anomalies || []).map((a: any) => a.nodeId || a.stage));
    node.select('circle').attr('stroke', (d: any) => anomalous.has(d.id) ? '#ff4d4f' : '#0f172a')
      .attr('stroke-width', (d: any) => anomalous.has(d.id) ? 3 : 0.6);

    return () => {
      sim.stop();
    };
  }, [data, width, height, onSelectStage, anomalies]);

  return <svg ref={ref} />;
}
