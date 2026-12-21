import type { EvalResult, PVLine } from './types';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export type BotLevel = {
  id: number;
  name: string;
  elo: string;
  skill: number;
  /** UCI "go" command. */
  go: string;
  /** Chance to play a random legal move (for the weakest levels). */
  random: number;
  desc: string;
};

// Strength measured with `npm run eval:levels` (bot-vs-bot matches judged by full Stockfish).
export const BOT_LEVELS: BotLevel[] = [
  { id: 0, name: 'Mới tập chơi', elo: '≈ 400', skill: 0, go: 'go depth 1', random: 0.45, desc: 'Hay đi nước ngẫu nhiên, thích hợp làm quen bàn cờ.' },
  { id: 1, name: 'Tập sự', elo: '≈ 800', skill: 3, go: 'go movetime 120', random: 0.12, desc: 'Biết ăn quân nhưng vẫn hay sơ hở.' },
  { id: 2, name: 'Trung cấp', elo: '≈ 1200', skill: 4, go: 'go movetime 150', random: 0.02, desc: 'Biết phạt lỗi cơ bản nhưng thỉnh thoảng vẫn sơ hở.' },
  { id: 3, name: 'Khá', elo: '≈ 1600', skill: 7, go: 'go movetime 250', random: 0, desc: 'Đi chắc, hiếm khi mất quân. Cần bạn chơi tập trung.' },
  { id: 4, name: 'Nâng cao', elo: '≈ 2000', skill: 10, go: 'go movetime 350', random: 0, desc: 'Tính toán tốt, gần như không mắc lỗi lớn.' },
  { id: 5, name: 'Cao thủ', elo: '≈ 2500+', skill: 20, go: 'go depth 15', random: 0, desc: 'Stockfish hết công suất. Gần như bất khả chiến bại.' },
];

type Task = {
  fen: string;
  go: string;
  skill: number;
  multipv: number;
  signal?: AbortSignal;
  cancelled: boolean;
  abortListener?: () => void;
  resolve: (r: EvalResult | null) => void;
};

const ENGINE_FILE = 'engine/stockfish-19-lite-single.js';

/**
 * Small wrapper around the Stockfish WASM worker.
 * Every request is queued; an AbortSignal can cancel a request before or during the search.
 */
export class Engine {
  private worker: Worker | null = null;
  private ready = false;
  private failed = false;
  private queue: Task[] = [];
  private current: Task | null = null;
  private skill = -1;
  private multipv = -1;
  private cur = {
    cp: null as number | null,
    mate: null as number | null,
    pv: [] as string[],
    depth: 0,
    lines: [] as PVLine[],
  };

  constructor() {
    try {
      const url = new URL(ENGINE_FILE, document.baseURI).href;
      this.worker = new Worker(url);
      this.worker.onmessage = (ev) => this.onLine(String(ev.data));
      this.worker.onerror = () => {
        this.failed = true;
        this.flush();
      };
      this.worker.postMessage('uci');
    } catch {
      this.failed = true;
    }
  }

  get isFailed() {
    return this.failed;
  }

  private flush() {
    for (const t of this.queue) t.resolve(null);
    this.queue = [];
    if (this.current) {
      this.current.resolve(null);
      this.current = null;
    }
  }

  private snapshot(bestMove: string | null): EvalResult {
    const lines: PVLine[] = [];
    for (const l of this.cur.lines) {
      if (l) lines.push({ cp: l.cp, mate: l.mate, pv: l.pv.slice() });
    }
    return {
      cp: this.cur.cp,
      mate: this.cur.mate,
      bestMove,
      pv: this.cur.pv.slice(),
      depth: this.cur.depth,
      lines,
    };
  }

