/**
 * Coach.tsx — S5 paired laptop coach, the competition hero screen (playbook §12).
 * Camera + skeleton on the left; depth ring, rate, release and form status on the right;
 * one large cue on top. Projector-friendly, dark, large type.
 */
import { useCallback, useEffect, type JSX } from 'react';
import { saveSession } from '../../data/db';
import { ELBOW_LOCKED_MIN_DEG, SHOULDER_OFFSET_MAX_FRACTION } from '../../science/ahaTargets';
import { median } from '../../session/scorer';
import type { Session } from '../../session/types';
import { Button } from '../components/Controls';
import { DepthRing } from '../components/DepthRing';
import { Icon } from '../components/Icon';
import { CueBanner, RateStrip } from '../components/LiveReadouts';
import { PoseOverlay } from '../components/PoseOverlay';
import { EmergencyLink, Wordmark } from '../components/Shell';
import { useCoachSession } from '../hooks/useCoachSession';
import { usePoseCamera } from '../hooks/usePoseCamera';
import { navigate } from '../router';
import { useApp, useT } from '../store';
import { clock } from './Session';
import c from './coach.module.css';

/** A status line with icon + word + colour (never colour alone). */
function Status({
  label,
  ok,
  value,
}: {
  label: string;
  ok: boolean | null;
  value: string;
}): JSX.Element {
  return (
    <div className={c.status} data-ok={ok === null ? 'unknown' : ok}>
      <span className={c.statusLabel}>{label}</span>
      <span className={c.statusValue}>
        {ok !== null && <Icon name={ok ? 'check' : 'alert'} size={22} />}
        {value}
      </span>
    </div>
  );
}

/** S5. */
export function Coach(): JSX.Element {
  const t = useT();
  const population = useApp((st) => st.settings.population);
  const setLastSession = useApp((st) => st.setLastSession);
  const cam = usePoseCamera();

  const onDone = useCallback(
    (s: Session) => {
      void saveSession(s);
      setLastSession(s);
      navigate('report', { id: s.id });
    },
    [setLastSession],
  );
  const { view, paired, begin, finish } = useCoachSession(cam.fuser, population, onDone);

  useEffect(() => {
    document.body.dataset.scheme = 'night';
    return () => {
      delete document.body.dataset.scheme;
    };
  }, []);

  const last = view.events.at(-1);
  const release = view.events.length ? median(view.events.slice(-5).map((e) => e.releaseQ)) : null;
  const form = view.fused?.form ?? null;
  const elbowOk = form && form.visible ? form.elbowAngleDeg >= ELBOW_LOCKED_MIN_DEG : null;
  const alignOk = form && form.visible ? form.shoulderOffset <= SHOULDER_OFFSET_MAX_FRACTION : null;

  return (
    <div className={c.page}>
      <header className={c.top}>
        <button type="button" className={c.back} onClick={() => navigate('home')}>
          <Icon name="back" size={20} /> {t('back')}
        </button>
        <Wordmark onNight />
        <div className={c.topRight}>
          <span className={c.badge} data-on={paired}>
            {paired ? t('connected') : 'Simulated phone'}
          </span>
          {view.running && (
            <span className={`${c.timer} num`}>{clock(view.durationS - view.elapsedS)}</span>
          )}
          <EmergencyLink onNight />
        </div>
      </header>

      <CueBanner cue={view.cue} t={t} size="projector" />

      <div className={c.grid}>
        <section className={c.camera} aria-label="Camera with arm overlay">
          <video ref={cam.videoRef} className={c.video} playsInline muted />
          <PoseOverlay video={cam.videoRef} latest={cam.latest} className={c.overlay} />
          {cam.status !== 'running' && (
            <div className={c.cameraIdle}>
              <p>
                {cam.status === 'loading'
                  ? t('loadingModel')
                  : cam.status === 'denied'
                    ? t('cameraDenied')
                    : t('cameraHint')}
              </p>
              {cam.status !== 'loading' && (
                <Button variant="primary" big icon="camera" onClick={() => void cam.start()}>
                  {t('cameraStart')}
                </Button>
              )}
              {cam.status === 'error' && (
                <p>Could not load the pose model. Phone feedback still works.</p>
              )}
            </div>
          )}
          {cam.status === 'running' && (
            <span className={`${c.fps} num`}>
              {Math.round(cam.fps)} {t('fps')} · on-device
            </span>
          )}
        </section>

        <section className={c.readouts}>
          <DepthRing
            liveCm={view.liveCm}
            lastCm={last?.depthCm ?? null}
            population={population}
            beat={view.beat}
            size="projector"
          />
          <RateStrip rateCpm={view.fused?.rateCpm ?? null} label={t('rate')} />
          <div className={c.statuses}>
            <Status
              label={t('release')}
              ok={release === null ? null : release >= 0.45}
              value={release === null ? '–' : `${Math.round(release * 100)}%`}
            />
            <Status
              label={t('elbows')}
              ok={elbowOk}
              value={
                elbowOk === null
                  ? '–'
                  : `${Math.round(form?.elbowAngleDeg ?? 0)}° ${elbowOk ? t('locked') : t('bent')}`
              }
            />
            <Status
              label={t('shoulders')}
              ok={alignOk}
              value={alignOk === null ? '–' : alignOk ? t('aligned') : t('offset')}
            />
          </div>
        </section>
      </div>

      <footer className={c.controls}>
        {!view.running ? (
          paired ? (
            <p className={c.wait}>{t('waitingForPhone')} Start the session on the phone.</p>
          ) : (
            <>
              <Button variant="primary" big icon="play" onClick={() => begin(60, true)}>
                Start 1-minute demo
              </Button>
              <Button variant="onNight" big icon="laptop" onClick={() => navigate('pair')}>
                {t('pairLaptop')}
              </Button>
            </>
          )
        ) : (
          <Button variant="onNight" big onClick={finish}>
            {t('endSession')}
          </Button>
        )}
      </footer>
    </div>
  );
}
