import { useRef } from 'react';
import { BLANK_TILE, getLetterValue, TILE_BADGES } from '../../engine';
import type { Coord, GridSize, ShiftOp } from '../../engine';

export interface ShiftAnimState {
  op: ShiftOp;
  seq: number;
}

export interface FloatingScorePopup {
  coord: Coord;
  label: string;
  sublabel?: string;
  gold: boolean;
  seq: number;
  burst: boolean;
}

interface BoardGridProps {
  board: readonly (readonly string[])[];
  goldTiles: readonly (readonly number[])[];
  fuseTiles: readonly (readonly number[])[];
  gridSize: GridSize;
  flashingCoords: readonly Coord[];
  freshCoords: readonly Coord[];
  shakingCoord: Coord | null;
  boardShaking?: boolean;
  flashVariant?: 'normal' | 'gold' | 'cross' | 'blank';
  shiftAnim: ShiftAnimState | null;
  floatingPopup: FloatingScorePopup | null;
  shiftsDisabled?: boolean;
  tilesDisabled?: boolean;
  onShift: (op: ShiftOp) => void;
  onClaimAt: (coord: Coord) => void;
  onBoardTripleTap?: () => void;
}

const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'];
const BURST_PARTICLES = Array.from({ length: 12 }, (_, i) => {
  const angle = (i / 12) * Math.PI * 2;
  const dist = i % 2 === 0 ? 58 : 42;
  return {
    id: i,
    tx: `${Math.round(Math.cos(angle) * dist)}px`,
    ty: `${Math.round(Math.sin(angle) * dist)}px`,
    rot: `${(i * 47) % 180}deg`,
    delay: `${(i % 3) * 28}ms`,
  };
});

