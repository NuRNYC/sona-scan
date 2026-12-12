import { useEffect, useState } from 'react'
import { api } from './api.js'

function day(iso) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export default function SavedReports() {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.listReports().then(setItems).catch(() => setError('Saved reports could not load. Check that the server is running, then refresh.'))
  }, [])

  async function remove(id, name) {
    if (!window.confirm(`Delete the report for ${name}? This cannot be undone.`)) return
    try {
      await api.deleteReport(id)
      setItems(prev => prev.filter(item => item.id !== id))
    } catch (err) {
      setError(`The report was not deleted: ${err.message}`)
    }
  }

  if (error) return <p className="error-line" role="alert">{error}</p>
  if (!items) return <p className="soft">Loading saved reports...</p>

  return (
    <section>
      <h1 className="page-title">Saved reports</h1>
      <p className="soft">Every report you make is kept on this computer. Open one to print it, share the link or add your own numbers.</p>

      {!items.length ? (
        <div className="empty" style={{ marginTop: '2rem' }}>
          <p>No reports yet. Your first one takes about two minutes.</p>
          <a className="btn btn-primary" href="#/">Start a report</a>
        </div>
      ) : (
        <ul className="saved">
          {items.map(item => (
            <li key={item.id}>
              <div className="saved-score" aria-label={`Score ${item.property_score}`}>{item.property_score}</div>
              <div>
                <h2><a href={`#/r/${item.id}`}>{item.name}</a></h2>
                <p>{item.address || 'No address given'}</p>
                <p className="soft">
                  {item.band}. {item.features.join(', ')}. {item.live ? 'Checked against city websites' : 'Rules table only'}
                  {item.has_scenario ? '. Has your numbers' : ''}. Made {day(item.created_at)}.
                </p>
              </div>
              <div className="saved-actions">
                <a className="btn btn-quiet" href={`#/r/${item.id}`}>Open</a>
                <button className="btn btn-danger" type="button" onClick={() => remove(item.id, item.name)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
