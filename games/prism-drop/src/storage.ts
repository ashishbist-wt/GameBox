import type { SavedData } from './types';

const STORAGE_KEY = 'prism-drop:v1';

const DEFAULT_DATA: SavedData = {
  bestMarathon: 0,
  bestBlitz: 0,
  bestSprintMs: null,
  muted: false,
  musicOn: true,
  showGhost: true,
  lastMode: 'marathon',
};

export function loadSavedData(): SavedData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_DATA };
    const parsed = JSON.parse(raw) as Partial<SavedData>;
    return {
      bestMarathon: typeof parsed.bestMarathon === 'number' && parsed.bestMarathon >= 0 ? parsed.bestMarathon : 0,
      bestBlitz: typeof parsed.bestBlitz === 'number' && parsed.bestBlitz >= 0 ? parsed.bestBlitz : 0,
      bestSprintMs: typeof parsed.bestSprintMs === 'number' && parsed.bestSprintMs > 0 ? parsed.bestSprintMs : null,
      muted: Boolean(parsed.muted),
      musicOn: parsed.musicOn !== undefined ? Boolean(parsed.musicOn) : true,
      showGhost: parsed.showGhost !== undefined ? Boolean(parsed.showGhost) : true,
      lastMode:
        parsed.lastMode === 'marathon' || parsed.lastMode === 'sprint' || parsed.lastMode === 'blitz'
          ? parsed.lastMode
          : 'marathon',
    };
  } catch {
    return { ...DEFAULT_DATA };
  }
}

export function saveData(data: SavedData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors (private mode / quota).
  }
}

export function formatTimeMs(ms: number): string {
  const clamped = Math.max(0, Math.floor(ms));
  const mins = Math.floor(clamped / 60000);
  const secs = Math.floor((clamped % 60000) / 1000);
  const hundredths = Math.floor((clamped % 1000) / 10);
  return `${mins}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export function formatClockShort(ms: number): string {
  const clamped = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}
