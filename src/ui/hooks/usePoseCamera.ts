/**
 * usePoseCamera.ts
 * Purpose: start the laptop webcam, run on-device pose estimation on every frame, turn
 * landmarks into FormFrames, and feed them to a Fuser. Serves: F4.
 * Camera: 640×480 @ 30 fps (playbook §14). Nothing is recorded or uploaded.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Fuser } from '../../fusion/fuser';
import { computeFormFrame } from '../../sensing/pose/formMetrics';
import { createPoseLandmarker, PoseRunner, type PoseResult } from '../../sensing/pose/poseRunner';

/** Camera lifecycle. */
export type CameraStatus = 'off' | 'loading' | 'running' | 'denied' | 'error';

/** Hook: camera + pose + fuser. `latest` holds the last result for the overlay to draw. */
export function usePoseCamera(): {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  status: CameraStatus;
  fps: number;
  fuser: Fuser;
  latest: React.RefObject<PoseResult | null>;
  start: () => Promise<void>;
  resetFuser: () => void;
} {
  const videoRef = useRef<HTMLVideoElement>(null);
  const latest = useRef<PoseResult | null>(null);
  const runner = useRef<PoseRunner | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const fuserRef = useRef(new Fuser());
  const [status, setStatus] = useState<CameraStatus>('off');
  const [fps, setFps] = useState(0);

  const start = useCallback(async () => {
    setStatus('loading');
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 30 },
          facingMode: 'user',
        },
        audio: false,
      });
    } catch {
      setStatus('denied');
      return;
    }
    try {
      const video = videoRef.current;
      if (!video) throw new Error('no video element');
      video.srcObject = stream.current;
      await video.play();
      const landmarker = await createPoseLandmarker();
      runner.current = new PoseRunner(landmarker, video, (r) => {
        latest.current = r;
        if (!r) return;
        const frame = computeFormFrame(r.image, r.world, r.tMs);
        if (frame) fuserRef.current.addFrame(frame);
      });
      runner.current.start();
      setStatus('running');
    } catch (err) {
      console.error(err);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setFps(runner.current?.fps ?? 0), 1000);
    return () => {
      window.clearInterval(id);
      runner.current?.stop();
      stream.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const resetFuser = useCallback(() => {
    fuserRef.current = new Fuser();
  }, []);

  return { videoRef, status, fps, fuser: fuserRef.current, latest, start, resetFuser };
}
