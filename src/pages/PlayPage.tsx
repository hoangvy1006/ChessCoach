import { useEffect, useRef, useState } from 'react';
import { Chess, type Move } from 'chess.js';
import Board, { type BoardMove } from '../components/Board';
import EvalBar from '../components/EvalBar';
import CoachSpeech from '../components/CoachSpeech';
import VerdictIcon from '../components/VerdictIcon';
import { BulbIcon, FlipIcon } from '../components/Icons';
import CoachPicker from '../components/CoachPicker';
import { coachReaction, useCoach } from '../lib/coaches';
import { moodForVerdict, type CoachMood } from '../lib/coachSpeech';
import { BOT_LEVELS, START_FEN, analyzePosition, botEngine } from '../lib/engine';
import { VERDICT_META, analyzeMove, evalToWhiteCp, exactOpeningName, viSan } from '../lib/coach';
import { openingNameFor } from '../lib/openings';
import { newId } from '../lib/storage';
import type { Arrow, Color, EvalResult, GameRecord, GameResult, Settings, Verdict } from '../lib/types';

const LIVE_MS = 350;
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

type LiveFeedback = {
  ply: number;
  verdict: Verdict;
  viSan: string;
  comment: string;
  arrows: Arrow[];
  bestViSan: string | null;
  to: string;
};

type GameOver = { record: GameRecord; title: string; sub: string };

type Props = {
  settings: Settings;
  playerName: string;
  updateSettings: (patch: Partial<Settings>) => void;
  saveGame: (rec: GameRecord) => void;
  onAnalyze: (id: string) => void;
};

function buildPgn(moves: Move[]): string {
  const c = new Chess();
  for (const m of moves) {
    try {
      c.move({ from: m.from, to: m.to, promotion: m.promotion });
    } catch {
      break;
    }
  }
  return c.pgn();
}

