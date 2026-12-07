import { colors } from './charts'
import { num, str, table } from './evidence'

export const fields: Record<string, { label: string; short: string; heat: string; unit: string; color: string }> = {
  MonthlyUSD: { label: 'Monthly premium', short: 'Premium', heat: 'Premium', unit: 'USD/month', color: colors.ochre },
  AgeOrder: { label: 'Age-band order', short: 'Age band', heat: 'Age', unit: 'Age-band order', color: colors.blue },
  DeductibleUSD: { label: 'Combined deductible', short: 'Combined', heat: 'Combined', unit: 'USD', color: colors.sage },
  MedicalDeductibleUSD: { label: 'Medical deductible', short: 'Medical', heat: 'Medical', unit: 'USD', color: colors.blue },
  DrugDeductibleUSD: { label: 'Drug deductible', short: 'Drug', heat: 'Drug', unit: 'USD', color: colors.clay },
  MOOPUSD: { label: 'Out-of-pocket maximum', short: 'MOOP', heat: 'MOOP', unit: 'USD', color: colors.forest },
  ActuarialValue: { label: 'Actuarial value', short: 'Actuarial value', heat: 'Actuarial', unit: 'Ratio', color: colors.plum },
}

export const costFields = ['DeductibleUSD', 'MedicalDeductibleUSD', 'DrugDeductibleUSD', 'MOOPUSD', 'ActuarialValue']
export const missingFields = table('missing').filter(row => num(row, 'missing rows') > 0).map(row => str(row, 'label'))
export const nullable = ['DeductibleUSD', 'MedicalDeductibleUSD', 'DrugDeductibleUSD', 'ActuarialValue']
export const developmentCount = num(table('distributions').find(row => row.feature === 'MonthlyUSD')!, 'count')
export const patterns = table('patterns').map(row => ({ fields: str(row, 'label').split(' + '), size: num(row, 'rows') }))
export const incomplete = patterns.filter(pattern => !pattern.fields.includes('Complete')).reduce((sum, p) => sum + p.size, 0)
export const missingCells = table('missing').reduce((sum, row) => sum + num(row, 'missing rows'), 0)

export const heatFields = (keys: string[]) => keys.map(key => ({ short: fields[key].heat, full: fields[key].label }))

// The saved frequency table lists every binary missingness pattern. Its weighted
// contingency table recovers exact phi coefficients with no pixel inference.
export const coMissing = nullable.map(a => nullable.map(b => {
  const marginal = (key: string) => patterns.reduce((sum, p) => sum + (p.fields.includes(key) ? p.size : 0), 0)
  const left = marginal(a)
  const right = marginal(b)
  const both = patterns.reduce((sum, p) => sum + (p.fields.includes(a) && p.fields.includes(b) ? p.size : 0), 0)
  const denom = Math.sqrt(left * (developmentCount - left) * right * (developmentCount - right))
  return denom ? (both * developmentCount - left * right) / denom : null
}))

export const namedOptions = (names: string[]) => names.map(value => ({ value, label: value }))
export const fieldOptions = (keys: string[]) => keys.map(value => ({ value, label: fields[value].label }))

export const categoryColor: Record<string, string> = {
  Bronze: colors.ochre, 'Expanded Bronze': colors.sand, Silver: colors.blue, Gold: colors.gold,
  Platinum: colors.plum, Catastrophic: colors.clay, user: colors.clay, non_user: colors.blue,
  no_preference: colors.sage, HMO: colors.forest, PPO: colors.ochre, EPO: colors.blue, POS: colors.plum,
}

export function missingKind(field: string, blanks: string[]) {
  if (!blanks.includes(field)) return 'Observed'
  const separate = blanks.includes('DeductibleUSD')
  if (field === 'DeductibleUSD' || (!separate && ['MedicalDeductibleUSD', 'DrugDeductibleUSD'].includes(field))) {
    return 'Structural'
  }
  return 'Applicable unknown'
}
