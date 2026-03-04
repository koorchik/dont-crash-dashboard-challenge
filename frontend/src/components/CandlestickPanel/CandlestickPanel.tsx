import { forwardRef } from 'react';

export const CandlestickPanel = forwardRef<HTMLCanvasElement>(function CandlestickPanel(_props, ref) {
  return (
    <div className="chart-panel">
      <span className="chart-title">Candlestick Chart</span>
      <canvas ref={ref} />
    </div>
  );
});
