import { gaugeAriaText } from './a11y'

export function gaugeValue(v: number): number {
  if (!Number.isFinite(v)) return 0
  return Math.floor(Math.min(100, Math.max(0, v)))
}

export function Gauge({ label, value, color }: { label: string; value: number; color: string }) {
  const v = gaugeValue(value)
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="w-14">{label}</span>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={v}
        aria-valuetext={gaugeAriaText(label, v)}
        className="h-3 w-40 min-w-0 shrink overflow-hidden rounded bg-black/50"
      >
        <div style={{ width: `${v}%`, background: color, height: "100%" }} />
      </div>
      <span aria-hidden="true">{v}</span>
    </div>
  );
}

export function Gauges({ ghost, water }: { ghost: number; water: number }) {
  return (
    <div className="flex flex-col gap-1">
      <Gauge label="Ghost" value={ghost} color="#cfd8e0" />
      <Gauge label="Water" value={water} color="#2f7fb8" />
    </div>
  );
}

export function WrapGauge({ wrap }: { wrap: number }) {
  return <Gauge label="Wrap" value={wrap} color="#d9c7a0" />;
}
