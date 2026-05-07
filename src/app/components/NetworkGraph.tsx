import { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';

// ─── Types ────────────────────────────────────────────────────────────────────

export type NodeType  = 'domain' | 'ip';
export type RiskLevel = 'critical' | 'high' | 'medium' | 'low';

export interface GNode {
  id:    string;
  label: string;
  type:  NodeType;
  depth: number;
  risk?: RiskLevel;
}

export interface GLink {
  source: string;
  target: string;
}

interface SimNode extends GNode, d3.SimulationNodeDatum {}
// eslint-disable-next-line @typescript-eslint/no-empty-interface
interface SimLink extends d3.SimulationLinkDatum<SimNode> {}

interface Props {
  nodes:       GNode[];
  links:       GLink[];
  onNodeClick: (id: string, type: NodeType) => void;
  isDark:      boolean;
}

interface TooltipState { x: number; y: number; node: GNode }

// ─── Colour helpers ───────────────────────────────────────────────────────────

const RISK_CLR_D = { critical: '#f43f5e', high: '#fb923c', medium: '#fbbf24', low: '#34d399' };
const RISK_CLR_L = { critical: '#e11d48', high: '#ea580c', medium: '#d97706', low: '#059669' };
const RISK_LBL   = { critical: 'Критический', high: 'Высокий', medium: 'Средний', low: 'Низкий' };

function nodeColor(n: GNode, dark: boolean): string {
  if (n.risk) return (dark ? RISK_CLR_D : RISK_CLR_L)[n.risk];
  if (n.depth === 0) return dark ? '#0891b2' : '#0e7490';
  if (n.type  === 'ip') return dark ? '#818cf8' : '#6366f1';
  return dark ? '#60a5fa' : '#3b82f6';
}

function nodeRadius(n: GNode): number {
  if (n.depth === 0) return 22;
  if (n.depth === 1) return 14;
  if (n.depth === 2) return 10;
  return 8;
}

function shorten(s: string, max: number): string {
  return s.length <= max ? s : s.slice(0, max - 1) + '…';
}

// ─── Component ────────────────────────────────────────────────────────────────

export function NetworkGraph({ nodes, links, onNodeClick, isDark }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const graphRef     = useRef<HTMLDivElement>(null);
  const cbRef        = useRef(onNodeClick);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  // Keep callback ref fresh so D3 closures never go stale
  useEffect(() => { cbRef.current = onNodeClick; }, [onNodeClick]);

  useEffect(() => {
    const container = containerRef.current;
    const graphEl = graphRef.current;
    if (!container || !graphEl) return;

    d3.select(graphEl).selectAll('*').remove();
    setTooltip(null);

    const W = 900, H = 380;

    // ── Deep-copy nodes/links for D3 mutation ─────────────────────────────────
    const simNodes: SimNode[] = nodes.map(n => ({ ...n }));
    const simLinks: SimLink[] = links.map(l => ({ source: l.source, target: l.target }));

    // ── Pre-position radially so initial layout is clean ──────────────────────
    const byDepth = new Map<number, SimNode[]>();
    simNodes.forEach(n => { if (!byDepth.has(n.depth)) byDepth.set(n.depth, []); byDepth.get(n.depth)!.push(n); });
    byDepth.forEach((ns, depth) => {
      if (depth === 0) {
        ns[0].x = W / 2; ns[0].y = H / 2;
        ns[0].fx = W / 2; ns[0].fy = H / 2; // pin center
      } else {
        const r = depth * 115 + 20;
        ns.forEach((n, i) => {
          const angle = (i / ns.length) * Math.PI * 2 - Math.PI / 2;
          n.x = W / 2 + r * Math.cos(angle);
          n.y = H / 2 + r * Math.sin(angle);
        });
      }
    });

    // ── SVG ───────────────────────────────────────────────────────────────────
    const svg = d3.select(graphEl)
      .append('svg')
      .attr('viewBox', `0 0 ${W} ${H}`)
      .style('width', '100%')
      .style('height', '100%')
      .style('display', 'block');

    // Glow filter for center node
    const defs   = svg.append('defs');
    const filter = defs.append('filter').attr('id', 'node-glow').attr('x', '-50%').attr('y', '-50%').attr('width', '200%').attr('height', '200%');
    filter.append('feGaussianBlur').attr('in', 'SourceGraphic').attr('stdDeviation', '4').attr('result', 'blur');
    const merge  = filter.append('feMerge');
    merge.append('feMergeNode').attr('in', 'blur');
    merge.append('feMergeNode').attr('in', 'SourceGraphic');

    // Zoom
    const g    = svg.append('g');
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.35, 3.5])
      .on('zoom', e => g.attr('transform', e.transform));
    svg.call(zoom);

    // ── Force simulation ──────────────────────────────────────────────────────
    const sim = d3.forceSimulation<SimNode>(simNodes)
      .force('link',
        d3.forceLink<SimNode, SimLink>(simLinks)
          .id(d => d.id)
          .distance(d => {
            const mx = Math.max((d.source as SimNode).depth, (d.target as SimNode).depth);
            return mx <= 1 ? 125 : mx === 2 ? 95 : 75;
          })
          .strength(0.7),
      )
      .force('charge', d3.forceManyBody<SimNode>().strength(d => d.depth === 0 ? -600 : -220))
      .force('collision', d3.forceCollide<SimNode>(d => nodeRadius(d) + 12))
      .alphaDecay(0.025)
      .velocityDecay(0.42);

    // ── Theme colours ─────────────────────────────────────────────────────────
    const clrLink      = isDark ? 'rgba(148,163,184,0.11)' : 'rgba(100,116,139,0.16)';
    const clrLinkHi    = isDark ? 'rgba(6,182,212,0.65)'   : 'rgba(8,145,178,0.75)';
    const clrText      = isDark ? '#64748b' : '#94a3b8';
    const clrTextCtr   = isDark ? '#e2e8f0' : '#1e293b';

    // ── Links ─────────────────────────────────────────────────────────────────
    const linkSel = g.append('g').attr('class', 'links')
      .selectAll<SVGLineElement, SimLink>('line')
      .data(simLinks).join('line')
      .attr('stroke', clrLink)
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', d => ((d.target as SimNode).depth ?? 0) >= 2 ? '4,3' : 'none');

    // ── Node groups ───────────────────────────────────────────────────────────
    const nodeGrp = g.append('g').attr('class', 'nodes')
      .selectAll<SVGGElement, SimNode>('g')
      .data(simNodes).join('g')
      .attr('class', d => `graph-node depth-${d.depth}`)
      .style('cursor', d => d.depth === 0 ? 'default' : d.type === 'domain' ? 'pointer' : 'default')
      .call(
        d3.drag<SVGGElement, SimNode>()
          .on('start', (e, d) => { if (!e.active) sim.alphaTarget(0.3).restart(); d.fx = d.x; d.fy = d.y; })
          .on('drag',  (e, d) => { d.fx = e.x; d.fy = e.y; })
          .on('end',   (e, d) => {
            if (!e.active) sim.alphaTarget(0);
            if (d.depth !== 0) { d.fx = null; d.fy = null; }
          }),
      );

    // ── Draw each node ────────────────────────────────────────────────────────
    nodeGrp.each(function(d) {
      const el      = d3.select(this);
      const color   = nodeColor(d, isDark);
      const r       = nodeRadius(d);
      const isCenter = d.depth === 0;

      if (isCenter) {
        el.append('circle').attr('r', r + 9)
          .attr('fill', 'none')
          .attr('stroke', color).attr('stroke-width', 1).attr('stroke-opacity', 0.22).attr('stroke-dasharray', '4,3');
        el.append('circle').attr('r', r + 4)
          .attr('fill', 'none')
          .attr('stroke', color).attr('stroke-width', 1).attr('stroke-opacity', 0.18);
      }

      if (d.type === 'domain') {
        el.append('circle').attr('class', 'node-shape')
          .attr('r', r)
          .attr('fill', color).attr('fill-opacity', isCenter ? 1 : 0.78)
          .attr('stroke', color).attr('stroke-width', isCenter ? 2.5 : 1.5)
          .attr('stroke-opacity', isCenter ? 0.85 : 0.38)
          .attr('filter', isCenter ? 'url(#node-glow)' : 'none');
      } else {
        const s = r * 1.55;
        el.append('rect').attr('class', 'node-shape')
          .attr('x', -s / 2).attr('y', -s / 2).attr('width', s).attr('height', s)
          .attr('transform', 'rotate(45)')
          .attr('fill', color).attr('fill-opacity', 0.78)
          .attr('stroke', color).attr('stroke-width', 1.5).attr('stroke-opacity', 0.38);
      }

      const labelDy = r + (isCenter ? 16 : d.depth === 1 ? 13 : 11);
      el.append('text')
        .text(shorten(d.label, isCenter ? 24 : d.depth === 1 ? 18 : 14))
        .attr('dy', labelDy)
        .attr('text-anchor', 'middle')
        .attr('font-size', isCenter ? '11px' : d.depth === 1 ? '9.5px' : '8.5px')
        .attr('font-weight', isCenter ? '600' : '400')
        .attr('font-family', '"ui-monospace","SFMono-Regular","Menlo",monospace')
        .attr('fill', isCenter ? clrTextCtr : clrText)
        .style('pointer-events', 'none').style('user-select', 'none');
    });

    // ── Interaction ───────────────────────────────────────────────────────────
    nodeGrp
      .on('mouseenter', (event, d) => {
        const nd = d as SimNode;
        const ev = event as MouseEvent;
        if (nd.depth === 0) return;
        const rect = container.getBoundingClientRect();
        setTooltip({ x: ev.clientX - rect.left, y: ev.clientY - rect.top, node: nd });

        // Highlight connected links
        linkSel
          .attr('stroke', (l) => {
            const s = (l.source as SimNode).id, t = (l.target as SimNode).id;
            return s === nd.id || t === nd.id ? clrLinkHi : clrLink;
          })
          .attr('stroke-width', (l) => {
            const s = (l.source as SimNode).id, t = (l.target as SimNode).id;
            return s === nd.id || t === nd.id ? 2 : 1;
          });

        // Highlight node shape
        nodeGrp.filter((fd) => (fd as SimNode).id === nd.id)
          .selectAll('.node-shape')
          .attr('fill-opacity', 1)
          .attr('stroke-opacity', 0.85);
      })
      .on('mousemove', (event, d) => {
        const nd = d as SimNode;
        const ev = event as MouseEvent;
        if (nd.depth === 0) return;
        const rect = container.getBoundingClientRect();
        setTooltip(p => p ? { ...p, x: ev.clientX - rect.left, y: ev.clientY - rect.top } : null);
      })
      .on('mouseleave', (_event, d) => {
        const nd = d as SimNode;
        if (nd.depth === 0) return;
        setTooltip(null);
        linkSel.attr('stroke', clrLink).attr('stroke-width', 1);
        nodeGrp.filter((fd) => (fd as SimNode).id === nd.id)
          .selectAll('.node-shape')
          .attr('fill-opacity', 0.78)
          .attr('stroke-opacity', 0.38);
      })
      .on('click', (_event, d) => {
        const nd = d as SimNode;
        if (nd.depth === 0 || nd.type === 'ip') return;
        cbRef.current(nd.id, nd.type);
      });

    // ── Tick ──────────────────────────────────────────────────────────────────
    sim.on('tick', () => {
      linkSel
        .attr('x1', (d: SimLink) => (d.source as SimNode).x ?? 0)
        .attr('y1', (d: SimLink) => (d.source as SimNode).y ?? 0)
        .attr('x2', (d: SimLink) => (d.target as SimNode).x ?? 0)
        .attr('y2', (d: SimLink) => (d.target as SimNode).y ?? 0);
      nodeGrp.attr('transform', (d: SimNode) => `translate(${d.x ?? 0},${d.y ?? 0})`);
    });

    return () => {
      sim.stop();
      if (graphEl) {
        d3.select(graphEl).selectAll('*').remove();
      }
      setTooltip(null);
    };
  }, [nodes, links, isDark]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div ref={containerRef} className="relative w-full h-[380px] select-none">
      <div ref={graphRef} className="absolute inset-0" />
      {/* Tooltip */}
      {tooltip && (
        <div
          className="absolute z-50 pointer-events-none px-3 py-2 rounded-lg bg-white dark:bg-[#1a2234] border border-slate-200 dark:border-white/10 shadow-xl text-xs max-w-[210px]"
          style={{ left: tooltip.x + 14, top: tooltip.y - 16 }}
        >
          <div className="font-medium font-mono text-slate-700 dark:text-slate-100 truncate">{tooltip.node.label}</div>
          <div className="text-slate-400 dark:text-slate-500 mt-0.5">
            {tooltip.node.type === 'domain' ? 'Домен' : 'IP-адрес'}
          </div>
          {tooltip.node.risk && (
            <div className="mt-0.5" style={{ color: RISK_CLR_D[tooltip.node.risk] }}>
              Риск: {RISK_LBL[tooltip.node.risk]}
            </div>
          )}
          {tooltip.node.type === 'domain' && tooltip.node.depth > 0 && (
            <div className="text-cyan-500 mt-1.5 text-[10px] flex items-center gap-1">
              <span>Нажмите для перехода</span>
              <span>→</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}