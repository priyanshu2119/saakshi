import { useState } from 'react';
import { CheckIcon, ShieldCheckIcon } from './Icons';

export interface HeroReadinessProps {
  tts: 'Sarvam' | 'Browser' | 'Off';
  asr: 'Auto' | 'Witness';
  isSecure: boolean;
  persistence: 'granted' | 'denied' | 'unsupported' | string;
  version: string | null;
  loading: boolean;
}

type PreviewTab = 'teachback' | 'seal';

const SAMPLE_FACTS = [
  { id: 'interest_rate', labelHi: 'ब्याज दर', value: '24% p.a.', status: 'Present' },
  { id: 'loan_amount', labelHi: 'लोन राशि', value: '₹50,000', status: 'Present' },
  { id: 'monthly_instalment', labelHi: 'मासिक किस्त', value: '₹2,644', status: 'Present' },
  { id: 'tenure', labelHi: 'अवधि', value: '24 months', status: 'Present' },
];

export function HeroPreview({
  tts,
  asr,
  isSecure,
  persistence,
  version,
  loading,
}: HeroReadinessProps) {
  const [tab, setTab] = useState<PreviewTab>('teachback');

  const ttsDot = tts === 'Sarvam' ? 'dot-ok' : tts === 'Browser' ? 'dot-accent' : 'dot-warn';
  const asrDot = asr === 'Auto' ? 'dot-ok' : 'dot-warn';
  const secureDot = isSecure ? 'dot-ok' : 'dot-bad';
  const storageLabel =
    persistence === 'granted' ? 'Persistent' : persistence === 'denied' ? 'Best-effort' : 'Unknown';

  return (
    <div className="hero-preview" aria-label="Product preview and field readiness">
      <div className="preview-bar">
        <div className="preview-readiness" aria-label="System status">
          <span className="readiness-item">
            <span className={`status-dot ${ttsDot}`} aria-hidden="true" />
            <span className="readiness-label">Voice</span>
            <span className="readiness-val">{tts}</span>
          </span>
          <span className="readiness-item">
            <span className={`status-dot ${asrDot}`} aria-hidden="true" />
            <span className="readiness-label">Check</span>
            <span className="readiness-val">{asr}</span>
          </span>
          <span className="readiness-item">
            <span className={`status-dot ${secureDot}`} aria-hidden="true" />
            <span className="readiness-label">Secure</span>
            <span className="readiness-val">{isSecure ? 'Yes' : 'No'}</span>
          </span>
          <span className="readiness-item">
            <span className="readiness-label">Storage</span>
            <span className="readiness-val">{storageLabel}</span>
          </span>
        </div>

        <span className="preview-version">
          {loading ? 'Checking…' : version ? `v${version}` : 'Offline'}
        </span>
      </div>

      <div className="preview-tabs" role="tablist" aria-label="Sample consent capsule views">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'teachback'}
          className={`preview-tab ${tab === 'teachback' ? 'preview-tab-active' : ''}`}
          onClick={() => setTab('teachback')}
        >
          <CheckIcon size={15} />
          <span>Teach-back check</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'seal'}
          className={`preview-tab ${tab === 'seal' ? 'preview-tab-active' : ''}`}
          onClick={() => setTab('seal')}
        >
          <ShieldCheckIcon size={15} />
          <span>Sealed receipt</span>
        </button>
      </div>

      {tab === 'teachback' ? (
        <div className="preview-panel" key="teachback" role="tabpanel">
          <div className="preview-quote">
            <span className="preview-quote-label">Sample borrower teach-back</span>
            <p className="preview-quote-hi" lang="hi">
              “ब्याज चौबीस प्रतिशत है, पचास हज़ार का लोन है और हर महीने दो हज़ार छह सौ चौवालीस रुपये किस्त है, चौबीस महीने तक।”
            </p>
          </div>

          <ul className="preview-facts">
            {SAMPLE_FACTS.map((fact) => (
              <li key={fact.id} className="preview-fact-row">
                <span className="preview-fact-hi" lang="hi">
                  {fact.labelHi}
                </span>
                <span className="preview-fact-val">{fact.value}</span>
                <span className="preview-fact-status">
                  <span className="status-dot dot-ok" aria-hidden="true" />
                  {fact.status}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="preview-panel" key="seal" role="tabpanel">
          <div className="preview-seal-head">
            <span className="preview-seal-badge">
              <span className="status-dot dot-ok" aria-hidden="true" />
              Capsule verified
            </span>
            <span className="preview-seal-meta">6 artifacts · 0 tampered</span>
          </div>

          <dl className="preview-receipt">
            <div>
              <dt>SHA-256 chain root</dt>
              <dd className="mono">4899a517e3c80d4b92a1f06e74c28d9a…</dd>
            </div>
            <div>
              <dt>Manifest signature</dt>
              <dd className="mono">Ed25519 · device keypair</dd>
            </div>
            <div>
              <dt>Certificate</dt>
              <dd>Section 63(4)(c) BSA 2023</dd>
            </div>
            <div>
              <dt>Network required</dt>
              <dd>None (offline verifiable)</dd>
            </div>
          </dl>
        </div>
      )}
    </div>
  );
}
