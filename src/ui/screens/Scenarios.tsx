/**
 * Scenarios.tsx — F9 scenario drills. A short story, timed decisions (call 911, send for
 * the AED), then compressions while bystander lines appear, to build decision speed and
 * focus, not only hands. Data-driven from content/scenarios.ts.
 */
import { useEffect, useState, type JSX } from 'react';
import { SCENARIOS, type Decision } from '../../content/scenarios';
import { Button, Note, Row, RowList } from '../components/Controls';
import { Icon } from '../components/Icon';
import { Shell } from '../components/Shell';
import { navigate } from '../router';
import { useApp, useT } from '../store';
import s from './screens.module.css';
import sc from './scenarios.module.css';

/** One decision with a countdown. */
function DecisionStep({
  decision: d,
  isLast,
  onNext,
}: {
  decision: Decision;
  isLast: boolean;
  onNext: () => void;
}): JSX.Element {
  const t = useT();
  const [left, setLeft] = useState(d.timeLimitS);
  const [picked, setPicked] = useState<number | null>(null);

  useEffect(() => {
    setLeft(d.timeLimitS);
    setPicked(null);
  }, [d]);
  useEffect(() => {
    if (picked !== null || left <= 0) return;
    const id = window.setTimeout(() => setLeft((x) => x - 1), 1000);
    return () => window.clearTimeout(id);
  }, [left, picked]);

  const timedOut = left <= 0 && picked === null;
  const chosen = picked !== null ? d.options[picked] : undefined;
  return (
    <section className={s.stack} aria-live="polite">
      <div className={s.split}>
        <h2 className={s.sectionTitle}>{d.prompt}</h2>
        <span className={`${sc.timer} num`} aria-label={`${left} seconds left`}>
          {Math.max(0, left)}s
        </span>
      </div>
      <div className={s.stackTight}>
        {d.options.map((o, i) => (
          <button
            key={o.text}
            type="button"
            className={sc.option}
            data-state={
              picked === null
                ? 'open'
                : i === picked
                  ? o.correct
                    ? 'right'
                    : 'wrong'
                  : o.correct
                    ? 'right'
                    : 'dim'
            }
            disabled={picked !== null || timedOut}
            onClick={() => setPicked(i)}
          >
            {o.text}
          </button>
        ))}
      </div>
      {chosen && (
        <Note icon={chosen.correct ? 'check' : 'info'}>
          <strong>{chosen.correct ? t('correct') : t('notQuite')}</strong>{' '}
          {chosen.feedback.replace(/^(Right call\.|Not quite yet\.)\s*/, '')}
        </Note>
      )}
      {timedOut && (
        <Note warn>
          Time is up. In a real emergency, the fastest safe choice is to call 911 and start pushing.
        </Note>
      )}
      {(picked !== null || timedOut) && (
        <Button variant="primary" big block onClick={onNext}>
          {isLast ? t('startCompressions') : 'Next'}
        </Button>
      )}
    </section>
  );
}

/** F9. */
export function Scenarios({ params }: { params: URLSearchParams }): JSX.Element {
  const t = useT();
  const calibrated = useApp((st) => st.settings.calibrated);
  const scenario = SCENARIOS.find((x) => x.id === params.get('id'));
  const [step, setStep] = useState(-1);

  if (!scenario) {
    return (
      <Shell title={t('scenariosTitle')} back="home">
        <p className={s.lead}>
          Short stories that ask you to decide fast, then push. Decisions are timed.
        </p>
        <RowList label={t('scenariosTitle')}>
          {SCENARIOS.map((x) => (
            <Row
              key={x.id}
              icon="route"
              title={x.title}
              sub={x.setting}
              onClick={() => navigate('scenarios', { id: x.id })}
            />
          ))}
        </RowList>
      </Shell>
    );
  }

  const startPushing = (): void =>
    navigate(calibrated ? 'session' : 'placement', {
      d: String(scenario.compressionS),
      mode: 'phone',
    });

  return (
    <Shell back="scenarios">
      <p className={`${s.small} ${s.muted}`}>{scenario.setting}</p>
      <h1 className={sc.title}>{scenario.title}</h1>
      {step < 0 ? (
        <>
          <p className={sc.story}>{scenario.story}</p>
          <Button variant="primary" big block icon="play" onClick={() => setStep(0)}>
            {t('decide')}
          </Button>
        </>
      ) : scenario.decisions[step] ? (
        <DecisionStep
          decision={scenario.decisions[step]}
          isLast={step === scenario.decisions.length - 1}
          onNext={() => setStep(step + 1)}
        />
      ) : (
        <section className={s.stack}>
          <p className={sc.story}>
            Help is on the way. Kneel beside the chest and start compressions. Keep going while
            people around you talk.
          </p>
          <ul className={sc.lines}>
            {scenario.distractions.map((d) => (
              <li key={d}>
                <Icon name="info" size={18} /> {d}
              </li>
            ))}
          </ul>
          <Button variant="primary" big block icon="play" onClick={startPushing}>
            {t('startCompressions')}
          </Button>
        </section>
      )}
    </Shell>
  );
}
