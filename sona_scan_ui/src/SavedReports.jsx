import { useEffect, useState } from 'react'
import { api } from './api.js'

export default function SavedReports() {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.listReports().then(setItems).catch(() => setError('Could not load saved reports.'))
  }, [])

  async function remove(id, name) {
    if (!window.confirm(`Delete the saved report for ${name}? This cannot be undone.`)) return
    try {
      await api.deleteReport(id)
      setItems(prev => prev.filter(item => item.id !== id))
    } catch (err) {
      setError(`Could not delete: ${err.message}`)
    }
  }

  if (error) return <p className="notice">{error}</p>
  if (!items) return <p className="muted">Loading saved reports...</p>

  return (
    <section>
      <h1>Saved reports</h1>
      <p className="muted">Every scan is saved on this computer. Open one to see it again, print it or add revenue numbers.</p>
      {!items.length && <p className="notice">No saved reports yet. <a href="#/">Start a scan</a></p>}
      <div className="saved-list">
        {items.map(item => (
          <article className="saved-item" key={item.id}>
            <div className="saved-score">{item.property_score}</div>
            <div className="saved-main">
              <h3><a href={`#/r/${item.id}`}>{item.name}</a></h3>
              <p>{item.address || 'No address given'}</p>
              <p className="muted">
                {item.band} | {item.features.join(', ')}
                {' | '}{item.live ? 'Live web sources' : 'Rules only'}
                {item.has_scenario ? ' | Has revenue numbers' : ''}
              </p>
              <p className="muted">{new Date(item.created_at).toLocaleString()}</p>
            </div>
            <div className="saved-actions">
              <a className="button outline" href={`#/r/${item.id}`}>Open</a>
              <button className="outline danger" type="button" onClick={() => remove(item.id, item.name)}>Delete</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
