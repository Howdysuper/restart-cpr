/**
 * useCoachSession.ts
 * Purpose: the laptop side of a session (S5). Compression events arrive either from the
 * paired phone (F5) or from a local simulated phone (so the coach can be tried without a
 * phone). Every 100 ms it fuses them with camera form, picks one cue, and at the end
 * scores the session with the SAME scorer the phone uses (ADR 005: shared core).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Fuser, FusedState } from '../../fusion/fuser';
import { onPeerMessage, usePeer } from '../../pairing/peerStore';
import { toLocalTime } from '../../pairing/clockSync';
import { METRONOME_BPM, type Population } from '../../science/ahaTargets';
import { AccelPipeline } from '../../sensing/accel/accelPipeline';
import { SimulatedMotionSource } from '../../sensing/simulatedSource';
import type { CompressionEvent } from '../../sensing/types';
import { Metronome } from '../../session/audio';
import { CueDebouncer, pickCue, type Cue } from '../../session/cueEngine';
import { scoreSession } from '../../session/scorer';
import type { Session } from '../../session/types';

const TICK_MS = 100;

/** Live view state for the coach screen. */
export interface CoachView {
  running: boolean;
  events: CompressionEvent[];
  liveCm: number;
  elapsedS: number;
  durationS: number;
  cue: Cue;
  fused: FusedState | null;
  beat: number;
  source: 'phone' | 'simulated';
}

/** Hook. */
export function useCoachSession(
  fuser: Fuser,
  population: Population,
  onDone: (s: Session) => void,
) {
  const paired = usePeer((st) => st.status === 'open' && st.role === 'host');
  const events = useRef<CompressionEvent[]>([]);
  const startT = useRef(0);
  const live = useRef(0);
  const cues = useRef(new CueDebouncer());
  const sim = useRef<{ src: SimulatedMotionSource; pipe: AccelPipeline } | null>(null);
  const metronome = useRef<Metronome | null>(null);
  const running = useRef(false);
  const plannedS = useRef(60);
  const simulatedRun = useRef(false);
  const [view, setView] = useState<CoachView>({
    running: false,
    events: [],
    liveCm: 0,
    elapsedS: 0,
    durationS: 60,
    cue: pickCue({ events: [], msSinceLast: 0 }),
    fused: null,
    beat: 0,
    source: paired ? 'phone' : 'simulated',
  });

  const begin = useCallback((durationS: number, simulated: boolean) => {
    running.current = true;
    plannedS.current = durationS;
    simulatedRun.current = simulated;
    events.current = [];
    live.current = 0;
    cues.current.reset();
    startT.current = performance.now();
    metronome.current = new Metronome(METRONOME_BPM, simulated, false);
    metronome.current.onBeat(() => setView((v) => ({ ...v, beat: v.beat + 1 })));
    metronome.current.start();
    if (simulated) {
      const pipe = new AccelPipeline((e) => events.current.push(e), 'simulated');
      const src = new SimulatedMotionSource();
      src.start((smp) => {
        pipe.push(smp);
        live.current = pipe.live().roughDepthCm;
      });
      sim.current = { src, pipe };
    }
    setView((v) => ({
      ...v,
      running: true,
      durationS,
      events: [],
      source: simulated ? 'simulated' : 'phone',
    }));
  }, []);

  const finish = useCallback(() => {
    if (!running.current) return;
    running.current = false;
    sim.current?.src.stop();
    sim.current = null;
    metronome.current?.stop();
    const durationS = Math.min(plannedS.current, (performance.now() - startT.current) / 1000);
    const form = fuser.summary();
    const score = scoreSession({
      events: events.current,
      startT: startT.current,
      durationS,
      population,
      ...(form ? { formPct: form.formPct } : {}),
    });
    setView((v) => ({ ...v, running: false }));
    onDone({
      id: crypto.randomUUID(),
      startedAt: Date.now() - durationS * 1000,
      mode: simulatedRun.current ? 'demo' : 'paired',
      population,
      durationS: Math.round(durationS),
      events: events.current.map((e) => ({ ...e, t: e.t - startT.current })),
      ...(form
        ? { formSummary: { elbowLockPct: form.elbowLockPct, alignmentPct: form.alignmentPct } }
        : {}),
      score,
      deviceInfo: { sampleHz: 0, ua: navigator.userAgent },
    });
  }, [fuser, onDone, population]);

  // Messages from the paired phone.
  useEffect(
    () =>
      onPeerMessage((m) => {
        if (m.type === 'cmd' && m.cmd === 'start') begin(m.durationS ?? 60, false);
        if (m.type === 'cmd' && m.cmd === 'stop') finish();
        if (m.type === 'evt')
          events.current.push({ ...m.e, t: toLocalTime(m.e.t, usePeer.getState().offsetMs) });
        if (m.type === 'live') live.current = m.roughDepthCm;
      }),
    [begin, finish],
  );

  // The 100 ms coaching tick.
  useEffect(() => {
    if (!view.running) return;
    const id = window.setInterval(() => {
      const now = performance.now();
      const evs = events.current;
      const fused = fuser.state(evs, now);
      const lastT = evs.at(-1)?.t ?? startT.current;
      const candidate = pickCue({
        events: evs,
        msSinceLast: now - lastT,
        ...(fused.form ? { form: fused.form } : {}),
        rateMismatch: fused.rateMismatch,
      });
      const { cue } = cues.current.update(candidate, now);
      const elapsedS = (now - startT.current) / 1000;
      setView((v) => ({ ...v, events: evs.slice(), liveCm: live.current, elapsedS, cue, fused }));
      // Paired: allow 2 s for the phone's own "stop" to arrive before ending here.
      if (elapsedS >= plannedS.current + (simulatedRun.current ? 0 : 2)) finish();
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [view.running, fuser, finish]);

  useEffect(
    () => () => {
      sim.current?.src.stop();
      metronome.current?.stop();
    },
    [],
  );

  return { view, paired, begin, finish };
}
