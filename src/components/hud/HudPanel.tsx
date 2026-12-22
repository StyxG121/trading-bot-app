import type { CSSProperties, ReactNode } from 'react'
import { cn } from '../../lib/utils.ts'

export function HudPanel({
  children,
  className,
  delay = 0,
  padded = true,
}: {
  children: ReactNode
  className?: string
  delay?: number
  padded?: boolean
}) {
  const style: CSSProperties | undefined = delay ? { animationDelay: `${delay}ms` } : undefined
  return (
    <section className={cn('hud-panel hud-enter', padded && 'p-3.5', className)} style={style}>
      <span className="hud-corner hud-corner-tl" aria-hidden />
      <span className="hud-corner hud-corner-tr" aria-hidden />
      <span className="hud-corner hud-corner-bl" aria-hidden />
      <span className="hud-corner hud-corner-br" aria-hidden />
      {children}
    </section>
  )
}
