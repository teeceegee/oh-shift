import { useRef } from 'react';
import { BOARD_SIZE, getLetterValue } from '../../engine';
import type { Coord, ShiftOp } from '../../engine';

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
  goldTiles: readonly (readonly boolean[])[];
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

const COL_LABELS = ['A', 'B', 'C', 'D', 'E'];

export function BoardGrid({
  board,
  goldTiles,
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
      {/* Inner 5x5 Letter Tile Grid — swipe any row/col to shift, tap first letter to claim */}
      <div
        className="board-grid"
        role="grid"
        aria-label="Oh! Shift 5 by 5 letter board. Swipe a row or column to shift it, or tap the first letter of a word to claim it."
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
              left: `${((floatingPopup.coord.col + 0.5) / BOARD_SIZE) * 100}%`,
              top: `${((floatingPopup.coord.row + 0.35) / BOARD_SIZE) * 100}%`,
            }}
            aria-hidden="true"
          >
            {floatingPopup.label}
          </div>
        )}

        {board.map((rowArr, r) =>
          rowArr.map((letter, c) => {
            const key = `${r}:${c}`;
            const isBlank = !letter;
            const isGold = !isBlank && Boolean(goldTiles[r]?.[c]);
            const isFlashing = flashSet.has(key);
            const isFresh = freshSet.has(key);
            const isShaking = shakingCoord?.row === r && shakingCoord?.col === c;
            const slideClass = getSlideClass(r, c);
            const pts = isBlank ? 0 : getLetterValue(letter);

            const classes = [
              'tile-btn',
              isBlank ? 'tile-btn--blank' : '',
              isGold ? 'tile-btn--gold' : '',
              isFlashing ? 'tile-btn--flash' : '',
              isFresh ? 'tile-btn--fresh' : '',
              isShaking ? 'tile-btn--shake' : '',
              slideClass,
            ]
              .filter(Boolean)
              .join(' ');

            const animKey =
              slideClass && shiftAnim ? `${r}-${c}-s${shiftAnim.seq}` : `${r}-${c}`;

            return (
              <button
                key={animKey}
                type="button"
                className={classes}
                disabled={tilesDisabled || isBlank}
                aria-label={
                  isBlank
                    ? `Cleared tile, Row ${r + 1}, Column ${COL_LABELS[c]}`
                    : `Letter ${letter} (${pts} ${pts === 1 ? 'point' : 'points'})${
                        isGold ? ', 2x Gold Multiplier' : ''
                      }, Row ${r + 1}, Column ${COL_LABELS[c]}. Tap to claim word starting here or swipe to shift.`
                }
                onPointerDown={(e) => handleTilePointerDown(r, c, e)}
                onClick={() => {
                  if (swipedRef.current) {
                    swipedRef.current = false;
                    return;
                  }
                  onClaimAt({ row: r, col: c });
                }}
              >
                {isGold && <span className="tile-gold-badge">2×</span>}
                <span>{letter}</span>
                {!isBlank && <span className="tile-points-sub">{pts}</span>}
              </button>
            );
          }),
        )}
      </div>
    </div>
  );
}
