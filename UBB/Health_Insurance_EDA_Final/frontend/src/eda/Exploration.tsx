import { useState } from 'react'
import { MoveUpRight } from 'lucide-react'
import { Bars, BoxPlot, Card, Choice, Heatmap, Legend, Selector, colors, count, decimal, dollars, percent } from './charts'
import { categoryColor, coMissing, costFields, developmentCount, fieldOptions, fields, heatFields, incomplete, missingFields, missingKind, namedOptions, nullable, patterns } from './data'
import { num, str, table, Table } from './evidence'
import evidence from './evidence.json'

export function CoMissing({ compact = false }: { compact?: boolean }) {
  const labels = heatFields(nullable)
  return <Card id={compact ? undefined : 'co-missing'} title="Which fields go blank together?"
    unit={compact ? 'Development sample · co-missingness' : 'Binary Pearson φ · 237,915 development rates'}
    className={compact ? 'eda-hero-chart' : 'eda-tint-sage'}
    detail={compact ? undefined : 'Combined and separate deductible fields substitute for each other. The complete MOOP field has no missingness variance.'}>
    <Heatmap label="Co-missingness correlations" rows={labels} columns={labels} values={coMissing} compact={compact} />
  </Card>
}

export function Catalogue() {
  const { raw, base, tobacco, normalized } = evidence.catalogue
  return <Card title="From source rows to published rates" unit="CMS 2026 public use files"
    detail="Plan Attributes and Business Rules establish eligibility. The Rate file supplies the base and separately published tobacco amounts.">
    <div className="eda-source-stack" aria-label="Source files"><span>Rate PUF</span><span>Plan Attributes PUF</span><span>Business Rules PUF</span></div>
    <div className="eda-count-flow">
      <div><strong>{count(raw)}</strong><span>Rate PUF rows</span></div>
      <div><strong>{count(base)}</strong><span>Eligible base rates</span></div>
      <div><strong>+{count(tobacco)}</strong><span>Tobacco-user rates</span></div>
      <div><strong>{count(normalized)}</strong><span>Normalized rates</span></div>
    </div>
  </Card>
}

export function Sampling() {
  const [metric, setMetric] = useState('rows')
  const rows = table('candidates')
  const distances = ['TV StateCode', 'TV MetalLevel', 'TV TobaccoStatus', 'max abs SMD', 'max abs correlation gap']
  const distanceLabels = ['State TV distance', 'Metal TV distance', 'Tobacco TV distance', 'Maximum absolute SMD', 'Maximum correlation gap']
  const names = rows.map((row, i) => i === 3 ? 'Simple random rows · 400K' : `Whole plans · ${count(num(row, 'target rows') / 1000)}K`)
  return <Card id="sampling-comparison" title="Which sample preserves whole plans?" unit="Four sampling experiments"
    detail="The 300K target yielded 308,703 rates across 594 complete plans in 30 states. It was the smallest whole-plan candidate to pass the notebook’s representativeness checks.">
    <Selector label="Compare" options={[{ value: 'rows', label: 'Sampled rates' }, ...distances.map((value, i) => ({ value, label: distanceLabels[i] }))]} onChange={setMetric} selected={metric} />
    <Bars label="Sampling alternatives" format={metric === 'rows' ? count : v => decimal(v, 4)} rows={rows.map((row, i) => ({
      label: names[i], value: num(row, metric), color: i === 0 ? colors.ochre : i === 3 ? colors.stone : colors.blue,
      detail: `${count(num(row, 'rows'))} rates · ${count(num(row, 'plans'))} plans`,
    }))} />
    <Table caption="Sampling candidate comparisons" rows={rows.map((row, i) => ({ ...row, name: names[i] }))}
      columns={[{ key: 'name', label: 'Candidate' }, { key: 'rows', label: 'Rates', format: count }, { key: 'plans', label: 'Plans', format: count },
        ...distances.map((key, i) => ({ key, label: distanceLabels[i] }))]} />
  </Card>
}

export function Partitions() {
  const labels = ['train', 'validation', 'calibration', 'test']
  const palette = [colors.forest, colors.blue, colors.sand, colors.ochre]
  const rows = labels.map(label => table('partitions').find(row => row.partition === label)!)
  const total = rows.reduce((sum, row) => sum + num(row, 'rows'), 0)
  return <Card title="Keep every plan in one split" unit="308,703 sampled rates · 594 plans" className="eda-partitions">
    <div className="eda-segment-track" aria-hidden="true">{rows.map((row, i) => <i key={labels[i]}
      style={{ flexGrow: num(row, 'rows'), background: palette[i] }} />)}</div>
    <ul className="eda-partition-key">{rows.map((row, i) => <li key={labels[i]}>
      <span><i style={{ background: palette[i] }} />{labels[i]}</span>
      <strong>{count(num(row, 'rows'))} <small>rates</small></strong>
      <span>{num(row, 'plans')} plans · {percent(100 * num(row, 'rows') / total)}</span>
    </li>)}</ul>
  </Card>
}

