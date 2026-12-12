import { lazy, startTransition, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Activity, ArrowUpRight, CalendarDays, Coins, Ellipsis, Feather, LayoutDashboard, Palette, Settings as SettingsIcon, Shield, Swords, Trophy, X } from 'lucide-react';
import { BADGES, currentSeason, gameProgress, reconcileProgress, THEMES, todayKey } from './game/engine';
import { createSaveAccess, storageKey } from './game/storage';
import { stateSchema, type BadgeId, type State, type ThemeId } from './game/schema';
import { Dashboard } from './ui/dashboard';
import { Avatar, Crest } from './ui/art';
import { BadgeSeal, Game, Modal, type Change } from './ui/common';

const QuestLog = lazy(() => import('./ui/quests').then(module => ({ default: module.QuestLog })));
const Schedule = lazy(() => import('./ui/quests').then(module => ({ default: module.Schedule })));
const JournalPage = lazy(() => import('./ui/journal').then(module => ({ default: module.JournalPage })));
const Statistics = lazy(() => import('./ui/statistics').then(module => ({ default: module.Statistics })));
const CharacterPage = lazy(() => import('./ui/collection').then(module => ({ default: module.CharacterPage })));
const Achievements = lazy(() => import('./ui/collection').then(module => ({ default: module.Achievements })));
const Shop = lazy(() => import('./ui/collection').then(module => ({ default: module.Shop })));
const Customization = lazy(() => import('./ui/collection').then(module => ({ default: module.Customization })));
const Settings = lazy(() => import('./ui/settings').then(module => ({ default: module.Settings })));

const pages = [
  ['dashboard', 'Dashboard', LayoutDashboard], ['quests', 'Quest Log', Swords], ['schedule', 'Schedule', CalendarDays],
  ['journal', 'Journal', Feather], ['statistics', 'Statistics', Activity], ['character', 'Character', Shield],
  ['achievements', 'Achievements', Trophy], ['shop', 'Reward Shop', Coins], ['customization', 'Customization', Palette],
  ['settings', 'Settings', SettingsIcon],
] as const;
const readRoute = () => window.location.hash.slice(1) || 'dashboard';
const storage = () => window.localStorage;
type Celebration = { old: number; level: number; rank: string; badges: BadgeId[]; themes: ThemeId[] };
type Snapshot = { state: State; today: string; progress: ReturnType<typeof gameProgress> };

function refreshProgress(state: State, today: string) {
  const draft = { ...state, achievements: { ...state.achievements }, unlockedThemes: [...state.unlockedThemes] };
  const { unlocked, progress } = reconcileProgress(draft, today);
  const changed = Boolean(unlocked.badges.length || unlocked.themes.length);
  return { changed, snapshot: { state: changed ? draft : state, today, progress } };
}

