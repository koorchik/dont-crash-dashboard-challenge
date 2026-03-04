import { forwardRef } from 'react';

export const VolumePanel = forwardRef<HTMLCanvasElement>(function VolumePanel(_props, ref) {
  return (
    <div className="chart-panel volume-panel">
      <span className="chart-title">Volume Histogram</span>
      <canvas ref={ref} />
    </div>
  );
});
