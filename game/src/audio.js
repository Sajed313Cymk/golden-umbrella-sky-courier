export class FlightAudio {
  constructor() {
    this.context = null;
    this.engine = null;
    this.wind = null;
    this.master = null;
  }

  start() {
    if (this.context) {
      this.context.resume();
      return;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.context = new AudioContext();
    this.master = this.context.createGain();
    this.master.gain.value = 0.16;
    this.master.connect(this.context.destination);

    this.engine = this.context.createOscillator();
    this.engine.type = "sawtooth";
    const engineFilter = this.context.createBiquadFilter();
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = 420;
    const engineGain = this.context.createGain();
    engineGain.gain.value = 0.035;
    this.engine.connect(engineFilter).connect(engineGain).connect(this.master);
    this.engine.start();

    const noise = this.context.createBuffer(1, this.context.sampleRate * 2, this.context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    this.wind = this.context.createBufferSource();
    this.wind.buffer = noise;
    this.wind.loop = true;
    const windFilter = this.context.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = 900;
    const windGain = this.context.createGain();
    windGain.gain.value = 0.018;
    this.wind.connect(windFilter).connect(windGain).connect(this.master);
    this.wind.start();
  }

  update(speed, throttle, storm) {
    if (!this.context) return;
    const now = this.context.currentTime;
    this.engine.frequency.setTargetAtTime(58 + throttle * 74 + speed * 0.08, now, 0.08);
    this.master.gain.setTargetAtTime(0.12 + throttle * 0.05 + storm * 0.035, now, 0.12);
  }

  chime(success = true) {
    if (!this.context) return;
    const notes = success ? [659.25, 987.77] : [196, 146.83];
    notes.forEach((frequency, index) => {
      const oscillator = this.context.createOscillator();
      const gain = this.context.createGain();
      const start = this.context.currentTime + index * 0.09;
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.11, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.38);
      oscillator.connect(gain).connect(this.master);
      oscillator.start(start);
      oscillator.stop(start + 0.42);
    });
  }
}
