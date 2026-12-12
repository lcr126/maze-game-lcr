// Tiny WebAudio synth for game sounds: no audio files, no network.
// All sounds are short oscillator blips shaped by a gain envelope.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return false;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return true;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  blip(freq, dur, type, vol, slideTo) {
    if (this.muted || !this.ensure()) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  step() { this.blip(190, 0.05, 'triangle', 0.05); }
  ember() { this.blip(660, 0.12, 'sine', 0.12, 990); }
  bump() { this.blip(120, 0.07, 'square', 0.06, 80); }
  exit() {
    this.blip(523, 0.14, 'sine', 0.12);
    setTimeout(() => this.blip(659, 0.14, 'sine', 0.12), 110);
    setTimeout(() => this.blip(784, 0.22, 'sine', 0.14), 220);
  }
  win() {
    [523, 659, 784, 1047].forEach((f, i) =>
      setTimeout(() => this.blip(f, 0.25, 'sine', 0.13), i * 140));
  }
}
