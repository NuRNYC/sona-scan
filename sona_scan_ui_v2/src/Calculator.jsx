import { useState } from 'react'

// Revenue calculator. SONA SCAN has no sourced local prices, so every number here
// is typed by the resident. Nothing is prefilled and nothing comes from Claude.
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

function revenueTypes(match) {
  if (Array.isArray(match.revenue_types)) return match.revenue_types
  if (Array.isArray(match.revenue_model)) return match.revenue_model
  return []
}

// One row per revenue type from the rules table, filled with any saved numbers.
function buildBlock(match, saved) {
  const savedByLabel = Object.fromEntries((saved?.rows || []).map(row => [row.label, row]))
  const rows = revenueTypes(match).map(label => ({ qty: null, price: null, per_year: null, ...savedByLabel[label], label }))
  return { rows, costs: saved?.costs ?? null }
}

function toNumber(text) {
  if (text === '' || text == null) return null
  const number = Number(text)
  return Number.isFinite(number) && number >= 0 ? number : null
}

export function totals(block) {
  let income = 0
  let filled = 0
  for (const row of block.rows) {
    if (row.qty != null && row.price != null && row.per_year != null) {
      income += row.qty * row.price * row.per_year
      filled += 1
    }
  }
  return { income, filled, net: income - (block.costs || 0) }
}

function NumberInput({ value, onChange, label }) {
  return (
    <input
      type="number"
      inputMode="decimal"
      min="0"
      aria-label={label}
      value={value ?? ''}
      onChange={event => onChange(toNumber(event.target.value))}
    />
  )
}

export default function Calculator({ match, value, onChange }) {
  const block = buildBlock(match, value)
  const [open, setOpen] = useState(Boolean(value?.rows?.some(row => row.qty != null || row.price != null)))
  const result = totals(block)

  if (!block.rows.length) return null

  function setRow(index, key, number) {
    const rows = block.rows.map((row, i) => (i === index ? { ...row, [key]: number } : row))
    onChange({ ...block, rows })
  }

  return (
    <div className="calc">
      <button type="button" className="text-btn no-print" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Hide the money calculator' : 'What could it earn? Try your own numbers'}
      </button>

      {open && (
        <div className="calc-body no-print">
          <p className="calc-help">We have no local price data yet, so nothing is filled in. Type what you think you could charge.</p>
          <table>
            <thead>
              <tr><th>Way to earn</th><th>How many</th><th>Price each ($)</th><th>Times a year</th></tr>
            </thead>
            <tbody>
              {block.rows.map((row, index) => (
                <tr key={row.label}>
                  <td>{row.label}</td>
                  <td><NumberInput label={`${row.label}: how many`} value={row.qty} onChange={n => setRow(index, 'qty', n)} /></td>
                  <td><NumberInput label={`${row.label}: price each`} value={row.price} onChange={n => setRow(index, 'price', n)} /></td>
                  <td><NumberInput label={`${row.label}: times a year`} value={row.per_year} onChange={n => setRow(index, 'per_year', n)} /></td>
                </tr>
              ))}
              <tr>
                <td>Yearly costs ($)</td>
                <td colSpan={3}>
                  <NumberInput label="Yearly costs" value={block.costs} onChange={n => onChange({ ...block, costs: n })} />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {result.filled > 0 && (
        <div className="calc-result">
          <h4 className="ask">Modeled scenario</h4>
          <p className="sum">
            About {money.format(result.income)} a year before costs
            {block.costs != null && <>, {money.format(result.net)} after costs</>}.
          </p>
          <p className="fine">Built only from the numbers you typed. Not a forecast or financial advice.</p>
        </div>
      )}
    </div>
  )
}
