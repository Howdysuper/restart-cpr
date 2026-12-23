/**
 * Shell.tsx
 * Purpose: the frame around every light screen: the ReStart mark, a back button, and the
 * "Call 911" link that is reachable from every screen (playbook §12 S1 note).
 */
import type { JSX, ReactNode } from 'react';
import { useT } from '../store';
import { navigate, type Route } from '../router';
import { Icon } from './Icon';
import s from './shell.module.css';

interface ShellProps {
  title?: string;
  /** Where the back button goes; omit on Home. */
  back?: Route;
  children: ReactNode;
  wide?: boolean;
}

/** The ReStart wordmark: heart + name. */
export function Wordmark({ onNight }: { onNight?: boolean }): JSX.Element {
  return (
    <span className={`${s.wordmark} ${onNight ? s.wordmarkNight : ''}`}>
      <Icon name="heart" size={24} className={s.heart} />
      <span>ReStart</span>
    </span>
  );
}

/** A small "Call 911" link (tel: works on phones; on laptops it is a clear reminder). */
export function EmergencyLink({ onNight }: { onNight?: boolean }): JSX.Element {
  const t = useT();
  return (
    <a className={`${s.sos} ${onNight ? s.sosNight : ''}`} href="tel:911">
      <Icon name="alert" size={18} />
      <span>{t('emergencyCall')}</span>
    </a>
  );
}

/** Page frame for light screens. */
export function Shell({ title, back, children, wide }: ShellProps): JSX.Element {
  const t = useT();
  return (
    <div className={s.page}>
      <header className={`${s.bar} no-print`}>
        {back ? (
          <button type="button" className={s.backBtn} onClick={() => navigate(back)}>
            <Icon name="back" size={20} />
            <span>{t('back')}</span>
          </button>
        ) : (
          <Wordmark />
        )}
        <EmergencyLink />
      </header>
      <main className={`${s.main} ${wide ? s.wide : ''}`} id="main">
        {title && <h1 className={s.title}>{title}</h1>}
        {children}
      </main>
    </div>
  );
}
