/**
 * Raw PCM capture, tapped off the live microphone stream.
 *
 * Why this exists: MediaRecorder only produces WebM or MP4, Chrome's
 * decodeAudioData cannot demux either of those WebM variants, and Sarvam rejects
 * WebM outright with "Invalid file type". So the only reliable route to a
 * transcribable file is to never enter a container at all — read the samples off
 * the stream while it is live and encode WAV ourselves.
 *
 * This runs alongside the MediaRecorder, not instead of it. The recording stays
 * the evidence artifact, byte for byte; the PCM tap only produces the processing
 * copy that goes to the speech service.
 */

import { encodeWavPcm16, TARGET_SAMPLE_RATE } from './wav';

const WORKLET_SOURCE = `
class PcmTap extends AudioWorkletProcessor {
  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (channel && channel.length) {
      // Copy: the render quantum buffer is reused by the engine.
      this.port.postMessage(new Float32Array(channel));
    }
    return true;
  }
}
registerProcessor('pcm-tap', PcmTap);
`;

export class PcmTap {
  private context: AudioContext | null = null;
  private node: AudioWorkletNode | ScriptProcessorNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private chunks: Float32Array[] = [];
  private sampleRate = 48000;
  private stopped = false;

  get isRunning(): boolean {
    return this.node !== null && !this.stopped;
  }

  /**
   * Begin tapping. Returns false rather than throwing when the browser will not
   * give us an audio graph, so a caller can carry on with recording alone.
   */
  async start(stream: MediaStream): Promise<boolean> {
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    try {
      const context = new AudioCtx();
      // Autoplay policy: a tap created off a user gesture is already running, but
      // ask anyway because a suspended context silently captures nothing.
      if (context.state === 'suspended') await context.resume();

      this.sampleRate = context.sampleRate;
      const source = context.createMediaStreamSource(stream);

      const node = await this.createWorkletNode(context);
      if (!node) {
        await context.close();
        return false;
      }

      source.connect(node);
      // A worklet with no destination is not pulled by the engine, so route the
      // tap to a muted gain node to keep it processing without echoing audio back.
      const silence = context.createGain();
      silence.gain.value = 0;
      node.connect(silence);
      silence.connect(context.destination);

      this.context = context;
      this.source = source;
      this.node = node;
      return true;
    } catch {
      await this.context?.close().catch(() => undefined);
      this.context = null;
      this.node = null;
      this.source = null;
      return false;
    }
  }

  private async createWorkletNode(
    context: AudioContext
  ): Promise<AudioWorkletNode | ScriptProcessorNode | null> {
    if (context.audioWorklet) {
      try {
        const url = URL.createObjectURL(
          new Blob([WORKLET_SOURCE], { type: 'application/javascript' })
        );
        await context.audioWorklet.addModule(url);
        URL.revokeObjectURL(url);

        const worklet = new AudioWorkletNode(context, 'pcm-tap');
        worklet.port.onmessage = (event: MessageEvent<Float32Array>) => {
          if (!this.stopped && event.data) this.chunks.push(event.data);
        };
        return worklet;
      } catch {
        // Fall through to the deprecated node rather than losing transcription.
      }
    }

    // ScriptProcessor is deprecated but present everywhere, and at 16 kHz mono
    // the cost is irrelevant. Reliability beats purity for this tap.
    try {
      const processor = context.createScriptProcessor(4096, 1, 1);
      processor.onaudioprocess = (event) => {
        if (this.stopped) return;
        this.chunks.push(new Float32Array(event.inputBuffer.getChannelData(0)));
      };
      return processor;
    } catch {
      return null;
    }
  }

  /** Stop tapping and return a 16 kHz mono WAV, or null if nothing was captured. */
  async finish(): Promise<Blob | null> {
    if (!this.isRunning) return null;
    this.stopped = true;

    const chunks = this.chunks;
    const capturedRate = this.sampleRate;

    this.dispose();

    const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    if (total === 0) return null;

    const merged = new Float32Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }

    const resampled = await resampleTo16k(merged, capturedRate);
    return new Blob([encodeWavPcm16(resampled, TARGET_SAMPLE_RATE)], { type: 'audio/wav' });
  }

  /** Release everything without producing a file. */
  cancel(): void {
    this.stopped = true;
    this.chunks = [];
    this.dispose();
  }

  private dispose(): void {
    try {
      if (this.node instanceof ScriptProcessorNode) this.node.onaudioprocess = null;
      if (this.node instanceof AudioWorkletNode) this.node.port.onmessage = null;
      (this.node as AudioNode | null)?.disconnect();
    } catch {
      /* already disconnected */
    }
    try {
      this.source?.disconnect();
    } catch {
      /* already disconnected */
    }
    void this.context?.close().catch(() => undefined);
    this.node = null;
    this.source = null;
    this.context = null;
  }
}

/**
 * Resample float samples to 16 kHz.
 *
 * Uses an OfflineAudioContext fed from an AudioBuffer, which resamples without
 * ever touching decodeAudioData — the API that cannot read our containers.
 */
async function resampleTo16k(samples: Float32Array, fromRate: number): Promise<Float32Array> {
  if (fromRate === TARGET_SAMPLE_RATE) return samples;

  try {
    const frames = Math.max(1, Math.ceil((samples.length / fromRate) * TARGET_SAMPLE_RATE));
    const offline = new OfflineAudioContext(1, frames, TARGET_SAMPLE_RATE);

    const buffer = offline.createBuffer(1, samples.length, fromRate);
    // copyToChannel insists on an ArrayBuffer-backed view, so hand it a fresh copy
    // rather than a view that might sit over a shared buffer.
    const forChannel = new Float32Array(samples.length);
    forChannel.set(samples);
    buffer.copyToChannel(forChannel, 0);

    const source = offline.createBufferSource();
    source.buffer = buffer;
    source.connect(offline.destination);
    source.start();

    // One channel and a different rate means the graph downmixes and resamples.
    const rendered = await offline.startRendering();
    const channel = rendered.getChannelData(0);
    // Copy into a plain ArrayBuffer-backed array; the rendered channel may be a
    // view over a possibly-shared buffer, which the type system rightly rejects.
    const out = new Float32Array(channel.length);
    out.set(channel);
    return out;
  } catch {
    // Last resort: drop every nth sample rather than failing the transcription.
    const ratio = fromRate / TARGET_SAMPLE_RATE;
    const out = new Float32Array(Math.max(1, Math.floor(samples.length / ratio)));
    for (let i = 0; i < out.length; i += 1) out[i] = samples[Math.floor(i * ratio)] ?? 0;
    return out;
  }
}