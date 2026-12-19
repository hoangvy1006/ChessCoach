// Evaluate famous PGNs with the real Stockfish WASM build and the app's review logic
// (Chess.com-style expected-points classification).
// Usage:
//   npx esbuild scripts/eval-pgn.ts --bundle --platform=node --format=esm --external:stockfish --outfile=scripts/.eval-run.mjs
//   node scripts/.eval-run.mjs [movetimeMs=300]
// Engine results are cached in the system temp folder so threshold tweaks can be re-checked quickly.
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Chess, type Move } from 'chess.js';
import { reviewGame, evalToWhiteCp, MATE_BASE, VERDICT_META } from '../src/lib/coach.ts';
import type { EvalResult, PVLine, Verdict, VerdictCounts } from '../src/lib/types.ts';

const require = createRequire(import.meta.url);

const GAMES: { id: string; name: string; pgn: string; expect: string; color: 'w' | 'b' }[] = [
  {
    id: 'scholars',
    name: "Scholar's mate (mini, không có nước xuất sắc)",
    pgn: '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7#',
    expect: '0 Brilliant, 0 Great',
    color: 'w',
  },
  {
    id: 'opera',
    name: 'Opera Game — Morphy 1858',
    pgn: '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8#',
    expect: 'Brilliant: 16.Qb8+ (10.Nxb5 thí Mã cũng được tính)',
    color: 'w',
  },
  {
    id: 'immortal',
    name: 'Immortal Game — Anderssen vs Kieseritzky 1851',
    pgn: '1. e4 e5 2. f4 exf4 3. Bc4 Qh4+ 4. Kf1 b5 5. Bxb5 Nf6 6. Nf3 Qh6 7. d3 Nh5 8. Nh4 Qg5 9. Nf5 c6 10. g4 Nf6 11. Rg1 cxb5 12. h4 Qg6 13. h5 Qg5 14. Qf3 Ng8 15. Bxf4 Qf6 16. Nc3 Bc5 17. Nd5 Qxb2 18. Bd6 Bxg1 19. e5 Qxa1+ 20. Ke2 Na6 21. Nxg7+ Kd8 22. Qf6+ Nxf6 23. Be7#',
    expect: 'Không Brilliant theo luật chess.com: trước 22.Qf6+ Trắng đã thắng áp đảo (nước khác cũng chiếu hết)',
    color: 'w',
  },
  {
    id: 'evergreen',
    name: 'Evergreen Game — Anderssen vs Dufresne 1852',
    pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Ba5 6. d4 exd4 7. O-O d3 8. Qb3 Qf6 9. e5 Qg6 10. Re1 Nge7 11. Ba3 b5 12. Qxb5 Rb8 13. Qa4 Bb6 14. Nbd2 Bb7 15. Ne4 Qf5 16. Bxd3 Qh5 17. Nf6+ gxf6 18. exf6 Rg8 19. Rad1 Qxf3 20. Rxe7+ Nxe7 21. Qxd7+ Kxd7 22. Bf5+ Ke8 23. Bd7+ Kf8 24. Bxe7#',
    expect: 'Brilliant: 21.Qxd7+; 20.Rxe7+ ít nhất Great (không phải hy sinh theo SEE vì Tượng a3 ăn lại)',
    color: 'w',
  },
  {
    id: 'rotlewi',
    name: 'Rotlewi vs Rubinstein 1907',
    pgn: '1. d4 d5 2. Nf3 e6 3. e3 c5 4. c4 Nc6 5. Nc3 Nf6 6. dxc5 Bxc5 7. a3 a6 8. b4 Bd6 9. Bb2 O-O 10. Qd2 Qe7 11. Bd3 dxc4 12. Bxc4 b5 13. Bd3 Rd8 14. Qe2 Bb7 15. O-O Ne5 16. Nxe5 Bxe5 17. f4 Bc7 18. e4 Rac8 19. e5 Bb6+ 20. Kh1 Ng4 21. Be4 Qh4 22. g3 Rxc3 23. gxh4 Rd2 24. Qxd2 Bxe4+ 25. Qg2 Rh3#',
    expect: 'Brilliant: 22...Rxc3, 23...Rd2',
    color: 'b',
  },
  {
    id: 'byrne-fischer',
    name: 'Game of the Century — Byrne vs Fischer 1956',
    pgn: '1. Nf3 Nf6 2. c4 g6 3. Nc3 Bg7 4. d4 O-O 5. Bf4 d5 6. Qb3 dxc4 7. Qxc4 c6 8. e4 Nbd7 9. Rd1 Nb6 10. Qc5 Bg4 11. Bg5 Na4 12. Qa3 Nxc3 13. bxc3 Nxe4 14. Bxe7 Qb6 15. Bc4 Nxc3 16. Bc5 Rfe8+ 17. Kf1 Be6 18. Bxb6 Bxc4+ 19. Kg1 Ne2+ 20. Kf1 Nxd4+ 21. Kg1 Ne2+ 22. Kf1 Nc3+ 23. Kg1 axb6 24. Qb4 Ra4 25. Qxb6 Nxd1 26. h3 Rxa2 27. Kh2 Nxf2 28. Re1 Rxe1 29. Qd8+ Bf8 30. Nxe1 Bd5 31. Nf3 Ne4 32. Qb8 b5 33. h4 h5 34. Ne5 Kg7 35. Kg1 Bc5+ 36. Kf1 Ng3+ 37. Ke1 Bb4+ 38. Kd1 Bb3+ 39. Kc1 Ne2+ 40. Kb1 Nc3+ 41. Kc1 Rc2#',
    expect: 'Brilliant: 11...Na4, 17...Be6 (15...Nxc3 thí Mã, các nước "cối xay gió" là Great)',
    color: 'b',
  },
  {
    id: 'lasker-thomas',
    name: 'Lasker vs Thomas 1912 (khai cuộc bị bỏ ngỏ)',
    pgn: '1. d4 e6 2. Nf3 f5 3. Nc3 Nf6 4. Bg5 Be7 5. Bxf6 Bxf6 6. e4 fxe4 7. Nxe4 b6 8. Ne5 O-O 9. Bd3 Bb7 10. Qh5 Qe7 11. Qxh7+ Kxh7 12. Nxf6+ Kh6 13. Neg4+ Kg5 14. h4+ Kf4 15. g3+ Kf3 16. Be2+ Kg2 17. Rh2+ Kg1 18. Kd2#',
    expect: 'Brilliant: 11.Qxh7+',
    color: 'w',
  },
  {
    id: 'fischer-spassky-g6',
    name: 'Fischer vs Spassky 1972, Game 6 (thế trận, không có nước xuất sắc)',
    pgn: '1. c4 e6 2. Nf3 d5 3. d4 Nf6 4. Nc3 Be7 5. Bg5 O-O 6. e3 h6 7. Bh4 b6 8. cxd5 Nxd5 9. Bxe7 Qxe7 10. Nxd5 exd5 11. Rc1 Be6 12. Qa4 c5 13. Qa3 Rc8 14. Bb5 a6 15. dxc5 bxc5 16. O-O Ra7 17. Be2 Nd7 18. Nd4 Qf8 19. Nxe6 fxe6 20. e4 d4 21. f4 Qe7 22. e5 Rb8 23. Bc4 Kh8 24. Qh3 Nf8 25. b3 a5 26. f5 exf5 27. Rxf5 Nh7 28. Rcf1 Qd8 29. Qg3 Re7 30. h4 Rbb7 31. e6 Rbc7 32. Qe5 Qe8 33. a4 Qd8 34. R1f2 Qe8 35. R2f3 Qd8 36. Bd3 Qe8 37. Qe4 Nf6 38. Rxf6 gxf6 39. Rxf6 Kg8 40. Bc4 Kh8 41. Qf4',
    expect: 'Không có !! (18.Nd4 thí Mã lấy tốt vẫn bị tính theo định nghĩa thí quân)',
    color: 'w',
  },
];

