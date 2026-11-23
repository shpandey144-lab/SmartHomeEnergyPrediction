import { Moon, Server, Sun, Zap } from 'lucide-react'

import { API_BASE_URL } from '../lib/api'
import { Spinner } from './ui'

function StatusPill({ status }) {
  if (status === 'loading') {
    return (
      <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/80 px-3 py-1.5 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-400">
        <Spinner className="size-3.5 text-emerald-500" />
        <span className="hidden sm:inline">Connecting</span>
      </span>
    )
  }

  const online = status === 'ready'

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${
        online
          ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300'
          : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300'
      }`}
      title={online ? 'Backend API reachable' : 'Backend API unreachable'}
    >
      <span className="relative flex size-2">
        {online && (
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
        )}
        <span
          className={`relative inline-flex size-2 rounded-full ${
            online ? 'bg-emerald-500' : 'bg-rose-500'
          }`}
        />
      </span>
      <span className="hidden sm:inline">API {online ? 'online' : 'offline'}</span>
      <span className="sm:hidden">{online ? 'Online' : 'Offline'}</span>
    </span>
  )
}

export function Header({ theme, onToggleTheme, status }) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-slate-50/80 backdrop-blur-xl dark:border-slate-800/70 dark:bg-slate-950/80">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <a href="#top" className="group flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-2xl bg-linear-to-br from-emerald-400 to-teal-600 shadow-lg shadow-emerald-500/25 transition-transform group-hover:scale-105">
            <Zap className="size-5 text-white" fill="currentColor" strokeWidth={1.5} aria-hidden="true" />
          </span>
          <span className="leading-tight">
            <span className="block text-base font-bold tracking-tight text-slate-900 dark:text-white">
              EcoPredict
            </span>
            <span className="hidden text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500 sm:block dark:text-slate-400">
              Smart Home Energy
            </span>
          </span>
        </a>

        <div className="flex items-center gap-2 sm:gap-3">
          <StatusPill status={status} />

          <a
            href={API_BASE_URL}
            target="_blank"
            rel="noreferrer"
            className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-emerald-300 hover:text-emerald-700 sm:inline-flex dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-emerald-500/40 dark:hover:text-emerald-300"
            title="Open the raw API root"
          >
            <Server className="size-3.5" aria-hidden="true" />
            API
          </a>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="grid size-9 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:border-emerald-300 hover:text-emerald-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-emerald-500/40 dark:hover:text-emerald-300"
          >
            {theme === 'dark' ? (
              <Sun className="size-4" aria-hidden="true" />
            ) : (
              <Moon className="size-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  )
}
