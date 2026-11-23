import { useCallback, useEffect, useState } from 'react'

import { fetchMetrics } from '../lib/api'

/**
 * Load the model comparison metrics once on mount, exposing a reload action
 * so the UI can retry when the backend was temporarily unavailable.
 */
export function useMetrics() {
  const [metrics, setMetrics] = useState([])
  const [status, setStatus] = useState('loading') // loading | ready | error
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    try {
      const data = await fetchMetrics()
      setMetrics(data)
      setError(null)
      setStatus('ready')
    } catch (err) {
      setMetrics([])
      setError(err.message)
      setStatus('error')
    }
  }, [])

  const reload = useCallback(() => {
    setStatus('loading')
    setError(null)
    return load()
  }, [load])

  useEffect(() => {
    // Initial fetch is intentional external synchronisation; state updates
    // happen asynchronously once the request settles.
    // oxlint-disable-next-line react/set-state-in-effect
    load()
  }, [load])

  return { metrics, status, error, reload }
}