type Task = { fen: string; movetime: number; resolve: (r: EvalResult) => void };

class SfEngine {
  private sf: any;
  private queue: Task[] = [];
  private cur: Task | null = null;
  private ready = false;
  private started = false;
  private curLines: PVLine[] = [];
  private curPrimary: PVLine = { cp: null, mate: null, pv: [] };
  private curDepth = 0;

  constructor() {
    const factory = require('stockfish');
    this.sf = factory('lite-single');
    this.sf.listener = (line: string) => this.onLine(line);
    this.sf.processCommand('uci');
  }

  private send(cmd: string) {
    // Sending inside the engine's listener callback merges output lines in the Node wrapper, so defer it.
    setImmediate(() => this.sf.processCommand(cmd));
  }

  private onLine(line: string) {
    if (line === 'uciok') {
      this.send('isready');
      return;
    }
    if (line === 'readyok') {
      this.ready = true;
      setImmediate(() => this.runNext());
      return;
    }
    if (line.startsWith('info') && this.cur) {
      if (line.includes('lowerbound') || line.includes('upperbound')) return;
      const mp = /multipv (\d+)/.exec(line);
      const idx = mp ? Number(mp[1]) - 1 : 0;
      if (idx < 0 || idx > 3) return;
      const sc = /score (cp|mate) (-?\d+)/.exec(line);
      const dm = /\bdepth (\d+)/.exec(line);
      const pm = /\bpv (.+)$/.exec(line);
      if (!sc && !pm && !dm) return;
      const entry: PVLine = this.curLines[idx] ?? { cp: null, mate: null, pv: [] };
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
      this.curLines[idx] = entry;
      if (idx === 0) {
        this.curPrimary = entry;
        if (dm) this.curDepth = Number(dm[1]);
      }
      return;
    }
    if (line.startsWith('bestmove')) {
      const task = this.cur;
      this.cur = null;
      if (!task) return;
      const bm = line.split(/\s+/)[1];
      task.resolve({
        cp: this.curPrimary.cp,
        mate: this.curPrimary.mate,
        bestMove: !bm || bm === '(none)' ? null : bm,
        pv: this.curPrimary.pv.slice(),
        depth: this.curDepth,
        lines: this.curLines.filter(Boolean).map((l) => ({ ...l, pv: l.pv.slice() })),
      });
      setImmediate(() => this.runNext());
    }
  }

