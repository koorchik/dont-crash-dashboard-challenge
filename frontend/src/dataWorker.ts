import {
  RING_SIZE,
  CANDLE_FIELDS,
  CANDLE_INTERVAL_MS,
  TRADE_SIZE,
  CTRL_CURSOR,
  CTRL_MSG_COUNT,
  TICKER_FLUSH_MS,
} from './types';
import type { TickerTrade, WorkerInitMessage } from './types';

let controlView: Int32Array;
let dataView: Float64Array;

// OHLC state
let cursor = -1;
let currentBucketStart = 0;
let currentOpen = 0;
let currentHigh = 0;
let currentLow = 0;
let currentClose = 0;
let currentVolume = 0;

// Ticker: sample highest-volume trade per flush window
let bestTrade: TickerTrade | null = null;
let bestTradeVol = 0;
let lastTickerFlush = 0;

// Stats
let wsStatus: 'connecting' | 'open' | 'closed' = 'connecting';
let tradeCountThisSec = 0;
let lastStatsTime = 0;
let totalVolume = 0;

function writeCandleToSAB(slot: number) {
  const base = slot * CANDLE_FIELDS;
  dataView[base] = currentBucketStart;
  dataView[base + 1] = currentOpen;
  dataView[base + 2] = currentHigh;
  dataView[base + 3] = currentLow;
  dataView[base + 4] = currentClose;
  dataView[base + 5] = currentVolume;
}

function advanceCursor(newBucketStart: number, price: number) {
  // Fill gap candles if there's a time gap
  if (cursor >= 0) {
    const prevBucketStart = currentBucketStart;
    const gapCount = Math.floor((newBucketStart - prevBucketStart) / CANDLE_INTERVAL_MS) - 1;
    const fillPrice = currentClose;
    for (let g = 0; g < Math.min(gapCount, RING_SIZE); g++) {
      cursor++;
      const gapSlot = cursor % RING_SIZE;
      const gapTime = prevBucketStart + (g + 1) * CANDLE_INTERVAL_MS;
      const base = gapSlot * CANDLE_FIELDS;
      dataView[base] = gapTime;
      dataView[base + 1] = fillPrice;
      dataView[base + 2] = fillPrice;
      dataView[base + 3] = fillPrice;
      dataView[base + 4] = fillPrice;
      dataView[base + 5] = 0;
      Atomics.store(controlView, CTRL_CURSOR, cursor);
    }
  }

  cursor++;
  currentBucketStart = newBucketStart;
  currentOpen = price;
  currentHigh = price;
  currentLow = price;
  currentClose = price;
  currentVolume = 0;
}

function processTrade(timestamp: number, price: number, signedVolume: number) {
  const absVol = Math.abs(signedVolume);
  const bucketStart = Math.floor(timestamp / CANDLE_INTERVAL_MS) * CANDLE_INTERVAL_MS;

  if (cursor < 0 || bucketStart > currentBucketStart) {
    advanceCursor(bucketStart, price);
    currentVolume = absVol;
  } else {
    if (price > currentHigh) currentHigh = price;
    if (price < currentLow) currentLow = price;
    currentClose = price;
    currentVolume += absVol;
  }

  const slot = cursor % RING_SIZE;
  writeCandleToSAB(slot);
  Atomics.store(controlView, CTRL_CURSOR, cursor);

  totalVolume += absVol;
  tradeCountThisSec++;

  // Ticker — keep highest-volume trade since last flush
  if (absVol > bestTradeVol) {
    bestTradeVol = absVol;
    bestTrade = { timestamp, price, volume: absVol, isBuy: signedVolume > 0 };
  }
}

function flushTicker(now: number) {
  if (now - lastTickerFlush < TICKER_FLUSH_MS) return;
  lastTickerFlush = now;

  if (bestTrade) {
    postMessage({ type: 'ticker', trade: bestTrade });
    bestTrade = null;
    bestTradeVol = 0;
  }
}

function flushStats(now: number) {
  if (now - lastStatsTime < 1000) return;
  const totalTrades = cursor >= 0 ? Atomics.load(controlView, CTRL_MSG_COUNT) : 0;
  postMessage({
    type: 'stats',
    tradesPerSec: tradeCountThisSec,
    totalTrades,
    wsStatus,
  });
  tradeCountThisSec = 0;
  lastStatsTime = now;
}

self.onmessage = (e: MessageEvent<WorkerInitMessage>) => {
  if (e.data.type !== 'init') return;

  const { wsEndpoint, controlSAB, dataSAB } = e.data;
  controlView = new Int32Array(controlSAB);
  dataView = new Float64Array(dataSAB);

  // Initialize control
  Atomics.store(controlView, CTRL_CURSOR, -1);
  Atomics.store(controlView, CTRL_MSG_COUNT, 0);

  postMessage({ type: 'ready' });

  const ws = new WebSocket(wsEndpoint);
  ws.binaryType = 'arraybuffer';
  wsStatus = 'connecting';

  ws.onopen = () => {
    wsStatus = 'open';
    lastStatsTime = performance.now();
  };

  ws.onclose = () => {
    wsStatus = 'closed';
  };

  ws.onerror = () => {
    wsStatus = 'closed';
  };

  ws.onmessage = (event: MessageEvent) => {
    const data = event.data;

    // Binary frame — trades
    if (data instanceof ArrayBuffer) {
      const view = new DataView(data);
      const tradeCount = data.byteLength / TRADE_SIZE;

      for (let i = 0; i < tradeCount; i++) {
        const offset = i * TRADE_SIZE;
        const timestamp = view.getFloat64(offset, true);
        const price = view.getFloat32(offset + 8, true);
        const signedVolume = view.getFloat32(offset + 12, true);
        processTrade(timestamp, price, signedVolume);
      }

      Atomics.add(controlView, CTRL_MSG_COUNT, tradeCount);

      const now = performance.now();
      flushTicker(now);
      flushStats(now);
      return;
    }

    // Text frame — checkpoint
    if (typeof data === 'string') {
      try {
        const msg = JSON.parse(data);
        if (msg.checkpoint_id != null) {
          (ws as WebSocket).send(
            JSON.stringify({
              checkpoint_id: msg.checkpoint_id,
              total_volume: totalVolume,
            })
          );
        }
      } catch {
        // ignore malformed text frames
      }
    }
  };
};
