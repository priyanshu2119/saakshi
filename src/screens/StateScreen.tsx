import { useState, type ReactNode } from 'react';
import { t } from '../i18n';
import type { ConsentContext, ConsentEvent, ConsentOutcome } from '../state/machine';
import type { CaseInfo } from '../state/case';
import { evaluate, allFactsPresent } from '../lib/rubric';
import type { FactResult } from '../lib/rubric/types';
import { SEED_RUBRIC } from '../data/rubricConfig';

interface Props {
  ctx: ConsentContext;
  info: CaseInfo | null;
  dispatch: (event: ConsentEvent) => void;
  onBackToStart: () => void;
}

function outcomeLabel(outcome?: ConsentOutcome): string {
  switch (outcome) {
    case 'CONFIRMED_BY_TEACHBACK':
      return t('outcomeConfirmed');
    case 'CONFIRMED_WITH_WITNESS_OVERRIDE':
      return t('outcomeWitnessOverride');
    case 'NOT_CONFIRMED':
      return t('outcomeNotConfirmed');
    default:
      return '';
  }
}

function statusLabel(status: FactResult['status']): string {
  switch (status) {
    case 'PRESENT':
      return t('present');
    case 'MISSING':
      return t('missing');
    case 'CONTRADICTED':
      return t('contradicted');
    case 'UNCERTAIN':
      return t('uncertain');
    default:
      return status;
  }
}

/**
 * Stub screens for every state after CASE_SETUP.
 * M1 only proves routing and that illegal transitions are unreachable;
 * capture, speech, the rubric and sealing land in later milestones.
 */
