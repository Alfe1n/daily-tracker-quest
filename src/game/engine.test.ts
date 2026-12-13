import { describe, expect, it } from 'vitest';
import { initialState } from './defaults';
import { activityStats, addDays, attributeProgress, character, consistency, dayInfo, ensureDay, equipTheme, ledger, newSeason, progression, questGold, reconcile, redeem, reviewSeason, saveQuestResult, seasonProgress, setQuestStep, THEMES } from './engine';
import type { State } from './schema';

const today = '2026-12-12';
function complete(state: State, id = 'ritual', date = today, minutes?: number) {
  saveQuestResult(state, date, id, minutes === undefined
    ? { done: true, at: date }
    : { minutes, confirmed: true, at: date }, today);
}

describe('daily quest ledger', () => {
  it('starts at level 1 with zero balances and grants 380 EXP for the default quests', () => {
    const state = initialState();
    expect(character(state, today)).toMatchObject({ level: 1, exp: 0, gold: 0 });
    for (const quest of state.quests) {
      if (quest.kind === 'checklist') quest.steps?.forEach((_, index) => setQuestStep(state, today, quest.id, index, true, today));
      else complete(state, quest.id, today, quest.kind !== 'boolean' ? quest.target : undefined);
    }
    expect(character(state, today)).toMatchObject({ level: 2, exp: 380, within: 80, required: 310, gold: 76 });
    expect(dayInfo(state, today).percent).toBe(100);
    expect(attributeProgress(character(state, today).stats.INT)).toEqual({ level: 2, within: 50, required: 100 });
    expect(questGold(29)).toBe(5);
  });

  it('awards The Linguist once only when all three steps are checked', () => {
    const state = initialState();
    expect(setQuestStep(state, today, 'linguist', 3, true, today)).toBe(false);
    expect(state.days[today]).toBeUndefined();
    setQuestStep(state, today, 'linguist', 0, true, today);
    setQuestStep(state, today, 'linguist', 1, true, today);
    expect(character(state, today)).toMatchObject({ exp: 0, gold: 0 });
    expect(dayInfo(state, today).completed).toHaveLength(0);
    setQuestStep(state, today, 'linguist', 2, true, today);
    expect(character(state, today)).toMatchObject({ exp: 30, gold: 6, stats: { WIS: 30 } });
    expect(setQuestStep(state, today, 'linguist', 2, true, today)).toBe(false);
    setQuestStep(state, today, 'linguist', 1, false, today);
    expect(character(state, today)).toMatchObject({ exp: 0, gold: 0 });
    setQuestStep(state, today, 'linguist', 1, true, today);
    expect(ledger(state, today)).toMatchObject([{ exp: 30, attribute: 'WIS' }]);
    state.quests.find(quest => quest.id === 'linguist')!.steps!.push('New objective');
    expect(dayInfo(state, today).completed).toHaveLength(1);
  });

  it('requires explicit confirmation for capped duration and accepts zero minutes', () => {
    const state = initialState();
    saveQuestResult(state, today, 'leisure', { minutes: 0 }, today);
    expect(character(state, today).exp).toBe(0);
    complete(state, 'leisure', today, 0);
    expect(character(state, today).exp).toBe(20);
    complete(state, 'leisure', today, 61);
    expect(character(state, today).exp).toBe(0);
  });

  it('reconciles toggles and retains the original snapshot after definition edits', () => {
    const state = initialState();
    const yesterday = addDays(today, -1);
    complete(state, 'training', yesterday, 15);
    Object.assign(state.quests.find(item => item.id === 'training')!, { exp: 60, target: 45 });
    complete(state, 'training', today, 15);
    expect(character(state, today).exp).toBe(30);
    complete(state, 'training', today, 45);
    for (let i = 0; i < 5; i++) {
      saveQuestResult(state, yesterday, 'training', { minutes: null }, today);
      expect(character(state, today).exp).toBe(60);
      complete(state, 'training', yesterday, 15);
      expect(character(state, today).exp).toBe(90);
    }
    expect(new Set(ledger(state, today).map(item => item.id)).size).toBe(2);
  });

  it('combines linked sessions without double-counting against manual daily totals', () => {
    const state = initialState();
    complete(state, 'drawing', today, 30);
    state.drawing.push({ id: 'sketch', date: today, minutes: 15, subject: 'Hand', category: 'Anatomy', notes: '' });
    expect(activityStats(state, today).totals.drawing).toBe(30);
    state.drawing.push({ id: 'sketch2', date: today, minutes: 25, subject: 'Light', category: 'Sketching', notes: '' });
    expect(activityStats(state, today).totals.drawing).toBe(40);
    expect(character(state, today).exp).toBe(40);
    saveQuestResult(state, today, 'drawing', { minutes: null }, today);
    expect(character(state, today).exp).toBe(40);
    state.drawing.pop();
    expect(character(state, today).exp).toBe(0);
    state.projects[0].work.push({ id: 'coding', date: today, minutes: 120 });
    expect(activityStats(state, today).totals.portfolio).toBe(120);
    expect(character(state, today).exp).toBe(100);
  });

  it('indexes session-only dates without adding quests, and excludes future sessions', () => {
    const state = initialState();
    const yesterday = addDays(today, -1), tomorrow = addDays(today, 1);
    state.drawing.push(
      { id: 'earlier', date: yesterday, minutes: 45, subject: 'Hand', category: 'Anatomy', notes: '' },
      { id: 'future', date: tomorrow, minutes: 60, subject: 'Light', category: 'Sketching', notes: '' },
    );
    complete(state, 'drawing', today, 35);
    ensureDay(state, today).rest = true;
    expect(activityStats(state, today)).toMatchObject({ dates: [yesterday, today], totals: { drawing: 80 }, completed: 1, active: 1, longest: 1 });
    expect(ledger(state, today)).toMatchObject([{ date: today, kind: 'daily' }]);
  });

  it('keeps existing rewards on rest days and excludes future and rest days from consistency', () => {
    const state = initialState();
    const yesterday = addDays(today, -1), tomorrow = addDays(today, 1);
    const before = addDays(today, -2);
    complete(state, 'ritual', yesterday);
    ensureDay(state, yesterday).rest = true;
    ensureDay(state, before);
    complete(state, 'training', tomorrow, 20);
    expect(character(state, today).exp).toBe(20);
    expect(consistency(state, before, tomorrow, today)).toEqual({ days: 2, active: 0, rate: 0, completion: 0 });
    expect(dayInfo(state, before).recorded).toBe(true);
    expect(dayInfo(state, today).recorded).toBe(false);
    expect(dayInfo(state, tomorrow).recorded).toBe(false);
  });
});

