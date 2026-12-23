/**
 * db.ts
 * Purpose: everything ReStart stores, kept on this device only (IndexedDB via Dexie).
 * Serves: F2, F6, F8, F10, F15. Playbook §17 "Dexie schema v1".
 *
 * Privacy: no names (initials only in teacher mode), no video, no network calls. The
 * "Delete all my data" button in Settings calls `deleteAllData`.
 * Migrations are versioned; never delete user data silently.
 */
import Dexie, { type EntityTable } from 'dexie';
import type { Session } from '../session/types';
import type { PracticeRecord } from '../schedule/decayScheduler';

/** One teacher skills-check result (playbook §17 ClassRecord). */
export interface ClassRecord {
  id?: number;
  classCode: string;
  initials: string;
  testedAt: number;
  sessionId: string;
  checklist: Record<string, boolean>;
  pass: boolean;
  score: number;
}

/** A class created on the teacher's device. */
export interface ClassInfo {
  code: string;
  createdAt: number;
  label: string;
}

/** Key/value settings. */
export interface SettingRow {
  key: string;
  value: unknown;
}

/** Raw samples kept only in Research mode (F15), capped at 50 recordings. */
export interface ResearchRecording {
  id?: number;
  sessionId: string;
  startedAt: number;
  /** t, gx, gy, gz rows */
  rows: [number, number, number, number][];
}

/** Maximum research recordings kept (playbook §17 storage budget). */
export const MAX_RESEARCH_RECORDINGS = 50;

class RestartDb extends Dexie {
  sessions!: EntityTable<Session, 'id'>;
  classes!: EntityTable<ClassRecord, 'id'>;
  classInfo!: EntityTable<ClassInfo, 'code'>;
  settings!: EntityTable<SettingRow, 'key'>;
  research!: EntityTable<ResearchRecording, 'id'>;

  constructor() {
    super('restart');
    // v1: the schema from playbook §17 plus classInfo and research tables.
    this.version(1).stores({
      sessions: 'id, startedAt, mode',
      classes: '++id, classCode, testedAt',
      classInfo: 'code, createdAt',
      settings: 'key',
      research: '++id, sessionId, startedAt',
    });
  }
}

/** The one database instance. */
export const db = new RestartDb();

/** Save a finished session. */
export async function saveSession(session: Session): Promise<void> {
  await db.sessions.put(session);
}

/** All sessions, newest first. */
export async function listSessions(): Promise<Session[]> {
  return db.sessions.orderBy('startedAt').reverse().toArray();
}

/**
 * Real practice = pushes measured by a real sensor. Demo and simulated runs never count
 * toward the scheduler, streaks or badges.
 */
export function isRealPractice(s: Session): boolean {
  return s.mode !== 'demo' && s.events.length > 0 && s.events[0]?.source !== 'simulated';
}

/** History for the scheduler: real practice only. */
export async function practiceHistory(): Promise<PracticeRecord[]> {
  const sessions = await db.sessions.toArray();
  return sessions.filter(isRealPractice).map((s) => ({ at: s.startedAt, score: s.score.total }));
}

/** Read a setting with a default. */
export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.settings.get(key);
  return row === undefined ? fallback : (row.value as T);
}

/** Write a setting. */
export async function setSetting(key: string, value: unknown): Promise<void> {
  await db.settings.put({ key, value });
}

/** Store a research recording, dropping the oldest beyond the cap. */
export async function saveResearchRecording(rec: ResearchRecording): Promise<void> {
  await db.research.add(rec);
  const count = await db.research.count();
  if (count > MAX_RESEARCH_RECORDINGS) {
    const oldest = await db.research
      .orderBy('startedAt')
      .limit(count - MAX_RESEARCH_RECORDINGS)
      .primaryKeys();
    await db.research.bulkDelete(oldest);
  }
}

/** "Delete all my data" (Settings). Irreversible; the UI asks first. */
export async function deleteAllData(): Promise<void> {
  await Promise.all([
    db.sessions.clear(),
    db.classes.clear(),
    db.classInfo.clear(),
    db.settings.clear(),
    db.research.clear(),
  ]);
}
