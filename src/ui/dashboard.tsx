import { useEffect, useState } from 'react';
import { ArrowDownRight, ArrowRight, BookOpen, CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, Coins, Feather, Flame, Flag, Frown, Laugh, Meh, Moon, Plus, Shield, Smile, Swords, Target, Timer, Trophy, Annoyed } from 'lucide-react';
import { addDays, attributeProgress, attributes, consistency, currentSeason, dateLabel, dayInfo, diffDays, duration, evaluateQuest, formatNumber, projectMinutes, questGold, saveQuestResult, seasonProgress, ensureDay, setQuestStep } from '../game/engine';
import { emptyJournal } from '../game/defaults';
import { moods, type Quest } from '../game/schema';
import { Avatar, Crest, Landscape } from './art';
import { AttributeIcon, AttributeTag, BadgeSeal, DateField, Empty, Field, Meter, Modal, PageHead, Panel, QuestIcon, Rewards, useGame } from './common';
import { ATTRIBUTE_NAMES, BADGES, THEMES } from '../game/engine';

export function Hero() {
  const { state, player, today, theme: activeTheme } = useGame();
  const { season, total, day, phase } = seasonProgress(state, today);
  const deadline = diffDays(today, season.deadline);
  return <section className="hero" aria-label="Character and season progression">
    <Landscape />
    <div className="hero-ornaments" aria-hidden="true"><span /><span /><span /><span /></div>
    {state.settings.performance === 'immersive' && state.settings.atmosphere && <div className="ambient-motes" aria-hidden="true"><i /><i /><i /><i /></div>}
    <div className="hero-identity">
      <div className="avatar-wrap"><Avatar avatar={state.player.avatar} theme={activeTheme} name={state.player.name + ' avatar'} /><span className="avatar-level">{player.level}</span></div>
      <div className="identity-detail">
        <div className="eyebrow">LEVEL {player.level} <span className="diamond" /> {player.rank.toUpperCase()}</div>
        <h2>{state.player.name}</h2>
        <div className="xp-caption"><span>Character EXP</span><strong>{formatNumber(player.within)} <span>/ {formatNumber(player.required)}</span></strong></div>
        <Meter value={player.within / player.required * 100} label="Character EXP" className="hero-meter" />
        <div className="hero-total">{formatNumber(player.exp)} total EXP <span>·</span> {formatNumber(player.required - player.within)} to next level</div>
      </div>
    </div>
    <div className="hero-season">
      <div className="eyebrow"><Flag size={13} /> {season.name.split(' — ')[0]}</div>
      <h3>{season.name.split(' — ')[1] || season.name}</h3>
      <div className="xp-caption"><span>Day {day} / {total}</span><strong>{phase}</strong></div>
      <Meter value={day / total * 100} label="Season progress" />
      <span className="hero-total"><Clock3 size={12} /> {deadline === 0 ? 'Portfolio due today' : deadline > 0 ? 'Portfolio due in ' + deadline + ' days' : 'Portfolio deadline passed'}</span>
    </div>
    <a className="hero-gold" href="#shop"><span className="gold-emblem"><Coins size={23} /></span><strong>{formatNumber(player.gold)}</strong><span>GOLD BALANCE</span></a>
  </section>;
}

