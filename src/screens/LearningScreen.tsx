import type { LearningView } from '../lib/normalize.ts'

export function LearningScreen({ learning }: { learning: LearningView }) {
  const empty = !learning.rulesVersion && learning.rules.length === 0 && learning.lessons.length === 0 && learning.topTraders.length === 0
  return (
    <div className="space-y-6 px-4 pt-2 pb-6 xl:grid xl:grid-cols-2 xl:gap-6 xl:space-y-0 xl:px-6">
      <div className="xl:col-span-2">
        <p className="text-[11px] font-semibold tracking-[0.14em] text-[#8e9890] uppercase">Rules</p>
        <p className="mt-1 text-3xl font-semibold">{learning.rulesVersion ?? '—'}</p>
        <p className="mt-1 text-xs text-[#8e9890]">
          {learning.rulesDate ? learning.rulesDate : 'No rules date'} · paper book
        </p>
      </div>
      {empty ? <p className="text-sm text-[#8e9890]">No lessons yet</p> : null}
      {learning.rules.length > 0 ? (
        <section>
          <h2 className="text-[15px] font-semibold">Key rules</h2>
          <ul className="mt-2 space-y-2">
            {learning.rules.map((rule) => (
              <li key={rule} className="rounded-2xl bg-[#141716] px-3 py-2.5 text-sm leading-snug text-[#d5ddd6]">
                {rule}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section>
        <h2 className="text-[15px] font-semibold">Latest lessons</h2>
        {learning.lessons.length === 0 ? (
          <p className="mt-2 text-sm text-[#8e9890]">No lessons yet</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {learning.lessons.map((lesson) => (
              <li key={lesson} className="text-sm leading-snug text-[#d5ddd6]">
                {lesson}
              </li>
            ))}
          </ul>
        )}
      </section>
      {learning.patternModel.length > 0 || learning.patternStatus ? (
        <section>
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">Pattern model</h2>
            {learning.patternStatus ? (
              <span className="rounded-full bg-[#1d2320] px-2.5 py-0.5 text-[11px] font-medium text-[#8e9890]">
                {learning.patternStatus}
              </span>
            ) : null}
          </div>
          <ul className="mt-2 space-y-2">
            {learning.patternModel.map((line) => (
              <li key={line} className="rounded-2xl bg-[#141716] px-3 py-2.5 text-sm leading-snug text-[#d5ddd6]">
                {line}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section>
        <h2 className="text-[15px] font-semibold">Top traders</h2>
        {learning.topTraders.length === 0 ? (
          <p className="mt-2 text-sm text-[#8e9890]">No top-trader stats yet</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {learning.topTraders.map((trader) => (
              <li key={trader} className="rounded-2xl bg-[#141716] px-3 py-2.5 text-sm leading-snug text-[#d5ddd6]">
                {trader}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
