import { test } from 'vitest';
import assert from 'node:assert/strict';
import { createChain, nextBlock, createDetector, processBlock, score } from '../src/index';

function run(seed: number, blocks: number) {
  const chain = createChain({ seed });
  const det = createDetector();
  for (let i = 0; i < blocks; i++) processBlock(det, nextBlock(chain));
  return { chain, det, s: score(det, chain.planted, chain.height) };
}

test('same seed produces the same chain', () => {
  const a = createChain({ seed: 5 }), b = createChain({ seed: 5 });
  for (let i = 0; i < 50; i++) assert.deepEqual(nextBlock(a), nextBlock(b));
});

test('addresses are obviously fake', () => {
  const c = createChain({ seed: 1 });
  assert.ok(c.wallets.every((w) => w.startsWith('sim')));
});

test('detector catches at least 95% of planted bundles across seeds', () => {
  let planted = 0, caught = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const { s } = run(seed, 1000);
    planted += s.planted; caught += s.caught;
  }
  assert.ok(planted > 100, `planted ${planted}`);
  assert.ok(caught / planted >= 0.95, `recall ${caught}/${planted}`);
});

test('false positives stay low', () => {
  let fp = 0, alerts = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const { det, s } = run(seed, 1000);
    fp += s.falsePositives; alerts += det.alerts.length;
  }
  assert.ok(fp / alerts < 0.05, `false positives ${fp}/${alerts}`);
});

test('exchanges are not flagged as bundle funders', () => {
  const { chain, det } = run(3, 1500);
  assert.ok(det.alerts.every((a) => !chain.exchanges.includes(a.funder)));
});
