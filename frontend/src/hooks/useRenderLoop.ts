import { useEffect, useRef, type RefObject } from 'react';
import {
  RING_SIZE,
  CANDLE_FIELDS,
  CANDLE_INTERVAL_MS,
  CTRL_CURSOR,
} from '../types';
import type { PanelState, TickerTrade } from '../types';
import type { Candle, CandleFrameData } from '../shared/rendering/types';
import { visibleCandleCount, computePriceRange } from '../shared/rendering/chartHelpers';
import { readCandles } from '../api/ringBufferReader';
import { renderCandlestickFrame } from '../components/CandlestickPanel/renderCallback';
import { renderVolumeFrame } from '../components/VolumePanel/renderCallback';
import { renderTickerFrame } from '../components/TickerPanel/renderCallback';

interface UseRenderLoopParams {
  controlViewRef: RefObject<Int32Array | null>;
  dataViewRef: RefObject<Float64Array | null>;
  tickerTradesRef: RefObject<TickerTrade[]>;
  panelsRef: RefObject<PanelState>;
  canvasRefs: {
    candle: RefObject<HTMLCanvasElement | null>;
    volume: RefObject<HTMLCanvasElement | null>;
    ticker: RefObject<HTMLCanvasElement | null>;
  };
  enabled: boolean;
}

export function useRenderLoop({
  controlViewRef,
  dataViewRef,
  tickerTradesRef,
  panelsRef,
  canvasRefs,
  enabled,
}: UseRenderLoopParams) {
  const fpsCountRef = useRef(0);
  const rafIdRef = useRef(0);

  useEffect(() => {
    if (!enabled) return;

    const controlView = controlViewRef.current!;
    const dataView = dataViewRef.current!;

    function frame() {
      fpsCountRef.current++;

      const cursor = Atomics.load(controlView, CTRL_CURSOR);

      // Smooth scroll offset
      let scrollOffset = 0;
      if (cursor >= 0) {
        const latestSlot = ((cursor % RING_SIZE) + RING_SIZE) % RING_SIZE;
        const latestTimestamp = dataView[latestSlot * CANDLE_FIELDS];
        const progress = Math.min((Date.now() - latestTimestamp) / CANDLE_INTERVAL_MS, 1);
        scrollOffset = progress * 8; // CANDLE_STRIDE
      }

      const p = panelsRef.current;
      const candleCanvas = canvasRefs.candle.current;
      const volumeCanvas = canvasRefs.volume.current;

      // Read candles once per frame, shared by candlestick + volume
      let frameData: CandleFrameData | null = null;

      if (cursor >= 0 && (p.candles || p.volume)) {
        const candleW = candleCanvas ? Math.round(candleCanvas.getBoundingClientRect().width) : 0;
        const volumeW = volumeCanvas ? Math.round(volumeCanvas.getBoundingClientRect().width) : 0;
        const maxW = Math.max(candleW, volumeW);
        const count = Math.min(visibleCandleCount(maxW), cursor + 1, RING_SIZE);
        const candles: Candle[] = readCandles(dataView, cursor, count);
        frameData = { candles, scrollOffset, priceRange: computePriceRange(candles) };
      }

      // Candlestick
      if (candleCanvas && p.candles && frameData) {
        renderCandlestickFrame(candleCanvas, frameData, p);
      }

      // Volume
      if (volumeCanvas && p.volume && frameData) {
        renderVolumeFrame(volumeCanvas, frameData);
      }

      // Ticker
      const tickerCanvas = canvasRefs.ticker.current;
      if (tickerCanvas && p.ticker) {
        renderTickerFrame(tickerCanvas, tickerTradesRef.current);
      }

      rafIdRef.current = requestAnimationFrame(frame);
    }

    rafIdRef.current = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafIdRef.current);
    };
  }, [enabled, controlViewRef, dataViewRef, tickerTradesRef, panelsRef, canvasRefs]);

  return { fpsCountRef };
}
