import { describe, expect, it } from 'vitest';
import { initialState } from './defaults';
import { ensureDay, saveQuestResult } from './engine';
import { loadState, parseBackup, saveState, storageKey } from './storage';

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

  it('protects corrupted saves and reports write failures', () => {
    const text = '{ corrupted records';
    expect(loadState(() => ({ getItem: () => text })).blocked).toBe(true);
    expect(loadState(() => { throw new Error('denied'); }).error).toMatch(/protected/);
    expect(saveState(() => ({ setItem: () => { throw new Error('QuotaExceededError'); } }), initialState())).toMatch(/could not be saved/);
  });
});
