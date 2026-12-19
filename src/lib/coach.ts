import { Chess, type Move, type PieceSymbol } from 'chess.js';
import type {
  Color,
  EvalResult,
  MoveAnalysis,
  PVLine,
  Phase,
  ReviewSummary,
  Verdict,
  VerdictCounts,
} from './types';
import { OPENINGS, openingNameFor } from './openings';

export const MATE_BASE = 10000;

export const VERDICT_META: Record<Verdict, { label: string; vi: string; short: string; color: string }> = {
  brilliant: { label: 'Brilliant', vi: 'Nước xuất sắc', short: 'Xuất sắc', color: '#1aada6' },
  great: { label: 'Great', vi: 'Nước tuyệt vời', short: 'Tuyệt vời', color: '#5c8bb0' },
  best: { label: 'Best', vi: 'Nước tốt nhất', short: 'Tốt nhất', color: '#81b64c' },
  excellent: { label: 'Excellent', vi: 'Nước rất tốt', short: 'Rất tốt', color: '#96bc4b' },
  good: { label: 'Good', vi: 'Nước tốt', short: 'Tốt', color: '#8aa86d' },
  inaccuracy: { label: 'Inaccuracy', vi: 'Nước không chính xác', short: 'Không chính xác', color: '#f7c631' },
  mistake: { label: 'Mistake', vi: 'Lỗi', short: 'Lỗi', color: '#ffa459' },
  miss: { label: 'Miss', vi: 'Bỏ lỡ cơ hội', short: 'Bỏ lỡ', color: '#ee6b6e' },
  blunder: { label: 'Blunder', vi: 'Sai lầm lớn', short: 'Sai lầm lớn', color: '#e14b3c' },
  book: { label: 'Book', vi: 'Theo lý thuyết', short: 'Lý thuyết', color: '#c9a27a' },
  forced: { label: 'Forced', vi: 'Nước bắt buộc', short: 'Bắt buộc', color: '#9a9a9a' },
};

