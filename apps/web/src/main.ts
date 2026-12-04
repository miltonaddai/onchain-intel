import ForceGraph3D, { type LinkObject, type NodeObject } from '3d-force-graph';
import type { Alert, Stats, StreamMessage } from '@onchain-intel/shared';

type Kind = 'token' | 'exchange' | 'wallet';
interface GNode { id: string; kind: Kind; val: number; buys: number; x?: number; y?: number; z?: number }
interface GLink { source: string | GNode; target: string | GNode; kind: 'fund' | 'buy'; fresh: boolean; flag?: boolean; block: number }

const $ = (id: string) => document.getElementById(id) as HTMLElement;
const MAX_WALLETS = 1400;
let exchanges: string[] = [];
let alertsSeen: Alert[] = [];
let nodes: GNode[] = [];
let links: GLink[] = [];
let nodeById = new Map<string, GNode>();
let flagged = new Set<string>();
let paused = false;
let ready = false;

const asNode = (n: NodeObject) => n as unknown as GNode;
const asLink = (l: LinkObject) => l as unknown as GLink;
const endId = (e: string | GNode) => (typeof e === 'string' ? e : e.id);
const nodeColor = (n: GNode) => {
  if (flagged.has(n.id)) return '#ff1744';
  return n.kind === 'token' ? '#ffd54f' : n.kind === 'exchange' ? '#7c4dff' : '#4dd0e1';
};

const Graph = new ForceGraph3D($('graph'))
  .backgroundColor('#03040a')
  .nodeLabel((n) => `${asNode(n).kind}: ${asNode(n).id}`)
  .nodeVal((n) => asNode(n).val)
  .nodeColor((n) => nodeColor(asNode(n)))
  .nodeOpacity(0.95)
  .nodeResolution(10)
  .linkColor((o) => { const l = asLink(o); return l.kind === 'buy' ? (l.flag ? '#ff1744' : '#ffd54f55') : l.flag ? '#ff5252' : '#4dd0e133'; })
  .linkWidth((l) => (asLink(l).flag ? 1.2 : 0))
  .linkDirectionalParticles((o) => { const l = asLink(o); return l.flag ? 3 : l.fresh ? 1 : 0; })
  .linkDirectionalParticleSpeed(0.012)
  .linkDirectionalParticleWidth((l) => (asLink(l).flag ? 2.5 : 1.2))
  .linkDirectionalParticleColor((l) => (asLink(l).flag ? '#ff1744' : '#ffffff'))
  .onNodeClick((n) => focusNode(asNode(n)));
(Graph.d3Force('charge') as unknown as { strength?: (s: number) => void } | undefined)?.strength?.(-30);
Graph.cameraPosition({ z: 600 });
const draw = () => Graph.graphData({ nodes: nodes as unknown as NodeObject[], links: links as unknown as LinkObject[] });

function node(id: string, kind: Kind): GNode {
  let n = nodeById.get(id);
  if (!n) {
    n = { id, kind, val: kind === 'token' ? 30 : kind === 'exchange' ? 18 : 1.5, buys: 0 };
    nodeById.set(id, n); nodes.push(n);
  }
  return n;
}

// the server generates blocks and runs the detector; this page only draws what it streams
function reset(msg: Extract<StreamMessage, { type: 'reset' }>) {
  exchanges = msg.exchanges; alertsSeen = [];
  nodes = []; links = []; nodeById = new Map(); flagged = new Set();
  for (const t of msg.tokens) node(t, 'token');
  for (const e of exchanges) node(e, 'exchange');
  $('alertList').innerHTML = '<div id="watching" class="dim">Watching the mempool…</div>';
  ready = true;
  draw();
}

