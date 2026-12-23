/**
 * PoseOverlay.tsx
 * Purpose: draw the 6 arm joints (shoulders, elbows, wrists) over the camera image, with
 * thick lines readable from 2 m: green when the arm is locked, amber when bent
 * (playbook §11 "Pose overlay"). Redraws on every animation frame from the latest result.
 */
import { useEffect, useRef, type JSX, type RefObject } from 'react';
import { ELBOW_LOCKED_MIN_DEG } from '../../science/ahaTargets';
import { jointAngleDeg } from '../../sensing/pose/geometry';
import { LM, MIN_VISIBILITY } from '../../sensing/pose/formMetrics';
import type { PoseResult } from '../../sensing/pose/poseRunner';

const GOOD = '#30A46C';
const WARN = '#F5A524';
const LINE_PX = 6;
const JOINT_PX = 9;

/** The two arms as [shoulder, elbow, wrist] landmark indices. */
const ARMS: [number, number, number][] = [
  [LM.leftShoulder, LM.leftElbow, LM.leftWrist],
  [LM.rightShoulder, LM.rightElbow, LM.rightWrist],
];

/** Draw one result onto a canvas that matches the video's displayed size. */
function draw(ctx: CanvasRenderingContext2D, r: PoseResult | null, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h);
  if (!r) return;
  for (const [si, ei, wi] of ARMS) {
    const [sP, eP, wP] = [r.image[si], r.image[ei], r.image[wi]];
    const [sW, eW, wW] = [r.world[si], r.world[ei], r.world[wi]];
    if (!sP || !eP || !wP || !sW || !eW || !wW) continue;
    if (Math.min(sP.visibility ?? 0, eP.visibility ?? 0, wP.visibility ?? 0) < MIN_VISIBILITY * 0.8)
      continue;
    const locked = jointAngleDeg(sW, eW, wW) >= ELBOW_LOCKED_MIN_DEG;
    ctx.strokeStyle = locked ? GOOD : WARN;
    ctx.fillStyle = locked ? GOOD : WARN;
    ctx.lineWidth = LINE_PX;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(sP.x * w, sP.y * h);
    ctx.lineTo(eP.x * w, eP.y * h);
    ctx.lineTo(wP.x * w, wP.y * h);
    ctx.stroke();
    for (const p of [sP, eP, wP]) {
      ctx.beginPath();
      ctx.arc(p.x * w, p.y * h, JOINT_PX, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#11181C';
      ctx.stroke();
      ctx.strokeStyle = locked ? GOOD : WARN;
    }
  }
}

interface Props {
  video: RefObject<HTMLVideoElement | null>;
  latest: RefObject<PoseResult | null>;
  className?: string;
}

/** Canvas laid over the video element. */
export function PoseOverlay({ video, latest, className }: Props): JSX.Element {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let raf = 0;
    const loop = (): void => {
      const c = canvas.current;
      const v = video.current;
      if (c && v) {
        const w = v.clientWidth;
        const h = v.clientHeight;
        if (c.width !== w || c.height !== h) {
          c.width = w;
          c.height = h;
        }
        const ctx = c.getContext('2d');
        if (ctx) draw(ctx, latest.current, w, h);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [video, latest]);
  return <canvas ref={canvas} className={className} aria-hidden="true" />;
}
