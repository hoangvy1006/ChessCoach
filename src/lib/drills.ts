import { Chess } from 'chess.js';
import { EP_LIMITS, evalToWhiteCp, expectedPoints } from './coach';
import type { Color, Drill, EvalResult, MoveAnalysis } from './types';

/** Verdicts worth practising again, most serious first. */
export const DRILL_VERDICTS = ['blunder', 'miss', 'mistake'] as const;
type DrillVerdict = (typeof DRILL_VERDICTS)[number];

/** Days until a drill comes back, by Leitner box. A failed drill drops to box 0 (due again at once). */
export const BOX_DAYS = [0, 1, 3, 7, 16, 35];
/** A drill counts as learned once it reaches this box. */
export const MASTERED_BOX = 4;
/** Keep at most this many drills (oldest learned ones are dropped first). */
export const MAX_DRILLS = 300;

const DAY = 24 * 60 * 60 * 1000;

/** Short stable key for a position + move, so the same mistake is stored once. */
export function drillId(fen: string, uci: string): string {
  const key = `${fen.split(' ').slice(0, 4).join(' ')}|${uci}`;
  let h = 5381;
  for (let i = 0; i < key.length; i++) h = ((h << 5) + h + key.charCodeAt(i)) | 0;
  return `d${(h >>> 0).toString(36)}`;
}

export type DrillSource = { gameId: string | null; title: string; date: string };

/** Turn the player's blunders, misses and mistakes from a game review into new drills. */
export function drillsFromReview(
  analyses: MoveAnalysis[],
  positions: string[],
  playerColor: Color,
  source: DrillSource,
  now = new Date(),
): Drill[] {
  const out: Drill[] = [];
  for (const a of analyses) {
    if (a.color !== playerColor) continue;
    if (!(DRILL_VERDICTS as readonly string[]).includes(a.verdict)) continue;
    if (!a.bestUci || !a.bestSan || a.bestUci === a.uci) continue;
    const fen = positions[a.ply - 1];
    if (!fen) continue;
    out.push({
      id: drillId(fen, a.uci),
      fen,
      color: a.color,
      verdict: a.verdict as DrillVerdict,
      playedSan: a.san,
      playedUci: a.uci,
      bestSan: a.bestSan,
      bestUci: a.bestUci,
      pvSan: a.pvSan.slice(0, 6),
      bestScore: a.scoreBefore,
      playedScore: a.scoreAfter,
      comment: a.comment,
      source: { ...source, moveNumber: a.moveNumber },
      box: 0,
      due: now.toISOString(),
      attempts: 0,
      correct: 0,
      createdAt: now.toISOString(),
    });
  }
  return out;
}

/** Add new drills, keeping the practice history of ones already stored. Returns the list and how many were new. */
export function mergeDrills(existing: Drill[], incoming: Drill[]): { drills: Drill[]; added: number } {
  const known = new Set(existing.map((d) => d.id));
  const fresh: Drill[] = [];
  for (const d of incoming) {
    if (known.has(d.id)) continue;
    known.add(d.id);
    fresh.push(d);
  }
  let drills = [...fresh, ...existing];
  if (drills.length > MAX_DRILLS) {
    // Drop learned drills first, then the oldest ones.
    const rank = (d: Drill) => (d.box >= MASTERED_BOX ? 0 : 1);
    drills = [...drills]
      .sort((a, b) => rank(b) - rank(a) || b.createdAt.localeCompare(a.createdAt))
      .slice(0, MAX_DRILLS);
  }
  return { drills, added: fresh.length };
}

export function isDue(d: Drill, now = new Date()): boolean {
  return new Date(d.due).getTime() <= now.getTime();
}

const SEVERITY: Record<DrillVerdict, number> = { blunder: 0, miss: 1, mistake: 2 };

/** Drills to practise now: due ones first (lowest box, then most serious), at most `limit`. */
export function practiceQueue(drills: Drill[], limit = 10, now = new Date()): Drill[] {
  return drills
    .filter((d) => isDue(d, now))
    .sort((a, b) => a.box - b.box || SEVERITY[a.verdict] - SEVERITY[b.verdict] || a.due.localeCompare(b.due))
    .slice(0, limit);
}

/** Update a drill after one practice attempt. `clean` = solved on the first try without hint or answer. */
export function recordAttempt(d: Drill, clean: boolean, now = new Date()): Drill {
  const box = clean ? Math.min(d.box + 1, BOX_DAYS.length - 1) : 0;
  return {
    ...d,
    box,
    due: new Date(now.getTime() + BOX_DAYS[box] * DAY).toISOString(),
    attempts: d.attempts + 1,
    correct: d.correct + (clean ? 1 : 0),
    lastResult: clean ? 'ok' : 'fail',
  };
}

export type DrillStats = { total: number; due: number; mastered: number };

export function drillStats(drills: Drill[], now = new Date()): DrillStats {
  return {
    total: drills.length,
    due: drills.filter((d) => isDue(d, now)).length,
    mastered: drills.filter((d) => d.box >= MASTERED_BOX).length,
  };
}

export type Judgement = 'best' | 'good' | 'played' | 'wrong';

/**
 * Judge a move tried in a drill. The best move and any checkmate are accepted at once; the move from the game
 * is always wrong; any other move needs `evalAfter` (engine result for the position after it) and is accepted
 * when it keeps the expected points within the "good" band of the best move.
 */
export function judgeDrillMove(d: Drill, uci: string, evalAfter: EvalResult | null): Judgement | null {
  if (uci === d.bestUci) return 'best';
  if (uci === d.playedUci) return 'played';
  const c = new Chess(d.fen);
  try {
    c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] as 'q' | 'r' | 'b' | 'n' | undefined });
  } catch {
    return null;
  }
  if (c.isCheckmate()) return 'best';
  if (!evalAfter) return null;
  const sign = d.color === 'w' ? 1 : -1;
  const ep = expectedPoints(evalToWhiteCp(evalAfter, c.turn()) * sign);
  const epBest = expectedPoints(d.bestScore * sign);
  return epBest - ep <= EP_LIMITS.good ? 'good' : 'wrong';
}

/** Whether a move needs an engine check before it can be judged. */
export function needsEngine(d: Drill, uci: string): boolean {
  return judgeDrillMove(d, uci, null) === null;
}

/** Validate drills read from storage or a backup file. */
export function normalizeDrills(data: unknown): Drill[] {
  if (!Array.isArray(data)) return [];
  return data.filter(
    (d): d is Drill =>
      !!d &&
      typeof d === 'object' &&
      typeof (d as Drill).id === 'string' &&
      typeof (d as Drill).fen === 'string' &&
      typeof (d as Drill).bestUci === 'string' &&
      typeof (d as Drill).playedUci === 'string' &&
      (DRILL_VERDICTS as readonly string[]).includes((d as Drill).verdict) &&
      typeof (d as Drill).box === 'number' &&
      typeof (d as Drill).due === 'string',
  );
}
