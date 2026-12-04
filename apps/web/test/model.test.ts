import { expect, test } from 'vitest';
import { GraphModel } from '../src/graph/model';

const reset = { type: 'reset' as const, seed: 1, exchanges: ['simExchangeA'], tokens: ['$FROG'] };

test('GraphModel flags the funder, its wallets and their links when an alert arrives', () => {
  const m = new GraphModel();
  m.reset(reset);
  const txs = [
    { type: 'fund' as const, from: 'simFunder', to: 'simW1', amount: 1 },
    { type: 'fund' as const, from: 'simFunder', to: 'simW2', amount: 1 },
    { type: 'buy' as const, from: 'simW1', to: '$FROG', amount: 2, token: '$FROG' },
    { type: 'buy' as const, from: 'simW2', to: '$FROG', amount: 2, token: '$FROG' },
    { type: 'buy' as const, from: 'simOrganic', to: '$FROG', amount: 1, token: '$FROG' },
  ];
  const stats = { height: 1, wallets: 4, txs: 5, caught: 1, planted: 1, falsePositives: 0, recall: 0 };
  m.applyBlock({ type: 'block', block: { height: 1, txs }, alerts: [{ id: 1, height: 1, token: '$FROG', funder: 'simFunder', wallets: ['simW1', 'simW2'], size: 2, volume: 4, severity: 'low' }], stats });
  expect(m.flagged).toEqual(new Set(['simFunder', 'simW1', 'simW2']));
  expect(m.links.filter((l) => l.flag)).toHaveLength(4);
  expect(m.colorOf(m.get('simOrganic')!)).toBe('#4dd0e1');
  expect(m.details('simW1')?.alert?.id).toBe(1);
  expect(m.details('simFunder')?.funded).toBe(2);
});

test('GraphModel prunes the oldest unflagged wallets past the cap', () => {
  const m = new GraphModel(3);
  m.reset(reset);
  const txs = Array.from({ length: 6 }, (_, i) => ({ type: 'buy' as const, from: `simW${i}`, to: '$FROG', amount: 1, token: '$FROG' }));
  m.applyBlock({ type: 'block', block: { height: 1, txs }, alerts: [], stats: { height: 1, wallets: 6, txs: 6, caught: 0, planted: 0, falsePositives: 0, recall: 0 } });
  expect(m.nodes.filter((n) => n.kind === 'wallet').map((n) => n.id)).toEqual(['simW3', 'simW4', 'simW5']);
  expect(m.links).toHaveLength(3);
});

test('applyBlock never mutates the arrays handed to the renderer', () => {
  const m = new GraphModel();
  m.reset(reset);
  const nodes = m.nodes, links = m.links;
  m.applyBlock({ type: 'block', block: { height: 1, txs: [{ type: 'buy', from: 'simW', to: '$FROG', amount: 1, token: '$FROG' }] }, alerts: [], stats: { height: 1, wallets: 1, txs: 1, caught: 0, planted: 0, falsePositives: 0, recall: 0 } });
  expect(nodes).toHaveLength(2);
  expect(links).toHaveLength(0);
  expect(m.nodes).toHaveLength(3);
  expect(m.links).toHaveLength(1);
});
