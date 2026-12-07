import { useEffect, type ReactNode } from 'react'
import { ArrowDown, ArrowRight, ArrowUp, ArrowUpRight } from 'lucide-react'
import { Ablation, Features, Hypotheses, InputTradeoff, Leaderboard, Learning, MatchedEffects, Permutation, SegmentErrors, TestIntervals, TestModels } from './Experiments'
import { Association, BranchLinks, Catalogue, CategoricalImputation, Categories, CoMissing, Distribution, Imputation, ImputationTreatment, Information, MissingDesign, MissingField, MissingPatterns, OutlierFlags, Partitions, Sampling, StateMetal, TargetTreatment } from './Exploration'
import { count } from './charts'
import { developmentCount, missingCells } from './data'
import { EvidenceShelf, FigureInventory, figures } from './evidence'
import evidence from './evidence.json'
import './eda.css'

const chapters = [
  { id: 'sampling', label: 'Data & sampling' },
  { id: 'missing', label: 'Missingness' },
  { id: 'imputation', label: 'Imputation' },
  { id: 'outliers', label: 'Outliers' },
  { id: 'relationships', label: 'Relationships' },
  { id: 'inference', label: 'Inference' },
  { id: 'features', label: 'Features' },
  { id: 'models', label: 'Models' },
  { id: 'evaluation', label: 'Evaluation' },
  { id: 'prediction', label: 'Prediction' },
]

function FlowConnector({ converge = false, balanced = false }: { converge?: boolean; balanced?: boolean }) {
  const left = balanced ? 250 : 207
  const right = balanced ? 750 : 713
  return <div className={`eda-connector ${converge ? 'eda-connector-converge' : ''}`} aria-hidden="true">
    <svg viewBox="0 0 1000 49" preserveAspectRatio="none">
      <path d={`M500,0 V12 Q500,24 485,24 H${left + 17} Q${left},24 ${left},38 V46`} />
      <path d={`M500,12 Q500,24 515,24 H${right - 17} Q${right},24 ${right},38 V46`} className="eda-connector-alt" />
      <circle cx="500" cy="14" r="2.5" />
      <circle cx={left} cy="46" r="2.5" />
      <circle cx={right} cy="46" r="2.5" />
    </svg>
  </div>
}

function Phase({ id, title, prompt, children, highlighted, decision, balanced = false, comparisons }: {
  id: string; title: string; prompt: string; children: ReactNode
  highlighted: number[]; decision: string; balanced?: boolean; comparisons?: ReactNode
}) {
  const i = chapters.findIndex(item => item.id === id)
  const next = chapters[i + 1]
  return <section id={id} className={`eda-phase ${balanced ? 'eda-phase-balanced' : ''}`} aria-labelledby={`${id}-heading`}>
    <header className="eda-phase-heading">
      <p className="eda-kicker">{chapters[i].label}</p>
      <h2 id={`${id}-heading`}>{title}</h2>
      <p>{prompt}</p>
    </header>
    {comparisons}
    <FlowConnector balanced={balanced} />
    <div className="eda-phase-grid">{children}</div>
    <EvidenceShelf phase={id} highlighted={highlighted} />
    <FlowConnector converge balanced={balanced} />
    <div className="eda-decision">
      <div><p className="eda-kicker">Decision</p><p>{decision}</p></div>
      {next && <a href={`#${next.id}`} aria-label={`Continue to ${next.label}`}><ArrowDown size={18} aria-hidden="true" /></a>}
    </div>
    <div className="eda-spine" aria-hidden="true" />
  </section>
}

function Prediction() {
  return <section className="eda-prediction" id="prediction" aria-labelledby="prediction-heading">
    <p className="eda-kicker">Prediction pipeline</p>
    <h2 id="prediction-heading">From a profile to a <em>premium.</em></h2>
    <div className="eda-pipeline">
      <ol className="eda-pipeline-entry">
        {['User profile', 'Validate inputs', 'Check catalogue support'].map(node => <li key={node}>{node}</li>)}
      </ol>
      <FlowConnector balanced />
      <div className="eda-pipeline-paths">
        <div><h3>Model estimate</h3><p>Preprocess inputs <ArrowRight size={14} aria-hidden="true" /> Full or Reduced LightGBM <ArrowRight size={14} aria-hidden="true" /> Monthly estimate and calibrated interval</p></div>
        <div><h3>Published-rate lookup</h3><p>Match CMS plan, rating area, age, effective date and tobacco schedule <ArrowRight size={14} aria-hidden="true" /> Filed monthly rate</p></div>
      </div>
    </div>
    <p className="eda-scope">The research uses 2026 U.S. CMS Marketplace individual medical rates. Premiums are pre-subsidy amounts in USD.</p>
    <a href="/#estimate" className="button">Open premium calculator <ArrowUpRight size={16} aria-hidden="true" /></a>
  </section>
}

