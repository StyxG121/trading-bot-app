import { AgentCard } from '../components/AgentCards.tsx'
import type { BookView } from './types.ts'

export function AgentsScreen({ book }: { book: BookView }) {
  return (
    <div className="hud-enter space-y-3 px-4 pt-2 pb-4 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0 lg:px-6">
      <div className="flex items-baseline justify-between lg:col-span-2">
        <h2 className="text-lg font-semibold">Agents</h2>
        <p className="text-xs text-[#8aa0b8]">
          {book.live ? (book.lastScanLabel ? `Last scan ${book.lastScanLabel}` : 'No scan yet') : 'Not live yet'}
        </p>
      </div>
      {book.agents.map((agent) => (
        <AgentCard key={agent.id} agent={agent} waiting={!book.live} wide />
      ))}
    </div>
  )
}
