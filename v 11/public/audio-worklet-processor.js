/**
 * AudioWorklet processor that captures PCM 16-bit 16kHz mono audio
 * and posts it to the main thread for WebSocket streaming.
 *
 * Handles downsampling from any native AudioContext sample rate to 16kHz.
 * Buffers ~100ms of 16kHz audio (1600 samples) before posting.
 */
class PCMCaptureProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this._targetRate = 16000;
    this._nativeRate = options.processorOptions?.sampleRate || sampleRate;
    this._ratio = this._nativeRate / this._targetRate;
    // Buffer ~100ms of 16kHz audio
    this._bufferSize = 1600;
    this._buffer = new Float32Array(this._bufferSize);
    this._offset = 0;
    // Track fractional sample position for accurate resampling
    this._resamplePos = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;

    const channelData = input[0]; // mono channel
    const ratio = this._ratio;

    if (ratio <= 1.001) {
      // No resampling needed (native rate is ~16kHz)
      for (let i = 0; i < channelData.length; i++) {
        this._buffer[this._offset++] = channelData[i];
        if (this._offset >= this._bufferSize) {
          this._flush();
        }
      }
    } else {
      // Downsample from native rate to 16kHz using linear interpolation
      for (let i = 0; i < channelData.length; i++) {
        this._resamplePos += 1;
        if (this._resamplePos >= ratio) {
          this._resamplePos -= ratio;
          // Linear interpolation between current and previous sample
          const frac = this._resamplePos;
          const prev = i > 0 ? channelData[i - 1] : channelData[i];
          const sample = prev + frac * (channelData[i] - prev);
          this._buffer[this._offset++] = sample;
          if (this._offset >= this._bufferSize) {
            this._flush();
          }
        }
      }
    }

    return true;
  }

  _flush() {
    // Convert Float32 [-1,1] to Int16 PCM
    const int16 = new Int16Array(this._offset);
    for (let j = 0; j < this._offset; j++) {
      const s = Math.max(-1, Math.min(1, this._buffer[j]));
      int16[j] = s < 0 ? s * 0x8000 : s * 0x7FFF;
    }
    this.port.postMessage({ pcm: int16.buffer }, [int16.buffer]);
    this._buffer = new Float32Array(this._bufferSize);
    this._offset = 0;
  }
}

registerProcessor('pcm-capture-processor', PCMCaptureProcessor);
