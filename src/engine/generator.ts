import { cloneGrid } from './board';
import {
  BLANK_TILE,
  DEFAULT_ECONOMY,
  getLetterBoardCap,
  getVowelBounds,
  LETTER_WEIGHTS,
  VOWELS,
} from './config';
import { createPrng, type Prng } from './prng';
import type { Coord, EconomyConfig, GameMode, GridSize } from './types';

const VOWEL_WEIGHTS = LETTER_WEIGHTS.filter(([ch]) => VOWELS.has(ch));
const CONSONANT_WEIGHTS = LETTER_WEIGHTS.filter(([ch]) => !VOWELS.has(ch));

function pickFromPool(
  prng: Prng,
  pool: ReadonlyArray<readonly [string, number]>,
  counts: Readonly<Record<string, number>>,
  gridSize: GridSize,
  avoidLetter?: string,
): string {
  const eligible = pool.filter(
    ([ch]) => (counts[ch] ?? 0) < getLetterBoardCap(ch, gridSize) && ch !== avoidLetter,
  );
  const activePool =
    eligible.length > 0
      ? eligible
      : pool.filter(([ch]) => (counts[ch] ?? 0) < getLetterBoardCap(ch, gridSize));
  const finalPool = activePool.length > 0 ? activePool : pool;

  const total = finalPool.reduce((sum, [, w]) => sum + w, 0);
  let r = prng.next() * total;
  for (const [letter, weight] of finalPool) {
    r -= weight;
    if (r <= 0) return letter;
  }
  return finalPool[0][0];
}

export function createEmptyNumberGrid(size: GridSize): number[][] {
  return Array.from({ length: size }, () => new Array(size).fill(0));
}

export function countNonZero(grid: readonly (readonly number[])[]): number {
  let count = 0;
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] !== 0) count++;
    }
  }
  return count;
}

export function countBlankTiles(board: readonly (readonly string[])[]): number {
  let count = 0;
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r].length; c++) {
      if (board[r][c] === BLANK_TILE) count++;
    }
  }
  return count;
}

/**
 * Generates a balanced 5x5 or 6x6 starting board with healthy vowel bounds,
 * per-letter caps, an initial 2x Gold tile (timed in Challenge mode),
 * and occasional starting Blank Wildcard / Fuse Hazard tiles in Challenge mode.
 */
export function generateStartingBoard(
  seed: string,
  gridSize: GridSize,
  mode: GameMode,
  config: EconomyConfig = DEFAULT_ECONOMY,
): {
  board: string[][];
  goldTiles: number[][];
  fuseTiles: number[][];
} {
  const prng = createPrng(`${seed}:start-board-v6:${gridSize}`);
  const board: string[][] = Array.from({ length: gridSize }, () =>
    new Array(gridSize).fill(''),
  );
  const counts: Record<string, number> = {};
  const bounds = getVowelBounds(gridSize);
  let vowels = 0;

  const allCoords: Coord[] = [];
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      allCoords.push({ row: r, col: c });
    }
  }
  const order = prng.shuffle(allCoords);

  for (let i = 0; i < order.length; i++) {
    const remainingSlots = order.length - i;
    const needVowel = vowels + remainingSlots <= bounds.min;
    const forbidVowel = vowels >= bounds.max;

    const pool = needVowel
      ? VOWEL_WEIGHTS
      : forbidVowel
        ? CONSONANT_WEIGHTS
        : LETTER_WEIGHTS;

    const ch = pickFromPool(prng, pool, counts, gridSize);
    board[order[i].row][order[i].col] = ch;
    counts[ch] = (counts[ch] ?? 0) + 1;
    if (VOWELS.has(ch)) vowels++;
  }

  const goldTiles = createEmptyNumberGrid(gridSize);
  const fuseTiles = createEmptyNumberGrid(gridSize);

  const specials = prng.shuffle(allCoords);
  const goldSpot = specials[0];
  goldTiles[goldSpot.row][goldSpot.col] =
    mode === 'challenge' ? config.challengeGoldLifetime : -1;

  // Start Challenge (and 6x6) boards with 1 Blank Wildcard tile (avoiding vowels if at min bound)
  if (mode === 'challenge' || gridSize === 6) {
    const blankSpot =
      specials.find((c) => !VOWELS.has(board[c.row][c.col]) && goldTiles[c.row][c.col] === 0) ??
      specials[1];
    board[blankSpot.row][blankSpot.col] = BLANK_TILE;
  }

  // Start Challenge mode with 1 Fuse Hazard tile for instant jeopardy
  if (mode === 'challenge') {
    const fuseSpot =
      specials.find(
        (c) => goldTiles[c.row][c.col] === 0 && board[c.row][c.col] !== BLANK_TILE,
      ) ?? specials[2];
    fuseTiles[fuseSpot.row][fuseSpot.col] = config.challengeFuseLifetime;
  }

  return { board, goldTiles, fuseTiles };
}

