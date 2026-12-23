/**
 * sessionEngine.ts
 * Purpose: run one practice session from "3-2-1" to the stored report. It connects a
 * motion source → AccelPipeline → events → cue engine → metronome, all driven by the
 * session state machine. The UI only reads `snapshot()` and calls start/pause/finish.
 * Serves: F1, F2, F5 (paired phone streams its events), F8, F9, F15.
 * Playbook §14 Figure 2 ("Session engine (state machine) + Scorer + Cue engine").
 */
import { METRONOME_BPM, type Population } from '../science/ahaTargets';
import { AccelPipeline } from '../sensing/accel/accelPipeline';
import type { MotionSource } from '../sensing/accel/motionSource';
import type { CompressionEvent, EventSource, MotionSample } from '../sensing/types';
import { Metronome } from './audio';
import { CueDebouncer, pickCue, type Cue, type FormSnapshot } from './cueEngine';
import { scoreSession } from './scorer';
import { canTransition, transition, type SessionAction, type SessionState } from './sessionMachine';
import type { Session, SessionMode } from './types';

/** Countdown length before pushing starts. */
export const COUNTDOWN_S = 3;
/** How often the engine re-evaluates cues and the clock. */
const TICK_MS = 100;

/** Options for one session. */
export interface EngineOptions {
  mode: SessionMode;
  durationS: number;
  population: Population;
  source: MotionSource;
  /** true when `source` is the simulator: events are labelled 'simulated'. */
  simulated?: boolean;
  sound: boolean;
  haptics: boolean;
  /** Keep raw samples for Research mode (F15). */
  recordRaw: boolean;
  /** Called for every compression (paired mode forwards it to the laptop). */
  onEvent?: (e: CompressionEvent) => void;
  /** Called when a new cue appears (speak it once). */
  onCueChange?: (cue: Cue) => void;
  /** Optional camera form (laptop-side engine). */
  formProvider?: () => { form: FormSnapshot | null; rateMismatch: boolean; formPct?: number };
}

/** What the UI renders. */
export interface EngineSnapshot {
  state: SessionState;
  countdown: number;
  elapsedS: number;
  events: readonly CompressionEvent[];
  cue: Cue;
  roughDepthCm: number;
  sampleHz: number;
  beat: number;
}

/** One session. Create a new engine per session. */
export class SessionEngine {
  private state: SessionState = 'idle';
  private readonly pipeline: AccelPipeline;
  private readonly cues = new CueDebouncer();
  private readonly metronome: Metronome;
  private readonly events: CompressionEvent[] = [];
  private readonly raw: [number, number, number, number][] = [];
  private listeners: (() => void)[] = [];
  private timer: number | null = null;
  private startT = 0;
  private pausedAt = 0;
  private pausedTotalMs = 0;
  private countdown = COUNTDOWN_S;
  private beat = 0;
  private cue: Cue;
  private snap: EngineSnapshot;
  private readonly startedAtEpoch = Date.now();

  constructor(private readonly o: EngineOptions) {
    const label: EventSource = o.simulated || o.mode === 'demo' ? 'simulated' : 'accel';
    this.pipeline = new AccelPipeline((e) => this.onCompression(e), label);
    this.metronome = new Metronome(METRONOME_BPM, o.sound, o.haptics);
    this.metronome.onBeat(() => {
      this.beat++;
      this.emit();
    });
    this.cue = pickCue({ events: [], msSinceLast: 0 });
    this.snap = this.buildSnapshot();
  }

