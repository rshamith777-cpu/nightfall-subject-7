// Fully synthesized sound design (no asset files needed)
export class Sfx {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  muted = false;
  private noiseBuf: AudioBuffer | null = null;
  private droneStarted = false;
  private droneGain: GainNode | null = null;

  init() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.55;
      const comp = this.ctx.createDynamicsCompressor();
      this.master.connect(comp);
      comp.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 2;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.startDrone();
    } catch {
      this.ctx = null;
    }
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.55, this.ctx.currentTime, 0.05);
  }

  setTension(t: number) {
    if (this.droneGain && this.ctx && this.ctx.state === "running") {
      this.droneGain.gain.setTargetAtTime(0.05 + t * 0.12, this.ctx.currentTime, 0.4);
    }
  }

  dispose() {
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
    }
    this.ctx = null;
    this.master = null;
    this.droneGain = null;
    this.noiseBuf = null;
    this.droneStarted = false;
  }

  private startDrone() {
    if (!this.ctx || !this.master || this.droneStarted) return;
    this.droneStarted = true;
    const c = this.ctx;
    const g = c.createGain();
    g.gain.value = 0.045;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 160;
    lp.connect(g);
    g.connect(this.master);
    this.droneGain = g;
    // Warm sub-bass horror pad (sine + triangle, no harsh buzz)
    [41, 61.5, 82].forEach((f, i) => {
      const o = c.createOscillator();
      o.type = i === 1 ? "triangle" : "sine";
      o.frequency.value = f;
      o.connect(lp);
      o.start();
    });
    // Subtle eerie night wind bed
    if (this.noiseBuf) {
      const wind = c.createBufferSource();
      wind.buffer = this.noiseBuf;
      wind.loop = true;
      const bp = c.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 280;
      bp.Q.value = 2.4;
      const wg = c.createGain();
      wg.gain.value = 0.25;
      wind.connect(bp);
      bp.connect(wg);
      wg.connect(g);
      wind.start();
    }
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.06;
    const lg = c.createGain();
    lg.gain.value = 65;
    lfo.connect(lg);
    lg.connect(lp.frequency);
    lfo.start();
  }

  tone(f0: number, f1: number, dur: number, type: OscillatorType = "sine", vol = 0.3, delay = 0) {
    if (!this.ctx || !this.master || this.ctx.state !== "running") return;
    const c = this.ctx;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  noise(dur: number, freq: number, vol = 0.3, type: BiquadFilterType = "lowpass", q = 1, delay = 0) {
    if (!this.ctx || !this.master || !this.noiseBuf || this.ctx.state !== "running") return;
    const c = this.ctx;
    const t = c.currentTime + delay;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    s.playbackRate.value = 0.7 + Math.random() * 0.6;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(this.master);
    s.start(t, Math.random());
    s.stop(t + dur + 0.02);
  }

  laser(kind: string) {
    switch (kind) {
      case "pulse":
        this.tone(160, 52, 0.14, "sine", 0.22);
        this.tone(1650, 240, 0.16, "sawtooth", 0.19);
        this.tone(860, 140, 0.12, "triangle", 0.1);
        this.noise(0.06, 2200, 0.08, "highpass");
        break;
      case "arc":
        this.tone(180, 75, 0.07, "sine", 0.12);
        this.tone(2100, 520, 0.09, "sawtooth", 0.13);
        this.noise(0.04, 2800, 0.06, "bandpass", 2);
        break;
      case "scorch":
        this.tone(130, 38, 0.34, "sine", 0.32);
        this.tone(560, 65, 0.36, "sawtooth", 0.28);
        this.noise(0.32, 1900, 0.32, "lowpass");
        break;
      case "rail":
        this.tone(180, 2600, 0.12, "sine", 0.26);
        this.tone(120, 32, 0.65, "sine", 0.36, 0.08);
        this.tone(2500, 45, 0.7, "sawtooth", 0.28, 0.1);
        this.noise(0.65, 700, 0.36, "lowpass", 1, 0.1);
        break;
    }
  }

  empty() {
    this.tone(180, 120, 0.06, "square", 0.1);
  }
  hit() {
    const k = 0.92 + Math.random() * 0.16;
    this.tone(900 * k, 1300 * k, 0.05, "square", 0.08);
    this.noise(0.03, 2400, 0.06, "highpass");
  }
  kill() {
    this.tone(500, 90, 0.25, "sawtooth", 0.18);
    this.noise(0.25, 900, 0.2);
  }
  hurt() {
    this.tone(120, 50, 0.3, "sawtooth", 0.35);
    this.noise(0.2, 500, 0.4);
  }
  pickup() {
    this.tone(660, 990, 0.1, "triangle", 0.2);
    this.tone(990, 1320, 0.12, "triangle", 0.2, 0.08);
  }
  objective() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, f, 0.25, "triangle", 0.2, i * 0.09));
  }
  ui() {
    this.tone(700, 1100, 0.06, "square", 0.06);
  }
  flashClick(on: boolean) {
    this.tone(on ? 1400 : 950, on ? 1850 : 620, 0.035, "triangle", 0.14);
    this.noise(0.025, 3400, 0.08, "highpass");
  }
  swap() {
    this.tone(520, 880, 0.05, "triangle", 0.11);
    this.noise(0.03, 2000, 0.05, "bandpass", 2);
  }
  ambientChirp() {
    const f = 1800 + Math.random() * 1100;
    this.tone(f, f * 0.72, 0.14, "sine", 0.045);
    this.tone(f * 1.12, f * 0.85, 0.12, "sine", 0.035, 0.16);
  }
  step(sprint: boolean) {
    this.noise(0.08, sprint ? 420 : 300, sprint ? 0.12 : 0.08);
  }
  growl(big = false) {
    const base = big ? 55 : 95;
    this.tone(base, base * 0.55, big ? 1.1 : 0.5, "sawtooth", big ? 0.4 : 0.22);
    this.tone(base * 1.5, base * 0.7, big ? 1.0 : 0.4, "square", big ? 0.15 : 0.07);
    this.noise(big ? 0.9 : 0.4, 400, big ? 0.3 : 0.12, "bandpass", 3);
  }
  screech() {
    this.tone(2200, 3400, 0.18, "sawtooth", 0.1);
    this.tone(3000, 1200, 0.25, "square", 0.05, 0.05);
  }
  whisper() {
    this.noise(0.8, 2600, 0.12, "bandpass", 8);
  }
  heartbeat() {
    this.tone(70, 40, 0.14, "sine", 0.5);
    this.tone(60, 35, 0.16, "sine", 0.4, 0.17);
  }
  thunder() {
    this.noise(2.2, 260, 0.7, "lowpass", 1);
    this.tone(60, 30, 1.8, "sawtooth", 0.2);
  }
  twist() {
    this.tone(110, 36, 1.4, "sawtooth", 0.32);
    this.tone(440, 415, 0.9, "triangle", 0.14, 0.15);
    this.tone(622, 587, 0.9, "sine", 0.12, 0.22);
    this.noise(0.6, 1400, 0.14, "bandpass", 3);
  }
  surge() {
    this.tone(920, 140, 0.28, "sawtooth", 0.22);
    this.noise(0.24, 3200, 0.2, "highpass");
  }
  explosion() {
    this.noise(0.9, 700, 0.7, "lowpass");
    this.tone(120, 30, 0.8, "sawtooth", 0.4);
  }
  slam() {
    this.noise(0.8, 300, 0.8, "lowpass");
    this.tone(70, 25, 0.9, "sine", 0.6);
  }
  spit() {
    this.tone(300, 900, 0.3, "sawtooth", 0.18);
  }
  powerUp() {
    this.tone(80, 600, 1.5, "sawtooth", 0.25);
    this.tone(160, 1200, 1.5, "triangle", 0.15);
  }
}
