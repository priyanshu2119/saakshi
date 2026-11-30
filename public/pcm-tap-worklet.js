/*
 * PCM tap worklet.
 *
 * Lives as a static file rather than a blob: URL because the production server
 * sends `script-src 'self'`, and AudioWorklet loads are script loads. A blob:
 * worklet gets blocked by exactly the CSP that keeps the rest of the app honest.
 * Served from '/', it qualifies as 'self' with no policy change and keeps
 * working from the container and from the file-system verify page alike.
 */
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