/**
 * LessonFigure.tsx
 * Purpose: original line illustrations for the lessons (F7) and placement guide (F3).
 * Drawn as simple strokes in the app's ink with one brand-red accent; calm, never gory
 * (playbook §8 tone). Each figure has a caption that is also its accessible name.
 */
import type { JSX } from 'react';
import type { LessonFigureId } from '../../content/lessons';
import s from './figure.module.css';

const FIGURES: Record<LessonFigureId, JSX.Element> = {
  // A person lying down; a hand taps the shoulder; sound marks above.
  recognize: (
    <>
      <path className={s.floor} d="M20 150h280" />
      <circle className={s.line} cx="74" cy="128" r="15" />
      <path className={s.line} d="M90 132h120c14 0 24 6 32 14M98 142l-14 8M160 132v-14l18-8" />
      <path className={s.accent} d="M150 70c0-10 8-16 16-16M146 58c4-14 18-22 30-20M188 64l14-10" />
      <path className={s.line} d="M178 110l-6-34 10-4 8 30" />
    </>
  ),
  // A phone with a speaker wave and an AED box with a heart + bolt.
  call: (
    <>
      <path className={s.floor} d="M20 150h280" />
      <rect className={s.line} x="64" y="40" width="54" height="96" rx="10" />
      <path className={s.line} d="M84 124h14" />
      <path className={s.accent} d="M132 70c8 6 8 18 0 24M144 60c14 10 14 34 0 44" />
      <rect className={s.line} x="190" y="66" width="80" height="70" rx="10" />
      <path
        className={s.accentFill}
        d="M230 86c-6-7-16-2-14 6 2 7 14 14 14 14s12-7 14-14c2-8-8-13-14-6Z"
      />
      <path className={s.line} d="M216 60v-10h28v10" />
    </>
  ),
  // Two hands stacked on a phone on a cushion, arms straight from above.
  hands: (
    <>
      <rect className={s.soft} x="40" y="118" width="240" height="30" rx="14" />
      <rect className={s.line} x="118" y="104" width="84" height="16" rx="5" />
      <path className={s.line} d="M126 104c0-14 10-22 34-22s34 8 34 22" />
      <path className={s.line} d="M136 82c0-10 10-16 24-16s24 6 24 16" />
      <path className={s.line} d="M142 66V20M178 66V20" />
      <path className={s.accent} d="M160 126v14M152 134l8 8 8-8" />
    </>
  ),
  // A ruler with the 5-6 cm band, and a metronome.
  depthRate: (
    <>
      <path className={s.floor} d="M20 150h280" />
      <rect className={s.line} x="60" y="24" width="34" height="126" rx="4" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((cm) => (
        <path key={cm} className={s.thin} d={`M60 ${40 + cm * 14}h${cm % 2 ? 10 : 16}`} />
      ))}
      <rect className={s.band} x="94" y="110" width="16" height="14" />
      <text className={s.label} x="118" y="122">
        5–6 cm
      </text>
      <path className={s.line} d="M206 146l18-110h20l18 110z" />
      <path className={s.accent} d="M234 128l26-70" />
      <circle className={s.accentFill} cx="252" cy="80" r="6" />
      <text className={s.label} x="208" y="168">
        110 / min
      </text>
    </>
  ),
  // One rescuer kneeling, arms straight, over a person; arrows show the push.
  handsOnly: (
    <>
      <path className={s.floor} d="M20 150h280" />
      <path className={s.line} d="M60 140h150c10 0 18 4 22 10" />
      <circle className={s.line} cx="50" cy="132" r="12" />
      <circle className={s.line} cx="168" cy="36" r="13" />
      <path className={s.line} d="M168 50l4 40M172 90l-30 36M172 90l26 28 30 4" />
      <path className={s.line} d="M166 62l-4 56M176 62l-6 56" />
      <path className={s.accent} d="M150 28v-16M142 20l8-8 8 8M150 104v14M142 110l8 8 8-8" />
    </>
  ),
};

/** One illustration with its caption. */
export function LessonFigure({
  id,
  caption,
}: {
  id: LessonFigureId;
  caption: string;
}): JSX.Element {
  return (
    <figure className={s.figure}>
      <svg viewBox="0 0 320 176" role="img" aria-label={caption}>
        {FIGURES[id]}
      </svg>
      <figcaption className={s.caption}>{caption}</figcaption>
    </figure>
  );
}
