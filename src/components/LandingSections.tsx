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
    icon: VolumeIcon,
    title: 'Hindi voice-first delivery',
    titleHi: 'हिंदी में बोलकर जानकारी',
    body: 'Key loan facts are read aloud in Hindi via Sarvam TTS or browser speech synthesis. The borrower only listens and speaks — nothing asks them to read.',
    meta: 'Works offline with browser fallbacks',
  },
  {
    id: 'rubric',
    icon: CheckIcon,
    title: 'Deterministic teach-back rubric',
    titleHi: 'तथ्यों की सटीक जाँच',
    body: 'Borrower explanations are checked against seeded loan facts (interest rate, principal, EMI, and tenure) using inspectable rules with no LLM guesswork.',
    meta: '64 rubric & Hindi number tests',
  },
  {
    id: 'witness',
    icon: MicIcon,
    title: 'Human witness gate',
    titleHi: 'गवाह की निगरानी',
    body: 'If any critical fact is missing or contradicted, the flow halts and alerts an independent witness to re-explain, record an override, or stop.',
    meta: '15s assent · 30s teach-back caps',
  },
  {
    id: 'capsule',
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
    detail:
      'Operator enters borrower, witness, and loan parameters (EMI is derived automatically on reducing balance) and reads the pre-consent notice.',
  },
  {
    step: '02',
    title: 'Read aloud & spoken assent',
    titleHi: 'शर्तें सुनना और सहमति',
    detail:
      'Each loan fact is spoken in Hindi, starting with the interest rate. The borrower records spoken assent before proceeding.',
  },
  {
    step: '03',
    title: 'Teach-back & witness gate',
    titleHi: 'समझ की पुष्टि',
    detail:
      'The borrower explains the loan back in their own words. Missing or contradicted facts require a witness decision before continuing.',
  },
  {
    step: '04',
    title: 'Seal & independent verify',
    titleHi: 'सीलिंग और सत्यापन',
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
  return (
    <div className="landing-sections">
      {/* What we do */}
      <section id="what-we-do" className="landing-section" aria-labelledby="heading-what-we-do">
        <div className="section-head">
          <span className="section-eyebrow">What we do</span>
          <h2 id="heading-what-we-do" className="section-title">
            Comprehension proof for low-literacy borrowers
          </h2>
          <p className="section-lead">
            Paper signatures prove ink touched a page, not that a borrower understood the interest
            rate or monthly instalment. SAAKSHI captures spoken understanding and seals the
            evidence locally.
          </p>
        </div>

        <div className="bento-grid">
          {CAPABILITIES.map((item) => {
            const Icon = item.icon;
            return (
              <article key={item.id} className="bento-card">
                <div className="bento-top">
                  <span className="bento-icon">
                    <Icon size={18} />
                  </span>
                  <span className="bento-meta">{item.meta}</span>
                </div>
                <h3 className="bento-title">
                  {item.title}
                  <span className="bento-title-hi" lang="hi">
                    {item.titleHi}
                  </span>
                </h3>
                <p className="bento-body">{item.body}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Process */}
      <section id="process" className="landing-section" aria-labelledby="heading-process">
        <div className="section-head">
          <span className="section-eyebrow">Consent process</span>
          <h2 id="heading-process" className="section-title">
            Four stages from spoken terms to sealed proof
          </h2>
          <p className="section-lead">
            Backed by a 15-state consent machine where illegal transitions are unreachable and
            every recording stays on the device until sealed.
          </p>
        </div>

        <ol className="process-grid">
          {PROCESS_STEPS.map((item) => (
            <li key={item.step} className="process-card">
              <div className="process-head">
                <span className="process-num">{item.step}</span>
                <span className="process-hi" lang="hi">
                  {item.titleHi}
                </span>
              </div>
              <h3 className="process-title">{item.title}</h3>
              <p className="process-detail">{item.detail}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Who we are */}
      <section id="who-we-are" className="landing-section" aria-labelledby="heading-who-we-are">
        <div className="who-grid">
          <div className="who-copy">
            <span className="section-eyebrow">Who we are</span>
            <h2 id="heading-who-we-are" className="section-title">
              Field-grade consent infrastructure built for transparency
            </h2>
            <p className="section-lead">
              SAAKSHI (साक्षी — Witness) is an open, zero-key-start consent capsule designed for
              low-connectivity field environments. It runs in the browser with no external
              dependencies required to start, check, or verify a record.
            </p>
            <p className="section-lead">
              Built with voice-first ergonomics so operators can dictate Hindi and Hinglish fields
              rapidly while keeping every cryptographic check inspectable offline.
            </p>
          </div>

          <aside className="boundaries-card" aria-label="Plainly stated limitations">
            <div className="boundaries-head">
              <span className="status-dot dot-accent" aria-hidden="true" />
              <span className="boundaries-title">Plainly stated boundaries</span>
            </div>
            <ul className="boundaries-list">
              {BOUNDARIES.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </aside>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="cta-band" aria-label="Start or verify">
        <div className="cta-band-copy">
          <h2 className="cta-band-title">Ready to record or verify a consent capsule</h2>
          <p className="cta-band-sub">
            Start a new bilingual session on this device, or open the offline verifier to inspect an
            existing .zip capsule.
          </p>
        </div>
        <div className="cta-band-actions">
          <button type="button" className="btn-primary btn-hero" onClick={onStartConsent}>
            <span>Start new consent</span>
            <ArrowRightIcon size={16} />
          </button>
          <a href="/verify/" className="btn-secondary btn-hero">
            Verify a capsule
          </a>
        </div>
      </section>
    </div>
  );
}
