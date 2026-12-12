import { useEffect, useRef, useState } from 'react';
import { Activity, ArrowUpRight, CalendarDays, Coins, Ellipsis, Feather, LayoutDashboard, Palette, Settings as SettingsIcon, Shield, Swords, Trophy, X } from 'lucide-react';
import { motion, MotionConfig, useReducedMotion } from 'motion/react';
import { BADGES, character, currentSeason, reconcile, THEMES, todayKey } from './game/engine';
import { loadState, saveState, storageKey } from './game/storage';
import { stateSchema, type BadgeId, type State, type ThemeId } from './game/schema';
import { Achievements, CharacterPage, Customization, Shop } from './ui/collection';
import { Dashboard } from './ui/dashboard';
import { JournalPage } from './ui/journal';
import { QuestLog, Schedule } from './ui/quests';
import { Settings } from './ui/settings';
import { Statistics } from './ui/statistics';
import { Avatar, Crest } from './ui/art';
import { BadgeSeal, Game, Modal, type Change } from './ui/common';
import { playSound } from './ui/sound';

const pages = [
  ['dashboard', 'Dashboard', LayoutDashboard], ['quests', 'Quest Log', Swords], ['schedule', 'Schedule', CalendarDays],
  ['journal', 'Journal', Feather], ['statistics', 'Statistics', Activity], ['character', 'Character', Shield],
  ['achievements', 'Achievements', Trophy], ['shop', 'Reward Shop', Coins], ['customization', 'Customization', Palette],
  ['settings', 'Settings', SettingsIcon],
] as const;
type Page = typeof pages[number][0];
const readRoute = () => window.location.hash.slice(1) || 'dashboard';
const storage = () => window.localStorage;
type Celebration = { old: number; level: number; rank: string; badges: BadgeId[]; themes: ThemeId[] };

