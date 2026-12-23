import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Move } from 'chess.js';
import Board from '../components/Board';
import EvalBar from '../components/EvalBar';
import CoachSpeech from '../components/CoachSpeech';
import VerdictIcon from '../components/VerdictIcon';
import { FlipIcon } from '../components/Icons';
import { coachReaction, useCoach } from '../lib/coaches';
import { moodForVerdict, summarySpeech } from '../lib/coachSpeech';
import { analyzePosition } from '../lib/engine';
import { MATE_BASE, VERDICT_META, evalToWhiteCp, formatScore, reviewGame, viSan } from '../lib/coach';
import { formatDate } from '../lib/storage';
import { downloadText } from '../lib/download';
import { drillsFromReview } from '../lib/drills';
import type {
  Arrow,
  Color,
  Drill,
  EvalResult,
  GameRecord,
  MoveAnalysis,
  ReviewSpeed,
  ReviewSummary,
  Verdict,
} from '../lib/types';

type Props = {
  selectedId: string | null;
  games: GameRecord[];
  onSelect: (id: string | null) => void;
  onUpdateGame: (id: string, patch: Partial<GameRecord>) => void;
  reviewSpeed: ReviewSpeed;
  onSpeedChange: (s: ReviewSpeed) => void;
  active: boolean;
  /** Receives the player's blunders, misses and mistakes from a finished review, for "Luyện sai lầm". */
  onDrills: (drills: Drill[]) => void;
  onPractice: () => void;
};

type Loaded = {
  id: string | null;
  title: string;
  resultText: string;
  outcome: 'win' | 'loss' | 'draw' | null;
  positions: string[];
  turns: Color[];
  moves: Move[];
  playerColor: Color;
};

const VERDICT_ORDER: Verdict[] = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder', 'forced'];

function buildFromMoves(moves: Move[]): { positions: string[]; turns: Color[] } {
  // moves[0].before is the starting position, so PGNs with a [FEN] header work too.
  const c = new Chess(moves[0].before);
  const positions = [c.fen()];
  const turns: Color[] = [c.turn()];
  for (const m of moves) {
    c.move({ from: m.from, to: m.to, promotion: m.promotion });
    positions.push(c.fen());
    turns.push(c.turn());
  }
  return { positions, turns };
}

function terminalEval(c: Chess): EvalResult {
  return { cp: c.isCheckmate() ? -3 * MATE_BASE : 0, mate: null, bestMove: null, pv: [], depth: 0, lines: [] };
}

function resultLabel(rec: GameRecord): string {
  const r = rec.result === 'win' ? 'Bạn thắng' : rec.result === 'loss' ? 'Bạn thua' : 'Hòa cờ';
  return `${r} · ${rec.reason}`;
}

function pctColor(acc: number): string {
  if (acc >= 90) return '#81b64c';
  if (acc >= 80) return '#96bc4b';
  if (acc >= 65) return '#f7c631';
  return '#ffa459';
}

/** Number a SAN line: "16. Qb8+ Nxb8 17. Rd8#". */
function formatPvLine(pvSan: string[], firstColor: Color, firstMoveNumber: number): string {
  let n = firstMoveNumber;
  const parts: string[] = [];
  pvSan.forEach((s, i) => {
    const whiteMove = (i % 2 === 0) === (firstColor === 'w');
    if (whiteMove) parts.push(`${n}.`);
    else if (i === 0) parts.push(`${n}...`);
    parts.push(viSan(s));
    if (!whiteMove) n++;
  });
  return parts.join(' ');
}

/** Convert a UCI principal variation to SAN (for the FEN board). */
function uciPvToSan(fen: string, pv: string[], max = 12): string[] {
  const out: string[] = [];
  try {
    const g = new Chess(fen);
    for (const u of pv.slice(0, max)) {
      try {
        const mv = g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
        out.push(mv.san);
      } catch {
        break;
      }
      if (g.isGameOver()) break;
    }
  } catch {
    /* ignore */
  }
  return out;
}

/** Full PGN for a loaded analysis, rebuilt from the positions and moves. */
function pgnOf(ld: Loaded): string {
  try {
    const c = new Chess(ld.positions[0]);
    for (const m of ld.moves) c.move({ from: m.from, to: m.to, promotion: m.promotion });
    return c.pgn();
  } catch {
    return '';
  }
}

