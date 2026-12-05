/**
 * Server speech-route tests.
 *
 * Exercises the real Express router over an ephemeral HTTP port with a
 * temporary cache directory. Only the outbound Sarvam call is stubbed; the
 * route logic, validation, caching and error mapping all run for real.
 */

import { describe, it, expect, afterEach, vi } from 'vitest';
import express from 'express';
import type { Server } from 'node:http';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createSpeechRouter } from '../server/routes/speech.js';

const realFetch = globalThis.fetch;
const cleanups: Array<() => Promise<void>> = [];

async function startServer(env: Record<string, string>): Promise<string> {
  const dataDir = await mkdtemp(path.join(tmpdir(), 'saakshi-speech-'));
  const app = express();
  app.use('/api', createSpeechRouter({ dataDir, env }));
  const server: Server = app.listen(0);
  await once(server, 'listening');
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  cleanups.push(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(dataDir, { recursive: true, force: true });
  });
  return `http://127.0.0.1:${port}`;
}

/** Stub only the Sarvam upstream; requests to our own test server stay real. */
function stubUpstream(handler: (url: string) => Response | Promise<Response>): void {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('sarvam.ai')) return handler(url);
      return realFetch(input, init);
    })
  );
}

afterEach(async () => {
  vi.unstubAllGlobals();
  while (cleanups.length) await cleanups.pop()!();
});

describe('POST /api/tts', () => {
  it('returns 503 key_not_set when no key is configured', async () => {
    const base = await startServer({});
    const res = await realFetch(`${base}/api/tts`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: 'नमस्ते' }),
    });
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'key_not_set' });
  });

  it('rejects empty text with 400', async () => {
    const base = await startServer({ SARVAM_API_KEY: 'test-key' });
    const res = await realFetch(`${base}/api/tts`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: '   ' }),
    });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('empty_text');
  });

  it('rejects text over the limit with 413', async () => {
    const base = await startServer({ SARVAM_API_KEY: 'test-key' });
    const res = await realFetch(`${base}/api/tts`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: 'क'.repeat(2501) }),
    });
    expect(res.status).toBe(413);
    expect((await res.json()).error).toBe('text_too_long');
  });

  it('serves audio and caches it: second call is a cache hit with one upstream call', async () => {
    const upstream = vi.fn(() =>
      Promise.resolve(new Response(JSON.stringify({ audios: ['QUJD'] }), { status: 200 }))
    );
    stubUpstream(upstream);
    const base = await startServer({ SARVAM_API_KEY: 'test-key' });
    const body = JSON.stringify({ text: 'ब्याज चौबीस प्रतिशत है' });
    const headers = { 'content-type': 'application/json' };

    const first = await realFetch(`${base}/api/tts`, { method: 'POST', headers, body });
    expect(first.status).toBe(200);
    const firstJson = await first.json();
    expect(firstJson.audio_base64).toBe('QUJD');
    expect(firstJson.cached).toBe(false);

    const second = await realFetch(`${base}/api/tts`, { method: 'POST', headers, body });
    const secondJson = await second.json();
    expect(secondJson.cached).toBe(true);
    expect(secondJson.audio_base64).toBe('QUJD');
    expect(upstream).toHaveBeenCalledTimes(1);
  });

  it('maps an upstream rejection to 502 with a stable error code', async () => {
    stubUpstream(() => Promise.resolve(new Response('invalid key', { status: 401 })));
    const base = await startServer({ SARVAM_API_KEY: 'bad-key' });
    const res = await realFetch(`${base}/api/tts`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: 'नमस्ते' }),
    });
    expect(res.status).toBe(502);
    const json = await res.json();
    expect(json.error).toBe('upstream');
    expect(json.status).toBe(401);
  });
});

describe('POST /api/asr', () => {
  it('returns 503 key_not_set when no key is configured', async () => {
    const base = await startServer({});
    const res = await realFetch(`${base}/api/asr`, { method: 'POST', body: new Uint8Array([1, 2]) });
    expect(res.status).toBe(503);
  });

  it('rejects an empty body with 400', async () => {
    const base = await startServer({ SARVAM_API_KEY: 'test-key' });
    const res = await realFetch(`${base}/api/asr`, { method: 'POST', body: new Uint8Array(0) });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('empty_audio');
  });

  it('returns the transcript on success', async () => {
    stubUpstream(() =>
      Promise.resolve(
        new Response(JSON.stringify({ transcript: 'ब्याज चौबीस प्रतिशत है' }), { status: 200 })
      )
    );
    const base = await startServer({ SARVAM_API_KEY: 'test-key' });
    const res = await realFetch(`${base}/api/asr`, {
      method: 'POST',
      headers: { 'content-type': 'audio/wav' },
      body: new Uint8Array([82, 73, 70, 70]),
    });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.transcript).toBe('ब्याज चौबीस प्रतिशत है');
    expect(json.source).toBe('sarvam');
  });

  it('maps an upstream failure to 502', async () => {
    stubUpstream(() => Promise.resolve(new Response('nope', { status: 500 })));
    const base = await startServer({ SARVAM_API_KEY: 'test-key' });
    const res = await realFetch(`${base}/api/asr`, {
      method: 'POST',
      headers: { 'content-type': 'audio/wav' },
      body: new Uint8Array([1]),
    });
    expect(res.status).toBe(502);
    expect((await res.json()).error).toBe('upstream');
  });
});
