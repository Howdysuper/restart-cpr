/**
 * Learn.tsx — F7 micro-lessons. One component renders all five lessons from
 * content/lessons.ts. Each lesson ends with a 30-second practice.
 */
import type { JSX } from 'react';
import { LESSONS } from '../../content/lessons';
import { Button, Row, RowList } from '../components/Controls';
import { LessonFigure } from '../components/LessonFigure';
import { Shell } from '../components/Shell';
import { navigate } from '../router';
import { useApp, useT } from '../store';
import s from './screens.module.css';

/** F7. ?lesson=N shows one lesson; no parameter shows the list. */
export function Learn({ params }: { params: URLSearchParams }): JSX.Element {
  const t = useT();
  const calibrated = useApp((st) => st.settings.calibrated);
  const index = params.has('lesson') ? Number(params.get('lesson')) : null;
  const lesson = index !== null ? LESSONS[index] : undefined;

  if (!lesson || index === null) {
    return (
      <Shell title={t('learnTitle')} back="home">
        <p className={s.lead}>
          Five short lessons. About a minute each, and each ends with 30 seconds of practice.
        </p>
        <RowList label={t('learnTitle')}>
          {LESSONS.map((l, i) => (
            <Row
              key={l.id}
              icon="book"
              title={`${i + 1}. ${l.title}`}
              sub={l.remember}
              onClick={() => navigate('learn', { lesson: String(i) })}
            />
          ))}
        </RowList>
      </Shell>
    );
  }

  const isLast = index === LESSONS.length - 1;
  return (
    <Shell back="learn">
      <p className={`${s.small} ${s.muted} num`}>
        {t('lessonOf')} {index + 1} / {LESSONS.length}
      </p>
      <h1 className={s.pageTitle}>{lesson.title}</h1>
      <LessonFigure id={lesson.figure} caption={lesson.caption} />
      <ul className={s.ol}>
        {lesson.points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      <p className={s.panel}>
        <strong>{lesson.remember}</strong>
      </p>
      <div className={s.stack}>
        <Button
          variant="primary"
          big
          block
          icon="play"
          onClick={() => navigate(calibrated ? 'session' : 'placement', { d: '30', mode: 'phone' })}
        >
          {t('practice30')}
        </Button>
        <Button
          variant="secondary"
          block
          onClick={() =>
            isLast ? navigate('home') : navigate('learn', { lesson: String(index + 1) })
          }
        >
          {isLast ? t('finishLessons') : t('nextLesson')}
        </Button>
      </div>
    </Shell>
  );
}
