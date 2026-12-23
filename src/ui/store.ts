/**
 * store.ts
 * Purpose: app-wide UI state (settings and the last session) in one tiny Zustand store.
 * Settings persist in IndexedDB (data/db.ts) and are loaded once at start-up.
 * Serves: F11 (accessibility settings), F2 (report hand-off between screens).
 */
import { create } from 'zustand';
import type { Population } from '../science/ahaTargets';
import type { Session } from '../session/types';
import { getSetting, setSetting } from '../data/db';
import type { Lang, StringKey } from './i18n/strings';
import { translate } from './i18n/strings';

/** Everything the learner can change in Settings. */
export interface Settings {
  lang: Lang;
  sound: boolean;
  haptics: boolean;
  voice: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  population: Population;
  research: boolean;
  /** Has the learner seen the first-launch safety screen (S1)? */
  onboarded: boolean;
  /** Has calibration passed once on this device (skip placement next time)? */
  calibrated: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  lang: 'en',
  sound: true,
  haptics: true,
  voice: true,
  highContrast: false,
  reducedMotion: false,
  population: 'adult',
  research: false,
  onboarded: false,
  calibrated: false,
};

interface AppState {
  settings: Settings;
  loaded: boolean;
  /** The most recent finished session, shown by the Report screen. */
  lastSession: Session | null;
  load: () => Promise<void>;
  update: (patch: Partial<Settings>) => void;
  setLastSession: (s: Session | null) => void;
}

/** The store. */
export const useApp = create<AppState>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  loaded: false,
  lastSession: null,
  load: async () => {
    const saved = await getSetting<Partial<Settings>>('settings', {});
    set({ settings: { ...DEFAULT_SETTINGS, ...saved }, loaded: true });
  },
  update: (patch) => {
    const settings = { ...get().settings, ...patch };
    set({ settings });
    void setSetting('settings', settings);
  },
  setLastSession: (s) => set({ lastSession: s }),
}));

/** Hook: translate with the current language. */
export function useT(): (key: StringKey) => string {
  const lang = useApp((s) => s.settings.lang);
  return (key) => translate(lang, key);
}
