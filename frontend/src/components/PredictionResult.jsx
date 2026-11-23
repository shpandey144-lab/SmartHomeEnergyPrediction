import { useEffect, useRef, useState } from 'react'
import {
  Activity,
  Check,
  CheckCircle2,
  Copy,
  Sparkles,
  Zap,
} from 'lucide-react'

import { DAYS, MONTHS } from '../lib/constants'
import { formatHour, formatKwh, formatRelativeTime } from '../lib/format'
import { Badge, Card, Skeleton, Spinner } from './ui'

function SummaryItem({ label, value }) {
  return (
    <div>
      <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500">
        {label}
      </dt>
      <dd className="mt-0.5 truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
        {value}
      </dd>
    </div>
  )
}

export function PredictionResult({ prediction, loading, className = '' }) {
  const [copied, setCopied] = useState(false)
  const timerRef = useRef(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  const handleCopy = async () => {
    if (!prediction) return
    const payload = {
      predicted_kwh: prediction.predicted_kwh,
      input: {
        appliance_type: prediction.appliance_type,
        temperature: prediction.temperature,
        season: prediction.season,
        household_size: prediction.household_size,
        hour: prediction.hour,
        month: prediction.month,
        day_of_week: prediction.day_of_week,
      },
    }

    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2))
      setCopied(true)
      timerRef.current = setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard access can be blocked; ignore silently */
    }
  }

  const monthLabel =
    MONTHS.find((month) => month.value === prediction?.month)?.label ?? '—'
  const dayLabel =
    DAYS.find((day) => day.value === prediction?.day_of_week)?.label ?? '—'

  return (
    <Card
      id="prediction-result"
      className={`relative overflow-hidden p-5 sm:p-6 ${className}`}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-linear-to-b from-emerald-50/90 to-transparent dark:from-emerald-500/[0.07]" />

      <div className="relative flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
          <Activity className="size-4 text-emerald-500" aria-hidden="true" />
          Prediction
        </h3>
        {prediction && !loading && (
          <Badge variant="emerald">
            <CheckCircle2 className="size-3" aria-hidden="true" />
            Live result
          </Badge>
        )}
      </div>

      <div className="relative mt-4">
        {loading && (
          <div className="flex min-h-64 flex-col justify-center py-6" aria-live="polite">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-500 dark:text-slate-400">
              <Spinner className="size-4 text-emerald-500" />
              Running the model…
            </div>
            <Skeleton className="mt-6 h-14 w-48" />
            <Skeleton className="mt-3 h-4 w-32" />
            <div className="mt-8 grid grid-cols-2 gap-4">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} className="h-8 w-full" />
              ))}
            </div>
          </div>
        )}

        {!loading && !prediction && (
          <div className="grid min-h-72 place-items-center">
            <div className="max-w-xs rounded-2xl border border-dashed border-slate-300 px-6 py-10 text-center dark:border-slate-700">
              <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-500 dark:bg-emerald-500/10 dark:text-emerald-300">
                <Zap className="size-6" aria-hidden="true" />
              </span>
              <p className="mt-4 text-sm font-semibold text-slate-700 dark:text-slate-200">
                No prediction yet
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Set the conditions and run the model — your estimated hourly
                consumption will appear here.
              </p>
            </div>
          </div>
        )}

        {!loading && prediction && (
          <div className="animate-fade-in">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-600 dark:text-emerald-400">
              Estimated consumption
            </p>

            <div className="mt-1 flex items-end gap-2">
              <span className="font-mono text-4xl font-extrabold leading-none tabular-nums text-slate-900 sm:text-5xl dark:text-white">
                {formatKwh(prediction.predicted_kwh)}
              </span>
              <span className="pb-1 text-sm font-semibold text-slate-500 dark:text-slate-400">
                kWh
              </span>
            </div>

            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              ≈{' '}
              <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                {(Number(prediction.predicted_kwh) * 1000).toLocaleString(
                  'en-US',
                  { maximumFractionDigits: 0 },
                )}{' '}
                Wh
              </span>{' '}
              for this hour
            </p>

            <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-slate-100 pt-5 dark:border-slate-800">
              <SummaryItem label="Appliance" value={prediction.appliance_type} />
              <SummaryItem label="Season" value={prediction.season} />
              <SummaryItem
                label="Temperature"
                value={`${Number(prediction.temperature).toFixed(1)} °C`}
              />
              <SummaryItem
                label="Household"
                value={`${prediction.household_size} ${
                  prediction.household_size === 1 ? 'person' : 'people'
                }`}
              />
              <SummaryItem label="Time" value={formatHour(prediction.hour)} />
              <SummaryItem
                label="When"
                value={`${dayLabel}, ${monthLabel}`}
              />
            </dl>

            <div className="mt-6 flex items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  <Sparkles className="size-3 text-emerald-500" aria-hidden="true" />
                  Polynomial Regression (deg=2)
                </p>
                <p className="mt-0.5 text-[10px] text-slate-400 dark:text-slate-500">
                  {formatRelativeTime(prediction.created_at)}
                </p>
              </div>

              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-emerald-300 hover:text-emerald-700 dark:border-slate-700 dark:text-slate-300 dark:hover:border-emerald-500/40 dark:hover:text-emerald-300"
              >
                {copied ? (
                  <>
                    <Check className="size-3.5 text-emerald-500" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" aria-hidden="true" />
                    Copy
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </Card>
  )
}
