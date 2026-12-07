import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Bars, Card, Choice, Forest, LinePlot, Selector, colors, count, decimal, dollars, percent } from './charts'
import { categoryColor, namedOptions } from './data'
import { num, str, table, Table } from './evidence'
import evidence from './evidence.json'

const modelLabels = { full: 'Full LightGBM', reduced: 'Reduced LightGBM' }
const modelKeys = ['full', 'reduced'] as const
const modelColors = { full: colors.ochre, reduced: colors.blue }

export function MatchedEffects() {
  const rows = table('tests').filter(row => row.primary === true).flatMap(row => {
    const match = str(row, 'effect').match(/median Δ $([\d,.]+) \[([\d,.]+), ([\d,.]+)\]/)
    if (!match) return []
    const [value, low, high] = match.slice(1).map(v => Number(v.replaceAll(',', '')))
    return [{ label: str(row, 'question'), value, low, high }]
  })
  return <Card id="matched-effects" title="How large are the matched differences?" unit="Median difference · issuer-bootstrap 95% intervals"
    className="eda-tint-sage" detail="The intervals summarize practical differences between matched issuer prices in USD/month. The Holm panel reports multiplicity-adjusted tests.">
    <Forest rows={rows} />
  </Card>
}

export function Hypotheses() {
  const rows = table('tests').filter(row => row.primary === true)
  return <Card id="holm-tests" title="Which findings survive adjustment?" unit="Six primary tests · Holm family-wise α = 0.05"
    detail="Four of six primary hypotheses meet the family-wise threshold. Longer bars indicate smaller adjusted p-values.">
    <Bars rows={rows.map(row => {
      const p = num(row, 'Holm p')
      return { label: str(row, 'question'), value: -Math.log10(p), color: p < .05 ? colors.forest : colors.stone, detail: `Holm p = ${p.toPrecision(5)}` }
    })} label="Negative base-ten logarithm of Holm-adjusted p-values" marker={-Math.log10(.05)} format={v => decimal(v, 1)} />
    <Table caption="Statistical hypothesis tests, effect sizes and assumptions" rows={rows} columns={[
      { key: 'question', label: 'Question' }, { key: 'test', label: 'Test' }, { key: 'n (unit indicated)', label: 'Units' },
      { key: 'effect', label: 'Effect' }, { key: 'Holm p', label: 'Holm p', format: v => v.toPrecision(5) }, { key: 'assumptions', label: 'Assumptions' },
    ]} />
  </Card>
}

export function Features() {
  const mappings = [
    ['Age band', 'Ordered age bands and federal age factor'],
    ['Age × tobacco status', 'Rate-schedule interaction'],
    ['State and rating area', 'Combined geographic category'],
    ['Benefit design', 'Combined and separate deductible applicability'],
    ['Coverage dates', 'Availability support window'],
    ['Plan descriptors', 'Categorical model representation'],
  ]
  return <Card title="How policy fields become model inputs" unit="Feature definitions"
    detail="The feature-count experiments retrain each configuration on the same validation design.">
    <ul className="eda-feature-map">{mappings.map(([field, feature]) => <li key={field}>
      <span>{field}</span><ArrowRight size={16} aria-hidden="true" /><strong>{feature}</strong>
    </li>)}</ul>
    <Table caption="Raw input and model predictor counts by configuration" rows={table('features')} columns={[
      { key: 'config', label: 'Configuration' }, { key: 'raw input count', label: 'Inputs' }, { key: 'predictor columns', label: 'Predictors' },
    ]} />
  </Card>
}

