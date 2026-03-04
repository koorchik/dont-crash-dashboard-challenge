import type { Candle } from '../../shared/rendering/types';
import { ML, MR, MB, CANDLE_WIDTH, CANDLE_GAP, CANDLE_STRIDE, GREEN_VOL, RED_VOL, BG_COLOR } from '../../shared/rendering/constants';
import { drawTimeAxis } from '../../shared/rendering/chartHelpers';

export function drawVolume(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  candles: Candle[],
  scrollOffset = 0,
) {
  ctx.fillStyle = BG_COLOR;
  ctx.fillRect(0, 0, w, h);

  if (candles.length === 0) return;

  const chartX = ML;
  const chartW = w - ML - MR;
  const chartH = h - MB;

  let maxVol = 0;
  for (let i = 0; i < candles.length; i++) {
    if (candles[i].volume > maxVol) maxVol = candles[i].volume;
  }
  if (maxVol === 0) return;

  ctx.save();
  ctx.beginPath();
  ctx.rect(chartX, 0, chartW, chartH);
  ctx.clip();

  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const x = chartX + chartW - (candles.length - i) * CANDLE_STRIDE + CANDLE_GAP / 2 - scrollOffset;
    if (x + CANDLE_WIDTH < chartX || x > chartX + chartW) continue;
    const barH = (c.volume / maxVol) * (chartH - 4);
    const bullish = c.close >= c.open;

    ctx.fillStyle = bullish ? GREEN_VOL : RED_VOL;
    ctx.fillRect(Math.round(x), chartH - barH, CANDLE_WIDTH, barH);
  }

  ctx.restore();

  // X-axis time labels
  drawTimeAxis(ctx, candles, chartX, chartW, chartH, scrollOffset);
}
