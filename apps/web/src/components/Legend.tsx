import { COLORS } from '../graph/model';

const ITEMS: [string, string][] = [
  [COLORS.token, 'Token'], [COLORS.exchange, 'Exchange hub'], [COLORS.wallet, 'Wallet'], [COLORS.flagged, 'Bundle funder / wallets'],
];

export function Legend() {
  return (
    <div className="legend">
      {ITEMS.map(([c, label]) => <div key={label}><i style={{ background: c }} />{label}</div>)}
      <div className="dim">Drag to orbit · click a node · click an alert to fly there</div>
    </div>
  );
}
