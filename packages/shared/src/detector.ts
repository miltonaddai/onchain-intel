// Bundler detector: flags groups of wallets that share a first funder and buy the same token in the same block.
// Big hubs (exchanges) are learned on the fly and ignored as funders.
import type { Block, PlantedBundle } from './chain';

export type Severity = 'low' | 'medium' | 'high';
export interface Alert { id: number; height: number; token: string; funder: string; wallets: string[]; size: number; volume: number; severity: Severity }
export interface Detector {
  minCluster: number; hubThreshold: number; freshBlocks: number;
  firstFunder: Map<string, { funder: string; height: number }>;
  fundedCount: Map<string, number>;
  alerts: Alert[];
  seen: Set<string>;
}
export interface Score { planted: number; caught: number; recall: number; falsePositives: number }

export function createDetector({ minCluster = 3, hubThreshold = 40, freshBlocks = 20 } = {}): Detector {
  return { minCluster, hubThreshold, freshBlocks, firstFunder: new Map(), fundedCount: new Map(), alerts: [], seen: new Set() };
}

export function processBlock(det: Detector, block: Block): Alert[] {
  const newAlerts: Alert[] = [];
  for (const tx of block.txs) {
    if (tx.type !== 'fund') continue;
    if (!det.firstFunder.has(tx.to)) {
      det.firstFunder.set(tx.to, { funder: tx.from, height: block.height });
      det.fundedCount.set(tx.from, (det.fundedCount.get(tx.from) ?? 0) + 1);
    }
  }
  // token -> funder -> wallets
  const groups = new Map<string, Map<string, Set<string>>>();
  for (const tx of block.txs) {
    if (tx.type !== 'buy' || !tx.token) continue;
    const ff = det.firstFunder.get(tx.from);
    if (!ff) continue;
    if ((det.fundedCount.get(ff.funder) ?? 0) >= det.hubThreshold) continue; // exchange hub
    if (block.height - ff.height > det.freshBlocks) continue;                // only fresh wallets
    let byFunder = groups.get(tx.token);
    if (!byFunder) { byFunder = new Map(); groups.set(tx.token, byFunder); }
    let set = byFunder.get(ff.funder);
    if (!set) { set = new Set(); byFunder.set(ff.funder, set); }
    set.add(tx.from);
  }
  for (const [token, byFunder] of groups) {
    for (const [funder, wallets] of byFunder) {
      const key = `${funder}|${token}`;
      if (wallets.size < det.minCluster || det.seen.has(key)) continue;
      det.seen.add(key);
      const volume = block.txs.filter((t) => t.type === 'buy' && wallets.has(t.from)).reduce((s, t) => s + t.amount, 0);
      const alert: Alert = {
        id: det.alerts.length + 1, height: block.height, token, funder,
        wallets: [...wallets], size: wallets.size, volume: +volume.toFixed(2),
        severity: wallets.size >= 8 ? 'high' : wallets.size >= 5 ? 'medium' : 'low',
      };
      det.alerts.push(alert);
      newAlerts.push(alert);
    }
  }
  return newAlerts;
}

// compare alerts to ground truth
export function score(det: Detector, planted: PlantedBundle[], uptoHeight: number): Score {
  const due = planted.filter((p) => p.buyAt <= uptoHeight);
  const caught = due.filter((p) => det.alerts.some((a) => a.funder === p.funder && a.token === p.token));
  const truthKeys = new Set(planted.map((p) => `${p.funder}|${p.token}`));
  const falsePositives = det.alerts.filter((a) => !truthKeys.has(`${a.funder}|${a.token}`));
  return { planted: due.length, caught: caught.length, recall: due.length ? caught.length / due.length : 1, falsePositives: falsePositives.length };
}