export function InputTradeoff() {
  const [metric, setMetric] = useState('MAE')
  const coverage = metric === 'supported coverage'
  const rows = table('inputTradeoff')
  const options = coverage ? [
    ['supported coverage', 'Catalogue guard', colors.ochre], ['development-only guard coverage', 'Development-only guard', colors.blue],
  ] : [
    ['MAE', 'All validation profiles', colors.ochre], ['MAE supported', 'Supported profiles', colors.blue],
  ]
  return <Card id="input-tradeoff" title="What do extra inputs buy?" unit="5, 8, 10 and 18 inputs · held-out validation plans"
    className="eda-tint-limestone" detail="Eight inputs give near-complete coverage of validation profiles and a lower validation MAE than five. The 18-input model has the lowest all-profile MAE.">
    <Choice label="Input configuration metric" options={[{ value: 'MAE', label: 'Validation MAE' }, { value: 'supported coverage', label: 'Profile support' }]}
      selected={metric} onChange={setMetric} />
    <LinePlot label={coverage ? 'Profile support by input count' : 'Validation mean absolute error by input count'}
      xLabel="Number of inputs" yLabel={coverage ? 'Supported (%)' : 'MAE (USD/month)'} max={coverage ? 100 : undefined}
      series={options.map(([key, label, color]) => ({
        label, color, points: rows.map(row => ({ x: num(row, 'input count'), y: num(row, key) * (coverage ? 100 : 1) })),
      }))} />
    <Table caption="Validation input trade-offs" rows={rows} columns={[
      { key: 'input count', label: 'Inputs' }, { key: 'MAE', label: 'All MAE', format: dollars }, { key: 'MAE supported', label: 'Supported MAE', format: dollars },
      { key: 'supported coverage', label: 'Catalogue guard', format: v => percent(100 * v) },
      { key: 'development-only guard coverage', label: 'Development guard', format: v => percent(100 * v) },
    ]} />
  </Card>
}

export function Ablation() {
  const [metric, setMetric] = useState('MAE')
  const names = ['Raw predictors only', 'Engineered without issuer', 'Engineered plus indicators',
    'LightGBM reference champion', 'Reduced 5', 'Reduced 8', 'Reduced 10']
  const rows = table('models').filter(row => names.includes(str(row, 'model'))).sort((a, b) => num(a, metric) - num(b, metric))
  return <Card id="ablation" title="Raw versus engineered predictors" unit="Feature ablation · held-out validation plans"
    detail="These are the feature configurations compared in the notebook. Issuer features can help within a market and be less useful for unseen issuers.">
    <Choice label="Feature ablation error" options={namedOptions(['MAE', 'RMSE'])} selected={metric} onChange={setMetric} />
    <Bars label="Feature ablation validation error" format={dollars} rows={rows.map(row => ({
      label: row.model === 'LightGBM reference champion' ? 'Full reference champion' : str(row, 'model'),
      value: num(row, metric), color: row.model === 'LightGBM reference champion' ? colors.ochre : colors.blue,
    }))} />
  </Card>
}

export function Permutation() {
  const rows = table('permutation').sort((a, b) => num(b, 'Δ MAE USD') - num(a, 'Δ MAE USD'))
  return <Card id="permutation" title="Which feature blocks drive predictions?" unit="Grouped permutation · 3,400 validation rates"
    detail="Age and tobacco produced the biggest validation-error increase when shuffled together.">
    <Bars label="Increase in MAE after grouped permutation in USD per month" format={dollars} rows={rows.map((row, i) => ({
      label: str(row, 'block'), value: num(row, 'Δ MAE USD'), color: i === 0 ? colors.ochre : colors.sage,
      detail: `SD ${dollars(num(row, 'SD'))}`,
    }))} />
  </Card>
}

const families: Record<string, string[]> = {
  Baselines: ['Dummy mean', 'Dummy median'],
  Linear: ['Linear regression', 'Ridge', 'Lasso', 'Tweedie GLM'],
  'Tree models': ['Decision tree', 'Random forest', 'Extra trees'],
  Boosting: ['HistGradientBoosting', 'XGBoost MAE', 'CatBoost MAE', 'LightGBM L1', 'LightGBM group-tuned', 'LightGBM reference champion'],
  'Input variants': ['Reduced 5', 'Reduced 8', 'Reduced 10', 'Raw predictors only', 'Engineered without issuer', 'Engineered plus indicators'],
}

