import { History, Trash2, X, Zap } from 'lucide-react'

import { dayLabel } from '../lib/features'
import { formatHour, formatKw, formatRelativeTime } from '../lib/format'
import { Badge, Card, SectionHeading } from './ui'

export function HistorySection({ history, onClear, onRemove }) {
  return (
    <section id="history" className="scroll-mt-24">
      <SectionHeading
        eyebrow="Session log"
        title="Recent predictions"
        description="A local history of the scenarios you have scored — stored only in this browser."
        icon={History}
        action={
          history.length > 0 ? (
            <button
              type="button"
              onClick={onClear}
              className="inline-flex w-fit items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-500 transition hover:border-rose-300 hover:text-rose-600 dark:border-slate-700 dark:text-slate-400 dark:hover:border-rose-500/40 dark:hover:text-rose-300"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              Clear all
            </button>
          ) : null
        }
      />

      {history.length === 0 ? (
        <Card className="mt-6">
          <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
            <span className="grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
              <History className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Nothing logged yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Run a prediction and it will show up here automatically.
              </p>
            </div>
          </div>
        </Card>
      ) : (
        <Card className="mt-6 overflow-hidden">
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {history.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center gap-3 px-4 py-3.5 transition hover:bg-slate-50/70 sm:px-5 dark:hover:bg-slate-800/40"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300">
                  <Zap className="size-4" aria-hidden="true" />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                      {formatHour(entry.hour)} · {dayLabel(entry.day)}
                    </p>
                    <Badge variant="slate">
                      {Number(entry.temperature).toFixed(0)} °F
                    </Badge>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                    Furnace 2 {Number(entry['Furnace 2 [kW]']).toFixed(2)} kW ·
                    Well {Number(entry['Well [kW]']).toFixed(2)} kW · Humidity{' '}
                    {(Number(entry.humidity) * 100).toFixed(0)}%
                  </p>
                </div>

                <div className="text-right">
                  <p className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                    {formatKw(entry.predicted_kw ?? entry.predicted_kwh)}
                    <span className="ml-1 text-[10px] font-medium text-slate-400">
                      kW
                    </span>
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-400 dark:text-slate-500">
                    {formatRelativeTime(entry.created_at)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onRemove(entry.id)}
                  aria-label={`Remove prediction for ${formatHour(entry.hour)}`}
                  className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </section>
  )
}
