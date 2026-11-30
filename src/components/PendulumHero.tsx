/**
 * PendulumHero — two-sided sheet-wipe illusion for SAAKSHI.
 *
 * How it works:
 *   - Right of the swinging cord: the current QUESTION in deep ink (#1f1b16).
 *   - Left of the swinging cord:  the ANSWER ("SAAKSHI HANDLES IT.") in terracotta (#b4432c).
 *   - Every frame, the engine projects the exact diagonal line of the cord
 *     (topXPct at y=0%, bottomXPct at y=100%) and updates clip-path polygons
 *     on both layers directly in the DOM at 60fps.
 *   - As the pendulum swings from left to right, the cord wipes the question
 *     away and opens the answer like turning a sheet. At the right peak, the
 *     question index advances invisibly while off-screen, so swinging back
 *     reveals the next question.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createPendulum,
  SAAKSHI_QUESTIONS,
  type PendulumQuestion,
} from '../lib/pendulum/engine';
import '../lib/pendulum/pendulum.css';
import { MicIcon, ShieldCheckIcon } from './Icons';

const QUESTIONS: PendulumQuestion[] = SAAKSHI_QUESTIONS;

interface PendulumHeroProps {
  onStartConsent: () => void;
}

export function PendulumHero({ onStartConsent }: PendulumHeroProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const questionLayerRef = useRef<HTMLDivElement>(null);
  const answerLayerRef = useRef<HTMLDivElement>(null);
  const pendulumRef = useRef<ReturnType<typeof createPendulum> | null>(null);

  const [questionIdx, setQuestionIdx] = useState(0);

  /* ── 60fps diagonal clip-path along the cord line ──────────────────────── */
  const onFrame = useCallback((topXPct: number, bottomXPct: number) => {
    const t = topXPct.toFixed(2);
    const b = bottomXPct.toFixed(2);
    if (answerLayerRef.current) {
      answerLayerRef.current.style.clipPath = `polygon(-50% 0%, ${t}% 0%, ${b}% 100%, -50% 100%)`;
    }
    if (questionLayerRef.current) {
      questionLayerRef.current.style.clipPath = `polygon(${t}% 0%, 150% 0%, 150% 100%, ${b}% 100%)`;
    }
  }, []);

  /* ── swap question silently at the right peak ──────────────────────────── */
  const onQuestionChange = useCallback((idx: number) => {
    setQuestionIdx(idx % QUESTIONS.length);
  }, []);

  /* ── mount engine ──────────────────────────────────────────────────────── */
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;

    pendulumRef.current = createPendulum(el, {
      questions: QUESTIONS,
      onFrame,
      onQuestionChange,
      colors: {
        bg: '#f7f4ee',
        bg2: '#b4432c',
        ink: '#1f1b16',
        paper: '#fdfbf7',
        tile: '#1f1b16',
      },
      letters: 'स',
      speed: 1,
      tileScale: 1,
    });

    return () => {
      pendulumRef.current?.destroy();
      pendulumRef.current = null;
    };
  }, [onFrame, onQuestionChange]);

  const currentQ = QUESTIONS[questionIdx] ?? QUESTIONS[0]!;

  return (
    <section
      className="pd-hero"
      style={
        {
          '--pd-bg': '#f7f4ee',
          '--pd-bg2': '#b4432c',
          '--pd-ink': '#1f1b16',
          '--pd-paper': '#fdfbf7',
          '--pd-tile': '#1f1b16',
          '--pd-font-display': "var(--font-anton, 'Instrument Sans', system-ui)",
        } as React.CSSProperties
      }
      aria-label="SAAKSHI — Voice-first informed consent hero"
    >
      {/* ── 1. TWO-SIDED WIPE TEXT LAYERS ───────────────────────────────── */}
      <div className="pd-wipe-wrap" aria-hidden="true">
        {/* Right of cord: Question in deep ink */}
        <div
          ref={questionLayerRef}
          className="pd-layer pd-layer-question"
          style={{ clipPath: 'polygon(50% 0%, 150% 0%, 150% 100%, 50% 100%)' }}
        >
          <p className="pd-hl">{currentQ.text}</p>
        </div>

        {/* Left of cord: Answer in terracotta */}
        <div
          ref={answerLayerRef}
          className="pd-layer pd-layer-answer"
          style={{ clipPath: 'polygon(-50% 0%, 50% 0%, 50% 100%, -50% 100%)' }}
        >
          <p className="pd-hl">SAAKSHI HANDLES IT.</p>
        </div>
      </div>

      {/* Screen-reader accessible text */}
      <p className="sr-only">{currentQ.text} — SAAKSHI handles it.</p>

      {/* ── 2. THREE.JS CANVAS (transparent, cord + tile in front) ──────── */}
      <div
        ref={canvasRef}
        className="pd-canvas"
        role="img"
        aria-label="Swinging pendulum tile — grab to interact"
      />

      {/* ── 3. EYEBROW BADGE ────────────────────────────────────────────── */}
      <div className="pd-eyebrow-row" aria-hidden="true">
        Section 63(4) · Offline · Ed25519 seal
      </div>

      {/* ── 4. FOOT STRIP ───────────────────────────────────────────────── */}
      <footer className="pd-foot">
        <div className="pd-foot-actions">
          <button
            type="button"
            className="pd-cta"
            onClick={onStartConsent}
            aria-label="Start new consent — नई सहमति शुरू करें"
          >
            <MicIcon size={17} />
            <span>
              <span className="pd-cta-hi" lang="hi">नई सहमति शुरू करें</span>
              <span className="pd-cta-en">Start new consent</span>
            </span>
          </button>

          <a href="/verify/" className="pd-verify">
            <ShieldCheckIcon size={15} />
            Verify a capsule
          </a>
        </div>

        <p className="pd-tagline">Section 63(4) · Ed25519 seal · Offline</p>
      </footer>
    </section>
  );
}
