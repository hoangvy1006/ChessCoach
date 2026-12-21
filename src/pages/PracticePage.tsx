import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import Board, { type BoardMove } from '../components/Board';
import CoachSpeech from '../components/CoachSpeech';
import VerdictIcon from '../components/VerdictIcon';
import { VERDICT_META, viSan } from '../lib/coach';
import type { CoachMood } from '../lib/coachSpeech';
import { BOX_DAYS, MASTERED_BOX, drillStats, judgeDrillMove, practiceQueue } from '../lib/drills';
import { analyzePosition } from '../lib/engine';
import type { Arrow, Drill } from '../lib/types';

type Props = {
  drills: Drill[];
  onAttempt: (id: string, clean: boolean) => void;
  onRemove: (id: string) => void;
  onGoAnalyze: () => void;
};

const SESSION_SIZE = 10;
const GREEN = '#81b64c';
const DAY = 24 * 60 * 60 * 1000;

function dueLabel(d: Drill, now: number): string {
  const t = new Date(d.due).getTime() - now;
  if (t <= 0) return 'Đến hạn';
  const days = Math.ceil(t / DAY);
  return days <= 1 ? 'Ngày mai' : `Sau ${days} ngày`;
}

function moveLabel(d: Drill): string {
  return `${d.source.moveNumber}${d.color === 'w' ? '.' : '...'} ${viSan(d.playedSan)}`;
}

type Status = 'solving' | 'checking' | 'solved' | 'revealed';
type Feedback = { type: 'ok' | 'wrong' | 'hint'; text: string };

type TrainerProps = {
  drill: Drill;
  index: number;
  total: number;
  onResult: (clean: boolean) => void;
  onNext: () => void;
  onExit: () => void;
};

