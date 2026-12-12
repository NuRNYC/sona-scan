import { api } from './api.js'

export const emptyProperty = {
  name: '', address: '', neighborhood: '', npu: '', property_type: '', total_size: '', lat: '', lng: '',
}

const FIELDS = [
  ['name', 'Property name'],
  ['address', 'Address'],
  ['neighborhood', 'Neighborhood'],
  ['npu', 'NPU'],
  ['property_type', 'Property type'],
  ['total_size', 'Total size'],
]

function appliesTo(modifier, featureId) {
  return modifier.applies_to === 'all' || modifier.applies_to.includes(featureId)
}

function optionLabel(option) {
  return option[0].toUpperCase() + option.slice(1)
}

export default function PropertyForm({ opportunities, property, setProperty, picked, setPicked, onAnalyze, error }) {
  const modifiers = opportunities.scoring.modifiers

  function setField(key, value) {
    setProperty(prev => ({ ...prev, [key]: value }))
  }

  function toggleFeature(featureId) {
    setPicked(prev => {
      const next = new Map(prev)
      if (next.has(featureId)) {
        next.delete(featureId)
      } else if (next.size < 3) {
        const answers = {}
        modifiers.forEach(mod => { if (appliesTo(mod, featureId)) answers[mod.id] = mod.default })
        next.set(featureId, answers)
      }
      return next
    })
  }

  function setAnswer(featureId, modId, value) {
    setPicked(prev => {
      const next = new Map(prev)
      next.set(featureId, { ...next.get(featureId), [modId]: value })
      return next
    })
  }

  async function loadDemo() {
    const demo = await api.demoProperty()
    setProperty({
      ...emptyProperty,
      ...Object.fromEntries(Object.keys(emptyProperty).map(key => [key, demo[key] ?? ''])),
    })
    setPicked(new Map(demo.picked_features.map(item => [item.id, { ...item.answers }])))
  }

  const ready = picked.size === 3

  return (
    <section>
      <h1>What could your empty space become, and who do you call?</h1>

      <div className="panel">
        <h2>1. Enter property</h2>
        <div className="grid">
          {FIELDS.map(([key, label]) => (
            <div className="field" key={key}>
              <label htmlFor={key}>{label}</label>
              {key === 'property_type' ? (
                <select id={key} value={property[key]} onChange={e => setField(key, e.target.value)}>
                  <option value="">Choose one</option>
                  {opportunities.property_types.map(type => <option key={type}>{type}</option>)}
                </select>
              ) : (
                <input id={key} value={property[key]} onChange={e => setField(key, e.target.value)} />
              )}
            </div>
          ))}
        </div>
        <div className="demo-row">
          <button className="secondary" type="button" onClick={loadDemo}>Load demo: Cupola Building</button>
        </div>
      </div>

      <div className="panel">
        <h2>2. Pick 3 spaces you don't use</h2>
        <div className="feature-grid">
          {opportunities.features.map(feature => {
            const isPicked = picked.has(feature.id)
            return (
              <button
                key={feature.id}
                type="button"
                className={`feature-card ${isPicked ? 'selected' : ''}`}
                disabled={!isPicked && picked.size === 3}
                aria-pressed={isPicked}
                onClick={() => toggleFeature(feature.id)}
              >
                <span className="feature-name">{feature.name}</span>
                <span className="feature-asset">{feature.asset}</span>
              </button>
            )
          })}
        </div>

        {[...picked].map(([featureId, answers]) => {
          const feature = opportunities.features.find(item => item.id === featureId)
          return (
            <div className="panel inner" key={featureId}>
              <h3>{feature.name}</h3>
              {modifiers.filter(mod => appliesTo(mod, featureId)).map(mod => {
                const options = mod.type === 'size' ? ['large', 'typical', 'small'] : ['yes', 'no']
                return (
                  <fieldset className="modifier" key={mod.id}>
                    <legend>{mod.question}</legend>
                    <div className="toggle-row">
                      {options.map(option => (
                        <label className="toggle" key={option}>
                          <input
                            type="radio"
                            name={`${featureId}-${mod.id}`}
                            checked={answers[mod.id] === option}
                            onChange={() => setAnswer(featureId, mod.id, option)}
                          />
                          {optionLabel(option)}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )
              })}
            </div>
          )
        })}

        <div className="analyze-row">
          <button className="primary big" type="button" disabled={!ready} onClick={onAnalyze}>Analyze</button>
          <span className="muted">{picked.size} of 3 picked</span>
        </div>
        {error && <p className="notice error">{error}</p>}
      </div>
    </section>
  )
}
