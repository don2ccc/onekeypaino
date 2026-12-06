import { midiToFrequency } from './musicTheory';

class PianoAudioEngine {
  private ctx: AudioContext | null = null;
  private activeVoices = new Map<
    number,
    { gain: GainNode; oscs: OscillatorNode[]; stopTimer?: number }
  >();

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public playNote(midi: number, velocity = 0.78, durationMs?: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Clean up any existing voice for the same key
    this.stopNote(midi, true);

    const now = ctx.currentTime;
    const freq = midiToFrequency(midi);
    const amp = Math.min(Math.max(velocity, 0.15), 1) * 0.24;

    const masterGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(freq * 6.5, 6800), now);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(freq * 2.2, 420),
      now + 1.4
    );

    // Warm electric-acoustic piano harmonic blend
    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const osc3 = ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 3, now);

    const g1 = ctx.createGain();
    const g2 = ctx.createGain();
    const g3 = ctx.createGain();
    g1.gain.value = 0.72;
    g2.gain.value = 0.22;
    g3.gain.value = 0.06;

    osc1.connect(g1);
    osc2.connect(g2);
    osc3.connect(g3);
    g1.connect(filter);
    g2.connect(filter);
    g3.connect(filter);
    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Hammer attack + natural piano decay
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(amp, now + 0.012);
    masterGain.gain.exponentialRampToValueAtTime(amp * 0.35, now + 0.28);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);

    const stopTimer = window.setTimeout(() => {
      this.stopNote(midi, false);
    }, durationMs ?? 2600);

    this.activeVoices.set(midi, {
      gain: masterGain,
      oscs: [osc1, osc2, osc3],
      stopTimer,
    });
  }

  public stopNote(midi: number, immediate = false) {
    const voice = this.activeVoices.get(midi);
    if (!voice || !this.ctx) return;

    if (voice.stopTimer) {
      window.clearTimeout(voice.stopTimer);
    }

    const now = this.ctx.currentTime;
    const release = immediate ? 0.025 : 0.16;

    try {
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setValueAtTime(
        Math.max(voice.gain.gain.value, 0.0001),
        now
      );
      voice.gain.gain.exponentialRampToValueAtTime(0.0001, now + release);
      voice.oscs.forEach((osc) => {
        osc.stop(now + release + 0.02);
      });
    } catch {
      // Oscillator already stopped
    }

    this.activeVoices.delete(midi);
  }
}

export const pianoAudio = new PianoAudioEngine();
