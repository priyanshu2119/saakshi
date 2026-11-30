import { t } from '../i18n';
import type { ConsentState } from '../state/machine';
import { CheckIcon } from './Icons';

type LabelKey = Parameters<typeof t>[0];

/** Ordered steps of the consent flow, for the operator-facing progress bar. */
export const FLOW_STEPS: Array<{ match: ConsentState[]; labelKey: LabelKey }> = [
  { match: ['PRECONSENT_NOTICE'], labelKey: 'preconsentNotice' },
  { match: ['READ_ALOUD'], labelKey: 'readAloud' },
  { match: ['ASSENT'], labelKey: 'assent' },
  { match: ['TEACHBACK_OPEN', 'TEACHBACK_PROMPTED'], labelKey: 'teachback' },
  { match: ['CHECKING', 'DECISION'], labelKey: 'checking' },
  { match: ['WITNESS_GATE'], labelKey: 'witnessGate' },
  { match: ['VOLUNTARINESS'], labelKey: 'voluntariness' },
  { match: ['THUMB'], labelKey: 'thumb' },
  { match: ['REVIEW'], labelKey: 'review' },
  { match: ['SEAL'], labelKey: 'seal' },
  { match: ['CERTIFICATE', 'COMPLETE'], labelKey: 'certificate' },
];

interface Props {
  current: ConsentState;
}

export function StepIndicator({ current }: Props) {
  const found = FLOW_STEPS.findIndex((s) => s.match.includes(current));
  const activeIndex = found === -1 ? 0 : found;
  const activeStep = FLOW_STEPS[activeIndex];

  return (
    <nav className="steps" aria-label="Consent progress">
      <div className="steps-meta">
        <span className="steps-current">
          {activeStep ? t(activeStep.labelKey) : ''}
        </span>
        <span className="steps-count">
          {t('step')} {activeIndex + 1} {t('of')} {FLOW_STEPS.length}
        </span>
      </div>

      <div className="steps-track" aria-hidden="true">
        {FLOW_STEPS.map((step, i) => {
          const cls =
            i < activeIndex
              ? 'step-segment step-segment-done'
              : i === activeIndex
                ? 'step-segment step-segment-active'
                : 'step-segment';
          return <div key={step.labelKey} className={cls} />;
        })}
      </div>

      <ol className="steps-list">
        {FLOW_STEPS.map((step, i) => {
          const status = i < activeIndex ? 'done' : i === activeIndex ? 'active' : 'todo';
          return (
            <li key={step.labelKey} className={`step step-${status}`}>
              <span className="step-dot" aria-hidden="true">
                {i < activeIndex ? <CheckIcon size={12} /> : i + 1}
              </span>
              <span className="step-label">{t(step.labelKey)}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
