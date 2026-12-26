export type MusicMode = 'menu' | 'prep' | 'combat' | 'paused' | 'victory' | 'defeat';

/**
 * Brand-new procedural Web Audio soundtrack in F# minor / 132 BPM hybrid tactical synth-orchestral style:
 * - Menu Theme: pulsing arpeggiated command synth + warm sub-bass swell + crisp sonar chimes
 * - Prep / Shop / Intermission Theme: calm muted stealth pulse + sparse radar arpeggios
 * - Combat Theme: driving 132 BPM kick/metallic hi-hat/snare groove + syncopated FM bass + brass-synth stabs + lead arp
 * - Distinct weapon SFX for railgun, airburst flak, microwave HPM, salvo rockets, fighter jets, and shop purchases
 */
export class WarAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private mode: MusicMode = 'menu';
  private intensity = 0.4;
  private sequencerTimer: number | null = null;
  private beatStep = 0;
  private lastCiwsAt = 0;
  private lastLaserAt = 0;
  private lastLaunchAt = 0;
  private lastExplodeAt = 0;
  private unlocked = false;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.46;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.8;
      this.sfxGain.connect(this.masterGain);

      const sr = this.ctx.sampleRate;
      const len = sr * 2;
      this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    if (!this.unlocked) {
      this.unlocked = true;
      this.startSequencer();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.72, this.ctx.currentTime, 0.05);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setMusicMode(mode: MusicMode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    if (!this.ctx || !this.musicGain) return;

    const targetGain =
      mode === 'paused' ? 0.14 : mode === 'combat' ? 0.54 : mode === 'menu' ? 0.44 : 0.34;
    this.musicGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.22);

    if (mode === 'victory') this.playWaveClearChime();
    if (mode === 'defeat') this.playDefeatSting();
  }

  public setCombatIntensity(value: number): void {
    this.intensity = Math.max(0.15, Math.min(1, value));
  }

  public dispose(): void {
    if (this.sequencerTimer !== null) {
      window.clearInterval(this.sequencerTimer);
      this.sequencerTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }

  private startSequencer(): void {
    if (this.sequencerTimer !== null) return;
    // Fresh 132 BPM 16th-note pulse (~114ms per step)
    this.sequencerTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
      if (this.mode === 'paused') return;
      this.tickMusicStep(this.beatStep++);
    }, 114);
  }

  private tickMusicStep(step: number): void {
    const t = this.ctx!.currentTime + 0.01;
    const barStep = step % 16;
    const bar = Math.floor(step / 16) % 4;

    // Modern cinematic progression in F# minor: F#m -> D -> E -> C#m
    const bassRoots = [92.5, 73.42, 82.41, 69.3]; // F#2, D2, E2, C#2
    const arpChords: number[][] = [
      [185.0, 220.0, 277.18, 369.99], // F#m
      [146.83, 185.0, 220.0, 293.66], // D
      [164.81, 207.65, 246.94, 329.63], // E
      [138.59, 164.81, 207.65, 277.18], // C#m
    ];
    const root = bassRoots[bar];
    const chord = arpChords[bar];

    if (this.mode === 'menu') {
      if (barStep === 0) {
        this.playSubPad(root * 0.5, 1.75, 0.2);
        this.playSynthPad(root * 2, 1.75, 0.08);
        this.playSynthPad(root * 3, 1.75, 0.055);
      }
      // Subtle atmospheric arpeggio shimmer
      if (barStep % 2 === 0) {
        const note = chord[(barStep / 2) % chord.length] * 2;
        this.playPluckArp(t, note, 0.22, 0.036);
      }
      if (barStep === 0 || barStep === 10) {
        this.playPunchKick(t, 0.16, 0.22);
      }
      if (barStep === 12 && bar % 2 === 1) {
        this.playSonarPing(t, 1108.73, 0.04);
      }
      return;
    }

    if (this.mode === 'prep') {
      // Calm, focused stealth pulse during intermission / shopping
      if (barStep === 0) {
        this.playSubPad(root * 0.5, 1.65, 0.15);
      }
      if (barStep % 4 === 0) {
        this.playPluckArp(t, chord[(barStep / 4) % chord.length], 0.18, 0.042);
      }
      if (barStep === 2 || barStep === 10) {
        this.playHiHat(t, 0.025, 0.035);
      }
      if (barStep === 8 && bar % 2 === 0) {
        this.playSonarPing(t, 880, 0.028);
      }
      return;
    }

    if (this.mode === 'combat') {
      // Punchy 132 BPM modern tactical beat
      const kickPattern = [0, 6, 8, 14];
      if (kickPattern.includes(barStep)) {
        const accent = barStep === 0 || barStep === 8 ? 1.0 : 0.72;
        this.playPunchKick(t, (0.28 + this.intensity * 0.16) * accent, 0.16);
      }
      if (barStep === 4 || barStep === 12) {
        this.playTightSnare(t, 0.12 + this.intensity * 0.09);
      }
      // Crisp 16th-note metallic tactical hi-hat tick
      const hatAccent = barStep % 4 === 2 ? 1.0 : barStep % 2 === 0 ? 0.58 : 0.32;
      this.playHiHat(t, (0.042 + this.intensity * 0.03) * hatAccent, barStep % 4 === 2 ? 0.065 : 0.032);

      // Syncopated punchy synth bassline
      const bassHits = [0, 2, 3, 6, 8, 10, 12, 14];
      if (bassHits.includes(barStep)) {
        const mult = barStep === 6 || barStep === 14 ? 1.5 : barStep === 3 ? 1.2 : 1.0;
        this.playFmBass(t, root * mult, 0.095, 0.14 + this.intensity * 0.08);
      }

      // Driving tactical arpeggio
      if (barStep % 2 === 0) {
        const nIdx = ((barStep / 2) + bar) % chord.length;
        const octave = barStep === 12 || barStep === 14 ? 2 : 1;
        this.playPluckArp(t, chord[nIdx] * octave, 0.11, 0.042 + this.intensity * 0.032);
      }

      // Wide chord swell on downbeat
      if (barStep === 0) {
        this.playSynthPad(root * 2, 1.3, 0.065 + this.intensity * 0.045);
        if (this.intensity > 0.5) {
          this.playSynthPad(chord[1] * 2, 0.65, 0.055);
        }
      }
    }
  }

  private playSubPad(freq: number, duration: number, volume: number): void {
    if (!this.ctx || !this.musicGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  private playSynthPad(freq: number, duration: number, volume: number): void {
    if (!this.ctx || !this.musicGain) return;
    const t = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sawtooth';
    osc1.frequency.value = freq;
    osc2.frequency.value = freq * 1.005;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, t);
    filter.frequency.linearRampToValueAtTime(1180, t + duration * 0.35);
    filter.frequency.exponentialRampToValueAtTime(360, t + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + duration + 0.05);
    osc2.stop(t + duration + 0.05);
  }

  private playFmBass(t: number, freq: number, duration: number, volume: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, t);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(760, t);
    filter.frequency.exponentialRampToValueAtTime(180, t + duration);
    filter.Q.value = 2.1;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + duration + 0.03);
  }

  private playPluckArp(t: number, freq: number, duration: number, volume: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq * 2.2, t);
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + duration + 0.03);
  }

  private playPunchKick(t: number, volume: number, duration: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + duration + 0.04);
  }

  private playTightSnare(t: number, volume: number): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1950;
    filter.Q.value = 1.0;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    src.start(t);
    src.stop(t + 0.11);
  }

  private playHiHat(t: number, volume: number, duration: number): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6800;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    src.start(t);
    src.stop(t + duration + 0.02);
  }

  private playSonarPing(t: number, freq: number, volume: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.42);
  }

  // ---- COMBAT FOLEY, NEW WEAPONS & UI SFX ----

  public playUiClick(pitch = 1.0): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(560 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(260 * pitch, t + 0.042);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.048);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.055);
  }

  public playShopPurchase(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + idx * 0.055);
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.16, t + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + idx * 0.055 + 0.16);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t + idx * 0.055);
      osc.stop(t + idx * 0.055 + 0.18);
    });
  }

  public playBuildInstall(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    this.playPunchKick(t, 0.28, 0.16);
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(370, t + 0.04);
    osc.frequency.setValueAtTime(554.37, t + 0.1);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1500;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.13, t + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t + 0.03);
    osc.stop(t + 0.26);
  }

  public playMissileLaunch(heavy = false): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = performance.now();
    if (now - this.lastLaunchAt < 90) return;
    this.lastLaunchAt = now;

    const t = this.ctx.currentTime;
    const jitter = 0.92 + Math.random() * 0.16;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime((heavy ? 660 : 1240) * jitter, t);
    filter.frequency.exponentialRampToValueAtTime((heavy ? 220 : 420) * jitter, t + (heavy ? 0.42 : 0.26));
    filter.Q.value = 0.9;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(heavy ? 0.26 : 0.18, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + (heavy ? 0.44 : 0.28));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.46);
  }

  public playRailgunShot(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1400, t);
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.22);

    const g1 = this.ctx.createGain();
    g1.gain.setValueAtTime(0.24, t);
    g1.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    osc.connect(g1);
    g1.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.26);

    const snap = this.ctx.createBufferSource();
    snap.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 2400;
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.22, t);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    snap.connect(f);
    f.connect(g2);
    g2.connect(this.sfxGain);
    snap.start(t);
    snap.stop(t + 0.16);
  }

  public playHpmZap(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(540, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.34);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.38);
  }

  public playCiwsBurst(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = performance.now();
    if (now - this.lastCiwsAt < 75) return;
    this.lastCiwsAt = now;

    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1800 + Math.random() * 400;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.05);
  }

  public playLaserPulse(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = performance.now();
    if (now - this.lastLaserAt < 110) return;
    this.lastLaserAt = now;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(880 + Math.random() * 60, t);
    osc.frequency.exponentialRampToValueAtTime(620, t + 0.09);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1500;
    filter.Q.value = 3.5;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  public playExplosion(weight: 'light' | 'air' | 'ground' | 'emp'): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = performance.now();
    if (weight === 'light' && now - this.lastExplodeAt < 80) return;
    this.lastExplodeAt = now;

    const t = this.ctx.currentTime;
    const jitter = 0.9 + Math.random() * 0.2;

    if (weight === 'emp') {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, t);
      osc.frequency.exponentialRampToValueAtTime(28, t + 0.72);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.55, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.76);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.8);
    }

    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    const subStart = weight === 'ground' ? 120 : weight === 'air' ? 165 : 210;
    const subDur = weight === 'ground' ? 0.65 : weight === 'air' ? 0.36 : 0.18;
    sub.frequency.setValueAtTime(subStart * jitter, t);
    sub.frequency.exponentialRampToValueAtTime(28, t + subDur);

    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(weight === 'ground' ? 0.48 : weight === 'air' ? 0.26 : 0.16, t);
    subGain.gain.exponentialRampToValueAtTime(0.0001, t + subDur);

    sub.connect(subGain);
    subGain.connect(this.sfxGain);
    sub.start(t);
    sub.stop(t + subDur + 0.04);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime((weight === 'ground' ? 920 : 1850) * jitter, t);
    filter.frequency.exponentialRampToValueAtTime(140, t + subDur * 1.15);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(weight === 'ground' ? 0.44 : weight === 'air' ? 0.24 : 0.14, t);
    nGain.gain.exponentialRampToValueAtTime(0.0001, t + subDur * 1.2);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.sfxGain);
    noise.start(t);
    noise.stop(t + subDur * 1.25);
  }

  public playRadioChirp(urgent = false): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(urgent ? 1320 : 1040, t);
    osc.frequency.setValueAtTime(urgent ? 990 : 1240, t + 0.045);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(urgent ? 0.065 : 0.04, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  public playWaveClearChime(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    const notes = [369.99, 440.0, 554.37, 739.99]; // F# minor triumph lift
    notes.forEach((n, idx) => {
      this.playPluckArp(t + idx * 0.1, n, 0.55, 0.11);
    });
  }

  public playDefeatSting(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime;
    this.playSynthPad(185.0, 0.8, 0.14);
    this.playSynthPad(138.59, 1.35, 0.16);
  }
}
