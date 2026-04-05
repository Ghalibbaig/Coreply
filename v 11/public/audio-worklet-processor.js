/**
 * AudioWorklet processor that captures PCM 16-bit 16kHz mono audio
 * and posts it to the main thread for WebSocket streaming.
 *
 * Expects AudioContext sampleRate to be 16000.
 * Buffers 2048 samples (~128ms at 16kHz) before posting.
 */
class PCMCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._buffer = new Float32Array(2048);
    this._offset = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;

    const channelData = input[0]; // mono channel

    for (let i = 0; i < channelData.length; i++) {
      this._buffer[this._offset++] = channelData[i];

      if (this._offset >= this._buffer.length) {
        // Convert Float32 [-1,1] to Int16
        const int16 = new Int16Array(this._buffer.length);
        for (let j = 0; j < this._buffer.length; j++) {
          const s = Math.max(-1, Math.min(1, this._buffer[j]));
          int16[j] = s < 0 ? s * 0x8000 : s * 0x7FFF;
        }
        this.port.postMessage({ pcm: int16.buffer }, [int16.buffer]);
        this._buffer = new Float32Array(2048);
        this._offset = 0;
      }
    }
    return true;
  }
}

registerProcessor('pcm-capture-processor', PCMCaptureProcessor);
