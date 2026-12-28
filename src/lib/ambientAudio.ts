// Soft procedural ambient piano/pad soundscape via Web Audio API (copyright-free, zero external assets)
const CHORDS = [
  [261.63, 329.63, 392.0, 493.88], // Cmaj7
  [220.0, 261.63, 329.63, 392.0],  // Am7
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [196.0, 246.94, 293.66, 392.0],  // G6
];

export class AmbientSynth {
  private ctx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private timer: number | null = null;
  private chordIndex = 0;
  private active = false;

  start(volume = 0.08): void {
    if (this.active) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.gainNode = this.ctx.createGain();
    this.gainNode.gain.value = volume;
    this.gainNode.connect(this.ctx.destination);
    this.active = true;

    const playChord = () => {
      if (!this.ctx || !this.gainNode || !this.active) return;
      const chord = CHORDS[this.chordIndex % CHORDS.length];
      this.chordIndex += 1;
      const now = this.ctx.currentTime;

      chord.forEach((freq, idx) => {
        if (!this.ctx || !this.gainNode) return;
        const osc = this.ctx.createOscillator();
        const noteGain = this.ctx.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);

        noteGain.gain.setValueAtTime(0.0001, now);
        noteGain.gain.exponentialRampToValueAtTime(0.28 / chord.length, now + 1.2 + idx * 0.25);
        noteGain.gain.exponentialRampToValueAtTime(0.0001, now + 5.6);

        osc.connect(noteGain);
        noteGain.connect(this.gainNode);
        osc.start(now + idx * 0.15);
        osc.stop(now + 5.8);
      });
    };

    playChord();
    this.timer = window.setInterval(playChord, 5200);
  }

  setVolume(volume: number): void {
    if (this.gainNode) {
      this.gainNode.gain.value = volume;
    }
  }

  stop(): void {
    this.active = false;
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.gainNode = null;
  }
}
