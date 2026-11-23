import { useState } from 'react'
import {
  AlertTriangle,
  CalendarDays,
  ChevronDown,
  Clock,
  Flower2,
  Leaf,
  Minus,
  Plus,
  RotateCcw,
  Snowflake,
  Sparkles,
  Sun,
  Thermometer,
  Users,
  Zap,
} from 'lucide-react'

import {
  APPLIANCES,
  DAYS,
  DEFAULT_FORM,
  MONTHS,
  SEASON_BY_MONTH,
  SEASONS,
} from '../lib/constants'
import { formatHour } from '../lib/format'
import { Badge, Card, Spinner } from './ui'

const SEASON_ICONS = {
  Spring: Flower2,
  Summer: Sun,
  Fall: Leaf,
  Winter: Snowflake,
}

const selectClasses =
  'w-full appearance-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 pr-10 text-sm font-medium text-slate-800 shadow-sm transition hover:border-slate-300 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:hover:border-slate-600'

function Field({ label, htmlFor, icon: Icon, hint, children, className = '' }) {
  return (
    <div className={className}>
      <div className="mb-2 flex items-center justify-between gap-3">
        <label
          htmlFor={htmlFor}
          className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
        >
          {Icon && (
            <Icon className="size-3.5 text-slate-400 dark:text-slate-500" aria-hidden="true" />
          )}
          {label}
        </label>
        {hint && (
          <span className="font-mono text-[11px] font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
            {hint}
          </span>
        )}
      </div>
      {children}
    </div>
  )
}

function Select({ id, value, onChange, children }) {
  return (
    <div className="relative">
      <select
        id={id}
        value={value}
        onChange={onChange}
        className={selectClasses}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-slate-400"
        aria-hidden="true"
      />
    </div>
  )
}

