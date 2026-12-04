import { useState } from 'react'
import {
  AlertTriangle,
  CalendarDays,
  ChevronDown,
  Clock,
  CloudSun,
  RotateCcw,
  Sparkles,
  Zap,
} from 'lucide-react'

import {
  ALL_FEATURES,
  APPLIANCE_PRIMARY,
  APPLIANCE_SECONDARY,
  DAY_OPTIONS,
  DEFAULT_INPUTS,
  FEATURE_BY_KEY,
  LAG_FEATURES,
  PRESETS,
  WEATHER_PRIMARY,
  WEATHER_SECONDARY,
  dayOfWeekForDay,
  formatFeatureWithUnit,
} from '../lib/features'
import { formatHour } from '../lib/format'
import { Badge, Card, Spinner } from './ui'

const selectClasses =
  'w-full appearance-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 pr-10 text-sm font-medium text-slate-800 shadow-sm transition hover:border-slate-300 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:hover:border-slate-600'

function clampValue(feature, value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return feature.default
  return Math.min(Math.max(number, feature.min), feature.max)
}

function Section({ title, description, icon: Icon, action, children }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-950/30">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white text-emerald-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-emerald-300 dark:ring-slate-700">
            <Icon className="size-4" aria-hidden="true" />
          </span>
          <div>
            <h4 className="text-sm font-bold tracking-tight text-slate-800 dark:text-slate-100">
              {title}
            </h4>
            {description && (
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                {description}
              </p>
            )}
          </div>
        </div>
        {action}
      </div>
      <div className="mt-4 grid gap-x-5 gap-y-4 sm:grid-cols-2">{children}</div>
    </section>
  )
}

