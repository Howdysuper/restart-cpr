/**
 * Progress.tsx — S8 (playbook §12): score history, best, practice-week streak, badges,
 * and the freshness forecast from the decay model.
 */
import { useEffect, useState, type JSX } from 'react';
import { isRealPractice, listSessions } from '../../data/db';
import { forecastBelowThreshold, planFromHistory } from '../../schedule/decayScheduler';
import type { Session } from '../../session/types';
import type { StringKey } from '../i18n/strings';
import { Button, Note } from '../components/Controls';
import { ScoreHistory } from '../components/Charts';
import { Icon } from '../components/Icon';
import { Shell } from '../components/Shell';
import { navigate } from '../router';
import { useApp, useT } from '../store';
import { formatDay } from './Home';
import { earnedBadges, weekStreak } from './progressLogic';
import s from './screens.module.css';

/** S8. */
export function Progress(): JSX.Element {
  const t = useT();
  const lang = useApp((st) => st.settings.lang);
  const [sessions, setSessions] = useState<Session[] | null>(null);

  useEffect(() => {
    void listSessions().then(setSessions);
  }, []);

  const real = (sessions ?? []).filter(isRealPractice).reverse();
  if (sessions && real.length === 0) {
    return (
      <Shell title={t('progressTitle')} back="home">
        <Note>{t('noHistory')}</Note>
        <Button variant="primary" big block icon="play" onClick={() => navigate('home')}>
          {t('practiceNow')}
        </Button>
      </Shell>
    );
  }

  const scores = real.map((x) => ({ at: x.startedAt, score: x.score.total }));
  const best = scores.reduce((m, p) => Math.max(m, p.score), 0);
  const now = Date.now();
  const streak = weekStreak(
    real.map((x) => x.startedAt),
    now,
  );
  const badges = earnedBadges(real, now);
  const forecast = scores.length ? forecastBelowThreshold(planFromHistory(scores)) : null;

  return (
    <Shell title={t('progressTitle')} back="home">
      <section className={s.section}>
        <div className={s.split}>
          <h2 className={s.sectionTitle}>{t('scoreHistory')}</h2>
          <span className={`${s.muted} num`}>
            {t('best')} {best}
          </span>
        </div>
        <div className={s.panel}>
          <ScoreHistory scores={scores.slice(-20)} label={t('scoreHistory')} />
        </div>
      </section>

      <dl className={`${s.dl} ${s.panel}`}>
        <dt>{t('streak')}</dt>
        <dd>{streak}</dd>
        {forecast !== null && (
          <>
            <dt>{t('forecastLine')}</dt>
            <dd>{formatDay(forecast, lang)}</dd>
          </>
        )}
      </dl>

      <section className={s.section}>
        <h2 className={s.sectionTitle}>{t('badges')}</h2>
        {badges.length === 0 ? (
          <p className={s.muted}>Practice on different weeks to earn consistency badges.</p>
        ) : (
          <ul className={`${s.stackTight} ${s.plainList}`}>
            {badges.map((b) => (
              <li key={b} className={s.check}>
                <Icon name="check" size={18} />
                {t(`badge_${b}` as StringKey)}
              </li>
            ))}
          </ul>
        )}
      </section>
    </Shell>
  );
}