export default function EdaPage() {
  useEffect(() => {
    const original = document.title
    document.title = 'Detailed EDA · Shield'
    const anchor = window.location.hash.slice(1)
    if (anchor) document.getElementById(anchor)?.scrollIntoView({ behavior: 'instant' })
    return () => { document.title = original }
  }, [])

  return <main id="main" className="eda-page">
    <div className="eda-shell">
      <section className="eda-hero" aria-labelledby="eda-title">
        <div className="eda-hero-copy">
          <p className="eda-kicker eda-edition"><i aria-hidden="true" /> Research canvas <span>2026 CMS Marketplace</span></p>
          <h1 id="eda-title">The anatomy of<br className="eda-hero-break" /> a <em>premium.</em></h1>
          <p>Follow the evidence from published insurance rates to the two LightGBM estimates in Shield.</p>
          <div className="eda-hero-actions">
            <a className="button" href="#missing">Explore missingness <ArrowDown size={15} aria-hidden="true" /></a>
            <a href="#sampling" className="eda-text-link">Start with the data <ArrowUpRight size={15} aria-hidden="true" /></a>
          </div>
        </div>
        <CoMissing compact />
      </section>
      <dl className="eda-overview">
        <div><dt>Normalized catalogue</dt><dd>{count(evidence.catalogue.normalized)}</dd><small>Published monthly rates</small></div>
        <div><dt>Development data</dt><dd>{count(developmentCount)}</dd><small>Training and validation rates</small></div>
        <div><dt>Missing cells</dt><dd>{count(missingCells)}</dd><small>Across four nullable fields</small></div>
        <div><dt>Notebook evidence</dt><dd>{figures.length}</dd><small>Audited figures</small></div>
      </dl>
      <nav className="eda-index" aria-label="Research sections">
        {chapters.map(chapter => <a key={chapter.id} href={`#${chapter.id}`}>{chapter.label}</a>)}
      </nav>
      <div className="eda-canvas">
        <Phase id="sampling" title="Build the rate catalogue." prompt="How do we preserve the complete price curve for each plan?"
          highlighted={[0, 1]} decision="Use the 308,703-rate whole-plan sample. Hold calibration and test plans apart from model development.">
          <Catalogue /><Sampling /><Partitions />
        </Phase>
        <Phase id="missing" title="Read the blanks." prompt="Which fields are structurally absent, and which should have had a value?"
          highlighted={[2, 3, 6]} decision="Keep structural blanks and applicable unknowns distinct. The out-of-pocket maximum is complete in the development data."
          comparisons={<BranchLinks items={[
            { target: 'missing-field', title: 'Field-level evidence', selected: true },
            { target: 'missing-patterns', title: 'Recurring patterns' },
            { target: 'design-missing', title: 'Plan design' },
          ]} />}>
          <CoMissing /><MissingField /><MissingPatterns /><MissingDesign />
        </Phase>
        <Phase id="imputation" title="Test what can be recovered." prompt="Mask known plan attributes to measure the error each method introduces."
          highlighted={[3, 4, 5]} decision="Keep the original values for native-missing tree models. Use a separate EDA-only actuarial-value field filled by metal-level median."
          comparisons={<BranchLinks items={[
            { target: 'imputation-results', title: 'Numerical reconstruction' },
            { target: 'categorical-reconstruction', title: 'Categorical reconstruction' },
            { target: 'imputation-treatment', title: 'Documented treatment', selected: true },
          ]} />}>
          <CategoricalImputation /><Imputation /><div className="eda-wide"><ImputationTreatment /></div>
        </Phase>
        <Phase id="outliers" title="Keep the valid extremes." prompt="How do detection rules and target transformations affect the premium tails?"
          highlighted={[0, 1, 4, 5, 6, 7]} decision="Retain all verified premiums. Statistical flags mark unusual rates for inspection.">
          <OutlierFlags /><TargetTreatment />
        </Phase>
        <Phase id="relationships" title="Find the shape of the rates." prompt="Explore distributions, premium relationships and how rating factors interact."
          highlighted={[0, 4, 6, 11, 13]} decision="Carry age, geography, tobacco and benefit design into grouped feature comparisons.">
          <Categories /><Distribution /><Association /><StateMetal /><div className="eda-wide"><Information /></div>
        </Phase>
        <Phase id="inference" title="Measure the differences." prompt="How large are the effects when rates or issuer reference plans are comparable?"
          highlighted={[1]} decision="Report effect sizes, bootstrap intervals and adjusted tests together." balanced>
          <MatchedEffects /><Hypotheses />
        </Phase>
        <Phase id="features" title="Put the inputs to work." prompt="Which features earn their place, and what does the user supply?"
          highlighted={[]} decision="Keep the 18-input reference champion and the 8-input estimator for the different profile support and input effort they offer.">
          <Features /><InputTradeoff /><Ablation /><Permutation />
        </Phase>
        <Phase id="models" title="Compare learning algorithms." prompt="Rank regressors against the same held-out validation plans."
          highlighted={[]} decision="Freeze both LightGBM configurations before evaluating the unseen-plan test set."
          comparisons={<BranchLinks items={[
            { target: 'model-rank', title: 'Validation leaderboard', selected: true },
            { target: 'learning-curves', title: 'Learning curves' },
          ]} />}>
          <Learning /><Leaderboard />
        </Phase>
        <Phase id="evaluation" title="Evaluate on unseen plans." prompt="What do test errors, profile support and interval coverage look like after freezing the models?"
          highlighted={[0, 1]} decision="Serve an estimate when the catalogue supports the inputs. Report observed coverage alongside the nominal interval target.">
          <TestIntervals /><TestModels /><div className="eda-wide"><SegmentErrors /></div>
        </Phase>
        <Prediction />
      </div>
      <div className="eda-provenance">
        <FigureInventory />
        <a href="#top" className="eda-text-link">Back to top <ArrowUp size={15} aria-hidden="true" /></a>
      </div>
    </div>
  </main>
}
