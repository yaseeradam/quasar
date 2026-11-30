class QuasarAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxVolume = 0.7;

  public setSfxVolume(vol: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
  }

  private getContext(): AudioContext | null {
    if (this.sfxVolume <= 0.01) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.14,
    slideTo?: number
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    const vol = gainPeak * this.sfxVolume;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public click(): void {
    this.playTone(540, 0.055, 'triangle', 0.12, 720);
  }

  public keyCorrect(streak = 0): void {
    const pitch = Math.min(920, 480 + streak * 10);
    this.playTone(pitch, 0.045, 'triangle', 0.09);
  }

  public keyError(): void {
    this.playTone(170, 0.09, 'sawtooth', 0.08, 120);
  }

  public portal(): void {
    this.playTone(260, 0.35, 'sine', 0.18, 880);
    setTimeout(() => this.playTone(520, 0.3, 'triangle', 0.14, 1040), 90);
  }

  public countdown(go = false): void {
    if (go) {
      this.playTone(880, 0.28, 'triangle', 0.2, 1175);
    } else {
      this.playTone(440, 0.12, 'sine', 0.16);
    }
  }

  public victory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.22, 'triangle', 0.18), idx * 110);
    });
  }
}

export const quasarAudio = new QuasarAudioEngine();
