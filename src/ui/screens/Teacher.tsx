/**
 * Teacher.tsx — S7 skills-check station (F8, playbook §12).
 * Teacher creates a class code; each student types initials only; the teacher ticks the
 * spoken steps; compressions are auto-scored in a standardized 2-minute test against the
 * strict 5.0-6.0 cm band; pass/needs-practice; CSV export and a printable summary.
 * F12: if the student practiced on their own phone, import their result by scanning its QR.
 */
import { useCallback, useEffect, useState, type JSX } from 'react';
import { db, type ClassInfo, type ClassRecord } from '../../data/db';
import { unpackQr, type ResultHandoff } from '../../pairing/qrSignal';
import { isPass } from '../../session/scorer';
import type { Session } from '../../session/types';
import { CHECKLIST, TEST_DURATION_S, checklistPass } from '../../teacher/checklist';
import { generateClassCode, normalizeInitials } from '../../teacher/classStore';
import { classResultsCsv } from '../../teacher/exportCsv';
import { useTeacher } from '../../teacher/teacherStore';
import { downloadText } from '../../schedule/ics';
import type { StringKey } from '../i18n/strings';
import { Button, Note, Row, RowList, uiStyles } from '../components/Controls';
import { QrScanner } from '../components/Qr';
import { Shell } from '../components/Shell';
import { navigate } from '../router';
import { useT } from '../store';
import s from './screens.module.css';
import tc from './teacher.module.css';