  private runNext() {
    if (!this.ready || this.cur) return;
    const task = this.queue.shift();
    if (!task) return;
    this.cur = task;
    this.curLines = [];
    this.curPrimary = { cp: null, mate: null, pv: [] };
    this.curDepth = 0;
    if (!this.started) {
      this.sf.processCommand('setoption name Skill Level value 20');
      this.sf.processCommand('setoption name MultiPV value 2');
      this.sf.processCommand('ucinewgame');
      this.started = true;
    }
    this.sf.processCommand(`position fen ${task.fen}`);
    this.sf.processCommand(`go movetime ${task.movetime}`);
  }


  analyze(fen: string, movetime: number): Promise<EvalResult> {
    return new Promise((resolve) => {
      this.queue.push({ fen, movetime, resolve });
      this.runNext();
    });
  }

  close() {
    try {
      this.sf.terminate();
    } catch {
      /* ignore */
    }
  }
}

function terminalEval(c: Chess): EvalResult {
  return { cp: c.isCheckmate() ? -3 * MATE_BASE : 0, mate: null, bestMove: null, pv: [], depth: 0, lines: [] };
}

function lineCp(l: PVLine): number | null {
  if (l.mate !== null) {
    const sign = l.mate > 0 ? 1 : -1;
    return sign * (MATE_BASE - Math.min(Math.abs(l.mate), 60) * 10);
  }
  return l.cp;
}

const ORDER: Verdict[] = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder', 'forced'];
const movetime = Number(process.argv[2] ?? 300);
const cacheDir = join(tmpdir(), 'coach-co-eval');
if (!existsSync(cacheDir)) mkdirSync(cacheDir, { recursive: true });

const engine = new SfEngine();
let totalFlagged = 0;

