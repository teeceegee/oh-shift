import type { EconomyConfig } from './types';

export const SCHEMA_VERSION = 5;
export const BOARD_SIZE = 5;

export const DEFAULT_ECONOMY: EconomyConfig = {
  shiftCost: 1,
  missPenalty: 1,
  multThreeLetter: 2,
  multFourLetter: 4,
  multFiveLetter: 8,
  goldMultiplier: 2,
  crossWordBonus: 30,
  dailyShiftLimit: 25,
};

/**
 * Scrabble-inspired UK letter point values.
 * Turns rare letters (J, K, V, W, X, Z) into exciting high-scoring targets.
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
  return LETTER_VALUES[letter.toUpperCase()] ?? 0;
}

/**
 * Per-letter maximum simultaneous copies allowed on the 5x5 board
 * so rare letters never clump and vowels never monopolise a single letter.
 */
export const LETTER_BOARD_CAPS: Readonly<Record<string, number>> = {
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

export function getLetterBoardCap(letter: string): number {
  return LETTER_BOARD_CAPS[letter] ?? 3;
}

/**
 * Balanced UK English letter weights tuned for 5x5 horizontal/vertical word building.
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
export const MIN_BOARD_VOWELS = 8;
export const MAX_BOARD_VOWELS = 11;