export default function AnalyzePage({ selectedId, games, onSelect, onUpdateGame, reviewSpeed, onSpeedChange, active, onDrills, onPractice }: Props) {
  const coach = useCoach();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [analyses, setAnalyses] = useState<MoveAnalysis[] | null>(null);
  const [summary, setSummary] = useState<ReviewSummary | null>(null);
  const [drillCount, setDrillCount] = useState(0);
  const [evals, setEvals] = useState<(EvalResult | null)[]>([]);
  const [progressInfo, setProgressInfo] = useState({ done: 0, total: 0 });
  const [running, setRunning] = useState(false);
  const [sel, setSel] = useState(-1);
  const [oriented, setOriented] = useState<Color>('w');
  const [error, setError] = useState<string | null>(null);
  const [pgnText, setPgnText] = useState('');
  const [importColor, setImportColor] = useState<Color>('w');
  const [notice, setNotice] = useState<string | null>(null);
  const [fenInput, setFenInput] = useState('');
  const [fenStudy, setFenStudy] = useState<{ fen: string; ev: EvalResult | null; loading: boolean; orientation: Color } | null>(null);
  const pgnFileRef = useRef<HTMLInputElement>(null);
  const fenRunRef = useRef(0);
  const noticeTimer = useRef<number | null>(null);

  const runIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const runningRef = useRef(false);
  const pausedRef = useRef(false);
  const lastInputRef = useRef<ReviewInput | null>(null);
  const gamesRef = useRef(games);
  gamesRef.current = games;
  const totalMovesRef = useRef(0);
  const movesBoxRef = useRef<HTMLDivElement>(null);

  const speedRef = useRef(reviewSpeed);
  speedRef.current = reviewSpeed;
  const updateRef = useRef(onUpdateGame);
  updateRef.current = onUpdateGame;
  const drillsRef = useRef(onDrills);
  drillsRef.current = onDrills;

  const totalMoves = loaded?.moves.length ?? 0;
  totalMovesRef.current = totalMoves;

  useEffect(() => {
    if (selectedId === null) return;
    const rec = gamesRef.current.find((g) => g.id === selectedId);
    if (rec) loadRecord(rec);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  // Pause a running review when the user leaves this tab (so the live coach in “Chơi” is not blocked),
  // and resume it when the user comes back.
  useEffect(() => {
    if (!active) {
      if (runningRef.current) {
        runIdRef.current++;
        abortRef.current?.abort();
        runningRef.current = false;
        pausedRef.current = true;
        setRunning(false);
      }
      return;
    }
    if (pausedRef.current && lastInputRef.current) {
      pausedRef.current = false;
      void runReview(lastInputRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  useEffect(() => {
    const el = movesBoxRef.current;
    if (!el) return;
    const active = el.querySelector('.move-cell.selected') as HTMLElement | null;
    if (active) el.scrollTop = Math.max(0, active.offsetTop - el.clientHeight + active.clientHeight + 8);
  }, [sel, analyses]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.tagName === 'SELECT')) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSel((s) => Math.max(-1, s - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setSel((s) => Math.min(Math.max(-1, totalMovesRef.current - 1), s + 1));
      } else if (e.key === 'Home') {
        setSel(-1);
      } else if (e.key === 'End') {
        setSel(Math.max(-1, totalMovesRef.current - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);

  type ReviewInput = {
    id: string | null;
    title: string;
    resultText: string;
    outcome: 'win' | 'loss' | 'draw' | null;
    playerColor: Color;
    moves: Move[];
    positions: string[];
    turns: Color[];
  };

  async function runReview(input: ReviewInput) {
    runIdRef.current++;
    const runId = runIdRef.current;
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    lastInputRef.current = input;
    pausedRef.current = false;
    runningRef.current = true;

    const n = input.moves.length;
    const mt = speedRef.current === 'deep' ? 650 : 300;
    setLoaded({
      id: input.id,
      title: input.title,
      resultText: input.resultText,
      outcome: input.outcome,
      positions: input.positions,
      turns: input.turns,
      moves: input.moves,
      playerColor: input.playerColor,
    });
    setAnalyses(null);
    setSummary(null);
    setEvals([]);
    setSel(-1);
    setError(null);
    setOriented(input.playerColor);
    setDrillCount(0);
    setRunning(true);
    setProgressInfo({ done: 0, total: n + 1 });

    const results: (EvalResult | null)[] = new Array(n + 1).fill(null);
    for (let i = 0; i <= n; i++) {
      if (runId !== runIdRef.current || ac.signal.aborted) return;
      const fen = input.positions[i];
      const c = new Chess(fen);
      if (c.isGameOver()) {
        results[i] = terminalEval(c);
      } else {
        results[i] = await analyzePosition(fen, mt, ac.signal);
        if (runId !== runIdRef.current || ac.signal.aborted) return;
      }
      setProgressInfo({ done: i + 1, total: n + 1 });
      setEvals(results.slice());
    }
    if (runId !== runIdRef.current || ac.signal.aborted) return;
    runningRef.current = false;
    setRunning(false);
    if (results.some((r) => r === null)) {
      setError('Không thể phân tích ván này vì engine không phản hồi. Hãy thử lại.');
      return;
    }
    const { analyses: list, summary: sum } = reviewGame(input.moves, input.positions, results, input.playerColor);
    setAnalyses(list);
    setSummary(sum);
    const drills = drillsFromReview(list, input.positions, input.playerColor, {
      gameId: input.id,
      title: input.title,
      date: new Date().toISOString(),
    });
    setDrillCount(drills.length);
    if (drills.length) drillsRef.current(drills);
    const me = input.playerColor;
    const opp: Color = me === 'w' ? 'b' : 'w';
    if (input.id) {
      updateRef.current(input.id, {
        accuracy: sum.accuracy[me],
        accuracyOpp: sum.accuracy[opp],
        verdictCounts: sum.counts[me],
        opening: sum.opening,
        analyzedAt: new Date().toISOString(),
        reviewSpeed: speedRef.current,
      });
    }
  }

  function loadRecord(rec: GameRecord) {
    const c = new Chess();
    try {
      c.loadPgn(rec.pgn);
    } catch {
      setError('Không đọc được PGN của ván này.');
      setLoaded(null);
      return;
    }
    const moves = c.history({ verbose: true }) as Move[];
    if (!moves.length) {
      setError('Ván này không có nước đi nào để phân tích.');
      setLoaded(null);
      return;
    }
    const { positions, turns } = buildFromMoves(moves);
    void runReview({
      id: rec.id,
      title: `${rec.botName} (${rec.botElo})`,
      resultText: resultLabel(rec),
      outcome: rec.result,
      playerColor: rec.playerColor,
      moves,
      positions,
      turns,
    });
  }

  function chooseGame(id: string) {
    const rec = gamesRef.current.find((g) => g.id === id);
    if (!rec) return;
    if (id === selectedId) loadRecord(rec);
    else onSelect(id);
  }

  function closeGame() {
    closeGameSilently();
    setError(null);
  }

  function importPgnText(raw: string) {
    const text = raw.trim();
    if (!text) {
      setError('Hãy dán nội dung PGN hoặc chọn tệp .pgn trước.');
      return;
    }
    const c = new Chess();
    try {
      c.loadPgn(text);
    } catch {
      setError('PGN không hợp lệ. Hãy kiểm tra lại nội dung.');
      return;
    }
    const moves = c.history({ verbose: true }) as Move[];
    if (!moves.length) {
      setError('PGN không có nước đi nào.');
      return;
    }
    const { positions, turns } = buildFromMoves(moves);
    setPgnText('');
    setFenStudy(null);
    fenRunRef.current++;
    runIdRef.current++;
    onSelect(null);
    void runReview({
      id: null,
      title: 'Ván nhập từ PGN',
      resultText: `Bạn cầm ${importColor === 'w' ? 'Trắng' : 'Đen'}`,
      outcome: null,
      playerColor: importColor,
      moves,
      positions,
      turns,
    });
  }

  async function loadPgnFile(file: File) {
    try {
      importPgnText(await file.text());
    } catch {
      setError('Không đọc được tệp PGN.');
    }
  }

  function showNotice(text: string) {
    setNotice(text);
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 2600);
  }

  async function copyPgn() {
    if (!loaded) return;
    const text = pgnOf(loaded);
    if (!text) {
      showNotice('Không tạo được PGN.');
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      showNotice('Đã sao chép PGN.');
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        showNotice('Đã sao chép PGN.');
      } catch {
        showNotice('Không sao chép được PGN.');
      }
    }
  }

  function downloadPgn() {
    if (!loaded) return;
    const text = pgnOf(loaded);
    if (!text) {
      showNotice('Không tạo được PGN.');
      return;
    }
    downloadText('coach-co-van-dau.pgn', text, 'application/x-chess-pgn');
    showNotice('Đã tải tệp PGN.');
  }

  function analyzeFen() {
    const f = fenInput.trim();
    let c: Chess;
    try {
      c = new Chess(f);
    } catch {
      setError('FEN không hợp lệ. Hãy kiểm tra lại chuỗi FEN.');
      return;
    }
    setError(null);
    closeGameSilently();
    const fen = c.fen();
    const orientation = c.turn();
    setFenStudy({ fen, ev: null, loading: true, orientation });
    const id = ++fenRunRef.current;
    const mt = speedRef.current === 'deep' ? 650 : 300;
    void analyzePosition(fen, mt).then((res) => {
      if (fenRunRef.current !== id) return;
      setFenStudy({ fen, ev: res, loading: false, orientation });
    });
  }

  function closeGameSilently() {
    if (!loaded) return;
    runIdRef.current++;
    abortRef.current?.abort();
    setLoaded(null);
    setAnalyses(null);
    setSummary(null);
    setEvals([]);
    setRunning(false);
    onSelect(null);
  }

  const aByPly = useMemo(() => {
    const m = new Map<number, MoveAnalysis>();
    for (const a of analyses ?? []) m.set(a.ply, a);
    return m;
  }, [analyses]);

  const viewIdx = loaded ? Math.max(0, Math.min(loaded.positions.length - 1, sel + 1)) : 0;
  const viewFen = loaded ? loaded.positions[viewIdx] : undefined;
  const cur = sel >= 0 ? aByPly.get(sel + 1) ?? null : null;
  const evalRes = loaded ? evals[viewIdx] ?? null : null;
  const evalNow = loaded && evalRes ? evalToWhiteCp(evalRes, loaded.turns[viewIdx]) : null;

  const arrows: Arrow[] = [];
  if (cur) {
    if (cur.verdict !== 'book' && cur.verdict !== 'forced') {
      arrows.push({ from: cur.from, to: cur.to, color: VERDICT_META[cur.verdict].color });
    }
    if (cur.bestUci && cur.bestUci !== cur.uci) {
      arrows.unshift({ from: cur.bestUci.slice(0, 2), to: cur.bestUci.slice(2, 4), color: '#81b64c' });
    }
  }
  const lastMove = loaded && sel >= 0 ? { from: loaded.moves[sel].from, to: loaded.moves[sel].to } : null;

  const progressPct = progressInfo.total ? Math.round((progressInfo.done / progressInfo.total) * 100) : 0;
  const oppColor: Color = summary ? (summary.playerColor === 'w' ? 'b' : 'w') : 'b';

  const movePairs: { no: number; wIdx?: number; bIdx?: number }[] = [];
  if (loaded) {
    for (let i = 0; i < loaded.moves.length; i += 2) {
      movePairs.push({ no: i / 2 + 1, wIdx: i, bIdx: i + 1 < loaded.moves.length ? i + 1 : undefined });
    }
  }

  const speech = summary && loaded ? summarySpeech(summary, loaded.outcome) : null;
  const moveSpeechMood = cur ? moodForVerdict(cur.verdict) : running ? 'thinking' : 'idle';
  const moveSpeechKey = cur ? `mv-${sel}-${cur.verdict}` : null;

  // FEN study (single position): best move, evaluation and principal variation.
  const fenSan = fenStudy && fenStudy.ev ? uciPvToSan(fenStudy.fen, fenStudy.ev.pv) : [];
  const fenScore = fenStudy && fenStudy.ev ? evalToWhiteCp(fenStudy.ev, fenStudy.orientation) : null;
  const fenMoveNo = fenStudy ? new Chess(fenStudy.fen).moveNumber() : 1;
  const fenArrows: Arrow[] =
    fenStudy && fenStudy.ev?.bestMove
      ? [{ from: fenStudy.ev.bestMove.slice(0, 2), to: fenStudy.ev.bestMove.slice(2, 4), color: '#81b64c' }]
      : [];

  function moveCell(idx: number | undefined) {
    if (idx === undefined || !loaded) return <span className="move-cell empty">…</span>;
    const mv = loaded.moves[idx];
    const a = aByPly.get(idx + 1);
    const meta = a ? VERDICT_META[a.verdict] : null;
    return (
      <button
        className={`move-cell move-btn ${sel === idx ? 'selected' : ''}`}
        onClick={() => setSel(idx)}
        title={meta ? `${meta.vi}: ${a?.comment ?? ''}` : viSan(mv.san)}
      >
        {a && <VerdictIcon verdict={a.verdict} size={18} />}
        {viSan(mv.san)}
      </button>
    );
  }

  return (
    <div className="analyze-page">
      <div className="analyze-top">
        <div>
          <h1 className="page-title">Phân tích ván đấu</h1>
          <p className="page-sub">Coach nhận xét từng nước đi, chỉ ra sai lầm và cách sửa.</p>
        </div>
        <div className="analyze-tools">
          <div className="seg seg-small" title="Thời gian engine suy nghĩ cho mỗi nước">
            <button className={`seg-btn ${reviewSpeed === 'fast' ? 'active' : ''}`} onClick={() => onSpeedChange('fast')}>
              Nhanh
            </button>
            <button className={`seg-btn ${reviewSpeed === 'deep' ? 'active' : ''}`} onClick={() => onSpeedChange('deep')}>
              Kỹ
            </button>
          </div>
          {loaded && (
            <>
              {loaded.id && (
                <button
                  className="btn btn-soft btn-sm"
                  disabled={running || !aByPly.size}
                  onClick={() => {
                    const rec = gamesRef.current.find((g) => g.id === loaded.id);
                    if (rec) loadRecord(rec);
                  }}
                >
                  Phân tích lại
                </button>
              )}
              <button className="btn btn-soft btn-sm" onClick={() => void copyPgn()}>
                Sao chép PGN
              </button>
              <button className="btn btn-soft btn-sm" onClick={downloadPgn}>
                Tải PGN
              </button>
              <button className="btn btn-ghost btn-sm" onClick={closeGame}>
                Ván khác / Nhập PGN
              </button>
            </>
          )}
          {notice && <span className="tool-notice">{notice}</span>}
        </div>
      </div>

      {!loaded && fenStudy && (
        <div className="analyze-grid">
          <div className="board-col">
            <div className="game-info">
              <span className="game-info-title">Thế cờ tự nhập (FEN)</span>
              <span className="muted">· {fenStudy.orientation === 'w' ? 'Trắng' : 'Đen'} đi</span>
            </div>
            <div className="board-row">
              <EvalBar score={fenScore} orientation={fenStudy.orientation} />
              <div className="board-holder">
                <Board fen={fenStudy.fen} orientation={fenStudy.orientation} interactive={false} arrows={fenArrows} />
              </div>
            </div>
            <div className="board-controls nav-controls">
              <button
                className="btn btn-soft btn-icon"
                title="Lật bàn cờ"
                onClick={() => setFenStudy((s) => (s ? { ...s, orientation: s.orientation === 'w' ? 'b' : 'w' } : s))}
              >
                <FlipIcon />
              </button>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  fenRunRef.current++;
                  setFenStudy(null);
                }}
              >
                Đóng
              </button>
            </div>
          </div>
          <div className="side-col">
            <div className="card coach-card">
              <div className="card-head">
                <h2 className="card-title">Coach nhận xét</h2>
                <span className="muted small">Thế cờ FEN</span>
              </div>
              <CoachSpeech
                mood={fenStudy.loading ? 'thinking' : 'wise'}
                talkKey={`fen-${fenStudy.fen}-${fenStudy.loading ? 'load' : fenSan[0] ?? 'done'}`}
                size={84}
              >
                {fenStudy.loading ? (
                  <div className="bubble-thinking">
                    <span>Đang phân tích thế cờ</span>
                    <span className="tdots">
                      <i />
                      <i />
                      <i />
                    </span>
                  </div>
                ) : fenStudy.ev ? (
                  <>
                    <div className="bubble-head">
                      <b>Đánh giá:</b>
                      <span>{fenScore !== null ? formatScore(fenScore) : '—'}</span>
                      <span className="bubble-move">· {fenStudy.orientation === 'w' ? 'Trắng' : 'Đen'} đi</span>
                    </div>
                    <p className="bubble-text">
                      Nước tốt nhất cho bên đi là <b>{fenSan[0] ? viSan(fenSan[0]) : '—'}</b>.
                    </p>
                    {fenSan.length > 1 && (
                      <div className="bubble-pv">
                        <span className="bubble-note">Diễn biến chính: </span>
                        {formatPvLine(fenSan, fenStudy.orientation, fenMoveNo)}
                      </div>
                    )}
                  </>
                ) : (
                  <p className="bubble-text">Engine không phản hồi. Hãy thử lại.</p>
                )}
              </CoachSpeech>
            </div>
          </div>
        </div>
      )}

      {!loaded && !fenStudy && (
        <div className="analyze-empty">
          <div className="card">
            <h2 className="card-title">Chọn một ván để phân tích</h2>
            {games.length === 0 ? (
              <p className="muted">
                Bạn chưa có ván nào. Hãy chơi một ván với máy ở mục “Chơi”, hoặc dán PGN bên dưới để phân tích ván cờ ở nơi khác.
              </p>
            ) : (
              <div className="game-pick-list">
                {games.slice(0, 12).map((g) => (
                  <button key={g.id} className="game-pick" onClick={() => chooseGame(g.id)}>
                    <span className={`res-pill ${g.result}`}>{g.result === 'win' ? 'Thắng' : g.result === 'loss' ? 'Thua' : 'Hòa'}</span>
                    <span className="game-pick-main">
                      <b>
                        {g.playerColor === 'w' ? 'Trắng' : 'Đen'} vs {g.botName} ({g.botElo})
                      </b>
                      <small>
                        {formatDate(g.date)} · {Math.ceil(g.plies / 2)} nước
                        {typeof g.accuracy === 'number' ? ` · chính xác ${g.accuracy}%` : ''}
                      </small>
                    </span>
                    <span className="game-pick-go">Phân tích →</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="card">
            <h2 className="card-title">Hoặc dán PGN</h2>
            <textarea
              className="textarea"
              rows={5}
              placeholder={'Ví dụ:\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 ...'}
              value={pgnText}
              onChange={(e) => setPgnText(e.target.value)}
            />
            <div className="import-row">
              <label className="field-label" htmlFor="import-color">
                Bạn cầm:
              </label>
              <select id="import-color" className="select" value={importColor} onChange={(e) => setImportColor(e.target.value as Color)}>
                <option value="w">Trắng</option>
                <option value="b">Đen</option>
              </select>
              <button className="btn btn-green" onClick={() => importPgnText(pgnText)}>
                Phân tích PGN
              </button>
              <button className="btn btn-soft" onClick={() => pgnFileRef.current?.click()}>
                Chọn tệp .pgn
              </button>
              <input
                ref={pgnFileRef}
                type="file"
                accept=".pgn,.txt,application/x-chess-pgn,text/plain"
                className="visually-hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) void loadPgnFile(f);
                }}
              />
            </div>
            <p className="hint-text">PGN là văn bản ghi lại các nước đi của ván cờ. Bạn có thể dán PGN hoặc chọn tệp .pgn đã tải về.</p>
          </div>
          <div className="card">
            <h2 className="card-title">Hoặc xem nhanh một thế cờ (FEN)</h2>
            <div className="import-row">
              <input
                className="input fen-input"
                value={fenInput}
                placeholder="Dán chuỗi FEN, ví dụ: r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 1"
                onChange={(e) => setFenInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') analyzeFen();
                }}
              />
              <button className="btn btn-soft" onClick={analyzeFen}>
                Phân tích thế cờ
              </button>
            </div>
            <p className="hint-text">FEN mô tả một thế cờ bất kỳ. Coach sẽ cho biết đánh giá và nước tốt nhất, không cần cả ván.</p>
          </div>
          {error && <div className="error-box">{error}</div>}
        </div>
      )}

      {loaded && viewFen && (
        <div className="analyze-grid">
          <div className="board-col">
            <div className="game-info">
              <span className="game-info-title">Bạn cầm {loaded.playerColor === 'w' ? 'Trắng' : 'Đen'}</span>
              <span className="muted">· Đối thủ: {loaded.title}</span>
            </div>
            <div className="board-row">
              <EvalBar score={evalNow} orientation={oriented} />
              <div className="board-holder">
                <Board
                  fen={viewFen}
                  orientation={oriented}
                  interactive={false}
                  lastMove={lastMove}
                  arrows={arrows}
                  moveBadge={cur ? { square: cur.to, verdict: cur.verdict } : null}
                />
              </div>
            </div>
            <div className="board-controls nav-controls">
              <button className="btn btn-soft btn-icon" title="Về đầu ván" onClick={() => setSel(-1)} disabled={sel < 0}>
                ⏮
              </button>
              <button className="btn btn-soft btn-icon" title="Nước trước (←)" onClick={() => setSel((s) => Math.max(-1, s - 1))} disabled={sel < 0}>
                ◀
              </button>
              <button
                className="btn btn-soft btn-icon"
                title="Nước sau (→)"
                onClick={() => setSel((s) => Math.min(totalMoves - 1, s + 1))}
                disabled={sel >= totalMoves - 1}
              >
                ▶
              </button>
              <button
                className="btn btn-soft btn-icon"
                title="Tới cuối ván"
                onClick={() => setSel(totalMoves - 1)}
                disabled={sel >= totalMoves - 1}
              >
                ⏭
              </button>
              <button className="btn btn-soft btn-icon" title="Lật bàn cờ" onClick={() => setOriented((o) => (o === 'w' ? 'b' : 'w'))}>
                <FlipIcon />
              </button>
            </div>
          </div>

          <div className="side-col">
            {running && (
              <div className="card">
                <CoachSpeech mood="thinking" talkKey={`review-running-${loaded.id ?? 'pgn'}-${loaded.moves.length}`} size={80}>
                  <div className="bubble-thinking">
                    <span>Đang phân tích ván đấu</span>
                    <span className="tdots">
                      <i />
                      <i />
                      <i />
                    </span>
                  </div>
                </CoachSpeech>
                <div className="progress" style={{ marginTop: 12 }}>
                  <div className="progress-fill" style={{ width: `${progressPct}%` }} />
                </div>
                <p className="muted small">
                  Đã xem {Math.min(progressInfo.done, loaded.moves.length)}/{loaded.moves.length} nước ({progressPct}%). Bạn có thể xem trước các
                  nước đã phân tích.
                </p>
              </div>
            )}

            {error && <div className="error-box">{error}</div>}

            {summary && loaded && speech && (
              <div className="card summary-card">
                <CoachSpeech
                  mood={speech.mood}
                  talkKey={`sum-${loaded.id ?? 'pgn'}-${loaded.moves.length}-${analyses?.length ?? 0}`}
                  size={86}
                >
                  <p className="bubble-text">{speech.text}</p>
                </CoachSpeech>
                <div className="summary-head">
                  <div className="acc-block">
                    <div className="acc-value" style={{ color: pctColor(summary.accuracy[summary.playerColor]) }}>
                      {summary.accuracy[summary.playerColor]}%
                    </div>
                    <div className="acc-label">Bạn ({summary.playerColor === 'w' ? 'Trắng' : 'Đen'})</div>
                  </div>
                  <div className="acc-vs">vs</div>
                  <div className="acc-block">
                    <div className="acc-value" style={{ color: pctColor(summary.accuracy[oppColor]) }}>
                      {summary.accuracy[oppColor]}%
                    </div>
                    <div className="acc-label">Đối thủ ({oppColor === 'w' ? 'Trắng' : 'Đen'})</div>
                  </div>
                </div>
                <div className="summary-line">{loaded.resultText}</div>
                <div className="summary-line">
                  <span className="muted">Khai cuộc: </span>
                  {summary.opening}
                </div>
                <div className="verdict-tiles">
                  {VERDICT_ORDER.filter((v) => (summary.counts[summary.playerColor][v] ?? 0) > 0).map((v) => (
                    <div className="verdict-tile" key={v} title={VERDICT_META[v].vi}>
                      <div className="vt-top">
                        <VerdictIcon verdict={v} size={26} />
                        <span className="vt-count" style={{ color: VERDICT_META[v].color }}>
                          {summary.counts[summary.playerColor][v]}
                        </span>
                      </div>
                      <div className="vt-label" style={{ color: VERDICT_META[v].color }}>
                        {VERDICT_META[v].label}
                      </div>
                    </div>
                  ))}
                </div>
                {drillCount > 0 && (
                  <div className="summary-drills">
                    <span>
                      {drillCount} thế cờ bạn đi sai trong ván này đã được đưa vào <b>Luyện sai lầm</b>.
                    </span>
                    <button className="btn btn-green btn-sm" onClick={onPractice}>
                      Luyện ngay
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="card coach-card">
              <div className="card-head">
                <h2 className="card-title">Coach nhận xét</h2>
                {sel >= 0 && (
                  <span className="muted small">
                    Nước {Math.floor(sel / 2) + 1} · {sel % 2 === 0 ? 'Trắng' : 'Đen'}
                  </span>
                )}
              </div>
              <CoachSpeech mood={moveSpeechMood} talkKey={moveSpeechKey} size={88}>
                {cur ? (
                  <>
                    <div className="bubble-head">
                      <VerdictIcon verdict={cur.verdict} size={22} />
                      <b>{VERDICT_META[cur.verdict].label}</b>
                      <span className="bubble-move">· {cur.viSan}</span>
                    </div>
                    <p className="bubble-text">
                      <span className="bubble-reaction">{coachReaction(coach, cur.verdict, cur.ply)} </span>
                      {cur.comment}
                    </p>
                    {cur.bestSan && cur.bestSan !== cur.san && (
                      <div className="bubble-best">
                        Nước tốt nhất: <b>{cur.bestViSan}</b>
                        {cur.bestUci && cur.verdict !== 'book' && cur.verdict !== 'forced' && (
                          <span className="bubble-note"> (mũi tên xanh lá)</span>
                        )}
                      </div>
                    )}
                    {cur.pvSan.length > 1 && (
                      <div className="bubble-pv">
                        <span className="bubble-note">Diễn biến chính: </span>
                        {formatPvLine(cur.pvSan, cur.color, cur.moveNumber)}
                      </div>
                    )}
                  </>
                ) : running ? (
                  <div className="bubble-thinking">
                    <span>Nước này đang được phân tích</span>
                    <span className="tdots">
                      <i />
                      <i />
                      <i />
                    </span>
                  </div>
                ) : (
                  <p className="bubble-text">
                    {sel === -1
                      ? 'Đang ở thế cờ ban đầu. Bấm ▶ hoặc nhấn phím mũi tên phải để xem từng nước, hoặc nhấn vào một nước bất kỳ trong biên bản.'
                      : 'Chưa có nhận xét cho nước này.'}
                  </p>
                )}
              </CoachSpeech>
            </div>

            {summary && summary.advice.length > 0 && (
              <div className="card advice-card">
                <h2 className="card-title">Lời khuyên của coach</h2>
                <ul className="advice-list">
                  {summary.advice.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="card moves-card">
              <div className="card-head">
                <h2 className="card-title">Biên bản</h2>
                <span className="muted small">{loaded.moves.length} nước</span>
              </div>
              <div className="moves-box analyze-moves" ref={movesBoxRef}>
                {movePairs.map((p) => (
                  <div className="move-row" key={p.no}>
                    <span className="move-no">{p.no}.</span>
                    {moveCell(p.wIdx)}
                    {moveCell(p.bIdx)}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
