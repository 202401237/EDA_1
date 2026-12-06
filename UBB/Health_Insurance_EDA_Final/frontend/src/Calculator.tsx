import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowUpRight, ChevronDown, SlidersHorizontal } from 'lucide-react'
import { LocationSelector, usLocationChoices } from './LocationSelector'
import type { LocationChoice, LocationMode } from './LocationSelector'

type Mode = 'reduced' | 'full' | 'lookup'
type Value = string | number | null
type Profile = Partial<Record<Field, Value>>

const labels = {
  age: 'Age',
  state_code: 'State',
  rating_area: 'Rating area',
  effective_date: 'Effective date',
  tobacco_status: 'Tobacco usage',
  plan_type: 'Plan type',
  metal_level: 'Metal level',
  issuer_id: 'Issuer ID',
  hsa_eligible: 'HSA eligible',
  national_network: 'National network',
  design_type: 'Plan design',
  out_of_service_area: 'Out-of-area coverage',
  integrated_deductible: 'Integrated deductible',
  deductible_usd: 'Deductible',
  medical_deductible_usd: 'Medical deductible',
  drug_deductible_usd: 'Drug deductible',
  moop_usd: 'Maximum out-of-pocket cost',
  actuarial_value: 'Actuarial value',
  plan_id: 'CMS Plan ID',
}
type Field = keyof typeof labels
type Options = {
  options: Partial<Record<Field, Value[]>>
  date_ranges: [string, string][]
  inapplicable: Field[]
  ready: boolean
  message: string | null
  simulation_locations?: LocationChoice[]
}
type Prediction = {
  prediction_method: 'ml_estimate' | 'exact_published_rate' | 'unsupported'
  model: Mode | null
  support_status: 'supported' | 'unsupported'
  monthly_premium: number | null
  annualized_premium: number | null
  interval_monthly_usd: [number, number] | null
  currency: string
  plan_year: number
  warning: string | null
  simulation?: { india_location: string; us_state_code: string; us_state_name: string; mapping_basis: 'illustrative_alias' }
}

const base: Field[] = ['age', 'state_code', 'rating_area', 'effective_date', 'tobacco_status']
const selections: Record<Mode, Field[]> = {
  reduced: ['plan_type', 'metal_level', 'deductible_usd'],
  full: [
    'plan_type', 'metal_level', 'issuer_id', 'hsa_eligible', 'national_network', 'design_type',
    'out_of_service_area', 'integrated_deductible', 'deductible_usd', 'medical_deductible_usd',
    'drug_deductible_usd', 'moop_usd', 'actuarial_value',
  ],
  lookup: ['plan_id'],
}
const tobaccoLabels: Record<string, string> = {
  non_user: 'Non-tobacco user', user: 'Tobacco user', no_preference: 'No separate tobacco rate',
}
const modes: { value: Mode; title: string }[] = [
  { value: 'reduced', title: 'Standard estimate' },
  { value: 'full', title: 'Full model' },
  { value: 'lookup', title: 'Published rate lookup' },
]
const emptyOptions: Options = { options: {}, date_ranges: [], inapplicable: [], ready: false, message: null }
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const simulationLabels: Partial<Record<Field, string>> = {
  rating_area: 'Insurance zone', effective_date: 'Policy start date', metal_level: 'Coverage level',
}

function labelChoice(field: Field, value: Value) {
  if (value === null) return 'Not applicable / CMS left blank'
  if (field === 'age' && value === '0-14') return '0–14'
  if (field === 'tobacco_status') return tobaccoLabels[String(value)] || String(value)
  if (field.endsWith('_usd')) return dollars.format(Number(value))
  if (field === 'actuarial_value') return Number(value).toLocaleString('en-US', { style: 'percent', maximumFractionDigits: 6 })
  return String(value)
}

