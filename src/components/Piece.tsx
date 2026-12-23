import { useId, type CSSProperties } from 'react';

export type PieceType = 'k' | 'q' | 'r' | 'b' | 'n' | 'p';

type Props = {
  type: PieceType;
  color: 'w' | 'b';
};

/** Gradient stops for the piece fill: [offset, hex]. */
const FILL: Record<'w' | 'b', [string, string][]> = {
  w: [
    ['0', '#ffffff'],
    ['0.55', '#f2efe6'],
    ['1', '#cfc9ba'],
  ],
  b: [
    ['0', '#57524c'],
    ['0.45', '#302d2a'],
    ['1', '#151412'],
  ],
};

const Base = () => (
  <>
    <path className="body" d="M21 90 V83 C21 79.7 23.7 77 27 77 H73 C76.3 77 79 79.7 79 83 V90 Z" />
    <path className="gloss" d="M27 80.5 H73" />
  </>
);

function Shape({ type }: { type: PieceType }) {
  switch (type) {
    case 'p':
      return (
        <>
          <path className="body" d="M36 44 Q50 50 64 44 L66 51 Q50 57 34 51 Z" />
          <path className="body" d="M37 52 Q39 64 32 77 H68 Q61 64 63 52 Q50 58 37 52 Z" />
          <circle className="body" cx="50" cy="32" r="12.5" />
          <path className="gloss" d="M43 28 Q45 23.5 51 23" />
          <Base />
        </>
      );
    case 'r':
      return (
        <>
          <path className="body" d="M28 24 H38 V32 H46 V24 H54 V32 H62 V24 H72 V43 Q50 48 28 43 Z" />
          <path className="body" d="M32 44 Q50 49 68 44 L66 52 Q50 57 34 52 Z" />
          <path className="body" d="M35 52 Q37 64 31 77 H69 Q63 64 65 52 Q50 57 35 52 Z" />
          <path className="gloss" d="M33 27 V39" />
          <path className="gloss" d="M40.5 55 Q39 65 34.5 74" />
          <Base />
        </>
      );
    case 'n':
      return (
        <>
          <path
            className="body"
            d="M34 77 C35 68 40 62 44 57 C42 54 38 53 34 54 C29 55 24 52 24 47 C24 42 29 40 33 38 C37 33 41 27 44 22 L48 9 L54 20 C63 23 69 32 70 43 C71 53 67 64 66 77 Z"
          />
          <circle className="detail-fill" cx="47" cy="31" r="2.3" />
          <circle className="detail-fill" cx="28.5" cy="44.5" r="1.4" />
          <path className="detail-line" d="M27 49.5 C30 50.5 33 50.5 35.5 49" />
          <path className="detail-line" d="M49.5 13 L50.5 19" />
          <path className="detail-line" d="M54 21 C60 25 64 33 65.5 42" />
          <path className="gloss" d="M58 26 C62 30 64.5 36 65.5 43" />
          <Base />
        </>
      );
    case 'b':
      return (
        <>
          <circle className="body" cx="50" cy="12" r="5" />
          <path className="body" d="M50 18 C42 24 37 34 38 44 C39 48 41 50 44 51 H56 C59 50 61 48 62 44 C63 34 58 24 50 18 Z" />
          <path className="detail-line" d="M55.5 28 L47 39" />
          <path className="body" d="M35 51 Q50 57 65 51 L67 58 Q50 64 33 58 Z" />
          <path className="body" d="M35 58 Q37 67 31 77 H69 Q63 67 65 58 Q50 64 35 58 Z" />
          <path className="gloss" d="M42 36 Q42.5 31 46 27" />
          <Base />
        </>
      );
    case 'q':
      return (
        <>
          <circle className="body" cx="22" cy="25" r="4.2" />
          <circle className="body" cx="36" cy="18" r="4.2" />
          <circle className="body" cx="50" cy="13.5" r="4.5" />
          <circle className="body" cx="64" cy="18" r="4.2" />
          <circle className="body" cx="78" cy="25" r="4.2" />
          <path
            className="body"
            d="M22 28 L29 50 L35 22 L43 50 L50 18 L57 50 L65 22 L71 50 L78 28 L73 55 Q50 61 27 55 Z"
          />
          <path className="body" d="M31 55 Q50 61 69 55 L66 62 Q50 67 34 62 Z" />
          <path className="body" d="M34 62 Q36 69 30 77 H70 Q64 69 66 62 Q50 67 34 62 Z" />
          <path className="gloss" d="M30 33 L33 44" />
          <path className="gloss" d="M39 58 Q38 66 33.5 74" />
          <Base />
        </>
      );
    case 'k':
      return (
        <>
          <rect className="body" x="47" y="5" width="6" height="21" rx="2.2" />
          <rect className="body" x="40" y="11" width="20" height="6" rx="2.2" />
          <path className="body" d="M31 52 C30 42 34 33 42 29 C45 27 48 26 50 26 C52 26 55 27 58 29 C66 33 70 42 69 52 Z" />
          <path className="body" d="M31 52 Q50 57 69 52 L67 59 Q50 64 33 59 Z" />
          <path className="body" d="M33 59 Q35 68 29 77 H71 Q65 68 67 59 Q50 64 33 59 Z" />
          <path className="gloss" d="M37 40 Q38.5 35 43 32" />
          <path className="gloss" d="M38 62 Q37 68 33 74" />
          <Base />
        </>
      );
  }
}

/** Vector Staunton-style chess piece. Colors and strokes come from CSS classes `.piece-svg.w` / `.piece-svg.b`. */
export default function Piece({ type, color }: Props) {
  const grad = `piece-fill-${useId()}`;
  const style = { '--piece-fill': `url(#${grad})` } as CSSProperties;
  return (
    <svg className={`piece-svg ${color}`} viewBox="0 0 100 100" aria-hidden="true" style={style}>
      <defs>
        <linearGradient id={grad} x1="0.15" y1="0" x2="0.75" y2="1">
          {FILL[color].map(([offset, hex]) => (
            <stop key={offset} offset={offset} stopColor={hex} />
          ))}
        </linearGradient>
      </defs>
      <Shape type={type} />
    </svg>
  );
}
