// Measure the bot levels with the real Stockfish WASM build: neighbouring levels play short matches,
// and a full-strength "judge" engine grades every move with the app's Chess.com-style review.
// Usage:
//   npm run eval:levels -- [gamesPerPair=6] ['<levels JSON>']   neighbouring levels play matches
//   npm run eval:levels -- quality ['<levels JSON>']             quick move-quality check on fixed positions
// A levels JSON (an array shaped like BOT_LEVELS) lets you try candidate settings without editing the app.
import { createRequire } from 'node:module';
import { Chess, type Move } from 'chess.js';
import { BOT_LEVELS, type BotLevel } from '../src/lib/engine.ts';
import { analyzeMove, evalToWhiteCp } from '../src/lib/coach.ts';
import type { EvalResult, PVLine, Verdict } from '../src/lib/types.ts';

const require = createRequire(import.meta.url);
const QUALITY = process.argv[2] === 'quality';
const GAMES_PER_PAIR = QUALITY ? 0 : Number(process.argv[2] ?? 6);
const LEVELS: BotLevel[] = process.argv[3] ? JSON.parse(process.argv[3]) : BOT_LEVELS;
const JUDGE_MS = 120;
const MAX_PLIES = 140;

/** Minimal promise wrapper around one Stockfish instance (Node build). */
class Sf {
  private sf: any;
  private ready: Promise<void>;
  private onReady!: () => void;
  private pending: ((r: EvalResult) => void) | null = null;
  private lines: PVLine[] = [];
  private depth = 0;
  private skill = -1;
  private multipv = -1;

  constructor() {
    this.ready = new Promise((r) => (this.onReady = r));
    this.sf = require('stockfish')('lite-single');
    this.sf.listener = (line: string) => this.onLine(line);
    this.sf.processCommand('uci');
  }

  private onLine(line: string) {
    if (line === 'uciok') setImmediate(() => this.sf.processCommand('isready'));
    else if (line === 'readyok') this.onReady();
    else if (line.startsWith('info') && this.pending) {
      if (line.includes('lowerbound') || line.includes('upperbound')) return;
      const idx = Number(/multipv (\d+)/.exec(line)?.[1] ?? 1) - 1;
      const sc = /score (cp|mate) (-?\d+)/.exec(line);
      const pv = /\bpv (.+)$/.exec(line);
      const d = /\bdepth (\d+)/.exec(line);
      if (!sc) return;
      this.lines[idx] = {
        cp: sc[1] === 'cp' ? Number(sc[2]) : null,
        mate: sc[1] === 'mate' ? Number(sc[2]) : null,
        pv: pv ? pv[1].trim().split(/\s+/) : (this.lines[idx]?.pv ?? []),
      };
      if (idx === 0 && d) this.depth = Number(d[1]);
    } else if (line.startsWith('bestmove') && this.pending) {
      const done = this.pending;
      this.pending = null;
      const bm = line.split(/\s+/)[1];
      const l0 = this.lines[0] ?? { cp: 0, mate: null, pv: [] };
      done({ cp: l0.cp, mate: l0.mate, bestMove: !bm || bm === '(none)' ? null : bm, pv: l0.pv, depth: this.depth, lines: this.lines.filter(Boolean) });
    }
  }

  async go(fen: string, go: string, skill: number, multipv: number, clearHash = false): Promise<EvalResult> {
    await this.ready;
    return new Promise((resolve) => {
      this.pending = resolve;
      this.lines = [];
      this.depth = 0;
      setImmediate(() => {
        if (skill !== this.skill) this.sf.processCommand(`setoption name Skill Level value ${(this.skill = skill)}`);
        if (multipv !== this.multipv) this.sf.processCommand(`setoption name MultiPV value ${(this.multipv = multipv)}`);
        if (clearHash) this.sf.processCommand('setoption name Clear Hash');
        this.sf.processCommand(`position fen ${fen}`);
        this.sf.processCommand(go);
      });
    });
  }
}

// The stockfish Node wrapper can only start one engine per process, so the bot and the judge share it
// (Skill Level and MultiPV are set before every search).
const bot = new Sf();
const judge = bot;
const judgeCache = new Map<string, EvalResult>();

