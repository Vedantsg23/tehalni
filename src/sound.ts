/** Wind, rain and fire, all made from noise. Nothing is recorded. */
export class Sound {
  on = false;
  private c: AudioContext | null = null;
  private out!: GainNode;
  private parts: Record<"low" | "high" | "rain" | "drops" | "fire", { gain: GainNode; filter: BiquadFilterNode }> | null = null;
  private crack = 0;

  async toggle() {
    if (!this.c) this.make();
    const c = this.c!;
    this.on = !this.on;
    if (this.on) await c.resume();
    this.out.gain.cancelScheduledValues(c.currentTime);
    this.out.gain.setTargetAtTime(this.on ? 0.5 : 0, c.currentTime, 0.25);
    if (!this.on) setTimeout(() => !this.on && c.suspend(), 1200);
  }

  private make() {
    const c = (this.c = new AudioContext()),
      long = 7,
      noise = c.createBuffer(2, c.sampleRate * long, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = noise.getChannelData(ch);
      let a = 0,
        b = 0;
      for (let i = 0; i < d.length; i++) {
        const w = Math.random() * 2 - 1;
        a = 0.985 * a + 0.15 * w; // softer than white, sharper than brown
        b = 0.7 * b + 0.3 * w;
        d[i] = a * 0.55 + b * 0.35;
      }
      // the end runs into the beginning
      const n = c.sampleRate / 2;
      for (let i = 0; i < n; i++) d[i] = d[i] * (i / n) + d[d.length - n + i] * (1 - i / n);
    }
    this.out = c.createGain();
    this.out.gain.value = 0;
    this.out.connect(c.destination);
    const part = (type: BiquadFilterType, freq: number, q: number, from: number) => {
      const s = c.createBufferSource(),
        filter = c.createBiquadFilter(),
        gain = c.createGain();
      s.buffer = noise;
      s.loop = true;
      s.loopEnd = long - 0.5;
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = q;
      gain.gain.value = 0;
      s.connect(filter).connect(gain).connect(this.out);
      s.start(0, from);
      return { gain, filter };
    };
    this.parts = {
      low: part("lowpass", 260, 0.4, 0),
      high: part("bandpass", 620, 2.6, 2),
      rain: part("highpass", 1700, 0.3, 4),
      drops: part("bandpass", 900, 0.5, 1),
      fire: part("lowpass", 340, 0.5, 3),
    };
  }

  /** Called with every picture: how strong the wind blows, how hard it rains, how near a fire burns. */
  follow(t: number, wind: number, rain: number, fire: number) {
    const { c, parts: p } = this;
    if (!c || !p || !this.on) return;
    const now = c.currentTime,
      gust = 0.55 + 0.45 * Math.sin(t * 0.31 + 1.2 * Math.sin(t * 0.13)) * Math.sin(t * 0.077 + 2),
      set = (a: AudioParam, v: number, s = 0.35) => a.setTargetAtTime(v, now, s);
    set(p.low.gain.gain, wind * (0.35 + 0.5 * gust));
    set(p.high.gain.gain, wind * wind * 0.34 * gust * gust);
    set(p.high.filter.frequency, 430 + 420 * gust * wind);
    set(p.rain.gain.gain, rain * 0.36);
    set(p.drops.gain.gain, rain * 0.3);
    set(p.fire.gain.gain, fire * (0.3 + 0.12 * Math.sin(t * 5.1) * Math.sin(t * 2.3)), 0.08);
    if (fire > 0.05 && now > this.crack) {
      // a twig breaks
      this.crack = now + 0.03 + Math.random() ** 2 * 0.7;
      const s = c.createBufferSource(),
        f = c.createBiquadFilter(),
        g = c.createGain(),
        long = 0.012 + Math.random() * 0.03;
      s.buffer = this.noise();
      f.type = "bandpass";
      f.frequency.value = 900 + Math.random() * 3200;
      f.Q.value = 1.4;
      g.gain.setValueAtTime(fire * (0.25 + Math.random() * 0.9), now);
      g.gain.exponentialRampToValueAtTime(1e-4, now + long);
      s.connect(f).connect(g).connect(this.out);
      s.start(now, Math.random() * 0.9, long + 0.02);
    }
  }
  private white: AudioBuffer | null = null;
  private noise() {
    if (this.white) return this.white;
    const c = this.c!,
      b = c.createBuffer(1, c.sampleRate, c.sampleRate),
      d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return (this.white = b);
  }
}