describe('rewards and rank', () => {
  it('handles increasing EXP thresholds and levels past 50', () => {
    expect(progression(299).level).toBe(1);
    expect(progression(300)).toMatchObject({ level: 2, within: 0, required: 310 });
    expect(progression(610)).toMatchObject({ level: 3, within: 0, required: 320 });
    expect(progression(26460)).toMatchObject({ level: 50, rank: 'The Legend' });
    expect(progression(100000).level).toBeGreaterThan(50);
  });

  it('awards achievements once and settles chained level gains', () => {
    const state = initialState();
    state.quests[0].exp = 3325;
    complete(state);
    expect(reconcile(state, today)).toEqual({ badges: ['first', 'level10'], themes: ['apprentice'] });
    expect(character(state, today)).toMatchObject({ level: 11, exp: 3450 });
    expect(reconcile(state, today)).toEqual({ badges: [], themes: [] });
    expect(ledger(state, today).filter(item => item.kind === 'achievement')).toHaveLength(2);
  });

  it.each(THEMES.slice(1))('unlocks $id at its threshold and blocks locked equips', theme => {
    const state = initialState();
    expect(equipTheme(state, theme.id)).toBe(false);
    for (const previous of THEMES.slice(1).filter(item => item.level < theme.level)) {
      state.achievements['level' + previous.level as keyof State['achievements']] = today;
    }
    const badgeExp = ledger(state, today).reduce((sum, item) => sum + item.exp, 0);
    const threshold = (theme.level - 1) * (295 + 5 * (theme.level - 1));
    const milestone = state.projects[0].milestones[0];
    Object.assign(milestone, { completed: today, earnedExp: threshold - badgeExp - 1 });
    reconcile(state, today);
    expect(equipTheme(state, theme.id)).toBe(false);
    milestone.earnedExp!++;
    expect(reconcile(state, today).themes).toContain(theme.id);
    expect(equipTheme(state, theme.id)).toBe(true);
    milestone.completed = null;
    milestone.earnedExp = null;
    reconcile(state, today);
    expect(state.unlockedThemes).toContain(theme.id);
  });

  it('retains the completed milestone reward when editing its definition', () => {
    const state = initialState();
    const milestone = state.projects[0].milestones[0];
    Object.assign(milestone, { completed: today, earnedExp: milestone.exp, exp: 999 });
    expect(ledger(state, today)).toMatchObject([{ exp: 200, kind: 'milestone' }]);
    expect(character(state, today).exp).toBe(200);
  });

  it('prevents overspending and keeps redemptions after a historical Gold correction', () => {
    const state = initialState();
    state.quests[0].exp = 1000;
    complete(state);
    expect(redeem(state, 'movie', today)).toBe(true);
    expect(redeem(state, 'movie', today)).toBe(false);
    saveQuestResult(state, today, 'ritual', { done: false }, today);
    expect(character(state, today)).toMatchObject({ gold: 0, spent: 200, adjustment: 200 });
    complete(state);
    expect(character(state, today)).toMatchObject({ gold: 0, spent: 200, adjustment: 0 });
    expect(state.redemptions).toHaveLength(1);
  });

  it('creates a season summary once and carries progression into a new season', () => {
    const state = initialState();
    expect(seasonProgress(state, '2027-03-11')).toMatchObject({ day: 90, phase: 'Consistency' });
    complete(state);
    reconcile(state, today);
    expect(reviewSeason(state, 'Early', '2027-03-11')).toBe(false);
    const evaluation = '2027-03-12';
    expect(reviewSeason(state, 'Review complete', evaluation)).toBe(true);
    expect(reviewSeason(state, 'Duplicate', evaluation)).toBe(false);
    expect(state.seasons[0].review).toMatchObject({ exp: 45, active: 1, days: 90 });
    reconcile(state, evaluation);
    const player = character(state, evaluation);
    newSeason(state, evaluation);
    expect(state.seasons).toHaveLength(2);
    expect(character(state, evaluation)).toEqual(player);
    expect(state.achievements.season).toBe(evaluation);
  });
});
