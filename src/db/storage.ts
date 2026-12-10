import Dexie, { type Table } from 'dexie';
import { ProjectData } from '../types/card';

interface StoredProjectRow {
  id: string;
  data: ProjectData;
  savedAt: number;
}

class CardForgeDB extends Dexie {
  projects!: Table<StoredProjectRow, string>;

  constructor() {
    super('CardForgeDB_v1');
    this.version(1).stores({
      projects: 'id, savedAt',
    });
  }
}

export const db = new CardForgeDB();

const MAIN_PROJECT_KEY = 'default-workspace';
const LS_FALLBACK_KEY = 'cardforge_workspace_v1';

export async function loadProjectFromDB(): Promise<ProjectData | null> {
  try {
    const row = await db.projects.get(MAIN_PROJECT_KEY);
    if (row?.data) return row.data;
  } catch (err) {
    console.warn('[CardForgeDB] IndexedDB unavailable, falling back to localStorage:', err);
  }

  try {
    const raw = window.localStorage.getItem(LS_FALLBACK_KEY);
    if (raw) return JSON.parse(raw) as ProjectData;
  } catch (err) {
    console.warn('[CardForgeDB] localStorage load failed:', err);
  }
  return null;
}

export async function saveProjectToDB(data: ProjectData): Promise<number> {
  const savedAt = Date.now();
  let savedToIdb = false;

  try {
    await db.projects.put({
      id: MAIN_PROJECT_KEY,
      data,
      savedAt,
    });
    savedToIdb = true;
  } catch (err) {
    console.warn('[CardForgeDB] IndexedDB write failed, trying localStorage:', err);
  }

  // Fallback mirror to localStorage when IndexedDB is blocked on strict file:// origins
  if (!savedToIdb) {
    try {
      window.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(data));
    } catch (lsErr) {
      console.error('[CardForgeDB] Both IndexedDB and localStorage failed:', lsErr);
      throw lsErr;
    }
  }

  return savedAt;
}
