/**
 * Placement.tsx — S3 guided first-run calibration (F3, playbook §12).
 * Step 1: where to put the phone. Step 2: permission + 5 s stillness check (sample rate
 * must be ≥ 50 Hz). Step 3: 5 practice pushes; if their depths vary a lot, the surface is
 * probably too soft and the app says so.
 */
import { useRef, useState, type JSX } from 'react';
import { AccelPipeline } from '../../sensing/accel/accelPipeline';
import {
  DeviceMotionSource,
  measureStillness,
  requestMotionPermission,
} from '../../sensing/accel/motionSource';
import { median } from '../../session/scorer';
import type { CompressionEvent } from '../../sensing/types';
import { Button, Note } from '../components/Controls';
import { Icon } from '../components/Icon';
import { LessonFigure } from '../components/LessonFigure';
import { Shell } from '../components/Shell';
import { navigate } from '../router';
import { useApp, useT } from '../store';
import { formatNumber } from '../format';
import s from './screens.module.css';

/** Minimum usable sample rate (playbook §18.1 step 1). */
const MIN_SAMPLE_HZ = 50;
/** More movement than this (m/s² standard deviation) during the stillness check = not still. */
const STILL_MAX_STD = 0.35;
/** Practice pushes needed in step 3. */
const PRACTICE_PUSHES = 5;
/** If the spread of the 5 depths is larger than this (cm), warn about a soft surface. */
const SOFT_SURFACE_SPREAD_CM = 1.5;

type Phase = 'intro' | 'checking' | 'still-ok' | 'pushing' | 'done' | 'error';

/** S3. */
export function Placement({ params }: { params: URLSearchParams }): JSX.Element {
  const t = useT();
  const update = useApp((st) => st.update);
  const [phase, setPhase] = useState<Phase>('intro');
  const [hz, setHz] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [pushes, setPushes] = useState<CompressionEvent[]>([]);
  const sourceRef = useRef<DeviceMotionSource | null>(null);
  const duration = params.get('d') ?? '60';

  const checkStill = async (): Promise<void> => {
    setMessage(null);
    const permission = await requestMotionPermission(); // must run inside this tap (iOS)
    if (permission !== 'granted') {
      setPhase('error');
      setMessage(t(permission === 'denied' ? 'motionDenied' : 'noSensor'));
      return;
    }
    setPhase('checking');
    const result = await measureStillness(new DeviceMotionSource(), 5000);
    setHz(result.sampleHz);
    if (result.samples < 10) {
      setPhase('error');
      setMessage(t('noSensor'));
      return;
    }
    if (result.motionStdMs2 > STILL_MAX_STD) {
      setPhase('intro');
      setMessage(t('tooMuchMotion'));
      return;
    }
    setPhase('still-ok');
    startPushes();
  };

  const startPushes = (): void => {
    const found: CompressionEvent[] = [];
    const pipeline = new AccelPipeline((e) => {
      found.push(e);
      setPushes([...found]);
      if (found.length >= PRACTICE_PUSHES) {
        sourceRef.current?.stop();
        setPhase('done');
      }
    });
    const src = new DeviceMotionSource();
    sourceRef.current = src;
    src.start((sample) => pipeline.push(sample));
    setPhase('pushing');
  };

  const depths = pushes.map((p) => p.depthCm);
  const spread = depths.length ? Math.max(...depths) - Math.min(...depths) : 0;
  const soft = phase === 'done' && spread > SOFT_SURFACE_SPREAD_CM;

  const begin = (): void => {
    sourceRef.current?.stop();
    update({ calibrated: true });
    navigate('session', { d: duration, mode: 'phone' });
  };

  return (
    <Shell title={t('placementTitle')} back="home">
      <LessonFigure
        id="hands"
        caption="Phone flat on the cushion, both hands stacked on it, arms straight."
      />
      <ol className={s.ol}>
        <li>
          <strong>{t('step1')}</strong>
          <p className={`${s.small} ${s.muted}`}>{t('step1Detail')}</p>
        </li>
        <li>
          <strong>{t('step2')}</strong>
          {hz > 0 && (
            <p className={`${s.check} ${hz >= MIN_SAMPLE_HZ ? s.ok : s.warn}`}>
              <Icon name={hz >= MIN_SAMPLE_HZ ? 'check' : 'alert'} size={18} />
              <span className="num">
                {hz >= MIN_SAMPLE_HZ ? t('sensorOk') : t('sensorSlow')} · {Math.round(hz)} Hz
              </span>
            </p>
          )}
        </li>
        <li>
          <strong>{t('step3')}</strong>
          {(phase === 'pushing' || phase === 'done') && (
            <p className={`${s.check} ${phase === 'done' && !soft ? s.ok : ''}`} aria-live="polite">
              <span className="num">
                {Math.min(pushes.length, PRACTICE_PUSHES)} / {PRACTICE_PUSHES}
              </span>
              {phase === 'done' && <span>· {soft ? t('surfaceSoft') : t('surfaceOk')}</span>}
              {phase === 'done' && (
                <span className="num">· median {formatNumber(median(depths), 1)} cm</span>
              )}
            </p>
          )}
        </li>
      </ol>

      {message && <Note warn>{message}</Note>}

      <div className={s.stack}>
        {(phase === 'intro' || phase === 'checking') && (
          <Button
            variant="primary"
            big
            block
            icon="phone"
            disabled={phase === 'checking'}
            onClick={() => void checkStill()}
          >
            {phase === 'checking' ? `${t('step2')}…` : t('allowMotion')}
          </Button>
        )}
        {(phase === 'done' || phase === 'pushing') && (
          <Button
            variant="primary"
            big
            block
            icon="play"
            onClick={begin}
            disabled={phase === 'pushing'}
          >
            {t('begin')}
          </Button>
        )}
        {phase === 'error' && (
          <Button
            variant="primary"
            big
            block
            icon="play"
            onClick={() => navigate('session', { d: duration, mode: 'demo' })}
          >
            {t('tryDemo')}
          </Button>
        )}
        <Button variant="quiet" onClick={() => navigate('session', { d: duration, mode: 'demo' })}>
          {t('tryDemo')}
        </Button>
      </div>
    </Shell>
  );
}
