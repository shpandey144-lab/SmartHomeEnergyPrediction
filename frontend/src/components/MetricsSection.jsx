import { useMemo } from 'react'
import {
  AlertTriangle,
  Gauge,
  Info,
  RefreshCw,
  Trophy,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { chartModelName, shortModelName } from '../lib/format'
import { MetricsTable } from './MetricsTable'
import { Badge, Card, SectionHeading, Skeleton, Spinner } from './ui'

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const row = payload[0]?.payload

  return (
    <div
      className="rounded-xl border px-3 py-2 text-xs shadow-xl"
      style={{
        backgroundColor: 'var(--tooltip-bg)',
        borderColor: 'var(--tooltip-border)',
        color: 'var(--tooltip-text)',
      }}
    >
      <p className="font-semibold">{row?.model}</p>
      <div className="mt-1.5 space-y-1">
        {payload.map((item) => (
          <p key={item.dataKey} className="flex items-center gap-2">
            <span
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: item.color || item.fill }}
            />
            <span className="opacity-70">{item.name}</span>
            <span className="ml-auto font-mono font-semibold tabular-nums">
              {Number(item.value).toFixed(4)}
            </span>
          </p>
        ))}
      </div>
    </div>
  )
}

function ChartHeader({ title, subtitle, badge, badgeVariant = 'emerald' }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          {title}
        </h3>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          {subtitle}
        </p>
      </div>
      <Badge variant={badgeVariant} className="shrink-0">
        {badge}
      </Badge>
    </div>
  )
}

function R2Chart({ metrics, bestModelName }) {
  const data = useMemo(
    () =>
      metrics.map((row) => ({
        model: row.Model,
        short: chartModelName(row.Model),
        value: Number(row['R2 Score']),
        best: row.Model === bestModelName,
      })),
    [metrics, bestModelName],
  )

  const domain = useMemo(() => {
    const values = data.map((item) => item.value).filter(Number.isFinite)
    if (!values.length) return [0, 1]
    const min = Math.min(...values)
    const max = Math.max(...values)
    const padding = Math.max((max - min) * 0.45, 0.004)
    return [
      Math.max(0, Number((min - padding).toFixed(3))),
      Number((max + padding).toFixed(3)),
    ]
  }, [data])

  return (
    <Card className="p-5">
      <ChartHeader
        title="R² score by model"
        subtitle="Coefficient of determination — higher is better"
        badge="Higher = better"
      />

      <div className="mt-5 h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 26, right: 4, left: -18, bottom: 0 }}
            barCategoryGap="26%"
          >
            <defs>
              <linearGradient id="r2-best" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--bar-best-from)" />
                <stop offset="100%" stopColor="var(--bar-best-to)" />
              </linearGradient>
            </defs>

            <CartesianGrid
              strokeDasharray="4 4"
              stroke="var(--grid-line)"
              vertical={false}
            />
            <XAxis
              dataKey="short"
              axisLine={false}
              tickLine={false}
              interval={0}
              tick={{ fill: 'var(--axis-text)', fontSize: 11 }}
            />
            <YAxis
              domain={domain}
              width={48}
              axisLine={false}
              tickLine={false}
              tickFormatter={(value) => Number(value).toFixed(3)}
              tick={{ fill: 'var(--axis-text)', fontSize: 11 }}
            />
            <Tooltip
              content={<ChartTooltip />}
              cursor={{ fill: 'var(--hover-fill)' }}
            />
            <Bar
              dataKey="value"
              name="R² score"
              radius={[8, 8, 0, 0]}
              maxBarSize={56}
            >
              {data.map((item) => (
                <Cell
                  key={item.model}
                  fill={item.best ? 'url(#r2-best)' : 'var(--bar-muted)'}
                />
              ))}
              <LabelList
                dataKey="value"
                position="top"
                formatter={(value) => Number(value).toFixed(4)}
                style={{
                  fill: 'var(--label-text)',
                  fontSize: 11,
                  fontWeight: 600,
                }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-400 dark:text-slate-500">
        <Info className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
        The axis is zoomed in so the small differences between models stay
        visible.
      </p>
    </Card>
  )
}