export function App() {
  const [loaded] = useState(() => loadState(storage));
  const stateRef = useRef(loaded.state);
  const blocked = useRef(loaded.blocked);
  const unsaved = useRef(false);
  const [state, setState] = useState(loaded.state);
  const [error, setError] = useState(loaded.error);
  const [today, setToday] = useState(todayKey);
  const [date, setDate] = useState(today);
  const [route, setRoute] = useState(readRoute);
  const [preview, setPreview] = useState<ThemeId | null>(null);
  const [more, setMore] = useState(false);
  const [notice, setNotice] = useState('');
  const [celebration, setCelebration] = useState<Celebration | null>(null);
  const noticeTimer = useRef<number | undefined>(undefined);
  const [slug, section, encodedQuest] = route.split('/');
  let linkedQuest: string | undefined;
  try { linkedQuest = encodedQuest && decodeURIComponent(encodedQuest); } catch { /* Ignore malformed hash links. */ }
  const page = pages.find(([id]) => id === slug)?.[0] ?? 'dashboard';
  const player = character(state, today);
  const theme = preview ?? state.settings.theme;
  const systemReduced = useReducedMotion();
  const reduced = Boolean(systemReduced || state.settings.reducedMotion || state.settings.animation === 'off');

  useEffect(() => {
    const tick = () => setToday(todayKey());
    const interval = window.setInterval(tick, 1000);
    const onRoute = () => { setRoute(readRoute()); setMore(false); window.scrollTo(0, 0); };
    const onStorage = (event: StorageEvent) => {
      if (event.key !== storageKey || event.newValue === null || unsaved.current) return;
      const data = loadState(storage);
      blocked.current = data.blocked;
      if (!data.blocked) { stateRef.current = data.state; setState(data.state); }
      setError(data.error);
    };
    window.addEventListener('hashchange', onRoute);
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', tick);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('hashchange', onRoute);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', tick);
      window.clearTimeout(noticeTimer.current);
    };
  }, []);
  const lastToday = useRef(today);
  useEffect(() => {
    const previous = lastToday.current;
    setDate(value => value === previous || value > today ? today : value);
    lastToday.current = today;
    const draft = structuredClone(stateRef.current);
    const earned = reconcile(draft, today);
    if (earned.badges.length || earned.themes.length) persist(draft);
  }, [today]);

  function notify(message: string) {
    setNotice(message);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(''), 5500);
  }
  function persist(next: State, overwrite = false) {
    stateRef.current = next;
    setState(next);
    if (blocked.current && !overwrite) return false;
    const error = saveState(storage, next);
    unsaved.current = Boolean(error);
    if (!error) blocked.current = false;
    setError(error);
    return !error;
  }
  function change(update: Change, sound?: 'redeem') {
    let previous = stateRef.current;
    if (!blocked.current && !unsaved.current) {
      const latest = loadState(storage);
      if (latest.blocked) { blocked.current = true; setError(latest.error); }
      else previous = latest.state;
    }
    const draft = structuredClone(previous);
    const oldPlayer = character(previous, today);
    if (update(draft) === false) return false;
    const parsed = stateSchema.safeParse(draft);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      notify('Check ' + (issue.path.join('.') || 'the entry') + '. ' + issue.message);
      return false;
    }
    const next = parsed.data;
    const unlocked = reconcile(next, today);
    const newPlayer = character(next, today);
    persist(next);
    const advanced = newPlayer.level > oldPlayer.level;
    if (advanced || unlocked.themes.length) {
      setCelebration({ old: oldPlayer.level, level: newPlayer.level, rank: newPlayer.rank, ...unlocked });
    } else if (unlocked.badges.length) {
      notify('Achievement unlocked · ' + unlocked.badges.map(id => BADGES.find(badge => badge.id === id)!.name).join(', '));
    } else if (newPlayer.exp > oldPlayer.exp) {
      notify('+' + (newPlayer.exp - oldPlayer.exp) + ' EXP' + (newPlayer.earned > oldPlayer.earned ? ' · +' + (newPlayer.earned - oldPlayer.earned) + ' Gold' : ''));
    }
    if (next.settings.sound) {
      const cue = sound ?? (unlocked.themes.length ? 'theme' : advanced ? 'level' : unlocked.badges.length ? 'badge' : newPlayer.exp > oldPlayer.exp ? 'quest' : null);
      if (cue) playSound(cue, next.settings.volume);
    }
    return true;
  }
  function replace(next: State) {
    reconcile(next, today);
    setPreview(null);
    setDate(today);
    return persist(next, true);
  }
  function openDate(next: string, questId?: string) {
    if (next > today) return;
    setDate(next);
    window.location.hash = questId ? 'quests/daily/' + encodeURIComponent(questId) : 'quests';
  }
  const content: Record<Page, () => React.ReactNode> = {
    dashboard: () => <Dashboard />, quests: () => <QuestLog section={section} linkedQuest={linkedQuest} />, schedule: () => <Schedule />,
    character: () => <CharacterPage />, achievements: () => <Achievements />, shop: () => <Shop />,
    customization: () => <Customization preview={preview} setPreview={setPreview} />, journal: () => <JournalPage />,
    statistics: () => <Statistics />, settings: () => <Settings />,
  };
  const navLink = ([id, label, Icon]: typeof pages[number], mobile = false) => <a key={id} href={'#' + id} aria-current={page === id ? 'page' : undefined} className={page === id ? 'active' : ''} onClick={() => { setMore(false); if (id === 'dashboard') setDate(today); }}>
    <Icon size={18} strokeWidth={1.7} /><span>{mobile && id === 'quests' ? 'Quests' : mobile && id === 'character' ? 'Character' : label}</span>
  </a>;
  return <Game.Provider value={{ state, player, today, date, setDate, openDate, change, replace, notify, theme, reduced }}>
    <MotionConfig reducedMotion={reduced ? 'always' : 'never'}>
      <div className="app-shell" data-theme={theme} data-motion={reduced ? 'off' : state.settings.animation}>
        <button className="skip-link button" onClick={() => document.getElementById('main-content')?.focus()}>Skip to main content</button>
        <aside className="sidebar">
          <a className="brand" href="#dashboard"><Crest size={40} /><span><strong>Daily Tracker Quest</strong><small>THE ADVENTURER’S JOURNAL</small></span></a>
          <a className="sidebar-player" href="#character"><Avatar avatar={state.player.avatar} theme={theme} /><span><strong>{state.player.name}</strong><small>Level {player.level} · {player.rank}</small></span><ArrowUpRight size={15} /></a>
          <nav className="side-nav" aria-label="Main navigation">
            <div className="nav-title">JOURNEY</div>{pages.slice(0, 5).map(item => navLink(item))}
            <div className="nav-title">CHARACTER</div>{pages.slice(5, 9).map(item => navLink(item))}
            <div className="nav-title">SYSTEM</div>{navLink(pages[9])}
          </nav>
          <footer className="sidebar-footer"><span className="diamond" /><span>{currentSeason(state).name}</span></footer>
        </aside>
        <header className="mobile-brand"><a className="brand" href="#dashboard"><Crest theme={theme} size={30} /><strong>Daily Tracker Quest</strong></a><a href="#shop" className="gold"><Coins size={17} /> {player.gold} G</a></header>
        <main id="main-content" className="main-content" tabIndex={-1}>
          {error && <div className="inline-notice storage-error" role="alert">{error} <a className="link" href="#settings">Open save settings</a></div>}
          {preview && page !== 'customization' && <div className="inline-notice preview-notice" role="status">Previewing {THEMES.find(item => item.id === preview)?.rank} <button className="button text" onClick={() => setPreview(null)}>Exit preview</button></div>}
          {content[page]()}
        </main>
        <nav className="mobile-nav" aria-label="Mobile navigation">
          {([pages[0], pages[1], pages[3], pages[5]]).map(item => navLink(item, true))}
          <button aria-expanded={more} className={more ? 'active' : ''} onClick={() => setMore(!more)}><Ellipsis size={21} /><span>More</span></button>
        </nav>
        {more && <Modal title="More destinations" onClose={() => setMore(false)}>
          <nav className="side-nav more-links" aria-label="More destinations">{([pages[2], pages[4], pages[6], pages[7], pages[8], pages[9]]).map(item => navLink(item))}</nav>
        </Modal>}
        {notice && <div className="toast" role="status"><Trophy size={18} /><span>{notice}</span><button className="icon-button" aria-label="Dismiss notification" onClick={() => setNotice('')}><X size={16} /></button></div>}
        {celebration && <Modal title={celebration.level > celebration.old ? 'Level Up!' : 'Theme Unlocked'} onClose={() => setCelebration(null)}>
          <div className="celebration">
            {!reduced && Array.from({ length: state.settings.animation === 'subtle' ? 6 : 16 }, (_, index) => <motion.i key={index}
              initial={{ opacity: 0, x: 0, y: 0 }} animate={{ opacity: [0, .9, 0], x: Math.cos(index * 4) * (65 + index * 9), y: Math.sin(index * 4) * (48 + index * 7), rotate: index * 29 }}
              transition={{ duration: 1.1 + index * .025 }} />)}
            <Crest size={86} theme={[...THEMES].reverse().find(theme => theme.level <= celebration.level)!.id} />
            <h3>Level {celebration.old} → {celebration.level}</h3><p>{celebration.rank}</p>
            {celebration.themes.length > 0 && <p>New themes · {celebration.themes.map(id => THEMES.find(theme => theme.id === id)!.rank).join(', ')}</p>}
            {celebration.badges.map(id => <div className="simple-row" key={id}><BadgeSeal id={id} size={33} />{BADGES.find(badge => badge.id === id)?.name}</div>)}
            <button className="button primary" onClick={() => setCelebration(null)}>Continue</button>
          </div>
        </Modal>}
      </div>
    </MotionConfig>
  </Game.Provider>;
}
