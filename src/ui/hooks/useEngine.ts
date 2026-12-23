/**
 * useEngine.ts
 * Purpose: connect a SessionEngine (plain TypeScript) to React. The engine owns the logic;
 * React only re-renders when the engine's snapshot changes (useSyncExternalStore).
 *
 * Why the engine is created inside an effect: an effect's cleanup aborts the engine, and
 * React may mount → clean up → mount again (StrictMode, fast refresh). Creating the engine
 * in the same effect that aborts it means every mount gets a fresh, live engine.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  SessionEngine,
  type EngineOptions,
  type EngineSnapshot,
} from '../../session/sessionEngine';
import type { Session } from '../../session/types';

const noopSubscribe = (): (() => void) => () => undefined;
const noSnapshot = (): null => null;

/**
 * @param make      builds the engine options (called once per mount)
 * @param onFinish  receives the session when the timer runs out
 * @param autoStart start immediately (silent demos); otherwise wait for a tap
 */
export function useEngine(
  make: () => EngineOptions,
  onFinish: (s: Session, engine: SessionEngine) => void,
  autoStart = false,
): { engine: SessionEngine | null; snap: EngineSnapshot | null } {
  const [engine, setEngine] = useState<SessionEngine | null>(null);
  const makeRef = useRef(make);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;

  useEffect(() => {
    const e = new SessionEngine(makeRef.current());
    e.finished = (s) => finishRef.current(s, e);
    if (autoStart) e.start();
    setEngine(e);
    return () => e.abort();
  }, [autoStart]);

  const snap = useSyncExternalStore(
    engine?.subscribe ?? noopSubscribe,
    engine?.snapshot ?? noSnapshot,
  );
  return { engine, snap };
}
