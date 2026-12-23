/**
 * router.ts
 * Purpose: a tiny hash router ("#/practice"). Hash routes work on any static host and
 * offline, with no server rewrite rules (ADR 001). Small enough to explain in 30 seconds.
 */
import { useEffect, useState } from 'react';

/** Every screen in the app. */
export type Route =
  | 'welcome'
  | 'home'
  | 'placement'
  | 'session'
  | 'report'
  | 'learn'
  | 'progress'
  | 'teacher'
  | 'pair'
  | 'coach'
  | 'scenarios'
  | 'settings'
  | 'debug';

const ROUTES: readonly Route[] = [
  'welcome',
  'home',
  'placement',
  'session',
  'report',
  'learn',
  'progress',
  'teacher',
  'pair',
  'coach',
  'scenarios',
  'settings',
  'debug',
];

/** Parse "#/learn?lesson=2" → { route: 'learn', params: { lesson: '2' } }. */
export function parseHash(hash: string): { route: Route; params: URLSearchParams } {
  const [path = '', query = ''] = hash.replace(/^#\/?/, '').split('?');
  const route = (ROUTES as readonly string[]).includes(path) ? (path as Route) : 'home';
  return { route, params: new URLSearchParams(query) };
}

/** Go to a screen. */
export function navigate(route: Route, params?: Record<string, string>): void {
  const query = params ? `?${new URLSearchParams(params).toString()}` : '';
  window.location.hash = `#/${route}${query}`;
}

/** Hook: the current route, re-rendering when it changes. */
export function useRoute(): { route: Route; params: URLSearchParams } {
  const [state, setState] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = (): void => {
      setState(parseHash(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return state;
}