  private onLine(line: string) {
    if (line === 'uciok') {
      // Sent once: clearing the hash before every search would throw away work shared between nearby positions.
      this.worker?.postMessage('ucinewgame');
      this.worker?.postMessage('isready');
      return;
    }
    if (line === 'readyok') {
      this.ready = true;
      this.runNext();
      return;
    }
    if (line.startsWith('info') && this.current) {
      if (line.includes('lowerbound') || line.includes('upperbound')) return;
      const mp = /multipv (\d+)/.exec(line);
      const idx = mp ? Number(mp[1]) - 1 : 0;
      if (idx < 0 || idx > 7) return;
      const sc = /score (cp|mate) (-?\d+)/.exec(line);
      const dm = /\bdepth (\d+)/.exec(line);
      const pm = /\bpv (.+)$/.exec(line);
      if (!sc && !pm && !dm) return;
      const entry: PVLine = this.cur.lines[idx] ?? { cp: null, mate: null, pv: [] };
      if (sc) {
        if (sc[1] === 'cp') {
          entry.cp = Number(sc[2]);
          entry.mate = null;
        } else {
          entry.mate = Number(sc[2]);
          entry.cp = null;
        }
      }
      if (pm) entry.pv = pm[1].trim().split(/\s+/);
      this.cur.lines[idx] = entry;
      if (idx === 0) {
        this.cur.cp = entry.cp;
        this.cur.mate = entry.mate;
        if (pm) this.cur.pv = entry.pv;
        if (dm) this.cur.depth = Number(dm[1]);
      }
      return;
    }
    if (line.startsWith('bestmove')) {
      const task = this.current;
      this.current = null;
      if (!task) return;
      if (task.signal && task.abortListener) task.signal.removeEventListener('abort', task.abortListener);
      const bm = line.split(/\s+/)[1];
      if (task.cancelled || !bm || bm === '(none)') task.resolve(null);
      else task.resolve(this.snapshot(bm));
      this.runNext();
    }
  }

  private runNext() {
    if (!this.ready || this.current || this.failed || !this.worker) return;
    while (this.queue.length) {
      const task = this.queue.shift()!;
      if (task.cancelled || task.signal?.aborted) {
        task.resolve(null);
        continue;
      }
      this.current = task;
      this.cur = { cp: null, mate: null, pv: [], depth: 0, lines: [] };
      if (task.signal) {
        task.abortListener = () => {
          task.cancelled = true;
          if (this.current === task) this.worker?.postMessage('stop');
        };
        task.signal.addEventListener('abort', task.abortListener, { once: true });
      }
      if (this.skill !== task.skill) {
        this.worker.postMessage(`setoption name Skill Level value ${task.skill}`);
        this.skill = task.skill;
      }
      if (this.multipv !== task.multipv) {
        this.worker.postMessage(`setoption name MultiPV value ${task.multipv}`);
        this.multipv = task.multipv;
      }
      this.worker.postMessage(`position fen ${task.fen}`);
      this.worker.postMessage(task.go);
      return;
    }
  }

  /** Queue a search. Resolves with null if the request was cancelled or the engine failed. */
  go(fen: string, opts: { go: string; skill?: number; multipv?: number; signal?: AbortSignal }): Promise<EvalResult | null> {
    if (this.failed || !this.worker) return Promise.resolve(null);
    return new Promise((resolve) => {
      if (opts.signal?.aborted) {
        resolve(null);
        return;
      }
      const task: Task = {
        fen,
        go: opts.go,
        skill: opts.skill ?? 20,
        multipv: opts.multipv ?? 1,
        signal: opts.signal,
        cancelled: false,
        resolve,
      };
      this.queue.push(task);
      this.runNext();
    });
  }
}

let coachSingleton: Engine | null = null;
let botSingleton: Engine | null = null;

/** Engine used for coach analysis (always full strength). */
export function coachEngine(): Engine {
  if (!coachSingleton) coachSingleton = new Engine();
  return coachSingleton;
}

/** Engine used for bot opponents (skill level varies). */
export function botEngine(): Engine {
  if (!botSingleton) botSingleton = new Engine();
  return botSingleton;
}

/** Analyze a position for the coach (top 2 moves, so we can detect "only move" situations). */
export function analyzePosition(fen: string, movetime: number, signal?: AbortSignal): Promise<EvalResult | null> {
  return coachEngine().go(fen, { go: `go movetime ${movetime}`, skill: 20, multipv: 2, signal });
}
