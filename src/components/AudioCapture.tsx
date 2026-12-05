/**
 * Record button with a hard time cap and plain-language failures.
 *
 * The Blob this hands back is the exact bytes the browser produced. It is kept in
 * React state for immediate sealing and mirrored into IndexedDB; on mount the
 * mirror is checked so a reload restores an already-captured clip instead of
 * destroying evidence.
 */

import { useEffect, useRef, useState } from 'react';
import { ClipRecorder, CaptureError, extensionFor, type Recording } from '../lib/capture/recorder';
import { getClip, putClip } from '../lib/db/idb';
import { CheckIcon, MicIcon, StopSquareIcon } from './Icons';

interface Props {
  label: string;
  clipKey: string;
  maxSeconds: number;
  withVideo?: boolean;
  onRecorded: (recording: Recording) => void;
  disabled?: boolean;
}

type Status = 'idle' | 'recording' | 'done' | 'error';

export function AudioCapture({
  label,
  clipKey,
  maxSeconds,
  withVideo = false,
  onRecorded,
  disabled = false,
}: Props) {
  const [status, setStatus] = useState<Status>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const recorderRef = useRef<ClipRecorder | null>(null);
  const timerRef = useRef<number | null>(null);

  // Keep the latest callback in a ref so the restore effect below depends only
  // on clipKey and does not re-run on every parent render.
  const onRecordedRef = useRef(onRecorded);
  useEffect(() => {
    onRecordedRef.current = onRecorded;
  }, [onRecorded]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      recorderRef.current?.cancel();
    };
  }, []);

  // Restore a clip mirrored before a reload. The WAV processing copy is not
  // persisted, so transcription falls back to the typed path after a restore.
  useEffect(() => {
    let cancelled = false;
    void getClip(clipKey)
      .then((record) => {
        if (cancelled || !record) return;
        setStatus('done');
        onRecordedRef.current({
          blob: record.blob,
          mimeType: record.meta.mimeType,
          durationMs: record.meta.durationMs,
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [clipKey]);

  function stopTimer() {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  async function finish() {
    stopTimer();
    const recorder = recorderRef.current;
    if (!recorder) return;

    try {
      const recording = await recorder.stop();
      setStatus('done');
      onRecorded(recording);

      void putClip(clipKey, recording.blob, {
        mimeType: recording.mimeType,
        extension: extensionFor(recording.mimeType),
        durationMs: recording.durationMs,
      }).catch(() => undefined);
    } catch {
      setStatus('error');
      setProblem('Recording could not be saved.');
    }
  }

  async function start() {
    setProblem(null);
    const recorder = new ClipRecorder();
    recorderRef.current = recorder;

    try {
      await recorder.start(withVideo);
    } catch (error) {
      const message = error instanceof CaptureError ? error.message : 'Recording could not start.';
      setStatus('error');
      setProblem(message);
      return;
    }

    setStatus('recording');
    setElapsed(0);

    const startedAt = Date.now();
    timerRef.current = window.setInterval(() => {
      const seconds = Math.floor((Date.now() - startedAt) / 1000);
      setElapsed(seconds);
      if (seconds >= maxSeconds) void finish();
    }, 250);
  }

  function cancel() {
    stopTimer();
    recorderRef.current?.cancel();
    setStatus('idle');
    setElapsed(0);
  }

  return (
    <div className="capture">
      <div className="capture-head">
        <span className="capture-label">{label}</span>
        <span className="capture-hint">
          {status === 'recording' && <span className="status-dot dot-accent" aria-hidden="true" />}
          {status === 'done' && <span className="status-dot dot-ok" aria-hidden="true" />}
          {status === 'recording'
            ? `${elapsed}s / ${maxSeconds}s`
            : status === 'done'
              ? 'Recorded'
              : `Up to ${maxSeconds}s`}
        </span>
      </div>

      <div className="capture-actions">
        {status === 'recording' ? (
          <>
            <button type="button" className="btn-ghost btn-danger" onClick={cancel}>
              Discard
            </button>
            <button type="button" className="btn-primary btn-compact" onClick={finish}>
              <StopSquareIcon size={16} />
              <span>Stop and keep</span>
            </button>
          </>
        ) : (
          <button
            type="button"
            className={status === 'done' ? 'btn-secondary btn-verified' : 'btn-secondary'}
            onClick={start}
            disabled={disabled}
          >
            {status === 'done' ? <CheckIcon size={16} /> : <MicIcon size={16} />}
            <span>{status === 'done' ? 'Record again' : 'Record'}</span>
          </button>
        )}
      </div>

      {problem && (
        <p className="capture-problem" role="alert">
          {problem} You can continue by typing what the person said.
        </p>
      )}
    </div>
  );
}
