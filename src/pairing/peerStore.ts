/**
 * peerStore.ts
 * Purpose: keep the one phone↔laptop connection alive while the learner moves between
 * screens, run clock sync on the laptop side, and fan incoming messages out to screens.
 * Serves: F5. Playbook §18.3 (clock sync) and §19.
 */
import { create } from 'zustand';
import { bestOffset, PINGS_PER_SYNC, RESYNC_MS, type PingSample } from './clockSync';
import { RtcPeer, type PeerMessage, type PeerStatus } from './rtcPeer';

/** Which device this is in the pair. */
export type PeerRole = 'host' | 'guest';

interface PeerState {
  peer: RtcPeer | null;
  role: PeerRole | null;
  status: PeerStatus;
  /** phone clock − laptop clock (ms), laptop side only. */
  offsetMs: number;
  rttMs: number | null;
  create: (role: PeerRole) => RtcPeer;
  close: () => void;
}

type Listener = (m: PeerMessage) => void;
let listeners: Listener[] = [];
let pings: PingSample[] = [];
let syncTimer: number | null = null;
let pingId = 0;

/** Subscribe to incoming peer messages. Returns an unsubscribe function. */
export function onPeerMessage(fn: Listener): () => void {
  listeners.push(fn);
  return () => {
    listeners = listeners.filter((l) => l !== fn);
  };
}

/** The store. */
export const usePeer = create<PeerState>((set, get) => ({
  peer: null,
  role: null,
  status: 'new',
  offsetMs: 0,
  rttMs: null,
  create: (role) => {
    get().close();
    const peer = new RtcPeer(
      (m) => {
        if (m.type === 'pong') {
          // Clock sync (laptop): collect pings, keep the best (shortest round trip).
          pings.push({ sendT: m.t, remoteT: m.remoteT, recvT: performance.now() });
          if (pings.length >= PINGS_PER_SYNC) {
            const best = bestOffset(pings);
            if (best) set({ offsetMs: best.offsetMs, rttMs: best.rttMs });
            pings = [];
          }
          return;
        }
        listeners.forEach((l) => l(m));
      },
      (status) => {
        set({ status });
        if (status === 'open' && role === 'host') startClockSync(peer);
      },
    );
    set({ peer, role, status: 'new' });
    return peer;
  },
  close: () => {
    if (syncTimer !== null) window.clearInterval(syncTimer);
    syncTimer = null;
    get().peer?.close();
    set({ peer: null, role: null, status: 'closed', rttMs: null });
  },
}));

/** Send 10 pings now and again every 30 s (playbook §18.3). */
function startClockSync(peer: RtcPeer): void {
  const burst = (): void => {
    pings = [];
    for (let i = 0; i < PINGS_PER_SYNC; i++) {
      window.setTimeout(
        () => peer.send({ type: 'ping', id: ++pingId, t: performance.now() }),
        i * 60,
      );
    }
  };
  burst();
  if (syncTimer !== null) window.clearInterval(syncTimer);
  syncTimer = window.setInterval(burst, RESYNC_MS);
}
