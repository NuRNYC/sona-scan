import { api } from './api.js'

export const emptyProperty = {
  name: '', address: '', neighborhood: '', npu: '', property_type: '', total_size: '', lat: '', lng: '',
}

const FIELDS = [
  { key: 'name', label: 'Property name', hint: 'What neighbors call it' },
  { key: 'address', label: 'Street address' },
  { key: 'neighborhood', label: 'Neighborhood' },
  { key: 'npu', label: 'NPU', hint: 'A letter, like M. Leave blank if you are not sure.' },
  { key: 'property_type', label: 'What kind of property is it?' },
  { key: 'total_size', label: 'Total size', hint: 'Square feet or acres' },
]

function appliesTo(modifier, featureId) {
  return modifier.applies_to === 'all' || modifier.applies_to.includes(featureId)
}

const OPTION_TEXT = { yes: 'Yes', no: 'No', large: 'Large', typical: 'Typical', small: 'Small' }

export default function PropertyForm({ opportunities, property, setProperty, picked, setPicked, onAnalyze, error }) {
  const modifiers = opportunities.scoring.modifiers
  const ready = picked.size === 3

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

  return (
    <section>
      <div className="intro">
        <h1>What could your empty space become, and who do you call?</h1>
        <p>Tell us about a lot or a room you don't use. We check it against city websites and tell you what it could be and which office to call.</p>
      </div>

      <section className="step" aria-labelledby="step-1">
        <div className="step-num" aria-hidden="true">1</div>
        <div>
          <h2 id="step-1">Where is it?</h2>
          <p className="step-help">The address and neighborhood help us find the right city pages.</p>
          <div className="fields">
            {FIELDS.map(({ key, label, hint }) => (
              <div className="field" key={key}>
                <label htmlFor={key}>{label} {hint && <span className="hint">{hint}</span>}</label>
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
          <div className="demo-line">
            <button className="btn btn-ivory" type="button" onClick={loadDemo}>Fill in the Cupola Building</button>
            <span>Try it with our demo property.</span>
          </div>
        </div>
      </section>

      <section className="step" aria-labelledby="step-2">
        <div className="step-num" aria-hidden="true">2</div>
        <div>
          <h2 id="step-2">Pick 3 spaces you don't use</h2>
          <p className="step-help">Choose the three that sit empty the most.</p>
          <div className="spaces">
            {opportunities.features.map(feature => {
              const isPicked = picked.has(feature.id)
              return (
                <button
                  key={feature.id}
                  type="button"
                  className="space-tile"
                  disabled={!isPicked && ready}
                  aria-pressed={isPicked}
                  onClick={() => toggleFeature(feature.id)}
                >
                  <strong>{feature.name}</strong>
                  <span>{feature.asset}</span>
                  <i className="tick" aria-hidden="true">{isPicked ? '✓' : ''}</i>
                </button>
              )
            })}
          </div>
        </div>
      </section>

      <section className="step" aria-labelledby="step-3">
        <div className="step-num" aria-hidden="true">3</div>
        <div>
          <h2 id="step-3">A few quick questions</h2>
          <p className="step-help">Your answers change the score. Best guesses are fine.</p>
          {picked.size === 0 && <p className="empty-q">Pick a space above and its questions show up here.</p>}
          <div className="questions">
            {[...picked].map(([featureId, answers]) => {
              const feature = opportunities.features.find(item => item.id === featureId)
              return (
                <div className="qset" key={featureId}>
                  <h3>{feature.name}</h3>
                  {modifiers.filter(mod => appliesTo(mod, featureId)).map(mod => {
                    const options = mod.type === 'size' ? ['large', 'typical', 'small'] : ['yes', 'no']
                    return (
                      <fieldset className="q" key={mod.id}>
                        <legend>{mod.question}</legend>
                        <div className="seg">
                          {options.map(option => (
                            <label key={option}>
                              <input
                                type="radio"
                                name={`${featureId}-${mod.id}`}
                                checked={answers[mod.id] === option}
                                onChange={() => setAnswer(featureId, mod.id, option)}
                              />
                              <span>{OPTION_TEXT[option]}</span>
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    )
                  })}
                </div>
              )
            })}
          </div>

          <div className="go-bar">
            <span className="count">{picked.size} of 3 picked</span>
            <button className="btn btn-primary btn-big" type="button" disabled={!ready} onClick={onAnalyze}>
              Make my report
            </button>
          </div>
          {error && <p className="error-line" role="alert">{error}</p>}
        </div>
      </section>
    </section>
  )
}
