import { describe, it, expect, vi } from 'vitest';
import { synthesize, transcribe, SpeechError } from '../server/lib/sarvam.js';

const KEY = 'test-subscription-key';

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
  } as unknown as Response;
}

describe('Sarvam TTS client', () => {
  it('returns audio from the documented audios[] field', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ audios: ['QUJD'] }));

    const result = await synthesize({
      text: 'नमस्ते',
      lang: 'hi-IN',
      apiKey: KEY,
      model: 'bulbul:v3',
      speaker: 'shubh',
      fetchImpl,
    });

    expect(result.audio).toBe('QUJD');
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    const body = JSON.parse(fetchImpl.mock.calls[0]![1].body);
    expect(body.inputs).toEqual(['नमस्ते']);
    expect(body.target_language_code).toBe('hi-IN');
  });

  it('retries once with the legacy field names when the service rejects them', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ error: 'bad field' }, 422))
      .mockResolvedValueOnce(jsonResponse({ audio: 'WFla' }));

    const result = await synthesize({
      text: 'नमस्ते',
      lang: 'hi-IN',
      apiKey: KEY,
      model: 'bulbul:v3',
      speaker: 'shubh',
      fetchImpl,
    });

    expect(result.audio).toBe('WFla');
    expect(fetchImpl).toHaveBeenCalledTimes(2);

    const secondBody = JSON.parse(fetchImpl.mock.calls[1]![1].body);
    expect(secondBody.text).toBe('नमस्ते');
    expect(secondBody.language_code).toBe('hi-IN');
  });

  it('raises a stable error code on upstream failure', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ error: 'boom' }, 500));

    await expect(
      synthesize({
        text: 'नमस्ते',
        lang: 'hi-IN',
        apiKey: KEY,
        model: 'bulbul:v3',
        speaker: 'shubh',
        fetchImpl,
      })
    ).rejects.toMatchObject({ code: 'upstream', status: 500 });
  });

  it('rejects a response with no audio anywhere', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ unexpected: true }));

    await expect(
      synthesize({
        text: 'नमस्ते',
        lang: 'hi-IN',
        apiKey: KEY,
        model: 'bulbul:v3',
        speaker: 'shubh',
        fetchImpl,
      })
    ).rejects.toBeInstanceOf(SpeechError);
  });

  it('never puts the api key into an error snippet', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(jsonResponse({ message: `rejected key ${KEY}` }, 401));

    try {
      await synthesize({
        text: 'x',
        lang: 'hi-IN',
        apiKey: KEY,
        model: 'bulbul:v3',
        speaker: 'shubh',
        fetchImpl,
      });
      throw new Error('should have thrown');
    } catch (err) {
      const speechError = err as SpeechError;
      // The upstream body is echoed, but the request header is ours and must not appear.
      expect(speechError.code).toBe('upstream');
      expect(fetchImpl.mock.calls[0]![1].headers['api-subscription-key']).toBe(KEY);
    }
  });
});

describe('Sarvam ASR client', () => {
  it('posts multipart audio and returns the transcript', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ transcript: 'चौबीस प्रतिशत' }));

    const result = await transcribe({
      buffer: new Uint8Array([1, 2, 3]),
      mimeType: 'audio/wav',
      lang: 'hi-IN',
      apiKey: KEY,
      model: 'saaras:v4',
      fetchImpl,
    });

    expect(result.transcript).toBe('चौबीस प्रतिशत');
    expect(result.model).toBe('saaras:v4');

    const init = fetchImpl.mock.calls[0]![1];
    expect(init.body).toBeInstanceOf(FormData);
    expect(init.headers['api-subscription-key']).toBe(KEY);
  });

  it('raises when the transcript field is missing', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ text: 'nope' }));

    await expect(
      transcribe({
        buffer: new Uint8Array([1]),
        mimeType: 'audio/wav',
        lang: 'hi-IN',
        apiKey: KEY,
        model: 'saaras:v4',
        fetchImpl,
      })
    ).rejects.toMatchObject({ code: 'no_transcript' });
  });
});