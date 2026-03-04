import type { TickerTrade } from '../../types';
import { sizeCanvas } from '../../shared/rendering/canvasUtils';
import { drawTicker } from './renderer';

export function renderTickerFrame(
  canvas: HTMLCanvasElement,
  trades: TickerTrade[],
): void {
  const { w, h } = sizeCanvas(canvas);
  const ctx = canvas.getContext('2d')!;
  drawTicker(ctx, w, h, trades);
}
