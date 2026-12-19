export type Color = 'w' | 'b';

export type Verdict =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'miss'
  | 'blunder'
  | 'book'
  | 'forced';

export type Phase = 'opening' | 'middlegame' | 'endgame';

/** One line of engine analysis (side-to-move point of view). */
export type PVLine = {
  cp: number | null;
  mate: number | null;
  /** Principal variation in UCI notation. */
  pv: string[];
};

/** Result of an engine search. `cp` and `mate` are from the side-to-move point of view. */
export type EvalResult = {
  cp: number | null;
  mate: number | null;
  /** Best move in UCI notation, e.g. "e2e4". */
  bestMove: string | null;
  /** Principal variation in UCI notation. */
  pv: string[];
  depth: number;
  /** MultiPV lines, line 0 is the best line. Empty when MultiPV is 1. */
  lines: PVLine[];
};

export type Arrow = { from: string; to: string; color?: string };

export type VerdictCounts = Partial<Record<Verdict, number>>;

export type GameResult = 'win' | 'loss' | 'draw';

export type GameRecord = {
  id: string;
  date: string;
  playerColor: Color;
  botLevel: number;
  botName: string;
  botElo: string;
  result: GameResult;
  reason: string;
  plies: number;
  pgn: string;
  accuracy?: number;
  accuracyOpp?: number;
  verdictCounts?: VerdictCounts;
  opening?: string;
  analyzedAt?: string;
  reviewSpeed?: 'fast' | 'deep';
};

export type MoveAnalysis = {
  /** 1-based ply number. */
  ply: number;
  moveNumber: number;
  color: Color;
  san: string;
  viSan: string;
  uci: string;
  from: string;
  to: string;
  verdict: Verdict;
  /** Centipawn loss compared to the best move, from the mover's point of view. */
  loss: number;
  accuracy: number;
  /** White-POV score before and after the move (mate mapped to +-10000 range). */
  scoreBefore: number;
  scoreAfter: number;
  bestSan: string | null;
  bestViSan: string | null;
  bestUci: string | null;
  /** Principal variation (SAN) starting with the best move. */
  pvSan: string[];
  comment: string;
  phase: Phase;
  tags: string[];
};

export type ReviewSummary = {
  accuracy: { w: number; b: number };
  counts: { w: VerdictCounts; b: VerdictCounts };
  opening: string;
  advice: string[];
  playerColor: Color;
};

export type LessonTask = {
  prompt: string;
  /** Accepted SAN moves. Check and mate symbols (+/#) are ignored when comparing. */
  accept: string[];
  hint?: string;
  success: string;
  arrows?: Arrow[];
};

export type LessonStep = {
  fen: string;
  text: string;
  arrows?: Arrow[];
  highlights?: string[];
  task?: LessonTask;
};

export type Lesson = {
  id: string;
  title: string;
  summary: string;
  chapter: string;
  minutes: number;
  steps: LessonStep[];
};

export type ReviewSpeed = 'fast' | 'deep';

export type Settings = {
  coachLive: boolean;
  evalBar: boolean;
  botLevel: number;
  side: 'w' | 'b' | 'random';
  reviewSpeed: ReviewSpeed;
  /** Selected coach persona (see lib/coaches.ts). */
  coachId: string;
};

export type ProgressState = {
  playerName: string;
  games: GameRecord[];
  lessons: Record<string, { done: boolean; completedAt?: string }>;
  settings: Settings;
};