export default function PlayPage({ settings, playerName, updateSettings, saveGame, onAnalyze }: Props) {
  const coach = useCoach();
  const [phase, setPhase] = useState<'setup' | 'playing'>('setup');
  const [sideSel, setSideSel] = useState<'w' | 'b' | 'random'>(settings.side);
  const [levelSel, setLevelSel] = useState<number>(settings.botLevel);
  const [playerColor, setPlayerColor] = useState<Color>('w');
  const [flipped, setFlipped] = useState(false);

  const [positions, setPositions] = useState<string[]>([START_FEN]);
  const [moves, setMoves] = useState<Move[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [live, setLive] = useState<LiveFeedback | null>(null);
  const [verdicts, setVerdicts] = useState<Record<number, Verdict>>({});
  const [thinking, setThinking] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [evalScore, setEvalScore] = useState<number | null>(null);
  const [hint, setHint] = useState<{ from: string; to: string; text: string } | null>(null);
  const [hintBusy, setHintBusy] = useState(false);
  const [over, setOver] = useState<GameOver | null>(null);
  const [showOver, setShowOver] = useState(false);
  const movesBoxRef = useRef<HTMLDivElement>(null);

  const g = useRef({
    session: 0,
    positions: [START_FEN],
    moves: [] as Move[],
    playerColor: 'w' as Color,
    level: 1,
    over: false,
    thinking: false,
    abort: null as AbortController | null,
    before: null as null | { fen: string; promise: Promise<EvalResult | null> },
    /** Last analyzed position after the player's move (= before the bot's reply), for "Miss" detection. */
    lastAfter: null as null | { fen: string; result: EvalResult },
  });

  const fen = positions[positions.length - 1];
  const orientation: 'w' | 'b' = flipped ? (playerColor === 'w' ? 'b' : 'w') : playerColor;

  useEffect(() => {
    if (movesBoxRef.current) movesBoxRef.current.scrollTop = movesBoxRef.current.scrollHeight;
  }, [moves.length]);

  function sync() {
    setPositions(g.current.positions.slice());
    setMoves(g.current.moves.slice());
  }

  function cancelCoach() {
    g.current.abort?.abort();
    g.current.abort = new AbortController();
  }

  function coachEval(fenToEval: string): Promise<EvalResult | null> {
    const ac = g.current.abort ?? (g.current.abort = new AbortController());
    return analyzePosition(fenToEval, LIVE_MS, ac.signal);
  }

  function kickoffTurn(session: number) {
    const cur = g.current;
    if (cur.session !== session || cur.over) return;
    const f = cur.positions[cur.positions.length - 1];
    const c = new Chess(f);
    if (c.isGameOver() || c.turn() !== cur.playerColor) return;
    const promise = coachEval(f);
    cur.before = { fen: f, promise };
    void promise.then((res) => {
      if (cur.session !== session || cur.before?.fen !== f) return;
      if (res) setEvalScore(evalToWhiteCp(res, cur.playerColor));
    });
  }

  function finishGame(result: GameResult, sub: string, title: string, session: number) {
    const cur = g.current;
    if (cur.session !== session || cur.over) return;
    cur.over = true;
    const level = BOT_LEVELS[cur.level] ?? BOT_LEVELS[1];
    const rec: GameRecord = {
      id: newId(),
      date: new Date().toISOString(),
      playerColor: cur.playerColor,
      botLevel: level.id,
      botName: level.name,
      botElo: level.elo,
      result,
      reason: sub,
      plies: cur.moves.length,
      pgn: buildPgn(cur.moves),
    };
    saveGame(rec);
    const info: GameOver = { record: rec, title, sub };
    setOver(info);
    setShowOver(true);
    setThinking(false);
  }

  function checkEnd(c: Chess, session: number): boolean {
    const cur = g.current;
    if (cur.session !== session) return false;
    if (c.isCheckmate()) {
      const winner: Color = c.turn() === 'w' ? 'b' : 'w';
      const win = winner === cur.playerColor;
      finishGame(
        win ? 'win' : 'loss',
        win ? 'Chiếu hết! Bạn đã hạ gục đối thủ.' : 'Bạn bị chiếu hết. Hãy xem lại ván đấu để rút kinh nghiệm.',
        win ? 'Bạn thắng!' : 'Bạn thua',
        session,
      );
      return true;
    }
    if (c.isStalemate()) {
      finishGame('draw', 'Hết nước đi hợp lệ (stalemate).', 'Hòa cờ', session);
      return true;
    }
    if (c.isInsufficientMaterial()) {
      finishGame('draw', 'Không đủ lực lượng để chiếu hết.', 'Hòa cờ', session);
      return true;
    }
    if (c.isThreefoldRepetition()) {
      finishGame('draw', 'Ba lần lặp lại cùng một thế cờ.', 'Hòa cờ', session);
      return true;
    }
    if ((c as unknown as { isDrawByFiftyMoves?: () => boolean }).isDrawByFiftyMoves?.()) {
      finishGame('draw', 'Luật 50 nước: không bắt quân và không đi tốt.', 'Hòa cờ', session);
      return true;
    }
    if (c.isDraw()) {
      finishGame('draw', 'Ván cờ kết thúc với kết quả hòa.', 'Hòa cờ', session);
      return true;
    }
    return false;
  }

  async function botMove(session: number) {
    const cur = g.current;
    if (cur.session !== session || cur.over) return;
    const f = cur.positions[cur.positions.length - 1];
    const c = new Chess(f);
    if (c.isGameOver()) return;
    const legal = c.moves({ verbose: true }) as Move[];
    if (!legal.length) return;
    cur.thinking = true;
    setThinking(true);
    const level = BOT_LEVELS[cur.level] ?? BOT_LEVELS[1];
    let uci: string | null = null;
    if (level.random > 0 && Math.random() < level.random) {
      const pick = legal[Math.floor(Math.random() * legal.length)];
      uci = pick.from + pick.to + (pick.promotion ?? '');
    } else {
      const res = await botEngine().go(f, { go: level.go, skill: level.skill });
      uci = res?.bestMove ?? null;
    }
    if (cur.session !== session || cur.over) return;
    cur.thinking = false;
    setThinking(false);
    if (!uci) {
      const pick = legal[Math.floor(Math.random() * legal.length)];
      uci = pick.from + pick.to + (pick.promotion ?? '');
    }
    let mv: Move;
    try {
      mv = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] as 'q' | 'r' | 'b' | 'n' | undefined });
    } catch {
      const pick = legal[Math.floor(Math.random() * legal.length)];
      mv = c.move({ from: pick.from, to: pick.to, promotion: pick.promotion });
    }
    cur.positions.push(c.fen());
    cur.moves.push(mv);
    sync();
    setLastMove({ from: mv.from, to: mv.to });
    const ended = checkEnd(c, session);
    if (!ended) kickoffTurn(session);
  }

  type FeedbackArgs = {
    prevFen: string;
    newFen: string;
    move: Move;
    plyIndex: number;
    sansUpTo: string[];
    onlyMove: boolean;
    prevTo: string | null;
    session: number;
  };

  async function runFeedback(args: FeedbackArgs) {
    const cur = g.current;
    const { prevFen, newFen, move, plyIndex, sansUpTo, onlyMove, prevTo, session } = args;
    setAnalyzing(true);
    const beforeP = cur.before && cur.before.fen === prevFen ? cur.before.promise : coachEval(prevFen);
    const afterP = coachEval(newFen);
    const [eb, ea] = await Promise.all([beforeP, afterP]);
    if (cur.session !== session) return;
    setAnalyzing(false);
    if (!eb || !ea) return;
    const fenBeforeOpp = plyIndex >= 2 ? cur.positions[plyIndex - 2] : null;
    const evalPrev = cur.lastAfter && fenBeforeOpp && cur.lastAfter.fen === fenBeforeOpp ? cur.lastAfter.result : null;
    cur.lastAfter = { fen: newFen, result: ea };
    const isBook = plyIndex <= 12 && exactOpeningName(sansUpTo) !== null;
    const a = analyzeMove({
      ply: plyIndex,
      move,
      fenBefore: prevFen,
      fenAfter: newFen,
      evalBefore: eb,
      evalAfter: ea,
      isBook,
      onlyMove,
      openingName: isBook ? exactOpeningName(sansUpTo) : null,
      prevTo,
      evalPrev,
    });
    setEvalScore(a.scoreAfter);
    const arrows: Arrow[] = [];
    const severe = a.verdict === 'inaccuracy' || a.verdict === 'mistake' || a.verdict === 'blunder' || a.verdict === 'miss';
    if (a.verdict !== 'book' && a.verdict !== 'forced') {
      arrows.push({ from: a.from, to: a.to, color: VERDICT_META[a.verdict].color });
    }
    if (severe || a.verdict === 'excellent' || a.verdict === 'good') {
      if (a.bestUci && a.bestUci !== a.uci) {
        arrows.unshift({ from: a.bestUci.slice(0, 2), to: a.bestUci.slice(2, 4), color: '#81b64c' });
      }
    }
    setLive({ ply: plyIndex, verdict: a.verdict, viSan: a.viSan, comment: a.comment, arrows, bestViSan: severe ? a.bestViSan : null, to: a.to });
    setVerdicts((prev) => ({ ...prev, [plyIndex]: a.verdict }));
  }

  function startGame(choice: 'w' | 'b' | 'random', level: number, save = true) {
    const pc: Color = choice === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : choice;
    const cur = g.current;
    cur.session++;
    cur.positions = [START_FEN];
    cur.moves = [];
    cur.playerColor = pc;
    cur.level = level;
    cur.over = false;
    cur.thinking = false;
    cur.before = null;
    cancelCoach();
    setPlayerColor(pc);
    setLive(null);
    setVerdicts({});
    setLastMove(null);
    setHint(null);
    setHintBusy(false);
    setThinking(false);
    setAnalyzing(false);
    setEvalScore(null);
    setOver(null);
    setShowOver(false);
    sync();
    setPhase('playing');
    if (save) updateSettings({ side: choice, botLevel: level });
    const s = cur.session;
    if (pc === 'b') void botMove(s);
    else kickoffTurn(s);
  }

  function onUserMove(mv: BoardMove) {
    const cur = g.current;
    if (phase !== 'playing' || cur.over || cur.thinking) return;
    const f = cur.positions[cur.positions.length - 1];
    const c = new Chess(f);
    if (c.turn() !== cur.playerColor) return;
    let move: Move;
    try {
      move = c.move({ from: mv.from, to: mv.to, promotion: mv.promotion });
    } catch {
      return;
    }
    const session = cur.session;
    const prevFen = f;
    const newFen = c.fen();
    const plyIndex = cur.moves.length + 1;
    const sansUpTo = [...cur.moves.map((m) => m.san), move.san];
    const prevTo = cur.moves.length ? cur.moves[cur.moves.length - 1].to : null;
    let onlyMove = false;
    try {
      onlyMove = new Chess(prevFen).moves().length === 1;
    } catch {
      onlyMove = false;
    }
    cur.before = null;
    cur.positions.push(newFen);
    cur.moves.push(move);
    sync();
    setLastMove({ from: move.from, to: move.to });
    setHint(null);
    setLive(null);
    void runFeedback({ prevFen, newFen, move, plyIndex, sansUpTo, onlyMove, prevTo, session });
    const ended = checkEnd(c, session);
    if (!ended) void botMove(session);
  }

  async function showHint() {
    const cur = g.current;
    if (phase !== 'playing' || cur.over || cur.thinking || hintBusy) return;
    const f = cur.positions[cur.positions.length - 1];
    const c = new Chess(f);
    if (c.turn() !== cur.playerColor) return;
    const session = cur.session;
    setHintBusy(true);
    const res = await (cur.before && cur.before.fen === f ? cur.before.promise : coachEval(f));
    if (cur.session !== session) return;
    setHintBusy(false);
    if (!res || !res.bestMove) return;
    const uci = res.bestMove;
    const mv = (c.moves({ verbose: true }) as Move[]).find(
      (m) => m.from === uci.slice(0, 2) && m.to === uci.slice(2, 4) && (!uci[4] || m.promotion === uci[4]),
    );
    if (!mv) return;
    setHint({
      from: mv.from,
      to: mv.to,
      text: `Gợi ý: thử nghĩ tới nước ${viSan(mv.san)}. Hãy tự tìm lý do vì sao nước này tốt trước khi đi nhé.`,
    });
  }

  function undo() {
    const cur = g.current;
    if (phase !== 'playing' || !cur.moves.length) return;
    cur.session++;
    cancelCoach();
    cur.before = null;
    cur.thinking = false;
    cur.over = false;
    const pop = () => {
      cur.moves.pop();
      cur.positions.pop();
    };
    pop();
    if (cur.moves.length) {
      const c2 = new Chess(cur.positions[cur.positions.length - 1]);
      if (c2.turn() !== cur.playerColor) pop();
    }
    const c = new Chess(cur.positions[cur.positions.length - 1]);
    const lm = cur.moves[cur.moves.length - 1];
    sync();
    setLastMove(lm ? { from: lm.from, to: lm.to } : null);
    setLive(null);
    setHint(null);
    setThinking(false);
    setAnalyzing(false);
    setOver(null);
    setShowOver(false);
    setEvalScore(null);
    setVerdicts((prev) => {
      const next: Record<number, Verdict> = {};
      for (const [k, v] of Object.entries(prev)) if (Number(k) <= cur.moves.length) next[Number(k)] = v;
      return next;
    });
    const s = cur.session;
    if (!c.isGameOver()) kickoffTurn(s);
  }

  function resign() {
    const cur = g.current;
    if (phase !== 'playing' || cur.over) return;
    if (!window.confirm('Bạn có chắc muốn xin thua không?')) return;
    finishGame('loss', 'Bạn đã xin thua.', 'Bạn thua', cur.session);
  }

  const level = BOT_LEVELS[playerColor === 'w' && phase === 'playing' ? g.current.level : levelSel] ?? BOT_LEVELS[1];
  const bottomColor: Color = orientation;
  const topColor: Color = orientation === 'w' ? 'b' : 'w';
  const turn: Color = new Chess(fen).turn();
  const playing = phase === 'playing';

  const arrows: Arrow[] = hint
    ? [{ from: hint.from, to: hint.to, color: '#81b64c' }]
    : settings.coachLive && live
      ? live.arrows
      : [];

  // Badge on the player's last analyzed move, while that piece is still standing where it landed.
  const moveBadge =
    settings.coachLive && live && moves[live.ply - 1]?.to === live.to && moves.slice(live.ply).every((m) => m.from !== live.to && m.to !== live.to)
      ? { square: live.to, verdict: live.verdict }
      : null;

  const movePairs: { no: number; white?: Move; black?: Move; wPly: number; bPly: number }[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    movePairs.push({ no: i / 2 + 1, white: moves[i], black: moves[i + 1], wPly: i + 1, bPly: i + 2 });
  }

  const setupOrientation: 'w' | 'b' = sideSel === 'b' ? 'b' : 'w';

  // What the animated coach says and how it looks.
  const speechMood: CoachMood = hint
    ? 'hint'
    : !settings.coachLive
      ? 'idle'
      : analyzing
        ? 'thinking'
        : live
          ? moodForVerdict(live.verdict)
          : over
            ? 'wise'
            : thinking
              ? 'thinking'
              : 'idle';
  const speechKey: string | null = hint
    ? `hint-${hint.from}-${hint.to}`
    : !settings.coachLive
      ? null
      : analyzing
        ? `thinking-${moves.length}`
        : live
          ? `live-${live.ply}-${live.verdict}`
          : over
            ? 'over'
            : thinking
              ? `bot-${moves.length}`
              : null;
  const bubbleContent = hint ? (
    <div className="bubble-hint">
      <BulbIcon />
      <span>{hint.text}</span>
    </div>
  ) : !settings.coachLive ? (
    <p className="bubble-text">
      Coach trực tiếp đang tắt. Bật công tắc “Trực tiếp” để nhận gợi ý và nhận xét sau mỗi nước đi. Bạn vẫn có thể bấm “Gợi ý” khi cần.
    </p>
  ) : analyzing ? (
    <div className="bubble-thinking">
      <span>Đang phân tích nước đi của bạn</span>
      <span className="tdots">
        <i />
        <i />
        <i />
      </span>
    </div>
  ) : live ? (
    <>
      <div className="bubble-head">
        <VerdictIcon verdict={live.verdict} size={22} />
        <b>{VERDICT_META[live.verdict].label}</b>
        <span className="bubble-move">
          · Nước {Math.ceil(live.ply / 2)}: {live.viSan}
        </span>
      </div>
      <p className="bubble-text">
        <span className="bubble-reaction">{coachReaction(coach, live.verdict, live.ply)} </span>
        {live.comment}
      </p>
      {live.bestViSan && (
        <div className="bubble-best">
          Nước tốt nhất: <b>{live.bestViSan}</b>
        </div>
      )}
    </>
  ) : over ? (
    <p className="bubble-text">Ván đấu đã kết thúc. Hãy bấm “Phân tích ván đấu” để xem nhận xét chi tiết cho từng nước.</p>
  ) : thinking ? (
    <div className="bubble-thinking">
      <span>Đối thủ đang suy nghĩ</span>
      <span className="tdots">
        <i />
        <i />
        <i />
      </span>
    </div>
  ) : (
    <p className="bubble-text">Lượt của bạn. Hãy đi một nước — coach sẽ nhận xét ngay sau đó.</p>
  );

  function playerRow(color: Color) {
    const isMe = color === playerColor && playing;
    const bot = BOT_LEVELS[g.current.level] ?? BOT_LEVELS[1];
    const name = isMe ? playerName || 'Người chơi' : `${bot.name} (${bot.elo})`;
    const sub = isMe ? 'Bạn' : 'Máy';
    const active = playing && !over && turn === color;
    return (
      <div className={`player-row ${active ? 'active' : ''}`}>
        <span className={`avatar ${color}`}>{color === 'w' ? '♔' : '♚'}</span>
        <div className="player-meta">
          <div className="player-name">{name}</div>
          <div className="player-sub">
            {sub}
            {active && thinking && !isMe ? ' · đang suy nghĩ…' : active && !isMe ? '' : active ? ' · lượt của bạn' : ''}
          </div>
        </div>
        {active && <span className="turn-dot" />}
      </div>
    );
  }

  return (
    <div className="play-page">
      <div className="play-grid">
        <div className="board-col">
          {playing && playerRow(topColor)}
          {!playing && (
            <div className="player-row">
              <span className="avatar b">♚</span>
              <div className="player-meta">
                <div className="player-name">{BOT_LEVELS[levelSel].name} ({BOT_LEVELS[levelSel].elo})</div>
                <div className="player-sub">Máy · chờ bắt đầu</div>
              </div>
            </div>
          )}
          <div className="board-row">
            {playing && settings.evalBar && <EvalBar score={evalScore} orientation={orientation} />}
            <div className="board-holder">
              <Board
                fen={playing ? fen : START_FEN}
                orientation={playing ? orientation : setupOrientation}
                interactive={playing && !over && !thinking && turn === playerColor}
                onMove={onUserMove}
                lastMove={playing ? lastMove : null}
                arrows={playing ? arrows : []}
                moveBadge={playing ? moveBadge : null}
              />
            </div>
          </div>
          {playing && playerRow(bottomColor)}
          {!playing && (
            <div className="player-row">
              <span className="avatar w">♔</span>
              <div className="player-meta">
                <div className="player-name">{playerName || 'Người chơi'}</div>
                <div className="player-sub">Bạn · chờ bắt đầu</div>
              </div>
            </div>
          )}
          {playing && (
            <div className="board-controls">
              <button className="btn btn-soft" onClick={showHint} disabled={thinking || !!over || hintBusy || turn !== playerColor}>
                <BulbIcon /> {hintBusy ? 'Đang tìm…' : 'Gợi ý'}
              </button>
              <button className="btn btn-soft" onClick={undo} disabled={!moves.length}>
                ↩ Đi lại
              </button>
              <button className="btn btn-soft" onClick={() => setFlipped((f) => !f)}>
                <FlipIcon /> Lật bàn
              </button>
              {!over && (
                <button className="btn btn-ghost btn-sm resign-btn" onClick={resign}>
                  Xin thua
                </button>
              )}
            </div>
          )}
        </div>

        <div className="side-col">
          {!playing && (
            <div className="card setup-card">
              <h2 className="card-title">Ván mới</h2>
              <div className="field">
                <div className="field-label">Bạn cầm quân</div>
                <div className="seg">
                  <button className={`seg-btn ${sideSel === 'w' ? 'active' : ''}`} onClick={() => setSideSel('w')}>
                    ♔ Trắng
                  </button>
                  <button className={`seg-btn ${sideSel === 'b' ? 'active' : ''}`} onClick={() => setSideSel('b')}>
                    ♚ Đen
                  </button>
                  <button className={`seg-btn ${sideSel === 'random' ? 'active' : ''}`} onClick={() => setSideSel('random')}>
                    Ngẫu nhiên
                  </button>
                </div>
              </div>
              <div className="field">
                <div className="field-label">Đối thủ (máy)</div>
                <div className="level-list">
                  {BOT_LEVELS.map((l) => (
                    <button key={l.id} className={`level-item ${levelSel === l.id ? 'active' : ''}`} onClick={() => setLevelSel(l.id)}>
                      <span className="level-avatar">🤖</span>
                      <span className="level-info">
                        <span className="level-name">
                          {l.name} <em>{l.elo}</em>
                        </span>
                        <span className="level-desc">{l.desc}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="field">
                <div className="field-label">Huấn luyện viên</div>
                <CoachPicker compact value={coach.id} onChange={(coachId) => updateSettings({ coachId })} />
              </div>
              <button className="btn btn-green btn-big" onClick={() => startGame(sideSel, levelSel)}>
                Bắt đầu chơi
              </button>
              <p className="hint-text">
                Mẹo: bật “Coach trực tiếp” để nhận xét ngay sau mỗi nước đi của bạn. Bạn có thể tắt bất cứ lúc nào.
              </p>
            </div>
          )}

          {playing && (
            <>
              <div className="card coach-card">
                <div className="card-head">
                  <h2 className="card-title">Huấn luyện viên · {coach.name}</h2>
                  <label className="switch" title="Bật/tắt nhận xét trực tiếp trong ván">
                    <input
                      type="checkbox"
                      checked={settings.coachLive}
                      onChange={(e) => updateSettings({ coachLive: e.target.checked })}
                    />
                    <span className="switch-track" />
                    <span className="switch-label">Trực tiếp</span>
                  </label>
                </div>

                <CoachSpeech mood={speechMood} talkKey={speechKey} size={92}>
                  {bubbleContent}
                </CoachSpeech>
              </div>

              <div className="card moves-card">
                <div className="card-head">
                  <h2 className="card-title">Biên bản ván đấu</h2>
                  {moves.length > 0 && (
                    <span className="muted small">
                      {openingNameFor(moves.map((m) => m.san).slice(0, 12)) ?? ''}
                    </span>
                  )}
                </div>
                <div className="moves-box" ref={movesBoxRef}>
                  {moves.length === 0 && <div className="moves-empty">Chưa có nước đi nào.</div>}
                  {movePairs.map((pair) => (
                    <div className="move-row" key={pair.no}>
                      <span className="move-no">{pair.no}.</span>
                      <span className="move-cell">
                        {pair.white && (
                          <>
                            {verdicts[pair.wPly] && <VerdictIcon verdict={verdicts[pair.wPly]} size={18} />}
                            {viSan(pair.white.san)}
                          </>
                        )}
                      </span>
                      <span className="move-cell">
                        {pair.black && (
                          <>
                            {verdicts[pair.bPly] && <VerdictIcon verdict={verdicts[pair.bPly]} size={18} />}
                            {viSan(pair.black.san)}
                          </>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
                {over && (
                  <div className="over-actions">
                    <button className="btn btn-green" onClick={() => onAnalyze(over.record.id)}>
                      Phân tích ván đấu
                    </button>
                    <button className="btn btn-soft" onClick={() => startGame(playerColor, g.current.level, false)}>
                      Chơi lại
                    </button>
                    <button
                      className="btn btn-soft"
                      onClick={() => {
                        setPhase('setup');
                        setShowOver(false);
                      }}
                    >
                      Ván mới
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {showOver && over && (
        <div className="modal-overlay" onClick={() => setShowOver(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className={`result-badge ${over.record.result}`}>
              {over.record.result === 'win' ? '♛' : over.record.result === 'loss' ? '♟' : '½'}
            </div>
            <h2 className="modal-title">{over.title}</h2>
            <p className="modal-sub">{over.sub}</p>
            <p className="modal-meta">
              Đối thủ: {over.record.botName} ({over.record.botElo}) · {Math.ceil(over.record.plies / 2)} nước · Bạn cầm{' '}
              {over.record.playerColor === 'w' ? 'Trắng' : 'Đen'}
            </p>
            <div className="modal-actions">
              <button className="btn btn-green btn-big" onClick={() => onAnalyze(over.record.id)}>
                Phân tích ván đấu
              </button>
              <button className="btn btn-soft" onClick={() => startGame(playerColor, g.current.level, false)}>
                Chơi lại
              </button>
              <button className="btn btn-ghost" onClick={() => setShowOver(false)}>
                Xem bàn cờ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
