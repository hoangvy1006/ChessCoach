import type { ReviewSummary, Verdict } from './types';

export type CoachMood = 'idle' | 'thinking' | 'happy' | 'excited' | 'wise' | 'serious' | 'shocked' | 'hint';

/** Coach facial expression for a move verdict. */
export function moodForVerdict(v: Verdict): CoachMood {
  switch (v) {
    case 'brilliant':
    case 'great':
      return 'excited';
    case 'best':
    case 'excellent':
    case 'good':
      return 'happy';
    case 'book':
      return 'wise';
    case 'inaccuracy':
    case 'mistake':
    case 'miss':
      return 'serious';
    case 'blunder':
      return 'shocked';
    default:
      return 'idle';
  }
}

/** The coach's overall comment after a game review. */
export function summarySpeech(
  summary: ReviewSummary,
  outcome: 'win' | 'loss' | 'draw' | null,
): { mood: CoachMood; text: string } {
  const me = summary.playerColor;
  const acc = summary.accuracy[me];
  const c = summary.counts[me];
  const blunders = c.blunder ?? 0;
  const mistakes = c.mistake ?? 0;
  const flashy = (c.brilliant ?? 0) + (c.great ?? 0);

  let mood: CoachMood;
  let text: string;

  if (outcome === 'win') {
    if (blunders === 0 && acc >= 82) {
      mood = 'excited';
      text = 'Tuyệt vời! Bạn chơi chính xác và giành chiến thắng thuyết phục. Hãy tiếp tục giữ phong độ này nhé!';
    } else if (blunders >= 2) {
      mood = 'happy';
      text = 'Chúc mừng chiến thắng! Nhưng bạn vẫn để lọt vài sai lầm lớn — hãy xem lại để ván sau chắc chắn hơn.';
    } else {
      mood = 'happy';
      text = 'Chúc mừng chiến thắng! Bạn đã nắm bắt cơ hội tốt. Hãy xem lại ván để học thêm từ chính những nước hay của mình.';
    }
  } else if (outcome === 'loss') {
    if (acc >= 80) {
      mood = 'wise';
      text = 'Bạn chơi không tệ chút nào! Chỉ vài khoảnh khắc đã định đoạt ván cờ. Hãy xem kỹ những nước bị đánh dấu.';
    } else if (blunders + mistakes >= 3) {
      mood = 'serious';
      text = 'Ván này còn nhiều sai lầm. Đừng nản lòng — hãy xem từng nước bị đánh dấu và luyện lại các bài cơ bản trong mục Bài học nhé.';
    } else {
      mood = 'serious';
      text = 'Bạn thua ván này, nhưng đây là cơ hội học hỏi tốt. Hãy xem nước kém nhất và thử tự tìm nước tốt hơn trước khi xem đáp án.';
    }
  } else if (blunders >= 2) {
    mood = 'serious';
    text = 'Ván cờ khá sóng gió! Bạn có vài sai lầm lớn cần sửa. Hãy xem lại từng nước được đánh dấu.';
  } else if (acc >= 85) {
    mood = 'happy';
    text = 'Bạn chơi rất chắc chắn! Hãy tiếp tục duy trì sự tập trung này.';
  } else {
    mood = 'wise';
    text = 'Một ván cờ đáng học hỏi. Hãy xem các nước được đánh dấu để tìm cơ hội tốt hơn.';
  }

  if (flashy > 0) {
    text += ` Bạn có ${flashy} nước ${(c.brilliant ?? 0) > 0 ? 'xuất sắc' : 'tuyệt vời'} — thật đáng khen!`;
  }
  return { mood, text };
}
