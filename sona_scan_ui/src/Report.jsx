import { useEffect, useRef, useState } from 'react'
import { api } from './api.js'
import Calculator from './Calculator.jsx'
import MapPin from './MapPin.jsx'

const LIVE_LABEL = 'Found on the web today, not verified. Confirm with the office named.'
const NONE = 'No local sources found'

function SourceChips({ ids, sources }) {
  if (!ids || !ids.length) return null
  const byId = Object.fromEntries((sources || []).map(source => [source.id, source]))
  return (
    <span className="chips">
      {ids.filter(id => byId[id]).map(id => (
        <a key={id} className="chip" href={byId[id].url} target="_blank" rel="noopener noreferrer" title={byId[id].title}>
          {id}
        </a>
      ))}
    </span>
  )
}

function asText(value) {
  if (Array.isArray(value)) return value.join(', ')
  return value || ''
}

function Card({ match, sources, gardenLibrary, scenario, onScenario }) {
  const ids = match.source_ids
  return (
    <article className="match-card">
      <span className="score-pill">{match.score} points</span>
      <h3>{match.name}</h3>
      <p className="asset">{match.asset}</p>

      <div className="label">Could become</div>
      <p>{match.new_use || NONE}</p>

      <div className="label">What the city says</div>
      <p>{match.city_context || NONE} <SourceChips ids={ids} sources={sources} /></p>

      <div className="label">Who to call</div>
      <p>{match.who_to_call || NONE} <SourceChips ids={ids} sources={sources} /></p>

      <div className="label">Good for the neighborhood</div>
      <p>{match.community_benefit}</p>

      <div className="label">Ways it could earn</div>
      <p>{asText(match.revenue_model)}</p>

      <div className="label">Partners</div>
      {(match.partners || []).length ? (
        <ul className="partners">
          {match.partners.map(partner => (
            <li key={partner.name}>
              {partner.url
                ? <a href={partner.url} target="_blank" rel="noopener noreferrer">{partner.name}</a>
                : <strong>{partner.name}</strong>}
              {': '}{partner.why} <SourceChips ids={partner.source_ids} sources={sources} />
            </li>
          ))}
        </ul>
      ) : <p>{NONE}</p>}

      <div className="label">Next step</div>
      <p>{match.next_step}</p>

      <div className="label">Other ideas</div>
      <p>{asText(match.other_uses)}</p>

      <div className="label">What we know so far</div>
      <div className="chips">
        {(match.evidence || []).map(item => item.source
          ? <a key={item.text} className="chip" href={item.source} target="_blank" rel="noopener noreferrer">{item.text}</a>
          : <span key={item.text} className="chip plain">{item.text}</span>)}
      </div>

      {match.is_lawn && gardenLibrary && (
        <p className="foot-links"><a href={gardenLibrary} target="_blank" rel="noopener noreferrer">Garden library</a></p>
      )}

      <Calculator match={match} value={scenario} onChange={onScenario} />
    </article>
  )
}

export default function Report({ reportId, record: givenRecord, onNewScan }) {
  const [record, setRecord] = useState(givenRecord || null)
  const [error, setError] = useState('')
  const [saveState, setSaveState] = useState('')
  const [copied, setCopied] = useState(false)
  const saveTimer = useRef(null)

  useEffect(() => {
    if (!reportId) return
    api.getReport(reportId).then(setRecord).catch(() => setError('This saved report was not found. It may have been deleted.'))
  }, [reportId])

  useEffect(() => () => clearTimeout(saveTimer.current), [])

  if (error) return <p className="notice">{error} <a href="#/reports">See saved reports</a></p>
  if (!record) return <p className="muted">Loading report...</p>

  const { report } = record
  const scenario = record.scenario || {}

  function updateScenario(featureId, block) {
    const next = { ...scenario, [featureId]: block }
    setRecord(prev => ({ ...prev, scenario: next }))
    if (!record.id) return
    setSaveState('Saving...')
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      api.saveScenario(record.id, next)
        .then(() => setSaveState('Numbers saved'))
        .catch(err => setSaveState(`Not saved: ${err.message}`))
    }, 700)
  }

  async function copyLink() {
    await navigator.clipboard.writeText(`${window.location.origin}/v2/#/r/${record.id}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  const prop = report.property || {}
  const created = record.created_at ? new Date(record.created_at).toLocaleString() : null

  return (
    <section className="report">
      {record.savedDemo && <p className="saved-note">Saved run from earlier today</p>}
      <div className="report-head">
        <div>
          <p className="kicker">SONA SCAN report{created ? ` | ${created}` : ''}</p>
          <h2>{prop.name || 'Your property'}</h2>
          <p>{[prop.address, prop.neighborhood, prop.npu && `NPU ${prop.npu}`].filter(Boolean).join(' | ')}</p>
          {report.live
            ? <p className="notice">{LIVE_LABEL}</p>
            : report.live_note && <p className="notice">{report.live_note}</p>}
        </div>
        <div className="score-lockup">
          <span className="big-score">{report.property_score}</span>
          <span className="band">{report.band?.label}</span>
        </div>
      </div>
      <p className="advice">{report.band?.advice}</p>

      <MapPin lat={prop.lat} lng={prop.lng} />

      <div className="match-grid">
        {report.matches.map(match => (
          <Card
            key={match.feature_id}
            match={match}
            sources={report.sources}
            gardenLibrary={report.garden_library}
            scenario={scenario[match.feature_id]}
            onScenario={block => updateScenario(match.feature_id, block)}
          />
        ))}
      </div>
      {saveState && <p className="muted save-state">{saveState}</p>}

      <div className="sources">
        <h3>Sources</h3>
        {report.sources?.length
          ? <ol>{report.sources.map(source => (
              <li key={source.id} id={source.id}>
                <strong>{source.id}</strong>{' '}
                <a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a>
                <span className="print-url"> {source.url}</span>
              </li>
            ))}</ol>
          : <p>No live sources found.</p>}
      </div>

      <p className="notice">{report.disclaimer}</p>

      <div className="actions">
        <button className="outline" type="button" onClick={() => window.print()}>Print report</button>
        {record.id && <button className="outline" type="button" onClick={copyLink}>{copied ? 'Link copied' : 'Copy link'}</button>}
        <button className="outline" type="button" onClick={onNewScan}>New scan</button>
        <a className="button primary" href={report.calendly} target="_blank" rel="noopener noreferrer">Book a Property Intelligence session</a>
      </div>
    </section>
  )
}