export const PIECE_VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const PIECE_VI: Record<PieceSymbol, string> = { p: 'tốt', n: 'Mã', b: 'Tượng', r: 'Xe', q: 'Hậu', k: 'Vua' };
const PIECE_PHRASE: Record<PieceSymbol, string> = {
  p: 'một tốt',
  n: 'quân Mã',
  b: 'quân Tượng',
  r: 'quân Xe',
  q: 'quân Hậu',
  k: 'quân Vua',
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

/** Convert an engine score (side-to-move POV) to a white-POV number in centipawns. Mate is mapped near +-10000. */
export function evalToWhiteCp(e: EvalResult, turn: Color): number {
  let s: number;
  if (e.mate !== null) {
    const sign = e.mate > 0 ? 1 : -1;
    s = sign * (MATE_BASE - Math.min(Math.abs(e.mate), 60) * 10);
  } else {
    s = e.cp ?? 0;
  }
  return turn === 'w' ? s : -s;
}

export function isMateScore(score: number): boolean {
  return Math.abs(score) >= MATE_BASE - 1000;
}

/** Number of moves until mate for a mate score. */
export function mateIn(score: number): number {
  return Math.max(1, Math.round((MATE_BASE - Math.abs(score)) / 10));
}

/** Format a white-POV score: "+1.2", "-0.5", "M3", "-M2". */
export function formatScore(score: number): string {
  if (isMateScore(score)) {
    const m = mateIn(score);
    return score > 0 ? `M${m}` : `-M${m}`;
  }
  const p = score / 100;
  if (Math.abs(p) < 0.05) return '0.0';
  return (p > 0 ? '+' : '') + p.toFixed(1);
}

/** Win percentage for White (0..100) from a white-POV centipawn score. */
export function winPercent(whiteCp: number): number {
  const cp = clamp(whiteCp, -1000, 1000);
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

/**
 * Expected points (0..1) for the side whose point of view `cp` is in, following Chess.com's
 * "Classification V2" idea: 1.00 always winning, 0.00 always losing, 0.50 even. Chess.com also uses the
 * player's rating, which it does not publish, so this uses the rating-free win-percent curve above.
 * A forced mate counts as 1.00 / 0.00.
 */
export function expectedPoints(cp: number): number {
  if (isMateScore(cp)) return cp > 0 ? 1 : 0;
  return winPercent(cp) / 100;
}

/** Upper limits of expected points lost per classification (Chess.com Help Center table). */
export const EP_LIMITS = { excellent: 0.02, good: 0.05, inaccuracy: 0.1, mistake: 0.2 } as const;
/** Expected-points bands used for "losing", "equal" and "winning" positions. */
export const EP_LOSING = 0.3;
export const EP_WINNING = 0.7;
/** "Completely winning": a Brilliant move must not be needed to stay this far ahead. */
export const EP_CRUSHING = 0.85;

/** Vietnamese piece letters for SAN: N -> M, B -> T, R -> X, Q -> H, K -> V. */
export function viSan(san: string): string {
  if (!san) return san;
  if (san.startsWith('O-O')) return san;
  const map: Record<string, string> = { N: 'M', B: 'T', R: 'X', Q: 'H', K: 'V' };
  let s = san;
  if (map[s[0]]) s = map[s[0]] + s.slice(1);
  s = s.replace(/=([NBRQK])/g, (_, p: string) => '=' + map[p]);
  return s;
}

/** Exact opening-table entry for a SAN sequence (the whole sequence must match an entry). */
export function exactOpeningName(sans: string[]): string | null {
  for (const o of OPENINGS) {
    if (o.moves.length !== sans.length) continue;
    let ok = true;
    for (let i = 0; i < sans.length; i++) {
      if (o.moves[i] !== sans[i]) {
        ok = false;
        break;
      }
    }
    if (ok) return o.name;
  }
  return null;
}

/** True when the move sequence (up to and including the last move) ends on a book entry. */
export function isBookSequence(sans: string[]): boolean {
  return exactOpeningName(sans) !== null;
}

function findUci(g: Chess, uci: string): Move | null {
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const promo = uci[4] as string | undefined;
  const moves = g.moves({ verbose: true }) as Move[];
  for (const m of moves) {
    if (m.from !== from || m.to !== to) continue;
    if (promo) {
      if (m.promotion === promo) return m;
    } else if (!m.promotion) {
      return m;
    }
  }
  return null;
}

export function materialInfo(fen: string): { material: number; queens: number } {
  try {
    const board = new Chess(fen).board();
    let material = 0;
    let queens = 0;
    for (const row of board) {
      for (const p of row) {
        if (!p) continue;
        if (p.type === 'q') queens++;
        if (p.type !== 'k' && p.type !== 'p') material += PIECE_VALUE[p.type];
      }
    }
    return { material, queens };
  } catch {
    return { material: 0, queens: 0 };
  }
}

export function phaseOf(fen: string, ply: number): Phase {
  const { material, queens } = materialInfo(fen);
  if (material <= 22) return 'endgame';
  if (queens === 0 && ply > 20) return 'endgame';
  return ply < 20 ? 'opening' : 'middlegame';
}

/** Total material points on the board (pawns included, kings excluded), from White's point of view. */
export function materialPoints(fen: string): number {
  try {
    const board = new Chess(fen).board();
    let pts = 0;
    for (const row of board) {
      for (const p of row) {
        if (!p || p.type === 'k') continue;
        const v = PIECE_VALUE[p.type];
        pts += p.color === 'w' ? v : -v;
      }
    }
    return pts;
  } catch {
    return 0;
  }
}

/** Static exchange evaluation on one square: the most material the side to move can win by capturing on `to`,
 * where `targetValue` is the value of the piece currently standing there (standing pat is worth 0). */
function seeOnSquare(g: Chess, to: string, targetValue: number): number {
  let best = 0;
  const captures = (g.moves({ verbose: true }) as Move[]).filter((m) => m.to === to && !!m.captured);
  for (const m of captures) {
    const pieceValue = PIECE_VALUE[m.piece];
    g.move({ from: m.from, to: m.to, promotion: m.promotion });
    const back = seeOnSquare(g, to, pieceValue);
    g.undo();
    const net = targetValue - back;
    if (net > best) best = net;
  }
  return best;
}

/** Lightweight static exchange on every square: for the side to move, the best net material it can win
 * by capturing a knight, bishop, rook or queen there (pawns ignored). Map square -> gain. */
function captureOffers(fen: string | null): Map<string, number> {
  const out = new Map<string, number>();
  if (!fen) return out;
  const g = new Chess(fen);
  for (const reply of g.moves({ verbose: true }) as Move[]) {
    if (!reply.captured || reply.captured === 'p') continue;
    const taken = PIECE_VALUE[reply.captured];
    g.move({ from: reply.from, to: reply.to, promotion: reply.promotion });
    const regain = seeOnSquare(g, reply.to, PIECE_VALUE[reply.piece]);
    g.undo();
    const gain = taken - regain;
    if (gain > (out.get(reply.to) ?? 0)) out.set(reply.to, gain);
  }
  return out;
}

/** The same position with the other side to move (a "null move"), or null when that is not legal (in check). */
function passTurn(fen: string): string | null {
  try {
    if (new Chess(fen).inCheck()) return null;
    const parts = fen.split(' ');
    parts[1] = parts[1] === 'w' ? 'b' : 'w';
    parts[3] = '-';
    const flipped = parts.join(' ');
    new Chess(flipped);
    return flipped;
  } catch {
    return null;
  }
}

/** Convert a PV line score (side-to-move POV) to a white-POV centipawn-like number. */
function lineScorePov(l: PVLine): number | null {
  if (l.mate !== null) {
    const sign = l.mate > 0 ? 1 : -1;
    return sign * (MATE_BASE - Math.min(Math.abs(l.mate), 60) * 10);
  }
  return l.cp;
}

function goodDetail(move: Move, phase: Phase): string | null {
  if (move.san.endsWith('#')) return 'chiếu hết luôn';
  if (move.promotion) return `phong cấp ${PIECE_VI[move.promotion]}`;
  if (move.flags.includes('k') || move.flags.includes('q')) return 'đưa Vua vào nơi an toàn';
  if (move.captured) {
    const base = `ăn được ${PIECE_VI[move.captured]}`;
    return move.san.endsWith('+') ? `${base} kèm chiếu Vua` : base;
  }
  if (move.san.endsWith('+')) return 'chiếu Vua, buộc đối phương chống đỡ';
  if (phase === 'opening') return 'phát triển quân đúng hướng';
  return null;
}

const PHASE_ADVICE: Record<Phase, string> = {
  opening: ' Hãy ưu tiên phát triển quân, nhập thành và giữ Vua an toàn.',
  middlegame: ' Trước khi đi, hãy kiểm tra xem quân mình có bị treo không.',
  endgame: ' Trong tàn cuộc, hãy đưa Vua tham chiến và đẩy Tốt có Vua đỡ.',
};

export type MoveInput = {
  ply: number;
  move: Move;
  fenBefore: string;
  fenAfter: string;
  evalBefore: EvalResult;
  evalAfter: EvalResult;
  isBook: boolean;
  onlyMove: boolean;
  openingName: string | null;
  /** Destination square of the previous move (for recapture detection). */
  prevTo?: string | null;
  /** Engine result for the position before the opponent's previous move (for "Miss" detection). */
  evalPrev?: EvalResult | null;
};

export function analyzeMove(input: MoveInput): MoveAnalysis {
  const { ply, move, fenBefore, fenAfter, evalBefore, evalAfter, isBook, onlyMove, openingName, prevTo, evalPrev } = input;
  const mover = move.color;
  const sign = mover === 'w' ? 1 : -1;
  const opp: Color = mover === 'w' ? 'b' : 'w';

  const beforeWhite = evalToWhiteCp(evalBefore, mover);
  const afterWhite = evalToWhiteCp(evalAfter, opp);
  const moverBefore = beforeWhite * sign;
  const moverAfter = afterWhite * sign;
  const loss = Math.max(0, moverBefore - moverAfter);

  const wpBefore = sign > 0 ? winPercent(beforeWhite) : 100 - winPercent(beforeWhite);
  const wpAfter = sign > 0 ? winPercent(afterWhite) : 100 - winPercent(afterWhite);
  let accuracy = loss <= 0 ? 100 : 103.1668 * Math.exp(-0.04354 * (wpBefore - wpAfter)) - 3.1669;
  accuracy = clamp(accuracy, 0, 100);

  const chosenUci = move.from + move.to + (move.promotion ?? '');
  const bestUci = evalBefore.bestMove;
  const chosenIsBest = !!bestUci && chosenUci === bestUci;
  const matedBefore = moverBefore <= -(MATE_BASE - 1000);

  // Expected points (Chess.com "Classification V2"): how much of the mover's winning chance the move gave away.
  const epBefore = expectedPoints(moverBefore);
  const epAfter = expectedPoints(moverAfter);
  const epLoss = Math.max(0, epBefore - epAfter);
  const nearBest = chosenIsBest || epLoss <= EP_LIMITS.excellent;

  // Expected points of the second-best move (MultiPV line 2), mover POV.
  let epSecond: number | null = null;
  let gap: number | null = null;
  if (evalBefore.lines.length >= 2) {
    const s1 = lineScorePov(evalBefore.lines[0]);
    const s2 = lineScorePov(evalBefore.lines[1]);
    if (s1 !== null && s2 !== null) {
      gap = s1 - s2;
      epSecond = expectedPoints(s2);
    }
  }
  const epGap = epSecond === null ? null : expectedPoints(lineScorePov(evalBefore.lines[0]) ?? moverBefore) - epSecond;

  // Piece sacrifice (offer test checked with static exchange evaluation): after the move, can the
  // opponent capture a knight, bishop, rook or queen of the mover and come out at least 2 points ahead
  // on that square, giving up more material than this move captured? A piece that was already hanging
  // before the move (and stays on its square) only counts when the move is critical (the only good move).
  let offerGain = 0;
  if (nearBest && !move.san.endsWith('#')) {
    try {
      const capturedByMove = move.captured ? PIECE_VALUE[move.captured] : 0;
      const after = captureOffers(fenAfter);
      const before = captureOffers(passTurn(fenBefore));
      // Leaving an already-attacked piece where it stands only counts when this move is the only good one.
      const critical = epGap !== null && epGap >= EP_LIMITS.inaccuracy;
      for (const [sq, gain] of after) {
        const already = sq === move.to || critical ? 0 : (before.get(sq) ?? 0);
        if (gain >= 2 && gain > capturedByMove && gain > already && gain > offerGain) offerGain = gain;
      }
    } catch {
      offerGain = 0;
    }
  }
  const sacrifice = offerGain >= 2;

  const isMateMove = move.san.endsWith('#');
  const isRecapture = !!move.captured && !!prevTo && move.to === prevTo;

  // Brilliant (Chess.com): a good piece sacrifice that is the best or nearly best move; you are not in a
  // bad position after it, and you would not be completely winning anyway without it.
  const isBrilliant =
    nearBest &&
    sacrifice &&
    !isMateMove &&
    epAfter >= EP_LOSING &&
    epSecond !== null &&
    epSecond < EP_CRUSHING;

  // Great (Chess.com): a move critical to the outcome — the only good move (every other move is at least a
  // Mistake), which is how a losing position becomes equal or an equal one becomes winning.
  // Our additions: obvious recaptures and moves that merely continue an already forced mate do not count.
  const matingBefore = moverBefore >= MATE_BASE - 1000;
  const isGreat =
    chosenIsBest &&
    !isMateMove &&
    !isRecapture &&
    !matingBefore &&
    epGap !== null &&
    epGap >= EP_LIMITS.inaccuracy;

  // Miss (Chess.com): the opponent's last move was a mistake that handed you a winning position, and
  // this move lets the chance slip (you are no longer winning).
  let isMiss = false;
  if (evalPrev && !chosenIsBest && epLoss > EP_LIMITS.good && epBefore >= EP_WINNING && epAfter < EP_WINNING) {
    const epPrev = expectedPoints(evalToWhiteCp(evalPrev, opp) * sign);
    isMiss = epBefore - epPrev >= EP_LIMITS.inaccuracy && epPrev < EP_WINNING;
  }

  let verdict: Verdict;
  if (matedBefore) {
    verdict = chosenIsBest ? 'best' : epLoss <= EP_LIMITS.excellent ? 'good' : 'inaccuracy';
  } else if (onlyMove) verdict = 'forced';
  else if (isBook && epLoss <= EP_LIMITS.good) verdict = 'book';
  else if (isBrilliant) verdict = 'brilliant';
  else if (chosenIsBest) verdict = isGreat ? 'great' : 'best';
  else if (epLoss <= EP_LIMITS.excellent) verdict = 'excellent';
  else if (epLoss <= EP_LIMITS.good) verdict = 'good';
  else if (isMiss) verdict = 'miss';
  else if (epLoss <= EP_LIMITS.inaccuracy) verdict = 'inaccuracy';
  else if (epLoss <= EP_LIMITS.mistake) verdict = 'mistake';
  else verdict = 'blunder';

  // Best move + principal variation in SAN.
  let bestSan: string | null = null;
  const pvSan: string[] = [];
  try {
    const g = new Chess(fenBefore);
    let pv = evalBefore.pv.slice();
    if (!pv.length && bestUci) pv = [bestUci];
    for (const u of pv.slice(0, 12)) {
      const mv = findUci(g, u);
      if (!mv) break;
      const played = g.move({ from: mv.from, to: mv.to, promotion: mv.promotion });
      pvSan.push(played.san);
      if (g.isGameOver()) break;
    }
    bestSan = pvSan[0] ?? null;
  } catch {
    bestSan = null;
  }
  if (!bestSan && bestUci) {
    try {
      const mv = findUci(new Chess(fenBefore), bestUci);
      if (mv) {
        bestSan = mv.san;
        pvSan.push(mv.san);
      }
    } catch {
      /* ignore */
    }
  }

  const phase = phaseOf(fenAfter, ply);
  const tags: string[] = [];
  if (move.captured) tags.push('capture');
  if (move.san.endsWith('+') || move.san.endsWith('#')) tags.push('check');
  if (move.san.endsWith('#')) tags.push('mate');
  if (move.promotion) tags.push('promotion');
  if (move.flags.includes('k') || move.flags.includes('q')) tags.push('castle');
  if (sacrifice) tags.push('sacrifice');

  const severe = verdict === 'inaccuracy' || verdict === 'mistake' || verdict === 'blunder' || verdict === 'miss';
  const missedMate = moverBefore >= MATE_BASE - 1000 && moverBefore > 0 && moverAfter < MATE_BASE - 1000;
  const gotMated = !matedBefore && moverAfter <= -(MATE_BASE - 1000);
  if (missedMate) tags.push('missed-mate');
  if (gotMated) tags.push('allows-mate');

  // What is the opponent's best reply (and what does it win)?
  let hanging: { piece: PieceSymbol; net: number } | null = null;
  let replySan: string | null = null;
  const missedCapture = severe && !missedMate && !gotMated && !!bestSan && bestSan.includes('x') && loss >= 60;

  if (severe && evalAfter.bestMove) {
    try {
      const g = new Chess(fenAfter);
      const reply = findUci(g, evalAfter.bestMove);
      if (reply) {
        replySan = reply.san;
        if (reply.captured && !gotMated && !missedMate) {
          const played = g.move({ from: reply.from, to: reply.to, promotion: reply.promotion });
          const captured = played.captured;
          if (captured) {
            const val = PIECE_VALUE[captured];
            const recaps = (g.moves({ verbose: true }) as Move[]).filter((m) => m.to === played.to && !!m.captured);
            const recapturedValue = recaps.length ? PIECE_VALUE[played.piece] : 0;
            const net = val - recapturedValue;
            if (net >= 1) {
              hanging = { piece: captured, net };
              tags.push('hangs');
            }
          }
        }
      }
    } catch {
      hanging = null;
    }
  }
  if (missedCapture) tags.push('missed-capture');

  const vsan = viSan(move.san);
  const vbest = bestSan && bestSan !== move.san ? viSan(bestSan) : null;
  const pct = Math.max(1, Math.round(epLoss * 100));
  let comment = '';

  if (matedBefore) {
    comment = chosenIsBest
      ? `Bạn đang bị chiếu hết. ${vsan} là nước cầm cự lâu nhất có thể.`
      : `Bạn đang bị chiếu hết. ${vsan} rút ngắn cuộc cầm cự; hãy tìm nước làm chậm nước chiếu hết của đối thủ.`;
  } else if (verdict === 'forced') {
    comment = `Chỉ có một nước hợp lệ nên bạn buộc phải đi ${vsan}.`;
  } else if (verdict === 'book') {
    comment = `Nước theo lý thuyết khai cuộc${openingName ? ` (${openingName})` : ''}. Tiếp tục phát triển quân và nhập thành sớm.`;
  } else if (verdict === 'brilliant') {
    const d = goodDetail(move, phase);
    comment = `Nước xuất sắc (Brilliant)!! ${vsan}${d ? ` — ${d}` : ''}. Bạn dám hy sinh quân nhưng vẫn giữ được lợi thế thắng.${
      moverBefore <= -150 ? ' Trong thế khó, đây là nước xoay chuyển cục diện.' : ''
    }`;
  } else if (verdict === 'great') {
    const d = goodDetail(move, phase);
    comment = `Nước tuyệt vời (Great)! ${vsan}${d ? ` — ${d}` : ''}. Đây là nước tốt duy nhất: mọi lựa chọn khác đều làm bạn mất nhiều cơ hội thắng.`;
  } else if (verdict === 'best') {
    const d = goodDetail(move, phase);
    comment = `Nước tốt nhất! ${vsan}${d ? ` — ${d}` : ''}.`;
    if (moverBefore <= -300) comment += ' Trong thế khó, đây là nước cầm cự tốt nhất.';
  } else if (verdict === 'excellent') {
    comment = `Nước rất tốt! ${vsan} gần như tối ưu${vbest ? ` (nước mạnh nhất là ${vbest})` : ''}.`;
  } else if (verdict === 'good') {
    comment = `Nước tốt. ${vsan} hợp lý${vbest ? `, nhưng ${vbest} còn mạnh hơn đôi chút` : ''}.`;
  } else {
    const word =
      verdict === 'inaccuracy' ? 'Không chính xác' : verdict === 'mistake' ? 'Lỗi' : verdict === 'miss' ? 'Bỏ lỡ' : 'Sai lầm lớn';
    if (missedMate) {
      comment = `${word}! ${vsan} bỏ lỡ cơ hội chiếu hết.${vbest ? ` Nước đúng là ${vbest}.` : ''}`;
    } else if (gotMated) {
      comment = `${word}! ${vsan} cho phép đối thủ chiếu hết${replySan ? ` bằng ${viSan(replySan)}` : ''}.${
        vbest ? ` Cần đi ${vbest} để chống đỡ.` : ''
      }`;
    } else if (verdict === 'miss') {
      comment = `Bỏ lỡ cơ hội! Đối thủ vừa đi sai và trao cho bạn thế thắng, nhưng ${vsan} không tận dụng được (mất khoảng ${pct}% cơ hội thắng).${
        vbest ? ` Nước đúng là ${vbest}.` : ''
      }`;
    } else if (verdict === 'inaccuracy') {
      comment = `Không chính xác. ${vsan} làm giảm khoảng ${pct}% cơ hội thắng so với nước tốt nhất${vbest ? ` là ${vbest}` : ''}.`;
    } else if (verdict === 'mistake') {
      comment = `Lỗi! ${vsan} làm bạn mất khoảng ${pct}% cơ hội thắng so với nước tốt nhất${vbest ? ` là ${vbest}` : ''}.`;
    } else {
      comment = `Sai lầm lớn! ${vsan} làm bạn mất khoảng ${pct}% cơ hội thắng.${vbest ? ` Nước đúng là ${vbest}.` : ''}`;
    }

    if (!missedMate && !gotMated) {
      if (hanging) {
        comment += ` Đối thủ${replySan ? ` đi ${viSan(replySan)}` : ''} sẽ ăn được ${PIECE_PHRASE[hanging.piece]} miễn phí.`;
      } else if (missedCapture) {
        comment += ` Bạn đã bỏ lỡ cơ hội thắng quân bằng ${vbest ?? viSan(bestSan ?? '')}.`;
      } else {
        comment += PHASE_ADVICE[phase];
      }
    }
  }

  return {
    ply,
    moveNumber: Math.ceil(ply / 2),
    color: mover,
    san: move.san,
    viSan: vsan,
    uci: chosenUci,
    from: move.from,
    to: move.to,
    verdict,
    loss,
    accuracy: round1(accuracy),
    scoreBefore: beforeWhite,
    scoreAfter: afterWhite,
    bestSan,
    bestViSan: bestSan ? viSan(bestSan) : null,
    bestUci: bestUci ?? null,
    pvSan,
    comment,
    phase,
    tags,
  };
}

function describeCounts(c: VerdictCounts): string {
  const parts: string[] = [];
  if (c.blunder) parts.push(`${c.blunder} sai lầm lớn`);
  if (c.mistake) parts.push(`${c.mistake} lỗi`);
  if (c.miss) parts.push(`${c.miss} lần bỏ lỡ cơ hội`);
  if (c.inaccuracy) parts.push(`${c.inaccuracy} nước không chính xác`);
  if (!parts.length) return '';
  if (parts.length === 1) return parts[0];
  return parts.slice(0, -1).join(', ') + ' và ' + parts[parts.length - 1];
}

export function reviewGame(
  moves: Move[],
  positions: string[],
  evals: (EvalResult | null)[],
  playerColor: Color,
): { analyses: MoveAnalysis[]; summary: ReviewSummary } {
  const sans = moves.map((m) => m.san);
  const opening = openingNameFor(sans) ?? 'Không nằm trong lý thuyết khai cuộc';
  const analyses: MoveAnalysis[] = [];

  for (let i = 0; i < moves.length; i++) {
    const eb = evals[i];
    const ea = evals[i + 1];
    if (!eb || !ea) continue;
    let onlyMove = false;
    try {
      onlyMove = new Chess(positions[i]).moves().length === 1;
    } catch {
      onlyMove = false;
    }
    const prefix = sans.slice(0, i + 1);
    const bookName = i < 12 ? exactOpeningName(prefix) : null;
    const isBook = bookName !== null;
    analyses.push(
      analyzeMove({
        ply: i + 1,
        move: moves[i],
        fenBefore: positions[i],
        fenAfter: positions[i + 1],
        evalBefore: eb,
        evalAfter: ea,
        isBook,
        onlyMove,
        openingName: bookName,
        prevTo: i > 0 ? moves[i - 1].to : null,
        evalPrev: i > 0 ? evals[i - 1] : null,
      }),
    );
  }

  const accSum: Record<Color, number> = { w: 0, b: 0 };
  const accCnt: Record<Color, number> = { w: 0, b: 0 };
  const counts: { w: VerdictCounts; b: VerdictCounts } = { w: {}, b: {} };
  for (const a of analyses) {
    accSum[a.color] += a.accuracy;
    accCnt[a.color]++;
    counts[a.color][a.verdict] = (counts[a.color][a.verdict] ?? 0) + 1;
  }
  const accuracy = {
    w: accCnt.w ? round1(accSum.w / accCnt.w) : 0,
    b: accCnt.b ? round1(accSum.b / accCnt.b) : 0,
  };

  const me = playerColor;
  const myAcc = accuracy[me];
  const myCounts = counts[me];
  const errors = (myCounts.blunder ?? 0) + (myCounts.mistake ?? 0) + (myCounts.miss ?? 0) + (myCounts.inaccuracy ?? 0);
  const advice: string[] = [];

  if (myAcc >= 90) advice.push(`Độ chính xác ${myAcc}% — rất xuất sắc! Bạn gần như không mắc lỗi.`);
  else if (myAcc >= 80) advice.push(`Độ chính xác ${myAcc}% — bạn chơi khá vững vàng.`);
  else if (myAcc >= 65) advice.push(`Độ chính xác ${myAcc}% — khá tốt, nhưng vẫn còn nước đi để cải thiện.`);
  else advice.push(`Độ chính xác ${myAcc}% — bạn còn mắc khá nhiều lỗi. Hãy đi chậm và kiểm tra kỹ hơn.`);

  if (errors > 0) {
    advice.push(`Bạn có ${describeCounts(myCounts)}. Hãy xem lại từng nước được đánh dấu để hiểu vì sao nước đó kém.`);
  } else if (analyses.some((a) => a.color === me)) {
    advice.push('Bạn không mắc lỗi đáng kể nào trong ván này. Hãy thử tăng độ khó của máy lên một mức.');
  }

  const phaseLoss: Record<Phase, number> = { opening: 0, middlegame: 0, endgame: 0 };
  for (const a of analyses) if (a.color === me) phaseLoss[a.phase] += a.loss;
  const worst = (Object.keys(phaseLoss) as Phase[]).sort((x, y) => phaseLoss[y] - phaseLoss[x])[0];
  if (phaseLoss[worst] >= 80) {
    const text: Record<Phase, string> = {
      opening: 'Bạn mất lợi thế nhiều nhất ở khai cuộc. Hãy học lại các nguyên tắc khai cuộc trong mục Bài học.',
      middlegame: 'Bạn mất lợi thế nhiều nhất ở trung cuộc. Trước mỗi nước đi, hãy dừng lại và tự hỏi: quân nào đang bị tấn công? Đối thủ vừa đe dọa gì?',
      endgame: 'Bạn mất lợi thế nhiều nhất ở tàn cuộc. Hãy luyện cách đưa Vua tham chiến và kỹ thuật chiếu hết cơ bản trong mục Bài học.',
    };
    advice.push(text[worst]);
  }

  const myErrors = analyses.filter((a) => a.color === me && (a.verdict === 'blunder' || a.verdict === 'mistake' || a.verdict === 'miss'));
  if (myErrors.length) {
    const worstMove = myErrors.slice().sort((a, b) => b.loss - a.loss)[0];
    advice.push(
      `Nước kém nhất của bạn: nước thứ ${worstMove.moveNumber} (${worstMove.viSan}) — ${VERDICT_META[worstMove.verdict].vi.toLowerCase()}. Nhấn vào nước này trong danh sách để xem coach giải thích.`,
    );
  }
  if (analyses.some((a) => a.color === me && a.tags.includes('missed-mate'))) {
    advice.push('Bạn đã bỏ lỡ cơ hội chiếu hết. Khi đối thủ yếu thế, hãy tìm các nước chiếu và nước bắt quân buộc phải đối phó.');
  }
  if (analyses.some((a) => a.color === me && a.tags.includes('allows-mate'))) {
    advice.push('Bạn đã để đối thủ chiếu hết. Sau mỗi nước đi, hãy kiểm tra ngay: đối thủ có nước chiếu nào nguy hiểm quanh Vua của bạn không?');
  }

  return { analyses, summary: { accuracy, counts, opening, advice, playerColor } };
}