const DAILY_BAG_SIZE = 25;
const DAILY_BAG_VOWELS = ['E', 'E', 'E', 'A', 'A', 'I', 'I', 'O', 'O', 'U'] as const;

interface DailyBagEntry {
  letter: string;
  gold: boolean;
}

/**
 * Generates a deterministic, balanced 25-tile bag for Daily mode.
 * Every player receives the exact same sequence of letters, Gold tiles, and Jokers
 * regardless of which words they clear or in what order.
 */
function buildDailyBag(seed: string, bagIndex: number): DailyBagEntry[] {
  const prng = createPrng(`${seed}:daily-bag-v1:${bagIndex}`);
  const letters: string[] = [...DAILY_BAG_VOWELS];
  const counts: Record<string, number> = {};
  for (const ch of letters) {
    counts[ch] = (counts[ch] ?? 0) + 1;
  }

  while (letters.length < DAILY_BAG_SIZE) {
    const ch = pickFromPool(prng, CONSONANT_WEIGHTS, counts, 5);
    letters.push(ch);
    counts[ch] = (counts[ch] ?? 0) + 1;
  }

  // Fisher-Yates shuffle so letter order is identical for all players
  for (let i = letters.length - 1; i > 0; i--) {
    const j = prng.nextInt(i + 1);
    const tmp = letters[i];
    letters[i] = letters[j];
    letters[j] = tmp;
  }

  // Fixed Joker position (1 per bag, never first 3 draws) & 2 fixed Gold positions
  const jokerPos = 3 + prng.nextInt(15);
  const goldPositions = new Set<number>();
  while (goldPositions.size < 2) {
    const pos = prng.nextInt(DAILY_BAG_SIZE);
    if (pos !== jokerPos) goldPositions.add(pos);
  }

  return letters.map((letter, idx) => ({
    letter: idx === jokerPos ? BLANK_TILE : letter,
    gold: goldPositions.has(idx),
  }));
}

export function drawFromDailyBag(seed: string, cursor: number): DailyBagEntry {
  const zeroIdx = Math.max(0, cursor - 1);
  const bagIndex = Math.floor(zeroIdx / DAILY_BAG_SIZE);
  const posInBag = zeroIdx % DAILY_BAG_SIZE;
  return buildDailyBag(seed, bagIndex)[posInBag];
}

/**
 * Board-aware replacement generator (with deterministic shared bag for Daily mode):
 * - Daily mode: draws strictly from a pre-shuffled balanced 25-tile bag so all players
 *   get the exact same sequence of letters, Gold tiles, and Jokers.
 * - Endless / Challenge: keeps vowels strictly inside bounds for 5x5 (8..11) or 6x6 (11..16),
 *   enforces per-letter caps, and spawns specials on freshly flipped replacement tiles.
 */
