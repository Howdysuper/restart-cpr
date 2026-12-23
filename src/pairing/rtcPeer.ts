/**
 * rtcPeer.ts
 * Purpose: a direct phone ↔ laptop link with no server, using a WebRTC data channel.
 * The laptop is the "host" (makes the offer), the phone is the "guest" (makes the answer).
 * Serves: F5. Playbook §19 and ADR 004.
 *
 * Steps (plain language):
 *  1. Laptop creates an offer, waits until it knows all its network addresses, shows a QR.
 *  2. Phone scans it, creates an answer, shows its own QR.
 *  3. Laptop scans that QR with the webcam → the channel opens → clock sync → events flow.
 * iceServers is empty on purpose: no STUN, no internet, LAN (or phone hotspot) only.
 */
import type { CompressionEvent } from '../sensing/types';
import { minifySdp } from './qrSignal';

/** Messages on the "events" channel (playbook Prompt 5 protocol). */
export type PeerMessage =
  | { type: 'evt'; e: CompressionEvent }
  | { type: 'ping'; id: number; t: number }
  | { type: 'pong'; id: number; t: number; remoteT: number }
  | { type: 'cmd'; cmd: 'start' | 'stop' | 'reset'; durationS?: number }
  | { type: 'live'; roughDepthCm: number; sampleHz: number }
  | { type: 'hb'; t: number };

/** Connection status shown in the UI. */
export type PeerStatus =
  'new' | 'gathering' | 'waiting' | 'open' | 'reconnecting' | 'closed' | 'failed';

/** Heartbeat every second; three missed beats = link lost (playbook §19 table). */
export const HEARTBEAT_MS = 1000;
export const HEARTBEAT_TIMEOUT_MS = 3000;
/** Give up on ICE gathering after this long and use what we have. */
const GATHER_TIMEOUT_MS = 4000;

/** Wait until ICE gathering completes (non-trickle), or time out. */
function waitForIce(pc: RTCPeerConnection): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    const done = (): void => {
      pc.removeEventListener('icegatheringstatechange', check);
      resolve();
    };
    const check = (): void => {
      if (pc.iceGatheringState === 'complete') done();
    };
    pc.addEventListener('icegatheringstatechange', check);
    window.setTimeout(done, GATHER_TIMEOUT_MS);
  });
}

/** One end of the link. */
export class RtcPeer {
  private readonly pc = new RTCPeerConnection({ iceServers: [] });
  private channel: RTCDataChannel | null = null;
  private heartbeat: number | null = null;
  private lastHeard = 0;
  status: PeerStatus = 'new';

  constructor(
    private readonly onMessage: (m: PeerMessage) => void,
    private readonly onStatus: (s: PeerStatus) => void,
  ) {
    this.pc.addEventListener('connectionstatechange', () => {
      if (this.pc.connectionState === 'failed') this.setStatus('failed');
      if (this.pc.connectionState === 'closed') this.setStatus('closed');
    });
    this.pc.addEventListener('datachannel', (ev) => this.attach(ev.channel));
  }

  /** Host (laptop): create the offer SDP to show as a QR code. */
  async createOffer(): Promise<string> {
    this.attach(this.pc.createDataChannel('events', { ordered: true }));
    this.setStatus('gathering');
    await this.pc.setLocalDescription(await this.pc.createOffer());
    await waitForIce(this.pc);
    this.setStatus('waiting');
    return minifySdp(this.pc.localDescription?.sdp ?? '');
  }

  /** Guest (phone): accept the scanned offer and return the answer SDP for its QR. */
  async acceptOffer(offerSdp: string): Promise<string> {
    await this.pc.setRemoteDescription({ type: 'offer', sdp: offerSdp });
    this.setStatus('gathering');
    await this.pc.setLocalDescription(await this.pc.createAnswer());
    await waitForIce(this.pc);
    this.setStatus('waiting');
    return minifySdp(this.pc.localDescription?.sdp ?? '');
  }

  /** Host: apply the phone's scanned answer. The channel opens shortly after. */
  async acceptAnswer(answerSdp: string): Promise<void> {
    await this.pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });
  }

  /** Send one message if the channel is open. Returns false if it could not be sent. */
  send(m: PeerMessage): boolean {
    if (this.channel?.readyState !== 'open') return false;
    this.channel.send(JSON.stringify(m));
    return true;
  }

  /** Close everything. */
  close(): void {
    if (this.heartbeat !== null) window.clearInterval(this.heartbeat);
    this.channel?.close();
    this.pc.close();
    this.setStatus('closed');
  }

  private attach(channel: RTCDataChannel): void {
    this.channel = channel;
    channel.addEventListener('open', () => {
      this.lastHeard = performance.now();
      this.setStatus('open');
      this.startHeartbeat();
    });
    channel.addEventListener('close', () => this.setStatus('closed'));
    channel.addEventListener('message', (ev: MessageEvent<string>) => {
      this.lastHeard = performance.now();
      if (this.status === 'reconnecting') this.setStatus('open');
      try {
        const m = JSON.parse(ev.data) as PeerMessage;
        if (m.type === 'ping') {
          // Answer pings immediately with our own clock (clockSync.ts).
          this.send({ type: 'pong', id: m.id, t: m.t, remoteT: performance.now() });
        } else if (m.type !== 'hb') {
          this.onMessage(m);
        }
      } catch {
        // Ignore malformed messages rather than crash a live session.
      }
    });
  }

  private startHeartbeat(): void {
    if (this.heartbeat !== null) window.clearInterval(this.heartbeat);
    this.heartbeat = window.setInterval(() => {
      this.send({ type: 'hb', t: performance.now() });
      const silent = performance.now() - this.lastHeard > HEARTBEAT_TIMEOUT_MS;
      if (silent && this.status === 'open') this.setStatus('reconnecting');
    }, HEARTBEAT_MS);
  }

  private setStatus(s: PeerStatus): void {
    this.status = s;
    this.onStatus(s);
  }
}
