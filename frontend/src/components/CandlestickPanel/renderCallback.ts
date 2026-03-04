import type { CandleFrameData } from '../../shared/rendering/types';
import type { PanelState } from '../../types';
import { sizeCanvas } from '../../shared/rendering/canvasUtils';
import { drawCandlesticks } from './renderer';
import { drawVRVP } from './vrvpOverlay';

export function renderCandlestickFrame(
  canvas: HTMLCanvasElement,
  frameData: CandleFrameData,
  panels: PanelState,
): void {
  const { w, h } = sizeCanvas(canvas);
  const ctx = canvas.getContext('2d')!;
  const { candles, scrollOffset, priceRange } = frameData;
  drawCandlesticks(ctx, w, h, candles, scrollOffset, priceRange);
  if (panels.vrvp) {
    drawVRVP(ctx, w, h, candles, priceRange);
  }
}
