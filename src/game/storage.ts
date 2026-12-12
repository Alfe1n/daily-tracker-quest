import { initialState } from './defaults';
import { stateSchema, type State } from './schema';

export const storageKey = 'daily-tracker-quest';

export function parseBackup(text: string): State {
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
  return parsed.data;
}

type StorageReader = Pick<Storage, 'getItem'>;
type StorageWriter = Pick<Storage, 'setItem'>;

export function loadState(storage: () => StorageReader) {
  try {
    const text = storage().getItem(storageKey);
    return { state: text === null ? initialState() : parseBackup(text), error: '', blocked: false };
  } catch {
    return { state: initialState(), error: 'Saved data could not be read. Existing data is protected. Import a backup or confirm a reset to replace it.', blocked: true };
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
