import { CoachAvatar } from './CoachSpeech';
import { COACHES, type CoachId } from '../lib/coaches';

type Props = {
  value: string;
  onChange: (id: CoachId) => void;
  /** Compact = avatar + name only (for the new-game panel). */
  compact?: boolean;
};

/** Grid of coach personas to choose from. */
export default function CoachPicker({ value, onChange, compact = false }: Props) {
  return (
    <div className={`coach-picker ${compact ? 'compact' : ''}`} role="radiogroup" aria-label="Chọn huấn luyện viên">
      {COACHES.map((c) => (
        <button
          key={c.id}
          type="button"
          role="radio"
          aria-checked={value === c.id}
          className={`coach-option ${value === c.id ? 'active' : ''}`}
          onClick={() => onChange(c.id)}
          title={`${c.name} — ${c.desc}`}
        >
          <CoachAvatar mood={value === c.id ? 'happy' : 'idle'} size={compact ? 46 : 60} look={c.look} />
          <span className="coach-option-text">
            <b>{c.name}</b>
            <small>{c.title}</small>
            {!compact && <span className="coach-option-desc">{c.desc}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}
