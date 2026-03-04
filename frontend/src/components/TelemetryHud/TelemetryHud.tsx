import { PANEL_LABELS } from '../../types';
import type { Telemetry, PanelState } from '../../types';

interface TelemetryHudProps {
  telemetry: Telemetry;
  panels: PanelState;
  onTogglePanel: (key: keyof PanelState) => void;
}

export function TelemetryHud({ telemetry, panels, onTogglePanel }: TelemetryHudProps) {
  const fpsClass = telemetry.fps >= 55 ? '' : telemetry.fps >= 30 ? ' warn' : ' danger';
  const wsClass = telemetry.wsStatus;

  return (
    <div className="telemetry-hud">
      <div className="hud-group">
        <div>
          <div className="hud-group-title">System Status</div>
          <div className="hud-status-row">
            <span className={`hud-dot ${wsClass}`} />
            <span className={`hud-status-text ${wsClass}`}>
              {telemetry.wsStatus === 'open' ? 'CONNECTED' : telemetry.wsStatus.toUpperCase()}
            </span>
          </div>
        </div>
      </div>
      <div className="hud-group">
        <div>
          <div className="hud-group-title">Live FPS</div>
          <div className="hud-status-row">
            <span className={`hud-big-value${fpsClass}`}>{telemetry.fps}</span>
            <span className="hud-sub">Target 60 FPS</span>
          </div>
        </div>
      </div>
      <div className="hud-group">
        <div>
          <div className="hud-group-title">Ingestion Rate</div>
          <div className="hud-status-row">
            <span className="hud-rate-value">{telemetry.tradesPerSec.toLocaleString()}</span>
            <span className="hud-rate-unit">msgs/sec</span>
          </div>
        </div>
      </div>
      <div className="hud-group">
        <div>
          <div className="hud-group-title">Buffer Health</div>
          <div className="hud-status-row">
            <div className="hud-bar-track">
              <div className="hud-bar-fill" style={{ width: `${telemetry.bufferPct}%` }} />
            </div>
            <span className="hud-bar-pct">{telemetry.bufferPct}%</span>
          </div>
        </div>
      </div>
      <div className="hud-group hud-toggles">
        <div>
          <div className="hud-group-title">Panels</div>
          <div className="hud-status-row">
            {PANEL_LABELS.map(({ key, label }) => (
              <button
                key={key}
                className={`panel-toggle${panels[key] ? ' active' : ''}`}
                onClick={() => onTogglePanel(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
