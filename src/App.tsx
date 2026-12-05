import { useState, useEffect, useCallback, lazy, Suspense } from 'react';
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
import { LandingSections } from './components/LandingSections';

/**
 * The hero pulls in three.js, which is larger than the rest of the app combined.
 * Loading it lazily keeps that cost away from the consent flow and the verifier,
 * which are the parts that must stay usable on a weak field connection.
 */
import {
  AlertTriangleIcon,
  SaakshiMark,
  ShieldCheckIcon,
} from './components/Icons';
import { deleteAllClips, requestPersistentStorage, type PersistenceState } from './lib/db/idb';

const PendulumHero = lazy(() =>
  import('./components/PendulumHero').then((module) => ({ default: module.PendulumHero }))
);

type View = 'HOME' | 'SETUP' | 'FLOW';

function App() {
  // Read the secure-context flag once at mount; it cannot change mid-session.
  const [isSecure] = useState(() => typeof window === 'undefined' || window.isSecureContext);

  const [view, setView] = useState<View>('HOME');
  const [caseInfo, setCaseInfo] = useState<CaseInfo | null>(null);
  const [ctx, setCtx] = useState<ConsentContext>(initialState);
  const [persistence, setPersistence] = useState<PersistenceState | null>(null);

  // Ask the browser to keep this origin's storage under pressure, and report
  // the answer honestly in the footer. A refusal is normal and changes nothing.
  useEffect(() => {
    void requestPersistentStorage().then(setPersistence);
  }, []);

  const dispatch = useCallback((event: ConsentEvent) => {
    setCtx((current) => transition(current, event));
  }, []);

  const resetToHome = useCallback(() => {
    if (view === 'FLOW' && !window.confirm(t('confirmBack'))) return;
    // Sensitive audio must not linger on the device after a case is abandoned.
    void deleteAllClips();
    setCtx(initialState);
    setCaseInfo(null);
    setView('HOME');
  }, [view]);

  return (
    <div className={view === 'HOME' ? 'app app-home' : 'app'}>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <header className={view === 'HOME' ? 'topbar topbar-overlay' : 'topbar'}>
        <button type="button" className="brand" onClick={resetToHome}>
          <SaakshiMark size={24} />
          <span className="brand-text">
            <span className="brand-hi">{hi.title}</span>
            <span className="brand-en">{en.title}</span>
          </span>
        </button>

        <nav className="topbar-nav" aria-label="Primary">
          {view === 'HOME' && (
            <div className="topbar-anchors">
              <a href="#what-we-do" className="nav-link">
                What we do
              </a>
              <a href="#process" className="nav-link">
                Process
              </a>
              <a href="#who-we-are" className="nav-link">
                Who we are
              </a>
            </div>
          )}
          <a href="/verify/" className="nav-link">
            <ShieldCheckIcon size={16} />
            <span>Verify a capsule</span>
          </a>
        </nav>
      </header>

      {!isSecure && (
        <div className="banner banner-warning" role="alert">
          <AlertTriangleIcon size={18} className="banner-icon" />
          <div>
            <p className="banner-hi">{hi.secureContextWarning}</p>
            <p className="banner-en">{en.secureContextWarning}</p>
          </div>
        </div>
      )}

      <main id="main-content">
      <h1 className="sr-only">SAAKSHI — voice-first consent evidence in Hindi</h1>
      {view === 'HOME' && (
        <>
          <Suspense fallback={<div className="pd-hero-placeholder" aria-hidden="true" />}>
            <PendulumHero onStartConsent={() => setView('SETUP')} />
          </Suspense>
          <LandingSections onStartConsent={() => setView('SETUP')} />
        </>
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
      </main>

      <footer className="app-footer">
        <span>Section 63(4) aligned consent capsule</span>
        {persistence && (
          <span
            className="storage-chip"
            title="Whether the browser promised to keep this origin's storage under pressure"
          >
            Storage: {persistence === 'granted' ? 'Persistent' : persistence === 'denied' ? 'Best-effort' : 'Unknown'}
          </span>
        )}
        <a href="/verify/" className="verify-link">
          Offline capsule verifier
        </a>
      </footer>
    </div>
  );
}

export default App;
