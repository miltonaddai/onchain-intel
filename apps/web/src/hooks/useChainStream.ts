import { useEffect, useRef, useState } from 'react';
import type { StreamMessage } from '@onchain-intel/shared';

export type StreamStatus = 'connecting' | 'live' | 'reconnecting';

/** Subscribes to the backend's Server-Sent Events stream and hands every message to `onMessage`. */
export function useChainStream(onMessage: (msg: StreamMessage) => void, url = '/api/stream'): StreamStatus {
  const [status, setStatus] = useState<StreamStatus>('connecting');
  const handler = useRef(onMessage);
  handler.current = onMessage;

  useEffect(() => {
    const es = new EventSource(url);
    es.onopen = () => setStatus('live');
    es.onerror = () => setStatus('reconnecting');
    es.onmessage = (e: MessageEvent<string>) => handler.current(JSON.parse(e.data) as StreamMessage);
    return () => es.close();
  }, [url]);

  return status;
}
