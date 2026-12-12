import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './api.js'
import { go, useHashRoute } from './useHashRoute.js'
import PropertyForm, { emptyProperty } from './PropertyForm.jsx'
import Report from './Report.jsx'
import SavedReports from './SavedReports.jsx'

const STEPS = ['Scoring', 'Searching the web', 'Reading city pages', 'Writing recommendations']
const STEP_TIMES = [0, 1200, 4500, 8000]

function Loading() {
  const [active, setActive] = useState(0)
  useEffect(() => {
    const timers = STEP_TIMES.map((ms, index) => setTimeout(() => setActive(index), ms))
    return () => timers.forEach(clearTimeout)
  }, [])
  return (
    <section className="loading" aria-live="polite">
      <h2>Reading your property</h2>
      <ol>
        {STEPS.map((step, index) => (
          <li key={step} className={index === active ? 'active' : index < active ? 'done' : ''}>{step}</li>
        ))}
      </ol>
      <p className="soft small">This takes about 15 seconds.</p>
    </section>
  )
}

export default function App() {
  const route = useHashRoute()
  const [opportunities, setOpportunities] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [property, setProperty] = useState(emptyProperty)
  const [picked, setPicked] = useState(() => new Map())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [demoRecord, setDemoRecord] = useState(null)
  const presses = useRef({ count: 0, timer: null })

  useEffect(() => {
    api.opportunities().then(setOpportunities).catch(() => setLoadError('Could not load the rules table. Is the server running?'))
  }, [])

  // Press "d" three times (outside a text box) to show the saved demo run.
  const showSavedDemo = useCallback(async () => {
    try {
      const report = await api.demoCache()
      setDemoRecord({ id: null, report, scenario: {}, savedDemo: true })
      go('/')
    } catch { /* no saved run */ }
  }, [])

  useEffect(() => {
    const onKey = event => {
      if (event.key.toLowerCase() !== 'd' || ['INPUT', 'SELECT', 'TEXTAREA'].includes(event.target.tagName)) return
      const state = presses.current
      state.count += 1
      clearTimeout(state.timer)
      state.timer = setTimeout(() => { state.count = 0 }, 900)
      if (state.count === 3) { state.count = 0; showSavedDemo() }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [showSavedDemo])

  async function analyze() {
    setError('')
    setBusy(true)
    setDemoRecord(null)
    const payload = {
      ...property,
      lat: property.lat === '' ? null : Number(property.lat),
      lng: property.lng === '' ? null : Number(property.lng),
      picked_features: [...picked].map(([id, answers]) => ({ id, answers })),
    }
    try {
      const report = await api.analyze(payload)
      if (report.report_id) {
        go(`/r/${report.report_id}`)
      } else {
        setDemoRecord({ id: null, report, scenario: {} })
      }
    } catch (err) {
      setError(`The report could not be created. ${err.message}`)
    } finally {
      setBusy(false)
    }
  }

  function newScan() {
    setDemoRecord(null)
    go('/')
  }

  let body
  if (loadError) {
    body = <p className="error-line">{loadError}</p>
  } else if (!opportunities) {
    body = <p className="soft">Loading...</p>
  } else if (busy) {
    body = <Loading />
  } else if (route.name === 'reports') {
    body = <SavedReports />
  } else if (route.name === 'report') {
    body = <Report key={route.id} reportId={route.id} bands={opportunities.scoring.bands} onNewScan={newScan} />
  } else if (demoRecord) {
    body = <Report record={demoRecord} bands={opportunities.scoring.bands} onNewScan={newScan} />
  } else {
    body = (
      <PropertyForm
        opportunities={opportunities}
        property={property}
        setProperty={setProperty}
        picked={picked}
        setPicked={setPicked}
        onAnalyze={analyze}
        error={error}
      />
    )
  }

  return (
    <>
      <header className="site-header">
        <a className="wordmark" href="#/" onClick={newScan}>
          <strong>SONA SCAN</strong>
          <span>by Sona Flora Studios</span>
        </a>
        <nav aria-label="Main">
          <a href="#/" onClick={newScan} aria-current={route.name === 'scan' ? 'page' : undefined}>New report</a>
          <a href="#/reports" aria-current={route.name === 'reports' ? 'page' : undefined}>Saved reports</a>
          <a href="/" className="quiet">Version 1</a>
        </nav>
      </header>
      <main>{body}</main>
    </>
  )
}
