import { VERDICT_META } from '../lib/coach';
import type { Verdict } from '../lib/types';

const TEXT_ICON: Partial<Record<Verdict, string>> = {
  brilliant: '!!',
  great: '!',
  inaccuracy: '?!',
  mistake: '?',
  blunder: '??',
  miss: '✕',
  forced: '→',
};

const DARK_INK: Verdict[] = ['inaccuracy', 'mistake', 'book', 'forced'];

function Glyph({ verdict }: { verdict: Verdict }) {
  const svgProps = { viewBox: '0 0 24 24', 'aria-hidden': true as const, fill: 'currentColor' };
  switch (verdict) {
    case 'best':
      return (
        <svg {...svgProps} className="v-svg">
          <path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4 6.2 20.5l1.1-6.5L2.6 9.4l6.5-.9z" />
        </svg>
      );
    case 'excellent':
      return (
        <svg {...svgProps} className="v-svg">
          <path d="M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z" />
        </svg>
      );
    case 'good':
      return (
        <svg {...svgProps} className="v-svg">
          <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
        </svg>
      );
    case 'book':
      return (
        <svg {...svgProps} className="v-svg">
          <path d="M3.5 5A2 2 0 0 1 5.5 3H11v18H5.5a2 2 0 0 1-2-2zM20.5 5a2 2 0 0 0-2-2H13v18h5.5a2 2 0 0 0 2-2z" />
        </svg>
      );
    default: {
      const t = TEXT_ICON[verdict] ?? '';
      return <span className="v-text">{t}</span>;
    }
  }
}

/** `size` in pixels, or 'fluid' to fill the parent (the parent must be a size container, see .move-badge). */
type Props = { verdict: Verdict; size?: number | 'fluid' };

/** Colored circular badge with the Chess.com-style move icon. */
export default function VerdictIcon({ verdict, size = 24 }: Props) {
  const meta = VERDICT_META[verdict];
  const dark = DARK_INK.includes(verdict);
  const text = TEXT_ICON[verdict];
  const fontRatio = text === '!!' ? 0.4 : 0.56;
  const fluid = size === 'fluid';
  const box = fluid ? '100%' : size;
  const svgSize = fluid ? '62%' : Math.round(size * 0.62);
  const fontSize = fluid ? `${fontRatio * 100}cqw` : Math.round(size * fontRatio);
  return (
    <span
      className={`v-icon ${dark ? 'v-dark' : ''} ${text === '!!' ? 'v-snug' : ''}`}
      title={meta.vi}
      style={{ width: box, height: box, background: meta.color, color: dark ? '#24211e' : '#fff', fontSize }}
    >
      {text ? (
        text
      ) : (
        <span className="v-svg-wrap" style={{ width: svgSize, height: svgSize }}>
          <Glyph verdict={verdict} />
        </span>
      )}
    </span>
  );
}
