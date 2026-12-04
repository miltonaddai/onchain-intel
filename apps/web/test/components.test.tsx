import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Alert } from '@onchain-intel/shared';
import { AlertsFeed } from '../src/components/AlertsFeed';
import { Controls } from '../src/components/Controls';
import { StatsBar } from '../src/components/StatsBar';

afterEach(cleanup);

const alert = (id: number, over: Partial<Alert> = {}): Alert => ({
  id, height: 100 + id, token: '$FROG', funder: `simFunder${id}xxxxxxxxxxxx`, wallets: ['simW1', 'simW2', 'simW3'], size: 3, volume: 12.5, severity: 'high', ...over,
});

test('AlertsFeed shows a placeholder until the first alert arrives', () => {
  render(<AlertsFeed alerts={[]} onSelect={() => {}} />);
  expect(screen.getByText('Watching the mempool…')).toBeTruthy();
  expect(screen.queryAllByRole('listitem')).toHaveLength(0);
});

test('AlertsFeed renders alerts in order with severity classes and reports clicks', () => {
  const onSelect = vi.fn();
  const alerts = [alert(2, { severity: 'medium', token: '$GIGA' }), alert(1)];
  render(<AlertsFeed alerts={alerts} onSelect={onSelect} />);
  const items = screen.getAllByRole('listitem');
  expect(items).toHaveLength(2);
  expect(items[0]!.textContent).toContain('#2 $GIGA bundle · 3 wallets');
  expect(items[0]!.className).toContain('medium');
  expect(screen.queryByText('Watching the mempool…')).toBeNull();
  fireEvent.click(items[1]!);
  expect(onSelect).toHaveBeenCalledWith(alerts[1]);
});

test('Controls highlights the active speed and forwards actions', () => {
  const onSpeed = vi.fn(), onTogglePause = vi.fn(), onReseed = vi.fn();
  render(<Controls speed={3} paused={false} onSpeed={onSpeed} onTogglePause={onTogglePause} onReseed={onReseed} />);
  expect(screen.getByText('3×').getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByText('1×').getAttribute('aria-pressed')).toBe('false');
  fireEvent.click(screen.getByText('8×'));
  fireEvent.click(screen.getByLabelText('Pause'));
  fireEvent.click(screen.getByText('New seed'));
  expect(onSpeed).toHaveBeenCalledWith(8);
  expect(onTogglePause).toHaveBeenCalledOnce();
  expect(onReseed).toHaveBeenCalledOnce();
});

test('StatsBar shows caught/planted and false alarms', () => {
  render(<StatsBar status="live" stats={{ height: 42, wallets: 300, txs: 900, caught: 4, planted: 5, falsePositives: 1, recall: 0 }} />);
  expect(screen.getByText('4/5')).toBeTruthy();
  expect(screen.getByText('False alarms').querySelector('b')?.textContent).toBe('1');
  expect(screen.getByText('live')).toBeTruthy();
});
