import type { CandleFrameData } from '../../shared/rendering/types';
import { sizeCanvas } from '../../shared/rendering/canvasUtils';
import { drawVolume } from './renderer';

export function renderVolumeFrame(
  canvas: HTMLCanvasElement,
  frameData: CandleFrameData,
): void {
  const { w, h } = sizeCanvas(canvas);
  const ctx = canvas.getContext('2d')!;
  drawVolume(ctx, w, h, frameData.candles, frameData.scrollOffset);
}
