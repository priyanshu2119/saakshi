import { useState, useEffect, useCallback } from 'react';
import hi from './i18n/hi.json';
import en from './i18n/en.json';
import { t } from './i18n';
import {
  initialState,
  transition,
  type ConsentContext,
  type ConsentEvent,
} from './state/machine';
import type { CaseInfo } from './state/case';
import { CaseSetup } from './screens/CaseSetup';
import { StateScreen } from './screens/StateScreen';
import { StepIndicator } from './components/StepIndicator';
import { requestPersistentStorage, type PersistenceState } from './lib/db/idb';

type View = 'HOME' | 'SETUP' | 'FLOW';

interface HealthStatus {
  ok: boolean;
  version: string;
  speech: {
    tts: boolean;
    asr: boolean;
  };
}

interface SpeechCapabilities {
  tts: 'Sarvam' | 'Browser' | 'Off';
  asr: 'Auto' | 'Witness';
}

function detectSpeechCapabilities(health: HealthStatus | null): SpeechCapabilities {
  // TTS priority: Sarvam (server) -> Browser speechSynthesis -> Off
  let tts: 'Sarvam' | 'Browser' | 'Off' = 'Off';
  if (health?.speech.tts) {
    tts = 'Sarvam';
  } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    tts = 'Browser';
  }

  // ASR: Auto (if server ASR or browser SpeechRecognition available) -> Witness
  let asr: 'Auto' | 'Witness' = 'Witness';
  if (health?.speech.asr) {
    asr = 'Auto';
  } else if (typeof window !== 'undefined') {
    const SpeechRecognition = (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (SpeechRecognition) {
      asr = 'Auto';
    }
  }

  return { tts, asr };
}

function App() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [isSecure, setIsSecure] = useState(true);
  const [loading, setLoading] = useState(true);

  const [view, setView] = useState<View>('HOME');
  const [caseInfo, setCaseInfo] = useState<CaseInfo | null>(null);
  const [ctx, setCtx] = useState<ConsentContext>(initialState);
  const [persistence, setPersistence] = useState<PersistenceState>('unsupported');

  useEffect(() => {
    // Ask once, shortly after first paint. A refusal only means storage is
    // best-effort, so it never blocks the flow.
    void requestPersistentStorage().then(setPersistence);
  }, []);

  useEffect(() => {
    // Check secure context
    setIsSecure(window.isSecureContext);

    // Fetch health endpoint
    fetch('/healthz')
      .then((res) => res.json())
      .then((data: HealthStatus) => {
        setHealth(data);
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  }, []);

  const dispatch = useCallback((event: ConsentEvent) => {
    setCtx((current) => transition(current, event));
  }, []);

  const resetToHome = useCallback(() => {
    // Leaving an in-progress case discards it, so make it deliberate.
    if (view === 'FLOW' && !window.confirm(t('confirmBack'))) return;
    setCtx(initialState);
    setCaseInfo(null);
    setView('HOME');
  }, [view]);

  const speech = detectSpeechCapabilities(health);

  return (
    <div className="app">
      <header className="app-header">
        <h1 className="app-title">
          <span className="title-hi">{hi.title}</span>
          <span className="title-en">{en.title}</span>
        </h1>
        <p className="app-purpose">
          <span className="purpose-hi">{hi.purpose}</span>
          <br />
          <span className="purpose-en">{en.purpose}</span>
        </p>
      </header>

      {!isSecure && (
        <div className="banner banner-warning" role="alert">
          <span className="banner-icon">⚠️</span>
          <div>
            <p className="banner-hi">{hi.secureContextWarning}</p>
            <p className="banner-en">{en.secureContextWarning}</p>
          </div>
        </div>
      )}

      {view === 'HOME' && (
        <main className="app-main">
        <button
          className="btn-primary"
          onClick={() => setView('SETUP')}
          aria-label={en.startNewConsent}
        >
          <span className="btn-icon">🎙️</span>
          <span className="btn-text">
            <span className="btn-hi">{hi.startNewConsent}</span>
            <span className="btn-en">{en.startNewConsent}</span>
          </span>
        </button>

        <div className="status-chips" aria-label="System status">
          <div className="chip" title="Voice output mode">
            <span className="chip-label">Voice:</span>
            <span className={`chip-value chip-${speech.tts.toLowerCase()}`}>
              {speech.tts}
            </span>
          </div>
          <div className="chip" title="Comprehension check mode">
            <span className="chip-label">Check:</span>
            <span className={`chip-value chip-${speech.asr.toLowerCase()}`}>
              {speech.asr}
            </span>
          </div>
          <div className="chip" title="Secure context status">
            <span className="chip-label">Secure:</span>
            <span className={`chip-value ${isSecure ? 'chip-yes' : 'chip-no'}`}>
              {isSecure ? 'Yes' : 'No'}
            </span>
          </div>
          <div
            className="chip"
            title="Persistent storage: whether the browser has promised not to evict this record under storage pressure"
          >
            <span className="chip-label">Storage:</span>
            <span
              className={`chip-value ${persistence === 'granted' ? 'chip-yes' : 'chip-witness'}`}
            >
              {persistence === 'granted'
                ? 'Persistent'
                : persistence === 'denied'
                  ? 'Best-effort'
                  : 'Unknown'}
            </span>
          </div>
        </div>

        {loading && (
          <p className="loading-text">Checking system status…</p>
        )}

        {!loading && health && (
          <p className="version-text">
            SAAKSHI v{health.version}
          </p>
        )}

        {!loading && !health && (
          <p className="offline-text">
            Running in offline mode — browser fallbacks active
          </p>
        )}
      </main>
      )}

      {view === 'SETUP' && (
        <CaseSetup
          onStart={(info) => {
            setCaseInfo(info);
            setCtx(initialState);
            setView('FLOW');
            dispatch({ type: 'START_CASE' });
          }}
          onCancel={() => setView('HOME')}
        />
      )}

      {view === 'FLOW' && (
        <>
          <StepIndicator current={ctx.state} />
          <StateScreen
            ctx={ctx}
            info={caseInfo}
            dispatch={dispatch}
            onBackToStart={resetToHome}
          />
        </>
      )}

      <footer className="app-footer">
        <p>
          <a href="/verify/" className="verify-link">
            Verify a capsule
          </a>
        </p>
      </footer>
    </div>
  );
}

export default App;
