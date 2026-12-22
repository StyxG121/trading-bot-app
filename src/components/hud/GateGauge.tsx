import { GO_LIVE_GATE_USD } from '../../lib/hud.ts'

export function GateGauge({ equity }: { equity: number | null }) {
  const progress = equity == null ? 0 : Math.max(0, Math.min(1, equity / GO_LIVE_GATE_USD))
  const pct = Math.round(progress * 1000) / 10
  const remaining = equity == null ? null : GO_LIVE_GATE_USD - equity
  const reached = equity != null && equity >= GO_LIVE_GATE_USD

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="hud-kicker">Go-live gate</p>
        <p className="font-mono text-[11px] tabular-nums text-[#3de7ff]">
          {equity == null ? '—' : `${pct.toFixed(1)}%`} · ${GO_LIVE_GATE_USD.toLocaleString('en-US')}
        </p>
      </div>
      <div
        className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/8 ring-1 ring-[#3de7ff]/20"
        role="meter"
        aria-label="Progress toward the $11,000 go-live gate"
        aria-valuemin={0}
        aria-valuemax={GO_LIVE_GATE_USD}
        aria-valuenow={equity ?? 0}
      >
        <div
          className={`hud-gauge-fill h-full rounded-full ${reached ? 'bg-[#3dff9a] shadow-[0_0_12px_#3dff9a]' : 'bg-[#3de7ff] shadow-[0_0_12px_#3de7ff]'}`}
          style={{ width: `${progress * 100}%` }}
        />
      </div>
      <p className="mt-1.5 font-mono text-[11px] tabular-nums text-[#8aa0b8]">
        {remaining == null
          ? 'Waiting for equity'
          : reached
            ? 'Gate cleared — awaiting explicit go-live'
            : `$${Math.max(0, remaining).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} remaining to gate`}
      </p>
    </div>
  )
}