async function post<T>(route: string, data: unknown, signal: AbortSignal): Promise<T> {
  const api = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
  const response = await fetch(`${api}/api/${route}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal,
  })
  const body = await response.json().catch(() => null)
  if (!response.ok || !body) {
    throw new Error(typeof body?.detail === 'string' ? body.detail : 'The service is unavailable. Please try again.')
  }
  return body as T
}

function Result({ result }: { result: Prediction }) {
  const simulation = result.simulation
  const mappedState = simulation ? `${simulation.us_state_name} (${simulation.us_state_code})` : ''
  if (result.support_status !== 'supported' || result.monthly_premium === null || result.annualized_premium === null) {
    return <section className="result unsupported" aria-labelledby="result-title">
      <h3 id="result-title">Profile unavailable</h3>
      <p>{result.warning}</p>
      {simulation && <p>India simulation · {simulation.india_location} · U.S. model location: {mappedState}</p>}
    </section>
  }
  const exact = result.prediction_method === 'exact_published_rate'
  const interval = result.interval_monthly_usd
  const money = (amount: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: result.currency }).format(amount)
  const method = exact ? 'CMS published rate' : `${result.model === 'full' ? 'Full' : 'Reduced'} LightGBM estimate`
  const marker = interval && interval[1] > interval[0]
    ? Math.min(100, Math.max(0, 100 * (result.monthly_premium - interval[0]) / (interval[1] - interval[0])))
    : 50

  return <section className="result" aria-labelledby="result-title">
    <div className="result-inner">
      <div>
        {simulation && <p className="result-simulation-label">India simulation · USD</p>}
        <h3 id="result-title">{simulation ? 'Simulated monthly premium' : exact ? 'Published monthly premium' : 'Estimated monthly premium'}</h3>
        <p className="amount"><strong>{money(result.monthly_premium)}</strong><span> / month</span></p>
      </div>
      <dl className="result-details">
        <div><dt>Annualized premium</dt><dd>{money(result.annualized_premium)}</dd></div>
        <div><dt>Method · {result.plan_year}</dt><dd>{method}</dd></div>
        {simulation && <>
          <div><dt>Selected Indian location</dt><dd>{simulation.india_location}</dd></div>
          <div><dt>Mapped U.S. state</dt><dd>{mappedState}</dd></div>
        </>}
      </dl>
    </div>
    {interval && <div className="interval">
      <p>Estimated monthly range</p>
      <div className="interval-track" aria-hidden="true"><span style={{ left: `${marker}%` }} /></div>
      <div className="interval-labels"><span>{money(interval[0])}</span><span>{money(interval[1])}</span></div>
    </div>}
    <p className="result-note">
      {simulation ? 'Illustrative estimate using U.S. Marketplace data and a demonstration location. For an Indian premium, obtain a quote from an insurer in India.'
        : <>Amounts are before subsidies.{!exact && ' A current quote may differ.'}</>} {result.warning}
    </p>
  </section>
}

export function Calculator() {
  const [mode, setMode] = useState<Mode>('reduced')
  const [locationMode, setLocationMode] = useState<LocationMode>('india')
  const [indiaLocation, setIndiaLocation] = useState('')
  const [indiaChoices, setIndiaChoices] = useState<LocationChoice[]>([])
  const [profile, setProfile] = useState<Profile>({})
  const [availability, setAvailability] = useState<Options>(emptyOptions)
  const [optionsError, setOptionsError] = useState('')
  const [predictionError, setPredictionError] = useState('')
  const [loading, setLoading] = useState(true)
  const [predicting, setPredicting] = useState(false)
  const [result, setResult] = useState<Prediction | null>(null)
  const [retry, setRetry] = useState(0)
  const optionRequest = useRef<AbortController | null>(null)
  const predictionRequest = useRef<AbortController | null>(null)
  const ordering = [...base, ...selections[mode]]
  const dateValue = String(profile.effective_date ?? '')
  const dateInYear = !dateValue || /^2026-\d{2}-\d{2}$/.test(dateValue)
  const dateAvailable = !dateValue || (dateInYear && availability.date_ranges.some(([start, end]) => dateValue >= start && dateValue <= end))
  const india = locationMode === 'india'

  useEffect(() => {
    const request = new AbortController()
    optionRequest.current = request
    const inputs = { ...profile }
    if (!dateInYear) delete inputs.effective_date
    post<Options>('options', {
      model: mode, inputs,
      ...(india && { location_mode: 'india', simulation_location: indiaLocation || null }),
    }, request.signal)
      .then(data => {
        if (request.signal.aborted) return
        setAvailability(data)
        if (data.simulation_locations) setIndiaChoices(data.simulation_locations)
      })
      .catch(error => { if (!request.signal.aborted) setOptionsError(error.message) })
      .finally(() => { if (!request.signal.aborted) setLoading(false) })
    return () => request.abort()
  }, [mode, profile, dateInYear, retry, india, indiaLocation])

  useEffect(() => () => predictionRequest.current?.abort(), [])

  function invalidate() {
    optionRequest.current?.abort()
    predictionRequest.current?.abort()
    setLoading(true)
    setPredicting(false)
    setResult(null)
    setOptionsError('')
    setPredictionError('')
  }

  function change(field: Field, value: Value | undefined) {
    invalidate()
    const index = ordering.indexOf(field)
    const keeps = (key: Field) => {
      if (field === 'age') return key === 'state_code' || key === 'rating_area'
      return ordering.indexOf(key) < index
    }
    const next = Object.fromEntries(Object.entries(profile).filter(([key]) => keeps(key as Field))) as Profile
    if (value !== undefined) next[field] = value
    setProfile(next)
    setAvailability(current => ({
      ...emptyOptions,
      options: Object.fromEntries(Object.entries(current.options).filter(([key]) => (
        key === field || key === 'age' || key === 'state_code' || key === 'rating_area' && field === 'age' || keeps(key as Field)
      ))),
      date_ranges: index >= ordering.indexOf('effective_date') ? current.date_ranges : [],
      inapplicable: index > ordering.indexOf('integrated_deductible') && mode === 'full' ? current.inapplicable : [],
    }))
  }

  function changeMode(next: Mode) {
    if (next === mode) return
    invalidate()
    setMode(next)
    setProfile(current => current.age === undefined ? {} : { age: current.age })
    setAvailability(emptyOptions)
  }

  function resetLocations() {
    invalidate()
    setProfile(current => current.age === undefined ? {} : { age: current.age })
    setAvailability(current => ({ ...emptyOptions, options: { age: current.options.age } }))
  }

  function changeLocationMode(next: LocationMode) {
    if (next === locationMode) return
    resetLocations()
    setIndiaLocation('')
    setLocationMode(next)
    if (next === 'india' && mode === 'lookup') setMode('reduced')
  }

  function chooseLocation(next: string) {
    if (!india) {
      if (next !== profile.state_code) change('state_code', next)
      return
    }
    if (next === indiaLocation) return
    resetLocations()
    setIndiaLocation(next)
  }

  function refreshOptions() {
    invalidate()
    setRetry(count => count + 1)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loading || predicting || !availability.ready || !dateAvailable) return
    const request = new AbortController()
    predictionRequest.current = request
    setPredicting(true)
    setPredictionError('')
    setResult(null)
    const inputs = { ...profile }
    for (const field of availability.inapplicable) inputs[field] = null
    try {
      const data = await post<Prediction>(
        mode === 'lookup' ? 'lookup' : 'predict',
        mode === 'lookup' ? inputs : {
          model: mode, inputs,
          ...(india && { location_mode: 'india', simulation_location: indiaLocation }),
        },
        request.signal,
      )
      if (!request.signal.aborted) setResult(data)
    } catch (error) {
      if (!request.signal.aborted) setPredictionError(error instanceof Error ? error.message : 'Please try again.')
    } finally {
      if (!request.signal.aborted) setPredicting(false)
    }
  }

  function renderField(field: Field) {
    if (field === 'state_code') {
      return <LocationSelector
        key={locationMode} mode={locationMode} value={india ? indiaLocation : String(profile.state_code ?? '')}
        choices={india ? indiaChoices : usLocationChoices((availability.options.state_code ?? []).map(String))}
        onChange={chooseLocation}
      />
    }
    if (availability.inapplicable.includes(field)) return null
    const label = (india && simulationLabels[field]) || labels[field]
    const choices = availability.options[field] || []
    const value = profile[field]
    const hasDates = availability.date_ranges.length > 0
    const fieldId = `input-${field}`
    const disabled = field === 'effective_date' ? !hasDates : !choices.length
    const token = value === undefined ? '' : JSON.stringify(value)
    const dateError = field === 'effective_date' && !dateAvailable && !loading

    return <div className="field" key={field}>
      <label htmlFor={fieldId}>{label}</label>
      {field === 'effective_date'
        ? <input
            id={fieldId} name={field} type="date" value={dateValue} disabled={disabled} required
            min={availability.date_ranges[0]?.[0]} max={availability.date_ranges.at(-1)?.[1]}
            aria-invalid={dateError || undefined}
            aria-describedby={dateError ? 'date-error' : undefined}
            onChange={event => change(field, event.target.value || undefined)}
          />
        : <div className="select-wrap">
            <select
              id={fieldId} name={field} required value={token} disabled={disabled}
              aria-describedby={field === 'tobacco_status' ? 'tobacco-help' : undefined}
              onChange={event => change(field, event.target.value === '' ? undefined : JSON.parse(event.target.value))}
            >
              <option value="">{disabled ? 'Complete the earlier details' : `Select ${label.toLowerCase()}`}</option>
              {choices.map(choice => <option key={JSON.stringify(choice)} value={JSON.stringify(choice)}>{labelChoice(field, choice)}</option>)}
            </select>
            <ChevronDown size={16} strokeWidth={1.7} aria-hidden="true" />
          </div>}
      {field === 'tobacco_status' && <p className="field-help" id="tobacco-help">“No separate tobacco rate” means CMS published one rate without a tobacco distinction.</p>}
      {dateError && <p className="field-help error-text" id="date-error">Choose an available date in 2026.</p>}
    </div>
  }

  const formReady = !loading && !predicting && !optionsError && availability.ready && dateAvailable

  return <section className="shell estimate" id="estimate" aria-labelledby="estimate-title" data-reveal>
    <div className="estimate-intro">
      <h2 id="estimate-title">Let’s understand <em>your coverage.</em></h2>
      <p>A few details. A clearer picture of your insurance costs.</p>
    </div>
    <form className="calculator" onSubmit={submit}>
      <div className="location-modes">
        <fieldset className="methods" aria-describedby={india ? 'location-disclosure' : undefined}>
          <legend>Location mode</legend>
          <label className="method"><input type="radio" name="location_mode" value="india" checked={india} onChange={() => changeLocationMode('india')} />India simulation</label>
          <label className="method"><input type="radio" name="location_mode" value="us" checked={!india} onChange={() => changeLocationMode('us')} />U.S. Marketplace</label>
        </fieldset>
        {india && <p className="location-disclosure" id="location-disclosure">
          Uses U.S. Marketplace data in USD. Indian locations are demonstration aliases and cannot price Indian coverage.
        </p>}
      </div>
      <fieldset className="field-group">
        <legend>Personal and location details</legend>
        <div className="field-grid">{base.map(renderField)}</div>
      </fieldset>
      <details className="advanced">
        <summary><SlidersHorizontal size={15} strokeWidth={1.6} aria-hidden="true" />Advanced estimation options<ChevronDown size={15} aria-hidden="true" /></summary>
        <fieldset className="methods">
          <legend>Estimation method</legend>
          {modes.filter(({ value }) => !india || value !== 'lookup').map(({ value, title }) => <label className="method" key={value}>
            <input type="radio" name="mode" value={value} checked={mode === value} onChange={() => changeMode(value)} />{title}
          </label>)}
        </fieldset>
        {mode === 'full' && <p className="mode-note">The Full model adds issuer and benefit details. Available deductible fields depend on the plan’s deductible design.</p>}
        {mode === 'reduced' && <p className="mode-note">The Standard estimate uses the Reduced LightGBM model.</p>}
        {india && <p className="mode-note">Published rate lookup is available in U.S. Marketplace mode.</p>}
      </details>
      <fieldset className="field-group">
        <legend>{mode === 'lookup' ? 'Published plan' : 'Coverage preferences'}</legend>
        {mode === 'lookup' && <p className="mode-note">Select a CMS Plan ID to look up its published rate.</p>}
        <div className="field-grid">{selections[mode].map(renderField)}</div>
      </fieldset>
      <div className="form-actions">
        <button className="button" type="submit" disabled={!formReady}>
          {predicting ? 'Checking premium…' : mode === 'lookup' ? 'Find published rate' : india ? 'Run simulation' : 'Estimate my premium'}
          <ArrowUpRight size={15} strokeWidth={1.7} aria-hidden="true" />
        </button>
        <span className="form-note">2026 plan year · USD before subsidies</span>
      </div>
      <div role="status" className="form-status">
        {loading && <span className="sr-only">Checking available options.</span>}
        {!optionsError && !loading && availability.message && dateAvailable && <p>{availability.message}</p>}
      </div>
      {optionsError && <div className="form-error" role="alert"><p>{optionsError}</p><button type="button" className="text-button" onClick={refreshOptions}>Try again</button></div>}
      {predictionError && <p className="form-error" role="alert">{predictionError}</p>}
    </form>
    <div aria-live="polite" aria-atomic="true">{result && <Result result={result} />}</div>
  </section>
}
