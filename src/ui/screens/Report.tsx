/**
 * Report.tsx — S6 (playbook §12). Score dial, three component bars, the per-push
 * timeline, exactly one strength and one fix, and the next refresher. Every number is
 * recomputed from the stored event log (ADR 006), never typed in separately.
 */
import { useEffect, useState, type JSX } from 'react';
import { db, practiceHistory } from '../../data/db';
import { packQr, type ResultHandoff } from '../../pairing/qrSignal';
import { planFromHistory } from '../../schedule/decayScheduler';
import { buildRefresherIcs, downloadText } from '../../schedule/ics';
import { CM_PER_INCH, PRACTICE_DISCLAIMER } from '../../science/ahaTargets';
import type { Session } from '../../session/types';
import type { StringKey } from '../i18n/strings';
import { Button, Note } from '../components/Controls';
import { DepthTimeline } from '../components/Charts';
import { Icon } from '../components/Icon';
import { QrCode } from '../components/Qr';
import { Shell } from '../components/Shell';
import { navigate } from '../router';
import { useApp, useT } from '../store';
import { formatDay } from './Home';
import { formatNumber } from '../format';
import s from './screens.module.css';
import r from './report.module.css';

/** Compact summary for the F12 results QR. */
export function toHandoff(x: Session): ResultHandoff {
  const sc = x.score;
  return {
    id: x.id,
    at: x.startedAt,
    d: x.durationS,
    s: sc.total,
    dp: Math.round(sc.depthInTargetPct * 100),
    rp: Math.round(sc.rateInTargetPct * 100),
    rl: Math.round(sc.releasePct * 100),
    ho: Math.round(sc.handsOffS),
    n: sc.compressions,
    md: Math.round(sc.medianDepthCm * 10),
    mr: Math.round(sc.medianRateCpm),
  };
}

/** Score dial: a full circle, the arc is the score. */
function ScoreDial({ score }: { score: number }): JSX.Element {
  const circ = 2 * Math.PI * 52;
  const tone = score >= 75 ? 'good' : score >= 60 ? 'low' : 'stale';
  return (
    <div className={r.dial} data-tone={tone}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle className={r.dialTrack} cx="60" cy="60" r="52" />
        <circle
          className={r.dialArc}
          cx="60"
          cy="60"
          r="52"
          strokeDasharray={`${(score / 100) * circ} ${circ}`}
        />
      </svg>
      <span className={r.dialValue}>
        <span className="num">{score}</span>
        <span className={r.dialOf}>/100</span>
      </span>
    </div>
  );
}

/** One labelled percentage bar. */
function Bar({ label, value }: { label: string; value: number }): JSX.Element {
  const pct = Math.round(value * 100);
  return (
    <div className={r.bar}>
      <div className={r.barHead}>
        <span>{label}</span>
        <span className="num">{pct}%</span>
      </div>
      <div className={r.barTrack}>
        <span
          className={r.barFill}
          data-tone={pct >= 75 ? 'good' : 'low'}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

/** S6. */
export function Report({ params }: { params: URLSearchParams }): JSX.Element {
  const t = useT();
  const lang = useApp((st) => st.settings.lang);
  const last = useApp((st) => st.lastSession);
  const [session, setSession] = useState<Session | null>(last);
  const [nextDue, setNextDue] = useState<number | null>(null);
  const [showQr, setShowQr] = useState(false);

  useEffect(() => {
    const id = params.get('id');
    if (id && session?.id !== id) void db.sessions.get(id).then((x) => setSession(x ?? null));
    void practiceHistory().then((h) => setNextDue(h.length ? planFromHistory(h).nextDueAt : null));
  }, [params, session?.id]);

  if (!session) {
    return (
      <Shell title={t('reportTitle')} back="home">
        <Note>{t('noHistory')}</Note>
      </Shell>
    );
  }

  const sc = session.score;
  const none = sc.compressions === 0;
  return (
    <Shell title={t('reportTitle')} back="home">
      {session.mode === 'demo' && <Note>{t('demoExplain')}</Note>}
      {none ? (
        <Note warn>{t('noCompressions')}</Note>
      ) : (
        <>
          <section className={r.head}>
            <ScoreDial score={sc.total} />
            <dl className={s.dl}>
              <dt>{t('depth')}</dt>
              <dd>
                {formatNumber(sc.medianDepthCm, 1, lang)} cm (
                {formatNumber(sc.medianDepthCm / CM_PER_INCH, 1, lang)} in)
              </dd>
              <dt>{t('rate')}</dt>
              <dd>{Math.round(sc.medianRateCpm)} /min</dd>
              <dt>{t('handsOff')}</dt>
              <dd>{formatNumber(sc.handsOffS, 0, lang)} s</dd>
              <dt>{t('compressions')}</dt>
              <dd>{sc.compressions}</dd>
            </dl>
          </section>

          <section className={r.verdicts}>
            <p className={r.verdict} data-kind="strength">
              <Icon name="check" size={22} />
              <span>
                <strong>{t('strength')}:</strong> {t(`strength_${sc.strength}` as StringKey)}
              </span>
            </p>
            <p className={r.verdict} data-kind="fix">
              <Icon name="up" size={22} />
              <span>
                <strong>{t('fix')}:</strong> {t(`fix_${sc.fix}` as StringKey)}
              </span>
            </p>
          </section>

          <section className={s.panel}>
            <Bar label={t('depthInTarget')} value={sc.depthInTargetPct} />
            <Bar label={t('rateInTarget')} value={sc.rateInTargetPct} />
            <Bar label={t('releaseQuality')} value={sc.releasePct} />
            {sc.formPct !== undefined && <Bar label={t('form')} value={sc.formPct} />}
          </section>

          <section className={s.section}>
            <h2 className={s.sectionTitle}>{t('timeline')}</h2>
            <DepthTimeline
              events={session.events}
              population={session.population}
              label={t('timeline')}
            />
          </section>
        </>
      )}

      {nextDue && session.mode !== 'demo' && (
        <section className={r.next}>
          <div>
            <p className={`${s.small} ${s.muted}`}>{t('nextRefresher')}</p>
            <p className={r.nextDate}>{formatDay(nextDue, lang)}</p>
          </div>
          <Button
            variant="quiet"
            icon="calendar"
            onClick={() =>
              downloadText(
                'restart-refresher.ics',
                buildRefresherIcs(nextDue, window.location.origin),
                'text/calendar',
              )
            }
          >
            {t('addToCalendar')}
          </Button>
        </section>
      )}

      <div className={s.stack}>
        <Button
          variant="primary"
          big
          block
          icon="play"
          onClick={() =>
            navigate('session', {
              d: String(session.durationS >= 100 ? 120 : session.durationS >= 50 ? 60 : 30),
              mode: session.mode === 'demo' ? 'demo' : 'phone',
            })
          }
        >
          {t('practiceAgain')}
        </Button>
        <div className={s.actions}>
          <Button variant="secondary" onClick={() => navigate('home')}>
            {t('done')}
          </Button>
          {!none && (
            <Button
              variant="quiet"
              icon="qr"
              onClick={() => setShowQr((v) => !v)}
              aria-expanded={showQr}
            >
              {t('showResultQr')}
            </Button>
          )}
        </div>
        {showQr && (
          <QrCode
            text={packQr('result', JSON.stringify(toHandoff(session)))}
            label="Result QR code for a teacher or laptop to scan"
          />
        )}
      </div>
      <p className={`${s.small} ${s.muted}`}>{PRACTICE_DISCLAIMER}</p>
    </Shell>
  );
}
