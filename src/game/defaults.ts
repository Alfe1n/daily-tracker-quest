import type { Journal, Quest, ScheduleItem, Season, State } from './schema';

export const firstSeason: Season = {
  id: 'awakening', name: 'Season I — The Awakening', start: '2026-12-12', end: '2027-03-11',
  evaluation: '2027-03-12', deadline: '2027-02-12', goals: 'Publish the personal portfolio and build a sustainable daily routine.', review: null,
};

export function emptyJournal(): Journal {
  return { mood: null, accomplishments: '', challenges: '', reflection: '', priorities: '', notes: '' };
}

export function linguistQuest(): Quest {
  return {
    id: 'linguist', name: 'The Linguist', targetText: 'Daily Quest · Language Mastery', description: '',
    exp: 30, attribute: 'WIS', kind: 'checklist', target: 0, activity: null, active: true,
    steps: ['Learn 3 new English phrases', 'Create 3 English sentences', 'Speak English for 5 minutes'],
  };
}

export function defaultQuests(): Quest[] {
  const rows: [string, string, string, number, Quest['attribute'], Quest['kind'], number, Quest['activity']][] = [
    ['ritual', 'Morning Ritual', 'Complete your morning routine', 20, 'DIS', 'boolean', 0, null],
    ['training', 'Physical Training', 'Exercise for at least 15 minutes', 30, 'VIT', 'minimum', 15, 'exercise'],
    ['responsibility', 'Daily Responsibility', 'Complete academic or work responsibilities', 50, 'INT', 'boolean', 0, null],
    ['portfolio', 'The Main Quest', 'Work on your portfolio for 120 minutes', 100, 'INT', 'minimum', 120, 'portfolio'],
    ['drawing', 'Creative Mastery', 'Practice drawing for at least 30 minutes', 40, 'CRT', 'minimum', 30, 'drawing'],
    ['reading', 'Knowledge Seeker', 'Read a novel for at least 30 minutes', 40, 'WIS', 'minimum', 30, 'reading'],
    ['leisure', 'Controlled Leisure', 'Keep gaming to 60 minutes or less', 20, 'DIS', 'maximum', 60, 'gaming'],
    ['reflection', 'Reflection', 'Write in your daily journal', 20, 'WIS', 'boolean', 0, null],
    ['rest', 'Rest & Recovery', 'Follow your sleep schedule', 30, 'VIT', 'boolean', 0, null],
  ];
  return [...rows.map(([id, name, targetText, exp, attribute, kind, target, activity]) => ({
    id, name, targetText, exp, attribute, kind, target, activity, active: true, description: '',
  })), linguistQuest()];
}

function weekday(): ScheduleItem[] {
  const rows: [string, string | null, string, string | null][] = [
    ['06:00', null, 'Morning routine', 'ritual'], ['06:15', null, 'Physical training', 'training'],
    ['06:45', null, 'Shower and breakfast', null], ['07:30', null, 'Daily planning', null],
    ['08:00', '12:00', 'Academic / work responsibilities', 'responsibility'], ['12:00', '13:00', 'Lunch and rest', null],
    ['13:00', '15:00', 'Portfolio deep work', 'portfolio'], ['15:00', '17:00', 'Research / work / assignments', null],
    ['17:00', '17:45', 'Drawing', 'drawing'], ['17:45', '19:00', 'Personal time and dinner', null],
    ['19:00', '20:00', 'Flexible activities', null], ['20:00', '21:00', 'Gaming', 'leisure'],
    ['21:00', '21:30', 'Reading', 'reading'], ['21:30', '21:45', 'Reflection', 'reflection'], ['22:30', null, 'Sleep', 'rest'],
  ];
  return rows.map(([start, end, name, questId], index) => ({ id: 'weekday-' + index, start, end, name, questId }));
}

export function initialState(): State {
  const mainId = 'legacy';
  const rewardRows: [string, string, number, State['rewards'][number]['icon'], string][] = [
    ['movie', 'Movie Night', 200, 'film', 'Pick a film you have been looking forward to.'],
    ['meal', 'Favorite Meal', 350, 'meal', 'Make a special occasion of a favorite meal.'],
    ['novel', 'New Novel', 750, 'book', 'Choose a new story for your reading list.'],
    ['game', 'Wishlist Game', 1500, 'game', 'Celebrate with a game from your wishlist.'],
  ];
  return {
    version: 2, player: { name: 'Alvin', avatar: 'sentinel' },
    settings: { theme: 'wanderer', sound: false, volume: 0.35, animation: 'full', reducedMotion: false, performance: 'balanced', atmosphere: true },
    unlockedThemes: ['wanderer'], seasons: [{ ...firstSeason }], seasonId: firstSeason.id,
    quests: defaultQuests(), days: {}, mainId,
    projects: [{
      id: mainId, name: 'The Creation of a Legacy', description: 'Complete and publish the personal portfolio.',
      type: 'main', deadline: firstSeason.deadline, notes: '', completed: null, earnedExp: null, exp: 0, work: [],
      milestones: ([
        ['Research & Concept', 200], ['Initial Development', 300], ['Core Implementation', 500],
        ['Polishing & Testing', 300], ['Publish Portfolio', 500],
      ] as const).map(([name, exp], i) => ({ id: 'legacy-' + i, name, exp, completed: null, earnedExp: null })),
    }],
    rewards: rewardRows.map(([id, name, cost, icon, description]) => ({ id, name, cost, icon, description, archived: false })),
    redemptions: [], achievements: {}, schedule: { weekday: weekday(), weekend: weekday().map(item => ({ ...item, id: item.id.replace('weekday', 'weekend') })) },
    journal: {}, books: [], reading: [], drawing: [],
  };
}
