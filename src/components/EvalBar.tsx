import { formatScore, winPercent } from '../lib/coach';

type Props = {
  /** White-POV score in centipawns (mate mapped near +-10000). Null shows an even bar. */
  score: number | null;
  orientation?: 'w' | 'b';
};

export default function EvalBar({ score, orientation = 'w' }: Props) {
  const pct = score === null ? 50 : Math.max(2, Math.min(98, winPercent(score)));
  const label = score === null ? 'Đang đánh giá…' : `Đánh giá: ${score > 0 ? 'Trắng' : score < 0 ? 'Đen' : 'Cân bằng'} ${formatScore(score)}`;
  return (
    <div className="evalbar-wrap" title={label}>
      <div className={`evalbar ${orientation === 'b' ? 'flipped' : ''}`}>
        <div className="evalbar-white" style={{ height: `${pct}%` }} />
        <div className="evalbar-mid" />
      </div>
      <div className="evalbar-label">{score === null ? '—' : formatScore(score)}</div>
    </div>
  );
}
