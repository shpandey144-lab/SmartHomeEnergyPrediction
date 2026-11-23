import { useMemo, useState } from 'react'
import { ChevronDown, Trophy } from 'lucide-react'

import { formatFixed } from '../lib/format'
import { Badge } from './ui'

const COLUMNS = [
  { key: 'Model', label: 'Model', numeric: false },
  { key: 'MAE', label: 'MAE', numeric: true },
  { key: 'MSE', label: 'MSE', numeric: true },
  { key: 'RMSE', label: 'RMSE', numeric: true },
  { key: 'R2 Score', label: 'R² score', numeric: true },
]

export function MetricsTable({ metrics, bestModelName }) {
  const [sort, setSort] = useState({ key: 'R2 Score', dir: 'desc' })

  const rows = useMemo(() => {
    const copy = [...metrics]
    copy.sort((a, b) => {
      const left = a[sort.key]
      const right = b[sort.key]
      const comparison =
        typeof left === 'number' && typeof right === 'number'
          ? left - right
          : String(left).localeCompare(String(right))
      return sort.dir === 'asc' ? comparison : -comparison
    })
    return copy
  }, [metrics, sort])

  const bestValues = useMemo(() => {
    if (!metrics.length) return {}
    const numericKeys = ['MAE', 'MSE', 'RMSE', 'R2 Score']
    return numericKeys.reduce((acc, key) => {
      const values = metrics.map((row) => Number(row[key]))
      acc[key] = key === 'R2 Score' ? Math.max(...values) : Math.min(...values)
      return acc
    }, {})
  }, [metrics])

  const toggleSort = (column) => {
    setSort((current) =>
      current.key === column.key
        ? { key: column.key, dir: current.dir === 'asc' ? 'desc' : 'asc' }
        : { key: column.key, dir: column.numeric ? 'desc' : 'asc' },
    )
  }

  if (!metrics.length) {
    return (
      <p className="mt-5 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
        No model metrics available.
      </p>
    )
  }

  return (
    <>
      {/* Desktop table */}
      <div className="mt-5 hidden overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/[0.03] md:block dark:border-slate-800 dark:bg-slate-900/70">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-100 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-950/40">
            <tr>
              <th
                scope="col"
                className="px-5 py-3 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500"
              >
                #
              </th>
              {COLUMNS.map((column) => {
                const active = sort.key === column.key
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={
                      active
                        ? sort.dir === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : 'none'
                    }
                    className={`px-5 py-3 text-[10px] font-bold uppercase tracking-[0.14em] ${
                      column.numeric ? 'text-right' : 'text-left'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(column)}
                      className={`inline-flex items-center gap-1 transition ${
                        active
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300'
                      }`}
                    >
                      {column.label}
                      <ChevronDown
                        className={`size-3 transition-transform ${
                          active && sort.dir === 'asc' ? 'rotate-180' : ''
                        } ${active ? 'opacity-100' : 'opacity-40'}`}
                        aria-hidden="true"
                      />
                    </button>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map((row, index) => {
              const isBest = row.Model === bestModelName
              return (
                <tr
                  key={row.Model}
                  className={
                    isBest
                      ? 'bg-emerald-50/60 dark:bg-emerald-500/[0.06]'
                      : 'transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                  }
                >
                  <td className="px-5 py-3.5 font-mono text-xs text-slate-400 dark:text-slate-500">
                    {String(index + 1).padStart(2, '0')}
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {row.Model}
                      </span>
                      {isBest && (
                        <Badge variant="emerald">
                          <Trophy className="size-3" aria-hidden="true" />
                          Best R²
                        </Badge>
                      )}
                    </div>
                  </td>
                  {COLUMNS.filter((column) => column.numeric).map((column) => {
                    const isBestValue = Number(row[column.key]) === bestValues[column.key]
                    return (
                      <td
                        key={column.key}
                        className={`px-5 py-3.5 text-right font-mono tabular-nums ${
                          isBestValue
                            ? 'font-bold text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {formatFixed(row[column.key])}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="mt-5 space-y-3 md:hidden">
        {rows.map((row, index) => {
          const isBest = row.Model === bestModelName
          return (
            <div
              key={row.Model}
              className={`rounded-2xl border p-4 ${
                isBest
                  ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-500/25 dark:bg-emerald-500/[0.06]'
                  : 'border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900/70'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-slate-400">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    {row.Model}
                  </p>
                </div>
                {isBest && (
                  <Badge variant="emerald" className="shrink-0">
                    <Trophy className="size-3" aria-hidden="true" />
                    Best
                  </Badge>
                )}
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-slate-200/70 pt-3 dark:border-slate-800">
                {COLUMNS.filter((column) => column.numeric).map((column) => (
                  <div key={column.key}>
                    <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500">
                      {column.label}
                    </dt>
                    <dd
                      className={`mt-0.5 font-mono text-sm tabular-nums ${
                        Number(row[column.key]) === bestValues[column.key]
                          ? 'font-bold text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {formatFixed(row[column.key])}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )
        })}
      </div>
    </>
  )
}
