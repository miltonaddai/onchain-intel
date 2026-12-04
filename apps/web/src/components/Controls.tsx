const SPEEDS = [1, 3, 8] as const;

interface Props { speed: number; paused: boolean; onSpeed(speed: number): void; onTogglePause(): void; onReseed(): void }

export function Controls({ speed, paused, onSpeed, onTogglePause, onReseed }: Props) {
  return (
    <span className="ctl">
      <button aria-label={paused ? 'Resume' : 'Pause'} onClick={onTogglePause}>{paused ? '▶' : '⏸'}</button>
      {SPEEDS.map((s) => (
        <button key={s} className={speed === s ? 'on' : ''} aria-pressed={speed === s} onClick={() => onSpeed(s)}>{s}×</button>
      ))}
      <button onClick={onReseed}>New seed</button>
    </span>
  );
}
