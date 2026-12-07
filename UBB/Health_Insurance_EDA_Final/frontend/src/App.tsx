import { lazy, Suspense, useEffect, useState } from 'react'
import { ArrowUpRight, ChartNoAxesCombined, Database, ShieldPlus, SlidersHorizontal } from 'lucide-react'
import { Calculator } from './Calculator'

const EdaPage = lazy(() => import('./eda/EdaPage'))

const questions = [
  ['How is my premium estimated?', 'The trained LightGBM model estimates a monthly premium from the age band, location, tobacco rate and plan details you select. The Full model uses additional plan features.'],
  ['Where do the rates come from?', 'The project uses the 2026 U.S. Marketplace Public Use Files from the Centers for Medicare & Medicaid Services (CMS). The published-rate lookup uses the project’s individual medical rate catalogue.'],
  ['Is this an actual insurance quote?', 'The calculator gives you a planning estimate. You can check an insurer or the Marketplace for a current quote and your eligibility.'],
  ['Why do age and location matter?', 'Marketplace rate tables group people by published age bands and geographic rating areas. Available plans and published premiums can differ across these groups.'],
  ['Does the estimate include subsidies?', 'All amounts are before subsidies or premium tax credits. They describe individual Marketplace coverage in U.S. dollars.'],
  ['What if my profile is unsupported?', 'The calculator offers combinations present in the project data. Try an available profile, or use the published-rate lookup if you have a supported CMS Plan ID.'],
]

const steps = [
  { Icon: Database, title: 'Real insurance data.', detail: 'Built on official 2026 CMS Marketplace rates and plan attributes.' },
  { Icon: SlidersHorizontal, title: 'A model trained on those rates.', detail: 'Choose a supported profile and the fitted LightGBM model estimates a monthly premium.' },
  { Icon: ChartNoAxesCombined, title: 'A range you can plan around.', detail: 'See monthly and annualized amounts with an estimated range when available.' },
]

function Brand({ home = '' }: { home?: string }) {
  return <a className="brand" href={`${home}#top`} aria-label="Shield home">
    <span className="brand-mark"><ShieldPlus size={18} strokeWidth={1.6} aria-hidden="true" /></span>
    <span>Shield</span>
  </a>
}

function EstimateLink({ children = 'Estimate my premium', small = false, home = '' }: { children?: string; small?: boolean; home?: string }) {
  return <a className={small ? 'button button-small' : 'button'} href={`${home}#estimate`}>
    {children}<ArrowUpRight size={15} strokeWidth={1.7} aria-hidden="true" />
  </a>
}

function FAQ() {
  const [open, setOpen] = useState<number | null>(0)
  return <section className="shell editorial-split faq" id="faq" aria-labelledby="faq-title" data-reveal>
    <h2 id="faq-title">FAQ</h2>
    <div className="faq-list">
      {questions.map(([question, answer], index) => {
        const expanded = open === index
        return <div className="faq-item" key={question}>
          <h3><button id={`question-${index}`} aria-expanded={expanded} aria-controls={`answer-${index}`} onClick={() => setOpen(expanded ? null : index)}>
            <span>{question}</span><span className="plus" aria-hidden="true" />
          </button></h3>
          <div id={`answer-${index}`} className="faq-answer" aria-hidden={!expanded}>
            <div><p>{answer}</p></div>
          </div>
        </div>
      })}
    </div>
  </section>
}

export function App() {
  const eda = ['/eda', '/eda/'].includes(window.location.pathname)
  const home = eda ? '/' : ''

  useEffect(() => {
    if (eda || typeof IntersectionObserver === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.add('entered')
        observer.unobserve(entry.target)
      }
    }, { threshold: 0.18 })
    document.querySelectorAll('[data-reveal]').forEach(node => observer.observe(node))
    return () => observer.disconnect()
  }, [eda])

  return <>
    <a href="#main" className="skip-link">Skip to content</a>
    <header id="top">
      <nav className="shell navigation" aria-label="Main navigation">
        <Brand home={home} />
        <div className="nav-links">
          <a href={`${home}#how`}>How it works</a>
          <a href="/eda" className="nav-eda" aria-current={eda ? 'page' : undefined}>Detailed EDA</a>
          <EstimateLink small home={home}>Estimate premium</EstimateLink>
        </div>
      </nav>
    </header>
    {eda ? <Suspense fallback={<main id="main" className="shell" aria-busy="true"><p role="status">Loading research canvas…</p></main>}>
      <EdaPage />
    </Suspense> : <main id="main">
      <section className="shell hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="hero-label">Health Insurance Intelligence</p>
          <h1 id="hero-title">
            <span>Know your premium.</span>
            <span>Plan with <em>confidence.</em></span>
          </h1>
          <p className="hero-summary">Explore what health insurance could cost you. Real insurance data, intelligent estimates, and a little more clarity.</p>
          <EstimateLink />
          <p className="hero-note">2026 U.S. Marketplace <span aria-hidden="true">·</span> Official CMS data</p>
        </div>
        <img
          className="hero-illustration"
          src="/images/hero-illustration.webp"
          width="682"
          height="554"
          alt="Amber watercolor and ink illustration of two people reviewing paperwork across a table."
          fetchPriority="high"
        />
      </section>
      <Calculator />
      <section className="how-band" id="how" aria-labelledby="how-title">
        <div className="shell editorial-split how" data-reveal>
          <h2 id="how-title">Your details.<br />A <em>clearer estimate.</em></h2>
          <div className="steps">
            {steps.map(({ Icon, title, detail }) => <div className="step" key={title}>
              <Icon aria-hidden="true" size={25} strokeWidth={1.35} />
              <div><h3>{title}</h3><p>{detail}</p></div>
            </div>)}
          </div>
        </div>
      </section>
      <FAQ />
      <section className="shell closing" aria-labelledby="closing-title" data-reveal>
        <div className="closing-divider" aria-hidden="true"><span /></div>
        <h2 id="closing-title">Clarity for <em>what comes next.</em></h2>
        <p>Explore your premium before you choose a plan.</p>
        <EstimateLink />
      </section>
    </main>}
    <footer className="footer">
      <div className="shell">
        <div className="footer-main">
          <div><Brand home={home} /><p>Health insurance intelligence for the<br className="footer-break" /> 2026 U.S. Marketplace.</p></div>
          <div><h2>Explore</h2><a href={`${home}#estimate`}>Premium calculator</a><a href={`${home}#how`}>How it works</a><a href={`${home}#faq`}>FAQ</a></div>
          <div><h2>Project</h2><a href="https://www.cms.gov/marketplace/resources/data/public-use-files">CMS Public Use Files</a><span>IT462 EDA · Dhirubhai Ambani University</span></div>
        </div>
        <div className="footer-bottom"><span>© 2026 Shield</span><span>Academic project · Pre-subsidy premium estimates in USD</span></div>
      </div>
    </footer>
  </>
}
