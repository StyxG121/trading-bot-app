export function StatusBeacon({
  label = 'ONLINE / PAPER ENGINE ACTIVE',
  tone = 'live',
}: {
  label?: string
  tone?: 'live' | 'alert' | 'idle'
}) {
  const text = tone === 'alert' ? 'text-[#f0b429]' : tone === 'idle' ? 'text-[#8aa0b8]' : 'text-[#3dff9a]'
  const dot = tone === 'alert' ? 'is-alert' : tone === 'idle' ? 'is-idle' : ''
  return (
    <p className={`inline-flex items-center gap-2 font-mono text-[10px] font-semibold tracking-[0.16em] uppercase ${text}`}>
      <span className={`hud-beacon-dot ${dot}`} aria-hidden />
      {label}
    </p>
  )
}
