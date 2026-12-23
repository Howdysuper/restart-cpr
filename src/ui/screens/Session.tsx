/**
 * Session.tsx — S4 live session (playbook §12), on the dark "night" surface.
 * Modes: phone (real accelerometer), demo (simulated learner), paired (phone that also
 * streams every compression to the laptop coach). The phone screen is often under the
 * hands, so audio carries phone-only mode; this view is for a mirror or the laptop.
 */
import { useCallback, useEffect, type JSX } from 'react';
import { saveResearchRecording, saveSession } from '../../data/db';
import { DeviceMotionSource } from '../../sensing/accel/motionSource';
import { SimulatedMotionSource } from '../../sensing/simulatedSource';
import { speak } from '../../session/audio';
import { rollingRatesCpm } from '../../session/scorer';
import type { SessionEngine } from '../../session/sessionEngine';
import type { Session as SessionRecord, SessionMode } from '../../session/types';
import { usePeer } from '../../pairing/peerStore';
import { useTeacher } from '../../teacher/teacherStore';
import { translate, type StringKey } from '../i18n/strings';
import { DepthRing } from '../components/DepthRing';
import { CueBanner, RateStrip } from '../components/LiveReadouts';
import { Button } from '../components/Controls';
import { EmergencyLink } from '../components/Shell';
import { useEngine } from '../hooks/useEngine';
import { navigate } from '../router';
import { useApp, useT } from '../store';
import s from './session.module.css';

/** "0:42" */
export function clock(seconds: number): string {
  const sec = Math.max(0, Math.floor(seconds));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

/** S4. */
export function Session({ params }: { params: URLSearchParams }): JSX.Element {
  const t = useT();
  const settings = useApp((st) => st.settings);
  const setLastSession = useApp((st) => st.setLastSession);
  const peer = usePeer((st) => st.peer);
  const requested = (params.get('mode') ?? 'phone') as SessionMode;
  const mode: SessionMode = requested === 'phone' && peer?.status === 'open' ? 'paired' : requested;
  const durationS = Number(params.get('d') ?? '60') || 60;
  const simulated = mode === 'demo' || params.get('sim') === '1';
  const setTeacherPending = useTeacher((st) => st.setPending);

  useEffect(() => {
    document.body.dataset.scheme = 'night';
    return () => {
      delete document.body.dataset.scheme;
    };
  }, []);

  const onFinish = useCallback(
    (session: SessionRecord, engine: SessionEngine) => {
      void saveSession(session);
      if (settings.research && session.mode !== 'demo') {
        void saveResearchRecording({
          sessionId: session.id,
          startedAt: session.startedAt,
          rows: engine.rawSamples(),
        });
      }
      peer?.send({ type: 'cmd', cmd: 'stop' });
      setLastSession(session);
      if (session.mode === 'teacher-test') {
        setTeacherPending(session.id);
        navigate('teacher');
      } else {
        navigate('report', { id: session.id });
      }
    },
    [peer, setLastSession, setTeacherPending, settings.research],
  );

  const { engine, snap } = useEngine(
    () => ({
      mode,
      durationS,
      population: settings.population,
      source: simulated ? new SimulatedMotionSource() : new DeviceMotionSource(),
      simulated,
      sound: settings.sound,
      haptics: settings.haptics,
      recordRaw: settings.research,
      onEvent: (e) => peer?.send({ type: 'evt', e }),
      onCueChange: (cue) => {
        if (settings.voice && cue.id !== 'start')
          speak(
            translate(settings.lang, `cue_${cue.id}` as StringKey),
            settings.lang === 'es' ? 'es-ES' : 'en-US',
          );
      },
    }),
    onFinish,
  );

  // Paired phone: stream the live rough depth to the laptop ring ~10 times a second.
  useEffect(() => {
    if (mode !== 'paired' || snap?.state !== 'active') return;
    peer?.send({ type: 'live', roughDepthCm: snap.roughDepthCm, sampleHz: snap.sampleHz });
  }, [mode, peer, snap]);

  if (!engine || !snap) return <div className={s.page} />;

  const start = (): void => {
    engine.start();
    peer?.send({ type: 'cmd', cmd: 'start', durationS });
  };
  const end = (): void => {
    const session = engine.finish();
    if (session) onFinish(session, engine);
    else navigate('home');
  };

  const last = snap.events.at(-1);
  const rate = snap.events.length >= 2 ? (rollingRatesCpm(snap.events).at(-1) ?? null) : null;
  const remaining = durationS - snap.elapsedS;

  return (
    <div className={s.page}>
      <header className={s.top}>
        <Button
          variant="onNight"
          icon="close"
          onClick={() => {
            engine.abort();
            navigate('home');
          }}
          aria-label="Leave session"
        >
          {t('back')}
        </Button>
        <div className={s.meta}>
          {simulated && (
            <span className={s.demo} title={t('demoExplain')}>
              {t('demoMode')}
            </span>
          )}
          {mode === 'paired' && <span className={s.paired}>{t('connected')}</span>}
          <span className={`${s.timer} num`} aria-label="Time remaining">
            {clock(snap.state === 'idle' ? durationS : remaining)}
          </span>
        </div>
        <EmergencyLink onNight />
      </header>

      <main className={s.main} id="main">
        {snap.state === 'countdown' ? (
          <div className={s.countdown} aria-live="assertive">
            <span className={`${s.countNum} num`}>{snap.countdown}</span>
            <span className={s.countLabel}>{t('getReady')}</span>
          </div>
        ) : (
          <>
            <CueBanner cue={snap.cue} t={t} />
            <DepthRing
              liveCm={snap.roughDepthCm}
              lastCm={last?.depthCm ?? null}
              population={settings.population}
              beat={snap.beat}
            />
            <RateStrip rateCpm={rate} label={t('rate')} />
          </>
        )}
        {simulated && snap.state === 'idle' && <p className={s.note}>{t('demoExplain')}</p>}
      </main>

      <footer className={s.controls}>
        {snap.state === 'idle' && (
          <Button variant="primary" big block icon="play" onClick={start}>
            {t('begin')}
          </Button>
        )}
        {snap.state === 'active' && (
          <>
            <Button variant="onNight" big icon="pause" onClick={() => engine.pause()}>
              {t('pause')}
            </Button>
            <Button variant="onNight" big onClick={end}>
              {t('endSession')}
            </Button>
          </>
        )}
        {snap.state === 'paused' && (
          <>
            <Button variant="primary" big icon="play" onClick={() => engine.resume()}>
              {t('resume')}
            </Button>
            <Button variant="onNight" big onClick={end}>
              {t('endSession')}
            </Button>
          </>
        )}
        {snap.state !== 'idle' && (
          <p className={`${s.count} num`}>
            {snap.events.length} {t('compressions').toLowerCase()}
          </p>
        )}
      </footer>
    </div>
  );
}