async function judgeEval(fen: string): Promise<EvalResult> {
  const hit = judgeCache.get(fen);
  if (hit) return hit;
  const c = new Chess(fen);
  let r: EvalResult;
  if (c.isGameOver()) r = { cp: c.isCheckmate() ? -30000 : 0, mate: null, bestMove: null, pv: [], depth: 0, lines: [] };
  else r = await judge.go(fen, `go movetime ${JUDGE_MS}`, 20, 2);
  judgeCache.set(fen, r);
  return r;
}

/** Same move choice as PlayPage.botMove. */
async function botMove(fen: string, level: BotLevel): Promise<string> {
  const legal = new Chess(fen).moves({ verbose: true }) as Move[];
  const random = () => {
    const m = legal[Math.floor(Math.random() * legal.length)];
    return m.from + m.to + (m.promotion ?? '');
  };
  if (level.random > 0 && Math.random() < level.random) return random();
  // Clear the hash so the bot cannot reuse the judge's full-strength analysis of this position.
  const r = await bot.go(fen, level.go, level.skill, 1, true);
  return r.bestMove ?? random();
}

type Stats = { moves: number; acc: number; epLoss: number; verdicts: Partial<Record<Verdict, number>>; thinkMs: number };
const stats = new Map<number, Stats>();
const stat = (id: number) => {
  if (!stats.has(id)) stats.set(id, { moves: 0, acc: 0, epLoss: 0, verdicts: {}, thinkMs: 0 });
  return stats.get(id)!;
};

const OPENINGS = ['', 'e2e4 c7c5', 'd2d4 d7d5 c2c4', 'e2e4 e7e5 g1f3 b8c6', 'c2c4 e7e5', 'd2d4 g8f6 c2c4 e7e6'];

async function playGame(white: BotLevel, black: BotLevel, opening: string): Promise<'w' | 'b' | 'd'> {
  const c = new Chess();
  for (const u of opening.split(' ').filter(Boolean)) c.move({ from: u.slice(0, 2), to: u.slice(2, 4) });
  let lopsided = 0;
  while (!c.isGameOver() && c.history().length < MAX_PLIES) {
    const fen = c.fen();
    const level = c.turn() === 'w' ? white : black;
    const t0 = Date.now();
    const uci = await botMove(fen, level);
    const s = stat(level.id);
    s.thinkMs += Date.now() - t0;
    const move = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: (uci[4] as 'q') || undefined });
    const eb = await judgeEval(fen);
    const ea = await judgeEval(c.fen());
    const a = analyzeMove({ ply: c.history().length, move, fenBefore: fen, fenAfter: c.fen(), evalBefore: eb, evalAfter: ea, isBook: false, onlyMove: false, openingName: null });
    s.moves++;
    s.acc += a.accuracy;
    s.verdicts[a.verdict] = (s.verdicts[a.verdict] ?? 0) + 1;
    // Adjudicate clearly decided games to save time (judge eval >= 7 pawns for 6 plies in a row).
    const w = evalToWhiteCp(ea, c.turn());
    lopsided = Math.abs(w) >= 700 ? lopsided + 1 : 0;
    if (lopsided >= 6) return w > 0 ? 'w' : 'b';
  }
  if (c.isCheckmate()) return c.turn() === 'w' ? 'b' : 'w';
  if (!c.isGameOver()) {
    const w = evalToWhiteCp(await judgeEval(c.fen()), c.turn());
    if (Math.abs(w) >= 300) return w > 0 ? 'w' : 'b';
  }
  return 'd';
}