function DurationEditor({ quest, onClose }: { quest: Quest; onClose: (earned?: boolean) => void }) {
  const { state, date, today, change } = useGame();
  const result = evaluateQuest(state, date, quest);
  const [actual, setActual] = useState(result.actual?.toString() ?? '');
  const [started, setStarted] = useState<number | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (started === null) return;
    let timer: number;
    function tick() {
      window.clearTimeout(timer);
      if (document.hidden) return;
      const elapsedMs = performance.now() - started!;
      setElapsed(Math.floor(elapsedMs / 1000));
      timer = window.setTimeout(tick, 1000 - elapsedMs % 1000);
    }
    tick();
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [started]);
  function pause() {
    if (started === null) { setStarted(performance.now()); return; }
    setSeconds(seconds + Math.floor((performance.now() - started) / 1000));
    setStarted(null);
    setElapsed(0);
  }
  function save(minutes: number | null) {
    change(draft => saveQuestResult(draft, date, quest.id, { minutes, confirmed: minutes !== null, at: minutes === null ? null : date }, today));
    const effective = Math.max(minutes ?? 0, result.sessions);
    const earned = minutes !== null && !result.done && (quest.kind === 'minimum' ? effective >= quest.target : effective <= quest.target);
    onClose(earned);
  }
  const timerValue = seconds + elapsed;
  return <Modal title={quest.name} onClose={onClose}>
    <form className="form" onSubmit={event => { event.preventDefault(); save(Number(actual)); }}>
      <p>{quest.kind === 'maximum' ? 'Confirm the actual time spent. Enter 0 minutes if you did not do this activity.' : 'Log your total time for this activity on ' + dateLabel(date) + '.'}</p>
      <Field label="Actual duration (minutes)"><input type="number" min={0} max={1440} step={1} inputMode="numeric" required value={actual} onChange={event => setActual(event.target.value)} /></Field>
      {result.sessions > 0 && <p className="muted">{duration(result.sessions)} logged in activity sessions. The higher of your daily total and the session total counts.</p>}
      {date === today && <div className="timer"><Timer size={18} /><strong>{Math.floor(timerValue / 60)}:{String(timerValue % 60).padStart(2, '0')}</strong>
        <button className="button secondary compact" type="button" onClick={pause}>{started === null ? 'Start timer' : 'Pause'}</button>
        <button className="button secondary compact" type="button" disabled={timerValue < 60} onClick={() => {
          setActual(String(Math.min(1440, Number(actual) + Math.floor(timerValue / 60))));
          setStarted(null); setSeconds(0); setElapsed(0);
        }}>Add time</button>
      </div>}
      <div className="form-actions">
        {result.minutes !== null && <button type="button" className="button text left" onClick={() => save(null)}>Clear duration</button>}
        <button className="button secondary" type="button" onClick={() => onClose()}>Cancel</button>
        <button className="button primary">{quest.kind === 'maximum' ? 'Confirm duration' : 'Save duration'}</button>
      </div>
    </form>
  </Modal>;
}

function DayActions({ disabled }: { disabled: boolean }) {
  const { state, date, today, change } = useGame();
  const day = state.days[date];
  return <div className="quest-footer">
    <small className="quest-footer-date">{disabled ? 'Select a date in this month' : (date === today ? 'Today · ' : '') + dateLabel(date)}</small>
    <button className="button text" disabled={disabled} onClick={() => change(draft => { const day = ensureDay(draft, date); day.rest = !day.rest; })}><Moon size={16} /> {day?.rest && !disabled ? 'Resume regular day' : 'Mark as rest day'}</button>
    {(disabled || !day) && <button className="button text" disabled={disabled} onClick={() => change(draft => { ensureDay(draft, date); })}>Record zero-completion day</button>}
  </div>;
}

