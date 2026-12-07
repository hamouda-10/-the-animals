/**
 * Procedural Web Audio ambient nature soundscape tailored to each wildlife biome.
 * Zero external audio files required; smoothly morphs pitch and wind resonance per episode.
 */
export class AmbientSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;
  private isPlaying = false;

  private ensureContext(freq: number, cutoff: number) {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(ctx.destination);

    // Filtered pink-ish noise buffer for nocturnal wind / water atmosphere
    const bufferSize = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.96300 * b1 + white * 0.2965164;
      b2 = 0.57000 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.055;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    filter.Q.value = 1.4;

    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.42;

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(master);
    noise.start();

    // Subtle deep harmonic drone
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.value = freq;

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = freq * 1.5;

    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 180;

    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.14;

    osc1.connect(droneFilter);
    osc2.connect(droneFilter);
    droneFilter.connect(droneGain);
    droneGain.connect(master);
    osc1.start();
    osc2.start();

    this.ctx = ctx;
    this.masterGain = master;
    this.droneOsc1 = osc1;
    this.droneOsc2 = osc2;
    this.noiseFilter = filter;
  }

  public toggle(freq: number, cutoff: number): boolean {
    if (!this.isPlaying) {
      this.ensureContext(freq, cutoff);
      if (!this.ctx || !this.masterGain) return false;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.28, now, 0.35);
      this.isPlaying = true;
      this.setEpisodeTone(freq, cutoff);
    } else {
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.25);
      }
      this.isPlaying = false;
    }
    return this.isPlaying;
  }

  public setEpisodeTone(freq: number, cutoff: number) {
    if (!this.ctx || !this.droneOsc1 || !this.droneOsc2 || !this.noiseFilter) return;
    const now = this.ctx.currentTime;
    this.droneOsc1.frequency.setTargetAtTime(freq, now, 0.45);
    this.droneOsc2.frequency.setTargetAtTime(freq * 1.5, now, 0.45);
    this.noiseFilter.frequency.setTargetAtTime(cutoff, now, 0.45);
  }

  public destroy() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
