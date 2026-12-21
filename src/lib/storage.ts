import type { GameRecord, ProgressState } from './types';
import { DEFAULT_COACH, getCoach } from './coaches';
import { normalizeDrills } from './drills';

const KEY = 'coachco.progress.v1';

export function defaultProgress(): ProgressState {
  return {
    playerName: 'Người chơi',
    games: [],
    lessons: {},
    settings: {
      coachLive: true,
      evalBar: true,
      botLevel: 1,
      side: 'w',
      reviewSpeed: 'fast',
      coachId: DEFAULT_COACH,
    },
    drills: [],
  };
}

/** Turn arbitrary parsed data (saved state or a backup file) into a valid ProgressState. */
export function normalizeProgress(data: unknown): ProgressState {
  const base = defaultProgress();
  const d = (data && typeof data === 'object' ? data : {}) as Partial<ProgressState>;
  const games = Array.isArray(d.games)
    ? (d.games as unknown[]).filter((g): g is GameRecord => !!g && typeof g === 'object' && typeof (g as GameRecord).id === 'string')
    : [];
  return {
    playerName: typeof d.playerName === 'string' && d.playerName.trim() ? d.playerName : base.playerName,
    games,
    lessons: d.lessons && typeof d.lessons === 'object' && !Array.isArray(d.lessons) ? d.lessons : {},
    settings: (() => {
      const settings = { ...base.settings, ...(d.settings && typeof d.settings === 'object' ? d.settings : {}) };
      settings.coachId = getCoach(settings.coachId).id;
      return settings;
    })(),
    drills: normalizeDrills(d.drills),
  };
}

export function loadProgress(): ProgressState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultProgress();
    return normalizeProgress(JSON.parse(raw));
  } catch {
    return defaultProgress();
  }
}

export function saveProgress(p: ProgressState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* Storage may be full or blocked; the app still works for this session. */
  }
}

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
