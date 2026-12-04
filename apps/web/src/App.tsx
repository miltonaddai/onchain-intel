import { useCallback, useRef, useState } from 'react';
import type { Alert, Stats, StreamMessage } from '@onchain-intel/shared';
import { GraphModel, type NodeDetails } from './graph/model';
import { useChainStream } from './hooks/useChainStream';
import { useControls } from './hooks/useControls';
import { ForceGraphView, type ForceGraphHandle } from './components/ForceGraphView';
import { StatsBar } from './components/StatsBar';
import { Controls } from './components/Controls';
import { AlertsFeed } from './components/AlertsFeed';
import { Legend } from './components/Legend';
import { InfoPanel } from './components/InfoPanel';

const MAX_ALERTS = 200;

export function App() {
  // the server generates blocks and runs the detector; this app only draws what it streams
  const [model] = useState(() => new GraphModel());
  const [revision, setRevision] = useState(0);
  const [stats, setStats] = useState<Stats | null>(null);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [details, setDetails] = useState<NodeDetails | null>(null);
  const [flash, setFlash] = useState(false);
  const graph = useRef<ForceGraphHandle>(null);
  const controls = useControls();

  const onMessage = useCallback((msg: StreamMessage) => {
    if (msg.type === 'reset') {
      model.reset(msg);
      setAlerts([]); setStats(null); setDetails(null);
    } else {
      model.applyBlock(msg);
      setStats(msg.stats);
      if (msg.alerts.length) {
        setAlerts((prev) => [...[...msg.alerts].reverse(), ...prev].slice(0, MAX_ALERTS));
        setFlash(true); setTimeout(() => setFlash(false), 60);
      }
    }
    setRevision((r) => r + 1);
  }, [model]);

  const status = useChainStream(onMessage);

  const select = useCallback((id: string) => {
    graph.current?.focus(id);
    setDetails(model.details(id) ?? null);
  }, [model]);

  return (
    <>
      <ForceGraphView ref={graph} model={model} revision={revision} onNodeClick={select} />
      <StatsBar stats={stats} status={status}>
        <Controls speed={controls.speed} paused={controls.paused} onSpeed={controls.setSpeed} onTogglePause={controls.togglePause} onReseed={controls.reseed} />
      </StatsBar>
      <AlertsFeed alerts={alerts} onSelect={(a) => select(a.funder)} />
      <Legend />
      <InfoPanel details={details} onClose={() => setDetails(null)} />
      <div className={`flash${flash ? ' on' : ''}`} />
    </>
  );
}
