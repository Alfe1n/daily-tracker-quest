import { attributes, activityIds, themeIds, type Activity, type BadgeId, type Project, type Quest, type QuestResult, type State, type ThemeId } from './schema';

export const uid = () => globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
const dayMs = 86_400_000;
export function todayKey(date = new Date()) {
  return [String(date.getFullYear()).padStart(4, '0'), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}
export const diffDays = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / dayMs);
export const addDays = (date: string, offset: number) => new Date(Date.parse(date) + offset * dayMs).toISOString().slice(0, 10);
const dateFormatters = new Map<string, Intl.DateTimeFormat>();
export function dateLabel(date: string, options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }) {
  const key = JSON.stringify(options);
  let formatter = dateFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' });
    dateFormatters.set(key, formatter);
  }
  return formatter.format(new Date(date));
}
export const duration = (minutes: number) => minutes >= 60 ? Math.floor(minutes / 60) + 'h ' + minutes % 60 + 'm' : minutes + 'm';
const numberFormatter = new Intl.NumberFormat('en-US');
export const formatNumber = (value: number) => numberFormatter.format(value);

export const THEMES = [
  { id: 'wanderer', level: 1, rank: 'The Wanderer', material: 'Worn iron & bronze', detail: 'The road begins beneath an iron sky.' },
  { id: 'apprentice', level: 10, rank: 'The Apprentice', material: 'Emerald & bronze', detail: 'An ivy-wreathed guild crest and an emerald glow.' },
  { id: 'adept', level: 20, rank: 'The Adept', material: 'Royal blue & silver', detail: 'A silver heraldic shield framed by a knight’s banner.' },
  { id: 'master', level: 30, rank: 'The Master', material: 'Arcane purple & gold', detail: 'An arcane seal, golden filigree, and drifting motes.' },
  { id: 'ascendant', level: 40, rank: 'The Ascendant', material: 'Obsidian & radiant gold', detail: 'A radiant crown above sculpted obsidian.' },
  { id: 'legend', level: 50, rank: 'The Legend', material: 'Celestial ivory & gold', detail: 'A celestial halo and a luminous ivory crest.' },
] as const;

export const ATTRIBUTE_NAMES = { VIT: 'Vitality', INT: 'Intelligence', CRT: 'Creativity', WIS: 'Wisdom', DIS: 'Discipline' };
const levelFloor = (level: number) => (level - 1) * (295 + 5 * (level - 1));
export function progression(exp: number) {
  let level = 1 + Math.floor((Math.sqrt(295 ** 2 + 20 * Math.max(0, exp)) - 295) / 10);
  while (exp >= levelFloor(level + 1)) level++;
  while (level > 1 && exp < levelFloor(level)) level--;
  return { level, within: exp - levelFloor(level), required: 300 + 10 * (level - 1), rank: [...THEMES].reverse().find(theme => level >= theme.level)!.rank };
}
export const questGold = (exp: number) => Math.floor(exp / 5);
export const currentSeason = (state: State) => state.seasons.find(season => season.id === state.seasonId)!;
export function seasonProgress(state: State, today: string) {
  const season = currentSeason(state);
  const total = diffDays(season.start, season.end) + 1;
  const raw = diffDays(season.start, today) + 1;
  const day = Math.max(0, Math.min(total, raw));
  const phase = raw < 1 ? 'Upcoming' : raw > total ? 'Complete' : day <= 14 ? 'Foundation' : day <= 42 ? 'Building' : day <= 63 ? 'Finishing' : 'Consistency';
  return { season, total, raw, day, phase };
}

export const emptyResult = (): QuestResult => ({ done: false, minutes: null, confirmed: false, at: null });
export function ensureDay(state: State, date: string) {
  return state.days[date] ??= {
    rest: false, quests: state.quests.filter(quest => quest.active).map(quest => quest.steps ? { ...quest, steps: [...quest.steps] } : { ...quest }), results: {},
  };
}

export function saveQuestResult(state: State, date: string, questId: string, values: Partial<QuestResult>, today: string) {
  if (date > today) return;
  const day = ensureDay(state, date);
  if (!day.quests.some(quest => quest.id === questId)) return;
  day.results[questId] = { ...emptyResult(), ...day.results[questId], ...values };
}

