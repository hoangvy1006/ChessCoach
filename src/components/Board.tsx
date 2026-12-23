import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Move, type Square } from 'chess.js';
import type { Arrow, Verdict } from '../lib/types';
import Piece, { type PieceType } from './Piece';
import VerdictIcon from './VerdictIcon';

export type Promo = 'q' | 'r' | 'b' | 'n';

type BoardPiece = { type: PieceType; color: 'w' | 'b' };
type Capture = BoardPiece & { id: number; square: string };
const FX_BITS = [0, 1, 2, 3, 4, 5, 6, 7];

function piecesOf(chess: Chess): Map<string, BoardPiece> {
  const map = new Map<string, BoardPiece>();
  for (const row of chess.board()) {
    for (const p of row) if (p) map.set(p.square, { type: p.type as PieceType, color: p.color });
  }
  return map;
}

/** When one piece leaves the board in a single move, return its square and kind (a capture, including en passant). */
function capturedPiece(prev: Map<string, BoardPiece>, next: Map<string, BoardPiece>): { square: string } & BoardPiece | null {
  if (prev.size - next.size !== 1) return null;
  const count = (map: Map<string, BoardPiece>) => {
    const c: Record<string, number> = {};
    for (const p of map.values()) c[p.color + p.type] = (c[p.color + p.type] ?? 0) + 1;
    return c;
  };
  const before = count(prev);
  const after = count(next);
  for (const [square, p] of prev) {
    const key = p.color + p.type;
    const now = next.get(square);
    const goneFromSquare = !now || now.type !== p.type || now.color !== p.color;
    if (goneFromSquare && (before[key] ?? 0) - (after[key] ?? 0) === 1) return { square, ...p };
  }
  return null;
}
export type BoardMove = { from: string; to: string; promotion?: Promo };

type Props = {
  fen: string;
  orientation?: 'w' | 'b';
  interactive?: boolean;
  onMove?: (m: BoardMove) => void;
  lastMove?: { from: string; to: string } | null;
  arrows?: Arrow[];
  highlights?: string[];
  /** Move-quality icon drawn on the corner of a square (like Chess.com), usually the last move's destination. */
  moveBadge?: { square: string; verdict: Verdict } | null;
};

function centerOf(sq: string, orientation: 'w' | 'b'): [number, number] {
  const f = sq.charCodeAt(0) - 97;
  const r = Number(sq[1]) - 1;
  const x = orientation === 'w' ? f : 7 - f;
  const y = orientation === 'w' ? 7 - r : r;
  return [x + 0.5, y + 0.5];
}

function arrowGeometry(a: Arrow, orientation: 'w' | 'b') {
  const [x1, y1] = centerOf(a.from, orientation);
  const [x2, y2] = centerOf(a.to, orientation);
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 0.01) return null;
  const ux = dx / len;
  const uy = dy / len;
  const startX = x1 + ux * 0.28;
  const startY = y1 + uy * 0.28;
  const tipX = x2 - ux * 0.16;
  const tipY = y2 - uy * 0.16;
  const headLen = 0.36;
  const headW = 0.38;
  const baseX = tipX - ux * headLen;
  const baseY = tipY - uy * headLen;
  const px = -uy;
  const py = ux;
  const p1 = `${baseX + (px * headW) / 2},${baseY + (py * headW) / 2}`;
  const p2 = `${baseX - (px * headW) / 2},${baseY - (py * headW) / 2}`;
  return {
    x1: startX,
    y1: startY,
    x2: baseX,
    y2: baseY,
    head: `${tipX},${tipY} ${p1} ${p2}`,
  };
}