function onBlock({ block, alerts, stats }: Extract<StreamMessage, { type: 'block' }>) {
  for (const l of links) l.fresh = false;
  for (const tx of block.txs) {
    const from = node(tx.from, exchanges.includes(tx.from) ? 'exchange' : 'wallet');
    const to = tx.type === 'buy' ? node(tx.to, 'token') : node(tx.to, 'wallet');
    if (tx.type === 'buy') { from.buys++; from.val = Math.min(8, 1.5 + from.buys * 0.5); }
    links.push({ source: from.id, target: to.id, kind: tx.type, fresh: true, block: block.height });
  }
  for (const a of alerts) {
    alertsSeen.push(a);
    flagged.add(a.funder);
    a.wallets.forEach((w) => flagged.add(w));
    node(a.funder, 'wallet').val = 10;
    for (const l of links) {
      const s = endId(l.source), t = endId(l.target);
      if ((s === a.funder && flagged.has(t)) || (flagged.has(s) && t === a.token && a.wallets.includes(s))) l.flag = true;
    }
    addAlert(a);
  }
  prune();
  draw();
  renderStats(stats);
}

// keep the graph light: drop the oldest unflagged leaf wallets
function prune() {
  const wallets = nodes.filter((n) => n.kind === 'wallet');
  if (wallets.length <= MAX_WALLETS) return;
  const drop = new Set(wallets.filter((n) => !flagged.has(n.id)).slice(0, wallets.length - MAX_WALLETS).map((n) => n.id));
  nodes = nodes.filter((n) => !drop.has(n.id));
  drop.forEach((id) => nodeById.delete(id));
  links = links.filter((l) => !drop.has(endId(l.source)) && !drop.has(endId(l.target)));
}

function addAlert(a: Alert) {
  const list = $('alertList');
  list.querySelector('#watching')?.remove();
  const d = document.createElement('div');
  d.className = `alert ${a.severity}`;
  d.innerHTML = `<div class="t">#${a.id} ${a.token} bundle · ${a.size} wallets</div>
    <div>block ${a.height} · ${a.volume} SOLsim bought</div>
    <div class="dim">funder ${a.funder.slice(0, 12)}…</div>`;
  d.onclick = () => focusNode(nodeById.get(a.funder));
  list.prepend(d);
  $('flash').classList.add('on');
  setTimeout(() => $('flash').classList.remove('on'), 60);
}

function renderStats(s: Stats) {
  $('height').textContent = String(s.height);
  $('wallets').textContent = String(s.wallets);
  $('txs').textContent = String(s.txs);
  $('caught').textContent = `${s.caught}/${s.planted}`;
  $('fp').textContent = String(s.falsePositives);
}

function focusNode(n: GNode | undefined) {
  if (!n || n.x === undefined || n.y === undefined || n.z === undefined) return;
  const dist = 120, r = 1 + dist / Math.hypot(n.x, n.y, n.z || 1);
  Graph.cameraPosition({ x: n.x * r, y: n.y * r, z: n.z * r }, { x: n.x, y: n.y, z: n.z }, 1200);
  const funded = links.filter((l) => endId(l.source) === n.id && l.kind === 'fund').length;
  const bought = links.filter((l) => endId(l.source) === n.id && l.kind === 'buy').map((l) => endId(l.target));
  const alert = alertsSeen.find((a) => a.funder === n.id || a.wallets.includes(n.id));
  $('info').classList.remove('hidden');
  $('info').innerHTML = `<b>${n.kind.toUpperCase()}</b><br>${n.id}<br><br>Funded wallets: ${funded}<br>Buys: ${bought.length}${bought.length ? ` (${[...new Set(bought)].join(', ')})` : ''}` +
    (alert ? `<br><br><b style="color:#ff1744">⚠ Part of bundle #${alert.id}</b><br>${alert.size} wallets bought ${alert.token} in block ${alert.height}` : '');
}

const control = (body: { speed?: number; paused?: boolean; reseed?: boolean }) =>
  fetch('/api/control', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
$('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? '▶' : '⏸'; void control({ paused }); };
$('reseed').onclick = () => void control({ reseed: true });
document.querySelectorAll<HTMLButtonElement>('[data-s]').forEach((b) => (b.onclick = () => {
  void control({ speed: Number(b.dataset.s) });
  document.querySelectorAll('[data-s]').forEach((x) => x.classList.toggle('on', x === b));
}));

const stream = new EventSource('/api/stream');
stream.onmessage = (e: MessageEvent<string>) => {
  const msg = JSON.parse(e.data) as StreamMessage;
  if (msg.type === 'reset') reset(msg);
  else if (msg.type === 'block' && ready) onBlock(msg);
};
addEventListener('resize', () => Graph.width(innerWidth).height(innerHeight));
