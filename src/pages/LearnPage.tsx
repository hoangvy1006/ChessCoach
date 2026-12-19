import { useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import Board, { type BoardMove } from '../components/Board';
import CoachSpeech from '../components/CoachSpeech';
import { LESSONS, lessonsByChapter } from '../data/lessons';
import type { CoachMood } from '../lib/coachSpeech';
import type { Arrow, Lesson } from '../lib/types';

type Props = {
  lessonsDone: Record<string, { done: boolean; completedAt?: string }>;
  onLessonDone: (id: string) => void;
};

const norm = (san: string) => san.replace(/[+#]/g, '');

type PlayerProps = {
  lesson: Lesson;
  done: boolean;
  onDone: (id: string) => void;
  onExit: () => void;
};

function LessonPlayer({ lesson, done, onDone, onExit }: PlayerProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const step = lesson.steps[stepIdx];
  const [boardFen, setBoardFen] = useState(step.fen);
  const [arrows, setArrows] = useState<Arrow[]>(step.arrows ?? []);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'wrong' | 'hint'; text: string } | null>(null);
  const [solved, setSolved] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [wrongCount, setWrongCount] = useState(0);

  function goStep(i: number) {
    const s = lesson.steps[i];
    setStepIdx(i);
    setBoardFen(s.fen);
    setArrows(s.arrows ?? []);
    setFeedback(null);
    setSolved(false);
    setShowHint(false);
    setWrongCount(0);
  }

  function onMove(mv: BoardMove) {
    if (!step.task || solved) return;
    const c = new Chess(boardFen);
    let played;
    try {
      played = c.move({ from: mv.from, to: mv.to, promotion: mv.promotion });
    } catch {
      return;
    }
    const ok = step.task.accept.some((a) => norm(a) === norm(played.san));
    if (ok) {
      setBoardFen(c.fen());
      setSolved(true);
      setArrows(step.task.arrows ?? [{ from: played.from, to: played.to, color: '#81b64c' }]);
      setFeedback({ type: 'ok', text: step.task.success });
    } else {
      setWrongCount((n) => n + 1);
      setFeedback({
        type: 'wrong',
        text: 'Chưa đúng. ' + (step.task.hint ? `Gợi ý: ${step.task.hint}` : 'Hãy thử lại nhé.'),
      });
    }
  }

  const isLast = stepIdx === lesson.steps.length - 1;
  const taskBlocked = !!step.task && !solved;

  // What the coach says in the bubble next to the board.
  let coachMood: CoachMood = 'happy';
  let coachText = 'Đọc kỹ thế cờ rồi bấm Tiếp tục nhé!';
  if (feedback?.type === 'ok') {
    coachMood = 'excited';
    coachText = isLast ? 'Chính xác! Bạn đã hoàn thành bài học này.' : 'Chính xác! Bấm Tiếp tục để sang bước sau nhé.';
  } else if (feedback?.type === 'wrong') {
    coachMood = 'serious';
    coachText = 'Chưa đúng, thử lại nhé!';
  } else if (step.task && showHint && step.task.hint) {
    coachMood = 'hint';
    coachText = `Gợi ý: ${step.task.hint}`;
  } else if (step.task) {
    coachMood = 'wise';
    coachText = 'Đến lượt bạn: hãy tìm nước đi đúng trong thế cờ bên trái.';
  }
  const coachKey = `ls-${lesson.id}-${stepIdx}-${solved ? 'ok' : 'no'}-${wrongCount}-${showHint ? 'h' : 'n'}`;

  return (
    <div className="learn-player">
      <div className="learn-top">
        <button className="btn btn-ghost btn-sm" onClick={onExit}>
          ← Danh sách bài học
        </button>
        <span className="muted small">
          {lesson.chapter} · Bước {stepIdx + 1}/{lesson.steps.length}
        </span>
      </div>
      <div className="learn-grid">
        <div className="board-col">
          <div className="board-row">
            <div className="board-holder">
              <Board
                fen={boardFen}
                orientation="w"
                interactive={!!step.task && !solved}
                onMove={onMove}
                arrows={arrows}
                highlights={step.highlights}
              />
            </div>
          </div>
        </div>
        <div className="side-col">
          <div className="card lesson-card">
            <div className="lesson-chapter">{lesson.chapter}</div>
            <h2 className="card-title">{lesson.title}</h2>
            <div className="steps-dots">
              {lesson.steps.map((_, i) => (
                <span key={i} className={`dot-step ${i === stepIdx ? 'active' : i < stepIdx ? 'done' : ''}`} />
              ))}
            </div>
            <p className="lesson-text">{step.text}</p>

            {step.task && (
              <div className={`task-box ${solved ? 'solved' : ''}`}>
                <div className="task-title">{solved ? '✓ Đã giải xong' : 'Nhiệm vụ của bạn'}</div>
                <p>{step.task.prompt}</p>
                {!solved && step.task.hint && !showHint && (
                  <button className="btn btn-ghost btn-sm" onClick={() => setShowHint(true)}>
                    Xem gợi ý
                  </button>
                )}
                {!solved && showHint && step.task.hint && <p className="task-hint">Gợi ý: {step.task.hint}</p>}
                {!solved && wrongCount >= 2 && <p className="task-hint">Mẹo: nhấn vào quân của bạn, các ô đi được sẽ hiện dấu chấm.</p>}
              </div>
            )}

            {feedback && <div className={`feedback-box ${feedback.type}`}>{feedback.text}</div>}

            <div className="lesson-coach">
              <CoachSpeech mood={coachMood} talkKey={coachKey} size={72}>
                <p className="bubble-text">{coachText}</p>
              </CoachSpeech>
            </div>

            <div className="lesson-nav">
              <button className="btn btn-soft" onClick={() => goStep(stepIdx - 1)} disabled={stepIdx === 0}>
                ← Trước
              </button>
              {!isLast ? (
                <button className="btn btn-green" onClick={() => goStep(stepIdx + 1)} disabled={taskBlocked}>
                  Tiếp tục →
                </button>
              ) : (
                <button className="btn btn-green" onClick={() => onDone(lesson.id)} disabled={taskBlocked}>
                  {done ? 'Hoàn thành ✓' : 'Hoàn thành bài học ✓'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LearnPage({ lessonsDone, onLessonDone }: Props) {
  const [openId, setOpenId] = useState<string | null>(null);
  const chapters = useMemo(() => lessonsByChapter(), []);
  const open = openId ? LESSONS.find((l) => l.id === openId) ?? null : null;
  const doneCount = LESSONS.filter((l) => lessonsDone[l.id]?.done).length;
  const pct = Math.round((doneCount / LESSONS.length) * 100);

  if (open) {
    return (
      <LessonPlayer
        key={open.id}
        lesson={open}
        done={!!lessonsDone[open.id]?.done}
        onDone={(id) => {
          onLessonDone(id);
          setOpenId(null);
        }}
        onExit={() => setOpenId(null)}
      />
    );
  }

  return (
    <div className="learn-page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Bài học</h1>
          <p className="page-sub">Học lý thuyết qua các thế cờ tương tác. Mỗi bài chỉ mất vài phút.</p>
        </div>
        <div className="learn-progress">
          <span className="learn-progress-num">
            {doneCount}/{LESSONS.length}
          </span>
          <span className="muted small">bài đã xong</span>
          <div className="progress progress-wide">
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>

      <div className="card learn-coach">
        <CoachSpeech
          mood={doneCount === LESSONS.length ? 'excited' : 'happy'}
          talkKey={`learn-list-${doneCount}-${LESSONS.length}`}
          size={76}
        >
          <p className="bubble-text">
            {doneCount === 0
              ? 'Chào bạn! Mình là Coach Cờ. Mỗi bài chỉ vài phút, có thế cờ tương tác để bạn tự tìm nước đi. Bắt đầu với bài đầu tiên nhé!'
              : doneCount === LESSONS.length
                ? 'Tuyệt vời! Bạn đã hoàn thành toàn bộ bài học. Hãy vào mục Phân tích để luyện thêm với ván thật nhé.'
                : `Bạn đã xong ${doneCount}/${LESSONS.length} bài. Học tiếp bài kế tiếp nhé, mình luôn ở đây!`}
          </p>
        </CoachSpeech>
      </div>

      {chapters.map((ch) => (
        <section className="chapter" key={ch.chapter}>
          <h2 className="chapter-title">{ch.chapter}</h2>
          <div className="lesson-grid">
            {ch.lessons.map((l) => {
              const done = !!lessonsDone[l.id]?.done;
              return (
                <button key={l.id} className={`lesson-tile ${done ? 'done' : ''}`} onClick={() => setOpenId(l.id)}>
                  <div className="lesson-tile-top">
                    <span className="lesson-glyph">{done ? '✓' : '♞'}</span>
                    <span className="lesson-meta">
                      {l.minutes} phút · {l.steps.length} bước
                    </span>
                  </div>
                  <div className="lesson-tile-title">{l.title}</div>
                  <div className="lesson-tile-sum">{l.summary}</div>
                  <div className="lesson-tile-foot">{done ? 'Đã hoàn thành · Học lại' : 'Bắt đầu học →'}</div>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