function ErrorChart({ metrics }) {
  const data = useMemo(
    () =>
      metrics.map((row) => ({
        model: row.Model,
        short: chartModelName(row.Model),
        mae: Number(row.MAE),
        rmse: Number(row.RMSE),
      })),
    [metrics],
  )

  return (
    <Card className="p-5">
      <ChartHeader
        title="Error comparison"
        subtitle="Mean absolute error vs. root mean squared error"
        badge="Lower = better"
        badgeVariant="sky"
      />

      <div className="mt-5 h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 8, right: 4, left: -18, bottom: 0 }}
            barGap={3}
            barCategoryGap="24%"
          >
            <CartesianGrid
              strokeDasharray="4 4"
              stroke="var(--grid-line)"
              vertical={false}
            />
            <XAxis
              dataKey="short"
              axisLine={false}
              tickLine={false}
              interval={0}
              tick={{ fill: 'var(--axis-text)', fontSize: 11 }}
            />
            <YAxis
              width={48}
              axisLine={false}
              tickLine={false}
              tickFormatter={(value) => Number(value).toFixed(2)}
              tick={{ fill: 'var(--axis-text)', fontSize: 11 }}
            />
            <Tooltip
              content={<ChartTooltip />}
              cursor={{ fill: 'var(--hover-fill)' }}
            />
            <Legend
              iconType="circle"
              iconSize={8}
              wrapperStyle={{ fontSize: 11 }}
              formatter={(value) => (
                <span style={{ color: 'var(--axis-text)' }}>{value}</span>
              )}
            />
            <Bar
              dataKey="mae"
              name="MAE"
              fill="var(--bar-mae)"
              radius={[6, 6, 0, 0]}
              maxBarSize={26}
            />
            <Bar
              dataKey="rmse"
              name="RMSE"
              fill="var(--bar-rmse)"
              radius={[6, 6, 0, 0]}
              maxBarSize={26}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-400 dark:text-slate-500">
        <Info className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
        Both metrics are measured in kW — lower values mean smaller prediction
        errors.
      </p>
    </Card>
  )
}

function MetricsSkeleton() {
  return (
    <div className="mt-6 space-y-5">
      <div className="grid gap-5 lg:grid-cols-2">
        {[0, 1].map((index) => (
          <Card key={index} className="p-5">
            <div className="flex items-center justify-between">
              <div className="space-y-2">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-3 w-52" />
              </div>
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
            <Skeleton className="mt-5 h-64 w-full rounded-2xl" />
          </Card>
        ))}
      </div>
      <Skeleton className="h-56 w-full rounded-3xl" />
    </div>
  )
}

export function MetricsSection({ metrics, status, error, onRetry, bestModel }) {
  const loading = status === 'loading'

  return (
    <section id="models" className="scroll-mt-24">
      <SectionHeading
        eyebrow="Model comparison"
        title="Which model performs best?"
        description="Four regression models were trained on the same 30-feature HomeC dataset. Compare their accuracy before trusting a prediction."
        icon={Trophy}
        action={
          bestModel ? (
            <Badge variant="amber" className="w-fit px-3 py-1.5">
              <Trophy className="size-3.5" aria-hidden="true" />
              Best: {shortModelName(bestModel.Model)}
            </Badge>
          ) : null
        }
      />

      {status === 'error' && (
        <Card className="mt-6 p-6">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
                <AlertTriangle className="size-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Could not load model metrics
                </p>
                <p className="mt-0.5 max-w-xl text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {error}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:text-emerald-700 dark:border-slate-700 dark:text-slate-200 dark:hover:border-emerald-500/40 dark:hover:text-emerald-300"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        </Card>
      )}

      {loading && <MetricsSkeleton />}

      {!loading && status === 'ready' && metrics.length > 0 && (
        <>
          <div className="mt-6 grid gap-5 lg:grid-cols-2">
            <R2Chart metrics={metrics} bestModelName={bestModel?.Model} />
            <ErrorChart metrics={metrics} />
          </div>

          <div className="mt-8 flex items-center gap-2">
            <Gauge className="size-4 text-emerald-500" aria-hidden="true" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Full metrics table
            </h3>
            <span className="ml-auto hidden items-center gap-1.5 text-[11px] text-slate-400 sm:flex dark:text-slate-500">
              {loading ? (
                <Spinner className="size-3" />
              ) : (
                <Info className="size-3" aria-hidden="true" />
              )}
              Click a column header to sort
            </span>
          </div>

          <MetricsTable metrics={metrics} bestModelName={bestModel?.Model} />
        </>
      )}
    </section>
  )
}
