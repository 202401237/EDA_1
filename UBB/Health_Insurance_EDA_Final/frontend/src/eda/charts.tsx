import { useState, type ReactNode } from 'react'

export const colors = {
  ochre: '#a97031', gold: '#c39243', sage: '#718c80', blue: '#668598',
  clay: '#b77961', plum: '#918095', sand: '#c8b79a', forest: '#435f56', stone: '#dfd6c7',
}

export const count = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 0 })
export const decimal = (v: number, digits = 2) => v.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits })
export const percent = (v: number) => `${decimal(v, 1)}%`
export const dollars = (v: number) => `${v < 0 ? "−" : ""}$${decimal(Math.abs(v))}`

export function Card({ id, title, unit, detail, children, className = '' }: {
  id?: string; title: string; unit?: string; detail?: ReactNode; children: ReactNode; className?: string
}) {
  return <article className={`eda-card ${className}`} id={id}>
    <header className="eda-card-header">
      {unit && <p className="eda-kicker">{unit}</p>}
      <h3>{title}</h3>
    </header>
    {children}
    {detail && <div className="eda-card-caption">{detail}</div>}
  </article>
}

export function Choice({ label, options, selected, onChange }: {
  label: string; options: { value: string; label: string }[]; selected: string; onChange: (value: string) => void
}) {
  return <div className="eda-choice" role="group" aria-label={label}>
    {options.map(option => <button type="button" key={option.value} aria-pressed={option.value === selected}
      onClick={() => onChange(option.value)}>{option.label}</button>)}
  </div>
}

export function Selector({ label, options, selected, onChange }: {
  label: string; options: { value: string; label: string }[]; selected: string; onChange: (value: string) => void
}) {
  return <label className="eda-select"><span>{label}</span><select value={selected} onChange={event => onChange(event.target.value)}>
    {options.map(option => <option value={option.value} key={option.value}>{option.label}</option>)}
  </select></label>
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return <ul className="eda-legend" aria-label="Legend">
    {items.map(item => <li key={item.label}><i style={{ background: item.color }} aria-hidden="true" />{item.label}</li>)}
  </ul>
}

type Bar = { label: string; value: number; color?: string; detail?: string }
export function Bars({ rows, format = count, max, marker, label }: {
  rows: Bar[]; format?: (value: number) => string; max?: number; marker?: number; label: string
}) {
  const largest = max ?? (Math.max(0, ...rows.map(row => row.value)) || 1)
  const smallest = Math.min(0, ...rows.map(row => row.value))
  const position = (value: number) => 100 * (value - smallest) / (largest - smallest)
  const zero = position(0)
  return <div className="eda-bars" role="list" aria-label={label}>
    {rows.map(row => <div className="eda-bar-row" key={row.label} role="listitem" tabIndex={row.detail ? 0 : undefined}
      title={row.detail} aria-label={`${row.label}, ${format(row.value)}${row.detail ? `, ${row.detail}` : ''}`}>
      <span>{row.label}</span>
      <span className="eda-bar-track" aria-hidden="true">
        {smallest < 0 && <i className="eda-bar-zero" style={{ left: `${zero}%` }} />}
        <i className="eda-bar-fill" style={{
          left: `${Math.min(zero, position(row.value))}%`,
          width: `${Math.abs(position(row.value) - zero)}%`,
          background: row.color ?? (row.value < 0 ? colors.blue : colors.gold),
        }} />
        {marker !== undefined && <i className="eda-bar-marker" style={{ left: `${position(marker)}%` }} />}
      </span>
      <strong>{format(row.value)}</strong>
    </div>)}
  </div>
}

function correlationColor(value: number) {
  const center = [247, 242, 230]
  const destination = value < 0 ? [58, 87, 106] : [151, 93, 40]
  return `rgb(${center.map((channel, i) => Math.round(channel + Math.abs(value) * (destination[i] - channel))).join(',')})`
}

