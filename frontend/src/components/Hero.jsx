import {
  ArrowRight,
  CheckCircle2,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react'

import { formatFixed, shortModelName } from '../lib/format'
import { Badge, Card } from './ui'

function ScoreGauge({ value }) {
  const radius = 62
  const circumference = 2 * Math.PI * radius
  const progress = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0
  const offset = circumference * (1 - progress)

  return (
    <div className="relative grid size-44 place-items-center">
      <svg
        viewBox="0 0 160 160"
        className="size-44 -rotate-90"
        role="img"
        aria-label={`Best R squared score: ${formatFixed(value)}`}
      >
        <defs>
          <linearGradient id="gauge-gradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#34d399" />
            <stop offset="100%" stopColor="#0d9488" />
          </linearGradient>
        </defs>
        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          strokeWidth="10"
          className="stroke-emerald-500/15"
        />
        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          stroke="url(#gauge-gradient)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-1000 ease-out"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="font-mono text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
            {Number.isFinite(value) ? formatFixed(value, 4) : '—'}
          </p>
          <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">
            R² score
          </p>
        </div>
      </div>
    </div>
  )
}

export function Hero({ bestModel, bestR2, status }) {
  return (
    <section className="relative isolate overflow-hidden rounded-[2rem] border border-emerald-100 bg-linear-to-br from-emerald-50 via-white to-teal-50 px-5 py-8 shadow-sm shadow-emerald-900/[0.04] sm:px-8 sm:py-10 lg:px-10 dark:border-emerald-500/15 dark:from-emerald-950/50 dark:via-slate-900 dark:to-slate-900">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-grid [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_72%)]" />
      <div className="pointer-events-none absolute -top-24 -right-20 -z-10 size-72 rounded-full bg-emerald-300/30 blur-3xl dark:bg-emerald-500/10" />
      <div className="pointer-events-none absolute -bottom-28 -left-16 -z-10 size-72 rounded-full bg-teal-300/20 blur-3xl dark:bg-teal-500/10" />

      <div className="grid items-center gap-10 lg:grid-cols-[1.5fr_1fr]">
        <div className="animate-fade-up">
          <Badge variant="emerald" className="mb-5">
            <Sparkles className="size-3" aria-hidden="true" />
            Machine Learning · Random Forest
          </Badge>

          <h1 className="text-balance text-4xl font-extrabold leading-[1.08] tracking-tight text-slate-900 sm:text-5xl dark:text-white">
            Know your home&apos;s{' '}
            <span className="text-gradient">energy use</span> before it
            happens.
          </h1>

          <p className="mt-4 max-w-xl text-pretty text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
            Estimate the total household load from 16 monitored circuits,
            weather readings and time signals — then compare the four trained
            models behind the prediction.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a
              href="#predict"
              className="group inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-600/25 transition hover:bg-emerald-500 hover:shadow-emerald-500/30"
            >
              <Zap className="size-4" fill="currentColor" strokeWidth={1.5} aria-hidden="true" />
              Predict consumption
              <ArrowRight
                className="size-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </a>
            <a
              href="#models"
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/80 px-5 py-3 text-sm font-semibold text-slate-700 backdrop-blur transition hover:border-emerald-300 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200 dark:hover:border-emerald-500/40 dark:hover:text-emerald-300"
            >
              <Trophy className="size-4" aria-hidden="true" />
              Compare models
            </a>
          </div>

          <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            {['30 input features', '4 trained models', 'Instant inference'].map(
              (item) => (
                <li key={item} className="inline-flex items-center gap-1.5">
                  <CheckCircle2
                    className="size-3.5 text-emerald-500"
                    aria-hidden="true"
                  />
                  {item}
                </li>
              ),
            )}
          </ul>
        </div>

        <div className="animate-fade-up [animation-delay:120ms]">
          <Card className="relative mx-auto w-full max-w-xs overflow-hidden p-6 text-center">
            <div className="pointer-events-none absolute -top-10 left-1/2 size-32 -translate-x-1/2 rounded-full bg-emerald-400/15 blur-2xl" />
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">
              Best performer
            </p>

            <div className="mt-3 flex justify-center">
              <ScoreGauge value={bestR2} />
            </div>

            <p className="mt-1 truncate text-sm font-semibold text-slate-900 dark:text-white">
              {bestModel
                ? shortModelName(bestModel.Model)
                : status === 'error'
                  ? 'Metrics unavailable'
                  : 'Loading models…'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Highest R² across all trained models
            </p>
          </Card>
        </div>
      </div>
    </section>
  )
}