/** S7. */
export function Teacher(): JSX.Element {
  const t = useT();
  const st = useTeacher();
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [records, setRecords] = useState<ClassRecord[]>([]);
  const [pending, setPending] = useState<Session | null>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setClasses(await db.classInfo.orderBy('createdAt').reverse().toArray());
    if (st.classCode)
      setRecords(await db.classes.where('classCode').equals(st.classCode).sortBy('testedAt'));
    if (st.pendingSessionId) setPending((await db.sessions.get(st.pendingSessionId)) ?? null);
    else setPending(null);
  }, [st.classCode, st.pendingSessionId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const newClass = async (): Promise<void> => {
    const code = generateClassCode();
    await db.classInfo.put({ code, createdAt: Date.now(), label: new Date().toLocaleDateString() });
    st.setClass(code);
  };

  const startTest = (sim: boolean): void => {
    const initials = normalizeInitials(st.initials);
    if (!initials) {
      setError('Type the student’s initials first (letters only).');
      return;
    }
    setError(null);
    st.setInitials(initials);
    navigate('session', {
      d: String(TEST_DURATION_S),
      mode: 'teacher-test',
      ...(sim ? { sim: '1' } : {}),
    });
  };

  const save = async (
    score: number,
    sessionId: string,
    compressionsPass: boolean,
  ): Promise<void> => {
    if (!st.classCode) return;
    await db.classes.add({
      classCode: st.classCode,
      initials: normalizeInitials(st.initials) ?? '?',
      testedAt: Date.now(),
      sessionId,
      checklist: { ...st.ticks },
      pass: checklistPass(st.ticks, compressionsPass),
      score,
    });
    const code = st.classCode;
    st.nextStudent();
    // Clear the result directly: calling refresh() here would use the old pending id.
    setPending(null);
    setRecords(await db.classes.where('classCode').equals(code).sortBy('testedAt'));
  };

  const onScan = useCallback(
    (text: string) => {
      setScanning(false);
      const packed = unpackQr(text);
      if (packed?.kind !== 'result') {
        setError('That is not a ReStart result code.');
        return;
      }
      const r = JSON.parse(packed.payload) as ResultHandoff;
      const pass = r.s >= 75 && r.dp >= 60 && r.rp >= 60;
      void save(r.s, r.id, pass);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [st.classCode, st.initials, st.ticks],
  );

  if (!st.classCode) {
    return (
      <Shell title={t('teacherTitle')} back="home">
        <p className={s.lead}>
          Run a standardized 2-minute compression test for each student. No accounts: a class code
          and initials.
        </p>
        <Button variant="primary" big block icon="clipboard" onClick={() => void newClass()}>
          {t('newClass')}
        </Button>
        {classes.length > 0 && (
          <RowList label="Previous classes">
            {classes.map((c) => (
              <Row
                key={c.code}
                icon="clipboard"
                title={c.code}
                sub={c.label}
                onClick={() => st.setClass(c.code)}
              />
            ))}
          </RowList>
        )}
        <Note>{t('initialsOnly')}</Note>
      </Shell>
    );
  }

  const passCount = records.filter((r) => r.pass).length;
  const compressionsPass = pending ? isPass(pending.score) : false;
  const overall = pending ? checklistPass(st.ticks, compressionsPass) : false;

  return (
    <Shell back="home" wide>
      <header className={`${tc.classHead} no-print`}>
        <div>
          <p className={`${s.small} ${s.muted}`}>{t('classCode')}</p>
          <p className={tc.code}>{st.classCode}</p>
        </div>
        <p className={`${tc.tally} num`}>
          {records.length} {t('tested')} · {passCount} {t('passed')}
        </p>
        <Button variant="quiet" onClick={() => st.setClass(null)}>
          Switch class
        </Button>
      </header>

      <div className={`${tc.grid} no-print`}>
        <section className={s.panel}>
          <label className={uiStyles.field}>
            <span className={uiStyles.label}>{t('nextStudent')}</span>
            <input
              className={`${uiStyles.input} ${tc.initials}`}
              value={st.initials}
              onChange={(e) => st.setInitials(e.target.value.toUpperCase().slice(0, 3))}
              autoComplete="off"
              autoCapitalize="characters"
              inputMode="text"
              maxLength={3}
              aria-describedby="initials-note"
              disabled={pending !== null}
            />
          </label>
          <p id="initials-note" className={`${s.small} ${s.muted}`}>
            {t('initialsOnly')}
          </p>

          <fieldset className={tc.checklist}>
            <legend className={uiStyles.label}>{t('checklist')}</legend>
            {CHECKLIST.map((item) => (
              <label key={item.id} className={tc.checkRow}>
                <input
                  type="checkbox"
                  checked={item.auto ? compressionsPass : st.ticks[item.id] === true}
                  disabled={item.auto}
                  onChange={() => st.toggle(item.id)}
                />
                <span>{t(`item_${item.id}` as StringKey)}</span>
              </label>
            ))}
          </fieldset>

          {error && <Note warn>{error}</Note>}

          {pending ? (
            <div className={tc.result} data-pass={overall}>
              <p className={tc.resultWord}>{overall ? t('pass') : t('needsPractice')}</p>
              <p className="num">
                Score {pending.score.total} · depth{' '}
                {Math.round(pending.score.depthInTargetPct * 100)}% · rate{' '}
                {Math.round(pending.score.rateInTargetPct * 100)}%
              </p>
              <div className={s.actions}>
                <Button
                  variant="primary"
                  onClick={() => void save(pending.score.total, pending.id, compressionsPass)}
                >
                  {t('saveResult')}
                </Button>
                <Button variant="quiet" onClick={() => st.setPending(null)}>
                  Discard
                </Button>
              </div>
            </div>
          ) : (
            <div className={s.stackTight}>
              <Button variant="primary" big block icon="play" onClick={() => startTest(false)}>
                {t('startTest')}
              </Button>
              <div className={s.actions}>
                <Button variant="quiet" onClick={() => startTest(true)}>
                  Run with simulated student
                </Button>
                <Button variant="quiet" icon="qr" onClick={() => setScanning((v) => !v)}>
                  {t('importResultQr')}
                </Button>
              </div>
            </div>
          )}
          {scanning && (
            <QrScanner
              onResult={onScan}
              facing="user"
              hint="Hold the student’s result QR up to the camera"
            />
          )}
          <p className={`${s.small} ${s.muted}`}>{t('passRule')}</p>
        </section>

        <ResultsTable records={records} t={t} />
      </div>

      <PrintSummary code={st.classCode} records={records} />

      <div className={`${s.actions} no-print`}>
        <Button
          variant="secondary"
          icon="download"
          disabled={!records.length}
          onClick={() =>
            downloadText(`class-${st.classCode}.csv`, classResultsCsv(records), 'text/csv')
          }
        >
          {t('exportCsv')}
        </Button>
        <Button
          variant="secondary"
          icon="printer"
          disabled={!records.length}
          onClick={() => window.print()}
        >
          {t('printSummary')}
        </Button>
      </div>
    </Shell>
  );
}

/** The class results so far. */
function ResultsTable({
  records,
  t,
}: {
  records: ClassRecord[];
  t: (k: StringKey) => string;
}): JSX.Element {
  return (
    <section className={s.panel} aria-label="Results">
      {records.length === 0 ? (
        <p className={s.muted}>
          Results appear here as students finish. Each result stays on this device.
        </p>
      ) : (
        <table className={tc.table}>
          <thead>
            <tr>
              <th scope="col">Initials</th>
              <th scope="col">Time</th>
              <th scope="col" className={tc.numCol}>
                Score
              </th>
              <th scope="col">Result</th>
            </tr>
          </thead>
          <tbody>
            {records.map((r) => (
              <tr key={r.id}>
                <td>{r.initials}</td>
                <td className="num">
                  {new Date(r.testedAt).toLocaleTimeString([], {
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </td>
                <td className={`${tc.numCol} num`}>{r.score}</td>
                <td>
                  <span className={tc.pill} data-pass={r.pass}>
                    {r.pass ? t('pass') : t('needsPractice')}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

/** Print-only summary page for the gradebook. */
function PrintSummary({ code, records }: { code: string; records: ClassRecord[] }): JSX.Element {
  return (
    <section className={tc.print} aria-hidden="true">
      <h1>ReStart skills-check · class {code}</h1>
      <p>
        {new Date().toLocaleDateString()} · {records.length} tested ·{' '}
        {records.filter((r) => r.pass).length} pass. Practice tool aligned to AHA 2025; not a
        certification.
      </p>
      <table>
        <thead>
          <tr>
            <th>Initials</th>
            <th>Score</th>
            <th>Scene safe</th>
            <th>Response</th>
            <th>911 / AED</th>
            <th>Result</th>
          </tr>
        </thead>
        <tbody>
          {records.map((r) => (
            <tr key={r.id}>
              <td>{r.initials}</td>
              <td>{r.score}</td>
              <td>{r.checklist.sceneSafe ? 'yes' : 'no'}</td>
              <td>{r.checklist.checkResponse ? 'yes' : 'no'}</td>
              <td>{r.checklist.call911Aed ? 'yes' : 'no'}</td>
              <td>{r.pass ? 'Pass' : 'Needs practice'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
