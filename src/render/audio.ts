import type { CombatEvent } from "../combat/types";
export class Audio {
  ctx: AudioContext | null = null;
  muted = false;
  master: GainNode | null = null;
  unlock() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.22;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }
  tone(
    freq: number,
    duration: number,
    volume: number,
    type: OscillatorType = "sine",
    end = 40,
    delay = 0,
  ) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay,
      o = this.ctx.createOscillator(),
      g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(end, t + duration);
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    o.connect(g);
    g.connect(this.master!);
    o.start(t);
    o.stop(t + duration);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
  }
  noise(duration: number, volume: number, cutoff: number) {
    if (!this.ctx || this.muted) return;
    const n = this.ctx.createBuffer(
        1,
        this.ctx.sampleRate * duration,
        this.ctx.sampleRate,
      ),
      data = n.getChannelData(0);
    for (let i = 0; i < data.length; i++)
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2;
    const s = this.ctx.createBufferSource(),
      filter = this.ctx.createBiquadFilter(),
      g = this.ctx.createGain();
    s.buffer = n;
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    g.gain.value = volume;
    s.connect(filter);
    filter.connect(g);
    g.connect(this.master!);
    s.start();
    s.onended = () => {
      s.disconnect();
      filter.disconnect();
      g.disconnect();
    };
  }
  play(e: CombatEvent) {
    const profile = {
      jab: [220, 0.085, 3800],
      straight: [150, 0.13, 3000],
      upper: [95, 0.23, 1900],
      sweep: [125, 0.14, 1200],
      counter: [105, 0.2, 2100],
      air: [185, 0.12, 2400],
    }[
      e.comboStage === 3
        ? "counter"
        : e.comboStage === 2
          ? "straight"
          : (e.move ?? "jab")
    ];
    const weight =
      e.character === "iwa" || e.character === "yue"
        ? 0.8
        : e.character === "sumi"
          ? 1.15
          : 1;
    if (e.kind === "swing") this.noise(profile[1] * 0.6, 0.13, profile[2]);
    if (e.kind === "grab" || e.kind === "tech") {
      this.noise(0.1, 0.32, 650);
      this.tone(125, 0.09, 0.3, "triangle", 65);
    }
    if (e.kind === "jump") this.noise(0.07, 0.1, 600);
    if (e.kind === "land") {
      this.noise(0.09, 0.15, 500);
      this.tone(85, 0.08, 0.15, "sine", 40);
    }
    if (e.kind === "hit") {
      this.tone(profile[0] * weight, profile[1], 0.8, "sine", 33);
      this.noise(profile[1], 0.75, profile[2]);
      this.tone(740, 0.025, 0.15, "square", 210);
    }
    if (e.kind === "block") {
      this.noise(0.055, 0.3, 1400);
      this.tone(680, 0.075, 0.28, "triangle", 260);
    }
    if (e.kind === "start") {
      this.tone(370, 0.13, 0.3, "square", 370);
      this.tone(740, 0.18, 0.25, "square", 740, 0.15);
    }
    if (e.kind === "ko") {
      this.tone(180, 0.65, 0.7, "sawtooth", 30);
      this.noise(0.4, 0.3, 700);
    }
  }
}
