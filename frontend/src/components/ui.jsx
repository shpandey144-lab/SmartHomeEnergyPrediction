import { Loader2 } from 'lucide-react'

const BADGE_VARIANTS = {
  emerald:
    'bg-emerald-50 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/20',
  teal: 'bg-teal-50 text-teal-700 ring-teal-600/15 dark:bg-teal-500/10 dark:text-teal-300 dark:ring-teal-400/20',
  amber:
    'bg-amber-50 text-amber-700 ring-amber-600/15 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20',
  sky: 'bg-sky-50 text-sky-700 ring-sky-600/15 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-400/20',
  rose: 'bg-rose-50 text-rose-700 ring-rose-600/15 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-400/20',
  slate:
    'bg-slate-100 text-slate-600 ring-slate-500/15 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-600/30',
}

export function Card({ className = '', children, ...props }) {
  return (
    <div
      className={`rounded-3xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/[0.03] dark:border-slate-800 dark:bg-slate-900/70 ${className}`}
      {...props}
    >
      {children}
    </div>
  )
}

export function Badge({ variant = 'emerald', className = '', children }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${BADGE_VARIANTS[variant] ?? BADGE_VARIANTS.emerald} ${className}`}
    >
      {children}
    </span>
  )
}

export function SectionHeading({ eyebrow, title, description, icon: Icon, action }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {eyebrow && (
          <p className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-600 dark:text-emerald-400">
            {Icon && <Icon className="size-3.5" aria-hidden="true" />}
            {eyebrow}
          </p>
        )}
        <h2 className="text-balance text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          {title}
        </h2>
        {description && (
          <p className="mt-2 text-sm leading-relaxed text-slate-500 sm:text-base dark:text-slate-400">
            {description}
          </p>
        )}
      </div>
      {action}
    </div>
  )
}

export function Spinner({ className = 'size-4' }) {
  return <Loader2 className={`animate-spin ${className}`} aria-hidden="true" />
}

export function Skeleton({ className = '' }) {
  return (
    <div
      className={`animate-pulse rounded-lg bg-slate-200/80 dark:bg-slate-800 ${className}`}
    />
  )
}
