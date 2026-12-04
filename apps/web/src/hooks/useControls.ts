import { useCallback, useState } from 'react';
import type { ControlBody } from '@onchain-intel/shared';

export interface ControlsState { speed: number; paused: boolean }

export const postControl = (body: ControlBody): Promise<Response> =>
  fetch('/api/control', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

/** Local playback state plus a sender for the backend's /api/control endpoint. */
export function useControls(send: (body: ControlBody) => unknown = postControl) {
  const [state, setState] = useState<ControlsState>({ speed: 1, paused: false });
  const setSpeed = useCallback((speed: number) => { setState((s) => ({ ...s, speed })); void send({ speed }); }, [send]);
  const togglePause = useCallback(() => {
    setState((s) => { const paused = !s.paused; void send({ paused }); return { ...s, paused }; });
  }, [send]);
  const reseed = useCallback(() => { void send({ reseed: true }); }, [send]);
  return { ...state, setSpeed, togglePause, reseed };
}