for (const game of GAMES) {
  const chess = new Chess();
  try {
    chess.loadPgn(game.pgn);
  } catch (e) {
    console.log(`\n### ${game.name}: PGN INVALID — ${(e as Error).message}`);
    continue;
  }
  const moves = chess.history({ verbose: true }) as Move[];
  const replay = new Chess();
  const positions: string[] = [replay.fen()];
  for (const m of moves) {
    replay.move({ from: m.from, to: m.to, promotion: m.promotion });
    positions.push(replay.fen());
  }

  const cacheFile = join(cacheDir, movetime === 300 ? `${game.id}.json` : `${game.id}-${movetime}.json`);
  let evals: EvalResult[];
  if (existsSync(cacheFile)) {
    evals = JSON.parse(readFileSync(cacheFile, 'utf8'));
  } else {
    evals = [];
    for (let i = 0; i < positions.length; i++) {
      const c = new Chess(positions[i]);
      if (c.isGameOver()) evals.push(terminalEval(c));
      else evals.push(await engine.analyze(positions[i], movetime));
    }
    writeFileSync(cacheFile, JSON.stringify(evals));
  }

  const { analyses, summary } = reviewGame(moves, positions, evals, game.color);
  const counts: VerdictCounts = summary.counts[game.color];
  const byPly = new Map(analyses.map((a) => [a.ply, a]));

  console.log(`\n### ${game.name}`);
  console.log(`    Kỳ vọng: ${game.expect}`);
  for (let i = 0; i < moves.length; i++) {
    const a = byPly.get(i + 1);
    const eb = evals[i];
    const ea = evals[i + 1];
    const mover = moves[i].color;
    const sign = mover === 'w' ? 1 : -1;
    const before = evalToWhiteCp(eb, mover) * sign;
    const after = evalToWhiteCp(ea, mover === 'w' ? 'b' : 'w') * sign;
    const lines = eb.lines ?? [];
    const gap = lines.length >= 2 && lineCp(lines[0]) !== null && lineCp(lines[1]) !== null ? (lineCp(lines[0]) as number) - (lineCp(lines[1]) as number) : NaN;
    const best = a && a.bestUci === a.uci ? 'BEST' : '    ';
    const verdict = a ? VERDICT_META[a.verdict].label.padEnd(10) : '?'.padEnd(10);
    const flag = a && (a.verdict === 'brilliant' || a.verdict === 'great') ? ' <<<' : '';
    const num = Math.ceil((i + 1) / 2);
    const moveTxt = (mover === 'w' ? `${num}. ` : '   ... ') + moves[i].san;
    const s2 = lines.length >= 2 ? lineCp(lines[1]) : null;
    const eff = (s: number | null) => (s === null ? null : Math.abs(s) >= 9000 ? (s > 0 ? 1500 : -1500) : s);
    const wp = (s: number) => 100 / (1 + Math.exp(-0.00368208 * Math.max(-1000, Math.min(1000, s))));
    const wg = s2 !== null && eff(s2) !== null && eff(lineCp(lines[0])) !== null ? Math.round(wp(eff(lineCp(lines[0])) as number) - wp(eff(s2) as number)) : NaN;
    const inCheck = new Chess(positions[i]).inCheck() ? 'chk' : '   ';
    const recap = moves[i].captured && i > 0 && moves[i - 1].to === moves[i].to ? 'rc' : '  ';
    console.log(
      `${moveTxt.padEnd(12)} ${verdict} loss=${String(a?.loss ?? 0).padStart(5)} gap=${Number.isNaN(gap) ? '  ?  ' : String(Math.round(gap)).padStart(5)} wg=${Number.isNaN(wg) ? ' ?' : String(wg).padStart(3)} s2=${s2 === null ? '  ?' : String(Math.round(s2)).padStart(6)} ${best} ${inCheck} ${recap} before=${String(Math.round(before)).padStart(6)} after=${String(Math.round(after)).padStart(6)} sac=${a?.tags.includes('sacrifice') ? 'Y' : '.'}${flag}`,
    );
  }
  // Sacrifice diagnostics for flagged moves.
  const matPts = (fen: string) => {
    const w: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };
    let s = 0;
    for (const row of new Chess(fen).board()) for (const p of row) if (p && p.type !== 'k') s += p.color === 'w' ? w[p.type] : -w[p.type];
    return s;
  };
  for (let i = 0; i < moves.length; i++) {
    const a = byPly.get(i + 1);
    if (!a || !(a.verdict === 'brilliant' || a.verdict === 'great') || !a.tags.includes('sacrifice')) continue;
    const sign = moves[i].color === 'w' ? 1 : -1;
    const beforeM = matPts(positions[i]) * sign;
    const g = new Chess(positions[i + 1]);
    const notes: string[] = [];
    const br = evals[i + 1].bestMove;
    for (const r of g.moves({ verbose: true }) as Move[]) {
      if (!r.captured) continue;
      g.move({ from: r.from, to: r.to, promotion: r.promotion });
      const d = beforeM - matPts(g.fen()) * sign;
      g.undo();
      const uci = r.from + r.to + (r.promotion ?? '');
      if (r.to === moves[i].to || uci === br) notes.push(`${uci === br ? 'BESTREPLY ' : ''}${r.san}(dest=${r.to === moves[i].to ? 'Y' : 'n'},delta=${d})`);
    }
    console.log(`      sac-detail #${i + 1} ${moves[i].san}: ${notes.join(' ') || '(none)'}`);
  }
  console.log(
    `    Kết quả: ${ORDER.filter((v) => counts[v]).map((v) => `${VERDICT_META[v].label} ${counts[v]}`).join(', ')}`,
  );
  const flagged = analyses
    .filter((a) => a.verdict === 'brilliant' || a.verdict === 'great')
    .map((a) => `${a.color === 'w' ? Math.ceil(a.ply / 2) + '.' : Math.ceil(a.ply / 2) + '...'}${a.san}(${VERDICT_META[a.verdict].label})`);
  console.log(`    Được đánh dấu: ${flagged.length ? flagged.join(' ') : '(không có)'}`);
  totalFlagged += flagged.length;
}

engine.close();
console.log(`\nTổng số nước Brilliant/Great: ${totalFlagged}`);
process.exit(0);