export function setQuestStep(state: State, date: string, questId: string, step: number, checked: boolean, today: string) {
  if (date > today) return false;
  const day = state.days[date];
  const quest = day ? day.quests.find(item => item.id === questId) : state.quests.find(item => item.id === questId && item.active);
  if (quest?.kind !== 'checklist' || !Number.isInteger(step) || !quest.steps?.[step]) return false;
  const checkedSteps = day?.results[questId]?.checkedSteps ?? [];
  if (checkedSteps.includes(step) === checked) return false;
  const next = checked ? [...checkedSteps, step] : checkedSteps.filter(item => item !== step);
  const done = next.length === quest.steps.length;
  saveQuestResult(state, date, questId, { checkedSteps: next, done, at: done ? date : null }, today);
  return true;
}

function sessionMinutes(state: State, date: string, activity: Activity | null) {
  const sessions = activity === 'reading' ? state.reading : activity === 'drawing' ? state.drawing
    : activity === 'portfolio' ? state.projects.find(item => item.id === 'legacy')?.work ?? [] : [];
  return sessions.reduce((sum, item) => sum + (item.date === date ? item.minutes : 0), 0);
}

export function evaluateQuest(state: State, date: string, quest: Quest, sessions = sessionMinutes(state, date, quest.activity)) {
  const result = state.days[date]?.results[quest.id] ?? emptyResult();
  const actual = result.minutes === null && sessions === 0 ? null : Math.max(result.minutes ?? 0, sessions);
  const done = quest.kind === 'boolean' ? result.done
    : quest.kind === 'checklist' ? Boolean(quest.steps?.every((_, index) => result.checkedSteps?.includes(index)))
    : quest.kind === 'minimum' ? actual !== null && actual >= quest.target
    : actual !== null && result.confirmed && actual <= quest.target;
  return { ...result, actual, done, sessions };
}

export function dayInfo(state: State, date: string) {
  const day = state.days[date];
  const quests = day?.quests ?? state.quests.filter(quest => quest.active);
  const completed = day ? quests.filter(quest => evaluateQuest(state, date, quest).done) : [];
  return {
    quests, completed, recorded: Boolean(day), rest: Boolean(day?.rest),
    percent: quests.length ? Math.round(100 * completed.length / quests.length) : 0,
  };
}

export function activityMinutes(state: State, date: string, activity: Activity) {
  const logged = (state.days[date]?.quests ?? []).filter(quest => quest.activity === activity)
    .map(quest => evaluateQuest(state, date, quest).actual ?? 0);
  return Math.max(sessionMinutes(state, date, activity), ...logged);
}

export type LedgerEntry = { id: string; date: string; exp: number; gold: number; attribute?: Quest['attribute']; kind: 'daily' | 'milestone' | 'project' | 'achievement' | 'redemption' };
export const dailyKey = (date: string, id: string) => 'daily:' + date + ':' + id;

export const BADGES: { id: BadgeId; name: string; description: string; exp: number; category: 'Journey' | 'Mastery' | 'Rank'; goal: number }[] = [
  { id: 'first', name: 'First Flame', description: 'Complete your first daily quest.', exp: 25, category: 'Journey', goal: 1 },
  { id: 'streak', name: 'Iron Will', description: 'Record seven consecutive active days.', exp: 100, category: 'Journey', goal: 7 },
  { id: 'deep', name: 'Deep Worker', description: 'Log 20 hours of portfolio work.', exp: 150, category: 'Mastery', goal: 1200 },
  { id: 'book', name: 'Bookworm', description: 'Finish reading one novel.', exp: 200, category: 'Mastery', goal: 1 },
  { id: 'artist', name: 'The Artist', description: 'Log 10 hours of drawing practice.', exp: 150, category: 'Mastery', goal: 600 },
  { id: 'creator', name: 'The Creator', description: 'Complete every portfolio milestone.', exp: 500, category: 'Mastery', goal: 1 },
  { id: 'active', name: 'Unbreakable', description: 'Record 30 active days.', exp: 300, category: 'Journey', goal: 30 },
  { id: 'season', name: 'A New Beginning', description: 'Finish a season and submit its final review.', exp: 1000, category: 'Journey', goal: 1 },
  { id: 'level10', name: 'Rising Adventurer', description: 'Reach character level 10.', exp: 100, category: 'Rank', goal: 10 },
  { id: 'level20', name: 'Veteran', description: 'Reach character level 20.', exp: 200, category: 'Rank', goal: 20 },
  { id: 'level30', name: 'Master of Habits', description: 'Reach character level 30.', exp: 300, category: 'Rank', goal: 30 },
  { id: 'level40', name: 'Ascended', description: 'Reach character level 40.', exp: 400, category: 'Rank', goal: 40 },
  { id: 'level50', name: 'Legendary', description: 'Reach character level 50.', exp: 500, category: 'Rank', goal: 50 },
];