export function MissingField() {
  const [selected, select] = useState('DrugDeductibleUSD')
  const [metric, setMetric] = useState('missing %')
  const field = fields[selected]
  const rows = table('missing')
  const current = rows.find(row => row.label === selected)!
  const n = num(current, 'missing rows')
  const observed = developmentCount - n
  const unknown = patterns.filter(pattern => missingKind(selected, pattern.fields) === 'Applicable unknown').reduce((sum, p) => sum + p.size, 0)
  const structural = n - unknown
  const distribution = table('distributions').find(row => row.feature === selected)!
  return <Card id="missing-field" title="Where are the gaps?" unit="Field explorer · 237,915 development rates"
    className="eda-card-feature" detail="Missingness shares use the same rate-level denominator. The out-of-pocket maximum (MOOP) is shown as a complete field.">
    <div className="eda-controls"><Choice label="Missingness metric" options={[{ value: 'missing %', label: 'Percent' }, { value: 'missing rows', label: 'Count' }]}
      selected={metric} onChange={setMetric} /></div>
    <div className="eda-field-rail" role="group" aria-label="Missingness field">
      {[...missingFields, 'MOOPUSD'].map(key => {
        const row = rows.find(r => r.label === key)!
        const proportion = num(row, 'missing %')
        return <button key={key} type="button" aria-pressed={key === selected} onClick={() => select(key)}>
          <span>{fields[key].short}</span>
          <strong>{metric === 'missing %' ? percent(proportion) : count(num(row, 'missing rows'))}</strong>
          <i className="eda-mini-bar" aria-hidden="true"><i style={{ width: `${proportion}%`, background: fields[key].color }} /></i>
        </button>
      })}
    </div>
    <div className="eda-field-expanded">
      <h4>{field.label}</h4>
      <div className="eda-segment-track" aria-hidden="true">{[
        [observed, colors.sage], [structural, colors.stone], [unknown, colors.clay],
      ].map(([value, color]) => <i key={color} style={{ flexGrow: value, background: String(color) }} />)}</div>
      <dl className="eda-field-counts">{[
        [observed, 'Observed'], [structural, 'Structural blank'], [unknown, 'Applicable unknown'],
      ].map(([value, label]) => <div key={label}><dt>{label}</dt><dd>{count(Number(value))}</dd></div>)}</dl>
      <BoxPlot label={field.label} unit={field.unit}
        values={['min', 'Q1', 'median', 'Q3', 'max'].map(key => num(distribution, key)) as [number, number, number, number, number]}
        format={field.unit === 'Ratio' ? value => decimal(value, 3) : value => `$${count(value)}`} />
      <p className="eda-inline-note">Observed values only · box shows the middle 50%; whiskers span the observed range.</p>
    </div>
  </Card>
}

export function MissingPatterns() {
  const statusColors = { Observed: '#dbe5dc', Structural: '#e4dbcc', 'Applicable unknown': '#d9a28c' }
  return <Card id="missing-patterns" title="Four patterns account for every blank" unit="Development · missingness pattern matrix"
    detail={`${count(incomplete)} rates have at least one blank. ${count(developmentCount - incomplete)} rates are complete across all fields.`}>
    <div className="eda-pattern-wrap"><table className="eda-patterns">
      <thead><tr>{heatFields(nullable).map(field => <th key={field.full} scope="col" title={field.full}>{field.short}</th>)}<th scope="col">Rates</th></tr></thead>
      <tbody>{patterns.map(pattern => <tr key={pattern.fields.join()}>
        {nullable.map(key => {
          const kind = missingKind(key, pattern.fields)
          return <td key={key}><span tabIndex={0} title={`${fields[key].label} · ${kind}`}
            aria-label={`${fields[key].label} · ${kind}`} style={{ backgroundColor: statusColors[kind] }}>
            {kind === 'Observed' ? '●' : kind === 'Structural' ? '—' : '?'}
          </span></td>
        })}<td className="eda-pattern-count">{count(pattern.size)}</td>
      </tr>)}</tbody>
    </table></div>
    <Legend items={Object.entries(statusColors).map(([label, color]) => ({ label, color }))} />
  </Card>
}

