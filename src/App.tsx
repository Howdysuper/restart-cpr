/**
 * App.tsx
 * Purpose: load settings, apply accessibility attributes, and show the screen for the
 * current route. First launch always shows the safety/welcome screen (S1).
 */
import { lazy, Suspense, useEffect, type JSX } from 'react';
import { useRoute, type Route } from './ui/router';
import { useApp } from './ui/store';
import { Welcome } from './ui/screens/Welcome';
import { Home } from './ui/screens/Home';
import { Placement } from './ui/screens/Placement';
import { Session } from './ui/screens/Session';
import { Learn } from './ui/screens/Learn';
import { Progress } from './ui/screens/Progress';
import { Scenarios } from './ui/screens/Scenarios';
import { Settings } from './ui/screens/Settings';

// Screens with heavy libraries (QR, camera) load on demand to keep the phone path small.
const Report = lazy(() => import('./ui/screens/Report').then((m) => ({ default: m.Report })));
const Teacher = lazy(() => import('./ui/screens/Teacher').then((m) => ({ default: m.Teacher })));
const Pair = lazy(() => import('./ui/screens/Pair').then((m) => ({ default: m.Pair })));
const Coach = lazy(() => import('./ui/screens/Coach').then((m) => ({ default: m.Coach })));
const Debug = lazy(() => import('./ui/screens/Debug').then((m) => ({ default: m.Debug })));

/** Route → screen. */
function Screen({ route, params }: { route: Route; params: URLSearchParams }): JSX.Element {
  switch (route) {
    case 'welcome':
      return <Welcome />;
    case 'placement':
      return <Placement params={params} />;
    case 'session':
      // key: a fresh engine every time the session parameters change
      return <Session key={params.toString()} params={params} />;
    case 'report':
      return <Report params={params} />;
    case 'learn':
      return <Learn params={params} />;
    case 'progress':
      return <Progress />;
    case 'teacher':
      return <Teacher />;
    case 'pair':
      return <Pair />;
    case 'coach':
      return <Coach />;
    case 'scenarios':
      return <Scenarios params={params} />;
    case 'settings':
      return <Settings />;
    case 'debug':
      return <Debug />;
    default:
      return <Home />;
  }
}

/** Root component. */
export function App(): JSX.Element | null {
  const { loaded, load, settings } = useApp();
  const { route, params } = useRoute();

  useEffect(() => {
    void load();
  }, [load]);

  // Accessibility settings live on <html> so every stylesheet can react to them.
  useEffect(() => {
    const html = document.documentElement;
    html.lang = settings.lang;
    if (settings.highContrast) html.dataset.contrast = 'high';
    else delete html.dataset.contrast;
    if (settings.reducedMotion) html.dataset.motion = 'reduce';
    else delete html.dataset.motion;
  }, [settings.lang, settings.highContrast, settings.reducedMotion]);

  if (!loaded) return null;
  const shown: Route = !settings.onboarded && route === 'home' ? 'welcome' : route;
  return (
    <Suspense fallback={null}>
      <Screen route={shown} params={params} />
    </Suspense>
  );
}
