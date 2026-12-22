import { ArrowLeftRight, Bitcoin, CalendarDays, GraduationCap, Radar } from 'lucide-react'
import type { Tab } from '../hooks/useRoute.ts'

const TABS: { id: Tab; label: string; icon: typeof Bitcoin }[] = [
  { id: 'swing', label: 'Trades', icon: Bitcoin },
  { id: 'agents', label: 'Agents', icon: Radar },
  { id: 'activity', label: 'Activity', icon: ArrowLeftRight },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'learning', label: 'Learning', icon: GraduationCap },
]

export function BottomNav({ tab, onChange }: { tab: Tab; onChange: (tab: Tab) => void }) {
  return (
    <nav className="fixed bottom-0 left-1/2 z-30 w-full max-w-[480px] -translate-x-1/2 border-t border-[#3de7ff]/15 bg-[#03070d]/88 backdrop-blur-xl lg:max-w-[1180px]">
      <div className="grid grid-cols-5 pb-[env(safe-area-inset-bottom)]">
        {TABS.map((item) => {
          const active = tab === item.id
          const Icon = item.icon
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onChange(item.id)}
              className={`flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium tracking-wide ${active ? 'text-[#3de7ff]' : 'text-[#8aa0b8]'}`}
            >
              <Icon size={20} strokeWidth={active ? 2.4 : 1.8} aria-hidden />
              {item.label}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
