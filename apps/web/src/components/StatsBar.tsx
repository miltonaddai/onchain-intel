import type { Stats } from '@onchain-intel/shared';
import type { ReactNode } from 'react';

interface Props { stats: Stats | null; status: string; children?: ReactNode }

const pill = (label: string, value: ReactNode, cls = '') => (
  <span className={`pill ${cls}`}>{label} <b>{value}</b></span>
);

export function StatsBar({ stats, status, children }: Props) {
  const s = stats ?? { height: 0, wallets: 0, txs: 0, caught: 0, planted: 0, falsePositives: 0 };
  return (
    <header className="top">
      <b className="brand">◈ BUNDLE HUNTER</b>
      {pill('Block', s.height)}
      {pill('Wallets', s.wallets)}
      {pill('Txs', s.txs)}
      {pill('Caught', `${s.caught}/${s.planted}`, 'catch')}
      {pill('False alarms', s.falsePositives)}
      <span className={`status ${status}`}>{status}</span>
      {children}
    </header>
  );
}
