const RAW_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8000/api'

export const API_BASE_URL = RAW_BASE_URL.replace(/\/+$/, '')

/**
 * Perform a JSON request against the Django API and normalise errors so the
 * UI can always display a human-readable message.
 */
async function request(path, options = {}) {
  const { body, headers, ...rest } = options

  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      headers: {
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body,
      signal:
        typeof AbortSignal !== 'undefined' && AbortSignal.timeout
          ? AbortSignal.timeout(20000)
          : undefined,
    })
  } catch (error) {
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      throw new Error('The prediction service took too long to respond.')
    }
    throw new Error(
      'Could not reach the prediction API. Make sure the Django server is running on port 8000.',
    )
  }

  const text = await response.text()
  let data = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = text
    }
  }

  if (!response.ok) {
    const message =
      (data && typeof data === 'object' && data.error) ||
      (typeof data === 'string' && data) ||
      `Request failed with status ${response.status}.`
    throw new Error(message)
  }

  return data
}

export async function fetchMetrics() {
  const data = await request('/metrics/')
  if (!data || !Array.isArray(data.metrics)) {
    throw new Error('The metrics endpoint returned an unexpected response.')
  }
  return data.metrics
}

export async function predictEnergy(payload) {
  const data = await request('/predict/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })

  const value = Number(data?.predicted_kw ?? data?.predicted_kwh)
  if (!Number.isFinite(value)) {
    throw new Error('The prediction endpoint returned an invalid result.')
  }
  return value
}
