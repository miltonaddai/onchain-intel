// Seeded fake chain generator. Addresses are random strings with a "sim" prefix, so they are obviously not real.

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
export const TOKENS = ['$FROG', '$MOONCAT', '$BONKERS', '$GIGA', '$WAGMI', '$PEPEX'];

export interface Tx { type: 'fund' | 'buy'; from: string; to: string; amount: number; token?: string }
export interface Block { height: number; txs: Tx[] }
export interface PendingBundle { funder: string; wallets: string[]; token: string; buyAt: number }
export interface PlantedBundle { funder: string; token: string; size: number; fundedAt: number; buyAt: number }

export interface Chain {
  seed: number;
  rng: () => number;
  pick: <T>(arr: T[]) => T;
  addr: () => string;
  height: number;
  bundleRate: number;
  exchanges: string[];
  wallets: string[];
  pendingBundles: PendingBundle[]; // funded, buying soon
  planted: PlantedBundle[];        // ground truth for tests and the "never miss" score
}

export function createChain({ seed = 1, exchanges = 4, startWallets = 120, bundleRate = 0.06 } = {}): Chain {
  const rng = mulberry32(seed);
  const pick = <T>(arr: T[]): T => arr[Math.floor(rng() * arr.length)]!;
  const addr = () => 'sim' + Array.from({ length: 9 }, () => B58[Math.floor(rng() * B58.length)]).join('');
  const chain: Chain = {
    seed, rng, pick, addr,
    height: 0,
    bundleRate,
    exchanges: Array.from({ length: exchanges }, addr),
    wallets: [],
    pendingBundles: [],
    planted: [],
  };
  // seed the organic population
  for (let i = 0; i < startWallets; i++) chain.wallets.push(addr());
  return chain;
}

export function nextBlock(chain: Chain): Block {
  const { rng, pick, addr } = chain;
  const height = ++chain.height;
  const txs: Tx[] = [];

  // organic onboarding: new wallets funded from an exchange (sometimes from a peer)
  const newcomers = Math.floor(rng() * 4);
  for (let i = 0; i < newcomers; i++) {
    const w = addr();
    const from = rng() < 0.85 ? pick(chain.exchanges) : pick(chain.wallets);
    chain.wallets.push(w);
    txs.push({ type: 'fund', from, to: w, amount: +(0.5 + rng() * 5).toFixed(2) });
  }
  // organic buys: random wallets buy random tokens
  const buys = 3 + Math.floor(rng() * 8);
  for (let i = 0; i < buys; i++) {
    txs.push({ type: 'buy', from: pick(chain.wallets), to: pick(TOKENS), amount: +(0.1 + rng() * 3).toFixed(2) });
  }

  // a bundle: one funder spins up fresh wallets, then they all buy the same token in one block
  if (rng() < chain.bundleRate) {
    const funder = addr();
    const size = 4 + Math.floor(rng() * 9);
    const wallets = Array.from({ length: size }, addr);
    const token = pick(TOKENS);
    txs.push({ type: 'fund', from: pick(chain.exchanges), to: funder, amount: +(20 + rng() * 80).toFixed(2) });
    for (const w of wallets) txs.push({ type: 'fund', from: funder, to: w, amount: +(1 + rng() * 4).toFixed(2) });
    const buyAt = height + 1 + Math.floor(rng() * 3);
    chain.pendingBundles.push({ funder, wallets, token, buyAt });
    chain.planted.push({ funder, token, size, fundedAt: height, buyAt });
  }
  for (const b of chain.pendingBundles.filter((b) => b.buyAt === height)) {
    for (const w of b.wallets) txs.push({ type: 'buy', from: w, to: b.token, amount: +(2 + rng() * 6).toFixed(2) });
    chain.wallets.push(...b.wallets);
  }
  chain.pendingBundles = chain.pendingBundles.filter((b) => b.buyAt > height);

  // shuffle so bundle txs are not neatly grouped
  for (let i = txs.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [txs[i], txs[j]] = [txs[j]!, txs[i]!]; }
  txs.forEach((t) => { t.token = t.type === 'buy' ? t.to : undefined; });
  return { height, txs };
}