export function BoardGrid({
  board,
  goldTiles,
  fuseTiles,
  gridSize,
  flashingCoords,
  freshCoords,
  shakingCoord,
  boardShaking = false,
  flashVariant = 'normal',
  shiftAnim,
  floatingPopup,
  shiftsDisabled = false,
  tilesDisabled = false,
  onShift,
  onClaimAt,
  onBoardTripleTap,
}: BoardGridProps) {
  const flashIndexMap = new Map<string, number>();
  flashingCoords.forEach((c, idx) => flashIndexMap.set(`${c.row}:${c.col}`, idx));

  const freshIndexMap = new Map<string, number>();
  freshCoords.forEach((c, idx) => freshIndexMap.set(`${c.row}:${c.col}`, idx));

  const pointerStartRef = useRef<{ x: number; y: number; row: number; col: number } | null>(null);
  const swipedRef = useRef(false);
  const boardTapDownRef = useRef<{ x: number; y: number } | null>(null);
  const tapTimesRef = useRef<number[]>([]);

  const handleWellPointerDown = (e: React.PointerEvent) => {
    boardTapDownRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleWellPointerUp = (e: React.PointerEvent) => {
    const down = boardTapDownRef.current;
    boardTapDownRef.current = null;
    if (!onBoardTripleTap || !down) return;
    const dist = Math.max(Math.abs(e.clientX - down.x), Math.abs(e.clientY - down.y));
    if (dist >= 24) {
      tapTimesRef.current = [];
      return;
    }
    const now = Date.now();
    const recent = [...tapTimesRef.current.filter((t) => now - t < 550), now];
    if (recent.length >= 3) {
      tapTimesRef.current = [];
      onBoardTripleTap();
    } else {
      tapTimesRef.current = recent;
    }
  };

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

  const getSlideInfo = (r: number, c: number): { cls: string; wrapped: boolean } => {
    if (!shiftAnim) return { cls: '', wrapped: false };
    const { op } = shiftAnim;
    if (op.axis === 'row' && op.index === r) {
      const wrapped =
        (op.direction === 'right' && c === 0) ||
        (op.direction === 'left' && c === gridSize - 1);
      return {
        cls: op.direction === 'right' ? 'tile-btn--slide-right' : 'tile-btn--slide-left',
        wrapped,
      };
    }
    if (op.axis === 'col' && op.index === c) {
      const wrapped =
        (op.direction === 'down' && r === 0) ||
        (op.direction === 'up' && r === gridSize - 1);
      return {
        cls: op.direction === 'down' ? 'tile-btn--slide-down' : 'tile-btn--slide-up',
        wrapped,
      };
    }
    return { cls: '', wrapped: false };
  };

  return (
    <div
      className={`board-well ${boardShaking ? 'board-well--blast' : ''}`}
      onPointerDown={handleWellPointerDown}
      onPointerUp={handleWellPointerUp}
      onPointerCancel={() => {
        boardTapDownRef.current = null;
      }}
    >
      <div
        className={`board-grid ${gridSize === 6 ? 'board-grid--six' : ''}`}
        style={{
          gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${gridSize}, minmax(0, 1fr))`,
        }}
        role="grid"
        aria-label={`Shift Word ${gridSize} by ${gridSize} letter board. Swipe a row or column to shift it, or tap the first letter of a word (or a joker tile) to claim it.`}
        onPointerUp={handleGridPointerUp}
        onPointerCancel={() => {
          pointerStartRef.current = null;
        }}
      >
        {/* Celebratory Radial Burst Particles on Special Claims */}
        {floatingPopup?.burst && (
          <div
            key={`burst-${floatingPopup.seq}`}
            className="burst-layer"
            style={{
              left: `${((floatingPopup.coord.col + 0.5) / gridSize) * 100}%`,
              top: `${((floatingPopup.coord.row + 0.5) / gridSize) * 100}%`,
            }}
            aria-hidden="true"
          >
            {BURST_PARTICLES.map((p) => (
              <span
                key={p.id}
                className={`burst-dot ${
                  floatingPopup.gold ? 'burst-dot--gold' : p.id % 2 === 0 ? 'burst-dot--green' : 'burst-dot--warm'
                }`}
                style={
                  {
                    '--tx': p.tx,
                    '--ty': p.ty,
                    '--rot': p.rot,
                    '--p-delay': p.delay,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        )}

        {/* Juicy Floating Score Pill */}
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
            <span>{floatingPopup.label}</span>
            {floatingPopup.sublabel && (
              <span className="floating-score-sub">{floatingPopup.sublabel}</span>
            )}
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

            const flashOrder = flashIndexMap.get(key);
            const isFlashing = flashOrder !== undefined;
            const freshOrder = freshIndexMap.get(key);
            const isFresh = freshOrder !== undefined;

            const isShaking = shakingCoord?.row === r && shakingCoord?.col === c;
            const { cls: slideClass, wrapped } = getSlideInfo(r, c);
            const pts = isEmpty || isWildcard ? 0 : getLetterValue(letter);

            const classes = [
              'tile-btn',
              gridSize === 6 ? 'tile-btn--six' : '',
              isEmpty ? 'tile-btn--blank' : '',
              isWildcard ? 'tile-btn--wildcard' : '',
              isGold ? 'tile-btn--gold' : '',
              isFuse ? 'tile-btn--fuse' : '',
              isFuseUrgent ? 'tile-btn--fuse-urgent' : '',
              isFlashing ? `tile-btn--flash tile-btn--flash-${flashVariant}` : '',
              isFresh ? 'tile-btn--fresh' : '',
              isShaking ? 'tile-btn--shake' : '',
              slideClass,
              wrapped ? 'tile-btn--wrapped' : '',
            ]
              .filter(Boolean)
              .join(' ');

            const animDelayMs = isFlashing
              ? flashOrder * 48
              : isFresh
                ? freshOrder * 42
                : 0;

            const animKey =
              slideClass && shiftAnim ? `${r}-${c}-s${shiftAnim.seq}` : `${r}-${c}`;

            const ariaLabel = isEmpty
              ? `Cleared tile, Row ${r + 1}, Column ${COL_LABELS[c]}`
              : isWildcard
                ? `Joker tile, must cross a horizontal and vertical word, Row ${r + 1}, Column ${COL_LABELS[c]}. Tap to claim both words for ${'4×'} points.`
                : `Letter ${letter} (${pts} ${pts === 1 ? 'point' : 'points'})${
                    isGold ? (goldVal > 0 ? `, 2x Gold expires in ${goldVal} shifts` : ', 2x Gold') : ''
                  }${isFuse ? `, Fuse hazard explodes in ${fuseVal} shifts` : ''}, Row ${r + 1}, Column ${COL_LABELS[c]}. Tap to claim word starting here or swipe to shift.`;

            return (
              <button
                key={animKey}
                type="button"
                className={classes}
                style={animDelayMs > 0 ? ({ '--tile-delay': `${animDelayMs}ms` } as React.CSSProperties) : undefined}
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
                    {goldVal > 0 ? `${TILE_BADGES.gold}${goldVal}` : '2×'}
                  </span>
                )}
                {isFuse && (
                  <span className="tile-fuse-badge" aria-hidden="true">
                    {fuseVal}
                  </span>
                )}
                {isWildcard ? (
                  <span className="tile-wildcard-glyph" aria-hidden="true">
                    {TILE_BADGES.blank}
                  </span>
                ) : (
                  <span>{letter}</span>
                )}
                {!isEmpty && !isWildcard && <span className="tile-points-sub">{pts}</span>}
              </button>
            );
          }),
        )}
      </div>
    </div>
  );
}
