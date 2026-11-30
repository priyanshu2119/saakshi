import { useEffect, useRef, useState } from 'react';
import {
  ArrowRightIcon,
  CheckIcon,
  MicIcon,
  ShieldCheckIcon,
  VolumeIcon,
} from './Icons';

interface Props {
  onStartConsent: () => void;
}

const CAPABILITIES = [
  {
    id: 'voice',
    num: '01',
    icon: VolumeIcon,
    title: 'Hindi voice-first delivery',
    titleHi: 'हिंदी में बोलकर जानकारी',
    body: 'Key loan facts are read aloud in Hindi via Sarvam TTS or browser speech synthesis. The borrower only listens and speaks — nothing asks them to read.',
    meta: 'Works offline with browser fallbacks',
  },
  {
    id: 'rubric',
    num: '02',
    icon: CheckIcon,
    title: 'Deterministic teach-back rubric',
    titleHi: 'तथ्यों की सटीक जाँच',
    body: 'Borrower explanations are checked against seeded loan facts (interest rate, principal, EMI, and tenure) using inspectable rules with no LLM guesswork.',
    meta: '64 rubric & Hindi number tests',
  },
  {
    id: 'witness',
    num: '03',
    icon: MicIcon,
    title: 'Human witness gate',
    titleHi: 'गवाह की निगरानी',
    body: 'If any critical fact is missing or contradicted, the flow halts and alerts an independent witness to re-explain, record an override, or stop.',
    meta: '15s assent · 30s teach-back caps',
  },
  {
    id: 'capsule',
    num: '04',
    icon: ShieldCheckIcon,
    title: 'Tamper-evident capsule',
    titleHi: 'छेड़छाड़-रोधी प्रमाण',
    body: 'Audio, video, transcript, SHA-256 hash chain, and an Ed25519 signature seal locally into a .zip with a Section 63(4)(c) BSA 2023 certificate.',
    meta: 'Zero server upload required',
  },
];

const PROCESS_STEPS = [
  {
    step: '01',
    title: 'Case setup & notice',
    titleHi: 'केस विवरण और सूचना',
    badge: 'Reducing-balance EMI',
    detail:
      'Operator enters borrower, witness, and loan parameters (EMI is derived automatically on reducing balance) and reads the pre-consent notice.',
  },
  {
    step: '02',
    title: 'Read aloud & spoken assent',
    titleHi: 'शर्तें सुनना और सहमति',
    badge: 'Hindi TTS · 15s cap',
    detail:
      'Each loan fact is spoken in Hindi, starting with the interest rate. The borrower records spoken assent before proceeding.',
  },
  {
    step: '03',
    title: 'Teach-back & witness gate',
    titleHi: 'समझ की पुष्टि',
    badge: 'Deterministic rubric',
    detail:
      'The borrower explains the loan back in their own words. Missing or contradicted facts require a witness decision before continuing.',
  },
  {
    step: '04',
    title: 'Seal & independent verify',
    titleHi: 'सीलिंग और सत्यापन',
    badge: 'SHA-256 · Ed25519',
    detail:
      'All artifacts are byte-chained with SHA-256, canonicalised with RFC 8785, signed with Ed25519, and verifiable offline at /verify/.',
  },
];

const BOUNDARIES = [
  'Section 63(4)(c) aligned certificate — Part A is filled automatically; Part B must be completed by an expert. Not legal advice.',
  'MOCK Aadhaar and the placeholder thumbprint slot are demo-only and clearly labelled as non-biometric.',
  'Device time and place reflect what the browser reports and are recorded with that disclosure.',
  'Stored audio and video are sensitive personal data — use consenting participants only.',
];