export default function Board({
  fen,
  orientation = 'w',
  interactive = false,
  onMove,
  lastMove,
  arrows = [],
  highlights = [],
  moveBadge = null,
}: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const [promo, setPromo] = useState<{ from: string; to: string } | null>(null);
  const [capture, setCapture] = useState<Capture | null>(null);
  const prevPieces = useRef<Map<string, BoardPiece> | null>(null);
  const captureId = useRef(0);
  const captureTimer = useRef<number | null>(null);
  // Piece being dragged with the mouse or a finger: position in board pixels and the square under it.
  const [drag, setDrag] = useState<{ from: string; x: number; y: number; over: string | null } | null>(null);
  const dragRef = useRef<{ from: string; pointerId: number; startX: number; startY: number; active: boolean } | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return null;
    }
  }, [fen]);

  useEffect(() => {
    setSelected(null);
    setPromo(null);
    setDrag(null);
    dragRef.current = null;
  }, [fen]);

  // Play a short capture effect on the square where a piece was just taken.
  useEffect(() => {
    if (!chess) return;
    const next = piecesOf(chess);
    const prev = prevPieces.current;
    prevPieces.current = next;
    const lost = prev ? capturedPiece(prev, next) : null;
    if (!lost) return;
    const id = ++captureId.current;
    setCapture({ id, ...lost });
    if (captureTimer.current) window.clearTimeout(captureTimer.current);
    captureTimer.current = window.setTimeout(() => {
      setCapture((c) => (c && c.id === id ? null : c));
    }, 900);
  }, [chess]);

  useEffect(
    () => () => {
      if (captureTimer.current) window.clearTimeout(captureTimer.current);
    },
    [],
  );

  const legalForSelected = useMemo<Move[]>(() => {
    if (!chess || !selected) return [];
    try {
      return chess.moves({ square: selected as Square, verbose: true }) as Move[];
    } catch {
      return [];
    }
  }, [chess, selected]);

  const targets = useMemo(() => new Set<string>(legalForSelected.map((m) => String(m.to))), [legalForSelected]);

  const checkSquare = useMemo(() => {
    if (!chess || !chess.inCheck()) return null;
    const turn = chess.turn();
    for (const row of chess.board()) {
      for (const p of row) {
        if (p && p.type === 'k' && p.color === turn) return p.square as string;
      }
    }
    return null;
  }, [chess]);

  if (!chess) return <div className="board board-error">Không đọc được thế cờ</div>;

  const turn = chess.turn();
  const highlightSet = new Set(highlights);

  function squareFromPoint(clientX: number, clientY: number): string | null {
    const el = gridRef.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    const fx = (clientX - r.left) / r.width;
    const fy = (clientY - r.top) / r.height;
    if (fx < 0 || fx >= 1 || fy < 0 || fy >= 1) return null;
    const col = Math.min(7, Math.floor(fx * 8));
    const row = Math.min(7, Math.floor(fy * 8));
    const file = orientation === 'w' ? col : 7 - col;
    const rank = orientation === 'w' ? 8 - row : row + 1;
    return String.fromCharCode(97 + file) + rank;
  }

  function tryMove(from: string, to: string) {
    if (!chess) return;
    const mv = (chess.moves({ square: from as Square, verbose: true }) as Move[]).find((m) => String(m.to) === to);
    if (!mv) return;
    if (mv.promotion) {
      setPromo({ from, to });
      return;
    }
    setSelected(null);
    onMove?.({ from: mv.from, to: mv.to });
  }

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!interactive || !chess || promo || dragRef.current) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const sq = squareFromPoint(e.clientX, e.clientY);
    if (!sq) return;
    // Clicking a reachable square moves the selected piece.
    if (selected && targets.has(sq)) {
      e.preventDefault();
      tryMove(selected, sq);
      return;
    }
    const p = chess.get(sq as Square);
    if (p && p.color === turn) {
      e.preventDefault();
      setSelected(sq);
      dragRef.current = { from: sq, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, active: false };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* pointer capture not available */
      }
    } else {
      setSelected(null);
    }
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    if (!d.active) {
      if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 5) return;
      d.active = true;
    }
    const r = e.currentTarget.getBoundingClientRect();
    setDrag({ from: d.from, x: e.clientX - r.left, y: e.clientY - r.top, over: squareFromPoint(e.clientX, e.clientY) });
  }

  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const d = dragRef.current;
    dragRef.current = null;
    if (d) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    }
    if (!d || d.pointerId !== e.pointerId) return;
    // No movement: it was a click, the piece stays selected (handled on pointer down).
    if (!d.active) return;
    const over = squareFromPoint(e.clientX, e.clientY);
    setDrag(null);
    if (over && over !== d.from && targets.has(over)) {
      tryMove(d.from, over);
    } else if (over && over !== d.from) {
      setSelected(null);
    }
  }

  function onPointerCancel() {
    dragRef.current = null;
    setDrag(null);
  }

  const dragPiece = drag ? chess.get(drag.from as Square) : null;
  const dropSquare = drag?.over && targets.has(drag.over) ? drag.over : null;

  const cells: React.ReactNode[] = [];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const file = orientation === 'w' ? col : 7 - col;
      const rank = orientation === 'w' ? 8 - row : row + 1;
      const sq = String.fromCharCode(97 + file) + rank;
      const p = chess.get(sq as Square);
      const isDark = (file + (rank - 1)) % 2 === 0;
      const cls = ['sq', isDark ? 'dark' : 'light'];
      if (lastMove && (sq === lastMove.from || sq === lastMove.to)) cls.push('hl-last');
      if (selected === sq) cls.push('hl-selected');
      if (highlightSet.has(sq)) cls.push('hl-hint');
      if (checkSquare === sq) cls.push('hl-check');
      if (targets.has(sq)) cls.push(p ? 'target-capture' : 'target-empty');
      if (drag && sq === drag.from) cls.push('piece-dragging');
      if (dropSquare === sq) cls.push('hl-drop');
      cells.push(
        <div key={sq} className={cls.join(' ')} data-square={sq}>
          {col === 0 && <span className="coord coord-rank">{rank}</span>}
          {row === 7 && <span className="coord coord-file">{String.fromCharCode(97 + file)}</span>}
          {p && <Piece type={p.type} color={p.color} />}
        </div>,
      );
    }
  }

  const promoColor = promo ? chess.get(promo.from as unknown as Square)?.color ?? 'w' : 'w';

  return (
    <div className={`board orientation-${orientation}`}>
      <div
        className="board-grid"
        ref={gridRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
      >
        {cells}
      </div>
      <svg className="board-arrows" viewBox="0 0 8 8" preserveAspectRatio="none" aria-hidden="true">
        {arrows.map((a, i) => {
          const g = arrowGeometry(a, orientation);
          if (!g) return null;
          const color = a.color ?? '#81b64c';
          return (
            <g key={i} opacity={0.88}>
              <line x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} stroke={color} strokeWidth={0.15} strokeLinecap="round" />
              <polygon points={g.head} fill={color} />
            </g>
          );
        })}
      </svg>
      {moveBadge && (() => {
        const [cx, cy] = centerOf(moveBadge.square, orientation);
        const col = cx - 0.5;
        const row = cy - 0.5;
        // Top-right corner of the square, kept inside the board on the edges.
        const left = col === 7 ? `calc(100% - var(--badge))` : `calc(${(col + 1) * 12.5}% - var(--badge) * 0.62)`;
        const top = row === 0 ? '0%' : `calc(${row * 12.5}% - var(--badge) * 0.38)`;
        return (
          <span key={`${moveBadge.square}-${moveBadge.verdict}`} className="move-badge" style={{ left, top }} aria-label={moveBadge.verdict}>
            <VerdictIcon verdict={moveBadge.verdict} size="fluid" />
          </span>
        );
      })()}
      {capture && (() => {
        const [cx, cy] = centerOf(capture.square, orientation);
        return (
          <div
            key={capture.id}
            className={`capture-fx fx-${capture.type}`}
            style={{ left: `${cx * 12.5}%`, top: `${cy * 12.5}%` }}
            aria-hidden="true"
          >
            <span className="fx-ring" />
            <span className="fx-piece">
              <Piece type={capture.type} color={capture.color} />
            </span>
            <span className="fx-bits">
              {FX_BITS.map((i) => (
                <span key={i} className="fx-bit" />
              ))}
            </span>
          </div>
        );
      })()}
      {drag && dragPiece && (
        <span className="drag-ghost" style={{ left: `${drag.x}px`, top: `${drag.y}px` }}>
          <Piece type={dragPiece.type} color={dragPiece.color} />
        </span>
      )}
      {promo && (
        <div className="promo-overlay" onClick={() => setPromo(null)}>
          <div className="promo-card" onClick={(e) => e.stopPropagation()}>
            <div className="promo-title">Phong cấp thành</div>
            <div className="promo-options">
              {(['q', 'r', 'b', 'n'] as Promo[]).map((p) => (
                <button
                  key={p}
                  className="promo-btn"
                  title={p === 'q' ? 'Hậu' : p === 'r' ? 'Xe' : p === 'b' ? 'Tượng' : 'Mã'}
                  onClick={() => {
                    const cur = promo;
                    setPromo(null);
                    onMove?.({ from: cur.from, to: cur.to, promotion: p });
                  }}
                >
                  <Piece type={p} color={promoColor} />
                </button>
              ))}
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => setPromo(null)}>
              Hủy
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
