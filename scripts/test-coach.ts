// Unit tests for the coach logic, storage normalization and speech helpers.
// Run with: npm test  (bundles this file with esbuild, then runs it with Node)
import { Chess, type Move } from 'chess.js';
import {
  analyzeMove,
  evalToWhiteCp,
  formatScore,
  isBookSequence,
  isMateScore,
  mateIn,
  materialInfo,
  materialPoints,
  phaseOf,
  viSan,
  winPercent,
  type MoveInput,
} from '../src/lib/coach.ts';
import { moodForVerdict, summarySpeech } from '../src/lib/coachSpeech.ts';
import { normalizeProgress } from '../src/lib/storage.ts';
import { LESSONS } from '../src/data/lessons.ts';
import type { EvalResult, ReviewSummary, Verdict } from '../src/lib/types.ts';

let passed = 0;
let failed = 0;

function ok(name: string, cond: boolean, detail?: unknown) {
  if (cond) {
    passed++;
  } else {
    failed++;
    console.error(`FAIL ${name}${detail !== undefined ? ` -> ${JSON.stringify(detail)}` : ''}`);
  }
}

function eq<T>(name: string, actual: T, expected: T) {
  ok(name, actual === expected, { actual, expected });
}

function notOk(name: string, cond: boolean, detail?: unknown) {
  ok(name, !cond, detail);
}

function ev(partial: Partial<EvalResult>): EvalResult {
  return { cp: null, mate: null, bestMove: null, pv: [], depth: 20, lines: [], ...partial };
}

function input(
  fenBefore: string,
  san: string,
  evalBefore: EvalResult,
  evalAfter: EvalResult,
  extra: Partial<MoveInput> = {},
): MoveInput {
  const g = new Chess(fenBefore);
  const move = g.move(san) as Move;
  return {
    ply: 10,
    move,
    fenBefore,
    fenAfter: g.fen(),
    evalBefore,
    evalAfter,
    isBook: false,
    onlyMove: false,
    openingName: null,
    ...extra,
  };
}

// ---------- score helpers ----------
eq('formatScore zero', formatScore(0), '0.0');
eq('formatScore +1.2', formatScore(120), '+1.2');
eq('formatScore -0.5', formatScore(-50), '-0.5');
eq('formatScore white mate in 3', formatScore(evalToWhiteCp(ev({ mate: 3 }), 'w')), 'M3');
eq('formatScore black mate in 2', formatScore(evalToWhiteCp(ev({ mate: -2 }), 'w')), '-M2');
eq('evalToWhiteCp flips for black', evalToWhiteCp(ev({ cp: 80 }), 'b'), -80);
ok('isMateScore true for mate', isMateScore(evalToWhiteCp(ev({ mate: 1 }), 'w')));
ok('isMateScore false for cp', !isMateScore(500));
eq('mateIn', mateIn(evalToWhiteCp(ev({ mate: 4 }), 'w')), 4);
ok('winPercent 0cp is 50', Math.abs(winPercent(0) - 50) < 1e-9, winPercent(0));
ok('winPercent monotonic', winPercent(300) > winPercent(0) && winPercent(0) > winPercent(-300));
ok('winPercent > 90 at +1000', winPercent(1000) > 90, winPercent(1000));

// ---------- Vietnamese SAN ----------
eq('viSan knight', viSan('Nf3'), 'Mf3');
eq('viSan queen capture check', viSan('Qxf7+'), 'Hxf7+');
eq('viSan castle', viSan('O-O'), 'O-O');
eq('viSan promotion', viSan('e8=Q'), 'e8=H');
eq('viSan empty', viSan(''), '');

// ---------- board helpers ----------
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
eq('phaseOf opening', phaseOf(START, 4), 'opening');
eq('phaseOf middlegame', phaseOf(START, 24), 'middlegame');
eq('materialInfo queens', materialInfo(START).queens, 2);
eq('materialPoints start', materialPoints(START), 0);
eq('materialPoints white up a rook', materialPoints('4k3/8/8/8/8/8/8/R3K3 w - - 0 1'), 5);
notOk('isBookSequence unknown', isBookSequence(['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#']));

