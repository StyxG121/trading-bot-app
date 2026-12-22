import { useEffect, useRef, useState } from 'react'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion.ts'

export function AnimatedNumber({
  value,
  format,
  className,
}: {
  value: number | null
  format: (value: number) => string
  className?: string
}) {
  const reduced = usePrefersReducedMotion()
  const [shown, setShown] = useState<number | null>(value)
  const fromRef = useRef<number>(value ?? 0)

  useEffect(() => {
    if (value == null || reduced) {
      fromRef.current = value ?? 0
      return
    }
    const from = fromRef.current
    const start = performance.now()
    const duration = 720
    let frame = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - (1 - t) ** 3
      setShown(from + (value - from) * eased)
      if (t < 1) frame = requestAnimationFrame(tick)
      else fromRef.current = value
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [reduced, value])

  const display = reduced || value == null ? value : shown
  if (display == null) return <span className={className}>—</span>
  return <span className={className}>{format(display)}</span>
}
