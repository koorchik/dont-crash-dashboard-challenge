import type { TickerTrade } from '../../types';
import { GREEN_BRIGHT, RED_BRIGHT, TICKER_ROW_ALT, TICKER_SEPARATOR } from '../../shared/rendering/constants';
import { formatTime } from '../../shared/rendering/chartHelpers';

export function drawTicker(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  trades: TickerTrade[],
) {
  ctx.fillStyle = '#0c0c14';
  ctx.fillRect(0, 0, w, h);

  const lineH = 20;
  const maxRows = Math.floor(h / lineH);
  const count = Math.min(trades.length, maxRows);

  ctx.font = '11px monospace';
  ctx.textBaseline = 'middle';

  // Column positions
  const colTime = 8;
  const colPrice = w * 0.52;
  const colVol = w - 8;

  // Separator line X positions
  const sep1X = Math.round(w * 0.49) + 0.5;
  const sep2X = Math.round(w * 0.72) + 0.5;

  for (let i = 0; i < count; i++) {
    const t = trades[i];
    const y = i * lineH;
    const textY = y + lineH / 2;

    // Alternating row bg
    if (i % 2 === 1) {
      ctx.fillStyle = TICKER_ROW_ALT;
      ctx.fillRect(0, y, w, lineH);
    }

    // Row separators (subtle)
    ctx.strokeStyle = TICKER_SEPARATOR;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, Math.round(y) + 0.5);
    ctx.lineTo(w, Math.round(y) + 0.5);
    ctx.stroke();

    // Time
    const color = t.isBuy ? GREEN_BRIGHT : RED_BRIGHT;
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.fillText(formatTime(t.timestamp), colTime, textY);

    // Vertical separator
    ctx.strokeStyle = TICKER_SEPARATOR;
    ctx.beginPath();
    ctx.moveTo(sep1X, y);
    ctx.lineTo(sep1X, y + lineH);
    ctx.stroke();

    // Price
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.fillText(t.price.toFixed(2), colPrice, textY);

    // Vertical separator
    ctx.beginPath();
    ctx.moveTo(sep2X, y);
    ctx.lineTo(sep2X, y + lineH);
    ctx.stroke();

    // Volume — right-aligned
    ctx.fillStyle = color;
    ctx.textAlign = 'right';
    ctx.fillText(Math.round(t.volume * 1000).toString(), colVol, textY);
    ctx.textAlign = 'left';
  }
}
