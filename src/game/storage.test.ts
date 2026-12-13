import { describe, expect, it } from 'vitest';
import { initialState } from './defaults';
import { ensureDay, saveQuestResult, setQuestStep } from './engine';
import { createSaveAccess, loadState, parseBackup, saveState, storageKey } from './storage';

describe('local saves', () => {
  it('round-trips a save with dates and quest snapshots', () => {
    const state = initialState();
    ensureDay(state, '2026-12-12');
    saveQuestResult(state, '2026-12-13', 'ritual', { done: true }, '2026-12-13');
    const map = new Map();
    expect(saveState(() => ({ setItem: (key, value) => map.set(key, value) }), state)).toBe('');
    expect(map.has(storageKey)).toBe(true);
    const restored = loadState(() => ({ getItem: key => map.get(key) ?? null }));
    expect(restored).toEqual({ state, blocked: false, error: '' });
  });

  it('validates dates, required fields, cross-references and schema versions', () => {
    const state = initialState();
    expect(() => parseBackup('{')).toThrow(/valid JSON/);
    expect(() => parseBackup(JSON.stringify({ ...state, version: 999 }))).toThrow(/version/);
    expect(() => parseBackup(JSON.stringify({ ...state, seasons: [{ ...state.seasons[0], start: '2026-02-30' }] }))).toThrow(/start/);
    expect(() => parseBackup(JSON.stringify({ ...state, seasonId: 'missing' }))).toThrow(/seasonId/);
    expect(() => parseBackup(JSON.stringify({ ...state, quests: [...state.quests, state.quests[0]] }))).toThrow(/quests/);
  });

  it('migrates a version 1 backup before validating it', () => {
    const { unlockedThemes: _unlocked, ...previous } = initialState();
    const projects = previous.projects.map(({ work: _work, ...project }) => project);
    const parsed = parseBackup(JSON.stringify({ ...previous, version: 1, projects }));
    expect(parsed).toEqual(initialState());
  });

  it('adds The Linguist to legacy saves and the current date while retaining older snapshots', () => {
    const state = initialState();
    state.quests = state.quests.filter(quest => quest.id !== 'linguist');
    const previous = '2026-12-12', today = '2026-12-13';
    saveQuestResult(state, previous, 'ritual', { done: true }, today);
    ensureDay(state, today);
    const restored = parseBackup(JSON.stringify(state), today);
    expect(restored.days[previous]).toEqual(state.days[previous]);
    expect(restored.days[today].quests.at(-1)?.id).toBe('linguist');
    expect(setQuestStep(restored, today, 'linguist', 0, true, today)).toBe(true);
    restored.quests.find(quest => quest.id === 'linguist')!.active = false;
    expect(parseBackup(JSON.stringify(restored), today)).toEqual(restored);
  });

  it('defaults legacy performance settings without changing the equipped theme or journal', () => {
    const state = initialState();
    state.unlockedThemes.push('adept');
    state.settings.theme = 'adept';
    state.journal['2026-12-12'] = { mood: 'good', notes: 'Keep this', accomplishments: '', challenges: '', reflection: '', priorities: '' };
    const { performance: _mode, atmosphere: _atmosphere, ...settings } = state.settings;
    expect(parseBackup(JSON.stringify({ ...state, settings }))).toEqual(state);
    state.settings.performance = 'immersive';
    state.settings.atmosphere = false;
    expect(parseBackup(JSON.stringify(state))).toEqual(state);
  });

  it('reuses validated snapshots and detects external changes and corrupt saves', () => {
    let text: string | null = null;
    const access = createSaveAccess(() => ({ getItem: () => text, setItem: (_key, value) => { text = value; } }));
    expect(access.read()).toBe(access.read());
    const state = initialState();
    expect(access.write(state)).toBe('');
    expect(access.read().state).toBe(state);
    text = JSON.stringify({ ...state, player: { ...state.player, name: 'New name' } });
    expect(access.read().state.player.name).toBe('New name');
    text = '{ broken';
    expect(access.read().blocked).toBe(true);
  });

  it('protects corrupted saves and reports write failures', () => {
    const text = '{ corrupted records';
    expect(loadState(() => ({ getItem: () => text })).blocked).toBe(true);
    expect(loadState(() => { throw new Error('denied'); }).error).toMatch(/protected/);
    expect(saveState(() => ({ setItem: () => { throw new Error('QuotaExceededError'); } }), initialState())).toMatch(/could not be saved/);
  });
});
