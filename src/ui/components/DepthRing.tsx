/**
 * DepthRing.tsx
 * Purpose: the glanceable depth gauge (playbook §11 "Depth ring"). A 270° arc from 0 to
 * 8 cm with the target band painted green. The fill follows the hands in real time and the
 * centre shows the last measured push in cm. The outer ring pulses on every metronome beat
 * (the visual metronome: iPhones cannot vibrate, deaf users cannot hear the click).
 * Serves: F1, F4, F11.
 */
import type { JSX } from 'react';
import { DEPTH_TARGETS_CM, type Population } from '../../science/ahaTargets';
import { formatNumber } from '../format';
import s from './session.module.css';

/** The gauge's full scale. */
const MAX_CM = 8;
/** The arc covers 270°, open at the bottom. */
const SWEEP_DEG = 270;
const START_DEG = 135;
const R = 120;
const C = 150;

/** Point on the circle at `deg` (0° = 3 o'clock, clockwise because SVG y points down). */
function polar(deg: number, r = R): [number, number] {
  const rad = (deg * Math.PI) / 180;
  return [C + r * Math.cos(rad), C + r * Math.sin(rad)];
}

/** SVG arc path from depth a to depth b (cm). */
function arc(aCm: number, bCm: number, r = R): string {
  const a = START_DEG + (Math.max(0, aCm) / MAX_CM) * SWEEP_DEG;
  const b = START_DEG + (Math.min(MAX_CM, bCm) / MAX_CM) * SWEEP_DEG;
  const [x1, y1] = polar(a, r);
  const [x2, y2] = polar(b, r);
  const large = b - a > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

/** Which colour role a depth falls in. */
export function depthTone(depthCm: number, population: Population): 'low' | 'good' | 'high' {
  const band = DEPTH_TARGETS_CM[population];
  if (depthCm < band.min) return 'low';
  if (depthCm > band.max) return 'high';
  return 'good';
}

interface Props {
  /** Live rough displacement (cm) for instant motion. */
  liveCm: number;
  /** Last measured compression depth (cm), or null before the first push. */
  lastCm: number | null;
  population: Population;
  /** Increments on every metronome beat. */
  beat: number;
  size?: 'phone' | 'projector';
}

/** The depth ring. */
export function DepthRing({
  liveCm,
  lastCm,
  population,
  beat,
  size = 'phone',
}: Props): JSX.Element {
  const band = DEPTH_TARGETS_CM[population];
  const fill = Math.min(MAX_CM, Math.max(0, liveCm));
  const tone = lastCm === null ? 'neutral' : depthTone(lastCm, population);
  const inches = lastCm === null ? null : lastCm / 2.54;
  const [markX, markY] = polar(START_DEG + (Math.min(MAX_CM, lastCm ?? 0) / MAX_CM) * SWEEP_DEG, R);
  const ticks = Array.from({ length: MAX_CM + 1 }, (_, cm) => cm);
  return (
    <figure className={`${s.ring} ${size === 'projector' ? s.ringBig : ''}`} data-tone={tone}>
      <svg viewBox="0 0 300 300" aria-hidden="true">
        <circle key={beat} className={s.pulse} cx={C} cy={C} r={R + 22} />
        <path className={s.track} d={arc(0, MAX_CM)} />
        <path className={s.band} d={arc(band.min, band.max)} />
        {fill > 0.05 && <path className={s.fill} d={arc(0, fill)} />}
        {ticks.map((cm) => {
          const deg = START_DEG + (cm / MAX_CM) * SWEEP_DEG;
          const [x1, y1] = polar(deg, R - 22);
          const [x2, y2] = polar(deg, R - 30);
          const [lx, ly] = polar(deg, R - 46);
          return (
            <g key={cm}>
              <line className={s.tick} x1={x1} y1={y1} x2={x2} y2={y2} />
              {cm % 2 === 0 && (
                <text
                  className={s.tickLabel}
                  x={lx}
                  y={ly}
                  textAnchor="middle"
                  dominantBaseline="central"
                >
                  {cm}
                </text>
              )}
            </g>
          );
        })}
        {lastCm !== null && <circle className={s.mark} cx={markX} cy={markY} r={9} />}
      </svg>
      <figcaption className={s.ringCenter}>
        <span className={`${s.ringValue} num`}>{formatNumber(lastCm, 1)}</span>
        <span className={s.ringUnit}>
          cm{inches !== null && <span className="num"> · {formatNumber(inches, 1)} in</span>}
        </span>
        <span className={s.ringTarget}>
          target {band.min}–{band.max} cm
        </span>
      </figcaption>
    </figure>
  );
}
