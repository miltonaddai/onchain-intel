import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import ForceGraph3D, { type ForceGraph3DInstance, type LinkObject, type NodeObject } from '3d-force-graph';
import type { GLink, GNode, GraphModel } from '../graph/model';

export interface ForceGraphHandle { focus(id: string): void }
interface Props { model: GraphModel; revision: number; onNodeClick(id: string): void }

const asNode = (n: NodeObject) => n as unknown as GNode;
const asLink = (l: LinkObject) => l as unknown as GLink;

/** Wraps the imperative 3d-force-graph (Three.js) renderer in a React component. */
export const ForceGraphView = forwardRef<ForceGraphHandle, Props>(function ForceGraphView({ model, revision, onNodeClick }, ref) {
  const el = useRef<HTMLDivElement>(null);
  const graph = useRef<ForceGraph3DInstance | null>(null);
  const clickRef = useRef(onNodeClick);
  clickRef.current = onNodeClick;

  useEffect(() => {
    if (!el.current) return;
    const g = new ForceGraph3D(el.current)
      .backgroundColor('#03040a')
      .nodeLabel((n) => `${asNode(n).kind}: ${asNode(n).id}`)
      .nodeVal((n) => asNode(n).val)
      .nodeColor((n) => model.colorOf(asNode(n)))
      .nodeOpacity(0.95)
      .nodeResolution(10)
      .linkColor((o) => { const l = asLink(o); return l.kind === 'buy' ? (l.flag ? '#ff1744' : '#ffd54f55') : l.flag ? '#ff5252' : '#4dd0e133'; })
      .linkWidth((l) => (asLink(l).flag ? 1.2 : 0))
      .linkDirectionalParticles((o) => { const l = asLink(o); return l.flag ? 3 : l.fresh ? 1 : 0; })
      .linkDirectionalParticleSpeed(0.012)
      .linkDirectionalParticleWidth((l) => (asLink(l).flag ? 2.5 : 1.2))
      .linkDirectionalParticleColor((l) => (asLink(l).flag ? '#ff1744' : '#ffffff'))
      .onNodeClick((n) => clickRef.current(asNode(n).id));
    (g.d3Force('charge') as unknown as { strength?: (s: number) => void } | undefined)?.strength?.(-30);
    g.cameraPosition({ z: 600 });
    graph.current = g;
    const onResize = () => g.width(innerWidth).height(innerHeight);
    addEventListener('resize', onResize);
    return () => { removeEventListener('resize', onResize); g._destructor(); graph.current = null; };
  }, [model]);

  useEffect(() => {
    graph.current?.graphData({ nodes: model.nodes as unknown as NodeObject[], links: model.links as unknown as LinkObject[] });
  }, [model, revision]);

  useImperativeHandle(ref, () => ({
    focus(id: string) {
      const n = model.get(id);
      if (!graph.current || !n || n.x === undefined || n.y === undefined || n.z === undefined) return;
      const r = 1 + 120 / Math.hypot(n.x, n.y, n.z || 1);
      graph.current.cameraPosition({ x: n.x * r, y: n.y * r, z: n.z * r }, { x: n.x, y: n.y, z: n.z }, 1200);
    },
  }), [model]);

  return <div ref={el} className="graph" data-testid="graph" />;
});