function collectLedger(state: State, today: string, completedDays: ReadonlyMap<string, Quest[]>): LedgerEntry[] {
  const entries: LedgerEntry[] = [];
  for (const [date, completed] of completedDays) {
    for (const quest of completed) {
      entries.push({ id: dailyKey(date, quest.id), date, exp: quest.exp, gold: questGold(quest.exp), attribute: quest.attribute, kind: 'daily' });
    }
  }
  for (const project of state.projects) {
    for (const item of project.milestones) {
      if (item.completed && item.completed <= today) entries.push({ id: 'milestone:' + JSON.stringify([project.id, item.id]), date: item.completed, exp: item.earnedExp!, gold: 0, kind: 'milestone' });
    }
    if (project.completed && project.completed <= today) entries.push({ id: 'project:' + project.id, date: project.completed, exp: project.earnedExp!, gold: 0, kind: 'project' });
  }
  for (const badge of BADGES) {
    const date = state.achievements[badge.id];
    if (date && date <= today) entries.push({ id: 'badge:' + badge.id, date, exp: badge.exp, gold: 0, kind: 'achievement' });
  }
  for (const item of state.redemptions) {
    entries.push({ id: 'redemption:' + item.id, date: item.at, exp: 0, gold: -item.cost, kind: 'redemption' });
  }
  return entries;
}

