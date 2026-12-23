/**
 * audio.ts
 * Purpose: the metronome click, the haptic beat and spoken cues.
 * Input: tempo, cue text. Output: sound, vibration, speech.
 * Serves: F1, F11 (audio + haptic + visual; deaf/hard-of-hearing users get the visual
 * pulse ring and vibration instead of sound). Playbook §11 "Sound" and "Haptics".
 *
 * Why synthesize the click: no copyrighted song, no audio files to cache, and the tempo is
 * exact. The "wood-block" is a short sine burst with a fast exponential fade.
 */

const CLICK_FREQ_HZ = 1150;
const CLICK_LENGTH_S = 0.045;
const CLICK_VOLUME = 0.35;
/** navigator.vibrate pulse length on each beat (Android only; iOS has no vibrate). */
const HAPTIC_PULSE_MS = 20;
/** Schedule clicks this far ahead so JavaScript pauses never make the beat stutter. */
const LOOKAHEAD_S = 0.2;
const SCHEDULER_INTERVAL_MS = 50;

/** A steady metronome on the Web Audio clock. */
export class Metronome {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private nextBeatS = 0;
  private beatListeners: (() => void)[] = [];

  /**
   * @param bpm       beats per minute (110 by default, the middle of 100-120)
   * @param sound     play the click
   * @param haptics   vibrate on each beat where supported
   */
  constructor(
    private readonly bpm: number,
    private sound = true,
    private haptics = true,
  ) {}

  /** Call from a tap: browsers only allow audio to start after a user gesture. */
  start(): void {
    this.stop();
    const AudioCtor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (this.sound && AudioCtor) {
      this.ctx = new AudioCtor();
      this.nextBeatS = this.ctx.currentTime + 0.1;
    }
    let lastWallBeat = performance.now();
    this.timer = window.setInterval(() => {
      const beatMs = 60000 / this.bpm;
      if (this.ctx) {
        while (this.nextBeatS < this.ctx.currentTime + LOOKAHEAD_S) {
          this.click(this.nextBeatS);
          this.nextBeatS += 60 / this.bpm;
        }
      }
      // Wall-clock beat for the visual pulse and vibration.
      if (performance.now() - lastWallBeat >= beatMs) {
        lastWallBeat += beatMs;
        if (this.haptics && 'vibrate' in navigator) navigator.vibrate(HAPTIC_PULSE_MS);
        this.beatListeners.forEach((fn) => fn());
      }
    }, SCHEDULER_INTERVAL_MS / 5);
  }

  /** Subscribe to beats (used by the visual pulse ring). Returns an unsubscribe function. */
  onBeat(fn: () => void): () => void {
    this.beatListeners.push(fn);
    return () => {
      this.beatListeners = this.beatListeners.filter((f) => f !== fn);
    };
  }

  stop(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    void this.ctx?.close();
    this.ctx = null;
  }

  private click(atS: number): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.frequency.value = CLICK_FREQ_HZ;
    gain.gain.setValueAtTime(CLICK_VOLUME, atS);
    gain.gain.exponentialRampToValueAtTime(0.0001, atS + CLICK_LENGTH_S);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(atS);
    osc.stop(atS + CLICK_LENGTH_S);
  }
}

/**
 * Speak a cue once (Web Speech API fallback for the team's recorded voice).
 * Cancels anything still speaking so cues never queue up behind each other.
 */
export function speak(text: string, lang: string): void {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.rate = 1.05;
  window.speechSynthesis.speak(u);
}
