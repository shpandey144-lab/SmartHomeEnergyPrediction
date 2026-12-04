import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'ecopredict-history-v2'
const MAX_ENTRIES = 20

function readHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function createId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

/** Keep a short, locally persisted log of predictions made in this browser. */
export function usePredictionHistory() {
  const [history, setHistory] = useState(readHistory)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history))
    } catch {
      /* ignore quota / privacy errors */
    }
  }, [history])

  const add = useCallback((entry) => {
    setHistory((current) =>
      [{ ...entry, id: createId() }, ...current].slice(0, MAX_ENTRIES),
    )
  }, [])

  const remove = useCallback((id) => {
    setHistory((current) => current.filter((entry) => entry.id !== id))
  }, [])

  const clear = useCallback(() => setHistory([]), [])

  return { history, add, remove, clear }
}
