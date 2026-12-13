// Synthesized sound effects with the Web Audio API: no audio files,
// no network. A tiny blip synth for footsteps, ember pickups, level
// clears and victory, plus a soft ambient hum while playing.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.hum = null;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.stopHum();
    return this.muted;
  }

  // One short oscillator blip with a pitch glide and a quick fade.
  blip(freqFrom, freqTo, seconds, type = 'sine', gain = 0.12) {
    if (this.muted) return;
    this.ensure();
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), t0 + seconds);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  step() {
    this.blip(190, 150, 0.07, 'triangle', 0.05);
  }

  blocked() {
    this.blip(110, 90, 0.09, 'square', 0.04);
  }

  ember() {
    this.blip(660, 990, 0.16, 'sine', 0.1);
    setTimeout(() => this.blip(990, 1320, 0.14, 'sine', 0.08), 70);
  }

  clear() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => setTimeout(() => this.blip(n, n, 0.22, 'triangle', 0.1), i * 110));
  }

  win() {
    const notes = [523, 659, 784, 1047, 1319, 1568];
    notes.forEach((n, i) => setTimeout(() => this.blip(n, n, 0.3, 'triangle', 0.1), i * 130));
  }

  startHum() {
    if (this.muted) return;
    this.ensure();
    if (!this.ctx || this.hum) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 55;
    g.gain.value = 0.015;
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start();
    this.hum = { osc, g };
  }

  stopHum() {
    if (!this.hum) return;
    try {
      this.hum.osc.stop();
    } catch {
      // already stopped
    }
    this.hum = null;
  }
}
