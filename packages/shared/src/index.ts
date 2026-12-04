export * from './chain';
export * from './detector';
import type { Alert, Score } from './detector';
import type { Block } from './chain';

// Server-Sent Events protocol
export interface Stats extends Score { height: number; wallets: number; txs: number }
export type StreamMessage =
  | { type: 'reset'; seed: number; exchanges: string[]; tokens: string[] }
  | { type: 'block'; block: Block; alerts: Alert[]; stats: Stats };
export interface ControlBody { speed?: number; paused?: boolean; reseed?: boolean }