export function MissingDesign() {
  const rows = table('designMissing')
  return <Card id="design-missing" title="Plan design explains the blanks" unit="Share of distinct development plans"
    detail="Cell percentages are plan-level, using one record per plan. The source figure below also compares rate-level missingness by metal and plan type.">
    <Heatmap label="Missing fields by how plans integrate deductibles" rows={[
      { short: 'Separate', full: 'Separate deductibles' }, { short: 'Integrated', full: 'Integrated deductibles' },
    ]} columns={heatFields(costFields)} values={rows.map(row => costFields.map(key => 100 * num(row, key)))} diverging={false} />
  </Card>
}

export function Imputation() {
  const [field, select] = useState('DeductibleUSD')
  const [metric, setMetric] = useState('MAE')
  const unit = fields[field].unit
  const formatter = unit === 'Ratio' ? (v: number) => decimal(v, 4) : dollars
  const rows = table('imputation').filter(row => row.field === field).sort((a, b) => num(a, metric) - num(b, metric))
  return <Card id="imputation-results" title="Reconstruct deliberately masked values" unit="Validation plans · numerical imputation"
    className="eda-card-feature" detail={`${str(rows[0], 'method')} has the lowest ${metric} for ${fields[field].label.toLowerCase()} in this experiment. The production treatment follows the applicability rules.`}>
    <div className="eda-controls"><Selector label="Field" options={fieldOptions(costFields)} selected={field} onChange={select} />
      <Choice label="Reconstruction error" options={namedOptions(['MAE', 'RMSE'])} selected={metric} onChange={setMetric} /></div>
    <Bars label={`${metric} by imputation method in ${unit}`} format={formatter} rows={rows.map((row, i) => ({
      label: str(row, 'method'), value: num(row, metric), color: i === 0 ? colors.ochre : colors.blue,
      detail: `${num(row, 'n masked')} masked plan attributes`,
    }))} />
    <Table rows={rows} caption="Numeric reconstruction benchmark" columns={[
      { key: 'method', label: 'Method' }, { key: 'n masked', label: 'Masked' },
      { key: 'MAE', label: `MAE (${unit})`, format: formatter }, { key: 'RMSE', label: `RMSE (${unit})`, format: formatter },
    ]} />
  </Card>
}

export function CategoricalImputation() {
  const [field, select] = useState('PlanType')
  const [metric, setMetric] = useState('accuracy')
  const rows = table('categoricalImputation').filter(row => row.field === field)
  return <Card id="categorical-reconstruction" title="Categorical reconstruction" unit="Validation plans · masked labels"
    detail="An explicit unknown label preserves uncertainty in a categorical field. Its reconstruction score measures agreement with the hidden original label.">
    <Selector label="Field" options={[
      { value: 'PlanType', label: 'Plan type' }, { value: 'IsHSAEligible', label: 'HSA eligibility' }, { value: 'NationalNetwork', label: 'National network' },
    ]} selected={field} onChange={select} />
    <Choice label="Categorical score" options={[{ value: 'accuracy', label: 'Accuracy' }, { value: 'macro F1', label: 'Macro F1' }]} selected={metric} onChange={setMetric} />
    <Bars label={`${metric} by categorical method`} max={1} format={v => metric === 'accuracy' ? percent(v * 100) : decimal(v, 3)}
      rows={rows.map((row, i) => ({ label: str(row, 'method'), value: num(row, metric), color: [colors.ochre, colors.sage, colors.stone][i] }))} />
  </Card>
}

export function ImputationTreatment() {
  const [metric, setMetric] = useState('Missing before')
  const rows = table('treatment')
  return <Card id="imputation-treatment" title="What actually changed?" unit="Selected sample · 308,703 rates"
    detail="2,652 actuarial values were filled in a separate EDA column. The source actuarial value and all deductible blanks were kept for modelling.">
    <Choice label="Missing-rate comparison" options={[
      { value: 'Missing before', label: 'Before treatment' }, { value: 'Missing after', label: 'After treatment' },
    ]} selected={metric} onChange={setMetric} />
    <Bars label={metric} max={Math.max(...rows.map(row => num(row, 'Missing before')))} rows={rows.map(row => ({
      label: fields[str(row, 'Column')].label, value: num(row, metric), color: metric === 'Missing before' ? colors.blue : colors.ochre,
      detail: str(row, 'Missingness type'),
    }))} />
    <Table rows={rows} caption="Documented treatment decision" columns={[
      { key: 'Column', label: 'Field' }, { key: 'Missing before', label: 'Before', format: count }, { key: 'Missing after', label: 'After', format: count },
      { key: 'Missingness type', label: 'Applicability' }, { key: 'Treatment', label: 'Treatment' },
    ]} />
  </Card>
}

