/**
 * Speech routes.
 *
 * Keys are read from the environment on every request and never leave the
 * server. Errors are returned as stable codes with an upstream status and a
 * short snippet, which is enough to debug a bad deploy without ever writing a
 * borrower's audio or transcript into a log.
 */

import { Router, raw, json } from 'express';
import path from 'node:path';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { synthesize, transcribe, SpeechError, SARVAM_DEFAULTS } from '../lib/sarvam.js';

/** Request limits, named once and used by both the parser and the checks. */
const MAX_TTS_TEXT_CHARS = 2500;
const MAX_ASR_BYTES = 12 * 1024 * 1024;

function upstreamFailure(res, err) {
  if (err instanceof SpeechError) {
    return res.status(502).json({ error: err.code, status: err.status, snippet: err.snippet });
  }
  // Anything else is a local bug, not an upstream rejection. Log the cause so a
  // 500 never ships unexamined.
  console.error('tts/asr internal failure:', err);
  return res.status(500).json({ error: 'internal' });
}

export function createSpeechRouter({ dataDir, env }) {
  const router = Router();
  const cacheDir = path.join(dataDir, 'tts-cache');

  router.post('/tts', json({ limit: '64kb' }), async (req, res) => {
    const apiKey = env.SARVAM_API_KEY;
    if (!apiKey) return res.status(503).json({ error: 'key_not_set' });

    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const lang = typeof req.body?.lang === 'string' ? req.body.lang : SARVAM_DEFAULTS.lang;

    if (text.length === 0) return res.status(400).json({ error: 'empty_text' });
    if (text.length > MAX_TTS_TEXT_CHARS) return res.status(413).json({ error: 'text_too_long' });

    const model = env.SARVAM_TTS_MODEL || SARVAM_DEFAULTS.ttsModel;
    const speaker = env.SARVAM_TTS_SPEAKER || SARVAM_DEFAULTS.speaker;

    const cacheKey = createHash('sha256')
      .update(`${text}|${model}|${speaker}|${lang}`)
      .digest('hex');
    const cachePath = path.join(cacheDir, `${cacheKey}.wav`);

    try {
      await mkdir(cacheDir, { recursive: true });

      // Cached audio is the difference between a snappy demo and a stuttering one
      // on a field connection, and it costs nothing to serve.
      const cached = await readFile(cachePath).catch(() => null);
      if (cached) {
        return res.json({ audio_base64: cached.toString('base64'), mime: 'audio/wav', cached: true });
      }

      const { audio, mime } = await synthesize({ text, lang, apiKey, model, speaker });
      const bytes = Buffer.from(audio, 'base64');
      await writeFile(cachePath, bytes);

      return res.json({ audio_base64: audio, mime, cached: false });
    } catch (err) {
      return upstreamFailure(res, err);
    }
  });

  // Inbound audio is raw bytes rather than multipart: it keeps the server free of
  // a multipart parser, and the outbound call to Sarvam is still multipart.
  router.post('/asr', raw({ type: () => true, limit: MAX_ASR_BYTES }), async (req, res) => {
    const apiKey = env.SARVAM_API_KEY;
    if (!apiKey) return res.status(503).json({ error: 'key_not_set' });

    const buffer = Buffer.isBuffer(req.body) ? req.body : null;
    if (!buffer || buffer.length === 0) return res.status(400).json({ error: 'empty_audio' });
    if (buffer.length > MAX_ASR_BYTES) return res.status(413).json({ error: 'audio_too_long' });

    const lang = typeof req.query.lang === 'string' ? req.query.lang : SARVAM_DEFAULTS.lang;
    const model = env.SARVAM_ASR_MODEL || SARVAM_DEFAULTS.asrModel;

    try {
      const { transcript } = await transcribe({
        buffer,
        mimeType: req.headers['content-type'] || 'audio/wav',
        lang,
        apiKey,
        model,
      });
      return res.json({ transcript, source: 'sarvam', model });
    } catch (err) {
      return upstreamFailure(res, err);
    }
  });

  return router;
}