// ---------- verdicts ----------
{
  // Our lesson puzzle: 1.Qd8! Rxd8 2.Rxd8# — a queen sacrifice (brilliant).
  const fen = '5rk1/5ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1';
  const before = ev({
    mate: 2,
    bestMove: 'd2d8',
    pv: ['d2d8', 'f8d8', 'd1d8'],
    lines: [
      { cp: null, mate: 2, pv: ['d2d8', 'f8d8', 'd1d8'] },
      { cp: 400, mate: null, pv: ['d2d4'] },
    ],
  });
  const after = ev({ mate: -1, bestMove: 'f8d8', pv: ['f8d8', 'd1d8'], lines: [{ cp: null, mate: -1, pv: ['f8d8'] }] });
  const a = analyzeMove(input(fen, 'Qd8', before, after));
  eq('Qd8 sacrifice verdict', a.verdict, 'brilliant');
  ok('Qd8 has sacrifice tag', a.tags.includes('sacrifice'));
  eq('Qd8 best SAN', a.bestSan, 'Qd8');
  ok('Qd8 PV is SAN list', a.pvSan.join(' ') === 'Qd8 Rxd8 Rxd8#', a.pvSan);
  eq('Qd8 viSan', a.viSan, 'Hd8');
}

{
  // A mate move is never "brilliant" or "great" (scholar's mate).
  const fen = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4';
  const before = ev({
    mate: 1,
    bestMove: 'h5f7',
    pv: ['h5f7'],
    lines: [
      { cp: null, mate: 1, pv: ['h5f7'] },
      { cp: 600, mate: null, pv: ['h5e5'] },
    ],
  });
  const after = ev({ mate: -1, bestMove: null, pv: [], lines: [{ cp: null, mate: -1, pv: [] }] });
  const a = analyzeMove(input(fen, 'Qxf7#', before, after));
  eq('mate move verdict', a.verdict, 'best');
  ok('mate move has mate tag', a.tags.includes('mate'));
}

{
  // Hanging the queen: 1.Qd8+?? Rxd8 loses a full queen.
  const fen = 'r5k1/8/8/8/8/8/8/3Q2K1 w - - 0 1';
  const before = ev({ cp: 400, bestMove: 'd1d4', pv: ['d1d4'], lines: [{ cp: 400, mate: null, pv: ['d1d4'] }] });
  const after = ev({ cp: 500, bestMove: 'a8d8', pv: ['a8d8'], lines: [{ cp: 500, mate: null, pv: ['a8d8'] }] });
  const a = analyzeMove(input(fen, 'Qd8+', before, after));
  eq('Qd8+ hanger verdict', a.verdict, 'blunder');
  ok('Qd8+ hangs tag', a.tags.includes('hangs'), a.tags);
  ok('Qd8+ comment warns about Xxd8', a.comment.includes('Xxd8') && a.comment.includes('Hậu'), a.comment);
}

{
  // Book move with a tiny loss stays "book".
  const before = ev({ cp: 25, bestMove: 'e2e4', pv: ['e2e4', 'e7e5'], lines: [{ cp: 25, mate: null, pv: ['e2e4'] }] });
  const after = ev({ cp: -20, bestMove: 'e7e5', pv: ['e7e5'], lines: [{ cp: -20, mate: null, pv: ['e7e5'] }] });
  const a = analyzeMove(input(START, 'e4', before, after, { isBook: true, openingName: "King's Pawn" }));
  eq('book move verdict', a.verdict, 'book');
}

{
  // Only legal move -> "forced".
  const fen = '7k/8/5QK1/8/8/8/8/8 b - - 0 1';
  const before = ev({ cp: -900, bestMove: 'h8g8', pv: ['h8g8'], lines: [{ cp: -900, mate: null, pv: ['h8g8'] }] });
  const after = ev({ cp: 900, bestMove: 'f7g8', pv: ['f7g8'], lines: [{ cp: 900, mate: null, pv: ['f7g8'] }] });
  const a = analyzeMove(input(fen, 'Kg8', before, after, { onlyMove: true }));
  eq('forced move verdict', a.verdict, 'forced');
}

