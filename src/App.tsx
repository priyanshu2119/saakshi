import { useState, useEffect } from 'react';
import hi from './i18n/hi.json';
import en from './i18n/en.json';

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

      <main className="app-main">
        <button
          className="btn-primary"
          disabled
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
