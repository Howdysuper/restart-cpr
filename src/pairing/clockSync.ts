/**
 * clockSync.ts
 * Purpose: line up the phone's clock with the laptop's clock, so compression events from
 * the phone and camera frames on the laptop can be compared in time.
 * Serves: F5. Playbook §18.3 "Clock sync" (the classic NTP idea).
 *
 * Plain language: the laptop sends a ping and notes the time; the phone answers with its
 * own clock; the laptop notes when the answer came back. Assuming the trip each way took
 * the same time, the phone's clock read t_phone at the midpoint of the round trip.
 *   offset = t_phone − (t_send + t_recv) / 2
 * We do 10 pings and keep the one with the shortest round trip (least delay = least error).
 */

/** One completed ping. All times in ms. */
export interface PingSample {
  /** Laptop clock when the ping left. */
  sendT: number;
  /** Phone clock in its reply. */
  remoteT: number;
  /** Laptop clock when the reply arrived. */
  recvT: number;
}

/** Number of pings per sync (playbook §18.3). */
export const PINGS_PER_SYNC = 10;
/** Re-sync interval (playbook §18.3). */
export const RESYNC_MS = 30000;

/** Offset estimate from one ping. */
export function offsetFromPing(p: PingSample): number {
  return p.remoteT - (p.sendT + p.recvT) / 2;
}

/**
 * Best offset from many pings: the one with the smallest round-trip time.
 * @returns offset (phone clock − laptop clock) in ms, and that ping's round trip
 */
export function bestOffset(
  pings: readonly PingSample[],
): { offsetMs: number; rttMs: number } | null {
  let best: PingSample | null = null;
  for (const p of pings) {
    if (!best || p.recvT - p.sendT < best.recvT - best.sendT) best = p;
  }
  return best ? { offsetMs: offsetFromPing(best), rttMs: best.recvT - best.sendT } : null;
}

/** Convert a phone timestamp into laptop time. */
export function toLocalTime(remoteT: number, offsetMs: number): number {
  return remoteT - offsetMs;
}
