import meta from './featureMeta.json'

export const TARGET = meta.target
export const DATASET = meta.dataset
export const MODEL_INFO = meta.model
export const FEATURE_GROUPS = meta.groups
export const PRESETS = meta.presets

export const ALL_FEATURES = meta.groups.flatMap((group) => group.features)
export const FEATURE_BY_KEY = Object.fromEntries(
  ALL_FEATURES.map((feature) => [feature.key, feature]),
)

// The training week starts on Friday 1 January 2016 (weekday index 4).
const FIRST_DAY_OF_WEEK = 4
const WEEKDAY_NAMES = [
  'Friday',
  'Saturday',
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
]

export const DAY_OPTIONS = WEEKDAY_NAMES.map((label, index) => ({
  day: index + 1,
  value: (FIRST_DAY_OF_WEEK + index) % 7,
  label,
  short: label.slice(0, 3),
}))

export function dayOfWeekForDay(day) {
  return (FIRST_DAY_OF_WEEK + Number(day) - 1) % 7
}

export function dayLabel(day) {
  return DAY_OPTIONS.find((option) => option.day === Number(day))?.label ?? '—'
}

export const DEFAULT_INPUTS = (() => {
  const values = Object.fromEntries(
    ALL_FEATURES.map((feature) => [feature.key, feature.default]),
  )
  values.day_of_week = dayOfWeekForDay(values.day)
  values.month = 1
  return values
})()

// Form layout: the few high-signal controls stay visible, the rest live
// behind a toggle so the form stays usable during a live demo.
export const TIME_VISIBLE = ['hour', 'day']

export const WEATHER_PRIMARY = [
  'temperature',
  'humidity',
  'windSpeed',
  'pressure',
]

const WEATHER_ALL = FEATURE_GROUPS.find((group) => group.id === 'weather')
  .features.map((feature) => feature.key)
export const WEATHER_SECONDARY = WEATHER_ALL.filter(
  (key) => !WEATHER_PRIMARY.includes(key),
)

export const APPLIANCE_PRIMARY = [
  'Furnace 2 [kW]',
  'Well [kW]',
  'Kitchen 14 [kW]',
  'Garage door [kW]',
  'Furnace 1 [kW]',
  'Living room [kW]',
]

const APPLIANCE_ALL = FEATURE_GROUPS.find((group) => group.id === 'appliance')
  .features.map((feature) => feature.key)
export const APPLIANCE_SECONDARY = APPLIANCE_ALL.filter(
  (key) => !APPLIANCE_PRIMARY.includes(key),
)

export function formatFeatureValue(feature, value) {
  const decimals = feature?.decimals ?? 0
  const number = Number(value)
  return Number.isFinite(number) ? number.toFixed(decimals) : '—'
}

export function formatFeatureWithUnit(feature, value) {
  const text = formatFeatureValue(feature, value)
  return feature?.unit ? `${text} ${feature.unit}` : text
}
