import { useEffect, useState, type RefObject } from 'react';
import { RING_SIZE, CTRL_CURSOR } from '../../types';
import type { Telemetry } from '../../types';

interface UseTelemetryParams {
  controlViewRef: RefObject<Int32Array | null>;
  statsRef: RefObject<{ tradesPerSec: number; totalTrades: number; wsStatus: string }>;
  fpsCountRef: RefObject<number>;
  enabled: boolean;
}

export function useTelemetry({
  controlViewRef,
  statsRef,
  fpsCountRef,
  enabled,
}: UseTelemetryParams): Telemetry {
  const [telemetry, setTelemetry] = useState<Telemetry>({
    fps: 0,
    tradesPerSec: 0,
    totalTrades: 0,
    wsStatus: 'connecting',
    bufferPct: 0,
  });

  useEffect(() => {
    if (!enabled) return;

    const controlView = controlViewRef.current!;

    const id = setInterval(() => {
      const fps = fpsCountRef.current;
      fpsCountRef.current = 0;
      const s = statsRef.current;
      const cursor = Atomics.load(controlView, CTRL_CURSOR);
      const bufferPct = cursor >= 0 ? Math.min(Math.round(((cursor + 1) / RING_SIZE) * 100), 100) : 0;
      setTelemetry({
        fps,
        tradesPerSec: s.tradesPerSec,
        totalTrades: s.totalTrades,
        wsStatus: s.wsStatus,
        bufferPct,
      });
    }, 1000);

    return () => clearInterval(id);
  }, [enabled, controlViewRef, statsRef, fpsCountRef]);

  return telemetry;
}
