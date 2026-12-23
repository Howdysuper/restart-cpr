/**
 * Settings.tsx — language, sound/haptics/voice, accessibility (F11), practice body (F13),
 * Research mode and exports (F15), and "Delete all my data" (privacy).
 */
import { useState, type JSX } from 'react';
import { db, deleteAllData, listSessions } from '../../data/db';
import type { Population } from '../../science/ahaTargets';
import { downloadText } from '../../schedule/ics';
import { sessionsEventsCsv, sessionsSummaryCsv, toCsv } from '../../teacher/exportCsv';
import { Button, Note, RowList, Segmented, Switch } from '../components/Controls';
import { Shell } from '../components/Shell';
import { navigate } from '../router';
import { useApp, useT } from '../store';
import s from './screens.module.css';

/** Settings screen. */
export function Settings(): JSX.Element {
  const t = useT();
  const settings = useApp((st) => st.settings);
  const update = useApp((st) => st.update);
  const [notice, setNotice] = useState<string | null>(null);

  const exportSessions = async (kind: 'summary' | 'events'): Promise<void> => {
    const sessions = await listSessions();
    const csv = kind === 'summary' ? sessionsSummaryCsv(sessions) : sessionsEventsCsv(sessions);
    downloadText(`restart-${kind}.csv`, csv, 'text/csv');
  };
  const exportRaw = async (): Promise<void> => {
    const recs = await db.research.toArray();
    const rows: (string | number)[][] = [['session_id', 't_ms', 'gx', 'gy', 'gz']];
    recs.forEach((r) =>
      r.rows.forEach(([tm, gx, gy, gz]) =>
        rows.push([r.sessionId, tm, gx.toFixed(4), gy.toFixed(4), gz.toFixed(4)]),
      ),
    );
    downloadText('restart-raw-samples.csv', toCsv(rows), 'text/csv');
  };
  const wipe = async (): Promise<void> => {
    if (!window.confirm(t('deleteConfirm'))) return;
    await deleteAllData();
    await useApp.getState().load(); // back to default settings (shows Welcome again)
    setNotice(t('deleted'));
    window.setTimeout(() => navigate('welcome'), 800);
  };

  return (
    <Shell title={t('settingsTitle')} back="home">
      <section className={s.section}>
        <h2 className={s.sectionTitle}>{t('language')}</h2>
        <Segmented
          label={t('language')}
          value={settings.lang}
          onChange={(lang) => update({ lang })}
          options={[
            { value: 'en', label: 'English' },
            { value: 'es', label: 'Español' },
          ]}
        />
      </section>

      <RowList label="Feedback">
        <Switch
          label={t('sound')}
          checked={settings.sound}
          onChange={(sound) => update({ sound })}
        />
        <Switch
          label={t('haptics')}
          hint="Android phones. iPhones show the pulsing ring instead."
          checked={settings.haptics}
          onChange={(haptics) => update({ haptics })}
        />
        <Switch
          label={t('voice')}
          checked={settings.voice}
          onChange={(voice) => update({ voice })}
        />
        <Switch
          label={t('highContrast')}
          checked={settings.highContrast}
          onChange={(highContrast) => update({ highContrast })}
        />
        <Switch
          label={t('reducedMotion')}
          checked={settings.reducedMotion}
          onChange={(reducedMotion) => update({ reducedMotion })}
        />
      </RowList>

      <section className={s.section}>
        <h2 className={s.sectionTitle}>{t('population')}</h2>
        <Segmented<Population>
          label={t('population')}
          value={settings.population}
          onChange={(population) => update({ population })}
          options={[
            { value: 'adult', label: t('pop_adult') },
            { value: 'child', label: t('pop_child') },
            { value: 'infant', label: t('pop_infant') },
          ]}
        />
        <p className={`${s.small} ${s.muted}`}>{t('populationNote')}</p>
      </section>

      <section className={s.section}>
        <h2 className={s.sectionTitle}>{t('research')}</h2>
        <RowList>
          <Switch
            label={t('research')}
            hint={t('researchNote')}
            checked={settings.research}
            onChange={(research) => update({ research })}
          />
        </RowList>
        <div className={s.actions}>
          <Button
            variant="secondary"
            icon="download"
            onClick={() => void exportSessions('summary')}
          >
            {t('exportSessions')}
          </Button>
          <Button variant="secondary" icon="download" onClick={() => void exportSessions('events')}>
            {t('exportEvents')}
          </Button>
          {settings.research && (
            <Button variant="secondary" icon="download" onClick={() => void exportRaw()}>
              {t('exportRaw')}
            </Button>
          )}
          <Button variant="quiet" onClick={() => navigate('debug')}>
            Sensor debug view
          </Button>
        </div>
      </section>

      <section className={s.section}>
        <h2 className={s.sectionTitle}>{t('about')}</h2>
        <p>{t('aboutBody')}</p>
        <p className={`${s.small} ${s.muted}`}>{t('privacy')}</p>
        <p className={`${s.small} ${s.muted}`}>
          Pose model: MediaPipe Pose Landmarker (Apache-2.0). Font: Inter (SIL OFL). Guideline
          targets: American Heart Association, 2025.
        </p>
      </section>

      {notice && <Note>{notice}</Note>}
      <Button variant="secondary" icon="trash" onClick={() => void wipe()}>
        {t('deleteAll')}
      </Button>
    </Shell>
  );
}
