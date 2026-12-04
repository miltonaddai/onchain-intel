// Graph state for the 3D view. Plain TypeScript (no React, no Three.js) so it can be unit-tested.
import type { Alert, StreamMessage } from '@onchain-intel/shared';

export type Kind = 'token' | 'exchange' | 'wallet';
export interface GNode { id: string; kind: Kind; val: number; buys: number; x?: number; y?: number; z?: number }
export interface GLink { source: string | GNode; target: string | GNode; kind: 'fund' | 'buy'; fresh: boolean; flag?: boolean; block: number }
export type ResetMsg = Extract<StreamMessage, { type: 'reset' }>;
export type BlockMsg = Extract<StreamMessage, { type: 'block' }>;

export const MAX_WALLETS = 1400;
export const endId = (e: string | GNode): string => (typeof e === 'string' ? e : e.id);

export const COLORS = { token: '#ffd54f', exchange: '#7c4dff', wallet: '#4dd0e1', flagged: '#ff1744' } as const;

export interface NodeDetails { node: GNode; funded: number; bought: string[]; alert?: Alert }

export class GraphModel {
  nodes: GNode[] = [];
  links: GLink[] = [];
  flagged = new Set<string>();
  private byId = new Map<string, GNode>();
  private exchanges: string[] = [];
  private alerts: Alert[] = [];

  constructor(private maxWallets = MAX_WALLETS) {}

  get(id: string): GNode | undefined { return this.byId.get(id); }

  colorOf(n: GNode): string { return this.flagged.has(n.id) ? COLORS.flagged : COLORS[n.kind]; }

  private node(id: string, kind: Kind): GNode {
    let n = this.byId.get(id);
    if (!n) {
      n = { id, kind, val: kind === 'token' ? 30 : kind === 'exchange' ? 18 : 1.5, buys: 0 };
      this.byId.set(id, n); this.nodes.push(n);
    }
    return n;
  }

  reset(msg: ResetMsg): void {
    this.nodes = []; this.links = []; this.byId = new Map(); this.flagged = new Set(); this.alerts = [];
    this.exchanges = msg.exchanges;
    for (const t of msg.tokens) this.node(t, 'token');
    for (const e of msg.exchanges) this.node(e, 'exchange');
  }

  applyBlock({ block, alerts }: BlockMsg): void {
    // copy-on-write: the renderer keeps ticking on the arrays it was last given, so never grow those in place
    this.nodes = this.nodes.slice();
    this.links = this.links.slice();
    for (const l of this.links) l.fresh = false;
    for (const tx of block.txs) {
      const from = this.node(tx.from, this.exchanges.includes(tx.from) ? 'exchange' : 'wallet');
      const to = tx.type === 'buy' ? this.node(tx.to, 'token') : this.node(tx.to, 'wallet');
      if (tx.type === 'buy') { from.buys++; from.val = Math.min(8, 1.5 + from.buys * 0.5); }
      this.links.push({ source: from.id, target: to.id, kind: tx.type, fresh: true, block: block.height });
    }
    for (const a of alerts) {
      this.alerts.push(a);
      this.flagged.add(a.funder);
      a.wallets.forEach((w) => this.flagged.add(w));
      this.node(a.funder, 'wallet').val = 10;
      for (const l of this.links) {
        const s = endId(l.source), t = endId(l.target);
        if ((s === a.funder && this.flagged.has(t)) || (this.flagged.has(s) && t === a.token && a.wallets.includes(s))) l.flag = true;
      }
    }
    this.prune();
  }

  // keep the graph light: drop the oldest unflagged wallets
  private prune(): void {
    const wallets = this.nodes.filter((n) => n.kind === 'wallet');
    if (wallets.length <= this.maxWallets) return;
    const drop = new Set(wallets.filter((n) => !this.flagged.has(n.id)).slice(0, wallets.length - this.maxWallets).map((n) => n.id));
    this.nodes = this.nodes.filter((n) => !drop.has(n.id));
    drop.forEach((id) => this.byId.delete(id));
    this.links = this.links.filter((l) => !drop.has(endId(l.source)) && !drop.has(endId(l.target)));
  }

  details(id: string): NodeDetails | undefined {
    const node = this.byId.get(id);
    if (!node) return undefined;
    const out = this.links.filter((l) => endId(l.source) === id);
    return {
      node,
      funded: out.filter((l) => l.kind === 'fund').length,
      bought: [...new Set(out.filter((l) => l.kind === 'buy').map((l) => endId(l.target)))],
      alert: this.alerts.find((a) => a.funder === id || a.wallets.includes(id)),
    };
  }
}
