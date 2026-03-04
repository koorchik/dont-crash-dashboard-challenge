import type { Candle, PriceRange } from './types';
import { ML, MR, CANDLE_STRIDE, AXIS_TEXT } from './constants';

export function computePriceRange(candles: Candle[]): PriceRange {
  let priceMin = Infinity;
  let priceMax = -Infinity;
  for (let i = 0; i < candles.length; i++) {
    if (candles[i].low < priceMin) priceMin = candles[i].low;
    if (candles[i].high > priceMax) priceMax = candles[i].high;
  }
  const range = priceMax - priceMin || 1;
  priceMin -= range * 0.05;
  priceMax += range * 0.05;
  return { priceMin, priceMax, finalRange: priceMax - priceMin };
}

export function visibleCandleCount(canvasWidth: number): number {
  const chartW = canvasWidth - ML - MR;
  return Math.floor(chartW / CANDLE_STRIDE) + 1;
}

export function niceStep(range: number, targetLines: number): number {
  const rough = range / targetLines;
  const pow = Math.pow(10, Math.floor(Math.log10(rough)));
  const norm = rough / pow;
  let nice: number;
  if (norm <= 1.5) nice = 1;
  else if (norm <= 3.5) nice = 2;
  else if (norm <= 7.5) nice = 5;
  else nice = 10;
  return nice * pow;
}

export function formatTime(ts: number): string {
  const d = new Date(ts);
  const h = d.getHours().toString().padStart(2, '0');
  const m = d.getMinutes().toString().padStart(2, '0');
  const s = d.getSeconds().toString().padStart(2, '0');
  const ms = d.getMilliseconds().toString().padStart(3, '0');
  return `${h}:${m}:${s}.${ms}`;
}

export function formatTimeShort(ts: number): string {
  const d = new Date(ts);
  const m = d.getMinutes().toString().padStart(2, '0');
  const s = d.getSeconds().toString().padStart(2, '0');
  const ms = d.getMilliseconds().toString().padStart(3, '0');
  return `${m}:${s}.${ms}`;
}

export function drawTimeAxis(
  ctx: CanvasRenderingContext2D,
  candles: Candle[],
  chartX: number,
  chartW: number,
  axisY: number,
  scrollOffset: number,
) {
  if (candles.length === 0) return;

  ctx.fillStyle = AXIS_TEXT;
  ctx.font = '9px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  ctx.save();
  ctx.beginPath();
  ctx.rect(chartX, axisY, chartW, 20);
  ctx.clip();

  const interval = 1000;

  for (let i = 0; i < candles.length; i++) {
    const ts = candles[i].timestamp;
    if (ts % interval !== 0) continue;
    const x = chartX + chartW - (candles.length - i) * CANDLE_STRIDE + CANDLE_STRIDE / 2 - scrollOffset;
    ctx.fillText(formatTimeShort(ts), x, axisY + 4);
  }

  ctx.restore();
}
