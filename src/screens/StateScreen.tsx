import { useState, type ReactNode } from 'react';
import JSZip from 'jszip';
import { t } from '../i18n';
import type { ConsentContext, ConsentEvent, ConsentOutcome } from '../state/machine';
import type { CaseInfo } from '../state/case';
import { evaluate, allFactsPresent } from '../lib/rubric';
import type { FactResult } from '../lib/rubric/types';
import { SEED_RUBRIC } from '../data/rubricConfig';
import { buildCapsule } from '../lib/capsule/build';
import { renderCertificate } from '../lib/certificate/render';
import { speak, stopSpeaking, type TtsMode } from '../lib/speech/tts';
import { transcribe } from '../lib/speech/asr';
import { blobToBytes, extensionFor, type Recording } from '../lib/capture/recorder';
import { AudioCapture } from '../components/AudioCapture';
import {
  ArrowLeftIcon,
  DownloadIcon,
  FingerprintMark,
  StopSquareIcon,
  VolumeIcon,
} from '../components/Icons';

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

  const [sealed, setSealed] = useState<{
    root: string;
    filename: string;
    certificateHtml: string;
  } | null>(null);
  const [sealing, setSealing] = useState(false);

  const [ttsMode, setTtsMode] = useState<TtsMode | null>(null);
  const [speaking, setSpeaking] = useState(false);

  const [clips, setClips] = useState<Record<string, Recording>>({});

  const [transcribing, setTranscribing] = useState(false);
  const [asrNote, setAsrNote] = useState<string | null>(null);

  // What actually produced the transcript. The certificate prints this, so it
  // must describe what happened, not what the code hopes happened.
  const [asrSource, setAsrSource] = useState<'sarvam' | 'sarvam-edited' | null>(null);

  /**
   * Send the recording for transcription and drop the result into the box.
   *
   * The box stays editable because ASR mishears things, and the operator is the
   * one who knows what was actually said. Whatever this returns, the typed path
   * still works — speech is an accelerator here, never a dependency.
   */
  async function runTranscription(recording: Recording) {
    setTranscribing(true);
    setAsrNote(null);
    try {
      // Prefer the tapped WAV: it never passed through a container, and the
      // speech service accepts only wav or mpeg.
      const audio = recording.wavBlob ?? recording.blob;
      const result = await transcribe(audio);
      if (result.transcript.length > 0) {
        setTranscript(result.transcript);
        setAsrSource('sarvam');
        setAsrNote('Transcribed automatically. Correct anything the machine misheard.');
      } else {
        setAsrNote(
          `Could not transcribe (${result.reason ?? 'unknown reason'}). Type what the person said.`
        );
      }
    } finally {
      setTranscribing(false);
    }
  }

  /** Read every fact aloud, in order, stopping on the first voice that cannot speak. */
  async function playFacts() {
    const facts = info?.facts ?? [];
    if (facts.length === 0) return;
    setSpeaking(true);
    try {
      for (const fact of facts) {
        const result = await speak(fact.read_aloud_hi);
        setTtsMode(result.mode);
        if (result.mode === 'none') break;
      }
    } finally {
      setSpeaking(false);
    }
  }

  function runCheck() {
    const evaluated = evaluate(transcript, SEED_RUBRIC);
    setResults(evaluated);
    dispatch({ type: 'COMPLETE_TEACHBACK', allFactsPresent: allFactsPresent(evaluated) });
  }

  /**
   * Seal the case into a capsule and hand the operator the file.
   *
   * Each artifact is serialised once and that exact byte string is what gets
   * hashed, so nothing is re-encoded between sealing and verification.
   */
  async function sealCapsule() {
    if (!info) return;
    setSealing(true);
    try {
      const enc = new TextEncoder();
      const json = (value: unknown) => enc.encode(JSON.stringify(value, null, 2));

      // Audio sits alongside the JSON, in recording order. Numbering is applied
      // after the list is built so a missing recording never leaves a gap.
      const parts: Array<{ id: string; base: string; ext: string; mime: string; data: Uint8Array }> = [
        { id: 'case_facts', base: 'case_facts', ext: 'json', mime: 'application/json', data: json(info.facts) },
      ];

      for (const [key, clip] of Object.entries(clips)) {
        parts.push({
          id: key,
          base: key,
          ext: extensionFor(clip.mimeType),
          mime: clip.mimeType,
          data: await blobToBytes(clip.blob),
        });
      }

      parts.push(
        {
          id: 'teachback_transcript',
          base: 'teachback_transcript',
          ext: 'json',
          mime: 'application/json',
          data: json({ attempt: ctx.attempt, prompted: ctx.attempt > 1, transcript }),
        },
        { id: 'rubric_results', base: 'rubric_results', ext: 'json', mime: 'application/json', data: json(results ?? []) },
        {
          id: 'witness',
          base: 'witness',
          ext: 'json',
          mime: 'application/json',
          data: json({ witness: info.witness, override: Boolean(ctx.witnessOverride), outcome: ctx.outcome ?? null }),
        },
        {
          id: 'metadata',
          base: 'metadata',
          ext: 'json',
          mime: 'application/json',
          data: json({
            app: 'SAAKSHI',
            version: '0.1.0',
            subject_name: info.subject_name,
            place: info.place,
            operator_name: info.operator_name,
            identity_check: info.identity_check,
            attempts: ctx.attempt,
            outcome: ctx.outcome ?? null,
            recorded_clips: Object.keys(clips),
            sealed_at: new Date().toISOString(),
            note: 'Times and place are as reported by the device and were not independently verified.',
          }),
        }
      );

      const artifacts = parts.map((part, index) => ({
        id: part.id,
        filename: `${String(index + 1).padStart(3, '0')}_${part.base}.${part.ext}`,
        mimeType: part.mime,
        data: part.data,
      }));

      const built = await buildCapsule(crypto.randomUUID(), artifacts);

      // The certificate is derived from the finished manifest, so it cannot be
      // part of the hash chain. It lives beside the chain, not inside it.
      const certificateHtml = renderCertificate({
        subjectName: info.subject_name,
        place: info.place,
        operatorName: info.operator_name,
        witness: {
          name: info.witness.name,
          relation: info.witness.relation,
          idType: info.witness.id_type,
          idLast4: info.witness.id_last4,
        },
        facts: info.facts,
        results: results ?? [],
        attempts: ctx.attempt,
        outcome:
          ctx.outcome ?? (ctx.factsPresent ? 'CONFIRMED_BY_TEACHBACK' : 'NOT_CONFIRMED'),
        rootChain: built.manifest.chain.root,
        artifacts: built.manifest.artifacts.map((a, index) => ({
          seq: index + 1,
          filename: a.filename,
          sha256: a.sha256,
        })),
        keyId: built.manifest.signature.keyId,
        publicKey: built.manifest.signature.publicKey,
        createdAt: built.manifest.createdAt,
        asrMode:
          asrSource === 'sarvam'
            ? 'sarvam saaras:v4 (automatic)'
            : asrSource === 'sarvam-edited'
              ? 'sarvam saaras:v4, operator-corrected'
              : transcript.trim()
                ? 'typed or dictated (no cloud speech)'
                : 'none',
        appVersion: '0.1.0',
        deviceLabel: /Mobi|Android/i.test(navigator.userAgent) ? 'Mobile' : 'Desktop',
      });

      // Add the certificate into the same zip so one file carries both.
      const zipWithCert = await JSZip.loadAsync(built.zip);
      zipWithCert.file('certificate.html', certificateHtml);
      const finalZip = await zipWithCert.generateAsync({ type: 'blob' });

      const filename = `saakshi-${built.manifest.capsuleId.slice(0, 8)}.zip`;

      const url = URL.createObjectURL(finalZip);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);

      setSealed({ root: built.manifest.chain.root, filename, certificateHtml });
      dispatch({ type: 'SEAL_CAPSULE' });
    } finally {
      setSealing(false);
    }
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
          <p className="screen-hint">
            Rate is read first on purpose. The subject only listens — nothing here asks them to read.
          </p>
          {ttsMode && (
            <p className="screen-hint">
              Voice: <strong>{ttsMode === 'sarvam' ? 'Sarvam (server)' : ttsMode === 'browser' ? 'browser voice' : 'none available'}</strong>
              {ttsMode === 'none' && ' — read the text aloud yourself; the person can still answer by voice.'}
            </p>
          )}
        </>
      );
      actions = (
        <>
          <button
            type="button"
            className="btn-ghost"
            disabled={!speaking}
            onClick={() => {
              stopSpeaking();
              setSpeaking(false);
            }}
          >
            <StopSquareIcon size={16} />
            <span>Stop</span>
          </button>
          <button type="button" className="btn-ghost" disabled={speaking} onClick={playFacts}>
            <VolumeIcon size={16} />
            <span>{speaking ? 'Speaking…' : 'Play all'}</span>
          </button>
          <button className="btn-primary btn-compact" onClick={() => dispatch({ type: 'COMPLETE_READ_ALOUD' })}>
            {t('next')}
          </button>
        </>
      );
      break;

    case 'ASSENT':
      title = t('assent');
      body = (
        <>
          <p className="read-aloud" lang="hi">
            {t('assentPrompt')}
          </p>
          <AudioCapture
            label="Assent recording"
            clipKey="assent_av"
            maxSeconds={15}
            withVideo
            onRecorded={(recording) => setClips((prev) => ({ ...prev, assent_av: recording }))}
          />
        </>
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
              onChange={(e) => {
                setTranscript(e.target.value);
                // Any mark that differs from what the machine heard means the
                // certificate must not claim a clean automatic transcript.
                if (asrSource === 'sarvam') setAsrSource('sarvam-edited');
              }}
              placeholder="जैसे: ब्याज चौबीस प्रतिशत है, पचास हज़ार का लोन…"
            />
          </label>
          <p className="screen-hint">
            Record the answer if a microphone is available, then type or dictate what was said. The
            rubric runs on that text, and the recording is sealed alongside it as the raw evidence.
          </p>
          <AudioCapture
            label="Teach-back recording"
            clipKey={`teachback_${ctx.attempt}_av`}
            maxSeconds={30}
            withVideo
            onRecorded={(recording) => {
              setClips((prev) => ({ ...prev, [`teachback_${ctx.attempt}_av`]: recording }));
              void runTranscription(recording);
            }}
          />
          {transcribing && (
            <p className="screen-hint" role="status">
              Transcribing the recording…
            </p>
          )}
          {asrNote && <p className="screen-hint">{asrNote}</p>}
        </>
      );
      actions = (
        <button
          className="btn-primary btn-compact"
          disabled={transcribing || transcript.trim().length === 0}
          onClick={runCheck}
        >
          {transcribing ? 'Transcribing…' : t('checkUnderstanding')}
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
                const dotClass =
                  result.status === 'PRESENT'
                    ? 'dot-ok'
                    : result.status === 'CONTRADICTED'
                      ? 'dot-bad'
                      : result.status === 'MISSING'
                        ? 'dot-warn'
                        : '';
                return (
                  <li key={result.fact_id} className={`result-row result-${result.status.toLowerCase()}`}>
                    <span className="result-fact">{label}</span>
                    <span className="result-status">
                      <span className={`status-dot ${dotClass}`} aria-hidden="true" />
                      {statusLabel(result.status)}
                    </span>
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
            Placeholder only — this is not biometric authentication and is labelled as such on the
            certificate.
          </p>
          <div className="thumb-slot" aria-hidden="true">
            <FingerprintMark size={40} />
            <span className="thumb-slot-label">Non-biometric demo slot</span>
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
        <>
          <p className="screen-hint">
            Sealing hashes every artifact, links them into a chain and signs the manifest with this
            device's Ed25519 key. The zip is written in your browser; nothing is uploaded.
          </p>
          {ctx.outcome === 'NOT_CONFIRMED' && (
            <p className="verdict verdict-bad">
              This case was not confirmed. The capsule will still record it, and the certificate will
              carry that verdict rather than claim understanding.
            </p>
          )}
          {sealing && <p className="screen-hint">Sealing…</p>}
        </>
      );
      actions = (
        <button className="btn-primary btn-compact" disabled={sealing} onClick={sealCapsule}>
          Seal and download
        </button>
      );
      break;

    case 'CERTIFICATE':
      title = t('certificate');
      body = (
        <>
          {sealed ? (
            <>
              <p className="verdict verdict-ok">Capsule sealed</p>
              <dl className="summary-list">
                <div>
                  <dt>File</dt>
                  <dd>{sealed.filename}</dd>
                </div>
                <div>
                  <dt>Chain root</dt>
                  <dd className="mono">{sealed.root}</dd>
                </div>
              </dl>
              <p className="screen-hint">
                Open <strong>/verify/</strong> in a different browser and drop the zip in. It re-checks
                every hash and the signature without trusting this device.
              </p>
            </>
          ) : (
            <p className="screen-hint">No capsule has been sealed in this session.</p>
          )}
          <p className="screen-hint">
            The certificate is aligned with the Schedule to Section 63(4)(c), Bharatiya Sakshya
            Adhiniyam 2023. Admissibility is for the court, and Part B is left blank for an expert.
          </p>
          {sealed && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                const blob = new Blob([sealed.certificateHtml], { type: 'text/html' });
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = 'certificate.html';
                link.click();
                URL.revokeObjectURL(url);
              }}
            >
              <DownloadIcon size={16} />
              <span>Download certificate separately</span>
            </button>
          )}
        </>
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
        <ArrowLeftIcon size={14} />
        <span>{t('back')}</span>
      </button>
    </section>
  );
}