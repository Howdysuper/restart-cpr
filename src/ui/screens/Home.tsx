/**
 * Home.tsx — S2 (playbook §12). One primary action ("Practice now"); the freshness meter
 * is the emotional hook; everything else is a quiet list.
 */
import { useEffect, useState, type JSX } from 'react';
import { practiceHistory } from '../../data/db';
import { freshnessPct, planFromHistory, type PracticePlan } from '../../schedule/decayScheduler';
import { buildRefresherIcs, downloadText } from '../../schedule/ics';
import { Button, Row, RowList, Segmented } from '../components/Controls';
import { FreshnessMeter } from '../components/Charts';
import { Shell } from '../components/Shell';
import { navigate } from '../router';
import { useApp, useT } from '../store';
import s from './screens.module.css';
import h from './home.module.css';

type Length = '30' | '60' | '120';

/** Greeting by time of day. */
function greetingKey(): 'goodMorning' | 'goodAfternoon' | 'goodEvening' {
  const hour = new Date().getHours();
  return hour < 12 ? 'goodMorning' : hour < 18 ? 'goodAfternoon' : 'goodEvening';
}

/** Format a date like "Tue, Dec 15". */
export function formatDay(epochMs: number, lang: string): string {
  return new Date(epochMs).toLocaleDateString(lang === 'es' ? 'es' : 'en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

/** S2. */
export function Home(): JSX.Element {
  const t = useT();
  const { calibrated, lang } = useApp((st) => st.settings);
  const [plan, setPlan] = useState<PracticePlan | null>(null);
  const [length, setLength] = useState<Length>('60');
  const [explain, setExplain] = useState(false);

  useEffect(() => {
    void practiceHistory().then((hist) => setPlan(hist.length ? planFromHistory(hist) : null));
  }, []);

  const fresh = plan ? freshnessPct(plan, Date.now()) : 0;
  const practice = (): void =>
    navigate(calibrated ? 'session' : 'placement', { d: length, mode: 'phone' });

  return (
    <Shell>
      <section className={h.status}>
        <p className={h.greeting}>{t(greetingKey())}</p>
        <button
          type="button"
          className={h.fresh}
          onClick={() => setExplain((v) => !v)}
          aria-expanded={explain}
        >
          <span className={h.freshLabel}>{t('freshness')}</span>
          <span className={h.freshValue}>
            <span className={`${s.bigNumber} num`}>{plan ? `${fresh}%` : '–'}</span>
            <FreshnessMeter pct={fresh} label={t('freshness')} />
          </span>
        </button>
        {explain && <p className={`${s.small} ${s.muted}`}>{t('freshnessExplain')}</p>}
        {!plan && <p className={`${s.small} ${s.muted}`}>{t('noPracticeYet')}</p>}
      </section>

      <section className={h.primary}>
        <Button variant="primary" big block icon="play" onClick={practice}>
          {t('practiceNow')}
        </Button>
        <div className={h.lengthRow}>
          <Segmented
            label="Session length"
            value={length}
            onChange={setLength}
            options={[
              { value: '30', label: t('len30') },
              { value: '60', label: t('len60') },
              { value: '120', label: t('len120') },
            ]}
          />
          <button
            type="button"
            className={h.demoLink}
            onClick={() => navigate('session', { d: length, mode: 'demo' })}
          >
            {t('tryDemo')}
          </button>
        </div>
      </section>

      {plan && (
        <section className={h.refresher}>
          <div>
            <p className={`${s.small} ${s.muted}`}>{t('nextRefresher')}</p>
            <p className={h.refresherDate}>{formatDay(plan.nextDueAt, lang)}</p>
          </div>
          <Button
            variant="quiet"
            icon="calendar"
            onClick={() =>
              downloadText(
                'restart-refresher.ics',
                buildRefresherIcs(plan.nextDueAt, window.location.origin),
                'text/calendar',
              )
            }
          >
            {t('addToCalendar')}
          </Button>
        </section>
      )}

      <RowList label="More">
        <Row
          icon="book"
          title={t('learn')}
          sub="5 short lessons, each ends with practice"
          onClick={() => navigate('learn')}
        />
        <Row
          icon="route"
          title={t('scenarios')}
          sub="Make the right call, then push"
          onClick={() => navigate('scenarios')}
        />
        <Row
          icon="laptop"
          title={t('pairLaptop')}
          sub="Laptop camera checks your arms"
          onClick={() => navigate('pair')}
        />
        <Row
          icon="chart"
          title={t('progress')}
          sub="Scores, streaks and forecast"
          onClick={() => navigate('progress')}
        />
        <Row
          icon="clipboard"
          title={t('teacher')}
          sub="Class skills-check station"
          onClick={() => navigate('teacher')}
        />
        <Row
          icon="gear"
          title={t('settings')}
          sub="Language, sound, accessibility, data"
          onClick={() => navigate('settings')}
        />
      </RowList>
    </Shell>
  );
}
