/**
 * LiveReadouts.tsx
 * Purpose: the Rate strip and the Cue banner (playbook §11).
 *  - Rate strip: 80-140 per minute with the 100-120 band highlighted; a needle shows the
 *    rolling 5-compression rate.
 *  - Cue banner: one large instruction, colour + arrow shape + word (never colour alone),
 *    announced politely to screen readers.
 * Serves: F1, F4, F11.
 */
import type { JSX } from 'react';
import { RATE_TARGET_MAX_CPM, RATE_TARGET_MIN_CPM } from '../../science/ahaTargets';
import type { Cue } from '../../session/cueEngine';
import type { StringKey } from '../i18n/strings';
import { Icon } from './Icon';
import s from './session.module.css';

const STRIP_MIN = 80;
const STRIP_MAX = 140;

/** Position (0..100%) of a rate on the strip. */
function pos(cpm: number): number {
  return (
    ((Math.min(STRIP_MAX, Math.max(STRIP_MIN, cpm)) - STRIP_MIN) / (STRIP_MAX - STRIP_MIN)) * 100
  );
}

interface RateProps {
  rateCpm: number | null;
  label: string;
}

/** Horizontal rate gauge. */
export function RateStrip({ rateCpm, label }: RateProps): JSX.Element {
  const tone =
    rateCpm === null
      ? 'neutral'
      : rateCpm < RATE_TARGET_MIN_CPM
        ? 'low'
        : rateCpm > RATE_TARGET_MAX_CPM
          ? 'high'
          : 'good';
  return (
    <div className={s.rate} data-tone={tone}>
      <div className={s.rateHead}>
        <span className={s.rateLabel}>{label}</span>
        <span className={`${s.rateValue} num`}>
          {rateCpm === null ? '–' : Math.round(rateCpm)}
          <span className={s.rateUnit}>/min</span>
        </span>
      </div>
      <div
        className={s.rateTrack}
        role="meter"
        aria-label={label}
        aria-valuemin={STRIP_MIN}
        aria-valuemax={STRIP_MAX}
        aria-valuenow={rateCpm === null ? undefined : Math.round(rateCpm)}
      >
        <span
          className={s.rateBand}
          style={{
            left: `${pos(RATE_TARGET_MIN_CPM)}%`,
            width: `${pos(RATE_TARGET_MAX_CPM) - pos(RATE_TARGET_MIN_CPM)}%`,
          }}
        />
        {rateCpm !== null && (
          // The full-width rail moves by transform (cheap, no layout); the needle rides at its left edge.
          <span className={s.rateRail} style={{ transform: `translateX(${pos(rateCpm)}%)` }}>
            <span className={s.rateNeedle} />
          </span>
        )}
      </div>
      <div className={`${s.rateScale} num`} aria-hidden="true">
        <span>{STRIP_MIN}</span>
        <span>{RATE_TARGET_MIN_CPM}</span>
        <span>{RATE_TARGET_MAX_CPM}</span>
        <span>{STRIP_MAX}</span>
      </div>
    </div>
  );
}

interface CueProps {
  cue: Cue;
  t: (k: StringKey) => string;
  size?: 'phone' | 'projector';
}

/** The single coaching instruction. */
export function CueBanner({ cue, t, size = 'phone' }: CueProps): JSX.Element {
  return (
    <div
      className={`${s.cue} ${size === 'projector' ? s.cueBig : ''}`}
      data-tone={cue.tone}
      aria-live="polite"
    >
      <span className={s.cueIcon}>
        <Icon name={cue.icon} size={size === 'projector' ? 40 : 30} />
      </span>
      <span className={s.cueText}>{t(`cue_${cue.id}` as StringKey)}</span>
    </div>
  );
}
