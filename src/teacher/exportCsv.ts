/**
 * exportCsv.ts
 * Purpose: turn class results and research sessions into CSV files that open in Google
 * Sheets and Excel. Serves: F8 (class export), F15 (research export).
 */
import type { ClassRecord } from '../data/db';
import type { Session } from '../session/types';

/**
 * Quote one CSV cell per RFC 4180: wrap in quotes if it has a comma, quote or newline,
 * and double any quotes inside. Also neutralise spreadsheet formulas (a cell starting
 * with = + - @ is prefixed with ') so an exported file can never run a formula.
 */
export function csvCell(value: string | number | boolean): string {
  let text = String(value);
  if (/^[=+\-@]/.test(text) && typeof value === 'string') text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Join rows into CSV text with CRLF line endings. */
export function toCsv(rows: (string | number | boolean)[][]): string {
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

const pct = (x: number): number => Math.round(x * 100);

/** Class results → CSV. "Needs practice" instead of "Fail" (playbook microcopy rules). */
export function classResultsCsv(records: readonly ClassRecord[]): string {
  const header = [
    'class_code',
    'initials',
    'tested_at',
    'score',
    'result',
    'scene_safe',
    'check_response',
    'call_911_aed',
  ];
  const rows = records.map((r) => [
    r.classCode,
    r.initials,
    new Date(r.testedAt).toISOString(),
    r.score,
    r.pass ? 'Pass' : 'Needs practice',
    r.checklist.sceneSafe === true ? 'yes' : 'no',
    r.checklist.checkResponse === true ? 'yes' : 'no',
    r.checklist.call911Aed === true ? 'yes' : 'no',
  ]);
  return toCsv([header, ...rows]);
}

/** Per-compression research export (F15): one row per compression, anonymous. */
export function sessionsEventsCsv(sessions: readonly Session[]): string {
  const header = [
    'session_id',
    'mode',
    'started_at',
    'event_t_ms',
    'depth_cm',
    'period_ms',
    'release_q',
    'source',
  ];
  const rows: (string | number)[][] = [];
  for (const s of sessions) {
    for (const e of s.events) {
      rows.push([
        s.id,
        s.mode,
        new Date(s.startedAt).toISOString(),
        Math.round(e.t),
        e.depthCm.toFixed(2),
        Math.round(e.periodMs),
        e.releaseQ.toFixed(2),
        e.source,
      ]);
    }
  }
  return toCsv([header, ...rows]);
}

/** One summary row per session (score breakdown). */
export function sessionsSummaryCsv(sessions: readonly Session[]): string {
  const header = [
    'session_id',
    'mode',
    'started_at',
    'duration_s',
    'score',
    'depth_pct',
    'rate_pct',
    'release_pct',
    'hands_off_s',
    'compressions',
    'median_depth_cm',
    'median_rate_cpm',
    'sample_hz',
  ];
  const rows = sessions.map((s) => [
    s.id,
    s.mode,
    new Date(s.startedAt).toISOString(),
    s.durationS,
    s.score.total,
    pct(s.score.depthInTargetPct),
    pct(s.score.rateInTargetPct),
    pct(s.score.releasePct),
    s.score.handsOffS.toFixed(1),
    s.score.compressions,
    s.score.medianDepthCm.toFixed(2),
    Math.round(s.score.medianRateCpm),
    Math.round(s.deviceInfo.sampleHz),
  ]);
  return toCsv([header, ...rows]);
}