  /** Subscribe to changes (React useSyncExternalStore). */
  subscribe = (fn: () => void): (() => void) => {
    this.listeners.push(fn);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== fn);
    };
  };

  /** Current snapshot (stable object between changes). */
  snapshot = (): EngineSnapshot => this.snap;

  /** Begin the 3-2-1 countdown. Must be called from a tap (audio unlock on iOS). */
  start(): void {
    if (!this.dispatch('START')) return;
    this.metronome.start(); // start the click during the countdown so the rhythm is ready
    this.countdown = COUNTDOWN_S;
    this.timer = window.setInterval(() => this.tick(), TICK_MS);
    const t0 = performance.now();
    const countdownTimer = window.setInterval(() => {
      this.countdown = Math.max(0, COUNTDOWN_S - Math.floor((performance.now() - t0) / 1000));
      if (this.countdown === 0) {
        window.clearInterval(countdownTimer);
        this.go();
      }
      this.emit();
    }, TICK_MS);
  }

  pause(): void {
    if (!canTransition(this.state, 'PAUSE')) return;
    // Record the pause time BEFORE the state change publishes a snapshot, so the clock
    // shown on screen freezes at the right value.
    this.pausedAt = performance.now();
    this.dispatch('PAUSE');
    this.o.source.stop();
  }

  resume(): void {
    if (!canTransition(this.state, 'RESUME')) return;
    this.pausedTotalMs += performance.now() - this.pausedAt;
    this.dispatch('RESUME');
    this.o.source.start((s) => this.onSample(s));
  }

  /** Stop and build the stored session. Returns null if the session never started. */
  finish(): Session | null {
    const wasActive = this.state === 'active' || this.state === 'paused';
    if (!this.dispatch('FINISH')) return null;
    this.teardown();
    return wasActive ? this.buildSession() : null;
  }

  /** Abandon without saving. */
  abort(): void {
    this.dispatch('ABORT');
    this.teardown();
  }

  /** Raw samples recorded in Research mode. */
  rawSamples(): [number, number, number, number][] {
    return this.raw;
  }

  private go(): void {
    if (!this.dispatch('GO')) return;
    this.startT = performance.now();
    this.o.source.start((s) => this.onSample(s));
  }

  private onSample(s: MotionSample): void {
    this.pipeline.push(s);
    if (this.o.recordRaw) this.raw.push([Math.round(s.t - this.startT), s.gx, s.gy, s.gz]);
  }

  private onCompression(e: CompressionEvent): void {
    if (this.state !== 'active') return;
    this.events.push(e);
    this.o.onEvent?.(e);
  }

  private elapsedS(): number {
    if (this.state === 'countdown' || this.state === 'idle') return 0;
    const now = this.state === 'paused' ? this.pausedAt : performance.now();
    return Math.max(0, (now - this.startT - this.pausedTotalMs) / 1000);
  }

  private tick(): void {
    if (this.state === 'active') {
      const now = performance.now();
      const lastT = this.events.at(-1)?.t ?? this.startT;
      const extra = this.o.formProvider?.();
      const candidate = pickCue({
        events: this.events,
        msSinceLast: now - lastT,
        ...(extra?.form ? { form: extra.form } : {}),
        rateMismatch: extra?.rateMismatch ?? false,
      });
      const { cue, changed } = this.cues.update(candidate, now);
      this.cue = cue;
      if (changed) this.o.onCueChange?.(cue);
      if (this.elapsedS() >= this.o.durationS) {
        const session = this.finish();
        if (session) this.finished?.(session);
        return;
      }
    }
    this.emit();
  }

  /** Set by the hook: receives the session when the timer runs out. */
  finished: ((s: Session) => void) | null = null;

  private buildSession(): Session {
    const durationS = Math.min(this.o.durationS, Math.round(this.elapsedS() * 10) / 10);
    const extra = this.o.formProvider?.();
    const score = scoreSession({
      events: this.events,
      startT: this.startT,
      durationS,
      population: this.o.population,
      ...(extra?.formPct !== undefined ? { formPct: extra.formPct } : {}),
    });
    return {
      id: crypto.randomUUID(),
      startedAt: this.startedAtEpoch,
      mode: this.o.mode,
      population: this.o.population,
      durationS,
      events: this.events.map((e) => ({ ...e, t: e.t - this.startT })),
      score,
      deviceInfo: { sampleHz: Math.round(this.pipeline.sampleHz), ua: navigator.userAgent },
    };
  }

  private dispatch(action: SessionAction): boolean {
    const next = transition(this.state, action);
    if (next === this.state) return false;
    this.state = next;
    this.emit();
    return true;
  }

  private teardown(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    this.o.source.stop();
    this.metronome.stop();
    this.emit();
  }

  private buildSnapshot(): EngineSnapshot {
    const live = this.pipeline.live();
    return {
      state: this.state,
      countdown: this.countdown,
      elapsedS: this.elapsedS(),
      events: this.events.slice(),
      cue: this.cue,
      roughDepthCm: live.roughDepthCm,
      sampleHz: live.sampleHz,
      beat: this.beat,
    };
  }

  private emit(): void {
    this.snap = this.buildSnapshot();
    this.listeners.forEach((l) => l());
  }
}
