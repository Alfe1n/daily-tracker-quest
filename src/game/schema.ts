import { z } from 'zod';

export function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const expected = new Date(value + 'T00:00:00Z');
  return Number.isFinite(+expected) && expected.toISOString().slice(0, 10) === value;
}

const date = z.string().refine(validDate, 'Use a valid calendar date.');
const id = z.string().min(1).max(100);
const name = z.string().trim().min(1).max(120);
const note = z.string().max(20_000);
const amount = z.number().int().min(0).max(1_000_000);
const minutes = z.number().int().min(0).max(1440);
const unique = <T extends { id: string }>(items: T[]) => new Set(items.map(item => item.id)).size === items.length;

export const attributes = ['VIT', 'INT', 'CRT', 'WIS', 'DIS'] as const;
export const themeIds = ['wanderer', 'apprentice', 'adept', 'master', 'ascendant', 'legend'] as const;
export const performanceModes = ['eco', 'balanced', 'immersive'] as const;
export const avatars = ['sentinel', 'scout', 'sage'] as const;
export const moods = ['very bad', 'bad', 'neutral', 'good', 'excellent'] as const;
export const drawingCategories = ['Sketching', 'Anatomy', 'Perspective', 'Environment', 'Character design', 'Free drawing'] as const;
export const rewardIcons = ['film', 'meal', 'book', 'game', 'gift', 'star'] as const;
export const activityIds = ['portfolio', 'exercise', 'reading', 'drawing', 'gaming'] as const;
export const badgeIds = ['first', 'streak', 'deep', 'book', 'artist', 'creator', 'active', 'season', 'level10', 'level20', 'level30', 'level40', 'level50'] as const;

const quest = z.object({
  id, name, target: minutes, targetText: note, description: note,
  kind: z.enum(['boolean', 'minimum', 'maximum', 'checklist']),
  attribute: z.enum(attributes), exp: amount, active: z.boolean(),
  activity: z.enum(activityIds).nullable(),
  steps: z.array(name).min(1).max(20).optional(),
}).refine(quest => quest.kind !== 'checklist' || quest.steps, { path: ['steps'], message: 'Add at least one checklist step.' });
const result = z.object({
  done: z.boolean(), minutes: minutes.nullable(), confirmed: z.boolean(), at: date.nullable(),
  checkedSteps: z.array(z.number().int().min(0).max(19)).max(20).refine(steps => new Set(steps).size === steps.length).optional(),
});
const day = z.object({
  rest: z.boolean(), quests: z.array(quest).refine(unique), results: z.record(id, result),
}).refine(day => Object.entries(day.results).every(([key, result]) => {
  const quest = day.quests.find(quest => quest.id === key);
  return quest && (!result.checkedSteps || (quest.kind === 'checklist' && result.checkedSteps.every(step => step < (quest.steps?.length ?? 0))));
}));
const season = z.object({
  id, name, start: date, end: date, evaluation: date, deadline: date, goals: note,
  review: z.object({ at: date, notes: note, days: amount, active: amount, rate: z.number().min(0).max(100), exp: amount, portfolio: amount }).nullable(),
}).refine(value => value.start <= value.end && value.end <= value.evaluation && (!value.review || value.review.at >= value.evaluation));
const milestone = z.object({ id, name, exp: amount, completed: date.nullable(), earnedExp: amount.nullable() })
  .refine(item => (item.completed === null) === (item.earnedExp === null));
const project = z.object({
  id, name, description: note, notes: note, deadline: date.nullable(),
  type: z.enum(['main', 'side']), milestones: z.array(milestone).refine(unique),
  work: z.array(z.object({ id, date, minutes: minutes.min(1) })).refine(unique),
  exp: amount, completed: date.nullable(), earnedExp: amount.nullable(),
}).refine(item => (item.completed === null) === (item.earnedExp === null));
const reward = z.object({ id, name, description: note, icon: z.enum(rewardIcons), cost: amount, archived: z.boolean() });
const redemption = z.object({ id, rewardId: id, name, cost: amount, at: date });
const book = z.object({ id, title: name, author: note, pages: amount.min(1), page: amount, completed: date.nullable() })
  .refine(item => item.page <= item.pages && Boolean(item.completed) === (item.page === item.pages));
const reading = z.object({ id, bookId: id, date, minutes: minutes.min(1), notes: note, chapter: note });
const drawing = z.object({ id, date, minutes: minutes.min(1), subject: name, category: z.enum(drawingCategories), notes: note });
const journal = z.object({ mood: z.enum(moods).nullable(), accomplishments: note, challenges: note, reflection: note, priorities: note, notes: note });
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const schedule = z.object({ id, start: time, end: time.nullable(), name, questId: id.nullable() })
  .refine(item => !item.end || item.end > item.start);

export const stateSchema = z.object({
  version: z.literal(2),
  player: z.object({ name, avatar: z.enum(avatars) }),
  settings: z.object({
    theme: z.enum(themeIds), sound: z.boolean(), volume: z.number().min(0).max(1),
    animation: z.enum(['full', 'subtle', 'off']), reducedMotion: z.boolean(),
    performance: z.enum(performanceModes).default('balanced'), atmosphere: z.boolean().default(true),
  }),
  unlockedThemes: z.array(z.enum(themeIds)),
  seasons: z.array(season).min(1).refine(unique), seasonId: id,
  quests: z.array(quest).refine(unique), days: z.record(date, day),
  projects: z.array(project).refine(unique), mainId: id.nullable(),
  rewards: z.array(reward).refine(unique), redemptions: z.array(redemption).refine(unique),
  achievements: z.partialRecord(z.enum(badgeIds), date),
  schedule: z.object({ weekday: z.array(schedule).refine(unique), weekend: z.array(schedule).refine(unique) }),
  journal: z.record(date, journal),
  books: z.array(book).refine(unique), reading: z.array(reading).refine(unique), drawing: z.array(drawing).refine(unique),
}).superRefine((state, ctx) => {
  const fail = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
  if (!state.seasons.some(item => item.id === state.seasonId)) fail('seasonId', 'The active season is missing.');
  if (state.mainId && !state.projects.some(item => item.id === state.mainId && item.type === 'main')) fail('mainId', 'The active main quest is missing.');
  if (!state.unlockedThemes.includes('wanderer') || !state.unlockedThemes.includes(state.settings.theme)) fail('unlockedThemes', 'Equipped themes must be unlocked.');
  if (state.reading.some(item => !state.books.some(book => book.id === item.bookId))) fail('reading', 'A reading session refers to a missing book.');
});

export type State = z.infer<typeof stateSchema>;
export type Quest = z.infer<typeof quest>;
export type QuestResult = z.infer<typeof result>;
export type Season = z.infer<typeof season>;
export type Project = z.infer<typeof project>;
export type Reward = z.infer<typeof reward>;
export type Book = z.infer<typeof book>;
export type Journal = z.infer<typeof journal>;
export type ScheduleItem = z.infer<typeof schedule>;
export type ThemeId = typeof themeIds[number];
export type Attribute = typeof attributes[number];
export type Activity = typeof activityIds[number];
export type BadgeId = typeof badgeIds[number];
