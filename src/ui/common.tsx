import { createContext, useContext, useEffect, useRef, type FormEvent, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { ArrowDown, ArrowUp, BookOpen, Check, CircleHelp, Coins, Feather, Flame, HeartPulse, Mountain, Sparkles, Swords, Target, X, Zap } from 'lucide-react';
import { ATTRIBUTE_NAMES, BADGES, dateLabel, formatNumber, type character } from '../game/engine';
import type { Attribute, BadgeId, State, ThemeId } from '../game/schema';

export type Change = (draft: State) => void | boolean;
type GameContext = {
  state: State; today: string; player: ReturnType<typeof character>;
  theme: ThemeId; reduced: boolean;
  date: string; setDate: (date: string) => void; openDate: (date: string, questId?: string) => void;
  change: (update: Change, sound?: 'redeem') => boolean;
  replace: (state: State) => boolean;
  notify: (message: string) => void;
};
export const Game = createContext<GameContext | null>(null);
export const useGame = () => useContext(Game)!;

export const AttributeIcon = { VIT: HeartPulse, INT: BookOpen, CRT: Feather, WIS: Sparkles, DIS: Target };
export const QuestIcon = { ritual: Flame, training: Swords, responsibility: BookOpen, portfolio: Target, drawing: Feather, reading: BookOpen, leisure: Zap, reflection: Feather, rest: Mountain };
export function AttributeTag({ attribute }: { attribute: Attribute }) {
  const Icon = AttributeIcon[attribute];
  return <span className={'attribute-tag attr-' + attribute} title={ATTRIBUTE_NAMES[attribute]}><Icon size={13} /> {attribute}</span>;
}

export function Meter({ value, label, className = '' }: { value: number; label: string; className?: string }) {
  const { reduced } = useGame();
  const width = Math.max(0, Math.min(100, value));
  return <div className={'meter ' + className} role="progressbar" aria-label={label} aria-valuenow={Math.round(width)} aria-valuemin={0} aria-valuemax={100}>
    <motion.div initial={false} animate={{ width: width + '%' }} transition={{ duration: reduced ? 0 : 0.45, ease: 'easeOut' }} />
  </div>;
}

export function PageHead({ title, eyebrow, description, actions }: { title: string; eyebrow?: string; description?: string; actions?: ReactNode }) {
  return <header className="page-head"><div>
    {eyebrow && <div className="eyebrow"><span className="diamond" />{eyebrow}</div>}
    <h1>{title}</h1>{description && <p>{description}</p>}
  </div>{actions && <div className="page-actions">{actions}</div>}</header>;
}

export function Panel({ title, icon, detail, actions, children, className = '' }: {
  title: string; icon?: ReactNode; detail?: string; actions?: ReactNode; children: ReactNode; className?: string;
}) {
  return <section className={'panel ' + className}>
    <div className="panel-head"><div className="panel-label">
      {icon && <span className="panel-icon">{icon}</span>}
      <div><h2>{title}</h2>{detail && <p>{detail}</p>}</div>
    </div>{actions}</div>
    {children}
  </section>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty"><CircleHelp size={17} />{children}</div>;
}

export function Rewards({ exp, gold }: { exp?: number; gold?: number }) {
  return <span className="reward-values">
    {exp !== undefined && <span className="xp"><Zap size={13} aria-hidden="true" />{formatNumber(exp)} <small>EXP</small></span>}
    {gold !== undefined && <span className="gold"><Coins size={13} aria-hidden="true" />{formatNumber(gold)} <small>G</small></span>}
  </span>;
}

export function DateField({ date, onChange, today, label = 'Log date' }: { date: string; onChange: (date: string) => void; today: string; label?: string }) {
  return <input className="date-field" type="date" aria-label={label} max={today} value={date} onChange={event => {
    if (event.currentTarget.validity.valid && event.currentTarget.value) onChange(event.currentTarget.value);
  }} />;
}

export function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return <dialog ref={ref} className="modal" onCancel={event => { event.preventDefault(); onClose(); }} aria-label={title}>
    <header className="modal-head"><h2>{title}</h2><button type="button" className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={20} /></button></header>
    {children}
  </dialog>;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

export function Form({ children, onSubmit, onClose, submit = 'Save changes' }: {
  children: ReactNode; onSubmit: (data: FormData) => void; onClose: () => void; submit?: string;
}) {
  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit(new FormData(event.currentTarget));
  }
  return <form className="form" onSubmit={submitForm}>{children}
    <div className="form-actions"><button type="button" className="button secondary" onClick={onClose}>Cancel</button><button className="button primary">{submit}</button></div>
  </form>;
}

export function Text({ name, value, max = 120, required = true }: { name: string; value?: string; max?: number; required?: boolean }) {
  return <input name={name} defaultValue={value} maxLength={max} required={required} pattern={required ? '.*\\S.*' : undefined} />;
}
export function Notes({ name, value, rows = 3 }: { name: string; value?: string; rows?: number }) {
  return <textarea name={name} defaultValue={value} rows={rows} maxLength={20_000} />;
}
export function Numeric({ name, value, min = 0, max = 1_000_000, required = true }: { name: string; value?: number; min?: number; max?: number; required?: boolean }) {
  return <input name={name} defaultValue={value} type="number" inputMode="numeric" min={min} max={max} step="1" required={required} />;
}
export const str = (data: FormData, key: string) => String(data.get(key) ?? '');
export const num = (data: FormData, key: string) => Number(str(data, key));

export function Confirm({ title, children, action, onClose, onConfirm }: { title: string; children: ReactNode; action: string; onClose: () => void; onConfirm: () => void }) {
  return <Modal title={title} onClose={onClose}><Form submit={action} onSubmit={onConfirm} onClose={onClose}><p>{children}</p></Form></Modal>;
}

export function Reorder({ index, length, onMove }: { index: number; length: number; onMove: (delta: number) => void }) {
  return <span className="row-actions">
    <button className="icon-button" aria-label="Move up" disabled={index === 0} onClick={() => onMove(-1)}><ArrowUp size={16} /></button>
    <button className="icon-button" aria-label="Move down" disabled={index === length - 1} onClick={() => onMove(1)}><ArrowDown size={16} /></button>
  </span>;
}

export function BadgeSeal({ id, size = 39 }: { id: BadgeId; size?: number }) {
  const badge = BADGES.find(item => item.id === id)!;
  const Icon = { first: Flame, streak: Swords, deep: Target, book: BookOpen, artist: Feather, creator: Mountain, active: HeartPulse, season: Sparkles, level10: Target, level20: Swords, level30: Sparkles, level40: Flame, level50: Zap }[id];
  return <span className={'badge-seal badge-' + badge.category.toLowerCase()} style={{ width: size, height: size }} aria-hidden="true">
    <svg viewBox="0 0 44 48"><path d="M22 2 41 13v22L22 46 3 35V13Z"/><path d="M22 7 36 15v18l-14 8-14-8V15Z"/></svg><Icon size={size * .41} />
  </span>;
}

export function DateText({ date }: { date: string }) {
  return <time dateTime={date}>{dateLabel(date)}</time>;
}

export function DoneIcon() { return <Check size={17} strokeWidth={2.4} />; }
