/**
 * Sarvam AI speech client.
 *
 * Two rules shape this file:
 *
 * 1. The API contract was read from the docs but is still treated as uncertain.
 *    Request bodies are sent in the documented shape first and retried in the
 *    older shape if the service rejects the field names. We never guess silently.
 * 2. Nothing here logs the key, the text, or the audio. Failures return a stable
 *    error code plus an upstream status, which is enough to debug without
 *    spilling a borrower's words into a log.
 */

const SARVAM_BASE = 'https://api.sarvam.ai';

/** Upstream calls must not pin a request forever if the service hangs. */
const UPSTREAM_TIMEOUT_MS = 30_000;

export class SpeechError extends Error {
  constructor(code, status, snippet) {
    super(code);
    this.code = code;
    this.status = status;
    this.snippet = snippet;
  }
}

function snippetOf(body) {
  if (typeof body !== 'string') return '';
  return body.replace(/\s+/g, ' ').slice(0, 200);
}

/**
 * Text to speech.
 * @returns {Promise<{ audio: string, mime: string }>} audio is base64
 */
export async function synthesize({ text, lang, apiKey, model, speaker, fetchImpl = fetch }) {
  // Documented v3 shape: `inputs` array plus `target_language_code`.
  const documented = {
    inputs: [text],
    target_language_code: lang,
    model,
    speaker,
  };

  // Older shape some deployments still accept.
  const legacy = {
    text,
    language_code: lang,
    model,
    speaker,
  };

  let response = await fetchImpl(`${SARVAM_BASE}/text-to-speech`, {
    method: 'POST',
    headers: {
      'api-subscription-key': apiKey,
      'content-type': 'application/json',
    },
    body: JSON.stringify(documented),
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });

  if (response.status >= 400 && response.status < 500) {
    // Field-name rejection is the common case; retry once with the legacy shape.
    response = await fetchImpl(`${SARVAM_BASE}/text-to-speech`, {
      method: 'POST',
      headers: {
        'api-subscription-key': apiKey,
        'content-type': 'application/json',
      },
      body: JSON.stringify(legacy),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  }

  const raw = await response.text();

  if (!response.ok) {
    throw new SpeechError('upstream', response.status, snippetOf(raw));
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new SpeechError('bad_upstream_response', response.status, snippetOf(raw));
  }

  // The audio has appeared under a few different names; check the known ones.
  const audio =
    (Array.isArray(parsed.audios) && parsed.audios[0]) ||
    parsed.audio ||
    parsed.audio_base64 ||
    null;

  if (!audio || typeof audio !== 'string') {
    throw new SpeechError('no_audio', response.status, snippetOf(raw));
  }

  return { audio, mime: 'audio/wav' };
}

/**
 * Speech to text.
 * @returns {Promise<{ transcript: string, model: string }>}
 */
export async function transcribe({ buffer, mimeType, lang, apiKey, model, fetchImpl = fetch }) {
  const form = new FormData();
  const blob = new Blob([buffer], { type: mimeType || 'audio/wav' });
  form.append('file', blob, 'clip.wav');
  form.append('model', model);
  form.append('language_code', lang);

  const response = await fetchImpl(`${SARVAM_BASE}/speech-to-text`, {
    method: 'POST',
    headers: { 'api-subscription-key': apiKey },
    body: form,
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });

  const raw = await response.text();

  if (!response.ok) {
    throw new SpeechError('upstream', response.status, snippetOf(raw));
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new SpeechError('bad_upstream_response', response.status, snippetOf(raw));
  }

  if (typeof parsed.transcript !== 'string') {
    throw new SpeechError('no_transcript', response.status, snippetOf(raw));
  }

  return { transcript: parsed.transcript, model };
}

export const SARVAM_DEFAULTS = {
  ttsModel: 'bulbul:v3',
  speaker: 'shubh',
  asrModel: 'saaras:v4',
  lang: 'hi-IN',
};