// Lightweight procedural Web Audio synthesizer for crisp arcade feedback (zero external audio dependencies)

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastShotTime = 0;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _tone(freq, endFreq, duration, type = 'triangle', volume = 0.08, delay = 0) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  _noise(duration, volume = 0.08, filterFreq = 900) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const sampleCount = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / sampleCount, 1.4);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  playShot(isTurret = false) {
    if (this.muted || !this.ctx) return;
    const t = performance.now();
    if (t - this.lastShotTime < 48) return;
    this.lastShotTime = t;
    if (isTurret) {
      this._tone(520, 180, 0.06, 'square', 0.032);
    } else {
      this._tone(680, 240, 0.075, 'triangle', 0.055);
    }
  }

  playHit() {
    this._tone(210, 95, 0.05, 'sawtooth', 0.03);
  }

  playBuild() {
    this._tone(320, 480, 0.08, 'triangle', 0.09, 0);
    this._tone(480, 660, 0.11, 'triangle', 0.09, 0.07);
  }

  playCoin() {
    this._tone(880, 1320, 0.09, 'sine', 0.06);
  }

  playXp() {
    this._tone(620 + Math.random() * 140, 940, 0.06, 'sine', 0.035);
  }

  playLevelUp() {
    this._tone(440, 440, 0.12, 'triangle', 0.09, 0);
    this._tone(554, 554, 0.12, 'triangle', 0.09, 0.09);
    this._tone(659, 659, 0.12, 'triangle', 0.09, 0.18);
    this._tone(880, 880, 0.25, 'triangle', 0.10, 0.27);
  }

  playNightStart() {
    this._tone(260, 130, 0.35, 'sawtooth', 0.08, 0);
    this._tone(195, 110, 0.45, 'triangle', 0.09, 0.18);
  }

  playDawn() {
    this._tone(392, 392, 0.15, 'sine', 0.08, 0);
    this._tone(494, 494, 0.15, 'sine', 0.08, 0.12);
    this._tone(587, 784, 0.32, 'sine', 0.09, 0.24);
  }

  playExplosion() {
    this._noise(0.32, 0.14, 480);
    this._tone(120, 36, 0.28, 'sine', 0.12);
  }

  playLaser() {
    this._tone(960, 320, 0.22, 'sawtooth', 0.06);
  }

  playFrost() {
    this._tone(1200, 620, 0.14, 'sine', 0.05);
  }

  playEmp() {
    this._tone(420, 140, 0.22, 'sawtooth', 0.07);
    this._tone(840, 260, 0.16, 'triangle', 0.04, 0.04);
  }

  playTitan() {
    this._tone(180, 420, 0.25, 'sawtooth', 0.11, 0);
    this._tone(420, 740, 0.35, 'square', 0.09, 0.18);
    this._noise(0.4, 0.1, 700);
  }

  playBossWarn() {
    for (let i = 0; i < 3; i++) {
      this._tone(340, 220, 0.18, 'sawtooth', 0.09, i * 0.24);
    }
  }

  playDash() {
    this._tone(320, 760, 0.11, 'sine', 0.06);
  }

  playDamage() {
    this._tone(150, 70, 0.14, 'sawtooth', 0.09);
  }
}

export const sound = new SoundEngine();
