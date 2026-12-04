import type { Alert } from '@onchain-intel/shared';

interface Props { alerts: Alert[]; onSelect(alert: Alert): void }

/** Newest-first list of bundle alerts; clicking one flies the camera to its funder. */
export function AlertsFeed({ alerts, onSelect }: Props) {
  return (
    <aside className="alerts" aria-label="Live alerts">
      <h3>🚨 Live alerts</h3>
      {alerts.length === 0 && <div className="dim">Watching the mempool…</div>}
      <ul>
        {alerts.map((a) => (
          <li key={a.id} className={`alert ${a.severity}`} onClick={() => onSelect(a)}>
            <div className="t">#{a.id} {a.token} bundle · {a.size} wallets</div>
            <div>block {a.height} · {a.volume} SOLsim bought</div>
            <div className="dim">funder {a.funder.slice(0, 12)}…</div>
          </li>
        ))}
      </ul>
    </aside>
  );
}
