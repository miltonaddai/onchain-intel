import type { NodeDetails } from '../graph/model';

export function InfoPanel({ details, onClose }: { details: NodeDetails | null; onClose(): void }) {
  if (!details) return null;
  const { node, funded, bought, alert } = details;
  return (
    <div className="info" onClick={onClose} title="Click to close">
      <b>{node.kind.toUpperCase()}</b><br />{node.id}<br /><br />
      Funded wallets: {funded}<br />
      Buys: {bought.length}{bought.length > 0 && ` (${bought.join(', ')})`}
      {alert && (
        <><br /><br /><b className="warn">⚠ Part of bundle #{alert.id}</b><br />{alert.size} wallets bought {alert.token} in block {alert.height}</>
      )}
    </div>
  );
}
