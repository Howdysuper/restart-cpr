/**
 * Charts.tsx
 * Purpose: small, dependency-free SVG charts: the per-push depth timeline (report), the
 * score history (progress) and the freshness meter (home). Every chart has a text
 * equivalent for screen readers.
 * Serves: F2, F6, F10.
 */
import type { JSX } from 'react';
import { DEPTH_TARGETS_CM, type Population } from '../../science/ahaTargets';
import type { CompressionEvent } from '../../sensing/types';
import { depthTone } from './DepthRing';
import s from './charts.module.css';

const MAX_DEPTH_CM = 8;

interface TimelineProps {
  events: readonly CompressionEvent[];
  population: Population;
  label: string;
}

/** One bar per push, coloured by zone, with the target band drawn behind. */
export function DepthTimeline({ events, population, label }: TimelineProps): JSX.Element {
  const band = DEPTH_TARGETS_CM[population];
  const n = Math.max(events.length, 1);
  const w = 600;
  const h = 140;
  const barW = w / n;
  const y = (cm: number): number => h - (Math.min(MAX_DEPTH_CM, cm) / MAX_DEPTH_CM) * h;
  const inBand = events.filter((e) => depthTone(e.depthCm, population) === 'good').length;
  return (
    <figure className={s.timeline}>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`${label}: ${inBand} of ${events.length} pushes in the ${band.min}-${band.max} cm target`}
      >
        <rect
          className={s.bandRect}
          x={0}
          y={y(band.max)}
          width={w}
          height={y(band.min) - y(band.max)}
        />
        {events.map((e, i) => (
          <rect
            key={i}
            className={s.bar}
            data-tone={depthTone(e.depthCm, population)}
            x={i * barW + barW * 0.15}
            width={Math.max(1, barW * 0.7)}
            y={y(e.depthCm)}
            height={h - y(e.depthCm)}
          />
        ))}
      </svg>
      <figcaption className={s.axis}>
        <span>Start</span>
        <span className={s.legend}>
          <i className={s.swatch} data-tone="good" /> {band.min}–{band.max} cm target
        </span>
        <span>End</span>
      </figcaption>
    </figure>
  );
}

interface HistoryProps {
  scores: { at: number; score: number }[];
  label: string;
}

/** Score history as a stepped line with points. */
export function ScoreHistory({ scores, label }: HistoryProps): JSX.Element {
  const w = 600;
  const h = 160;
  const pad = 12;
  const n = scores.length;
  const x = (i: number): number => (n <= 1 ? w / 2 : pad + (i / (n - 1)) * (w - pad * 2));
  const y = (v: number): number => h - pad - (v / 100) * (h - pad * 2);
  const points = scores.map((p, i) => `${x(i)},${y(p.score)}`).join(' ');
  return (
    <figure className={s.history}>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        role="img"
        aria-label={`${label}: ${scores.map((p) => p.score).join(', ')}`}
      >
        <line className={s.grid} x1={0} x2={w} y1={y(70)} y2={y(70)} />
        <text className={s.gridLabel} x={w - 4} y={y(70) - 6} textAnchor="end">
          70
        </text>
        {n > 1 && <polyline className={s.line} points={points} />}
        {scores.map((p, i) => (
          <circle key={p.at} className={s.dot} cx={x(i)} cy={y(p.score)} r={5} />
        ))}
      </svg>
    </figure>
  );
}

interface MeterProps {
  pct: number;
  label: string;
}

/** Battery-style freshness meter: 5 segments (playbook §12 S2 "▮▮▮▮▯"). */
export function FreshnessMeter({ pct, label }: MeterProps): JSX.Element {
  const segments = 5;
  const filled = Math.round((Math.max(0, Math.min(100, pct)) / 100) * segments);
  const tone = pct >= 80 ? 'good' : pct >= 60 ? 'low' : 'stale';
  return (
    <div
      className={s.meter}
      data-tone={tone}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
    >
      {Array.from({ length: segments }, (_, i) => (
        <span key={i} className={s.cell} data-on={i < filled} />
      ))}
      <span className={s.cap} />
    </div>
  );
}