export type HeatLabel = { short: string; full: string }
export function Heatmap({ rows, columns, values, label, diverging = true, compact = false, scale = [0, 100], formatValue }: {
  rows: HeatLabel[]; columns: HeatLabel[]; values: (number | null)[][]; label: string; diverging?: boolean; compact?: boolean; scale?: [number, number]; formatValue?: (value: number) => string
}) {
  const [active, setActive] = useState<[number, number] | null>(null)
  const format = formatValue ?? (diverging ? decimal : percent)
  const valueAt = (r: number, c: number) => values[r]?.[c] ?? null
  const describe = (r: number, c: number) => {
    const value = valueAt(r, c)
    return `${rows[r]?.full} × ${columns[c]?.full} · ${value === null ? 'Unavailable' : format(value)}`
  }
  return <div className={`eda-heat ${compact ? 'eda-heat-compact' : ''}`}>
    <table aria-label={label}>
      <thead><tr><td />{columns.map(col => <th scope="col" key={col.full} title={col.full}>{col.short}</th>)}</tr></thead>
      <tbody>{rows.map((row, r) => <tr key={row.full}>
        <th scope="row" title={row.full}>{row.short}</th>
        {columns.map((col, c) => {
          const value = valueAt(r, c)
          const level = value === null ? 0 : diverging ? value : (value - scale[0]) / (scale[1] - scale[0])
          return <td key={col.full}><button type="button" className={value === null ? 'eda-empty-cell' : undefined}
            aria-label={describe(r, c)} onFocus={() => setActive([r, c])} onMouseEnter={() => setActive([r, c])}
            onClick={() => setActive([r, c])} style={{
              backgroundColor: value === null ? undefined : correlationColor(level),
              color: Math.abs(level) > .66 ? '#fffaf0' : '#362920',
            }}>{value === null ? '—' : format(value)}</button></td>
        })}
      </tr>)}</tbody>
    </table>
    {diverging && <div className="eda-heat-key" aria-label="Correlation scale from minus one to plus one">
      <span>−1</span><i /><span>0</span><i /><span>+1</span>
    </div>}
    {!diverging && <div className="eda-heat-key eda-heat-key-sequential" aria-label={`Scale from ${format(scale[0])} to ${format(scale[1])}`}>
      <span>{format(scale[0])}</span><i /><span>{format(scale[1])}</span>
    </div>}
    <p className="eda-chart-readout" aria-live="polite">{active && rows[active[0]] && columns[active[1]]
      ? describe(...active) : 'Select a cell to inspect its value.'}</p>
  </div>
}

export function BoxPlot({ values, label, unit, format }: {
  values: [number, number, number, number, number]; label: string; unit: string; format: (value: number) => string
}) {
  const left = 33, right = 487
  const span = values[4] - values[0] || 1
  const x = (value: number) => left + (right - left) * (value - values[0]) / span
  const keys = ['Minimum', 'Q1', 'Median', 'Q3', 'Maximum']
  const ticks = Array.from({ length: 5 }, (_, i) => values[0] + span * i / 4)
  return <>
    <svg className="eda-svg eda-box" viewBox="0 0 520 198" role="img"
      aria-label={`${label}, ${keys.map((key, i) => `${key} ${format(values[i])}`).join(', ')}`}>
      {ticks.map((v, i) => <g key={v}>
        <line x1={x(v)} y1="22" x2={x(v)} y2="138" className="eda-gridline" />
        <text x={x(v)} y="156" textAnchor={i === 0 ? 'start' : i === 4 ? 'end' : 'middle'}>{format(v)}</text>
      </g>)}
      <line x1={x(values[0])} x2={x(values[4])} y1="81" y2="81" stroke={colors.forest} strokeWidth="2" />
      {[values[0], values[4]].map(value => <line key={value} x1={x(value)} x2={x(value)} y1="68" y2="94" stroke={colors.forest} strokeWidth="2" />)}
      <rect x={x(values[1]) - Number(values[1] === values[3])} y="55" width={Math.max(2, x(values[3]) - x(values[1]))}
        height="52" rx="2" fill="#d4dfd5" stroke={colors.forest} strokeWidth="1.3" />
      <line x1={x(values[2])} x2={x(values[2])} y1="54" y2="108" stroke={colors.ochre} strokeWidth="3" />
      <text x="260" y="186" textAnchor="middle">{unit}</text>
    </svg>
    <dl className="eda-five-num">{keys.map((key, i) => <div key={key}><dt>{key}</dt><dd>{format(values[i])}</dd></div>)}</dl>
  </>
}

