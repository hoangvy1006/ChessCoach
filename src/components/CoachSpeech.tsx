import { useEffect, useState, type ReactNode } from 'react';
import type { CoachMood } from '../lib/coachSpeech';
import { useCoach, type CoachLook } from '../lib/coaches';

type AvatarProps = {
  mood: CoachMood;
  talking?: boolean;
  size?: number;
  /** Draw a specific look instead of the selected coach's (used by the coach picker). */
  look?: CoachLook;
};

const BROW_OFFSET: Record<CoachMood, number> = {
  idle: 0,
  thinking: -2.4,
  happy: -1,
  excited: -2.6,
  wise: -0.6,
  serious: 2.4,
  shocked: -3.4,
  hint: -2.6,
};

/** tilt in degrees for the left eyebrow (the right one mirrors it). Positive = inner ends lower. */
const BROW_TILT: Record<CoachMood, number> = {
  idle: 0,
  thinking: 5,
  happy: 0,
  excited: 0,
  wise: 2,
  serious: 9,
  shocked: -5,
  hint: -2,
};

function Mouth({ mood }: { mood: CoachMood }) {
  const stroke = { fill: 'none', stroke: '#4b2a20', strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (mood) {
    case 'excited':
      return (
        <g>
          <path d="M51.5 65 Q60 76.5 68.5 65 Q60 68.5 51.5 65 Z" fill="#4b2a20" />
          <path d="M54 66 Q60 67.6 66 66" fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      );
    case 'happy':
    case 'hint':
      return <path d="M53 66 Q60 73 67 66" {...stroke} />;
    case 'wise':
      return <path d="M54 67.5 Q60 71.5 66 67.5" {...stroke} />;
    case 'serious':
      return <path d="M54.5 69.5 Q60 66.5 65.5 69.5" {...stroke} />;
    case 'shocked':
      return <ellipse cx="60" cy="68.5" rx="4.2" ry="5.2" fill="#4b2a20" />;
    case 'thinking':
      return <path d="M55.5 68.5 L63.5 67.5" {...stroke} />;
    default:
      return <path d="M54.5 67 Q60 70.5 65.5 67" {...stroke} />;
  }
}

function Hair({ look, layer }: { look: CoachLook; layer: 'back' | 'front' }) {
  const c = look.hair;
  switch (look.hairStyle) {
    case 'long':
      return layer === 'back' ? (
        <path d="M32 56 C28 28 44 12 60 12 C76 12 92 28 88 56 L91 96 C84 101 77 99 74 93 L46 93 C43 99 36 101 29 96 Z" fill={c} />
      ) : (
        <path d="M36 50 C35 29 46 16 60 16 C75 16 86 28 84 50 C80 39 74 32 66 29 C60 35 48 40 38 42 C37 45 36.5 47.5 36 50 Z" fill={c} />
      );
    case 'spiky':
      return layer === 'back' ? null : (
        <path d="M36 50 C34 37 37 29 41 24 L40 14 L48 20 L51 9 L57 18 L62 7 L66 18 L73 10 L74 21 L82 16 L80 27 C84 33 85 41 84 50 C81 41 76 35 69 33 C60 37 48 37 42 34 C39 38 37 44 36 50 Z" fill={c} />
      );
    case 'bald':
      return layer === 'back' ? null : (
        <>
          <path d="M35.5 58 C33 47 35 38 40 33 C40 41 40.5 48 42 56 Z" fill={c} />
          <path d="M84.5 58 C87 47 85 38 80 33 C80 41 79.5 48 78 56 Z" fill={c} />
        </>
      );
    default:
      return layer === 'back' ? null : (
        <>
          <path d="M35 53 C31.5 30 43 13 62 13 C81 13 90.5 29 85 53 C83.5 44 80.5 37 73.5 33.5 C63.5 39.5 49 37.5 43 33.5 C39.5 38.5 37 45 35 53 Z" fill={c} />
          <path d="M43 33.5 C48 28 52 22 54 17 C48 20 43 26 41 32 Z" fill={c} opacity="0.75" />
        </>
      );
  }
}

/** Cartoon coach avatar drawn in SVG. It bobs, blinks, changes expression by mood and moves its mouth when talking. */
export function CoachAvatar({ mood, talking = false, size = 96, look }: AvatarProps) {
  const coach = useCoach();
  const l = look ?? coach.look;
  const browY = BROW_OFFSET[mood];
  const tilt = BROW_TILT[mood];
  const blush = mood === 'happy' || mood === 'excited' || l.hairStyle === 'long';
  const brow = l.hairStyle === 'bald' ? '#8f897f' : l.hair;
  return (
    <div className={`coach-avatar mood-${mood} ${talking ? 'talking' : ''}`} style={{ width: size, height: Math.round(size * 1.1) }} aria-hidden="true">
      <svg viewBox="0 0 120 132" className="coach-avatar-svg">
        {/* shoulders and sweater */}
        <path d="M8 132 C10 109 28 100 46 97 L60 109 L74 97 C92 100 110 109 112 132 Z" fill={l.sweater} />
        <path d="M46 97 L60 109 L52 118 L37 103 Z" fill={l.collar} />
        <path d="M74 97 L60 109 L68 118 L83 103 Z" fill={l.collar} />
        <path d="M52 118 L60 109 L68 118 L60 126 Z" fill={l.sweaterDark} />
        {/* neck */}
        <rect x="51.5" y="80" width="17" height="22" rx="6" fill={l.skin} />
        <rect x="51.5" y="80" width="17" height="22" rx="6" fill="rgba(0,0,0,0.08)" />
        {/* head */}
        <g className="coach-head">
          <Hair look={l} layer="back" />
          {/* ears */}
          <circle cx="35.5" cy="57" r="6" fill={l.skin} />
          <circle cx="84.5" cy="57" r="6" fill={l.skin} />
          {/* face */}
          <path d="M37 50 C37 30 48 20 60 20 C72 20 83 30 83 50 L83 60 C83 76.5 73.5 90 60 90 C46.5 90 37 76.5 37 60 Z" fill={l.skin} />
          <Hair look={l} layer="front" />
          {l.beard && (
            <>
              <path d="M36.5 60 C37.5 80 48 93 60 93 C72 93 82.5 80 83.5 60 C80.5 73.5 72.5 80 60 80 C47.5 80 39.5 73.5 36.5 60 Z" fill={l.hair} />
              <ellipse cx="60" cy="68" rx="11.5" ry="7.2" fill={l.skin} />
            </>
          )}
          {/* cheeks */}
          {blush && (
            <>
              <ellipse cx="43.5" cy="63.5" rx="3.6" ry="2.2" fill="#e8927a" opacity="0.5" />
              <ellipse cx="76.5" cy="63.5" rx="3.6" ry="2.2" fill="#e8927a" opacity="0.5" />
            </>
          )}
          {/* nose */}
          <path d="M60 52 C57.5 57 57.5 59.5 61 60.5" fill="none" stroke={l.skinShade} strokeWidth="2" strokeLinecap="round" />
          {/* eyes (blink) */}
          <g className="coach-eye">
            <circle cx="49.5" cy="51.6" r="2.7" fill="#2a211c" />
          </g>
          <g className="coach-eye">
            <circle cx="70.5" cy="51.6" r="2.7" fill="#2a211c" />
          </g>
          {l.glasses && (
            <>
              <rect x="41.5" y="45.5" width="16" height="12.5" rx="4" fill="rgba(255,255,255,0.18)" stroke="#2c2a28" strokeWidth="2" />
              <rect x="62.5" y="45.5" width="16" height="12.5" rx="4" fill="rgba(255,255,255,0.18)" stroke="#2c2a28" strokeWidth="2" />
              <path d="M57.5 50 Q60 48.4 62.5 50" fill="none" stroke="#2c2a28" strokeWidth="2" />
              <path d="M41.5 49 L36 47.5 M78.5 49 L84 47.5" fill="none" stroke="#2c2a28" strokeWidth="2" strokeLinecap="round" />
            </>
          )}
          {/* eyebrows */}
          <path d="M43.5 41.5 L55 40.5" fill="none" stroke={brow} strokeWidth="3" strokeLinecap="round" transform={`translate(0 ${browY}) rotate(${tilt} 49 41)`} />
          <path d="M76.5 41.5 L65 40.5" fill="none" stroke={brow} strokeWidth="3" strokeLinecap="round" transform={`translate(0 ${browY}) rotate(${-tilt} 71 41)`} />
          {/* mouth */}
          {talking ? <ellipse className="coach-mouth-talk" cx="60" cy="68" rx="6" ry="4.6" fill="#4b2a20" /> : <Mouth mood={mood} />}
        </g>
        {mood === 'hint' && (
          <g className="coach-bulb">
            <circle cx="99" cy="22" r="10.5" fill="#ffd75e" />
            <path d="M95.5 30 h7 M96 33 h6" stroke="#8a6210" strokeWidth="2" strokeLinecap="round" />
            <path d="M99 14 a5.6 5.6 0 0 0-3.3 10.1 v1.8 h6.6 v-1.8 A5.6 5.6 0 0 0 99 14z" fill="#fff8d6" />
          </g>
        )}
      </svg>
    </div>
  );
}

type SpeechProps = {
  mood: CoachMood;
  /** Change this value to make the avatar talk and the bubble pop in again. Null/undefined = quiet. */
  talkKey?: string | number | null;
  children: ReactNode;
  size?: number;
};

/** Animated coach avatar with a light speech bubble (like Chess.com's coach). */
export default function CoachSpeech({ mood, talkKey, children, size = 92 }: SpeechProps) {
  const [talking, setTalking] = useState(false);
  const coach = useCoach();

  useEffect(() => {
    if (talkKey === null || talkKey === undefined) {
      setTalking(false);
      return;
    }
    setTalking(true);
    const t = window.setTimeout(() => setTalking(false), 1100);
    return () => window.clearTimeout(t);
  }, [talkKey]);

  return (
    <div className="coach-stage">
      <div className="coach-figure">
        <CoachAvatar mood={mood} talking={talking} size={size} />
        <span className="coach-tag">{coach.name}</span>
      </div>
      <div className="coach-bubble" key={talkKey === null || talkKey === undefined ? 'static' : String(talkKey)}>
        {children}
      </div>
    </div>
  );
}