function sortLedger(entries: LedgerEntry[]) {
  return entries.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

export function ledger(state: State, today: string) {
  return sortLedger(collectLedger(state, today, summarizeHistory(state, today).completedDays));
}

function summarizeHistory(state: State, today: string) {
  const legacyLogs = state.projects.find(item => item.id === 'legacy')?.work ?? [];
  const sessionTotals = new Map<string, Partial<Record<Activity, number>>>();
  for (const [activity, logs] of [['reading', state.reading], ['drawing', state.drawing], ['portfolio', legacyLogs]] as const) {
    for (const { date, minutes } of logs) {
      if (date > today) continue;
      let day = sessionTotals.get(date);
      if (!day) sessionTotals.set(date, day = {});
      day[activity] = (day[activity] ?? 0) + minutes;
    }
  }
  const dates = [...new Set([...Object.keys(state.days).filter(date => date <= today), ...sessionTotals.keys()])].sort();
  const totals = Object.fromEntries(activityIds.map(id => [id, 0])) as Record<Activity, number>;
  const completedDays = new Map<string, Quest[]>();
  let completed = 0;
  let longest = 0;
  let run = 0;
  let last = '';
  for (const date of dates) {
    const sessions = sessionTotals.get(date);
    const minutes = { ...sessions };
    const quests = state.days[date]?.quests ?? [];
    const done: Quest[] = [];
    for (const quest of quests) {
      const activity = quest.activity;
      const result = evaluateQuest(state, date, quest, activity ? sessions?.[activity] ?? 0 : 0);
      if (result.done) done.push(quest);
      if (activity) minutes[activity] = Math.max(minutes[activity] ?? 0, result.actual ?? 0);
    }
    for (const id of activityIds) totals[id] += minutes[id] ?? 0;
    if (!done.length) continue;
    completedDays.set(date, done);
    completed += done.length;
    run = last && diffDays(last, date) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    last = date;
  }
  const current = last && diffDays(last, today) <= 1 ? run : 0;
  return { completedDays, activity: { dates, totals, completed, active: completedDays.size, current, longest } };
}

export function activityStats(state: State, today: string) {
  return summarizeHistory(state, today).activity;
}

export function projectMinutes(state: State, project: Project, today: string, portfolio?: number) {
  return project.id === 'legacy' ? portfolio ?? activityStats(state, today).totals.portfolio
    : project.work.filter(entry => entry.date <= today).reduce((sum, item) => sum + item.minutes, 0);
}

export function character(state: State, today: string) {
  return characterFromLedger(ledger(state, today));
}

function characterFromLedger(entries: LedgerEntry[]) {
  let exp = 0, earned = 0, spent = 0;
  const stats = { VIT: 0, INT: 0, CRT: 0, WIS: 0, DIS: 0 };
  for (const entry of entries) {
    exp += entry.exp;
    if (entry.gold >= 0) earned += entry.gold;
    else spent -= entry.gold;
    if (entry.attribute) stats[entry.attribute] += entry.exp;
  }
  const net = earned - spent;
  return { ...progression(exp), exp, earned, spent, gold: Math.max(0, net), adjustment: Math.max(0, -net), stats, entries };
}

export function gameProgress(state: State, today: string) {
  const { completedDays, activity } = summarizeHistory(state, today);
  return { player: characterFromLedger(sortLedger(collectLedger(state, today, completedDays))), activity };
}

export function badgeProgress(state: State, today: string, activity = activityStats(state, today), level = character(state, today).level): Record<BadgeId, number> {
  const portfolio = state.projects.some(project => project.id === 'legacy' && project.milestones.length && project.milestones.every(item => item.completed && item.completed <= today));
  return {
    first: activity.completed, streak: activity.longest, deep: activity.totals.portfolio,
    book: state.books.filter(book => book.completed && book.completed <= today).length,
    artist: activity.totals.drawing, creator: Number(portfolio), active: activity.active,
    season: state.seasons.filter(season => season.review && season.review.at <= today).length,
    level10: level, level20: level, level30: level, level40: level, level50: level,
  };
}

export function reconcile(state: State, today: string) {
  return reconcileProgress(state, today).unlocked;
}

export function reconcileProgress(state: State, today: string) {
  const { completedDays, activity } = summarizeHistory(state, today);
  const entries = collectLedger(state, today, completedDays);
  let exp = entries.reduce((sum, entry) => sum + entry.exp, 0);
  let { level } = progression(exp);
  const progress = badgeProgress(state, today, activity, level);
  const badges: BadgeId[] = [];
  while (true) {
    const added = BADGES.filter(badge => !state.achievements[badge.id] && (badge.category === 'Rank' ? level : progress[badge.id]) >= badge.goal);
    if (!added.length) break;
    for (const badge of added) {
      state.achievements[badge.id] = today;
      entries.push({ id: 'badge:' + badge.id, date: today, exp: badge.exp, gold: 0, kind: 'achievement' });
      badges.push(badge.id);
      exp += badge.exp;
    }
    level = progression(exp).level;
  }
  const themes = THEMES.filter(theme => theme.level <= level && !state.unlockedThemes.includes(theme.id)).map(theme => theme.id);
  state.unlockedThemes.push(...themes);
  return { unlocked: { badges, themes }, progress: { activity, player: characterFromLedger(sortLedger(entries)) } };
}

export function equipTheme(state: State, theme: ThemeId) {
  if (!themeIds.includes(theme) || !state.unlockedThemes.includes(theme)) return false;
  state.settings.theme = theme;
  return true;
}

export function redeem(state: State, rewardId: string, today: string) {
  const reward = state.rewards.find(item => item.id === rewardId && !item.archived);
  const player = character(state, today);
  if (!reward || player.adjustment || player.gold < reward.cost) return false;
  state.redemptions.push({ id: uid(), rewardId, name: reward.name, cost: reward.cost, at: today });
  return true;
}

export function consistency(state: State, start: string, end: string, today: string) {
  const stop = end < today ? end : today;
  if (stop < start) return { days: 0, active: 0, rate: 0, completion: 0 };
  let days = diffDays(start, stop) + 1, active = 0, sum = 0;
  for (const date of Object.keys(state.days)) {
    if (date < start || date > stop) continue;
    const info = dayInfo(state, date);
    if (info.rest) days--;
    else {
      if (info.completed.length) active++;
      sum += info.percent;
    }
  }
  return { days, active, rate: days ? Math.round(active * 100 / days) : 0, completion: days ? Math.round(sum / days) : 0 };
}

export function reviewSeason(state: State, notes: string, today: string, seasonId = state.seasonId) {
  const season = state.seasons.find(item => item.id === seasonId);
  if (!season || season.review || today < season.evaluation) return false;
  const { days, active, rate } = consistency(state, season.start, season.end, today);
  const portfolio = activityStats(state, today).dates.filter(date => date >= season.start && date <= season.end)
    .reduce((sum, date) => sum + activityMinutes(state, date, 'portfolio'), 0);
  const exp = ledger(state, today).filter(item => item.date >= season.start && item.date <= season.end).reduce((sum, item) => sum + item.exp, 0);
  season.review = { at: today, notes, days, active, rate, exp, portfolio };
  return true;
}

export function newSeason(state: State, start: string) {
  const id = uid();
  state.seasons.push({
    id, name: 'Season ' + (state.seasons.length + 1), goals: '', start,
    end: addDays(start, 89), evaluation: addDays(start, 90), deadline: addDays(start, 62), review: null,
  });
  state.seasonId = id;
}

export const attributeProgress = (exp: number) => ({ level: 1 + Math.floor(exp / 100), within: exp % 100, required: 100 });
export { attributes };
