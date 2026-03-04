import { useMemo, useRef, useState } from 'react';
import type { PanelState } from './types';
import { useTradeStream } from './hooks/useTradeStream';
import { useRenderLoop } from './hooks/useRenderLoop';
import { useTelemetry } from './components/TelemetryHud/useTelemetry';
import { TelemetryHud } from './components/TelemetryHud/TelemetryHud';
import { CandlestickPanel } from './components/CandlestickPanel/CandlestickPanel';
import { VolumePanel } from './components/VolumePanel/VolumePanel';
import { TickerPanel } from './components/TickerPanel/TickerPanel';
import './DontCrashDashboard.css';

function chartAreaClass(panels: PanelState): string {
  const classes = ['chart-area'];
  if (!panels.candles && panels.volume) classes.push('no-candles');
  if (panels.candles && !panels.volume) classes.push('no-volume');
  if (!panels.candles && !panels.volume) classes.push('no-charts');
  return classes.join(' ');
}

export default function DontCrashDashboard({ wsEndpoint }: { wsEndpoint: string }) {
  const candleCanvasRef = useRef<HTMLCanvasElement>(null);
  const volumeCanvasRef = useRef<HTMLCanvasElement>(null);
  const tickerCanvasRef = useRef<HTMLCanvasElement>(null);

  const [panels, setPanels] = useState<PanelState>({
    candles: true,
    volume: true,
    ticker: true,
    vrvp: true,
  });
  const panelsRef = useRef(panels);
  panelsRef.current = panels;

  const canvasRefs = useMemo(() => ({
    candle: candleCanvasRef,
    volume: volumeCanvasRef,
    ticker: tickerCanvasRef,
  }), []);

  const { controlViewRef, dataViewRef, tickerTradesRef, statsRef, workerReady } =
    useTradeStream(wsEndpoint);

  const { fpsCountRef } = useRenderLoop({
    controlViewRef,
    dataViewRef,
    tickerTradesRef,
    panelsRef,
    canvasRefs,
    enabled: workerReady,
  });

  const telemetry = useTelemetry({
    controlViewRef,
    statsRef,
    fpsCountRef,
    enabled: workerReady,
  });

  return (
    <div className="dashboard-container">
      <TelemetryHud
        telemetry={telemetry}
        panels={panels}
        onTogglePanel={(key) => setPanels(prev => ({ ...prev, [key]: !prev[key] }))}
      />
      <div className={`dashboard-body${panels.ticker ? '' : ' no-ticker'}`}>
        <div className={chartAreaClass(panels)}>
          {panels.candles && <CandlestickPanel ref={candleCanvasRef} />}
          {panels.volume && <VolumePanel ref={volumeCanvasRef} />}
        </div>
        {panels.ticker && <TickerPanel ref={tickerCanvasRef} />}
      </div>
    </div>
  );
}
