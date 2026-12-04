import { lazy, Suspense, useMemo, useState } from 'react'
import { Sparkles, Zap } from 'lucide-react'

import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { Hero } from './components/Hero'
import { HistorySection } from './components/HistorySection'
import { PredictionForm } from './components/PredictionForm'
import { PredictionResult } from './components/PredictionResult'
import { StatsGrid } from './components/StatsGrid'
import { Badge, Card, SectionHeading, Skeleton } from './components/ui'
import { useMetrics } from './hooks/useMetrics'
import { usePredictionHistory } from './hooks/usePredictionHistory'
import { useTheme } from './hooks/useTheme'
import { predictEnergy } from './lib/api'
import { MODEL_INFO } from './lib/features'

// Recharts is only needed for the comparison section — keep it out of the
// initial bundle so the dashboard paints faster.
const MetricsSection = lazy(() =>
  import('./components/MetricsSection').then((module) => ({
    default: module.MetricsSection,
  })),
)

function MetricsFallback() {
  return (
    <Card className="p-6">
      <Skeleton className="h-5 w-48" />
      <Skeleton className="mt-3 h-3 w-72" />
      <Skeleton className="mt-6 h-72 w-full rounded-2xl" />
    </Card>
  )
}

export default function App() {
  const { theme, toggleTheme } = useTheme()
  const { metrics, status, error, reload } = useMetrics()
  const { history, add, remove, clear } = usePredictionHistory()

  const [prediction, setPrediction] = useState(null)
  const [predicting, setPredicting] = useState(false)
  const [predictError, setPredictError] = useState(null)

  const bestModel = useMemo(() => {
    if (!metrics.length) return null
    return metrics.reduce((best, current) =>
      Number(current['R2 Score']) > Number(best['R2 Score']) ? current : best,
    )
  }, [metrics])

  const bestR2 = bestModel ? Number(bestModel['R2 Score']) : undefined
  const bestMae = metrics.length
    ? Math.min(...metrics.map((row) => Number(row.MAE)))
    : undefined

  const handlePredict = async (payload) => {
    setPredicting(true)
    setPredictError(null)

    try {
      const predictedKw = await predictEnergy(payload)
      const entry = {
        ...payload,
        predicted_kw: predictedKw,
        model: MODEL_INFO.name,
        created_at: new Date().toISOString(),
      }

      setPrediction(entry)
      add(entry)

      if (
        typeof window !== 'undefined' &&
        window.matchMedia('(max-width: 1023px)').matches
      ) {
        window.requestAnimationFrame(() => {
          document
            .getElementById('prediction-result')
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        })
      }
    } catch (err) {
      setPredictError(err.message)
    } finally {
      setPredicting(false)
    }
  }

  return (
    <div id="top" className="flex min-h-screen flex-col">
      <Header theme={theme} onToggleTheme={toggleTheme} status={status} />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 lg:px-8">
        <div className="space-y-12 py-8 sm:space-y-16 sm:py-10">
          <Hero bestModel={bestModel} bestR2={bestR2} status={status} />

          <StatsGrid
            bestModel={bestModel}
            bestR2={bestR2}
            bestMae={bestMae}
            predictionCount={history.length}
            loading={status === 'loading'}
          />

          <section id="predict" className="scroll-mt-24">
            <SectionHeading
              eyebrow="Prediction studio"
              title="Estimate household load"
              description="Tune the time, weather and circuit loads. The trained Random Forest returns the total household load in kW."
              icon={Zap}
              action={
                <Badge variant="teal" className="w-fit px-3 py-1.5">
                  <Sparkles className="size-3.5" aria-hidden="true" />
                  Random Forest · {MODEL_INFO.features} model inputs
                </Badge>
              }
            />

            <div className="mt-6 grid gap-5 lg:grid-cols-5">
              <div className="lg:col-span-3">
                <PredictionForm
                  onSubmit={handlePredict}
                  loading={predicting}
                  error={predictError}
                />
              </div>
              <div className="lg:col-span-2">
                <PredictionResult
                  prediction={prediction}
                  loading={predicting}
                  className="lg:sticky lg:top-24"
                />
              </div>
            </div>
          </section>

          <HistorySection
            history={history}
            onClear={clear}
            onRemove={remove}
          />

          <Suspense fallback={<MetricsFallback />}>
            <MetricsSection
              metrics={metrics}
              status={status}
              error={error}
              onRetry={reload}
              bestModel={bestModel}
            />
          </Suspense>
        </div>
      </main>

      <Footer />
    </div>
  )
}