export function DailyQuests({ dashboard = false, linkedQuest }: { dashboard?: boolean; linkedQuest?: string }) {
  const { state, date, today, change, setDate } = useGame();
  const info = dayInfo(state, date);
  const [editing, setEditing] = useState<Quest | null>(null);
  const [floating, setFloating] = useState<{ id: string; key: number } | null>(null);
  const timeout = useState<{ id?: number }>(() => ({}))[0];
  useEffect(() => () => window.clearTimeout(timeout.id), [timeout]);
  useEffect(() => {
    if (!linkedQuest) return;
    const control = document.getElementById('quest-' + linkedQuest)?.querySelector<HTMLElement>('button, input[type="checkbox"]');
    control?.focus();
  }, [linkedQuest]);
  function flash(id: string) {
    window.clearTimeout(timeout.id);
    setFloating({ id, key: Date.now() });
    timeout.id = window.setTimeout(() => setFloating(null), 1450);
  }
  return <Panel className="daily-panel" title="Daily Quests" icon={<Swords size={19} />} detail={date === today ? 'Your objectives for today' : dateLabel(date)} actions={
    <div className="completed-label"><strong>{info.completed.length}/{info.quests.length}</strong><span> complete</span></div>}>
    <div className="quest-progress"><Meter value={info.percent} label="Daily completion" /><strong>{info.percent}%</strong></div>
    {date !== today && dashboard && <div className="inline-notice">Viewing {dateLabel(date)} <button className="button text" onClick={() => setDate(today)}>Back to today</button></div>}
    {info.rest && <div className="inline-notice"><Moon size={16} /> Rest day. Logged activity still earns rewards.</div>}
    <div className="quest-list">
      {!info.quests.length && <Empty>Activate a quest in the Quest Log to see it here.</Empty>}
      {info.quests.map(quest => {
        const result = evaluateQuest(state, date, quest);
        const Icon = QuestIcon[quest.id as keyof typeof QuestIcon] ?? AttributeIcon[quest.attribute];
        const steps = quest.kind === 'checklist' ? quest.steps : undefined;
        const checkedSteps = result.checkedSteps ?? [];
        const target = quest.targetText || (steps ? 'Complete every step' : quest.kind === 'boolean' ? 'Mark when complete' : (quest.kind === 'minimum' ? 'At least ' : 'At most ') + quest.target + ' minutes');
        return <div className={'quest-row attr-' + quest.attribute + (result.done ? ' done' : '')} key={quest.id} id={'quest-' + quest.id}>
          <span className="quest-icon"><Icon size={18} strokeWidth={1.75} /></span>
          <div className="quest-copy"><strong>{quest.name}</strong><span>{target}</span>
            {steps && <span aria-live="polite">{checkedSteps.length}/{steps.length} completed</span>}
            {quest.description && <span>{quest.description}</span>}</div>
          <AttributeTag attribute={quest.attribute} />
          <Rewards exp={quest.exp} gold={questGold(quest.exp)} />
          {steps ? <div className="quest-checklist" role="group" aria-label={quest.name + ' steps'}>
            {steps.map((step, index) => <label key={index}><input type="checkbox" checked={checkedSteps.includes(index)} onChange={event => {
              const checked = event.currentTarget.checked;
              const saved = change(draft => setQuestStep(draft, date, quest.id, index, checked, today));
              if (saved && checked && checkedSteps.length === steps.length - 1) flash(quest.id);
            }} />{step}</label>)}
          </div> : quest.kind === 'boolean' ? <button className="quest-check" aria-label={(result.done ? 'Undo ' : 'Complete ') + quest.name}
            aria-pressed={result.done} onClick={() => {
              change(draft => saveQuestResult(draft, date, quest.id, { done: !result.done, at: result.done ? null : date }, today));
              if (!result.done) flash(quest.id);
            }}>{result.done ? <Check size={16} /> : <Plus size={15} />}</button>
            : <button className="quest-check time-check" aria-label={'Log duration for ' + quest.name} title={result.actual === null ? 'Log duration' : duration(result.actual) + ' logged'}
                onClick={() => setEditing(quest)}>{result.done ? <Check size={14} /> : <Clock3 size={14} />}{result.actual !== null && <small>{result.actual}m</small>}</button>}
          {floating?.id === quest.id && <span key={floating.key} className="floating">+{quest.exp} EXP · +{questGold(quest.exp)} G</span>}
        </div>;
      })}
    </div>
    {dashboard && <div className="quest-footer"><a href="#quests">Open quest log <ArrowRight size={15} /></a></div>}
    {editing && <DurationEditor quest={editing} onClose={earned => { if (earned) flash(editing.id); setEditing(null); }} />}
  </Panel>;
}

