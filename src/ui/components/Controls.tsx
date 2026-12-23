/**
 * Controls.tsx
 * Purpose: the few shared controls every screen uses, so a "Save" button looks the same
 * everywhere (consistency is a product feature). Styles live in ui.module.css.
 */
import type { ButtonHTMLAttributes, JSX, ReactNode } from 'react';
import { Icon, type IconName } from './Icon';
import s from './ui.module.css';

type Variant = 'primary' | 'secondary' | 'quiet' | 'onNight';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  icon?: IconName;
  block?: boolean;
  big?: boolean;
}

/** A pill button. */
export function Button({
  variant = 'secondary',
  icon,
  block,
  big,
  className,
  children,
  ...rest
}: ButtonProps): JSX.Element {
  const cls = [s.btn, s[variant], block ? s.block : '', big ? s.big : '', className ?? ''].join(
    ' ',
  );
  return (
    <button type="button" className={cls} {...rest}>
      {icon && <Icon name={icon} size={20} />}
      {children}
    </button>
  );
}

interface RowProps {
  icon: IconName;
  title: string;
  sub?: string;
  onClick: () => void;
}

/** A navigation row inside a <RowList>. */
export function Row({ icon, title, sub, onClick }: RowProps): JSX.Element {
  return (
    <li>
      <button type="button" className={s.row} onClick={onClick}>
        <span className={s.rowIcon}>
          <Icon name={icon} />
        </span>
        <span className={s.rowText}>
          <span className={s.rowTitle}>{title}</span>
          {sub && <span className={s.rowSub}>{sub}</span>}
        </span>
        <Icon name="chevron" className={s.rowChevron} size={18} />
      </button>
    </li>
  );
}

/** A bordered list of rows. */
export function RowList({ children, label }: { children: ReactNode; label?: string }): JSX.Element {
  return (
    <ul className={s.list} aria-label={label}>
      {children}
    </ul>
  );
}

interface SwitchProps {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  hint?: string;
}

/** An on/off setting with its label. Native checkbox underneath (keyboard + screen reader). */
export function Switch({ label, checked, onChange, hint }: SwitchProps): JSX.Element {
  return (
    <li>
      <label className={s.switchRow}>
        <span className={s.rowText}>
          <span className={s.rowTitle}>{label}</span>
          {hint && <span className={s.rowSub}>{hint}</span>}
        </span>
        <input
          type="checkbox"
          role="switch"
          className={s.switch}
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
      </label>
    </li>
  );
}

/** An informational note. */
export function Note({
  children,
  warn,
  icon = 'info',
}: {
  children: ReactNode;
  warn?: boolean;
  icon?: IconName;
}): JSX.Element {
  return (
    <p className={`${s.note} ${warn ? s.noteWarn : ''}`} role={warn ? 'status' : undefined}>
      <Icon name={icon} size={20} />
      <span>{children}</span>
    </p>
  );
}

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}

/** A small choice between 2-4 options (e.g. 30 s / 1 min / 2 min). */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: SegmentedProps<T>): JSX.Element {
  return (
    <div className={s.segmented} role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className={s.segment}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export { s as uiStyles };
