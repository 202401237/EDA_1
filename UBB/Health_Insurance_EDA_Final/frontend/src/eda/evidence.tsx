import { useRef, useState } from 'react'
import { ArrowDown, ArrowUpRight, Maximize2, X } from 'lucide-react'
import evidence from './evidence.json'

export type Row = Record<string, string | number | boolean | null>
export const figures = evidence.figures
export type Figure = typeof figures[number]
type TableKey = keyof typeof evidence.tableSources
export const table = (key: TableKey): Row[] => evidence[key]
export const num = (row: Row, key: string): number => {
  const value = row[key]
  if (typeof value !== 'number') throw new Error(`No saved numeric value for ${key}`)
  return value
}
export const str = (row: Row, key: string): string => String(row[key] ?? '—')

export function Table({ rows, columns, caption }: {
  rows: Row[]; columns: { key: string; label: string; format?: (value: number) => string }[]; caption: string
}) {
  return <details className="eda-table-details">
    <summary>View values and sample sizes <ArrowDown size={15} aria-hidden="true" /></summary>
    <div className="eda-table-scroll" tabIndex={0} aria-label={caption}>
      <table>
        <caption className="sr-only">{caption}</caption>
        <thead><tr>{columns.map(column => <th key={column.key} scope="col">{column.label}</th>)}</tr></thead>
        <tbody>{rows.map((row, i) => <tr key={i}>{columns.map((column, j) => {
          const Cell = j === 0 ? 'th' : 'td'
          const value = row[column.key]
          return <Cell key={column.key} scope={j === 0 ? 'row' : undefined}>{typeof value === 'number' && column.format
            ? column.format(value) : str(row, column.key)}</Cell>
        })}</tr>)}</tbody>
      </table>
    </div>
  </details>
}

function figureAlt(item: Figure) {
  return `${item.title}. ${item.chart} for ${item.fields}. ${item.population}. ${item.caption}`
}

export function Visual({ item, eager = false }: { item: Figure; eager?: boolean }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const zoomRef = useRef<HTMLButtonElement>(null)
  const [fullSize, setFullSize] = useState(false)
  const path = `/eda/notebook/${item.filename}`
  return <figure className="eda-visual">
    <button type="button" className="eda-zoom" ref={zoomRef} onClick={() => {
      dialogRef.current?.showModal()
    }} aria-label={`Open full-size chart: ${item.title}`}>
      <img src={path} alt={figureAlt(item)} width={item.width} height={item.height} loading={eager ? 'eager' : 'lazy'} />
      <span aria-hidden="true"><Maximize2 size={15} /></span>
    </button>
    <figcaption><strong>{item.title}</strong><span>{item.caption}</span></figcaption>
    <dialog ref={dialogRef} className="eda-dialog" aria-label={item.title} onClose={() => {
      setFullSize(false)
      zoomRef.current?.focus()
    }} onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close() }}>
      <div className="eda-dialog-body">
        <div className="eda-dialog-title"><h3>{item.title}</h3>
          <button type="button" className="eda-icon-button" aria-label="Close chart" onClick={() => dialogRef.current?.close()}><X size={20} /></button>
        </div>
        <p>{item.population} · {item.unit} · Notebook cell {item.cell}</p>
        <div className={`eda-dialog-scroll ${fullSize ? 'eda-dialog-native' : ''}`} tabIndex={0} aria-label="Chart image">
          <img src={path} alt={figureAlt(item)} width={item.width} height={item.height} loading="lazy" />
        </div>
        <button type="button" className="eda-text-button" aria-pressed={fullSize} onClick={() => setFullSize(!fullSize)}>
          {fullSize ? 'Fit to window' : 'Show at native size'} <Maximize2 size={15} aria-hidden="true" />
        </button>
      </div>
    </dialog>
  </figure>
}

export function EvidenceShelf({ phase, highlighted }: { phase: string; highlighted: number[] }) {
  const [open, setOpen] = useState(false)
  const results = figures.filter(item => item.phase === phase)
  const selected = highlighted.map(i => results[i]).filter(Boolean)
  const remaining = results.filter(item => !selected.includes(item))
  return <div className="eda-evidence">
    {selected.length > 0 && <div className={`eda-evidence-grid ${selected.length === 1 ? 'eda-evidence-single' : ''}`}>
      {selected.map(item => <Visual key={item.filename} item={item} />)}
    </div>}
    {remaining.length > 0 && <details onToggle={event => setOpen(event.currentTarget.open)} className="eda-evidence-disclosure">
      <summary><span>Notebook figures <small>{remaining.length} more</small></span><ArrowDown size={17} aria-hidden="true" /></summary>
      {open && <div className="eda-evidence-grid">{remaining.map(item => <Visual key={item.filename} item={item} />)}</div>}
    </details>}
  </div>
}

export function FigureInventory() {
  return <details className="eda-evidence-disclosure eda-inventory">
    <summary><span>Figure inventory <small>{figures.length} audited</small></span><ArrowDown size={17} aria-hidden="true" /></summary>
    <p>The export records each notebook cell and output using zero-based indices. Rebuilt charts use saved table data at its published precision. Original images preserve the figures in full where point-level data or subplot arrays are unavailable.</p>
    <div className="eda-table-scroll" tabIndex={0} aria-label="Notebook figure inventory">
      <table>
        <thead><tr><th scope="col">Original figure</th><th scope="col">Cell / output</th><th scope="col">Chart and fields</th><th scope="col">Population and unit</th><th scope="col">Web panel</th></tr></thead>
        <tbody>{figures.map(item => <tr key={item.filename}>
          <th scope="row"><a href={`/eda/notebook/${item.filename}`} target="_blank" rel="noreferrer" aria-label={`Open ${item.title} in a new tab`}>{item.title} <ArrowUpRight size={12} aria-hidden="true" /></a><br /><small>{item.name}</small></th>
          <td>{item.cell} / {item.output}</td><td>{item.chart}<br />{item.fields}</td><td>{item.population}<br />{item.unit}</td>
          <td>{item.panel ? <a href={`#${item.panel}`}>{item.source} <ArrowUpRight size={12} aria-hidden="true" /></a> : item.source}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </details>
}