export function AttributesPanel({ detailed = false }: { detailed?: boolean }) {
  const { player } = useGame();
  return <Panel title="Attributes" detail="Character progression" icon={<Shield size={19} />}
    actions={detailed ? undefined : <a className="link subtle" href="#character">View sheet <ArrowRight size={14} /></a>}>
    <div className="attribute-list">
      {attributes.map(name => {
        const Icon = AttributeIcon[name];
        const data = attributeProgress(player.stats[name]);
        return <div className={'attribute-line attr-' + name} key={name}>
          <span className="quest-icon"><Icon size={16} /></span>
          <div className="attribute-detail"><div><strong>{ATTRIBUTE_NAMES[name]}</strong><span>Lv. {data.level}</span></div>
            <Meter value={data.within} label={ATTRIBUTE_NAMES[name] + ' EXP'} className="attribute-meter" />
            {detailed && <p>{data.within} / 100 to next level · {formatNumber(player.stats[name])} total EXP</p>}</div>
        </div>;
      })}
    </div>
  </Panel>;
}

export function MainQuestPanel() {
  const { state, today, activity } = useGame();
  const project = state.projects.find(item => item.id === state.mainId);
  const completed = project?.milestones.filter(item => item.completed).length ?? 0;
  const next = project?.milestones.find(item => !item.completed);
  return <Panel title="Main Quest" icon={<Target size={19} />} className="legacy-panel">
    {project ? <div className="legacy-body"><div className="eyebrow">ACTIVE CHAPTER</div><h3>{project.name}</h3>
      <p>{project.description}</p><Meter value={project.milestones.length ? completed / project.milestones.length * 100 : project.completed ? 100 : 0} label="Main quest milestones" />
      <div className="legacy-meta"><span>{completed}/{project.milestones.length} milestones</span><span>{project.deadline ? dateLabel(project.deadline, { month: 'short', day: 'numeric' }) : 'No deadline'}</span></div>
      {next && <span className="legacy-hours"><Flag size={14} /> Next · {next.name}</span>}
      <span className="legacy-hours"><Clock3 size={14} /> {duration(projectMinutes(state, project, today, activity.totals.portfolio))} work logged</span>
      <a href="#quests/projects" className="link">View milestones <ArrowRight size={14} /></a>
    </div> : <Empty>Set an active main quest in the Quest Log.</Empty>}
  </Panel>;
}

export function CalendarHistory() {
  const { state, date, today, setDate } = useGame();
  const selectedMonth = date.slice(0, 7);
  const [view, setView] = useState({ date, month: selectedMonth });
  const month = view.date === date ? view.month : selectedMonth;
  if (view.date !== date) setView({ date, month });

  const first = month + '-01';
  const leading = (new Date(first).getUTCDay() + 6) % 7;
  const previousMonth = addDays(first, -1).slice(0, 7);
  const nextMonth = addDays(first, 32).slice(0, 7);
  const days = diffDays(first, nextMonth + '-01');

  return <Panel title="Calendar History" icon={<CalendarDays size={18} />} detail={dateLabel(first, { month: 'long', year: 'numeric' })} actions={
    <div className="row-actions">
      <button type="button" className="icon-button" aria-label="Previous month" disabled={month === '0001-01'} onClick={() => setView({ date, month: previousMonth })}><ChevronLeft size={17} /></button>
      <button type="button" className="icon-button" aria-label="Next month" disabled={month >= today.slice(0, 7)} onClick={() => setView({ date, month: nextMonth })}><ChevronRight size={17} /></button>
    </div>}>
    <div className="calendar">
      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(weekday => <strong key={weekday}>{weekday}</strong>)}
      {Array.from({ length: leading }, (_, index) => <span key={index} aria-hidden="true" />)}
      {Array.from({ length: days }, (_, index) => {
        const day = addDays(first, index);
        const info = dayInfo(state, day);
        const future = day > today;
        const label = future ? 'Future' : info.rest ? 'Rest' : info.recorded ? info.percent + '%' : '—';
        const selected = day === date;
        return <button type="button" key={day} className={'calendar-day' + (selected ? ' selected' : '') + (!future && info.percent > 0 ? ' calendar-active' : '')}
          disabled={future} aria-current={day === today ? 'date' : undefined} aria-pressed={selected}
          aria-label={dateLabel(day, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) + ', ' + (label === '—' ? 'unrecorded' : label)}
          onClick={() => setDate(day)}><strong>{index + 1}</strong><small>{label}</small></button>;
      })}
    </div>
    <DayActions disabled={month !== selectedMonth} />
  </Panel>;
}

