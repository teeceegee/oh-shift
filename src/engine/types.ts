export type GameMode = 'solo' | 'daily';

export type MinMatchLength = 3 | 4 | 5;

export type ShiftAxis = 'row' | 'col';
export type ShiftDirection = 'left' | 'right' | 'up' | 'down';

export interface Coord {
  row: number;
  col: number;
}

export interface ShiftOp {
  axis: ShiftAxis;
  index: number; // 0..4
  direction: ShiftDirection;
}

export interface WordMatch {
  word: string;
  axis: 'horizontal' | 'vertical';
  coords: Coord[];
  letterSum: number;
  lengthMultiplier: number;
  goldBonus: boolean;
  score: number;
}

export interface FlashStep {
  matches: WordMatch[];
  matchedCoords: Coord[];
  boardBeforeReplace: string[][];
  boardAfterReplace: string[][];
  goldBeforeReplace: boolean[][];
  goldAfterReplace: boolean[][];
  stepScore: number;
  crossBonus: boolean;
  goldTriggered: boolean;
}

export interface SavedWordRecord {
  id: string;
  word: string;
  axis: 'horizontal' | 'vertical';
  score: number;
  crossBonus: boolean;
  goldBonus: boolean;
  shiftNumber: number;
}

export interface EconomyConfig {
  shiftCost: number;
  missPenalty: number;
  multThreeLetter: number;
  multFourLetter: number;
  multFiveLetter: number;
  goldMultiplier: number;
  crossWordBonus: number;
  dailyShiftLimit: number;
}

export interface RunStats {
  shiftsMade: number;
  missedTaps: number;
  totalWordsFound: number;
  uniqueWordsCount: number;
  fiveLetterWords: number;
  crossWordsFound: number;
  goldWordsFound: number;
  bestSingleClaim: number;
  longestWord: string;
}

export type GameAction =
  | { type: 'SHIFT'; op: ShiftOp }
  | { type: 'CLAIM_AT'; coord: Coord }
  | { type: 'UNDO_SHIFT' }
  | { type: 'RESET_SHIFTS' };

export interface GameState {
  schemaVersion: number;
  gameId: string;
  seed: string;
  dictionaryVersion: string;
  mode: GameMode;
  minMatchLength: MinMatchLength;
  board: string[][]; // '' represents cleared blank tile during Daily Final Sweep
  goldTiles: boolean[][]; // 5x5 grid of 2x Gold Multiplier Tiles
  score: number;
  shiftsMade: number;
  tileDrawCursor: number;
  savedWords: SavedWordRecord[];
  undoStack: ShiftOp[];
  dailyComplete: boolean;
  stats: RunStats;
  updatedAt: string;
}

export interface DispatchResult {
  state: GameState;
  flash: FlashStep | null;
  missedCoord?: Coord;
  error?: string;
}