{
  // Expected points (Chess.com table): +0.30 -> +0.15 loses ~1.4% -> "excellent".
  const before = ev({ cp: 30, bestMove: 'd2d4', pv: ['d2d4'], lines: [{ cp: 30, mate: null, pv: ['d2d4'] }] });
  const after = ev({ cp: -15, bestMove: 'd7d5', pv: ['d7d5'], lines: [{ cp: -15, mate: null, pv: ['d7d5'] }] });
  eq('near-best move verdict', analyzeMove(input(START, 'Nf3', before, after)).verdict, 'excellent');
}

{
  // +0.30 -> +0.05 loses ~2.3% (> 0.02) -> "good".
  const before = ev({ cp: 30, bestMove: 'd2d4', pv: ['d2d4'], lines: [{ cp: 30, mate: null, pv: ['d2d4'] }] });
  const after = ev({ cp: -5, bestMove: 'd7d5', pv: ['d7d5'], lines: [{ cp: -5, mate: null, pv: ['d7d5'] }] });
  eq('small loss verdict', analyzeMove(input(START, 'Nf3', before, after)).verdict, 'good');
}

{
  // In a won position a 2-pawn drop barely changes the winning chance: +9 -> +7 is not a mistake.
  const before = ev({ cp: 900, bestMove: 'd2d4', pv: ['d2d4'], lines: [{ cp: 900, mate: null, pv: ['d2d4'] }] });
  const after = ev({ cp: -700, bestMove: 'd7d5', pv: ['d7d5'], lines: [{ cp: -700, mate: null, pv: ['d7d5'] }] });
  const v = analyzeMove(input(START, 'Nf3', before, after)).verdict;
  ok('won position small drop is excellent/good', v === 'excellent' || v === 'good', v);
}

{
  // From equal to clearly lost (+0.2 -> -3.0) is a blunder.
  const before = ev({ cp: 20, bestMove: 'd2d4', pv: ['d2d4'], lines: [{ cp: 20, mate: null, pv: ['d2d4'] }] });
  const after = ev({ cp: 300, bestMove: 'd7d5', pv: ['d7d5'], lines: [{ cp: 300, mate: null, pv: ['d7d5'] }] });
  eq('equal to lost verdict', analyzeMove(input(START, 'Nf3', before, after)).verdict, 'blunder');
}

{
  // Great: the best move keeps +2, every other move drops to equal (gap > 0.10 expected points).
  const before = ev({
    cp: 200,
    bestMove: 'g1f3',
    pv: ['g1f3'],
    lines: [
      { cp: 200, mate: null, pv: ['g1f3'] },
      { cp: 0, mate: null, pv: ['d2d4'] },
    ],
  });
  const after = ev({ cp: -200, bestMove: 'd7d5', pv: ['d7d5'], lines: [{ cp: -200, mate: null, pv: ['d7d5'] }] });
  eq('only good move verdict', analyzeMove(input(START, 'Nf3', before, after)).verdict, 'great');
}

{
  // Miss: the opponent's last move gave us +3 (from 0), and we let it slip back to +0.3.
  const prev = ev({ cp: 0, bestMove: 'e7e5', pv: ['e7e5'], lines: [{ cp: 0, mate: null, pv: ['e7e5'] }] });
  const before = ev({ cp: 300, bestMove: 'd2d4', pv: ['d2d4'], lines: [{ cp: 300, mate: null, pv: ['d2d4'] }] });
  const after = ev({ cp: -30, bestMove: 'd7d5', pv: ['d7d5'], lines: [{ cp: -30, mate: null, pv: ['d7d5'] }] });
  const a = analyzeMove(input(START, 'Nf3', before, after, { evalPrev: prev }));
  eq('missed chance verdict', a.verdict, 'miss');
  ok('miss comment', a.comment.startsWith('Bỏ lỡ cơ hội!'), a.comment);
  // Same move without an opponent mistake before it is an ordinary mistake/blunder.
  // (evalPrev is from the opponent's point of view: -300 for Black = White already +3 before.)
  const alreadyWinning = ev({ cp: -300, bestMove: 'e7e5', pv: ['e7e5'], lines: [{ cp: -300, mate: null, pv: ['e7e5'] }] });
  const plain = analyzeMove(input(START, 'Nf3', before, after, { evalPrev: alreadyWinning })).verdict;
  ok('no miss without opponent error', plain === 'mistake' || plain === 'blunder', plain);
}

