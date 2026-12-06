import { lazy, Suspense, useRef, useState } from 'react'
import { ChevronDown, MapPin, X } from 'lucide-react'
import './location.css'

export type LocationMode = 'india' | 'us'
export type LocationChoice = { id: string; name: string; supported: boolean }

const IndiaMap = lazy(() => import('./IndiaMap'))
const usNames: Record<string, string> = {
  AK: 'Alaska', AL: 'Alabama', AR: 'Arkansas', AZ: 'Arizona', CA: 'California',
  CO: 'Colorado', CT: 'Connecticut', DC: 'District of Columbia', DE: 'Delaware', FL: 'Florida',
  GA: 'Georgia', HI: 'Hawaii', IA: 'Iowa', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana',
  KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', MA: 'Massachusetts', MD: 'Maryland',
  ME: 'Maine', MI: 'Michigan', MN: 'Minnesota', MO: 'Missouri', MS: 'Mississippi',
  MT: 'Montana', NC: 'North Carolina', ND: 'North Dakota', NE: 'Nebraska',
  NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NV: 'Nevada', NY: 'New York',
  OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island',
  SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah',
  VA: 'Virginia', VT: 'Vermont', WA: 'Washington', WI: 'Wisconsin', WV: 'West Virginia', WY: 'Wyoming',
}

export function usLocationChoices(states: string[]): LocationChoice[] {
  return states.map(id => ({ id, name: usNames[id] ? `${usNames[id]} (${id})` : id, supported: true }))
    .sort((left, right) => left.name.localeCompare(right.name))
}

export function LocationSelector({ mode, value, choices, onChange }: {
  mode: LocationMode
  value: string
  choices: LocationChoice[]
  onChange: (id: string) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [draft, setDraft] = useState('')
  const [listOpen, setListOpen] = useState(false)
  const [open, setOpen] = useState(false)
  const india = mode === 'india'
  const selected = choices.find(choice => choice.id === value)
  const pending = choices.find(choice => choice.id === draft)

  function show() {
    setDraft(selected?.id || '')
    setListOpen(false)
    setOpen(true)
    dialog.current?.showModal()
  }

  function confirm() {
    if (!pending) return
    onChange(pending.id)
    dialog.current?.close()
  }

  function close() {
    setOpen(false)
    trigger.current?.focus()
  }

  const list = <label className="location-list">
    <span>{india ? 'State or union territory' : 'U.S. state'}</span>
    <select value={draft} onChange={event => setDraft(event.target.value)}>
      <option value="">Select a location</option>
      {choices.map(choice => <option key={choice.id} value={choice.id}>{choice.name}</option>)}
    </select>
  </label>

  return <div className="field">
    <label id="location-label" htmlFor="location-trigger">Location</label>
    <button
      type="button" className="location-trigger" id="location-trigger" ref={trigger}
      aria-labelledby="location-label location-value" aria-haspopup="dialog" aria-controls="location-dialog"
      disabled={!choices.length} onClick={show}
    >
      <MapPin size={17} strokeWidth={1.6} aria-hidden="true" />
      <span id="location-value">{selected?.name || (india ? 'Select your state on the map' : 'Select a U.S. state')}</span>
      <ChevronDown size={16} strokeWidth={1.6} aria-hidden="true" />
    </button>
    <dialog className="location-dialog" ref={dialog} id="location-dialog"
      aria-labelledby="location-title" aria-describedby="location-description" onClose={close}
    >
      <header className="location-dialog-header">
        <button autoFocus type="button" className="location-close" aria-label="Close location selector" onClick={() => dialog.current?.close()}>
          <X size={18} strokeWidth={1.55} aria-hidden="true" />
        </button>
        <h3 id="location-title">Where do you live?</h3>
        <p id="location-description">{india ? 'Select your state on the map.' : 'Select a state for your U.S. Marketplace profile.'}</p>
      </header>
      {india ? <>
        {open && <Suspense fallback={<p className="map-loading" role="status">Loading the map…</p>}>
          <IndiaMap choices={choices} selected={draft} onSelect={setDraft} />
        </Suspense>}
        <p className="location-selected" aria-live="polite">
          {pending ? <><strong>{pending.name}</strong>{!pending.supported && <span> · No simulation available</span>}</>
            : 'No state selected'}
        </p>
        <div className="location-alternatives">
          <button type="button" aria-expanded={listOpen} aria-controls="location-list"
            onClick={() => setListOpen(current => !current)}
          >Choose from a list</button>
          <button type="button" aria-pressed={draft === 'OTHER'} onClick={() => setDraft('OTHER')}>Other / Unsupported Location</button>
        </div>
        <div id="location-list" hidden={!listOpen}>{list}</div>
      </> : list}
      <div className="location-dialog-actions">
        {india && <span className="map-attribution">
          <a href="https://projects.datameet.org/maps/" target="_blank" rel="noreferrer">DataMeet</a> / <a href="https://www.geoboundaries.org/api/current/gbOpen/IND/ADM1/" target="_blank" rel="noreferrer">geoBoundaries</a> · <a href="https://creativecommons.org/licenses/by/2.5/in/" target="_blank" rel="noreferrer">CC BY 2.5 IN</a>
        </span>}
        <button type="button" className="button" disabled={!pending} onClick={confirm}>Confirm location</button>
      </div>
    </dialog>
  </div>
}
