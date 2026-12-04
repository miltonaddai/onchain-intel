// Chain + detector server: generates simulated blocks, runs the bundler detector,
// and streams blocks, alerts, and scores to the browser with Server-Sent Events.
import http from 'node:http';
import {
  createChain, nextBlock, createDetector, processBlock, score, TOKENS,
  type Chain, type ControlBody, type Detector, type StreamMessage,
} from '@onchain-intel/shared';

const PORT = Number(process.env.PORT || 3005);
const BLOCK_MS = 700;
let chain: Chain;
let det: Detector;
let speed = 1, paused = false, totalTxs = 0;
const clients = new Set<http.ServerResponse>();

const line = (msg: StreamMessage) => `data: ${JSON.stringify(msg)}\n\n`;
function broadcast(msg: StreamMessage) {
  const l = line(msg);
  for (const res of clients) res.write(l);
}
const resetMsg = (): StreamMessage => ({ type: 'reset', seed: chain.seed, exchanges: chain.exchanges, tokens: TOKENS });
function reset(seed = (Math.random() * 1e6) | 0) {
  chain = createChain({ seed });
  det = createDetector(); totalTxs = 0;
  broadcast(resetMsg());
}
reset(1337);

let acc = 0;
setInterval(() => {
  if (paused) return;
  acc += 100 * speed;
  while (acc >= BLOCK_MS) {
    acc -= BLOCK_MS;
    const block = nextBlock(chain);
    totalTxs += block.txs.length;
    const alerts = processBlock(det, block);
    const s = score(det, chain.planted, chain.height);
    broadcast({ type: 'block', block, alerts, stats: { ...s, height: chain.height, wallets: chain.wallets.length, txs: totalTxs } });
  }
}, 100);

http.createServer(async (req, res) => {
  if (req.url === '/api/stream') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
    res.write(line(resetMsg()));
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }
  if (req.method === 'POST' && req.url === '/api/control') {
    let body = '';
    for await (const chunk of req) body += chunk;
    let b: ControlBody = {};
    try { b = JSON.parse(body || '{}') as ControlBody; } catch { /* ignore bad input */ }
    if (b.speed) speed = Math.max(1, Math.min(8, Number(b.speed)));
    if (typeof b.paused === 'boolean') paused = b.paused;
    if (b.reseed) reset();
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ speed, paused }));
  }
  res.writeHead(404); res.end();
}).listen(PORT, () => console.log(`Onchain Intel stream on http://localhost:${PORT}/api/stream`));