{
  // PV is capped at 12 plies and stays legal.
  const before = ev({
    cp: 20,
    bestMove: 'e2e4',
    pv: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'e1g1', 'f8c5', 'd2d3', 'd7d6', 'b1c3', 'c8g4', 'c1g5', 'h7h6'],
    lines: [{ cp: 20, mate: null, pv: ['e2e4'] }],
  });
  const after = ev({ cp: -15, bestMove: 'e7e5', pv: ['e7e5'], lines: [{ cp: -15, mate: null, pv: ['e7e5'] }] });
  const a = analyzeMove(input(START, 'e4', before, after));
  eq('PV capped at 12 plies', a.pvSan.length, 12);
  eq('PV starts with played move', a.pvSan[0], 'e4');
  ok('PV ends with ...Bg4 (12th ply)', a.pvSan[11] === 'Bg4', a.pvSan);
}

// ---------- speech ----------
{
  const moods: [Verdict, string][] = [
    ['brilliant', 'excited'],
    ['great', 'excited'],
    ['best', 'happy'],
    ['book', 'wise'],
    ['mistake', 'serious'],
    ['miss', 'serious'],
    ['blunder', 'shocked'],
    ['forced', 'idle'],
  ];
  for (const [v, m] of moods) eq(`moodForVerdict ${v}`, moodForVerdict(v), m);

  const base: ReviewSummary = {
    accuracy: { w: 90, b: 70 },
    counts: { w: {}, b: {} },
    opening: 'Test',
    advice: [],
    playerColor: 'w',
  };
  const win = summarySpeech(base, 'win');
  eq('summary win mood', win.mood, 'excited');
  ok('summary win text', win.text.includes('Tuyệt vời'));

  const loss = summarySpeech(
    { ...base, accuracy: { w: 60, b: 85 }, counts: { w: { blunder: 3, mistake: 2 }, b: {} } },
    'loss',
  );
  eq('summary bad loss mood', loss.mood, 'serious');

  const flashy = summarySpeech({ ...base, counts: { w: { brilliant: 2 }, b: {} } }, 'win');
  ok('summary mentions brilliant count', flashy.text.includes('2 nước xuất sắc'), flashy.text);
}

// ---------- storage ----------
{
  const d = normalizeProgress(null);
  eq('normalize null playerName', d.playerName, 'Người chơi');
  eq('normalize null games', d.games.length, 0);
  eq('normalize default coachLive', d.settings.coachLive, true);

  const p = normalizeProgress({
    playerName: '  An  ',
    games: [{ id: 'g1', pgn: '1. e4' }, { bad: true }, null],
    lessons: { fork: { done: true, score: 1 } },
    settings: { botLevel: 3, coachLive: false },
  });
  eq('normalize keeps name', p.playerName, '  An  ');
  eq('normalize filters bad games', p.games.length, 1);
  eq('normalize keeps lessons', p.lessons.fork?.done, true);
  eq('normalize merges settings', p.settings.botLevel, 3);
  eq('normalize keeps default evalBar', p.settings.evalBar, true);
  ok('normalize non-object lessons', !Array.isArray(normalizeProgress({ lessons: ['x'] }).lessons));
}

// ---------- lessons data ----------
{
  ok('lessons count >= 10', LESSONS.length >= 10, LESSONS.length);
  const ids = new Set(LESSONS.map((l) => l.id));
  eq('lesson ids unique', ids.size, LESSONS.length);
  const tasks = LESSONS.reduce((n, l) => n + l.steps.filter((s) => s.task).length, 0);
  ok('lesson tasks >= 18', tasks >= 18, tasks);
  const total = LESSONS.reduce((n, l) => n + l.minutes, 0);
  ok('total lesson minutes reasonable', total > 20 && total < 80, total);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
