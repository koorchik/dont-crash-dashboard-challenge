import type { Candle, PriceRange } from '../../shared/rendering/types';
import { ML, MR, MT, MB, VRVP_COLOR, VRVP_MAX_WIDTH } from '../../shared/rendering/constants';
import { computePriceRange, niceStep } from '../../shared/rendering/chartHelpers';

export function drawVRVP(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  candles: Candle[],
  priceRange?: PriceRange,
) {
  if (candles.length === 0) return;

  const chartX = ML;
  const chartW = w - ML - MR;
  const chartY = MT;
  const chartH = h - MT - MB;

  const { priceMin, priceMax, finalRange } = priceRange ?? computePriceRange(candles);

  // Price binning (~40-60 bins)
  const binStep = niceStep(finalRange, 50);
  const binStart = Math.floor(priceMin / binStep) * binStep;
  const binEnd = Math.ceil(priceMax / binStep) * binStep;
  const numBins = Math.round((binEnd - binStart) / binStep);
  if (numBins <= 0) return;

  const bins = new Float64Array(numBins);

  // Distribute volume across bins
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const lo = Math.max(c.low, priceMin);
    const hi = Math.min(c.high, priceMax);
    const startBin = Math.floor((lo - binStart) / binStep);
    const endBin = Math.floor((hi - binStart) / binStep);
    const span = Math.max(endBin - startBin + 1, 1);
    const volPerBin = c.volume / span;
    for (let b = Math.max(startBin, 0); b <= Math.min(endBin, numBins - 1); b++) {
      bins[b] += volPerBin;
    }
  }

  // Find max volume for scaling
  let maxVol = 0;
  for (let b = 0; b < numBins; b++) {
    if (bins[b] > maxVol) maxVol = bins[b];
  }
  if (maxVol === 0) return;

  // Draw bars in the right margin area
  const barAreaX = chartX + chartW;
  const toY = (price: number) => chartY + chartH - ((price - priceMin) / finalRange) * chartH;

  ctx.save();
  ctx.beginPath();
  ctx.rect(chartX, chartY, chartW + MR, chartH);
  ctx.clip();

  ctx.fillStyle = VRVP_COLOR;
  for (let b = 0; b < numBins; b++) {
    if (bins[b] === 0) continue;
    const binBottom = binStart + b * binStep;
    const binTop = binBottom + binStep;
    const y1 = toY(binTop);
    const y2 = toY(binBottom);
    const barH = Math.max(y2 - y1 - 1, 1);
    const barW = (bins[b] / maxVol) * VRVP_MAX_WIDTH;
    ctx.fillRect(barAreaX - barW, y1, barW, barH);
  }

  ctx.restore();
}
