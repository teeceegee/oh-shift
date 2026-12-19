import { useRef } from 'react';
import { BLANK_TILE, getLetterValue } from '../../engine';
import type { Coord, GridSize, ShiftOp } from '../../engine';

export interface ShiftAnimState {
  op: ShiftOp;
  seq: number;
}

export interface FloatingScorePopup {
  coord: Coord;
  label: string;
  gold: boolean;
  seq: number;
}

interface BoardGridProps {
  board: readonly (readonly string[])[];
  goldTiles: readonly (readonly number[])[];
  fuseTiles: readonly (readonly number[])[];
  gridSize: GridSize;
  flashingCoords: readonly Coord[];
  freshCoords: readonly Coord[];
  shakingCoord: Coord | null;
  shiftAnim: ShiftAnimState | null;
  floatingPopup: FloatingScorePopup | null;
  shiftsDisabled?: boolean;
  tilesDisabled?: boolean;
  onShift: (op: ShiftOp) => void;
  onClaimAt: (coord: Coord) => void;
}

const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function BoardGrid({
  board,
  goldTiles,
  fuseTiles,
  gridSize,
  flashingCoords,
  freshCoords,
  shakingCoord,
  shiftAnim,
  floatingPopup,
  shiftsDisabled = false,
  tilesDisabled = false,
  onShift,
  onClaimAt,
}: BoardGridProps) {
  const flashSet = new Set(flashingCoords.map((c) => `${c.row}:${c.col}`));
  const freshSet = new Set(freshCoords.map((c) => `${c.row}:${c.col}`));

  const pointerStartRef = useRef<{ x: number; y: number; row: number; col: number } | null>(null);
  const swipedRef = useRef(false);

  const handleTilePointerDown = (row: number, col: number, e: React.PointerEvent) => {
    pointerStartRef.current = { x: e.clientX, y: e.clientY, row, col };
    swipedRef.current = false;
  };

  const handleGridPointerUp = (e: React.PointerEvent) => {
    const start = pointerStartRef.current;
    if (!start) return;
    pointerStartRef.current = null;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    const SWIPE_THRESHOLD = 24;

    if (Math.max(absX, absY) >= SWIPE_THRESHOLD) {
      swipedRef.current = true;
      if (shiftsDisabled) return;
      if (absX >= absY) {
        onShift({
          axis: 'row',
          index: start.row,
          direction: dx > 0 ? 'right' : 'left',
        });
      } else {
        onShift({
          axis: 'col',
          index: start.col,
          direction: dy > 0 ? 'down' : 'up',
        });
      }
    }
  };

  const getSlideClass = (r: number, c: number): string => {
    if (!shiftAnim) return '';
    const { op } = shiftAnim;
    if (op.axis === 'row' && op.index === r) {
      return op.direction === 'right' ? 'tile-btn--slide-right' : 'tile-btn--slide-left';
    }
    if (op.axis === 'col' && op.index === c) {
      return op.direction === 'down' ? 'tile-btn--slide-down' : 'tile-btn--slide-up';
    }
    return '';
  };

  return (
    <div className="board-well">
      <div
        className={`board-grid ${gridSize === 6 ? 'board-grid--six' : ''}`}
        style={{ gridTemplateColumns: `repeat(${gridSize}, 1fr)` }}
        role="grid"
        aria-label={`Oh! Shift ${gridSize} by ${gridSize} letter board. Swipe a row or column to shift it, or tap the first letter of a word (or a blank wildcard tile) to claim it.`}
        onPointerUp={handleGridPointerUp}
        onPointerCancel={() => {
          pointerStartRef.current = null;
        }}
      >
        {floatingPopup && (
          <div
            key={floatingPopup.seq}
            className={`floating-score-pill ${
              floatingPopup.gold ? 'floating-score-pill--gold' : ''
            }`}
            style={{
              left: `${((floatingPopup.coord.col + 0.5) / gridSize) * 100}%`,
              top: `${((floatingPopup.coord.row + 0.35) / gridSize) * 100}%`,
            }}
            aria-hidden="true"
          >
            {floatingPopup.label}
          </div>
        )}

        {board.map((rowArr, r) =>
          rowArr.map((letter, c) => {
            const key = `${r}:${c}`;
            const isEmpty = !letter;
            const isWildcard = letter === BLANK_TILE;
            const goldVal = isEmpty ? 0 : goldTiles[r]?.[c] ?? 0;
            const isGold = goldVal !== 0;
            const fuseVal = isEmpty ? 0 : fuseTiles[r]?.[c] ?? 0;
            const isFuse = fuseVal > 0;
            const isFuseUrgent = isFuse && fuseVal <= 2;
            const isFlashing = flashSet.has(key);
            const isFresh = freshSet.has(key);
            const isShaking = shakingCoord?.row === r && shakingCoord?.col === c;
            const slideClass = getSlideClass(r, c);
            const pts = isEmpty || isWildcard ? 0 : getLetterValue(letter);

            const classes = [
              'tile-btn',
              gridSize === 6 ? 'tile-btn--six' : '',
              isEmpty ? 'tile-btn--blank' : '',
              isWildcard ? 'tile-btn--wildcard' : '',
              isGold ? 'tile-btn--gold' : '',
              isFuse ? 'tile-btn--fuse' : '',
              isFuseUrgent ? 'tile-btn--fuse-urgent' : '',
              isFlashing ? 'tile-btn--flash' : '',
              isFresh ? 'tile-btn--fresh' : '',
              isShaking ? 'tile-btn--shake' : '',
              slideClass,
            ]
              .filter(Boolean)
              .join(' ');

            const animKey =
              slideClass && shiftAnim ? `${r}-${c}-s${shiftAnim.seq}` : `${r}-${c}`;

            const ariaLabel = isEmpty
              ? `Cleared tile, Row ${r + 1}, Column ${COL_LABELS[c]}`
              : isWildcard
                ? `Blank wildcard tile, must cross a horizontal and vertical word, Row ${r + 1}, Column ${COL_LABELS[c]}. Tap to claim both words.`
                : `Letter ${letter} (${pts} ${pts === 1 ? 'point' : 'points'})${
                    isGold ? (goldVal > 0 ? `, 2x Gold expires in ${goldVal} shifts` : ', 2x Gold') : ''
                  }${isFuse ? `, Fuse hazard explodes in ${fuseVal} shifts` : ''}, Row ${r + 1}, Column ${COL_LABELS[c]}. Tap to claim word starting here or swipe to shift.`;

            return (
              <button
                key={animKey}
                type="button"
                className={classes}
                disabled={tilesDisabled || isEmpty}
                aria-label={ariaLabel}
                onPointerDown={(e) => handleTilePointerDown(r, c, e)}
                onClick={() => {
                  if (swipedRef.current) {
                    swipedRef.current = false;
                    return;
                  }
                  onClaimAt({ row: r, col: c });
                }}
              >
                {isGold && (
                  <span className="tile-gold-badge">
                    {goldVal > 0 ? `2×·${goldVal}` : '2×'}
                  </span>
                )}
                {isFuse && (
                  <span className="tile-fuse-badge" aria-hidden="true">
                    {fuseVal}
                  </span>
                )}
                {isWildcard ? (
                  <span className="tile-wildcard-glyph" aria-hidden="true">
                    +
                  </span>
                ) : (
                  <span>{letter}</span>
                )}
                {!isEmpty && !isWildcard && <span className="tile-points-sub">{pts}</span>}
                {isWildcard && <span className="tile-points-sub">★</span>}
              </button>
            );
          }),
        )}
      </div>
    </div>
  );
}