export function OutlierFlags() {
  const [field, select] = useState('MonthlyUSD')
  const rows = table('outliers').filter(row => row.field === field)
  return <Card id="outlier-flags" title="The method changes which rates are flagged" unit="Development data · univariate checks"
    detail="The share is calculated among observed rows for each field. A flagged rate can be a valid point on a published price curve.">
    <Selector label="Field" options={fieldOptions(['MonthlyUSD', 'AgeOrder', ...costFields])} selected={field} onChange={select} />
    <Bars label="Flagged observed rates by detection method" format={percent} rows={rows.map(row => ({
      label: str(row, 'method'), value: num(row, 'flag %'), color: colors.clay, detail: `${count(num(row, 'flags'))} flagged rates`,
    }))} />
    <Table rows={rows} caption="Outlier thresholds" columns={[
      { key: 'method', label: 'Method' }, { key: 'observed', label: 'Observed', format: count }, { key: 'flags', label: 'Flags', format: count },
      { key: 'lower', label: 'Lower fence' }, { key: 'upper', label: 'Upper fence' }, { key: 'degenerate fences', label: 'Degenerate fences' },
    ]} />
  </Card>
}

export function TargetTreatment() {
  const [metric, setMetric] = useState('MAE USD')
  const rows = table('targetTreatment').sort((a, b) => num(a, metric) - num(b, metric))
  return <Card id="target-treatment" title="Do transformations improve forecasts?" unit="Fixed validation plans · USD/month"
    className="eda-tint-limestone" detail="Yeo–Johnson led this bounded sensitivity experiment. The final modelling pipeline retains original, verified premium values.">
    <Choice label="Treatment comparison metric" options={[{ value: 'MAE USD', label: 'MAE' }, { value: 'RMSE USD', label: 'RMSE' }]}
      selected={metric} onChange={setMetric} />
    <Bars label="Target treatment validation errors" format={dollars} rows={rows.map((row, i) => ({
      label: str(row, 'validation treatment'), value: num(row, metric), color: i === 0 ? colors.ochre : colors.blue,
    }))} />
  </Card>
}

export function Distribution() {
  const keys = ['MonthlyUSD', 'AgeOrder', ...costFields]
  const [field, select] = useState('MonthlyUSD')
  const row = table('distributions').find(item => item.feature === field)!
  const { label, unit } = fields[field]
  const format = unit === 'Ratio' ? (v: number) => decimal(v, 3) : unit === 'Age-band order' ? count : dollars
  const axis = unit.startsWith('USD') ? (v: number) => `$${count(v)}` : format
  return <Card id="distribution-box" title="What does each distribution look like?" unit="Development rates · observed values"
    className="eda-card-feature eda-tint-sage" detail="Boxes show the interquartile range. Whiskers span the observed minimum and maximum. The original Tukey box plots remain available in the outlier and relationship figures.">
    <Choice label="Distribution field" options={keys.map(value => ({ value, label: fields[value].short }))} selected={field} onChange={select} />
    <div className="eda-distribution-head"><h4>{label}</h4><span>{count(num(row, 'count'))} observed</span></div>
    <BoxPlot values={['min', 'Q1', 'median', 'Q3', 'max'].map(key => num(row, key)) as [number, number, number, number, number]}
      label={label} unit={unit} format={axis} />
    <dl className="eda-distribution-facts"><div><dt>Mean</dt><dd>{format(num(row, 'mean'))}</dd></div>
      <div><dt>Median</dt><dd>{format(num(row, 'median'))}</dd></div><div><dt>Skewness</dt><dd>{decimal(num(row, 'skew'))}</dd></div></dl>
  </Card>
}

export function Categories() {
  const [feature, select] = useState('MetalLevel')
  const [metric, setMetric] = useState('percent')
  const names: Record<string, string> = { MetalLevel: 'Metal level', StateCode: 'State', TobaccoStatus: 'Tobacco status',
    PlanType: 'Plan type', IssuerId: 'Issuer', NationalNetwork: 'National network', IsHSAEligible: 'HSA eligibility' }
  const rows = table('categories').filter(item => item.feature === feature)
  return <Card id="category-counts" title="Plan and rate composition" unit="Most frequent categories · development rates"
    detail={`Showing ${rows.length} of ${num(rows[0], 'unique levels')} observed levels. Shares measure filed rates.`}>
    <Selector label="Group by" options={Object.entries(names).map(([value, label]) => ({ value, label }))} selected={feature} onChange={select} />
    <Choice label="Category metric" options={[{ value: 'percent', label: 'Percent' }, { value: 'count', label: 'Count' }]} selected={metric} onChange={setMetric} />
    <Bars label="Rate composition by category" format={metric === 'percent' ? percent : count} rows={rows.map(row => ({
      label: str(row, 'category').replaceAll('_', ' '), value: num(row, metric), color: categoryColor[str(row, 'category')] ?? colors.sage,
    }))} />
  </Card>
}

