import { useEffect, useRef, useState } from 'react'
import { api } from './api.js'
import Calculator from './Calculator.jsx'
import MapPin from './MapPin.jsx'

const LIVE_LABEL = 'Found on the web today, not verified. Confirm with the office named.'
const NONE = 'No local sources found'
const RANK = ['Best match', 'Second match', 'Third match']

function Cite({ ids, sources }) {
  if (!ids || !ids.length) return null
  const byId = Object.fromEntries((sources || []).map(source => [source.id, source]))
  const found = ids.filter(id => byId[id])
  if (!found.length) return null
  return (
    <span className="cite">
      {found.map(id => (
        <a key={id} href={byId[id].url} target="_blank" rel="noopener noreferrer" title={byId[id].title}>{id}</a>
      ))}
    </span>
  )
}

function asText(value) {
  if (Array.isArray(value)) return value.join(', ')
  return value || ''
}

function Said({ text }) {
  if (!text || text.startsWith(NONE)) return <span className="missing">{text || NONE}</span>
  return text
}

// The bold element: where this property lands on the 0 to 100 band scale.
function BandScale({ score, band, bands }) {
  const ordered = [...(bands || [])].sort((a, b) => a.min - b.min)
  const parts = ordered.map((item, index) => {
    const end = index + 1 < ordered.length ? ordered[index + 1].min : 100
    return { ...item, width: end - item.min }
  })

  return (
    <div className="scale">
      <div className="scale-verdict">
        <strong>{score} out of 100</strong>
        <span>{band?.label}</span>
      </div>
      {parts.length > 0 && (
        <>
          <div className="scale-track" role="img" aria-label={`Score ${score} out of 100, in the ${band?.label} range`}>
            {parts.map(part => (
              <div key={part.label} className={`scale-band ${part.label === band?.label ? 'current' : ''}`} style={{ width: `${part.width}%` }} />
            ))}
            <div className="scale-mark" style={{ left: `${score}%` }} />
          </div>
          <div className="scale-labels" aria-hidden="true">
            {parts.map(part => (
              <span key={part.label} className={part.label === band?.label ? 'current' : ''} style={{ width: `${part.width}%` }}>{part.label}</span>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function Match({ match, index, sources, gardenLibrary, scenario, onScenario }) {
  const ids = match.source_ids
  return (
    <article className="match">
      <div className="match-side">
        <p className="rank">{RANK[index] || 'Match'}</p>
        <h3>{match.name}</h3>
        <p className="asset">Today: {match.asset}</p>
        <div className="mini">
          <div className="mini-row"><span>Fit score</span><b>{match.score}</b></div>
          <div className="mini-track"><div className="mini-fill" style={{ width: `${match.score}%` }} /></div>
        </div>
      </div>

      <div className="match-main">
        <h4 className="ask">What could it become?</h4>
        <p className="become">{match.new_use || NONE}</p>

        <div className="call">
          <h4 className="ask">Who do I call?</h4>
          <p><Said text={match.who_to_call} /><Cite ids={ids} sources={sources} /></p>
        </div>

        <div className="city">
          <h4 className="ask">What does the city say?</h4>
          <p><Said text={match.city_context} /><Cite ids={ids} sources={sources} /></p>
        </div>

        <dl className="details">
          <div>
            <dt>Next step</dt>
            <dd>{match.next_step}</dd>
          </div>
          <div>
            <dt>Good for the neighborhood</dt>
            <dd>{match.community_benefit}</dd>
          </div>
          <div>
            <dt>Groups that can help</dt>
            <dd>
              {(match.partners || []).length ? (
                <ul>
                  {match.partners.map(partner => (
                    <li key={partner.name}>
                      {partner.url
                        ? <a href={partner.url} target="_blank" rel="noopener noreferrer">{partner.name}</a>
                        : <strong>{partner.name}</strong>}
                      {'. '}{partner.why}<Cite ids={partner.source_ids} sources={sources} />
                    </li>
                  ))}
                </ul>
              ) : <span className="missing">{NONE}</span>}
            </dd>
          </div>
          <div>
            <dt>Ways it could earn</dt>
            <dd>{asText(match.revenue_model)}</dd>
          </div>
          <div className="no-print">
            <dt>Other ideas</dt>
            <dd>{asText(match.other_uses)}</dd>
          </div>
          <div>
            <dt>What we know so far</dt>
            <dd>
              {(match.evidence || []).map(item => (
                <p key={item.text} style={{ margin: 0 }}>
                  {item.source
                    ? <a href={item.source} target="_blank" rel="noopener noreferrer">{item.text}</a>
                    : item.text}
                </p>
              ))}
              {match.is_lawn && gardenLibrary && (
                <a className="garden no-print" href={gardenLibrary} target="_blank" rel="noopener noreferrer">Borrow tools from the garden library</a>
              )}
            </dd>
          </div>
        </dl>

        <Calculator match={match} value={scenario} onChange={onScenario} />
      </div>
    </article>
  )
}

export default function Report({ reportId, record: givenRecord, bands, onNewScan }) {
  const [record, setRecord] = useState(givenRecord || null)
  const [error, setError] = useState('')
  const [saveState, setSaveState] = useState('')
  const [copied, setCopied] = useState(false)
  const saveTimer = useRef(null)

  useEffect(() => {
    if (!reportId) return
    api.getReport(reportId).then(setRecord).catch(() => setError('This report is not on this computer anymore. It may have been deleted.'))
  }, [reportId])

  useEffect(() => () => clearTimeout(saveTimer.current), [])

  if (error) {
    return (
      <div className="empty">
        <p>{error}</p>
        <a className="btn btn-quiet" href="#/reports">See saved reports</a>
      </div>
    )
  }
  if (!record) return <p className="soft">Opening report...</p>

  const { report } = record
  const scenario = record.scenario || {}

  function updateScenario(featureId, block) {
    const next = { ...scenario, [featureId]: block }
    setRecord(prev => ({ ...prev, scenario: next }))
    if (!record.id) return
    setSaveState('Saving your numbers...')
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      api.saveScenario(record.id, next)
        .then(() => setSaveState('Numbers saved with this report'))
        .catch(err => setSaveState(`Numbers not saved: ${err.message}`))
    }, 700)
  }

  async function copyLink() {
    await navigator.clipboard.writeText(`${window.location.origin}/v2/#/r/${record.id}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  const prop = report.property || {}
  const where = [prop.address, prop.neighborhood, prop.npu && `NPU ${prop.npu}`].filter(Boolean).join(', ')
  const made = record.created_at
    ? new Date(record.created_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    : null

  return (
    <section>
      {record.savedDemo && <p className="saved-flag">Saved run from earlier today</p>}

      <header className="board">
        <div className="board-head">
          <div>
            <p className="board-kind">SONA SCAN report{prop.property_type && prop.property_type !== 'Other' ? `: ${prop.property_type.toLowerCase()}` : ''}</p>
            <h1>{prop.name || 'Your property'}</h1>
            {where && <p className="board-where">{where}</p>}
          </div>
          {made && <p className="board-date">Made {made}</p>}
        </div>
        <BandScale score={report.property_score} band={report.band} bands={bands} />
        <p className="board-advice">{report.band?.advice}</p>
      </header>

      {report.live
        ? <p className="web-note">{LIVE_LABEL}</p>
        : <p className="web-note off">{report.live_note || 'Live search unavailable'}. This report uses our rules table only.</p>}

      <MapPin lat={prop.lat} lng={prop.lng} />

      <div className="matches-head">
        <h2>Your 3 spaces, best first</h2>
        <p className="save-state" aria-live="polite">{saveState}</p>
      </div>
      {report.matches.map((match, index) => (
        <Match
          key={match.feature_id}
          match={match}
          index={index}
          sources={report.sources}
          gardenLibrary={report.garden_library}
          scenario={scenario[match.feature_id]}
          onScenario={block => updateScenario(match.feature_id, block)}
        />
      ))}

      <section className="sources" aria-labelledby="sources-title">
        <h2 id="sources-title">Where this came from</h2>
        {report.sources?.length
          ? <ol>{report.sources.map(source => (
              <li key={source.id} id={source.id}>
                <b>{source.id}</b>
                <span>
                  <a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a>
                  <span className="print-url"> {source.url}</span>
                </span>
              </li>
            ))}</ol>
          : <p className="soft">No city pages were found for this report.</p>}
      </section>

      <p className="fine-print">{report.disclaimer}</p>

      <div className="actions">
        <button className="btn btn-quiet" type="button" onClick={() => window.print()}>Print report</button>
        {record.id && <button className="btn btn-quiet" type="button" onClick={copyLink}>{copied ? 'Link copied' : 'Copy link'}</button>}
        <button className="btn btn-quiet" type="button" onClick={onNewScan}>Start a new report</button>
        <a className="btn btn-primary" href={report.calendly} target="_blank" rel="noopener noreferrer">Book a Property Intelligence session</a>
      </div>
    </section>
  )
}