function SliderField({ feature, value, onChange, className = '' }) {
  const id = `feature-${feature.key.replace(/[^a-z0-9]+/gi, '-')}`
  const progress =
    feature.max > feature.min
      ? ((value - feature.min) / (feature.max - feature.min)) * 100
      : 100

  return (
    <div className={className}>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <label
          htmlFor={id}
          className="text-xs font-semibold text-slate-600 dark:text-slate-300"
        >
          {feature.label}
        </label>
        <span className="font-mono text-[11px] font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
          {formatFeatureWithUnit(feature, value)}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={feature.min}
        max={feature.max}
        step={feature.step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="range-input"
        style={{
          '--range-progress': `${Math.max(0, Math.min(100, progress))}%`,
        }}
        aria-valuetext={formatFeatureWithUnit(feature, value)}
      />
    </div>
  )
}

function ToggleButton({ open, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-500 transition hover:border-emerald-300 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:border-emerald-500/40 dark:hover:text-emerald-300"
    >
      {children}
      <ChevronDown
        className={`size-3.5 transition-transform ${open ? 'rotate-180' : ''}`}
        aria-hidden="true"
      />
    </button>
  )
}

export function PredictionForm({ onSubmit, loading, error }) {
  const [form, setForm] = useState(DEFAULT_INPUTS)
  const [showAllWeather, setShowAllWeather] = useState(false)
  const [showAllCircuits, setShowAllCircuits] = useState(false)
  const [showRecentLoads, setShowRecentLoads] = useState(false)

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const updateDay = (day) => {
    setForm((current) => ({
      ...current,
      day,
      day_of_week: dayOfWeekForDay(day),
    }))
  }

  const applyPreset = (preset) => {
    const values = {}
    for (const feature of ALL_FEATURES) {
      values[feature.key] = clampValue(
        feature,
        preset.values[feature.key] ?? feature.default,
      )
    }
    values.day_of_week = dayOfWeekForDay(values.day)
    setForm(values)
  }

  const handleReset = () => setForm(DEFAULT_INPUTS)

  const handleSubmit = (event) => {
    event.preventDefault()

    const payload = {}
    for (const feature of ALL_FEATURES) {
      payload[feature.key] = Number(form[feature.key])
    }
    payload.day_of_week = dayOfWeekForDay(payload.day)

    onSubmit(payload)
  }

  const renderFeature = (key) => (
    <SliderField
      key={key}
      feature={FEATURE_BY_KEY[key]}
      value={form[key]}
      onChange={(value) => update(key, value)}
    />
  )

  return (
    <Card className="p-5 sm:p-6 lg:p-7">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            Household conditions
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Set household conditions and recent load readings for the
            Random Forest forecast.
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

      <div className="mt-5">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">
          Quick presets
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-left transition hover:border-emerald-300 hover:bg-emerald-50/50 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-emerald-500/40 dark:hover:bg-emerald-500/5"
            >
              <span className="block text-[11px] font-bold text-slate-700 dark:text-slate-200">
                {preset.label}
              </span>
              <span className="mt-0.5 block text-[10px] leading-snug text-slate-400 dark:text-slate-500">
                {preset.hint}
              </span>
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <Section
          title="Time"
          description="Time is encoded cyclically; weekdays follow the HomeC calendar."
          icon={Clock}
        >
          <SliderField
            feature={FEATURE_BY_KEY.hour}
            value={form.hour}
            onChange={(value) => update('hour', value)}
            className="sm:col-span-2"
          />
          <div className="sm:col-span-2">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="day"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                <CalendarDays
                  className="size-3.5 text-slate-400 dark:text-slate-500"
                  aria-hidden="true"
                />
                Day of the week
              </label>
              <span className="font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                {formatHour(form.hour)}
              </span>
            </div>
            <div className="relative">
              <select
                id="day"
                value={form.day}
                onChange={(event) => updateDay(Number(event.target.value))}
                className={selectClasses}
              >
                {DAY_OPTIONS.map((option) => (
                  <option key={option.day} value={option.day}>
                    {option.label} · day {option.day}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
            </div>
          </div>
        </Section>

        <Section
          title="Weather"
          description="Outdoor readings from the meter's weather feed."
          icon={CloudSun}
          action={
            <ToggleButton
              open={showAllWeather}
              onClick={() => setShowAllWeather((open) => !open)}
            >
              {showAllWeather ? 'Less' : `All ${WEATHER_PRIMARY.length + WEATHER_SECONDARY.length}`}
            </ToggleButton>
          }
        >
          {WEATHER_PRIMARY.map(renderFeature)}
          {showAllWeather && WEATHER_SECONDARY.map(renderFeature)}
        </Section>

        <Section
          title="Appliance loads"
          description="Instantaneous draw of each monitored circuit."
          icon={Zap}
          action={
            <ToggleButton
              open={showAllCircuits}
              onClick={() => setShowAllCircuits((open) => !open)}
            >
              {showAllCircuits ? 'Top 6' : `All ${APPLIANCE_PRIMARY.length + APPLIANCE_SECONDARY.length}`}
            </ToggleButton>
          }
        >
          {APPLIANCE_PRIMARY.map(renderFeature)}
          {showAllCircuits && APPLIANCE_SECONDARY.map(renderFeature)}
        </Section>

        {LAG_FEATURES.length > 0 && (
          <Section
            title="Recent household load"
            description="Past readings are model inputs. Presets supply representative readings; replace them if you have actual recent values."
            icon={Clock}
            action={
              <ToggleButton
                open={showRecentLoads}
                onClick={() => setShowRecentLoads((open) => !open)}
              >
                {showRecentLoads ? 'Hide' : 'Edit'}
              </ToggleButton>
            }
          >
            {showRecentLoads &&
              LAG_FEATURES.map((feature) => renderFeature(feature.key))}
            {!showRecentLoads && (
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400 sm:col-span-2">
                Uses the preset's 1-minute, 5-minute and prior 15-minute average readings.
              </p>
            )}
          </Section>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-relaxed text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-300"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div>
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
                Predict household load
              </>
            )}
          </button>

          <div className="mt-3 flex items-center justify-between gap-2">
            <p className="text-[11px] leading-relaxed text-slate-400 dark:text-slate-500">
              Sends model inputs plus recent-load context to Django.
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
