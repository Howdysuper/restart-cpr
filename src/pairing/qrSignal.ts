/**
 * qrSignal.ts
 * Purpose: squeeze a WebRTC offer/answer (SDP text) small enough to fit in ONE QR code,
 * and unpack it again on the other device. Also packs session results for QR handoff.
 * Serves: F5 (pairing), F12 (results handoff). Playbook §19 steps 2-4.
 *
 * Why QR: two devices on a phone hotspot with no internet have no server to exchange the
 * connection details through. A QR code is a "server" made of light.
 */
import LZString from 'lz-string';

/** Prefixes so a scanner can tell what kind of QR it is looking at. */
export const QR_PREFIX = { offer: 'RSO1:', answer: 'RSA1:', result: 'RSR1:' } as const;
export type QrKind = keyof typeof QR_PREFIX;

/**
 * Remove SDP lines a LAN data channel never needs (TCP candidates, extension maps),
 * so the QR code stays small and easy to scan.
 */
export function minifySdp(sdp: string): string {
  return sdp
    .split(/\r?\n/)
    .filter((line) => line.length > 0)
    .filter((line) => !(line.startsWith('a=candidate') && / tcp /i.test(line)))
    .filter((line) => !line.startsWith('a=extmap'))
    .join('\r\n')
    .concat('\r\n');
}

/** Pack a payload: prefix + lz-string compressed, URL-safe text. */
export function packQr(kind: QrKind, payload: string): string {
  return QR_PREFIX[kind] + LZString.compressToEncodedURIComponent(payload);
}

/**
 * Unpack a scanned QR string.
 * @returns the kind and payload, or null if this is not a ReStart QR code
 */
export function unpackQr(text: string): { kind: QrKind; payload: string } | null {
  for (const kind of Object.keys(QR_PREFIX) as QrKind[]) {
    const prefix = QR_PREFIX[kind];
    if (text.startsWith(prefix)) {
      const payload = LZString.decompressFromEncodedURIComponent(text.slice(prefix.length));
      return payload ? { kind, payload } : null;
    }
  }
  return null;
}

/** The compact result sent by QR when pairing is impossible (F12). */
export interface ResultHandoff {
  /** session id */
  id: string;
  /** started at (epoch ms) */
  at: number;
  /** duration s */
  d: number;
  /** score */
  s: number;
  /** depth / rate / release fractions ×100 */
  dp: number;
  rp: number;
  rl: number;
  /** hands-off seconds */
  ho: number;
  /** compressions */
  n: number;
  /** median depth cm ×10, median rate */
  md: number;
  mr: number;
}