export function Leaderboard() {
  const [metric, setMetric] = useState('MAE')
  const [family, setFamily] = useState('All')
  const all = table('models').sort((a, b) => (metric === 'R2' ? -1 : 1) * (num(a, metric) - num(b, metric)))
  const visible = family === 'All' ? all.slice(0, 9) : all.filter(row => families[family].includes(str(row, 'model')))
  const format = metric === 'R2' ? (v: number) => decimal(v, 4) : metric === 'MAPE_pct' ? percent : dollars
  return <Card id="model-rank" title="How do the models rank?" unit="Same held-out validation plan groups"
    className="eda-card-feature" detail="Model selection used validation MAE, with RMSE as the tie-breaker. The table includes all 21 experiment rows.">
    <Choice label="Model family" options={namedOptions(['All', ...Object.keys(families)])} selected={family} onChange={setFamily} />
    <div className="eda-controls"><Choice label="Leaderboard metric"
      options={[{ value: 'MAE', label: 'MAE' }, { value: 'RMSE', label: 'RMSE' }, { value: 'R2', label: 'R²' }, { value: 'MAPE_pct', label: 'MAPE' }]}
      selected={metric} onChange={setMetric} /></div>
    <Bars rows={visible.map(row => ({
      label: str(row, 'model'), value: num(row, metric), color: row.model === 'LightGBM reference champion' || row.model === 'Reduced 8' ? colors.ochre : undefined,
      detail: `${count(num(row, 'training rates'))} training rates`,
    })).map(row => ({ ...row, color: row.color ?? colors.blue }))}
      format={format} label={`Validation leaderboard for ${metric === 'R2' ? 'R squared' : metric}`} />
    <Table caption="Full validation leaderboard" rows={all} columns={[
      { key: 'model', label: 'Model' }, { key: 'feature set', label: 'Feature set' }, { key: 'MAE', label: 'MAE', format: dollars },
      { key: 'RMSE', label: 'RMSE', format: dollars }, { key: 'R2', label: 'R²', format: v => decimal(v, 4) },
      { key: 'MAPE_pct', label: 'MAPE', format: percent }, { key: 'plan_balanced_MAE', label: 'Plan-balanced MAE', format: dollars },
    ]} />
  </Card>
}

export function Learning() {
  const rows = table('learning')
  return <Card id="learning-curves" title="How much does more training help?" unit="Nested whole-plan samples · USD/month"
    detail="The training curve uses the sampled training plans. The validation curve uses the same held-out plans at every point.">
    <LinePlot label="Training and validation MAE by number of training rates" xLabel="Training rates" yLabel="MAE (USD/month)"
      xFormat={v => `${Math.round(v / 1000)}k`} series={[
        { label: 'Training MAE', color: colors.sage, points: rows.map(row => ({ x: num(row, 'rows'), y: num(row, 'train MAE') })) },
        { label: 'Validation MAE', color: colors.ochre, points: rows.map(row => ({ x: num(row, 'rows'), y: num(row, 'validation MAE') })) },
      ]} />
    <Table rows={rows} caption="Learning curve values" columns={[
      { key: 'rows', label: 'Rates', format: count }, { key: 'plans', label: 'Plans', format: count },
      { key: 'train MAE', label: 'Train MAE', format: dollars }, { key: 'validation MAE', label: 'Validation MAE', format: dollars },
    ]} />
  </Card>
}

export function TestModels() {
  const [scope, setScope] = useState<'all' | 'supported'>('all')
  const [metric, setMetric] = useState('MAE')
  const metrics = [{ value: 'MAE', label: 'MAE' }, { value: 'RMSE', label: 'RMSE' }, { value: 'R2', label: 'R²' },
    { value: 'MAPE_pct', label: 'MAPE' }, { value: 'support', label: 'Support' }, { value: 'inputs', label: 'Inputs' }]
  const models = evidence.final.models
  const format = metric === 'support' || metric === 'MAPE_pct' ? percent : metric === 'inputs' ? count : metric === 'R2' ? (v: number) => decimal(v, 4) : dollars
  const modelMetric = (key: typeof modelKeys[number]) => {
    if (metric === 'inputs') return key === 'full' ? 18 : 8
    if (metric === 'support') return models[key].supported_fraction * 100
    return num(models[key][scope], metric)
  }
  return <Card title="Two LightGBM models, one held-out test" unit="46,869 rates from 72 unseen plans"
    className="eda-card-feature eda-tint-sage"
    detail="On all test rows the Full model has lower MAE and RMSE. The Reduced model covers more test profiles and uses ten fewer inputs.">
    <Choice label="Test metric" options={metrics} selected={metric} onChange={setMetric} />
    {metric !== 'support' && metric !== 'inputs' && <Choice label="Test scope" options={[
      { value: 'all', label: 'All test rows' }, { value: 'supported', label: 'Supported profiles' },
    ]} selected={scope} onChange={value => setScope(value === 'all' ? 'all' : 'supported')} />}
    <div className="eda-model-pair">
      {modelKeys.map((key, i) => <div key={key}><span>{modelLabels[key]} · {i === 0 ? 18 : 8} inputs</span>
        <strong style={{ color: modelColors[key] }}>{format(modelMetric(key))}</strong>
        <small>{metrics.find(item => item.value === metric)?.label} · {count(metric === 'support' || scope === 'supported' ? models[key].supported_count : models[key].rows)}
          {metric === 'support' || scope === 'supported' ? ' supported rates' : ' test rates'}</small>
      </div>)}
    </div>
    <Bars label="Test model comparison" max={metric === 'support' ? 100 : metric === 'R2' ? 1 : undefined} format={format}
      rows={modelKeys.map(key => ({ label: modelLabels[key], color: modelColors[key], value: modelMetric(key) }))} />
  </Card>
}