export function applyBoardAwareReplacements(
  boardBefore: readonly (readonly string[])[],
  goldBefore: readonly (readonly number[])[],
  fuseBefore: readonly (readonly number[])[],
  clearedCoords: readonly Coord[],
  seed: string,
  startCursor: number,
  gridSize: GridSize,
  mode: GameMode,
  finalSweepNoRespawn: boolean,
  config: EconomyConfig = DEFAULT_ECONOMY,
): {
  boardAfter: string[][];
  goldAfter: number[][];
  fuseAfter: number[][];
  nextCursor: number;
} {
  const boardAfter = cloneGrid(boardBefore);
  const goldAfter = cloneGrid(goldBefore);
  const fuseAfter = cloneGrid(fuseBefore);

  for (const { row, col } of clearedCoords) {
    boardAfter[row][col] = '';
    goldAfter[row][col] = 0;
    fuseAfter[row][col] = 0;
  }

  if (finalSweepNoRespawn) {
    return { boardAfter, goldAfter, fuseAfter, nextCursor: startCursor };
  }

  if (mode === 'daily') {
    let cursor = startCursor;
    for (let i = 0; i < clearedCoords.length; i++) {
      cursor += 1;
      const { row, col } = clearedCoords[i];
      const entry = drawFromDailyBag(seed, cursor);
      boardAfter[row][col] = entry.letter;
      goldAfter[row][col] = entry.gold ? -1 : 0;
    }
    return { boardAfter, goldAfter, fuseAfter, nextCursor: cursor };
  }

  const bounds = getVowelBounds(gridSize);
  const counts: Record<string, number> = {};
  let vowels = 0;
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      const ch = boardAfter[r][c];
      if (!ch || ch === BLANK_TILE) continue;
      counts[ch] = (counts[ch] ?? 0) + 1;
      if (VOWELS.has(ch)) vowels++;
    }
  }

  let cursor = startCursor;
  for (let i = 0; i < clearedCoords.length; i++) {
    cursor += 1;
    const { row, col } = clearedCoords[i];
    const prevLetter = boardBefore[row][col];
    const prng = createPrng(`${seed}:draw-v6:${cursor}`);

    const remainingToFill = clearedCoords.length - i;
    const needVowel = vowels + remainingToFill <= bounds.min;
    const forbidVowel = vowels >= bounds.max;

    const pool = needVowel
      ? VOWEL_WEIGHTS
      : forbidVowel
        ? CONSONANT_WEIGHTS
        : LETTER_WEIGHTS;

    const nextCh = pickFromPool(prng, pool, counts, gridSize, prevLetter);
    boardAfter[row][col] = nextCh;
    counts[nextCh] = (counts[nextCh] ?? 0) + 1;
    if (VOWELS.has(nextCh)) vowels++;
  }

  const specialPrng = createPrng(`${seed}:special-v6:${cursor}`);

  // 1. Gold Multiplier Tile spawning
  const existingGold = countNonZero(goldAfter);
  if (
    clearedCoords.length > 0 &&
    (existingGold === 0 || (existingGold === 1 && specialPrng.next() < 0.22))
  ) {
    const spot = specialPrng.pick(clearedCoords);
    goldAfter[spot.row][spot.col] =
      mode === 'challenge' ? config.challengeGoldLifetime : -1;
  }

  // 2. Occasional Blank Wildcard tile (max 1 on board; avoids overwriting gold or dipping vowels below min)
  const existingBlanks = countBlankTiles(boardAfter);
  if (clearedCoords.length > 0 && existingBlanks === 0 && specialPrng.next() < 0.2) {
    const nonGoldConsonants = clearedCoords.filter(
      (c) => goldAfter[c.row][c.col] === 0 && !VOWELS.has(boardAfter[c.row][c.col]),
    );
    const pool =
      nonGoldConsonants.length > 0
        ? nonGoldConsonants
        : vowels > bounds.min
          ? clearedCoords.filter((c) => goldAfter[c.row][c.col] === 0)
          : [];
    if (pool.length > 0) {
      const blankSpot = specialPrng.pick(pool);
      boardAfter[blankSpot.row][blankSpot.col] = BLANK_TILE;
    }
  }

  // 3. Challenge Mode Fuse Hazard spawning (keep 1 active)
  if (mode === 'challenge' && clearedCoords.length > 0) {
    const existingFuses = countNonZero(fuseAfter);
    if (existingFuses === 0 && specialPrng.next() < 0.65) {
      const candidates = clearedCoords.filter(
        (c) => goldAfter[c.row][c.col] === 0 && boardAfter[c.row][c.col] !== BLANK_TILE,
      );
      if (candidates.length > 0) {
        const fuseSpot = specialPrng.pick(candidates);
        fuseAfter[fuseSpot.row][fuseSpot.col] = config.challengeFuseLifetime;
      }
    }
  }

  return { boardAfter, goldAfter, fuseAfter, nextCursor: cursor };
}