export function LandingSections({ onStartConsent }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [activeStep, setActiveStep] = useState(0);

  /* Scroll-triggered reveal for editorial sections */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const targets = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (!('IntersectionObserver' in window)) {
      targets.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    );

    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const currentStage = PROCESS_STEPS[activeStep] ?? PROCESS_STEPS[0]!;

  return (
    <div ref={rootRef} className="landing-sections">
      {/* ── 01. WHAT WE DO ────────────────────────────────────────────── */}
      <section
        id="what-we-do"
        className="landing-section ed-reveal"
        data-reveal
        aria-labelledby="heading-what-we-do"
      >
        <div className="ed-section-head">
          <span className="ed-index">01 / WHAT WE DO</span>
          <h2 id="heading-what-we-do" className="ed-title">
            COMPREHENSION PROOF FOR LOW-LITERACY BORROWERS.
          </h2>
          <p className="ed-lead">
            Paper signatures prove ink touched a page, not that a borrower understood the interest
            rate or monthly instalment. SAAKSHI captures spoken understanding and seals the
            evidence locally.
          </p>
        </div>

        <div className="ed-bento-grid">
          {CAPABILITIES.map((item) => {
            const Icon = item.icon;
            return (
              <article key={item.id} className="ed-card">
                <div className="ed-card-top">
                  <span className="ed-card-num">{item.num}</span>
                  <span className="ed-card-meta">{item.meta}</span>
                </div>
                <div className="ed-card-heading">
                  <span className="bento-icon" aria-hidden="true">
                    <Icon size={18} />
                  </span>
                  <div>
                    <h3 className="bento-title">{item.title}</h3>
                    <span className="bento-title-hi" lang="hi">
                      {item.titleHi}
                    </span>
                  </div>
                </div>
                <p className="bento-body">{item.body}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* ── 02. CONSENT PROCESS (interactive 4-stage showcase) ────────── */}
      <section
        id="process"
        className="landing-section ed-reveal"
        data-reveal
        aria-labelledby="heading-process"
      >
        <div className="ed-section-head">
          <span className="ed-index">02 / CONSENT PROCESS</span>
          <h2 id="heading-process" className="ed-title">
            FOUR STAGES FROM SPOKEN TERMS TO SEALED PROOF.
          </h2>
          <p className="ed-lead">
            Backed by a 15-state consent machine where illegal transitions are unreachable and
            every recording stays on the device until sealed.
          </p>
        </div>

        <div className="ed-process-shell">
          <div className="ed-process-tabs" role="tablist" aria-label="Consent stages">
            {PROCESS_STEPS.map((item, idx) => {
              const isActive = idx === activeStep;
              return (
                <button
                  key={item.step}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={isActive ? 'ed-process-tab is-active' : 'ed-process-tab'}
                  onClick={() => setActiveStep(idx)}
                >
                  <span className="ed-tab-num">{item.step}</span>
                  <span className="ed-tab-title">{item.title}</span>
                  <span className="ed-tab-hi" lang="hi">
                    {item.titleHi}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="ed-process-stage" role="tabpanel">
            <div className="ed-stage-meta">
              <span className="ed-stage-step">STAGE {currentStage.step} / 04</span>
              <span className="ed-stage-badge">{currentStage.badge}</span>
            </div>
            <h3 className="ed-stage-title">{currentStage.title}</h3>
            <p className="ed-stage-hi" lang="hi">
              {currentStage.titleHi}
            </p>
            <p className="ed-stage-detail">{currentStage.detail}</p>
            <div className="ed-stage-bar" aria-hidden="true">
              <div
                className="ed-stage-fill"
                style={{ width: `${((activeStep + 1) / PROCESS_STEPS.length) * 100}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* ── 03. WHO WE ARE & BOUNDARIES ──────────────────────────────── */}
      <section
        id="who-we-are"
        className="landing-section ed-reveal"
        data-reveal
        aria-labelledby="heading-who-we-are"
      >
        <div className="who-grid">
          <div className="who-copy">
            <span className="ed-index">03 / WHO WE ARE</span>
            <h2 id="heading-who-we-are" className="ed-title">
              FIELD-GRADE CONSENT INFRASTRUCTURE.
            </h2>
            <p className="ed-lead">
              SAAKSHI (साक्षी — Witness) is an open, zero-key-start consent capsule designed for
              low-connectivity field environments. It runs in the browser with no external
              dependencies required to start, check, or verify a record.
            </p>
            <p className="ed-lead">
              Built with voice-first ergonomics so operators can dictate Hindi and Hinglish fields
              rapidly while keeping every cryptographic check inspectable offline.
            </p>
          </div>

          <aside className="ed-ledger" aria-label="Plainly stated limitations">
            <div className="ed-ledger-head">
              <span className="status-dot dot-accent" aria-hidden="true" />
              <span className="ed-ledger-title">PLAINLY STATED BOUNDARIES</span>
            </div>
            <ol className="ed-ledger-list">
              {BOUNDARIES.map((line, i) => (
                <li key={line}>
                  <span className="ed-ledger-num">0{i + 1}</span>
                  <span>{line}</span>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      </section>

      {/* ── 04. DARK CLOSING CTA BAND ─────────────────────────────────── */}
      <section className="ed-cta-band ed-reveal" data-reveal aria-label="Start or verify">
        <div className="ed-cta-copy">
          <span className="ed-cta-eyebrow">OFFLINE · SECTION 63(4)(c) · ED25519</span>
          <h2 className="ed-cta-title">PROVE UNDERSTANDING. SEAL OFFLINE.</h2>
          <p className="ed-cta-sub">
            Start a new bilingual session on this device, or open the offline verifier to inspect an
            existing .zip capsule.
          </p>
        </div>
        <div className="ed-cta-actions">
          <button type="button" className="pd-cta" onClick={onStartConsent}>
            <MicIcon size={17} />
            <span>
              <span className="pd-cta-hi" lang="hi">नई सहमति शुरू करें</span>
              <span className="pd-cta-en">Start new consent</span>
            </span>
          </button>
          <a href="/verify/" className="ed-cta-verify">
            <span>Verify a capsule</span>
            <ArrowRightIcon size={16} />
          </a>
        </div>
      </section>
    </div>
  );
}