export const MoodIcons = [Annoyed, Frown, Meh, Smile, Laugh];
function MoodPanel() {
  const { state, date, today, change } = useGame();
  const entry = state.journal[date];
  return <Panel title="Campfire Journal" icon={<Feather size={18} />} detail={date === today ? 'How was your day?' : dateLabel(date)}>
    <div className="mood-picker">{moods.map((mood, i) => {
      const Icon = MoodIcons[i];
      return <button key={mood} className="icon-button" title={mood} aria-label={mood} aria-pressed={entry?.mood === mood} onClick={() =>
        change(draft => { const journal = draft.journal[date] ??= emptyJournal(); journal.mood = journal.mood === mood ? null : mood; })}><Icon size={22} /></button>;
    })}</div>
    {(entry?.reflection || entry?.notes) && <p className="journal-excerpt">{entry.reflection || entry.notes}</p>}
    <a href="#journal" className="link"><BookOpen size={16} /> Open journal <ArrowRight size={14} /></a>
  </Panel>;
}

function RecentAchievements() {
  const { state } = useGame();
  const recent = BADGES.filter(badge => state.achievements[badge.id]).sort((a, b) => state.achievements[b.id]!.localeCompare(state.achievements[a.id]!)).slice(0, 3);
  return <Panel title="Recent Achievements" icon={<Trophy size={18} />} actions={<a className="link subtle" href="#achievements">Collection <ArrowRight size={14} /></a>}>
    {recent.length ? <div className="rows">{recent.map(item => <div className="simple-row" key={item.id}><BadgeSeal id={item.id} /><div className="grow"><strong>{item.name}</strong>
      <small>{dateLabel(state.achievements[item.id]!)}</small></div><Rewards exp={item.exp} /></div>)}</div>
      : <Empty>Complete your first quest to earn the First Flame badge.</Empty>}
  </Panel>;
}

function WeekPanel() {
  const { state, today, activity } = useGame();
  const start = addDays(today, -6);
  const week = consistency(state, start, today, today);
  const completed = Array.from({ length: 7 }, (_, index) => dayInfo(state, addDays(start, index)).completed.length).reduce((sum, count) => sum + count, 0);
  return <Panel title="Weekly Summary" icon={<Flame size={18} />} detail={dateLabel(start, { month: 'short', day: 'numeric' }) + ' – ' + dateLabel(today, { month: 'short', day: 'numeric' })}>
    <div className="summary-grid"><div><strong>{week.rate}%</strong><span>Active days</span></div><div><strong>{activity.current}</strong><span>Current streak</span></div><div><strong>{activity.longest}</strong><span>Longest streak</span></div></div>
    <p>{completed} quests completed in the last 7 days</p>
    <a className="link" href="#statistics">View statistics <ArrowRight size={14} /></a>
  </Panel>;
}

export function Dashboard() {
  const { state, today, date, setDate, theme: activeTheme } = useGame();
  const season = currentSeason(state);
  const theme = THEMES.find(item => item.id === activeTheme)!;
  return <>
    <PageHead eyebrow="ADVENTURER’S DASHBOARD" title={'Welcome, ' + state.player.name + '.'}
      description="Your life. Your quest. Your progression." actions={<div className="date-pill"><CalendarDays size={17} /><span>{dateLabel(today, { weekday: 'long', month: 'long', day: 'numeric' })}</span></div>} />
    <Hero />
    <div className="section-divider"><span><Crest theme={theme.id} size={17} /> {season.name}</span><span className="divider-line" /><a className="link subtle" href="#statistics">Season overview <ArrowDownRight size={13} /></a></div>
    <div className="dashboard-grid">
      <div className="stack"><DailyQuests dashboard /><CalendarHistory /><RecentAchievements /></div>
      <div className="stack"><AttributesPanel /><MainQuestPanel /><MoodPanel /><WeekPanel /></div>
    </div>
    <div className="dashboard-footer"><span>DAILY TRACKER QUEST</span><DateField date={date} today={today} onChange={setDate} label="Dashboard log date" /></div>
  </>;
}
