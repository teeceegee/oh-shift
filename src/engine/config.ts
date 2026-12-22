import type { EconomyConfig, GridSize } from './types';

export const SCHEMA_VERSION = 6;
export const BLANK_TILE = '*';

export const DEFAULT_ECONOMY: EconomyConfig = {
  shiftCost: 1,
  missPenalty: 1,
  multThreeLetter: 2,
  multFourLetter: 4,
  multFiveLetter: 8,
  multSixLetter: 12,
  goldMultiplier: 2,
  jokerMultiplier: 4,
  crossWordBonus: 30,
  dailyShiftLimit: 25,
  // Challenge mode parameters
  challengeGoldLifetime: 7,
  challengeFuseLifetime: 8,
  challengeFuseDefuseBonus: 30,
  challengeFuseBlastPenalty: 50,
  challengeMaxStrikes: 5,
  challengeStreakWindow: 4,
  challengeShiftsPerRound: 15,
  challengeShiftsStep: 5,
  challengeBaseQuota: 50,
  challengeQuotaStep: 50,
  challengeLeftoverShiftBonus: 5,
};

/**
 * Escalating streak multiplier for Challenge mode.
 */
export function getStreakMultiplier(streakCount: number): number {
  if (streakCount >= 4) return 3;
  if (streakCount === 3) return 2;
  if (streakCount === 2) return 1.5;
  return 1;
}

/**
 * Scrabble-inspired UK letter point values. Blank wildcard (*) is worth 0 pts.
 */
export const LETTER_VALUES: Readonly<Record<string, number>> = {
  A: 1,
  B: 3,
  C: 3,
  D: 2,
  E: 1,
  F: 4,
  G: 2,
  H: 4,
  I: 1,
  J: 8,
  K: 5,
  L: 1,
  M: 3,
  N: 1,
  O: 1,
  P: 3,
  Q: 10,
  R: 1,
  S: 1,
  T: 1,
  U: 1,
  V: 4,
  W: 4,
  X: 8,
  Y: 4,
  Z: 10,
};

export function getLetterValue(letter: string): number {
  if (!letter || letter === BLANK_TILE) return 0;
  return LETTER_VALUES[letter.toUpperCase()] ?? 0;
}

/**
 * Per-letter maximum simultaneous copies allowed on the board.
 * Slightly relaxed on 6x6 grids while keeping rare letters capped at 1.
 */
const BASE_LETTER_CAPS: Readonly<Record<string, number>> = {
  J: 1,
  X: 1,
  Z: 1,
  V: 1,
  Q: 1,
  K: 2,
  W: 2,
  F: 2,
  Y: 2,
  B: 2,
  G: 2,
  A: 4,
  E: 4,
  I: 4,
  O: 4,
  U: 3,
};

export function getLetterBoardCap(letter: string, gridSize: GridSize = 5): number {
  const base = BASE_LETTER_CAPS[letter] ?? 3;
  if (gridSize === 6) {
    if (base === 1) return 1;
    return base + 1;
  }
  return base;
}

export function getVowelBounds(gridSize: GridSize): { min: number; max: number } {
  if (gridSize === 6) return { min: 11, max: 16 };
  return { min: 8, max: 11 };
}

/**
 * Balanced UK English letter weights tuned for 5x5 / 6x6 horizontal/vertical word building.
 */
export const LETTER_WEIGHTS: ReadonlyArray<readonly [string, number]> = [
  ['E', 12],
  ['A', 9],
  ['I', 8],
  ['O', 8],
  ['U', 4],
  ['R', 7],
  ['T', 7],
  ['N', 7],
  ['S', 7],
  ['L', 6],
  ['C', 4],
  ['D', 5],
  ['P', 4],
  ['M', 4],
  ['H', 4],
  ['G', 3],
  ['B', 3],
  ['F', 2],
  ['Y', 3],
  ['W', 2],
  ['K', 2],
  ['V', 1],
  ['X', 1],
  ['Z', 1],
  ['J', 1],
];

export const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);
