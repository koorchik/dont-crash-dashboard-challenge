import type { Candle, PriceRange } from '../../shared/rendering/types';
import { ML, MR, MT, MB, CANDLE_WIDTH, CANDLE_GAP, CANDLE_STRIDE, GREEN, RED, GRID_COLOR, AXIS_TEXT, BG_COLOR } from '../../shared/rendering/constants';
import { computePriceRange, niceStep, drawTimeAxis } from '../../shared/rendering/chartHelpers';

export function drawCandlesticks(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  candles: Candle[],
  scrollOffset = 0,
  priceRange?: PriceRange,
) {
  ctx.fillStyle = BG_COLOR;
  ctx.fillRect(0, 0, w, h);

  if (candles.length === 0) return;

  const chartX = ML;
  const chartW = w - ML - MR;
  const chartY = MT;
  const chartH = h - MT - MB;

  const { priceMin, priceMax, finalRange } = priceRange ?? computePriceRange(candles);

  const toY = (price: number) => chartY + chartH - ((price - priceMin) / finalRange) * chartH;

  // Grid lines + Y-axis price labels
  const step = niceStep(finalRange, 5);
  const firstLine = Math.ceil(priceMin / step) * step;

  ctx.strokeStyle = GRID_COLOR;
  ctx.lineWidth = 1;
  ctx.fillStyle = AXIS_TEXT;
  ctx.font = '10px monospace';
  ctx.textBaseline = 'middle';

  for (let price = firstLine; price <= priceMax; price += step) {
    const y = Math.round(toY(price)) + 0.5;
    if (y < chartY || y > chartY + chartH) continue;
    ctx.beginPath();
    ctx.moveTo(chartX, y);
    ctx.lineTo(chartX + chartW, y);
    ctx.stroke();
    // Left label
    ctx.textAlign = 'right';
    ctx.fillText(price.toFixed(2), chartX - 6, y);
    // Right label
    ctx.textAlign = 'left';
    ctx.fillText(price.toFixed(2), chartX + chartW + 6, y);
  }

  // Clip to chart area for candles
  ctx.save();
  ctx.beginPath();
  ctx.rect(chartX, chartY, chartW, chartH);
  ctx.clip();

  // Draw candles
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const x = chartX + chartW - (candles.length - i) * CANDLE_STRIDE + CANDLE_GAP / 2 - scrollOffset;
    if (x + CANDLE_WIDTH < chartX || x > chartX + chartW) continue;
    const bullish = c.close >= c.open;

    // Wick
    const wickX = Math.round(x + CANDLE_WIDTH / 2) + 0.5;
    ctx.strokeStyle = bullish ? GREEN : RED;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(wickX, toY(c.high));
    ctx.lineTo(wickX, toY(c.low));
    ctx.stroke();

    // Body
    const bodyTop = toY(bullish ? c.close : c.open);
    const bodyBot = toY(bullish ? c.open : c.close);
    const bodyH = Math.max(bodyBot - bodyTop, 1);
    ctx.fillStyle = bullish ? GREEN : RED;
    ctx.fillRect(Math.round(x), Math.round(bodyTop), CANDLE_WIDTH, Math.round(bodyH));
  }

  ctx.restore();

  // X-axis time labels
  drawTimeAxis(ctx, candles, chartX, chartW, h - MB, scrollOffset);
}
