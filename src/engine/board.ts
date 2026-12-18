import { BOARD_SIZE, DEFAULT_ECONOMY, getLetterValue } from './config';
import type { CompactDictionary } from './dictionary';
import type { Coord, EconomyConfig, MinMatchLength, ShiftOp, WordMatch } from './types';

export function cloneGrid<T>(grid: readonly (readonly T[])[]): T[][] {
  return grid.map((row) => row.slice());
}

export const cloneBoard = cloneGrid<string>;

/**
 * Applies a single-step cyclic wraparound shift to a 5x5 grid (letters or gold flags).
 * Example: [S, T, A, R, E] shifted right -> [E, S, T, A, R].
 */
export function applyShift<T>(grid: readonly (readonly T[])[], op: ShiftOp): T[][] {
  if (op.index < 0 || op.index >= BOARD_SIZE) {
    throw new Error(`Shift index out of bounds: ${op.index}`);
  }
  const next = cloneGrid(grid);

  if (op.axis === 'row') {
    const row = next[op.index];
    if (op.direction === 'right') {
      const last = row[BOARD_SIZE - 1];
      for (let c = BOARD_SIZE - 1; c > 0; c--) row[c] = row[c - 1];
      row[0] = last;
    } else if (op.direction === 'left') {
      const first = row[0];
      for (let c = 0; c < BOARD_SIZE - 1; c++) row[c] = row[c + 1];
      row[BOARD_SIZE - 1] = first;
    } else {
      throw new Error(`Invalid direction '${op.direction}' for row shift`);
    }
  } else {
    const col = op.index;
    if (op.direction === 'down') {
      const last = next[BOARD_SIZE - 1][col];
      for (let r = BOARD_SIZE - 1; r > 0; r--) next[r][col] = next[r - 1][col];
      next[0][col] = last;
    } else if (op.direction === 'up') {
      const first = next[0][col];
      for (let r = 0; r < BOARD_SIZE - 1; r++) next[r][col] = next[r + 1][col];
      next[BOARD_SIZE - 1][col] = first;
    } else {
      throw new Error(`Invalid direction '${op.direction}' for col shift`);
    }
  }

  return next;
}

export function invertShift(op: ShiftOp): ShiftOp {
  const inverseMap: Record<ShiftOp['direction'], ShiftOp['direction']> = {
    left: 'right',
    right: 'left',
    up: 'down',
    down: 'up',
  };
  return {
    axis: op.axis,
    index: op.index,
    direction: inverseMap[op.direction],
  };
}

function lengthMultiplierFor(len: number, config: EconomyConfig): number {
  if (len >= 5) return config.multFiveLetter;
  if (len === 4) return config.multFourLetter;
  return config.multThreeLetter;
}

function isValidDictionaryWord(word: string, dict: CompactDictionary): boolean {
  // Keep 3-letter matches restricted to recognisable everyday UK words (SCOWL 10-40)
  // so obscure 3-letter Scrabble codes cannot be blind-farmed; allow full UK list for 4 & 5 letters.
  if (word.length === 3) {
    return dict.isTargetWord(word);
  }
  return dict.hasWord(word);
}

function buildWordMatch(
  word: string,
  axis: 'horizontal' | 'vertical',
  coords: Coord[],
  goldTiles: readonly (readonly boolean[])[] | undefined,
  config: EconomyConfig,
): WordMatch {
  let letterSum = 0;
  for (let i = 0; i < word.length; i++) {
    letterSum += getLetterValue(word[i]);
  }
  const lengthMultiplier = lengthMultiplierFor(word.length, config);
  const goldBonus = Boolean(goldTiles && coords.some((c) => goldTiles[c.row]?.[c.col]));
  const baseScore = letterSum * lengthMultiplier;
  const score = goldBonus ? baseScore * config.goldMultiplier : baseScore;

  return {
    word,
    axis,
    coords,
    letterSum,
    lengthMultiplier,
    goldBonus,
    score,
  };
}

/**
 * Finds the longest valid horizontal (left -> right) and/or vertical (top -> bottom)
 * UK English word starting at the tapped tile `coord`.
 * Skips any slice containing an empty cell (`''`) during Daily Final Sweep.
 */
export function findMatchesStartingAt(
  board: readonly (readonly string[])[],
  coord: Coord,
  dict: CompactDictionary,
  minMatchLength: MinMatchLength = 4,
  config: EconomyConfig = DEFAULT_ECONOMY,
  goldTiles?: readonly (readonly boolean[])[],
): WordMatch[] {
  const { row, col } = coord;
  if (row < 0 || row >= BOARD_SIZE || col < 0 || col >= BOARD_SIZE) return [];
  if (!board[row]?.[col]) return [];

  const matches: WordMatch[] = [];

  // 1. Horizontal (left -> right starting at coord)
  const maxHoriz = BOARD_SIZE - col;
  for (let len = maxHoriz; len >= minMatchLength; len--) {
    let word = '';
    let hasBlank = false;
    const coords: Coord[] = [];
    for (let dc = 0; dc < len; dc++) {
      const ch = board[row][col + dc];
      if (!ch) {
        hasBlank = true;
        break;
      }
      word += ch;
      coords.push({ row, col: col + dc });
    }
    if (!hasBlank && isValidDictionaryWord(word, dict)) {
      matches.push(buildWordMatch(word, 'horizontal', coords, goldTiles, config));
      break;
    }
  }

  // 2. Vertical (top -> bottom starting at coord)
  const maxVert = BOARD_SIZE - row;
  for (let len = maxVert; len >= minMatchLength; len--) {
    let word = '';
    let hasBlank = false;
    const coords: Coord[] = [];
    for (let dr = 0; dr < len; dr++) {
      const ch = board[row + dr][col];
      if (!ch) {
        hasBlank = true;
        break;
      }
      word += ch;
      coords.push({ row: row + dr, col });
    }
    if (!hasBlank && isValidDictionaryWord(word, dict)) {
      matches.push(buildWordMatch(word, 'vertical', coords, goldTiles, config));
      break;
    }
  }

  return matches;
}

export function collectUniqueCoords(matches: readonly WordMatch[]): Coord[] {
  const seen = new Set<number>();
  const coords: Coord[] = [];
  for (const m of matches) {
    for (const c of m.coords) {
      const key = c.row * BOARD_SIZE + c.col;
      if (!seen.has(key)) {
        seen.add(key);
        coords.push(c);
      }
    }
  }
  return coords;
}
