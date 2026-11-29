/**
 * Speech to text for the teach-back step.
 *
 * The chain is: convert to a format the service accepts, upload, and hand back
 * the transcript. Every failure returns a reason instead of throwing, because the
 * operator standing in front of a borrower needs a sentence they can act on, not
 * a stack trace. When this fails the typed box still works, and that is by
 * design: speech is an accelerator, never a dependency.
 */

import { toWav16kMono } from '../capture/wav';

export type AsrSource = 'sarvam' | 'unavailable';

export interface AsrResult {
  transcript: string;
  source: AsrSource;
  /** Present when source is 'unavailable'. Shown verbatim to the operator. */
  reason?: string;
}

export async function transcribe(recording: Blob, lang = 'hi-IN'): Promise<AsrResult> {
  let payload = recording;

  try {
    payload = await toWav16kMono(recording);
  } catch {
    // Decoding can fail on an unusual container. Try the original bytes rather
    // than giving up; the worst case is the service rejects them and we report it.
  }

  try {
    const response = await fetch(`/api/asr?lang=${encodeURIComponent(lang)}`, {
      method: 'POST',
      headers: { 'content-type': payload.type || 'audio/wav' },
      body: payload,
    });

    if (response.status === 503) {
      return {
        transcript: '',
        source: 'unavailable',
        reason: 'no speech service key is configured on the server',
      };
    }

    if (!response.ok) {
      const detail = (await response.json().catch(() => ({}))) as { error?: string };
      return {
        transcript: '',
        source: 'unavailable',
        reason: detail.error ?? `the speech service returned ${response.status}`,
      };
    }

    const body = (await response.json()) as { transcript?: string };
    return { transcript: (body.transcript ?? '').trim(), source: 'sarvam' };
  } catch {
    return {
      transcript: '',
      source: 'unavailable',
      reason: 'the transcription request did not reach the server',
    };
  }
}