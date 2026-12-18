import { cloneGrid } from './board';
import {
  BOARD_SIZE,
  getLetterBoardCap,
  LETTER_WEIGHTS,
  MAX_BOARD_VOWELS,
  MIN_BOARD_VOWELS,
  VOWELS,
} from './config';
import { createPrng, type Prng } from './prng';
import type { Coord } from './types';

const VOWEL_WEIGHTS = LETTER_WEIGHTS.filter(([ch]) => VOWELS.has(ch));
const CONSONANT_WEIGHTS = LETTER_WEIGHTS.filter(([ch]) => !VOWELS.has(ch));

function pickFromPool(
  prng: Prng,
  pool: ReadonlyArray<readonly [string, number]>,
  counts: Readonly<Record<string, number>>,
  avoidLetter?: string,
): string {
  // Filter pool to letters below their per-board cap
  const eligible = pool.filter(
    ([ch]) => (counts[ch] ?? 0) < getLetterBoardCap(ch) && ch !== avoidLetter,
  );
  const activePool =
    eligible.length > 0
      ? eligible
      : pool.filter(([ch]) => (counts[ch] ?? 0) < getLetterBoardCap(ch));
  const finalPool = activePool.length > 0 ? activePool : pool;

  const total = finalPool.reduce((sum, [, w]) => sum + w, 0);
  let r = prng.next() * total;
  for (const [letter, weight] of finalPool) {
    r -= weight;
    if (r <= 0) return letter;
  }
  return finalPool[0][0];
}

export function createEmptyGoldGrid(): boolean[][] {
  return Array.from({ length: BOARD_SIZE }, () => new Array(BOARD_SIZE).fill(false));
}

export function countGoldTiles(goldTiles: readonly (readonly boolean[])[]): number {
  let count = 0;
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (goldTiles[r][c]) count++;
    }
  }
  return count;
}

/**
 * Generates a balanced 5x5 starting board (8..11 vowels, per-letter caps enforced)
 * and places 1 initial 2x Gold Multiplier Tile.
 */
export function generateStartingBoard(seed: string): {
  board: string[][];
  goldTiles: boolean[][];
} {
  const prng = createPrng(`${seed}:start-board-v5`);
  const board: string[][] = Array.from({ length: BOARD_SIZE }, () =>
    new Array(BOARD_SIZE).fill(''),
  );
  const counts: Record<string, number> = {};
  let vowels = 0;

  // Fill all 25 cells in shuffled order so vowel clamping isn't biased to bottom rows
  const allCoords: Coord[] = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      allCoords.push({ row: r, col: c });
    }
  }
  const order = prng.shuffle(allCoords);

  for (let i = 0; i < order.length; i++) {
    const remainingSlots = order.length - i;
    const needVowel = vowels + remainingSlots <= MIN_BOARD_VOWELS;
    const forbidVowel = vowels >= MAX_BOARD_VOWELS;

    const pool = needVowel
      ? VOWEL_WEIGHTS
      : forbidVowel
        ? CONSONANT_WEIGHTS
        : LETTER_WEIGHTS;

    const ch = pickFromPool(prng, pool, counts);
    board[order[i].row][order[i].col] = ch;
    counts[ch] = (counts[ch] ?? 0) + 1;
    if (VOWELS.has(ch)) vowels++;
  }

  const goldTiles = createEmptyGoldGrid();
  const goldSpot = prng.pick(allCoords);
  goldTiles[goldSpot.row][goldSpot.col] = true;

  return { board, goldTiles };
}

/**
 * Board-aware replacement generator:
 * Inspects the surviving non-cleared tiles on the 5x5 board and draws replacement
 * letters that keep total vowels strictly inside [8, 11] and prevent rare-letter clumping.
 * Also spawns a 2x Gold Tile when none are currently active on the board (or 20% roll up to 2).
 */
export function applyBoardAwareReplacements(
  boardBefore: readonly (readonly string[])[],
  goldBefore: readonly (readonly boolean[])[],
  clearedCoords: readonly Coord[],
  seed: string,
  startCursor: number,
  finalSweepNoRespawn: boolean,
): {
  boardAfter: string[][];
  goldAfter: boolean[][];
  nextCursor: number;
} {
  const boardAfter = cloneGrid(boardBefore);
  const goldAfter = cloneGrid(goldBefore);

  // Clear matched slots first
  for (const { row, col } of clearedCoords) {
    boardAfter[row][col] = '';
    goldAfter[row][col] = false;
  }

  if (finalSweepNoRespawn) {
    return { boardAfter, goldAfter, nextCursor: startCursor };
  }

  // Count surviving letters & vowels on the board
  const counts: Record<string, number> = {};
  let vowels = 0;
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const ch = boardAfter[r][c];
      if (!ch) continue;
      counts[ch] = (counts[ch] ?? 0) + 1;
      if (VOWELS.has(ch)) vowels++;
    }
  }

  let cursor = startCursor;
  for (let i = 0; i < clearedCoords.length; i++) {
    cursor += 1;
    const { row, col } = clearedCoords[i];
    const prevLetter = boardBefore[row][col];
    const prng = createPrng(`${seed}:draw-v5:${cursor}`);

    const remainingToFill = clearedCoords.length - i;
    const needVowel = vowels + remainingToFill <= MIN_BOARD_VOWELS;
    const forbidVowel = vowels >= MAX_BOARD_VOWELS;

    const pool = needVowel
      ? VOWEL_WEIGHTS
      : forbidVowel
        ? CONSONANT_WEIGHTS
        : LETTER_WEIGHTS;

    const nextCh = pickFromPool(prng, pool, counts, prevLetter);
    boardAfter[row][col] = nextCh;
    counts[nextCh] = (counts[nextCh] ?? 0) + 1;
    if (VOWELS.has(nextCh)) vowels++;
  }

  // Gold Multiplier Tile spawning: keep 1 active focal goal on the board (occasionally 2)
  const existingGold = countGoldTiles(goldAfter);
  const goldPrng = createPrng(`${seed}:gold-v5:${cursor}`);
  if (clearedCoords.length > 0 && (existingGold === 0 || (existingGold === 1 && goldPrng.next() < 0.22))) {
    const spot = goldPrng.pick(clearedCoords);
    goldAfter[spot.row][spot.col] = true;
  }

  return { boardAfter, goldAfter, nextCursor: cursor };
}
