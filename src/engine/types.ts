export type GameMode = 'solo' | 'daily' | 'challenge';

export type GridSize = 5 | 6;
export type MinMatchLength = 3 | 4 | 5;

export type ShiftAxis = 'row' | 'col';
export type ShiftDirection = 'left' | 'right' | 'up' | 'down';

export interface Coord {
  row: number;
  col: number;
}

export interface ShiftOp {
  axis: ShiftAxis;
  index: number; // 0..gridSize-1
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
  goldBeforeReplace: number[][];
  goldAfterReplace: number[][];
  fuseBeforeReplace: number[][];
  fuseAfterReplace: number[][];
  stepScore: number;
  streakMultiplier: number;
  crossBonus: boolean;
  goldTriggered: boolean;
  fusesDefused: number;
  blankResolvedLetter?: string;
  roundCleared?: boolean;
}

export interface SavedWordRecord {
  id: string;
  word: string;
  axis: 'horizontal' | 'vertical';
  score: number;
  crossBonus: boolean;
  goldBonus: boolean;
  blankUsed: boolean;
  shiftNumber: number;
}

export interface EconomyConfig {
  shiftCost: number;
  missPenalty: number;
  multThreeLetter: number;
  multFourLetter: number;
  multFiveLetter: number;
  multSixLetter: number;
  goldMultiplier: number;
  jokerMultiplier: number;
  crossWordBonus: number;
  dailyShiftLimit: number;
  // Challenge mode parameters
  challengeGoldLifetime: number; // shifts before 2x Gold tile expires
  challengeFuseLifetime: number; // shifts before Fuse explodes
  challengeFuseDefuseBonus: number;
  challengeFuseBlastPenalty: number;
  challengeMaxStrikes: number;
  challengeStreakWindow: number; // max shifts between claims to keep streak alive
  challengeShiftsPerRound: number;
  challengeShiftsStep: number;
  challengeBaseQuota: number;
  challengeQuotaStep: number;
  challengeLeftoverShiftBonus: number;
}

export interface RunStats {
  shiftsMade: number;
  missedTaps: number;
  totalWordsFound: number;
  uniqueWordsCount: number;
  fiveLetterWords: number;
  sixLetterWords: number;
  crossWordsFound: number;
  goldWordsFound: number;
  blankWordsFound: number;
  fusesDefused: number;
  bestSingleClaim: number;
  bestStreak: number;
  longestWord: string;
}

export type GameAction =
  | { type: 'SHIFT'; op: ShiftOp }
  | { type: 'CLAIM_AT'; coord: Coord }
  | { type: 'UNDO_SHIFT' }
  | { type: 'RESET_SHIFTS' };

export type ChallengeEndReason = 'quota' | 'strikes' | null;

export interface GameState {
  schemaVersion: number;
  gameId: string;
  seed: string;
  dictionaryVersion: string;
  mode: GameMode;
  gridSize: GridSize;
  minMatchLength: MinMatchLength;
  board: string[][]; // '' = cleared empty slot (Daily Final Sweep), '*' = Blank Wildcard tile
  goldTiles: number[][]; // 0 = none, -1 = permanent (Endless/Daily), >0 = shifts remaining (Challenge)
  fuseTiles: number[][]; // 0 = none, >0 = shifts remaining before blast (Challenge)
  score: number;
  shiftsMade: number;
  tileDrawCursor: number;
  savedWords: SavedWordRecord[];
  undoStack: ShiftOp[];
  undoSnapshots: Array<{
    board: string[][];
    goldTiles: number[][];
    fuseTiles: number[][];
    score: number;
    shiftsMade: number;
    streakCount: number;
    shiftsSinceLastClaim: number;
  }>;
  dailyComplete: boolean;
  // Challenge state
  challengeRound: number;
  roundScore: number;
  roundQuota: number;
  roundShiftsLeft: number;
  strikesLeft: number;
  streakCount: number; // consecutive claims within streakWindow
  shiftsSinceLastClaim: number;
  challengeOver: boolean;
  challengeEndReason: ChallengeEndReason;
  stats: RunStats;
  updatedAt: string;
}

export interface DispatchResult {
  state: GameState;
  flash: FlashStep | null;
  missedCoord?: Coord;
  events: string[];
  error?: string;
}
