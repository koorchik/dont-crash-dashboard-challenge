// Ring buffer / SAB constants
export const RING_SIZE = 200;
export const CANDLE_FIELDS = 6; // timestamp, open, high, low, close, volume
export const CANDLE_INTERVAL_MS = 100;
export const TRADE_SIZE = 16; // bytes per trade in binary frame

// Control buffer indices
export const CTRL_CURSOR = 0;
export const CTRL_MSG_COUNT = 1;

// Buffer sizes
export const CONTROL_BYTES = 8; // 2 x Int32
export const DATA_BYTES = RING_SIZE * CANDLE_FIELDS * 8; // 200 * 6 * 8 = 9600

// Ticker
export const TICKER_FLUSH_MS = 50;
export const TICKER_MAX_VISIBLE = 100;

export interface TickerTrade {
  timestamp: number;
  price: number;
  volume: number;
  isBuy: boolean;
}

export interface WorkerInitMessage {
  type: 'init';
  wsEndpoint: string;
  controlSAB: SharedArrayBuffer;
  dataSAB: SharedArrayBuffer;
}

export interface WorkerTickerMessage {
  type: 'ticker';
  trade: TickerTrade;
}

export interface WorkerStatsMessage {
  type: 'stats';
  tradesPerSec: number;
  totalTrades: number;
  wsStatus: 'connecting' | 'open' | 'closed';
}

export interface WorkerReadyMessage {
  type: 'ready';
}

export type WorkerOutMessage = WorkerTickerMessage | WorkerStatsMessage | WorkerReadyMessage;

export interface PanelState {
  candles: boolean;
  volume: boolean;
  ticker: boolean;
  vrvp: boolean;
}

export const PANEL_LABELS: { key: keyof PanelState; label: string }[] = [
  { key: 'candles', label: 'Candles' },
  { key: 'volume', label: 'Volume' },
  { key: 'ticker', label: 'Ticker' },
  { key: 'vrvp', label: 'VRVP' },
];

export interface Telemetry {
  fps: number;
  tradesPerSec: number;
  totalTrades: number;
  wsStatus: string;
  bufferPct: number;
}
