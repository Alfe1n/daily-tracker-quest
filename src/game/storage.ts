import { initialState, linguistQuest } from './defaults';
import { todayKey } from './engine';
import { stateSchema, type State } from './schema';

export const storageKey = 'daily-tracker-quest';

export function parseBackup(text: string, today = todayKey()): State {
  let data: unknown;
  try { data = JSON.parse(text); }
  catch { throw new Error('The file does not contain valid JSON.'); }
  if (data && typeof data === 'object' && 'version' in data && data.version === 1) {
    const { version: _version, ...previous } = data;
    const projects = 'projects' in previous && Array.isArray(previous.projects)
      ? previous.projects.map(project => project && typeof project === 'object' ? { work: [], ...project } : project) : undefined;
    data = { ...previous, projects, version: 2, unlockedThemes: ['wanderer'] };
  }
  const parsed = stateSchema.safeParse(data);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Error('Invalid backup at ' + (issue.path.join('.') || 'root') + '. ' + issue.message);
  }
  const state = parsed.data;
  const quest = linguistQuest();
  if (!state.quests.some(item => item.id === quest.id)) {
    state.quests.push(quest);
    const currentDay = state.days[today];
    if (currentDay && !currentDay.quests.some(item => item.id === quest.id)) currentDay.quests.push(linguistQuest());
  }
  return state;
}

type StorageReader = Pick<Storage, 'getItem'>;
type StorageWriter = Pick<Storage, 'setItem'>;
const unreadableSave = () => ({ state: initialState(), error: 'Saved data could not be read. Existing data is protected. Import a backup or confirm a reset to replace it.', blocked: true });

export function loadState(storage: () => StorageReader) {
  try {
    const text = storage().getItem(storageKey);
    return { state: text === null ? initialState() : parseBackup(text), error: '', blocked: false };
  } catch {
    return unreadableSave();
  }
}

export function saveState(storage: () => StorageWriter, state: State) {
  try {
    storage().setItem(storageKey, JSON.stringify(state));
    return '';
  } catch {
    return 'Changes could not be saved to this browser. Keep this tab open and export a backup.';
  }
}

export function createSaveAccess(storage: () => StorageReader & StorageWriter) {
  let text: string | null | undefined;
  let cached: ReturnType<typeof loadState> | undefined;
  return {
    read() {
      let next: string | null;
      try { next = storage().getItem(storageKey); }
      catch { return unreadableSave(); }
      if (cached && text === next) return cached;
      text = next;
      return cached = loadState(() => ({ getItem: () => next }));
    },
    write(state: State) {
      return saveState(() => ({ setItem(key, serialized) {
        storage().setItem(key, serialized);
        text = serialized;
        cached = { state, error: '', blocked: false };
      } }), state);
    },
  };
}
