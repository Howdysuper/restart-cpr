/**
 * teacherStore.ts
 * Purpose: remember the student being tested (class code, initials, checklist ticks)
 * while the 2-minute test runs on the session screen. Memory only; saved results go to
 * IndexedDB as ClassRecords. Serves: F8.
 */
import { create } from 'zustand';
import type { ChecklistItem } from './checklist';

type Ticks = Partial<Record<ChecklistItem['id'], boolean>>;

interface TeacherState {
  classCode: string | null;
  initials: string;
  ticks: Ticks;
  /** Session id of the test that just finished, waiting for "Save result". */
  pendingSessionId: string | null;
  setClass: (code: string | null) => void;
  setInitials: (v: string) => void;
  toggle: (id: ChecklistItem['id']) => void;
  setPending: (id: string | null) => void;
  nextStudent: () => void;
}

/** The store. */
export const useTeacher = create<TeacherState>((set) => ({
  classCode: null,
  initials: '',
  ticks: {},
  pendingSessionId: null,
  setClass: (classCode) => set({ classCode, initials: '', ticks: {}, pendingSessionId: null }),
  setInitials: (initials) => set({ initials }),
  toggle: (id) => set((st) => ({ ticks: { ...st.ticks, [id]: !st.ticks[id] } })),
  setPending: (pendingSessionId) => set({ pendingSessionId }),
  nextStudent: () => set({ initials: '', ticks: {}, pendingSessionId: null }),
}));
