import { Zap } from 'lucide-react'

export function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200/80 bg-white/60 dark:border-slate-800 dark:bg-slate-900/40">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-center sm:flex-row sm:text-left sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-xl bg-linear-to-br from-emerald-400 to-teal-600">
            <Zap className="size-4 text-white" fill="currentColor" strokeWidth={1.5} aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
              EcoPredict
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Smart Home Energy Consumption Prediction
            </p>
          </div>
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Django · React · Tailwind CSS · Recharts
        </p>

        <p className="max-w-xs text-[11px] leading-relaxed text-slate-400 dark:text-slate-500">
          Predictions are model estimates. Actual energy use varies with
          appliances and behaviour.
        </p>
      </div>
    </footer>
  )
}