export function LinePlot({ series, label, xLabel, yLabel, xFormat = count, yFormat = count, max }: {
  series: { label: string; color: string; points: { x: number; y: number }[] }[]
  label: string; xLabel: string; yLabel: string; xFormat?: (v: number) => string; yFormat?: (v: number) => string; max?: number
}) {
  const all = series.flatMap(line => line.points)
  const xs = [...new Set(all.map(point => point.x))].sort((a, b) => a - b)
  const [first, last] = [xs[0], xs[xs.length - 1]]
  const upper = max ?? Math.ceil(Math.max(...all.map(point => point.y)) / 25) * 25
  const x = (value: number) => 55 + 426 * (value - first) / (last - first || 1)
  const y = (value: number) => 198 - 168 * value / upper
  return <>
    <svg className="eda-svg" viewBox="0 0 520 254" role="img" aria-label={label}>
      <desc>{series.map(line => `${line.label}: ${line.points.map(point => `${xFormat(point.x)} → ${yFormat(point.y)}`).join(', ')}`).join('; ')}</desc>
      <text x="15" y="15">{yLabel}</text>
      {Array.from({ length: 5 }, (_, i) => upper * i / 4).map(v => <g key={v}>
        <line x1="55" x2="485" y1={y(v)} y2={y(v)} className="eda-gridline" />
        <text x="47" y={y(v) + 4} textAnchor="end">{yFormat(v)}</text>
      </g>)}
      {xs.map(v => <text key={v} x={x(v)} y="219" textAnchor="middle">{xFormat(v)}</text>)}
      {series.map(line => <g key={line.label}>
        <polyline fill="none" stroke={line.color} strokeWidth="2.4"
          points={line.points.map(point => `${x(point.x)},${y(point.y)}`).join(' ')} />
        {line.points.map(point => <circle key={point.x} cx={x(point.x)} cy={y(point.y)} r="5" fill={line.color} stroke="#fffaf2" strokeWidth="1.3">
          <title>{line.label} · {xFormat(point.x)} · {yFormat(point.y)}</title>
        </circle>)}
      </g>)}
      <text x="260" y="245" textAnchor="middle">{xLabel}</text>
    </svg>
    <Legend items={series} />
  </>
}

export function Forest({ rows }: { rows: { label: string; low: number; high: number; value: number }[] }) {
  const x = (value: number) => 32 + 458 * (value + 75) / 1175
  return <div className="eda-forest">
    {rows.map(row => <div key={row.label} className="eda-forest-row">
      <div><strong>{row.label}</strong><span>{dollars(row.value)} [{dollars(row.low)}, {dollars(row.high)}]</span></div>
      <svg className="eda-svg" viewBox="0 0 520 38" role="img" aria-label={`${row.label} confidence interval in USD per month`}>
        <line x1={x(0)} x2={x(0)} y1="0" y2="38" className="eda-gridline" />
        <line x1={x(-75)} x2={x(1100)} y1="19" y2="19" className="eda-gridline" />
        <line x1={x(row.low)} x2={x(row.high)} y1="19" y2="19" stroke={colors.forest} strokeWidth="2" />
        {[row.low, row.high].map(v => <line key={v} x1={x(v)} x2={x(v)} y1="14" y2="24" stroke={colors.forest} strokeWidth="2" />)}
        <circle cx={x(row.value)} cy="19" r="5.5" fill={colors.ochre}><title>{dollars(row.value)}</title></circle>
      </svg>
    </div>)}
    <svg className="eda-svg" viewBox="0 0 520 26" aria-hidden="true">
      {[0, 250, 500, 750, 1000].map(v => <text key={v} x={x(v)} y="17" textAnchor="middle">${count(v)}</text>)}
    </svg>
  </div>
}
