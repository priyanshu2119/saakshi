/**
 * Audio capture.
 *
 * The sealed bytes are the bytes the browser produced. Nothing is re-encoded,
 * re-muxed or trimmed before hashing, because the evidence claim depends on the
 * hash matching what was actually recorded.
 *
 * Failures are plain-language and non-fatal: an operator with no microphone, or a
 * page served over plain HTTP, still gets a working consent flow in typed mode.
 */

import { PcmTap } from './pcm-tap';

export interface Recording {
  /** The evidence artifact: exactly the bytes MediaRecorder produced. */
  blob: Blob;
  mimeType: string;
  durationMs: number;
  /**
   * A 16 kHz mono WAV for the speech service, captured as raw samples rather
   * than converted. Absent when the browser would not give us an audio graph.
   */
  wavBlob?: Blob;
}

export type CaptureProblem =
  | 'insecure-context'
  | 'unsupported'
  | 'permission-denied'
  | 'no-device'
  | 'device-busy'
  | 'unknown';

/**
 * A real Error subclass so callers can narrow with `instanceof` instead of
 * blind casts, and stack traces survive for debugging.
 */
export class CaptureError extends Error {
  readonly problem: CaptureProblem;

  constructor(problem: CaptureProblem, message: string) {
    super(message);
    this.name = 'CaptureError';
    this.problem = problem;
  }
}

/** Ordered by preference, per SPEC 5. First supported wins. */
const MIME_CANDIDATES = [
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'video/mp4',
];

export function pickMimeType(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const candidate of MIME_CANDIDATES) {
    if (MediaRecorder.isTypeSupported(candidate)) return candidate;
  }
  return null;
}

export function isCaptureSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getUserMedia === 'function' &&
    typeof MediaRecorder !== 'undefined'
  );
}

function toCaptureError(error: unknown): CaptureError {
  const name = error instanceof Error ? error.name : '';
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return new CaptureError('permission-denied', 'Microphone permission was declined.');
    case 'NotFoundError':
    case 'OverconstrainedError':
      return new CaptureError('no-device', 'No microphone or camera was found on this device.');
    case 'NotReadableError':
    case 'AbortError':
      return new CaptureError('device-busy', 'The microphone is in use by another app.');
    default:
      return new CaptureError('unknown', 'Recording could not start.');
  }
}

export class ClipRecorder {
  private recorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private chunks: Blob[] = [];
  private startedAt = 0;
  private mimeType = '';
  private tap: PcmTap | null = null;

  get isRecording(): boolean {
    return this.recorder?.state === 'recording';
  }

  async start(withVideo = false): Promise<void> {
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      throw new CaptureError('insecure-context', 'Recording needs HTTPS (localhost is fine).');
    }
    if (!isCaptureSupported()) {
      throw new CaptureError('unsupported', 'This browser cannot record audio.');
    }

    const mimeType = pickMimeType();
    if (!mimeType) {
      throw new CaptureError('unsupported', 'No supported recording format on this browser.');
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: withVideo ? { facingMode: 'user', width: 640, height: 480 } : false,
      });
    } catch (error) {
      throw toCaptureError(error);
    }

    this.stream = stream;
    this.mimeType = mimeType;
    this.chunks = [];
    this.recorder = new MediaRecorder(stream, { mimeType });
    this.recorder.ondataavailable = (event) => {
      if (event.data.size > 0) this.chunks.push(event.data);
    };
    this.startedAt = Date.now();
    // A one second slice keeps memory flat on a long recording without touching
    // the bytes themselves.
    this.recorder.start(1000);

    // Tap raw samples in parallel. Recording alone cannot produce anything the
    // speech service will accept, so this is what makes transcription possible.
    const tap = new PcmTap();
    if (await tap.start(stream)) {
      this.tap = tap;
    }
  }

  async stop(): Promise<Recording> {
    const recorder = this.recorder;
    if (!recorder || recorder.state === 'inactive') {
      throw new CaptureError('unknown', 'Nothing is recording.');
    }

    const finished = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
    });
    recorder.stop();
    await finished;

    const durationMs = Date.now() - this.startedAt;
    const blob = new Blob(this.chunks, { type: this.mimeType });

    // Finish the tap before releasing the stream, then free the device.
    const wavBlob = (await this.tap?.finish()) ?? undefined;
    this.tap = null;
    this.release();

    return { blob, mimeType: this.mimeType, durationMs, wavBlob };
  }

  /** Abandon the recording and free the device. */
  cancel(): void {
    try {
      if (this.recorder && this.recorder.state !== 'inactive') this.recorder.stop();
    } catch {
      /* already stopped */
    }
    this.chunks = [];
    this.tap?.cancel();
    this.tap = null;
    this.release();
  }

  private release(): void {
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    this.recorder = null;
  }
}

/** Extension that matches the recorded container, so the zip is honest about it. */
export function extensionFor(mimeType: string): string {
  if (mimeType.includes('webm')) return 'webm';
  if (mimeType.includes('mp4')) return 'm4a';
  if (mimeType.includes('wav')) return 'wav';
  return 'bin';
}

export async function blobToBytes(blob: Blob): Promise<Uint8Array> {
  return new Uint8Array(await blob.arrayBuffer());
}