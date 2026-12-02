class SoundEngine {
  private ctx: AudioContext | null = null;
  enabled = true;

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    gainPeak = 0.14,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    const jitter = 0.94 + Math.random() * 0.12;
    osc.frequency.setValueAtTime(freq * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq * jitter), now + duration);
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playBreak(): void {
    this.playTone(210, 85, 0.11, 'square', 0.1);
  }

  playPlace(): void {
    this.playTone(150, 240, 0.08, 'triangle', 0.12);
  }

  playJump(): void {
    this.playTone(220, 410, 0.12, 'sine', 0.08);
  }

  playStep(): void {
    this.playTone(95, 65, 0.05, 'triangle', 0.045);
  }

  playClick(): void {
    this.playTone(540, 380, 0.045, 'triangle', 0.07);
  }

  playLever(): void {
    this.playTone(320, 620, 0.09, 'square', 0.08);
  }

  playHurt(): void {
    this.playTone(180, 70, 0.18, 'sawtooth', 0.14);
  }

  playVictory(): void {
    this.playTone(440, 660, 0.18, 'triangle', 0.12);
    setTimeout(() => this.playTone(660, 880, 0.26, 'triangle', 0.14), 120);
  }

  playExplosion(): void {
    this.playTone(110, 32, 0.38, 'sawtooth', 0.22);
  }
}

export const soundEngine = new SoundEngine();
