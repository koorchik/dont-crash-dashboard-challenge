import { RING_SIZE, CANDLE_FIELDS } from '../types';
import type { Candle } from '../shared/rendering/types';

export function readCandles(dataView: Float64Array, cursor: number, count: number): Candle[] {
  const candles: Candle[] = [];
  const start = Math.max(0, cursor - count + 1);
  for (let i = start; i <= cursor; i++) {
    const slot = ((i % RING_SIZE) + RING_SIZE) % RING_SIZE;
    const base = slot * CANDLE_FIELDS;
    candles.push({
      timestamp: dataView[base],
      open: dataView[base + 1],
      high: dataView[base + 2],
      low: dataView[base + 3],
      close: dataView[base + 4],
      volume: dataView[base + 5],
    });
  }
  return candles;
}
