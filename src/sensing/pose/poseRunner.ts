/**
 * poseRunner.ts
 * Purpose: run MediaPipe PoseLandmarker on the laptop webcam, entirely on this device.
 * Input: a <video> element showing the camera. Output: landmarks per frame + measured fps.
 * Serves: F4. Playbook §18.2 step 1 and Prompt 4.
 *
 * Offline: the model (public/models) and WebAssembly runtime (public/mediapipe, copied
 * from node_modules at build time) are served by ReStart itself and cached by the service
 * worker after first use. No frame ever leaves the device (ADR 002).
 */
import type { NormalizedLandmark, Landmark, PoseLandmarker } from '@mediapipe/tasks-vision';

const WASM_BASE = '/mediapipe/wasm';
const MODEL_PATH = '/models/pose_landmarker_lite.task';
/** Recompute fps over this window. */
const FPS_WINDOW_MS = 1000;

/** One analysed frame. */
export interface PoseResult {
  tMs: number;
  image: NormalizedLandmark[];
  world: Landmark[];
}

/** Create the landmarker: GPU first (fast), CPU if the GPU delegate fails. */
export async function createPoseLandmarker(): Promise<PoseLandmarker> {
  // Loaded on demand: phone-only users never download the vision library.
  const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
  const fileset = await FilesetResolver.forVisionTasks(WASM_BASE);
  const options = (delegate: 'GPU' | 'CPU') => ({
    baseOptions: { modelAssetPath: MODEL_PATH, delegate },
    runningMode: 'VIDEO' as const,
    numPoses: 1,
  });
  try {
    return await PoseLandmarker.createFromOptions(fileset, options('GPU'));
  } catch {
    return PoseLandmarker.createFromOptions(fileset, options('CPU'));
  }
}

/** Video element with the (not yet universally typed) requestVideoFrameCallback API. */
type VideoWithRvfc = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: () => void) => number;
  cancelVideoFrameCallback?: (id: number) => void;
};

/**
 * Frame loop. Uses requestVideoFrameCallback (one call per new camera frame) where
 * available, else requestAnimationFrame. Because detectForVideo is synchronous, a slow
 * laptop simply processes fewer frames: frames that arrive while busy are skipped.
 */
export class PoseRunner {
  private running = false;
  private handle = 0;
  private frames = 0;
  private windowStart = 0;
  private lastVideoTime = -1;
  /** Frames analysed per second, updated every second. */
  fps = 0;

  constructor(
    private readonly landmarker: PoseLandmarker,
    private readonly video: VideoWithRvfc,
    private readonly onResult: (r: PoseResult | null) => void,
  ) {}

  start(): void {
    this.running = true;
    this.windowStart = performance.now();
    this.schedule();
  }

  stop(): void {
    this.running = false;
    if (this.video.cancelVideoFrameCallback) this.video.cancelVideoFrameCallback(this.handle);
    else cancelAnimationFrame(this.handle);
  }

  private schedule(): void {
    if (!this.running) return;
    const tick = (): void => this.process();
    this.handle = this.video.requestVideoFrameCallback
      ? this.video.requestVideoFrameCallback(tick)
      : requestAnimationFrame(tick);
  }

  private process(): void {
    if (!this.running) return;
    const now = performance.now();
    if (this.video.readyState >= 2 && this.video.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = this.video.currentTime;
      const result = this.landmarker.detectForVideo(this.video, now);
      const image = result.landmarks[0];
      const world = result.worldLandmarks[0];
      this.onResult(image && world ? { tMs: now, image, world } : null);
      this.frames++;
    }
    if (now - this.windowStart >= FPS_WINDOW_MS) {
      this.fps = (this.frames * 1000) / (now - this.windowStart);
      this.frames = 0;
      this.windowStart = now;
    }
    this.schedule();
  }
}
