/**
 * motionSource.ts
 * Purpose: get accelerometer samples from the phone, handling permissions and the two
 * browser APIs that exist. Input: nothing (it listens to the device).
 * Output: MotionSamples via a callback, plus the measured sample rate.
 * Serves: F1, F3 (permission + sample-rate check). Playbook §18.1 step 1.
 *
 * Which API:
 *  1. `devicemotion` events: supported on iPhone (Safari) and Android (Chrome). iOS 13+
 *     requires DeviceMotionEvent.requestPermission(), and ONLY from a button tap.
 *  2. LinearAccelerationSensor (Generic Sensor API, Chrome on Android) can run at 100 Hz,
 *     but it reports no gravity, so ReStart uses devicemotion for gravity direction and
 *     treats the sensor API as an upgrade path (ADR 003).
 */
import type { MotionSample } from '../types';

/** Result of asking for motion permission. */
export type MotionPermission = 'granted' | 'denied' | 'unsupported';

/** iOS adds a static requestPermission() to DeviceMotionEvent; other browsers do not. */
interface DeviceMotionEventIOS {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

/** Does this browser expose motion events at all? */
export function isMotionSupported(): boolean {
  return typeof window !== 'undefined' && 'DeviceMotionEvent' in window;
}

/**
 * Ask for permission. MUST be called from a click/tap handler on iOS, otherwise Safari
 * silently refuses (a classic AI-generated bug: calling it on page load).
 */
export async function requestMotionPermission(): Promise<MotionPermission> {
  if (!isMotionSupported()) return 'unsupported';
  const ctor = window.DeviceMotionEvent as unknown as DeviceMotionEventIOS;
  if (typeof ctor.requestPermission !== 'function') return 'granted'; // Android, desktop
  try {
    return (await ctor.requestPermission()) === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}

/** Anything that produces MotionSamples (real phone, simulator, recorded file). */
export interface MotionSource {
  start(onSample: (s: MotionSample) => void): void;
  stop(): void;
}

/** Convert a browser devicemotion event into our sample shape. */
function toSample(e: DeviceMotionEvent): MotionSample {
  const lin = e.acceleration;
  const inc = e.accelerationIncludingGravity;
  return {
    t: performance.now(),
    ax: lin?.x ?? NaN,
    ay: lin?.y ?? NaN,
    az: lin?.z ?? NaN,
    gx: inc?.x ?? 0,
    gy: inc?.y ?? 0,
    gz: inc?.z ?? 0,
  };
}

/**
 * The real phone accelerometer.
 * Why we ignore `acceleration` (linear) and use only accelerationIncludingGravity on
 * some devices: several Android phones report a laggy, smoothed linear value. Using the
 * raw reading plus our own gravity estimate (gravity.ts) behaves the same on every phone.
 */
export class DeviceMotionSource implements MotionSource {
  private handler: ((e: DeviceMotionEvent) => void) | null = null;

  start(onSample: (s: MotionSample) => void): void {
    this.stop();
    this.handler = (e) => {
      const s = toSample(e);
      onSample({ ...s, ax: NaN, ay: NaN, az: NaN });
    };
    window.addEventListener('devicemotion', this.handler);
  }

  stop(): void {
    if (this.handler) window.removeEventListener('devicemotion', this.handler);
    this.handler = null;
  }
}

/**
 * Listen for `durationMs` and report how many samples per second actually arrive and
 * how much the phone moved. Used by calibration (F3): warn below 50 Hz; require stillness.
 */
export function measureStillness(
  source: MotionSource,
  durationMs: number,
): Promise<{ sampleHz: number; motionStdMs2: number; samples: number }> {
  return new Promise((resolve) => {
    const values: number[] = [];
    let first = 0;
    let last = 0;
    source.start((s) => {
      if (values.length === 0) first = s.t;
      last = s.t;
      values.push(Math.hypot(s.gx, s.gy, s.gz));
    });
    window.setTimeout(() => {
      source.stop();
      const n = values.length;
      const mean = values.reduce((a, b) => a + b, 0) / Math.max(1, n);
      const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, n);
      const sampleHz = n > 1 ? ((n - 1) * 1000) / (last - first) : 0;
      resolve({ sampleHz, motionStdMs2: Math.sqrt(variance), samples: n });
    }, durationMs);
  });
}
