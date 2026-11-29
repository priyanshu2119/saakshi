/**
 * WAV encoding for the speech-to-text copy.
 *
 * MediaRecorder gives us WebM/Opus or MP4. Speech services are inconsistent about
 * accepting those containers, and a rejected upload looks exactly like a broken
 * feature to the operator. So we decode in the browser and hand the service a
 * plain 16 kHz mono PCM16 WAV, which everything accepts.
 *
 * This copy is for transcription only. The evidence artifact stays the original
 * recording, byte for byte — a resampled file must never be what we hash.
 */

export const TARGET_SAMPLE_RATE = 16000;

const HEADER_BYTES = 44;

/**
 * Encode mono float samples as a PCM16 WAV.
 *
 * Kept pure and synchronous so it can be tested without a browser audio stack.
 */
export function encodeWavPcm16(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const buffer = new ArrayBuffer(HEADER_BYTES + samples.length * 2);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  const dataBytes = samples.length * 2;

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true); // file size minus the first 8 bytes
  writeAscii(8, 'WAVE');

  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // format 1 = PCM
  view.setUint16(22, 1, true); // one channel
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate = rate * channels * 2
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample

  writeAscii(36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = HEADER_BYTES;
  for (let i = 0; i < samples.length; i += 1) {
    // Clamp before scaling: anything outside [-1, 1] would wrap around and turn
    // a loud syllable into a click.
    const clamped = Math.max(-1, Math.min(1, samples[i] ?? 0));
    const value = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    view.setInt16(offset, Math.round(value), true);
    offset += 2;
  }

  return buffer;
}

/**
 * Decode whatever the recorder produced and re-render it as 16 kHz mono WAV.
 *
 * Throws if the browser cannot decode the container; the caller falls back to
 * sending the original bytes.
 */
export async function toWav16kMono(recording: Blob): Promise<Blob> {
  const arrayBuffer = await recording.arrayBuffer();

  const AudioCtx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) throw new Error('no audio context');

  const decoder = new AudioCtx();
  const decoded = await decoder.decodeAudioData(arrayBuffer.slice(0));
  await decoder.close();

  const frames = Math.max(1, Math.ceil(decoded.duration * TARGET_SAMPLE_RATE));
  const offline = new OfflineAudioContext(1, frames, TARGET_SAMPLE_RATE);

  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start();

  // One channel and a different rate means the graph downmixes and resamples.
  const rendered = await offline.startRendering();
  const wav = encodeWavPcm16(rendered.getChannelData(0), TARGET_SAMPLE_RATE);

  return new Blob([wav], { type: 'audio/wav' });
}