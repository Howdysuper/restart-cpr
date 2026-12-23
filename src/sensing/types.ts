/**
 * types.ts (sensing)
 * Purpose: the data shapes that flow from the sensors into the rest of the app.
 * Serves: F1, F4, F5 (these events are what the phone streams to the laptop).
 * See playbook §17 "Data model".
 */

/** One raw accelerometer reading. All accelerations are in m/s². */
export interface MotionSample {
  /** Timestamp in ms on the measuring device's monotonic clock (performance.now()). */
  t: number;
  /** Linear acceleration (gravity removed) if the device provides it; otherwise NaN. */
  ax: number;
  ay: number;
  az: number;
  /** Acceleration including gravity, used to estimate which way is "down". */
  gx: number;
  gy: number;
  gz: number;
}

/** Where a compression measurement came from. */
export type EventSource = 'accel' | 'camera' | 'puck' | 'simulated';

/** One detected chest compression: the core event of the whole app. */
export interface CompressionEvent {
  /** ms, monotonic clock of the device that measured it (end of the cycle). */
  t: number;
  /** Peak-to-peak displacement of this cycle, in centimetres. */
  depthCm: number;
  /** Time since the previous compression started, in ms. */
  periodMs: number;
  /** 0..1 estimate of full release (1 = full recoil). An estimate, never a pass/fail. */
  releaseQ: number;
  source: EventSource;
}

/** One camera analysis frame from the laptop (F4). */
export interface FormFrame {
  t: number;
  elbowAngleDeg: { left: number; right: number };
  /** Horizontal shoulder-to-wrist offset as a fraction of torso length. */
  shoulderOverWristOffset: number;
  /** Normalised 0..1 vertical wrist position, used to estimate rate from video. */
  wristY: number;
  /** Minimum landmark visibility of the joints we use (0..1). */
  confidence: number;
}
