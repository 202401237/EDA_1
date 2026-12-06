import { useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { LocationChoice } from './LocationSelector'
import boundaries from './india-boundaries.json'

const paths: Record<string, string> = boundaries.paths

type Tooltip = { text: string; x: number; y: number }

export default function IndiaMap({ choices, selected, onSelect }: {
  choices: LocationChoice[]
  selected: string
  onSelect: (id: string) => void
}) {
  const map = useRef<HTMLDivElement>(null)
  const shapes = useRef<Record<string, SVGPathElement>>({})
  const regions = choices.filter(choice => paths[choice.id])
  const [focusId, setFocusId] = useState('')
  const [tooltip, setTooltip] = useState<Tooltip | null>(null)
  const focusTarget = focusId || (paths[selected] && selected) || regions[0]?.id

  function showTooltip(text: string, x: number, y: number) {
    const rect = map.current?.getBoundingClientRect()
    if (!rect) return
    const inset = Math.min(82, rect.width / 3)
    setTooltip({ text, x: Math.max(inset, Math.min(rect.width - inset, x - rect.left)), y: Math.max(38, y - rect.top) })
  }

  function handleKey(event: KeyboardEvent<SVGPathElement>, index: number, id: string) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onSelect(id)
      return
    }
    const next = {
      ArrowLeft: index - 1, ArrowUp: index - 1, ArrowRight: index + 1, ArrowDown: index + 1,
      Home: 0, End: regions.length - 1,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    const wrapped = (next + regions.length) % regions.length
    shapes.current[regions[wrapped].id]?.focus()
  }

  return <div className="india-map" ref={map}>
    <svg viewBox={boundaries.viewBox} role="group" aria-labelledby="india-map-title" aria-describedby="india-map-help">
      <title id="india-map-title">India states and union territories</title>
      <desc id="india-map-help">Use arrow keys to move between locations. Press Enter or Space to select. A state list is available below.</desc>
      {regions.map((region, index) => <path
        key={region.id}
        ref={element => {
          if (element) shapes.current[region.id] = element
          else delete shapes.current[region.id]
        }}
        d={paths[region.id]}
        role="button"
        aria-label={region.name}
        aria-pressed={region.id === selected}
        tabIndex={region.id === focusTarget ? 0 : -1}
        onPointerEnter={event => {
          if (event.pointerType !== 'touch') showTooltip(region.name, event.clientX, event.clientY)
        }}
        onPointerLeave={() => setTooltip(null)}
        onFocus={event => {
          setFocusId(region.id)
          if (event.currentTarget.matches(':focus-visible')) {
            const rect = event.currentTarget.getBoundingClientRect()
            showTooltip(region.name, rect.left + rect.width / 2, rect.top + rect.height / 2)
          }
        }}
        onBlur={() => setTooltip(null)}
        onClick={() => onSelect(region.id)}
        onKeyDown={event => handleKey(event, index, region.id)}
      />)}
    </svg>
    {tooltip && <span className="map-tooltip" role="tooltip" style={{ left: tooltip.x, top: tooltip.y }}>{tooltip.text}</span>}
  </div>
}
