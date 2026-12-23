/**
 * Debug.tsx — F15 / Prompt 1 sensor debug view: live raw and vertical acceleration plot,
 * measured sample rate, and detected pushes. For the validation study and for judges who
 * ask "show me the raw signal".
 */
import { useEffect, useRef, useState, type JSX } from 'react';
import { AccelPipeline } from '../../sensing/accel/accelPipeline';
import { GravityProjector } from '../../sensing/accel/gravity';
import {
  DeviceMotionSource,
  requestMotionPermission,
  type MotionSource,
} from '../../sensing/accel/motionSource';
import { SimulatedMotionSource } from '../../sensing/simulatedSource';
import { Button, Note } from '../components/Controls';
import { Shell } from '../components/Shell';
import s from './screens.module.css';

const WINDOW = 300; // samples on screen (~5 s at 60 Hz)

/** Draw a scrolling line plot. */
function plot(canvas: HTMLCanvasElement, series: number[], color: string, range: number): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = (canvas.width = canvas.clientWidth * devicePixelRatio);
  const h = (canvas.height = canvas.clientHeight * devicePixelRatio);
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = '#cfcbc3';
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2 * devicePixelRatio;
  ctx.beginPath();
  series.forEach((v, i) => {
    const x = (i / WINDOW) * w;
    const y = h / 2 - (v / range) * (h / 2);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

/** Debug view. */
export function Debug(): JSX.Element {
  const raw = useRef<HTMLCanvasElement>(null);
  const vert = useRef<HTMLCanvasElement>(null);
  const [hz, setHz] = useState(0);
  const [pushes, setPushes] = useState<number[]>([]);
  const [running, setRunning] = useState<MotionSource | null>(null);

  useEffect(() => () => running?.stop(), [running]);

  const start = async (simulated: boolean): Promise<void> => {
    if (!simulated && (await requestMotionPermission()) !== 'granted') return;
    const src = simulated ? new SimulatedMotionSource() : new DeviceMotionSource();
    const grav = new GravityProjector();
    const pipe = new AccelPipeline((e) => setPushes((p) => [...p.slice(-11), e.depthCm]));
    const rawBuf: number[] = [];
    const vBuf: number[] = [];
    let lastT: number | null = null;
    let frame = 0;
    src.start((smp) => {
      const dt = lastT === null ? 1 / 60 : (smp.t - lastT) / 1000;
      lastT = smp.t;
      pipe.push(smp);
      rawBuf.push(Math.hypot(smp.gx, smp.gy, smp.gz) - 9.81);
      vBuf.push(grav.verticalAcceleration(smp, dt));
      if (rawBuf.length > WINDOW) rawBuf.shift();
      if (vBuf.length > WINDOW) vBuf.shift();
      if (++frame % 4 === 0) {
        if (raw.current) plot(raw.current, rawBuf, '#687076', 15);
        if (vert.current) plot(vert.current, vBuf, '#E5484D', 15);
        setHz(pipe.sampleHz);
      }
    });
    running?.stop();
    setRunning(src);
  };

  return (
    <Shell title="Sensor debug" back="settings">
      <Note>
        Top: raw acceleration magnitude minus gravity. Bottom: vertical acceleration after the
        gravity projection (positive = toward the floor). Scale ±15 m/s².
      </Note>
      <div className={s.actions}>
        <Button variant="primary" onClick={() => void start(false)}>
          Phone sensor
        </Button>
        <Button variant="secondary" onClick={() => void start(true)}>
          Simulated
        </Button>
      </div>
      <canvas ref={raw} className={s.plot} aria-label="Raw acceleration plot" />
      <canvas ref={vert} className={s.plot} aria-label="Vertical acceleration plot" />
      <dl className={`${s.dl} ${s.panel}`}>
        <dt>Sample rate</dt>
        <dd>{hz ? `${Math.round(hz)} Hz` : '–'}</dd>
        <dt>Last pushes (cm)</dt>
        <dd>{pushes.map((d) => d.toFixed(1)).join(' · ') || '–'}</dd>
      </dl>
    </Shell>
  );
}
