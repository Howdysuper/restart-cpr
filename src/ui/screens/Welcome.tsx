/**
 * Welcome.tsx — S1, first launch only (playbook §12).
 * Leads with the instrument itself: a live depth ring driven by the simulated learner,
 * so the first thing anyone sees is ReStart measuring pushes, not a slogan.
 * Then the 911 notice and the two ways in.
 */
import type { JSX } from 'react';
import { PRACTICE_DISCLAIMER } from '../../science/ahaTargets';
import type { EngineOptions } from '../../session/sessionEngine';
import { useEngine } from '../hooks/useEngine';
import { SimulatedMotionSource } from '../../sensing/simulatedSource';
import { DepthRing } from '../components/DepthRing';
import { CueBanner } from '../components/LiveReadouts';
import { Button } from '../components/Controls';
import { EmergencyLink, Wordmark } from '../components/Shell';
import { Icon } from '../components/Icon';
import { navigate } from '../router';
import { useApp, useT } from '../store';
import s from './welcome.module.css';

const demoOptions = (): EngineOptions => ({
  mode: 'demo',
  durationS: 600,
  population: 'adult',
  source: new SimulatedMotionSource(),
  simulated: true,
  sound: false,
  haptics: false,
  recordRaw: false,
});
const ignoreFinish = (): void => undefined;

/** S1. */
export function Welcome(): JSX.Element {
  const t = useT();
  const update = useApp((st) => st.update);
  const { snap } = useEngine(demoOptions, ignoreFinish, true);
  const last = snap?.events.at(-1);

  const go = (route: 'learn' | 'placement'): void => {
    update({ onboarded: true });
    navigate(route);
  };

  return (
    <div className={s.page}>
      <section className={s.instrument} aria-label="Live demonstration of the depth gauge">
        <div className={s.instrumentBar}>
          <Wordmark onNight />
          <EmergencyLink onNight />
        </div>
        <div className={s.instrumentBody}>
          <DepthRing
            liveCm={snap?.roughDepthCm ?? 0}
            lastCm={last?.depthCm ?? null}
            population="adult"
            beat={snap?.beat ?? 0}
          />
          {snap && <CueBanner cue={snap.cue} t={t} />}
          <p className={s.demoNote}>
            <span className={s.demoDot} aria-hidden="true" />
            Simulated learner. On your phone, these are your own pushes.
          </p>
        </div>
      </section>

      <section className={s.copy}>
        <h1 className={s.headline}>{t('tagline')}</h1>
        <p className={s.sub}>
          Your phone, flat on a cushion under your hands, measures every push: how deep, how fast,
          and whether you let the chest rise. Then it tells you when to practice again, before the
          skill fades.
        </p>

        <div className={s.emergency} role="note">
          <Icon name="alert" size={22} />
          <p>
            <strong>{t('emergencyTitle')}</strong> {t('emergencyBody')}
          </p>
        </div>

        <div className={s.ctas}>
          <Button variant="primary" big block icon="book" onClick={() => go('learn')}>
            {t('startLearning')}
          </Button>
          <Button variant="secondary" big block icon="phone" onClick={() => go('placement')}>
            {t('knowCpr')}
          </Button>
        </div>
        <p className={s.disclaimer}>{PRACTICE_DISCLAIMER}</p>
      </section>
    </div>
  );
}
