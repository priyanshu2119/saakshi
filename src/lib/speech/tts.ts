/**
 * Text to speech with a deliberate fallback chain.
 *
 *   1. the server route, which uses Sarvam and sounds natural in Hindi
 *   2. the browser's own speech synthesis, which needs no key and no network
 *      beyond what the browser already has
 *   3. nothing — the caller shows the text instead and says so plainly
 *
 * The caller always learns which one actually ran, so the UI never claims a voice
 * that did not speak.
 */

export type TtsMode = 'sarvam' | 'browser' | 'none';

export interface SpokenResult {
  mode: TtsMode;
  /** Present when mode is 'none', so the UI can explain itself. */
  reason?: string;
}

let currentAudio: HTMLAudioElement | null = null;

/** Stop anything already speaking before starting the next line. */
export function stopSpeaking(): void {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.src = '';
    currentAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function base64ToBlob(base64: string, mime: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

async function speakWithServer(text: string, lang: string): Promise<boolean> {
  try {
    const response = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text, lang }),
    });
    if (!response.ok) return false;

    const payload = (await response.json()) as { audio_base64?: string; mime?: string };
    if (!payload.audio_base64) return false;

    const blob = base64ToBlob(payload.audio_base64, payload.mime ?? 'audio/wav');
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    currentAudio = audio;

    try {
      await new Promise<void>((resolve, reject) => {
        audio.onended = () => resolve();
        audio.onerror = () => reject(new Error('audio playback failed'));
        void audio.play().catch(reject);
      });
      return true;
    } catch {
      return false;
    } finally {
      // Revoke on every path: a playback failure must not leak the object URL.
      URL.revokeObjectURL(url);
      if (currentAudio === audio) currentAudio = null;
    }
  } catch {
    return false;
  }
}

function pickHindiVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang === 'hi-IN') ??
    voices.find((v) => v.lang.startsWith('hi')) ??
    null
  );
}

async function speakWithBrowser(text: string, lang: string): Promise<'browser' | 'no-hindi-voice'> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return 'no-hindi-voice';

  const voice = pickHindiVoice();
  // A phone with no Hindi voice installed will read Devanagari as gibberish, so
  // we would rather stay silent and show the text.
  if (!voice) return 'no-hindi-voice';

  await new Promise<void>((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.voice = voice;
    utterance.rate = 0.9;
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    window.speechSynthesis.speak(utterance);
  });

  return 'browser';
}

export async function speak(text: string, lang = 'hi-IN'): Promise<SpokenResult> {
  const trimmed = text.trim();
  if (!trimmed) return { mode: 'none', reason: 'nothing to say' };

  stopSpeaking();

  if (await speakWithServer(trimmed, lang)) {
    return { mode: 'sarvam' };
  }

  const browserResult = await speakWithBrowser(trimmed, lang);
  if (browserResult === 'browser') {
    return { mode: 'browser' };
  }

  return { mode: 'none', reason: 'no Hindi voice on this device and no server key' };
}