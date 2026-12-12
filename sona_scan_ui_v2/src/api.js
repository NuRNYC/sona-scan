async function request(path, options = {}) {
  const response = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  if (!response.ok) {
    let detail = ''
    try { detail = (await response.json()).detail } catch { /* not JSON */ }
    throw new Error(detail || `Request failed (${response.status})`)
  }
  return response.json()
}

export const api = {
  opportunities: () => request('/data/opportunities.json'),
  demoProperty: () => request('/data/demo-cupola.json'),
  demoCache: () => request('/data/demo-cache.json'),
  analyze: payload => request('/api/analyze', { method: 'POST', body: JSON.stringify(payload) }),
  listReports: () => request('/api/reports'),
  getReport: id => request(`/api/reports/${encodeURIComponent(id)}`),
  deleteReport: id => request(`/api/reports/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  saveScenario: (id, scenario) =>
    request(`/api/reports/${encodeURIComponent(id)}/scenario`, { method: 'PUT', body: JSON.stringify(scenario) }),
}