export function TestIntervals() {
  const [metric, setMetric] = useState('one per plan')
  const coverage = metric !== 'mean width USD'
  return <Card id="test-intervals" title="How well do the intervals cover?" unit="Observed test performance · nominal target 90%"
    detail="Full-model point intervals covered 76.4% of the one-rate-per-plan test sample. Whole-plan calibration increased interval width and coverage.">
    <Selector label="Coverage metric" options={[
      { value: 'one per plan', label: 'One rate per plan' }, { value: 'row coverage', label: 'All test rates' },
      { value: 'all rows in plan', label: 'Every rate in each plan' }, { value: 'supported row coverage', label: 'Supported test rates' },
      { value: 'mean width USD', label: 'Average interval width' },
    ]} selected={metric} onChange={setMetric} />
    <Bars rows={evidence.final.intervals.map(row => ({
      label: `${row.model === 'full' ? 'Full' : 'Reduced'} · ${row.method.startsWith('point') ? 'Point' : 'Whole plan'}`,
      value: num(row, metric) * (coverage ? 100 : 1), color: row.model === 'full' ? colors.ochre : colors.blue,
    }))} label={coverage ? 'Observed interval coverage' : 'Average interval width in USD'}
      format={coverage ? percent : dollars} max={coverage ? 100 : undefined} marker={coverage ? 90 : undefined} />
    <Table rows={evidence.final.intervals} caption="Final regenerated interval metrics" columns={[
      { key: 'model', label: 'Model' }, { key: 'method', label: 'Interval' },
      { key: 'row coverage', label: 'All rates', format: v => percent(100 * v) },
      { key: 'one per plan', label: 'One per plan', format: v => percent(100 * v) },
      { key: 'all rows in plan', label: 'Whole plan', format: v => percent(100 * v) },
      { key: 'mean width USD', label: 'Mean width', format: dollars },
    ]} />
  </Card>
}

export function SegmentErrors() {
  const [selected, select] = useState('metalErrors')
  const key = selected === 'stateErrors' ? 'stateErrors' : selected === 'premiumErrors' ? 'premiumErrors' : 'metalErrors'
  const group = { metalErrors: 'MetalLevel', stateErrors: 'StateCode', premiumErrors: 'Premium range' }[key]
  const rows = table(key).sort((a, b) => num(b, 'MAE') - num(a, 'MAE'))
  return <Card id="segment-errors" title="Where does the Full model miss most?" unit="Full model · held-out test MAE"
    detail={key === 'stateErrors' ? 'Showing the eight states with the highest MAE. The full table includes plan counts and bias.' : 'A segment with few test plans can have a noisy MAE. The table includes plan counts and signed bias.'}>
    <Choice label="Error segment" options={[
      { value: 'metalErrors', label: 'Metal' }, { value: 'stateErrors', label: 'State' }, { value: 'premiumErrors', label: 'Premium band' },
    ]} selected={selected} onChange={select} />
    <Bars label="Mean absolute error by test segment" format={dollars} rows={rows.slice(0, 8).map(row => ({
      label: str(row, group), value: num(row, 'MAE'), color: categoryColor[str(row, group)] ?? colors.clay,
      detail: `${count(num(row, 'rows'))} rates across ${count(num(row, 'plans'))} test plans`,
    }))} />
    <Table rows={rows} caption="Full model segment errors" columns={[
      { key: group, label: 'Segment' }, { key: 'MAE', label: 'MAE', format: dollars }, { key: 'bias', label: 'Estimate minus actual', format: dollars },
      { key: 'rows', label: 'Rates', format: count }, { key: 'plans', label: 'Plans', format: count },
    ]} />
  </Card>
}
