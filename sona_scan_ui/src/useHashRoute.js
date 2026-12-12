import { useEffect, useState } from 'react'

// Routes: #/ (new scan), #/r/<id> (saved report), #/reports (saved list)
function parse() {
  const hash = window.location.hash.replace(/^#/, '') || '/'
  const report = hash.match(/^\/r\/([A-Za-z0-9_-]+)$/)
  if (report) return { name: 'report', id: report[1] }
  if (hash === '/reports') return { name: 'reports' }
  return { name: 'scan' }
}

export function useHashRoute() {
  const [route, setRoute] = useState(parse)
  useEffect(() => {
    const onChange = () => { setRoute(parse()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}

export const go = path => { window.location.hash = path }