export function Association() {
  const [metric, setMetric] = useState<'Pearson' | 'Spearman'>('Spearman')
  const rows = table('associations')
  const compactLabels: Record<string, string> = { Combined: 'Comb.', Medical: 'Med.', Actuarial: 'Act. val.', Premium: 'Price' }
  const labels = heatFields([...rows.map(row => str(row, 'feature')), 'MonthlyUSD'])
    .map(field => ({ ...field, short: compactLabels[field.short] ?? field.short }))
  return <Card id="premium-association" title="What moves with premium?" unit="Development · pairwise complete rates"
    className="eda-tint-sage" detail="Matrix cells use the notebook’s two-decimal labels. Blank cells mark fields that never jointly apply. The table gives higher-precision correlations against premium.">
    <Choice label="Correlation coefficient" options={namedOptions(['Pearson', 'Spearman'])} selected={metric}
      onChange={value => setMetric(value === 'Pearson' ? 'Pearson' : 'Spearman')} />
    <Heatmap label={`${metric} correlation matrix`} rows={labels} columns={labels}
      values={evidence.annotatedMatrices[metric]} />
    <Table caption="Premium correlations by numeric field" rows={rows} columns={[
      { key: 'feature', label: 'Field' }, { key: 'n pairwise', label: 'Pairwise rates', format: count },
      { key: 'Pearson', label: 'Pearson' }, { key: 'Spearman', label: 'Spearman' },
    ]} />
  </Card>
}

export function StateMetal() {
  const rows = Object.entries(evidence.annotatedMatrices.stateMetal)
  const columns = [
    { short: 'Bronze', full: 'Bronze' }, { short: 'Catastr.', full: 'Catastrophic' },
    { short: 'Exp. Br.', full: 'Expanded Bronze' }, { short: 'Gold', full: 'Gold' },
    { short: 'Plat.', full: 'Platinum' }, { short: 'Silver', full: 'Silver' },
  ]
  return <Card id="state-metal" title="Where do plan prices differ?" unit="Median gross premium · 12 most frequent development states"
    className="eda-state-metal" detail="Prices are shown to the nearest USD/month, matching the notebook figure’s printed labels. Blank cells had no rate for that state and metal combination.">
    <Heatmap label="Median monthly premium by state and metal level" rows={rows.map(([state]) => ({ short: state, full: state }))}
      columns={columns} values={rows.map(([, values]) => values)} diverging={false} scale={[400, 2300]} formatValue={v => `$${count(v)}`} />
  </Card>
}

export function Information() {
  const [metric, setMetric] = useState('MI')
  const rows = table(metric === 'MI' ? 'information' : 'vif')
  return <Card id="mutual-information" title="Information and redundancy" unit="Training subsample · applicable fields"
    detail="Mutual information measures marginal association with premium. VIF is calculated within applicable deductible designs.">
    <Choice label="Information metric" options={namedOptions(['MI', 'VIF'])} selected={metric} onChange={setMetric} />
    <Bars label={metric === 'MI' ? 'Mutual information in nats' : 'Variance inflation factors'}
      format={v => decimal(v, 3)} rows={rows.map(row => ({
        label: `${fields[str(row, 'field')].short}${metric === 'VIF' ? ` · ${str(row, 'design')}` : ''}`,
        value: num(row, metric === 'MI' ? 'mutual information' : 'VIF'), color: colors.sage,
        detail: `${count(num(row, metric === 'MI' ? 'n observed' : 'n complete'))} observations`,
      }))} />
  </Card>
}

export function BranchLinks({ items }: { items: { target: string; title: string; selected?: boolean }[] }) {
  return <ul className="eda-branches" aria-label="Research branches">{items.map(item => <li key={item.title}>
    <a className={item.selected ? 'eda-branch-selected' : undefined} href={`#${item.target}`}>
      <span>{item.title}</span><MoveUpRight size={13} aria-hidden="true" />
    </a>
  </li>)}</ul>
}
