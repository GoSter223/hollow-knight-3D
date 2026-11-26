import { BiomeId } from './types';

/**
 * Procedural Hallownest Soundtrack & Combat SFX Synthesizer
 * Uses Web Audio API with custom cavern convolution reverb — zero external MP3 failures.
 */
class HallownestAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;

  private muted = false;
  private currentTrack: BiomeId | 'boss_grimm' | 'boss_godhome' | 'boss_intense' | null = null;
  private musicTimer: number | null = null;
  private stepIndex = 0;

  public init() {
    if (this.ctx || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.75;
    this.masterGain.connect(this.ctx.destination);

    // Build spacious Hallownest cavern impulse response
    this.reverbNode = this.createCavernReverb(2.6, 2.4);
    const reverbWet = this.ctx.createGain();
    reverbWet.gain.value = 0.42;
    this.reverbNode.connect(reverbWet);
    reverbWet.connect(this.masterGain);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.28;
    this.musicGain.connect(this.masterGain);
    this.musicGain.connect(this.reverbNode);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.58;
    this.sfxGain.connect(this.masterGain);
  }

  public resume() {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.75, this.ctx.currentTime, 0.08);
    }
  }

  private createCavernReverb(duration: number, decay: number): ConvolverNode {
    const ctx = this.ctx!;
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * duration);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    const convolver = ctx.createConvolver();
    convolver.buffer = impulse;
    return convolver;
  }

  public setMusicTheme(theme: BiomeId | 'boss_grimm' | 'boss_godhome' | 'boss_intense') {
    this.resume();
    if (this.currentTrack === theme) return;
    this.currentTrack = theme;
    this.stepIndex = 0;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }

    const tempoMs =
      theme === 'boss_grimm'
        ? 210
        : theme === 'boss_godhome' || theme === 'boss_intense'
        ? 250
        : theme === 'city_of_tears'
        ? 410
        : theme === 'greenpath'
        ? 460
        : theme === 'dirtmouth'
        ? 680
        : 540;

    this.musicTimer = window.setInterval(() => {
      this.playMusicStep();
    }, tempoMs);
  }

  private playMusicStep() {
    if (!this.ctx || !this.musicGain || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const i = this.stepIndex++;

    // Scales in Hz (D minor / C minor / G Dorian / F# Phrygian Dominant for Grimm)
    if (this.currentTrack === 'dirtmouth') {
      // Lonely melancholic piano melody + cello root (Dirtmouth motif feel)
      const notes = [293.66, 349.23, 440.0, 466.16, 440.0, 349.23, 329.63, 293.66, 261.63, 293.66, 349.23, 392.0];
      const freq = notes[i % notes.length];
      if (i % 2 === 0 || i % 5 === 0) {
        this.playPianoNote(freq, 1.4, 0.16, t);
      }
      if (i % 8 === 0) {
        const bass = [73.42, 65.41, 58.27, 65.41][Math.floor(i / 8) % 4];
        this.playPadDrone(bass, 4.2, 0.12, t);
      }
    } else if (this.currentTrack === 'city_of_tears') {
      // Soaring melancholic C-minor soprano/piano arpeggio (City of Tears motif feel)
      const notes = [261.63, 392.0, 466.16, 523.25, 622.25, 587.33, 523.25, 392.0, 311.13, 392.0, 466.16, 523.25];
      this.playPianoNote(notes[i % notes.length], 1.65, 0.16, t, 'sine');
      if (i % 6 === 0) {
        const bass = [130.81, 103.83, 116.54, 98.0][Math.floor(i / 6) % 4];
        this.playPadDrone(bass, 3.2, 0.13, t);
      }
    } else if (this.currentTrack === 'greenpath') {
      const notes = [392.0, 440.0, 493.88, 587.33, 659.25, 587.33, 493.88, 440.0];
      this.playPianoNote(notes[i % notes.length], 1.1, 0.14, t, 'triangle');
      if (i % 6 === 0) {
        this.playPadDrone(196.0, 2.6, 0.09, t);
      }
    } else if (this.currentTrack === 'fog_canyon') {
      const notes = [523.25, 659.25, 783.99, 987.77, 783.99, 659.25];
      if (i % 2 === 0) {
        this.playPianoNote(notes[(i / 2) % notes.length], 1.8, 0.11, t, 'sine');
      }
      if (i % 8 === 0) this.playPadDrone(130.81, 3.8, 0.1, t);
    } else if (this.currentTrack === 'boss_grimm' || this.currentTrack === 'crimson_tent') {
      // Gothic 6/8 harpsichord/organ ostinato
      const isBoss = this.currentTrack === 'boss_grimm';
      const ostinato = [185.0, 220.0, 277.18, 293.66, 277.18, 220.0, 185.0, 246.94, 277.18, 369.99, 329.63, 277.18];
      const freq = ostinato[i % ostinato.length] * (isBoss ? 2 : 1);
      this.playHarpsichord(freq, isBoss ? 0.24 : 0.35, isBoss ? 0.14 : 0.08, t);
      if (i % 6 === 0) {
        const bass = [92.5, 110.0, 73.42, 82.41][Math.floor(i / 6) % 4];
        this.playPadDrone(bass, 1.3, isBoss ? 0.2 : 0.11, t, 'sawtooth');
      }
    } else if (this.currentTrack === 'boss_godhome' || this.currentTrack === 'godhome' || this.currentTrack === 'dream_realm') {
      const isBoss = this.currentTrack === 'boss_godhome';
      const notes = [329.63, 392.0, 493.88, 587.33, 659.25, 587.33, 493.88, 440.0];
      this.playPianoNote(notes[i % notes.length], isBoss ? 0.45 : 1.3, isBoss ? 0.16 : 0.12, t, 'triangle');
      if (i % 4 === 0 && isBoss) {
        this.playTimpani(82.41, t);
      } else if (i % 8 === 0) {
        this.playPadDrone(164.81, 3.0, 0.12, t);
      }
    } else if (this.currentTrack === 'boss_intense') {
      const notes = [146.83, 174.61, 220.0, 233.08, 220.0, 174.61];
      this.playHarpsichord(notes[i % notes.length] * 2, 0.28, 0.13, t);
      if (i % 4 === 0) this.playTimpani(73.42, t);
    } else {
      // Crossroads eerie chimes
      const notes = [261.63, 311.13, 392.0, 415.3, 392.0, 311.13];
      if (i % 2 === 0) {
        this.playPianoNote(notes[(i / 2) % notes.length], 1.5, 0.12, t, 'sine');
      }
      if (i % 8 === 0) this.playPadDrone(65.41, 4.0, 0.12, t);
    }
  }

  private playPianoNote(freq: number, dur: number, vol: number, time: number, type: OscillatorType = 'triangle') {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq * 2, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 3.5, time);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.2, time + dur);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    const subGain = ctx.createGain();
    subGain.gain.value = 0.22;

    osc.connect(filter);
    sub.connect(subGain);
    subGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain!);

    osc.start(time);
    sub.start(time);
    osc.stop(time + dur + 0.05);
    sub.stop(time + dur + 0.05);
  }

  private playHarpsichord(freq: number, dur: number, vol: number, time: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq * 2.4, time);
    filter.Q.value = 1.8;

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain!);
    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  private playPadDrone(freq: number, dur: number, vol: number, time: number, type: OscillatorType = 'sine') {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(280, time);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + dur * 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain!);
    osc.start(time);
    osc.stop(time + dur + 0.05);
  }

  private playTimpani(freq: number, time: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.45, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.18);
    gain.gain.setValueAtTime(0.2, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.35);
    osc.connect(gain);
    gain.connect(this.musicGain!);
    osc.start(time);
    osc.stop(time + 0.38);
  }

  // ==================== CRISP GAMEPLAY SFX ====================

  private createNoiseBurst(dur: number, filterFreq: number, filterType: BiquadFilterType, vol: number) {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    const bufSize = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 1.5);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, t);
    filter.Q.value = 1.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(t);
  }

  public playSlash(heavy = false) {
    this.resume();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    this.createNoiseBurst(heavy ? 0.22 : 0.11, heavy ? 1600 : 2600, 'bandpass', heavy ? 0.45 : 0.3);

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 520 : 780, t);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 140 : 210, t + (heavy ? 0.2 : 0.095));
    gain.gain.setValueAtTime(heavy ? 0.3 : 0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (heavy ? 0.21 : 0.1));
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  public playNailHit(pogo = false) {
    this.resume();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    this.createNoiseBurst(0.09, 1800, 'highpass', 0.36);

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = pogo ? 'sine' : 'square';
    osc.frequency.setValueAtTime(pogo ? 980 : 320, t);
    osc.frequency.exponentialRampToValueAtTime(pogo ? 480 : 95, t + 0.11);
    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  public playDash(shade = false) {
    this.resume();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    this.createNoiseBurst(0.18, shade ? 750 : 1900, 'bandpass', 0.38);
    if (shade) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(190, t);
      osc.frequency.exponentialRampToValueAtTime(58, t + 0.22);
      gain.gain.setValueAtTime(0.38, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.25);
    }
  }

  public playJump(wings = false) {
    this.resume();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    if (wings) {
      this.createNoiseBurst(0.2, 2200, 'bandpass', 0.28);
    }
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(wings ? 420 : 210, t);
    osc.frequency.exponentialRampToValueAtTime(wings ? 760 : 390, t + 0.11);
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  public playSpellCast(kind: 'spirit' | 'dive' | 'shriek') {
    this.resume();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    this.createNoiseBurst(kind === 'dive' ? 0.38 : 0.28, kind === 'shriek' ? 2800 : 900, 'bandpass', 0.45);

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = kind === 'shriek' ? 'sawtooth' : 'sine';
    if (kind === 'dive') {
      osc.frequency.setValueAtTime(180, t);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.42);
    } else if (kind === 'shriek') {
      osc.frequency.setValueAtTime(340, t);
      osc.frequency.exponentialRampToValueAtTime(1120, t + 0.32);
    } else {
      osc.frequency.setValueAtTime(480, t);
      osc.frequency.exponentialRampToValueAtTime(135, t + 0.28);
    }
    gain.gain.setValueAtTime(0.38, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.45);
  }

  public playFocusHeal() {
    this.resume();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t + idx * 0.035);
      gain.gain.setValueAtTime(0.18, t + idx * 0.035);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.035 + 0.45);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t + idx * 0.035);
      osc.stop(t + idx * 0.035 + 0.48);
    });
  }

  public playPlayerHurt() {
    this.resume();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    this.createNoiseBurst(0.28, 1200, 'lowpass', 0.55);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.3);
    gain.gain.setValueAtTime(0.36, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.34);
  }

  public playGeoClink() {
    this.resume();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const base = 1650 + Math.random() * 450;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.setValueAtTime(base * 1.32, t + 0.045);
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  public playBossRoar() {
    this.resume();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    this.createNoiseBurst(0.75, 850, 'bandpass', 0.55);
    [140, 212, 285].forEach((freq) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq * 1.3, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.65, t + 0.78);
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.82);
    });
  }

  public playElectricZap() {
    this.resume();
    this.createNoiseBurst(0.16, 3600, 'highpass', 0.3);
  }
}

export const audioEngine = new HallownestAudioEngine();