async function runMatches() {
  console.log(`Cấp độ: ${LEVELS.map((l) => `${l.id}=${l.name}`).join(', ')} · ${GAMES_PER_PAIR} ván mỗi cặp\n`);
  for (let i = 0; i + 1 < LEVELS.length; i++) {
    const lo = LEVELS[i];
    const hi = LEVELS[i + 1];
    let hiScore = 0;
    const results: string[] = [];
    for (let g = 0; g < GAMES_PER_PAIR; g++) {
      const opening = OPENINGS[Math.floor(g / 2) % OPENINGS.length];
      const hiWhite = g % 2 === 0;
      const r = await playGame(hiWhite ? hi : lo, hiWhite ? lo : hi, opening);
      const hiWon = (r === 'w' && hiWhite) || (r === 'b' && !hiWhite);
      const pts = r === 'd' ? 0.5 : hiWon ? 1 : 0;
      hiScore += pts;
      results.push(pts === 1 ? '1' : pts === 0 ? '0' : '½');
    }
    const p = Math.min(0.99, Math.max(0.01, hiScore / GAMES_PER_PAIR));
    const elo = Math.round(-400 * Math.log10(1 / p - 1));
    console.log(`${hi.name} vs ${lo.name}: ${hiScore}/${GAMES_PER_PAIR} [${results.join(' ')}] → chênh ≈ ${elo > 0 ? '+' : ''}${elo} Elo`);
  }
}

/** Positions from short games of a mid-strength player, kept only while the game is still open. */
async function samplePositions(count: number): Promise<string[]> {
  const sampler: BotLevel = { id: -1, name: 'sampler', elo: '', skill: 8, go: 'go movetime 60', random: 0.05, desc: '' };
  const out: string[] = [];
  for (let g = 0; out.length < count; g++) {
    const c = new Chess();
    for (const u of OPENINGS[g % OPENINGS.length].split(' ').filter(Boolean)) c.move({ from: u.slice(0, 2), to: u.slice(2, 4) });
    while (!c.isGameOver() && c.history().length < 70 && out.length < count) {
      const fen = c.fen();
      if (c.history().length >= 8 && g % 3 === c.history().length % 3) {
        if (Math.abs(evalToWhiteCp(await judgeEval(fen), c.turn())) < 400) out.push(fen);
      }
      const uci = await botMove(fen, sampler);
      c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: (uci[4] as 'q') || undefined });
    }
  }
  return out;
}

async function runQuality() {
  const positions = await samplePositions(160);
  console.log(`Đo nhanh trên ${positions.length} thế cờ cố định (mỗi thế 2 lần)\n`);
  for (const level of LEVELS) {
    const s = stat(level.id);
    for (let pass = 0; pass < 2; pass++) {
      for (const fen of positions) {
        const c = new Chess(fen);
        const t0 = Date.now();
        const uci = await botMove(fen, level);
        s.thinkMs += Date.now() - t0;
        const move = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: (uci[4] as 'q') || undefined });
        const a = analyzeMove({ ply: 1, move, fenBefore: fen, fenAfter: c.fen(), evalBefore: await judgeEval(fen), evalAfter: await judgeEval(c.fen()), isBook: false, onlyMove: false, openingName: null });
        s.moves++;
        s.acc += a.accuracy;
        s.verdicts[a.verdict] = (s.verdicts[a.verdict] ?? 0) + 1;
      }
    }
    printStats(level);
  }
}

function printStats(l: BotLevel) {
  const s = stats.get(l.id);
  if (!s || !s.moves) return;
  const v = s.verdicts;
  const pct = (n = 0) => `${((n / s.moves) * 100).toFixed(1)}%`;
  console.log(
    `${String(l.id)} ${l.name.padEnd(13)} ${l.elo.padEnd(8)} nước=${String(s.moves).padStart(4)} chính xác=${(s.acc / s.moves).toFixed(1).padStart(5)}%` +
      ` blunder=${pct(v.blunder)} mistake=${pct(v.mistake)} inacc=${pct(v.inaccuracy)} best=${pct((v.best ?? 0) + (v.great ?? 0) + (v.brilliant ?? 0))} nghĩ=${Math.round(s.thinkMs / s.moves)}ms`,
  );
}

const started = Date.now();
if (QUALITY) {
  await runQuality();
} else {
  await runMatches();
  console.log('\nChất lượng nước đi theo cấp (trọng tài Stockfish đầy đủ sức mạnh):');
  for (const l of LEVELS) printStats(l);
}
console.log(`\nThời gian chạy: ${Math.round((Date.now() - started) / 1000)}s`);
process.exit(0);
