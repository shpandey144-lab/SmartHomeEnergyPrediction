import { MODEL_SHORT_NAMES } from './constants'

export function formatFixed(value, digits = 4) {
  const number = Number(value)
  return Number.isFinite(number) ? number.toFixed(digits) : '—'
}

export function formatKwh(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return '—'
  return number.toLocaleString('en-US', {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  })
}

export function formatHour(hour) {
  return `${String(Number(hour)).padStart(2, '0')}:00`
}

export function shortModelName(name) {
  return MODEL_SHORT_NAMES[name] ?? name.replace(/ Regression$/i, '')
}

/** Even shorter labels so four categories fit on narrow chart axes. */
const CHART_LABELS = {
  'Polynomial Regression (deg=2)': 'Poly (2)',
  'Decision Tree Regression': 'D. Tree',
  'Random Forest Regression': 'R. Forest',
}

export function chartModelName(name) {
  return CHART_LABELS[name] ?? shortModelName(name)
}

export function formatRelativeTime(isoString) {
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return ''

  const seconds = Math.round((Date.now() - date.getTime()) / 1000)
  if (seconds < 45) return 'just now'
  if (seconds < 3600) return `${Math.max(1, Math.round(seconds / 60))} min ago`
  if (seconds < 86400) return `${Math.round(seconds / 3600)} h ago`

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}