function Trainer({ drill, index, total, onResult, onNext, onExit }: TrainerProps) {
  const [boardFen, setBoardFen] = useState(drill.fen);
  const [status, setStatus] = useState<Status>('solving');
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [arrows, setArrows] = useState<Arrow[]>([]);
  const [highlights, setHighlights] = useState<string[]>([]);
  const [wrong, setWrong] = useState(0);
  const [hinted, setHinted] = useState(false);
  const reported = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const resetTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      abortRef.current?.abort();
      if (resetTimer.current) window.clearTimeout(resetTimer.current);
    },
    [],
  );

  function report(clean: boolean) {
    if (reported.current) return;
    reported.current = true;
    onResult(clean);
  }

  const bestArrow: Arrow = { from: drill.bestUci.slice(0, 2), to: drill.bestUci.slice(2, 4), color: GREEN };

  function backToStart(delay: number) {
    if (resetTimer.current) window.clearTimeout(resetTimer.current);
    resetTimer.current = window.setTimeout(() => {
      setBoardFen(drill.fen);
      setLastMove(null);
    }, delay);
  }

  async function onMove(mv: BoardMove) {
    if (status !== 'solving') return;
    const c = new Chess(drill.fen);
    let played;
    try {
      played = c.move({ from: mv.from, to: mv.to, promotion: mv.promotion });
    } catch {
      return;
    }
    const uci = played.from + played.to + (played.promotion ?? '');
    setBoardFen(c.fen());
    setLastMove({ from: played.from, to: played.to });

    let verdict = judgeDrillMove(drill, uci, null);
    if (verdict === null) {
      setStatus('checking');
      setFeedback({ type: 'hint', text: `Đang kiểm tra nước ${viSan(played.san)}…` });
      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;
      const ev = await analyzePosition(c.fen(), 600, ac.signal);
      if (ac.signal.aborted) return;
      if (!ev) {
        setFeedback({ type: 'wrong', text: 'Engine chưa kiểm tra được nước này. Hãy thử lại nhé.' });
        setStatus('solving');
        backToStart(900);
        return;
      }
      verdict = judgeDrillMove(drill, uci, ev) ?? 'wrong';
    }

    if (verdict === 'best' || verdict === 'good') {
      setStatus('solved');
      setArrows([bestArrow]);
      setHighlights([]);
      setFeedback({
        type: 'ok',
        text:
          verdict === 'best'
            ? `Chính xác! ${viSan(played.san)} là nước tốt nhất ở thế này.`
            : `Nước tốt! ${viSan(played.san)} cũng giữ được thế cờ. Engine thích ${viSan(drill.bestSan)} nhất.`,
      });
      report(wrong === 0 && !hinted);
      return;
    }

    setWrong((n) => n + 1);
    setStatus('solving');
    setFeedback({
      type: 'wrong',
      text:
        verdict === 'played'
          ? `Đây chính là nước bạn đã đi trong ván (${VERDICT_META[drill.verdict].vi.toLowerCase()}). Thử nước khác nhé.`
          : `Chưa đúng: sau ${viSan(played.san)} bạn vẫn mất nhiều lợi thế. Thử lại nhé.`,
    });
    backToStart(900);
  }

  function showHint() {
    setHinted(true);
    setHighlights([drill.bestUci.slice(0, 2)]);
    setFeedback({ type: 'hint', text: 'Gợi ý: nước đúng bắt đầu từ ô đang được tô sáng.' });
  }

  function reveal() {
    abortRef.current?.abort();
    if (resetTimer.current) window.clearTimeout(resetTimer.current);
    setStatus('revealed');
    setBoardFen(drill.fen);
    setLastMove(null);
    setHighlights([]);
    setArrows([bestArrow]);
    setFeedback({ type: 'hint', text: `Nước đúng là ${viSan(drill.bestSan)}. Thế cờ này sẽ quay lại sớm để bạn luyện tiếp.` });
    report(false);
  }

  const done = status === 'solved' || status === 'revealed';
  const side = drill.color === 'w' ? 'Trắng' : 'Đen';

  let mood: CoachMood = 'wise';
  let coachText = `Bạn cầm quân ${side}. Hãy tìm nước tốt hơn nước đã đi trong ván.`;
  if (status === 'checking') {
    mood = 'thinking';
    coachText = 'Để mình xem nước này…';
  } else if (status === 'solved') {
    mood = 'excited';
    coachText = wrong === 0 && !hinted ? 'Tuyệt! Lần này bạn không mắc lại sai lầm cũ.' : 'Đúng rồi! Lần sau thử giải ngay từ lần đầu nhé.';
  } else if (status === 'revealed') {
    mood = 'serious';
    coachText = 'Không sao, hãy nhớ ý tưởng của nước đúng. Mình sẽ cho bạn gặp lại thế này.';
  } else if (feedback?.type === 'wrong') {
    mood = 'serious';
    coachText = 'Chưa phải nước đó. Kiểm tra lại các quân đang bị tấn công và các nước chiếu nhé.';
  } else if (hinted) {
    mood = 'hint';
    coachText = 'Mình đã tô sáng quân cần đi. Nó nên đi đâu?';
  }

  return (
    <div className="learn-player">
      <div className="learn-top">
        <button className="btn btn-ghost btn-sm" onClick={onExit}>
          ← Danh sách
        </button>
        <span className="muted small">
          Câu {index + 1}/{total}
        </span>
      </div>
      <div className="learn-grid">
        <div className="board-col">
          <div className="board-row">
            <div className="board-holder">
              <Board
                fen={boardFen}
                orientation={drill.color}
                interactive={status === 'solving'}
                onMove={(m) => void onMove(m)}
                lastMove={lastMove}
                arrows={arrows}
                highlights={highlights}
              />
            </div>
          </div>
        </div>
        <div className="side-col">
          <div className="card lesson-card">
            <div className="lesson-chapter">Luyện sai lầm · {drill.source.title}</div>
            <h2 className="card-title drill-title">
              <VerdictIcon verdict={drill.verdict} size={26} />
              <span>
                Nước {moveLabel(drill)} là {VERDICT_META[drill.verdict].vi.toLowerCase()}
              </span>
            </h2>
            <div className="steps-dots">
              {Array.from({ length: total }, (_, i) => (
                <span key={i} className={`dot-step ${i === index ? 'active' : i < index ? 'done' : ''}`} />
              ))}
            </div>

            <div className={`task-box ${status === 'solved' ? 'solved' : ''}`}>
              <div className="task-title">{status === 'solved' ? '✓ Đã giải xong' : 'Nhiệm vụ của bạn'}</div>
              <p>Tìm nước tốt hơn cho bên {side} ở thế cờ này.</p>
            </div>

            {feedback && <div className={`feedback-box ${feedback.type}`}>{feedback.text}</div>}

            {done && (
              <div className="drill-explain">
                <p>{drill.comment}</p>
                {drill.pvSan.length > 1 && (
                  <p className="muted small">Biến chính: {drill.pvSan.map(viSan).join(' ')}</p>
                )}
              </div>
            )}

            <div className="lesson-coach">
              <CoachSpeech mood={mood} talkKey={`drill-${drill.id}-${status}-${wrong}-${hinted ? 'h' : 'n'}`} size={72}>
                <p className="bubble-text">{coachText}</p>
              </CoachSpeech>
            </div>

            <div className="lesson-nav">
              {!done ? (
                <>
                  <button className="btn btn-soft" onClick={showHint} disabled={hinted || status !== 'solving'}>
                    Gợi ý
                  </button>
                  <button className="btn btn-soft" onClick={reveal} disabled={status === 'checking'}>
                    Xem đáp án
                  </button>
                </>
              ) : (
                <button className="btn btn-green" onClick={onNext}>
                  {index + 1 < total ? 'Câu tiếp theo →' : 'Xem kết quả →'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PracticePage({ drills, onAttempt, onRemove, onGoAnalyze }: Props) {
  const [session, setSession] = useState<{ queue: Drill[]; index: number; clean: number } | null>(null);
  const now = Date.now();
  const stats = drillStats(drills, new Date(now));
  const sorted = useMemo(() => [...drills].sort((a, b) => a.due.localeCompare(b.due)), [drills]);

  function start(all: boolean) {
    // "Luyện thêm" also takes drills that are not due yet, weakest first.
    const queue = practiceQueue(drills, SESSION_SIZE, all ? new Date(8.64e15) : new Date());
    if (queue.length) setSession({ queue, index: 0, clean: 0 });
  }

  if (session && session.index < session.queue.length) {
    const drill = session.queue[session.index];
    return (
      <Trainer
        key={`${drill.id}-${session.index}`}
        drill={drill}
        index={session.index}
        total={session.queue.length}
        onResult={(clean) => {
          onAttempt(drill.id, clean);
          if (clean) setSession((s) => (s ? { ...s, clean: s.clean + 1 } : s));
        }}
        onNext={() => setSession((s) => (s ? { ...s, index: s.index + 1 } : s))}
        onExit={() => setSession(null)}
      />
    );
  }

  const finished = session && session.index >= session.queue.length ? session : null;

  let mood: CoachMood = 'happy';
  let coachText: string;
  if (finished) {
    const n = finished.queue.length;
    mood = finished.clean === n ? 'excited' : 'wise';
    coachText = `Xong buổi luyện! Bạn giải đúng ngay lần đầu ${finished.clean}/${n} thế cờ. Những thế chưa đúng sẽ quay lại sớm hơn.`;
  } else if (!stats.total) {
    coachText =
      'Chưa có thế cờ nào để luyện. Sau mỗi ván, hãy vào Phân tích để mình chấm điểm: các nước Sai lầm lớn, Bỏ lỡ cơ hội và Lỗi của bạn sẽ tự được đưa vào đây.';
  } else if (stats.due) {
    coachText = `Có ${stats.due} thế cờ đến hạn ôn lại. Đây là những chỗ bạn từng đi sai, giải lại để không mắc lần nữa nhé!`;
  } else {
    mood = 'excited';
    coachText = 'Bạn đã ôn hết các thế cờ đến hạn hôm nay. Có thể luyện thêm, hoặc chơi một ván mới.';
  }

  return (
    <div className="learn-page practice-page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Luyện sai lầm</h1>
          <p className="page-sub">Giải lại các thế cờ bạn từng đi sai. Thế nào giải đúng sẽ quay lại thưa dần, thế nào sai sẽ quay lại sớm.</p>
        </div>
      </div>

      <div className="drill-stats">
        <div className="drill-stat">
          <b>{stats.due}</b>
          <span>Đến hạn</span>
        </div>
        <div className="drill-stat">
          <b>{stats.total}</b>
          <span>Tổng số thế cờ</span>
        </div>
        <div className="drill-stat">
          <b>{stats.mastered}</b>
          <span>Đã thuộc</span>
        </div>
      </div>

      <div className="card learn-coach">
        <CoachSpeech mood={mood} talkKey={`practice-${stats.total}-${stats.due}-${finished ? 'f' : 'l'}`} size={76}>
          <p className="bubble-text">{coachText}</p>
        </CoachSpeech>
        <div className="drill-actions">
          {!stats.total ? (
            <button className="btn btn-green" onClick={onGoAnalyze}>
              Đến trang Phân tích →
            </button>
          ) : stats.due ? (
            <button className="btn btn-green" onClick={() => start(false)}>
              Luyện ngay ({Math.min(stats.due, SESSION_SIZE)} thế cờ)
            </button>
          ) : (
            <button className="btn btn-soft" onClick={() => start(true)}>
              Luyện thêm
            </button>
          )}
        </div>
      </div>

      {sorted.length > 0 && (
        <section className="chapter">
          <h2 className="chapter-title">Các thế cờ của bạn</h2>
          <ul className="drill-list">
            {sorted.map((d) => (
              <li key={d.id} className="drill-row">
                <VerdictIcon verdict={d.verdict} size={24} />
                <div className="drill-row-main">
                  <div className="drill-row-title">
                    {moveLabel(d)} · {VERDICT_META[d.verdict].vi}
                  </div>
                  <div className="muted small">
                    {d.source.title} · đã luyện {d.attempts} lần, đúng {d.correct}
                  </div>
                </div>
                <div className="drill-box" title={`Mức ${d.box}/${BOX_DAYS.length - 1}`}>
                  {BOX_DAYS.slice(1).map((_, i) => (
                    <span key={i} className={`drill-pip ${i < d.box ? 'on' : ''}`} />
                  ))}
                </div>
                <span className={`drill-due ${d.box >= MASTERED_BOX ? 'mastered' : ''}`}>{dueLabel(d, now)}</span>
                <button className="btn btn-ghost btn-sm" onClick={() => onRemove(d.id)} aria-label="Xoá thế cờ này">
                  Xoá
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