export function StateScreen({ ctx, info, dispatch, onBackToStart }: Props) {
  const [ownWords, setOwnWords] = useState(false);
  const [noPrompting, setNoPrompting] = useState(false);
  const [noPressure, setNoPressure] = useState(false);

  // Until speech-to-text lands (M3) the operator types what the person said.
  // The rubric runs on the real text, so this is a genuine check, not a placeholder.
  const [transcript, setTranscript] = useState('');
  const [results, setResults] = useState<FactResult[] | null>(null);

  function runCheck() {
    const evaluated = evaluate(transcript, SEED_RUBRIC);
    setResults(evaluated);
    dispatch({ type: 'COMPLETE_TEACHBACK', allFactsPresent: allFactsPresent(evaluated) });
  }

  let title = '';
  let body: ReactNode = null;
  let actions: ReactNode = null;

  switch (ctx.state) {
    case 'PRECONSENT_NOTICE':
      title = t('preconsentNotice');
      body = (
        <>
          <p className="read-aloud" lang="hi">
            {t('preconsentNoticeText')}
          </p>
          <p className="screen-hint">
            Operator speaks this first, then records the subject's yes or no. Refusal stops the
            flow and writes nothing sealable.
          </p>
        </>
      );
      actions = (
        <>
          <button className="btn-ghost btn-danger" onClick={() => dispatch({ type: 'REFUSE_NOTICE' })}>
            {t('stop')}
          </button>
          <button className="btn-primary btn-compact" onClick={() => dispatch({ type: 'ACCEPT_NOTICE' })}>
            {t('next')}
          </button>
        </>
      );
      break;

    case 'READ_ALOUD':
      title = t('readAloud');
      body = (
        <>
          <ol className="facts-list">
            {(info?.facts ?? []).map((fact) => (
              <li key={fact.id} className="fact-row">
                <span className="fact-label">{fact.label_hi}</span>
                <span className="fact-value">
                  {typeof fact.value === 'number'
                    ? `${fact.value.toLocaleString('en-IN')}${fact.unit === '%' ? '%' : fact.unit === '₹' ? ' ₹' : fact.unit === 'months' ? ' months' : ''}`
                    : 'none'}
                </span>
                <span className="fact-script" lang="hi">
                  {fact.read_aloud_hi}
                </span>
              </li>
            ))}
          </ol>
          <p className="screen-hint">Rate is read first on purpose. TTS arrives in M3.</p>
        </>
      );
      actions = (
        <button className="btn-primary btn-compact" onClick={() => dispatch({ type: 'COMPLETE_READ_ALOUD' })}>
          {t('next')}
        </button>
      );
      break;

    case 'ASSENT':
      title = t('assent');
      body = (
        <p className="read-aloud" lang="hi">
          {t('assentPrompt')}
        </p>
      );
      actions = (
        <>
          <button className="btn-ghost btn-danger" onClick={() => dispatch({ type: 'REFUSE_ASSENT' })}>
            {t('stop')}
          </button>
          <button className="btn-primary btn-compact" onClick={() => dispatch({ type: 'GIVE_ASSENT' })}>
            {t('next')}
          </button>
        </>
      );
      break;

    case 'TEACHBACK_OPEN':
    case 'TEACHBACK_PROMPTED':
      title = t('teachback');
      body = (
        <>
          <p className="read-aloud" lang="hi">
            {t('teachbackPrompt')}
          </p>
          <p className="screen-hint">
            {t('attempt')} {ctx.attempt} / {ctx.maxAttempts}
            {ctx.state === 'TEACHBACK_PROMPTED'
              ? ' — prompted, so this attempt is labelled as prompted'
              : ' — open recall, the facts are deliberately not listed'}
          </p>
          <label className="field">
            <span className="field-label">{t('transcript')}</span>
            <textarea
              lang="hi"
              rows={4}
              autoComplete="off"
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="जैसे: ब्याज चौबीस प्रतिशत है, पचास हज़ार का लोन…"
            />
          </label>
          <p className="screen-hint">
            Audio capture and cloud speech arrive in M2/M3. The transcript below is fed to the
            same deterministic rubric that will run on real audio, so this is a real check.
          </p>
        </>
      );
      actions = (
        <button
          className="btn-primary btn-compact"
          disabled={transcript.trim().length === 0}
          onClick={runCheck}
        >
          {t('checkUnderstanding')}
        </button>
      );
      break;

    case 'CHECKING':
    case 'DECISION':
      title = t('checking');
      body = (
        <>
          <p className={`verdict ${ctx.factsPresent ? 'verdict-ok' : 'verdict-bad'}`}>
            {ctx.factsPresent ? 'All facts PRESENT' : 'At least one fact not PRESENT'}
          </p>
          {results && (
            <ul className="result-list">
              {results.map((result) => {
                const label =
                  info?.facts.find((f) => f.id === result.fact_id)?.label_hi ?? result.fact_id;
                return (
                  <li key={result.fact_id} className={`result-row result-${result.status.toLowerCase()}`}>
                    <span className="result-fact">{label}</span>
                    <span className="result-status">{statusLabel(result.status)}</span>
                    <span className="result-reason">{result.reason}</span>
                    {result.evidence && (
                      <span className="result-evidence" lang="hi">
                        “{result.evidence}”
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="screen-hint">
            No model decided this. Every status comes from the inspectable rules in
            src/lib/rubric, and the engine runs identically offline.
          </p>
        </>
      );
      actions = (
        <button className="btn-primary btn-compact" onClick={() => dispatch({ type: 'DECIDE' })}>
          {t('next')}
        </button>
      );
      break;

    case 'WITNESS_GATE':
      title = t('witnessGate');
      body = (
        <>
          <p className="alert-text" lang="hi">
            {t('witnessAlertMessage')}
          </p>
          <p className="screen-hint">
            {t('attempt')} {ctx.attempt} / {ctx.maxAttempts}.{' '}
            {ctx.attempt >= ctx.maxAttempts
              ? 'Attempt limit reached — only override or stop remain.'
              : 'A witness who is not the operator must choose.'}
          </p>
        </>
      );
      actions = (
        <>
          <button
            className="btn-ghost"
            disabled={ctx.attempt >= ctx.maxAttempts}
            onClick={() => dispatch({ type: 'REEXPLAIN' })}
          >
            {t('reexplain')}
          </button>
          <button className="btn-ghost btn-danger" onClick={() => dispatch({ type: 'STOP' })}>
            {t('stop')}
          </button>
          <button className="btn-primary btn-compact" onClick={() => dispatch({ type: 'WITNESS_OVERRIDE' })}>
            {t('override')}
          </button>
        </>
      );
      break;

    case 'VOLUNTARINESS': {
      title = t('voluntariness');
      const allChecked = ownWords && noPrompting && noPressure;
      body = (
        <>
          <p className="read-aloud" lang="hi">
            {t('voluntarinessPrompt')}
          </p>
          <div className="check-list">
            <label className="check">
              <input type="checkbox" checked={ownWords} onChange={(e) => setOwnWords(e.target.checked)} />
              <span>{t('attestationOwnWords')}</span>
            </label>
            <label className="check">
              <input type="checkbox" checked={noPrompting} onChange={(e) => setNoPrompting(e.target.checked)} />
              <span>{t('attestationNoPrompting')}</span>
            </label>
            <label className="check">
              <input type="checkbox" checked={noPressure} onChange={(e) => setNoPressure(e.target.checked)} />
              <span>{t('attestationNoPressure')}</span>
            </label>
          </div>
          {!allChecked && <p className="screen-hint">All three witness attestations are required.</p>}
        </>
      );
      actions = (
        <button
          className="btn-primary btn-compact"
          disabled={!allChecked}
          onClick={() => dispatch({ type: 'COMPLETE_VOLUNTARINESS' })}
        >
          {t('next')}
        </button>
      );
      break;
    }

    case 'THUMB':
      title = t('thumb');
      body = (
        <>
          <p className="screen-hint">
            Placeholder only — this is not biometric authentication and is labelled as such. Real
            capture lands in M2.
          </p>
          <div className="thumb-slot" aria-hidden="true">
            ✋
          </div>
        </>
      );
      actions = (
        <button className="btn-primary btn-compact" onClick={() => dispatch({ type: 'CAPTURE_THUMB' })}>
          {t('next')}
        </button>
      );
      break;

    case 'REVIEW':
      title = t('review');
      body = (
        <dl className="summary-list">
          <div>
            <dt>{t('subjectName')}</dt>
            <dd>{info?.subject_name || '—'}</dd>
          </div>
          <div>
            <dt>{t('place')}</dt>
            <dd>{info?.place || '—'}</dd>
          </div>
          <div>
            <dt>{t('witnessName')}</dt>
            <dd>{info?.witness.name || '—'}</dd>
          </div>
          <div>
            <dt>{t('attempt')}</dt>
            <dd>
              {ctx.attempt} / {ctx.maxAttempts}
            </dd>
          </div>
          <div>
            <dt>{t('review')}</dt>
            <dd>{outcomeLabel(ctx.outcome) || '—'}</dd>
          </div>
        </dl>
      );
      actions = (
        <button className="btn-primary btn-compact" onClick={() => dispatch({ type: 'REVIEW_COMPLETE' })}>
          {t('next')}
        </button>
      );
      break;

    case 'SEAL':
      title = t('seal');
      body = (
        <p className="screen-hint">
          Hash chain, Ed25519 signature and the capsule zip land in M6. M1 proves the route only —
          no placeholder hashes are shown.
        </p>
      );
      actions = (
        <button className="btn-primary btn-compact" onClick={() => dispatch({ type: 'SEAL_CAPSULE' })}>
          {t('next')}
        </button>
      );
      break;

    case 'CERTIFICATE':
      title = t('certificate');
      body = (
        <p className="screen-hint">
          The Section 63(4)-aligned certificate is generated in M7. Wording will say “aligned with”,
          never “court-ready”.
        </p>
      );
      actions = (
        <button className="btn-primary btn-compact" onClick={() => dispatch({ type: 'GENERATE_CERTIFICATE' })}>
          {t('next')}
        </button>
      );
      break;

    case 'COMPLETE':
      title = t('review');
      body = (
        <p
          className={`verdict ${
            ctx.outcome === 'NOT_CONFIRMED' ? 'verdict-bad' : 'verdict-ok'
          }`}
        >
          {outcomeLabel(ctx.outcome)}
        </p>
      );
      actions = (
        <button className="btn-primary btn-compact" onClick={onBackToStart}>
          {t('back')}
        </button>
      );
      break;

    default:
      title = t('caseSetup');
      body = <p className="screen-hint">Unknown state: {ctx.state}</p>;
      actions = (
        <button className="btn-primary btn-compact" onClick={onBackToStart}>
          {t('back')}
        </button>
      );
      break;
  }

  return (
    <section className="screen">
      <h2 className="screen-title">{title}</h2>
      <div className="screen-body">{body}</div>
      <div className="actions">{actions}</div>
      <button type="button" className="link-back" onClick={onBackToStart}>
        ← {t('back')}
      </button>
    </section>
  );
}