import { describe, it, expect } from 'vitest';
import { encodeWavPcm16, TARGET_SAMPLE_RATE } from '../src/lib/capture/wav';

function ascii(view: DataView, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i += 1) out += String.fromCharCode(view.getUint8(offset + i));
  return out;
}

describe('WAV encoding', () => {
  const samples = new Float32Array([0, 0.5, -0.5, 1, -1]);

  it('writes a canonical RIFF/WAVE header', () => {
    const view = new DataView(encodeWavPcm16(samples, TARGET_SAMPLE_RATE));

    expect(ascii(view, 0, 4)).toBe('RIFF');
    expect(ascii(view, 8, 4)).toBe('WAVE');
    expect(ascii(view, 12, 4)).toBe('fmt ');
    expect(ascii(view, 36, 4)).toBe('data');
  });

  it('declares mono, 16-bit PCM at the requested rate', () => {
    const view = new DataView(encodeWavPcm16(samples, TARGET_SAMPLE_RATE));

    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(16000);
    expect(view.getUint16(34, true)).toBe(16); // bits per sample
  });

  it('sizes the file as 44 header bytes plus two bytes per sample', () => {
    const buffer = encodeWavPcm16(samples, TARGET_SAMPLE_RATE);
    const view = new DataView(buffer);

    expect(buffer.byteLength).toBe(44 + samples.length * 2);
    expect(view.getUint32(40, true)).toBe(samples.length * 2);
    expect(view.getUint32(4, true)).toBe(36 + samples.length * 2);
  });

  it('scales full-scale samples to the extremes without wrapping', () => {
    const view = new DataView(encodeWavPcm16(new Float32Array([1, -1]), TARGET_SAMPLE_RATE));

    expect(view.getInt16(44, true)).toBe(32767);
    expect(view.getInt16(46, true)).toBe(-32768);
  });

  it('clamps out-of-range input instead of wrapping it', () => {
    // A value beyond 1.0 would wrap to a large negative if scaled blindly, which
    // sounds like a click and can wreck a transcript.
    const view = new DataView(encodeWavPcm16(new Float32Array([1.8, -1.8]), TARGET_SAMPLE_RATE));

    expect(view.getInt16(44, true)).toBe(32767);
    expect(view.getInt16(46, true)).toBe(-32768);
  });

  it('encodes silence as zero', () => {
    const view = new DataView(encodeWavPcm16(new Float32Array([0, 0]), TARGET_SAMPLE_RATE));

    expect(view.getInt16(44, true)).toBe(0);
    expect(view.getInt16(46, true)).toBe(0);
  });

  it('handles an empty clip without producing a malformed header', () => {
    const buffer = encodeWavPcm16(new Float32Array([]), TARGET_SAMPLE_RATE);
    const view = new DataView(buffer);

    expect(buffer.byteLength).toBe(44);
    expect(ascii(view, 0, 4)).toBe('RIFF');
    expect(view.getUint32(40, true)).toBe(0);
  });
});