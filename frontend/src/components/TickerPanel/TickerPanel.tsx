import { forwardRef } from 'react';

export const TickerPanel = forwardRef<HTMLCanvasElement>(function TickerPanel(_props, ref) {
  return (
    <div className="ticker-panel">
      <div className="ticker-header">The Tape / Live Trade Ticker</div>
      <div className="ticker-col-headers">
        <span>Time</span>
        <span>Price</span>
        <span>Volume</span>
      </div>
      <div className="ticker-body">
        <canvas ref={ref} />
      </div>
    </div>
  );
});