export function App() {
  const [saves] = useState(() => createSaveAccess(storage));
  const startup = useRef<{ source: State; changed: boolean; blocked: boolean; error: string } | null>(null);
  const [snapshot, setSnapshot] = useState<Snapshot>(() => {
    const loaded = saves.read();
    const { changed, snapshot } = refreshProgress(loaded.state, todayKey());
    startup.current = { source: loaded.state, changed, blocked: loaded.blocked, error: loaded.error };
    return snapshot;
  });
  const latest = useRef(snapshot);
  const blocked = useRef(startup.current?.blocked ?? false);
  const unsaved = useRef(false);
  const [error, setError] = useState(startup.current?.error ?? '');
  const { state, today, progress: { player, activity } } = snapshot;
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
  const theme = preview ?? state.settings.theme;
  const motion = state.settings.reducedMotion ? 'off' : state.settings.animation;
  const performanceMode = state.settings.performance;
  const particleCount = motion === 'off' || performanceMode === 'eco' ? 0
    : performanceMode === 'immersive' ? (motion === 'subtle' ? 8 : 16) : (motion === 'subtle' ? 4 : 6);

  const notify = useCallback((message: string) => {
    setNotice(message);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(''), 5500);
  }, []);
  const show = useCallback((next: Snapshot) => {
    latest.current = next;
    setSnapshot(next);
  }, []);
  const persist = useCallback((next: Snapshot, overwrite = false) => {
    show(next);
    if (blocked.current && !overwrite) return false;
    const error = saves.write(next.state);
    unsaved.current = Boolean(error);
    if (!error) blocked.current = false;
    setError(error);
    return !error;
  }, [saves, show]);
  const readLatest = useCallback(() => {
    const current = latest.current;
    if (!blocked.current && !unsaved.current) {
      const stored = saves.read();
      if (stored.blocked) { blocked.current = true; setError(stored.error); }
      else return stored.state === current.state ? current : { ...current, state: stored.state, progress: gameProgress(stored.state, current.today) };
    }
    return current;
  }, [saves]);
  const change = useCallback((update: Change, sound?: 'redeem') => {
    const previous = readLatest();
    const { today, progress: { player: oldPlayer } } = previous;
    const draft = structuredClone(previous.state);
    if (update(draft) === false) return false;
    const parsed = stateSchema.safeParse(draft);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      notify('Check ' + (issue.path.join('.') || 'the entry') + '. ' + issue.message);
      return false;
    }
    const next = parsed.data;
    const { unlocked, progress } = reconcileProgress(next, today);
    const newPlayer = progress.player;
    persist({ state: next, today, progress });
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
      if (cue && next.settings.volume) void import('./ui/sound').then(({ playSound }) => playSound(cue, next.settings.volume)).catch(() => {});
    }
    return true;
  }, [notify, persist, readLatest]);
  const setVolume = useCallback((volume: number) => {
    const previous = readLatest();
    if (previous.state.settings.volume === volume) return;
    const state = { ...previous.state, settings: { ...previous.state.settings, volume } };
    persist({ ...previous, state });
  }, [persist, readLatest]);
  const replace = useCallback((next: State) => {
    const { today } = latest.current;
    const { progress } = reconcileProgress(next, today);
    setPreview(null);
    setDate(today);
    return persist({ state: next, today, progress }, true);
  }, [persist]);
  const openDate = useCallback((next: string, questId?: string) => {
    if (next > latest.current.today) return;
    setDate(next);
    window.location.hash = questId ? 'quests/daily/' + encodeURIComponent(questId) : 'quests';
  }, []);

  useEffect(() => {
    let midnight: number | undefined;
    const onRoute = () => { startTransition(() => setRoute(readRoute())); setMore(false); window.scrollTo(0, 0); };
    function syncStorage() {
      const stored = saves.read();
      blocked.current = stored.blocked;
      if (!stored.blocked && stored.state !== latest.current.state) {
        const { today } = latest.current;
        show({ state: stored.state, today, progress: gameProgress(stored.state, today) });
      }
      setError(stored.error);
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === storageKey && event.newValue !== null && !unsaved.current) syncStorage();
    };
    function syncClock() {
      window.clearTimeout(midnight);
      document.documentElement.toggleAttribute('data-hidden', document.hidden);
      if (document.hidden) return;
      const today = todayKey();
      const previousDay = latest.current.today;
      if (today !== previousDay) {
        const previous = readLatest();
        const { changed, snapshot } = refreshProgress(previous.state, today);
        if (changed) persist(snapshot);
        else show(snapshot);
        setDate(value => value === previousDay || value > today ? today : value);
      }
      const next = new Date();
      next.setHours(24, 0, 0, 0);
      midnight = window.setTimeout(syncClock, Math.max(1, next.getTime() - Date.now()));
    }
    const boot = startup.current;
    startup.current = null;
    if (boot?.changed && !boot.blocked) {
      if (saves.read().state === boot.source) persist(latest.current);
      else syncStorage();
    }
    syncClock();
    window.addEventListener('hashchange', onRoute);
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', syncClock);
    document.addEventListener('visibilitychange', syncClock);
    return () => {
      window.clearTimeout(midnight);
      window.clearTimeout(noticeTimer.current);
      window.removeEventListener('hashchange', onRoute);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', syncClock);
      document.removeEventListener('visibilitychange', syncClock);
      document.documentElement.removeAttribute('data-hidden');
    };
  }, [persist, readLatest, saves, show]);

  const content = useMemo(() => {
    switch (page) {
      case 'dashboard': return <Dashboard />;
      case 'quests': return <QuestLog section={section} linkedQuest={linkedQuest} />;
      case 'schedule': return <Schedule />;
      case 'character': return <CharacterPage />;
      case 'achievements': return <Achievements />;
      case 'shop': return <Shop />;
      case 'customization': return <Customization preview={preview} setPreview={setPreview} />;
      case 'journal': return <JournalPage />;
      case 'statistics': return <Statistics />;
      case 'settings': return <Settings />;
    }
  }, [page, section, linkedQuest, preview]);
  const game = useMemo(() => ({ state, player, activity, today, date, setDate, openDate, change, setVolume, replace, notify, theme }),
    [state, player, activity, today, date, openDate, change, setVolume, replace, notify, theme]);
  const navLink = ([id, label, Icon]: typeof pages[number], mobile = false) => <a key={id} href={'#' + id} aria-current={page === id ? 'page' : undefined} className={page === id ? 'active' : ''} onClick={() => { setMore(false); if (id === 'dashboard') setDate(today); }}>
    <Icon size={18} strokeWidth={1.7} /><span>{mobile && id === 'quests' ? 'Quests' : mobile && id === 'character' ? 'Character' : label}</span>
  </a>;
  return <Game.Provider value={game}>
      <div className="app-shell" data-theme={theme} data-motion={motion} data-performance={performanceMode}>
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
          <Suspense fallback={<p role="status">Loading page…</p>}>{content}</Suspense>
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
            {Array.from({ length: particleCount }, (_, index) => <i key={index} aria-hidden="true" style={{
              '--particle-x': Math.cos(index * 4) * (65 + index * 7) + 'px',
              '--particle-y': Math.sin(index * 4) * (48 + index * 6) + 'px',
              '--particle-delay': index * 18 + 'ms',
            } as CSSProperties} />)}
            <Crest size={86} theme={THEMES.find(theme => theme.rank === celebration.rank)!.id} />
            <h3>Level {celebration.old} → {celebration.level}</h3><p>{celebration.rank}</p>
            {celebration.themes.length > 0 && <p>New themes · {celebration.themes.map(id => THEMES.find(theme => theme.id === id)!.rank).join(', ')}</p>}
            {celebration.badges.map(id => <div className="simple-row" key={id}><BadgeSeal id={id} size={33} />{BADGES.find(badge => badge.id === id)?.name}</div>)}
            <button className="button primary" onClick={() => setCelebration(null)}>Continue</button>
          </div>
        </Modal>}
      </div>
  </Game.Provider>;
}
