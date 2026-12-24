import { BLANK_TILE, DEFAULT_ECONOMY, getLetterValue } from './config';
import type { CompactDictionary } from './dictionary';
import type { Coord, EconomyConfig, MinMatchLength, ShiftOp, WordMatch } from './types';

export function cloneGrid<T>(grid: readonly (readonly T[])[]): T[][] {
  return grid.map((row) => row.slice());
}

export const cloneBoard = cloneGrid<string>;

/**
 * Applies a single-step cyclic wraparound shift to a square grid of any size (5x5 or 6x6).
 * Moves letters, gold timers, and fuse timers in lockstep.
 */
export function applyShift<T>(grid: readonly (readonly T[])[], op: ShiftOp): T[][] {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const next = cloneGrid(grid);

  if (op.axis === 'row') {
    if (op.index < 0 || op.index >= rows) {
      throw new Error(`Shift row index out of bounds: ${op.index}`);
    }
    const row = next[op.index];
    if (op.direction === 'right') {
      const last = row[cols - 1];
      for (let c = cols - 1; c > 0; c--) row[c] = row[c - 1];
      row[0] = last;
    } else if (op.direction === 'left') {
      const first = row[0];
      for (let c = 0; c < cols - 1; c++) row[c] = row[c + 1];
      row[cols - 1] = first;
    } else {
      throw new Error(`Invalid direction '${op.direction}' for row shift`);
    }
  } else {
    if (op.index < 0 || op.index >= cols) {
      throw new Error(`Shift col index out of bounds: ${op.index}`);
    }
    const col = op.index;
    if (op.direction === 'down') {
      const last = next[rows - 1][col];
      for (let r = rows - 1; r > 0; r--) next[r][col] = next[r - 1][col];
      next[0][col] = last;
    } else if (op.direction === 'up') {
      const first = next[0][col];
      for (let r = 0; r < rows - 1; r++) next[r][col] = next[r + 1][col];
      next[rows - 1][col] = first;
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
  if (len >= 6) return config.multSixLetter;
  if (len === 5) return config.multFiveLetter;
  if (len === 4) return config.multFourLetter;
  return config.multThreeLetter;
}

function isValidDictionaryWord(word: string, dict: CompactDictionary): boolean {
  if (word.length === 3) {
    return dict.isTargetWord(word);
  }
  return dict.hasWord(word);
}

function buildWordMatch(
  word: string,
  axis: 'horizontal' | 'vertical',
  coords: Coord[],
  goldTiles: readonly (readonly number[])[] | undefined,
  config: EconomyConfig,
  overrideBlankCoord?: Coord,
): WordMatch {
  let letterSum = 0;
  for (let i = 0; i < coords.length; i++) {
    const c = coords[i];
    const isBlank =
      overrideBlankCoord && c.row === overrideBlankCoord.row && c.col === overrideBlankCoord.col;
    if (!isBlank) {
      letterSum += getLetterValue(word[i]);
    }
  }
  const lengthMultiplier = lengthMultiplierFor(word.length, config);
  const goldBonus = Boolean(goldTiles && coords.some((c) => (goldTiles[c.row]?.[c.col] ?? 0) !== 0));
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
 * UK English word starting at the tapped normal tile `coord`.
 * Skips any slice containing an empty cell (`''`) or a Blank Wildcard (`'*'`),
 * since blank tiles must be claimed directly by tapping the blank tile itself
 * as part of simultaneous horizontal AND vertical words.
 */
export function findMatchesStartingAt(
  board: readonly (readonly string[])[],
  coord: Coord,
  dict: CompactDictionary,
  minMatchLength: MinMatchLength = 4,
  config: EconomyConfig = DEFAULT_ECONOMY,
  goldTiles?: readonly (readonly number[])[],
): WordMatch[] {
  const size = board.length;
  const { row, col } = coord;
  if (row < 0 || row >= size || col < 0 || col >= size) return [];
  const startCh = board[row]?.[col];
  if (!startCh || startCh === BLANK_TILE) return [];

  const matches: WordMatch[] = [];

  // 1. Horizontal (left -> right starting at coord)
  const maxHoriz = size - col;
  for (let len = maxHoriz; len >= minMatchLength; len--) {
    let word = '';
    let blocked = false;
    const coords: Coord[] = [];
    for (let dc = 0; dc < len; dc++) {
      const ch = board[row][col + dc];
      if (!ch || ch === BLANK_TILE) {
        blocked = true;
        break;
      }
      word += ch;
      coords.push({ row, col: col + dc });
    }
    if (!blocked && isValidDictionaryWord(word, dict)) {
      matches.push(buildWordMatch(word, 'horizontal', coords, goldTiles, config));
      break;
    }
  }

  // 2. Vertical (top -> bottom starting at coord)
  const maxVert = size - row;
  for (let len = maxVert; len >= minMatchLength; len--) {
    let word = '';
    let blocked = false;
    const coords: Coord[] = [];
    for (let dr = 0; dr < len; dr++) {
      const ch = board[row + dr][col];
      if (!ch || ch === BLANK_TILE) {
        blocked = true;
        break;
      }
      word += ch;
      coords.push({ row: row + dr, col });
    }
    if (!blocked && isValidDictionaryWord(word, dict)) {
      matches.push(buildWordMatch(word, 'vertical', coords, goldTiles, config));
      break;
    }
  }

  return matches;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export interface BlankClaimResolution {
  matches: WordMatch[];
  resolvedLetter: string;
  totalBaseScore: number;
}

/**
 * Resolves a Blank Wildcard tile (`*`) tapped at `coord`.
 * Rule: a blank tile MUST simultaneously form a valid horizontal (left -> right)
 * AND a valid vertical (top -> bottom) word passing through `coord` using the
 * same substituted letter A-Z. Returns the highest-scoring valid pair.
 */
export function findBlankMatchesAt(
  board: readonly (readonly string[])[],
  coord: Coord,
  dict: CompactDictionary,
  minMatchLength: MinMatchLength = 4,
  config: EconomyConfig = DEFAULT_ECONOMY,
  goldTiles?: readonly (readonly number[])[],
): BlankClaimResolution | null {
  const size = board.length;
  const { row, col } = coord;
  if (row < 0 || row >= size || col < 0 || col >= size) return null;
  if (board[row]?.[col] !== BLANK_TILE) return null;

  let best: BlankClaimResolution | null = null;

  for (let li = 0; li < ALPHABET.length; li++) {
    const sub = ALPHABET[li];

    // Best horizontal word containing (row, col) with `sub`
    let bestH: WordMatch | null = null;
    for (let c0 = 0; c0 <= col; c0++) {
      for (let c1 = size - 1; c1 >= col; c1--) {
        const len = c1 - c0 + 1;
        if (len < minMatchLength) continue;
        if (bestH && len < bestH.word.length) continue;

        let word = '';
        let blocked = false;
        const coords: Coord[] = [];
        for (let c = c0; c <= c1; c++) {
          const ch = c === col ? sub : board[row][c];
          if (!ch || ch === BLANK_TILE) {
            blocked = true;
            break;
          }
          word += ch;
          coords.push({ row, col: c });
        }
        if (!blocked && isValidDictionaryWord(word, dict)) {
          const candidate = buildWordMatch(word, 'horizontal', coords, goldTiles, config, coord);
          if (!bestH || candidate.score > bestH.score) {
            bestH = candidate;
          }
        }
      }
    }

    if (!bestH) continue;

    // Best vertical word containing (row, col) with `sub`
    let bestV: WordMatch | null = null;
    for (let r0 = 0; r0 <= row; r0++) {
      for (let r1 = size - 1; r1 >= row; r1--) {
        const len = r1 - r0 + 1;
        if (len < minMatchLength) continue;
        if (bestV && len < bestV.word.length) continue;

        let word = '';
        let blocked = false;
        const coords: Coord[] = [];
        for (let r = r0; r <= r1; r++) {
          const ch = r === row ? sub : board[r][col];
          if (!ch || ch === BLANK_TILE) {
            blocked = true;
            break;
          }
          word += ch;
          coords.push({ row: r, col });
        }
        if (!blocked && isValidDictionaryWord(word, dict)) {
          const candidate = buildWordMatch(word, 'vertical', coords, goldTiles, config, coord);
          if (!bestV || candidate.score > bestV.score) {
            bestV = candidate;
          }
        }
      }
    }

    if (!bestV) continue;

    const totalBaseScore = bestH.score + bestV.score;
    if (!best || totalBaseScore > best.totalBaseScore) {
      best = {
        matches: [bestH, bestV],
        resolvedLetter: sub,
        totalBaseScore,
      };
    }
  }

  return best;
}

export function collectUniqueCoords(matches: readonly WordMatch[], gridSize: number): Coord[] {
  const seen = new Set<number>();
  const coords: Coord[] = [];
  for (const m of matches) {
    for (const c of m.coords) {
      const key = c.row * gridSize + c.col;
      if (!seen.has(key)) {
        seen.add(key);
        coords.push(c);
      }
    }
  }
  return coords;
}

/**
 * Returns true if at least one valid word (or Joker cross-word) can currently be claimed on the board.
 */
export function hasAnyClaimableWord(
  board: readonly (readonly string[])[],
  dict: CompactDictionary,
  minMatchLength: MinMatchLength = 4,
): boolean {
  const size = board.length;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const ch = board[r][c];
      if (!ch) continue;
      if (ch === BLANK_TILE) {
        if (findBlankMatchesAt(board, { row: r, col: c }, dict, minMatchLength)) {
          return true;
        }
      } else if (
        findMatchesStartingAt(board, { row: r, col: c }, dict, minMatchLength).length > 0
      ) {
        return true;
      }
    }
  }
  return false;
}
