import { Activity, Gauge, TrendingUp, Trophy } from 'lucide-react'

import { formatFixed, shortModelName } from '../lib/format'
import { Skeleton } from './ui'

const TONES = {
  emerald:
    'bg-emerald-50 text-emerald-600 ring-emerald-600/10 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/20',
  teal: 'bg-teal-50 text-teal-600 ring-teal-600/10 dark:bg-teal-500/10 dark:text-teal-300 dark:ring-teal-400/20',
  sky: 'bg-sky-50 text-sky-600 ring-sky-600/10 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-400/20',
  amber:
    'bg-amber-50 text-amber-600 ring-amber-600/10 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20',
}

function StatCard({ icon: Icon, label, value, hint, tone = 'emerald', loading }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm shadow-slate-900/[0.03] sm:p-5 dark:border-slate-800 dark:bg-slate-900/70">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
          {label}
        </p>
        <span
          className={`grid size-8 shrink-0 place-items-center rounded-xl ring-1 ring-inset ${TONES[tone]}`}
        >
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </div>

      {loading ? (
        <Skeleton className="mt-3 h-8 w-24" />
      ) : (
        <p className="mt-3 font-mono text-lg font-bold leading-tight tabular-nums break-words text-slate-900 sm:text-2xl dark:text-white">
          {value}
        </p>
      )}

      <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        {hint}
      </p>
    </div>
  )
}

export function StatsGrid({ bestModel, bestR2, bestMae, predictionCount, loading }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      <StatCard
        icon={Trophy}
        label="Best model"
        value={bestModel ? shortModelName(bestModel.Model) : '—'}
        hint="Ranked by R² score"
        tone="emerald"
        loading={loading}
      />
      <StatCard
        icon={TrendingUp}
        label="Best R²"
        value={formatFixed(bestR2)}
        hint="Closer to 1.0 is better"
        tone="teal"
        loading={loading}
      />
      <StatCard
        icon={Gauge}
        label="Lowest MAE"
        value={formatFixed(bestMae)}
        hint="Mean absolute error (kWh)"
        tone="sky"
        loading={loading}
      />
      <StatCard
        icon={Activity}
        label="Predictions run"
        value={predictionCount}
        hint="Saved locally in this browser"
        tone="amber"
        loading={false}
      />
    </div>
  )
}