export function PredictionForm({ onSubmit, loading, error }) {
  const [form, setForm] = useState(DEFAULT_FORM)
  const [validationError, setValidationError] = useState(null)

  const update = (key, value) => {
    setValidationError(null)
    setForm((current) => ({ ...current, [key]: value }))
  }

  const handleMonthChange = (event) => {
    const month = Number(event.target.value)
    setValidationError(null)
    setForm((current) => ({
      ...current,
      month,
      season: SEASON_BY_MONTH[month] ?? current.season,
    }))
  }

  const handleReset = () => {
    setValidationError(null)
    setForm(DEFAULT_FORM)
  }

  const handleSubmit = (event) => {
    event.preventDefault()

    const payload = {
      appliance_type: form.appliance_type,
      temperature: Number(form.temperature),
      season: form.season,
      household_size: Number(form.household_size),
      hour: Number(form.hour),
      month: Number(form.month),
      day_of_week: Number(form.day_of_week),
    }

    if (!Number.isFinite(payload.temperature)) {
      setValidationError('Temperature must be a valid number.')
      return
    }
    if (payload.temperature < -10 || payload.temperature > 50) {
      setValidationError('Temperature must be between -10 °C and 50 °C.')
      return
    }
    if (payload.household_size < 1 || payload.household_size > 20) {
      setValidationError('Household size must be between 1 and 20 people.')
      return
    }

    onSubmit(payload)
  }

  const temperatureProgress = ((form.temperature + 10) / 60) * 100
  const hourProgress = (form.hour / 23) * 100
  const message = validationError ?? error

  return (
    <Card className="p-5 sm:p-6 lg:p-7">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            Input conditions
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Describe the household scenario to score.
          </p>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-500 transition hover:border-emerald-300 hover:text-emerald-700 dark:border-slate-700 dark:text-slate-400 dark:hover:border-emerald-500/40 dark:hover:text-emerald-300"
        >
          <RotateCcw className="size-3" aria-hidden="true" />
          Reset
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 grid gap-5 sm:grid-cols-2">
        <Field
          label="Appliance type"
          htmlFor="appliance"
          icon={Zap}
          className="sm:col-span-2"
        >
          <Select
            id="appliance"
            value={form.appliance_type}
            onChange={(event) => update('appliance_type', event.target.value)}
          >
            {APPLIANCES.map((appliance) => (
              <option key={appliance} value={appliance}>
                {appliance}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Season" className="sm:col-span-2">
          <div
            role="group"
            aria-label="Season"
            className="grid grid-cols-4 gap-1.5 rounded-xl bg-slate-100 p-1.5 dark:bg-slate-800/60"
          >
            {SEASONS.map((season) => {
              const Icon = SEASON_ICONS[season]
              const active = form.season === season
              return (
                <button
                  key={season}
                  type="button"
                  onClick={() => update('season', season)}
                  aria-pressed={active}
                  className={`flex flex-col items-center gap-1 rounded-lg px-1 py-2 text-[11px] font-semibold transition ${
                    active
                      ? 'bg-white text-emerald-700 shadow-sm ring-1 ring-emerald-500/20 dark:bg-slate-900 dark:text-emerald-300 dark:ring-emerald-400/30'
                      : 'text-slate-500 hover:bg-white/60 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-900/60 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {season}
                </button>
              )
            })}
          </div>
        </Field>

        <Field
          label="Outdoor temperature"
          htmlFor="temperature"
          icon={Thermometer}
          hint={`${form.temperature.toFixed(1)} °C`}
          className="sm:col-span-2"
        >
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3.5 dark:border-slate-700 dark:bg-slate-950/40">
            <input
              id="temperature"
              type="range"
              min="-10"
              max="50"
              step="0.5"
              value={form.temperature}
              onChange={(event) =>
                update('temperature', Number(event.target.value))
              }
              className="range-input"
              style={{ '--range-progress': `${temperatureProgress}%` }}
              aria-valuetext={`${form.temperature.toFixed(1)} degrees Celsius`}
            />
            <div className="mt-2 flex justify-between font-mono text-[10px] text-slate-400 dark:text-slate-500">
              <span>-10 °C</span>
              <span>20 °C</span>
              <span>50 °C</span>
            </div>
          </div>
        </Field>

        <Field label="Household size" htmlFor="household" icon={Users}>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                update('household_size', Math.max(1, form.household_size - 1))
              }
              disabled={form.household_size <= 1}
              aria-label="Decrease household size"
              className="grid size-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-emerald-300 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-300 dark:hover:border-emerald-500/40 dark:hover:text-emerald-300"
            >
              <Minus className="size-4" aria-hidden="true" />
            </button>
            <div className="flex h-10 flex-1 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 font-mono text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-950/40 dark:text-white">
              <span id="household" aria-live="polite">
                {form.household_size}
              </span>
              <span className="text-[10px] font-medium text-slate-400">
                {form.household_size === 1 ? 'person' : 'people'}
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                update('household_size', Math.min(20, form.household_size + 1))
              }
              disabled={form.household_size >= 20}
              aria-label="Increase household size"
              className="grid size-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-emerald-300 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-300 dark:hover:border-emerald-500/40 dark:hover:text-emerald-300"
            >
              <Plus className="size-4" aria-hidden="true" />
            </button>
          </div>
        </Field>

        <Field label="Month" htmlFor="month" icon={CalendarDays}>
          <Select
            id="month"
            value={form.month}
            onChange={handleMonthChange}
          >
            {MONTHS.map((month) => (
              <option key={month.value} value={month.value}>
                {month.label}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label="Hour of day"
          htmlFor="hour"
          icon={Clock}
          hint={formatHour(form.hour)}
          className="sm:col-span-2"
        >
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3.5 dark:border-slate-700 dark:bg-slate-950/40">
            <input
              id="hour"
              type="range"
              min="0"
              max="23"
              step="1"
              value={form.hour}
              onChange={(event) => update('hour', Number(event.target.value))}
              className="range-input"
              style={{ '--range-progress': `${hourProgress}%` }}
              aria-valuetext={`${formatHour(form.hour)}`}
            />
            <div className="mt-2 flex justify-between font-mono text-[10px] text-slate-400 dark:text-slate-500">
              <span>00:00</span>
              <span>12:00</span>
              <span>23:00</span>
            </div>
          </div>
        </Field>

        <Field
          label="Day of week"
          htmlFor="day"
          icon={CalendarDays}
          className="sm:col-span-2"
        >
          <Select
            id="day"
            value={form.day_of_week}
            onChange={(event) =>
              update('day_of_week', Number(event.target.value))
            }
          >
            {DAYS.map((day) => (
              <option key={day.value} value={day.value}>
                {day.label}
              </option>
            ))}
          </Select>
        </Field>

        {message && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-relaxed text-rose-700 sm:col-span-2 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-300"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{message}</span>
          </div>
        )}

        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={loading}
            className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-linear-to-r from-emerald-600 to-teal-600 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-emerald-600/25 transition hover:from-emerald-500 hover:to-teal-500 hover:shadow-emerald-500/30 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {loading ? (
              <>
                <Spinner className="size-4" />
                Predicting…
              </>
            ) : (
              <>
                <Sparkles className="size-4" aria-hidden="true" />
                Predict energy use
              </>
            )}
          </button>

          <div className="mt-3 flex items-center justify-between gap-2">
            <p className="text-[11px] leading-relaxed text-slate-400 dark:text-slate-500">
              Sends one POST request to the Django model.
            </p>
            <Badge variant="slate" className="shrink-0 font-mono">
              POST /predict/
            </Badge>
          </div>
        </div>
      </form>
    </Card>
  )
}
