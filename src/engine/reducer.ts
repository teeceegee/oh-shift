import {
  applyShift,
  cloneGrid,
  collectUniqueCoords,
  findMatchesStartingAt,
  invertShift,
} from './board';
import { DEFAULT_ECONOMY, SCHEMA_VERSION } from './config';
import type { CompactDictionary } from './dictionary';
import { applyBoardAwareReplacements, generateStartingBoard } from './generator';
import type {
  DispatchResult,
  EconomyConfig,
  FlashStep,
  GameAction,
  GameMode,
  GameState,
  MinMatchLength,
  RunStats,
  SavedWordRecord,
} from './types';

export interface CreateGameOptions {
  seed: string;
  mode?: GameMode;
  minMatchLength?: MinMatchLength;
  dict: CompactDictionary;
  gameId?: string;
  nowIso?: string;
}

function createInitialStats(): RunStats {
  return {
    shiftsMade: 0,
    missedTaps: 0,
    totalWordsFound: 0,
    uniqueWordsCount: 0,
    fiveLetterWords: 0,
    crossWordsFound: 0,
    goldWordsFound: 0,
    bestSingleClaim: 0,
    longestWord: '',
  };
}

export function createNewGame(options: CreateGameOptions): GameState {
  const mode = options.mode ?? 'solo';
  const minMatchLength = options.minMatchLength ?? 4;
  const { board, goldTiles } = generateStartingBoard(options.seed);

  return {
    schemaVersion: SCHEMA_VERSION,
    gameId: options.gameId ?? `ohshift-${options.seed}`,
    seed: options.seed,
    dictionaryVersion: options.dict.version,
    mode,
    minMatchLength,
    board,
    goldTiles,
    score: 0,
    shiftsMade: 0,
    tileDrawCursor: 0,
    savedWords: [],
    undoStack: [],
    dailyComplete: false,
    stats: createInitialStats(),
    updatedAt: options.nowIso ?? new Date().toISOString(),
  };
}

export function dispatchAction(
  state: GameState,
  action: GameAction,
  dict: CompactDictionary,
  config: EconomyConfig = DEFAULT_ECONOMY,
  nowIso?: string,
): DispatchResult {
  const timestamp = nowIso ?? new Date().toISOString();

  switch (action.type) {
    case 'SHIFT': {
      if (state.dailyComplete) {
        return {
          state,
          flash: null,
          error: 'Daily 25-shift limit reached — claim any remaining words on the board!',
        };
      }
      const nextBoard = applyShift(state.board, action.op);
      const nextGold = applyShift(state.goldTiles, action.op);
      const nextShiftNumber = state.shiftsMade + 1;
      const dailyComplete =
        state.mode === 'daily' && nextShiftNumber >= config.dailyShiftLimit;

      return {
        state: {
          ...state,
          board: nextBoard,
          goldTiles: nextGold,
          score: state.score - config.shiftCost,
          shiftsMade: nextShiftNumber,
          undoStack: [...state.undoStack, action.op],
          dailyComplete,
          stats: {
            ...state.stats,
            shiftsMade: nextShiftNumber,
          },
          updatedAt: timestamp,
        },
        flash: null,
      };
    }

    case 'CLAIM_AT': {
      const ch = state.board[action.coord.row]?.[action.coord.col] ?? '';
      // Clicking an already-cleared blank tile in Daily Final Sweep is a harmless no-op
      if (!ch) {
        return { state, flash: null };
      }

      const matches = findMatchesStartingAt(
        state.board,
        action.coord,
        dict,
        state.minMatchLength,
        config,
        state.goldTiles,
      );

      if (matches.length === 0) {
        const nextScore = state.score - config.missPenalty;
        return {
          state: {
            ...state,
            score: nextScore,
            stats: {
              ...state.stats,
              missedTaps: state.stats.missedTaps + 1,
            },
            updatedAt: timestamp,
          },
          flash: null,
          missedCoord: action.coord,
          error: `No ${state.minMatchLength}+ letter → or ↓ word starts at "${ch}" (−${config.missPenalty} pt)`,
        };
      }

      const matchedCoords = collectUniqueCoords(matches);
      const boardBeforeReplace = cloneGrid(state.board);
      const goldBeforeReplace = cloneGrid(state.goldTiles);
      const finalSweepNoRespawn = state.mode === 'daily' && state.dailyComplete;

      const { boardAfter, goldAfter, nextCursor } = applyBoardAwareReplacements(
        boardBeforeReplace,
        goldBeforeReplace,
        matchedCoords,
        state.seed,
        state.tileDrawCursor,
        finalSweepNoRespawn,
      );

      const crossBonus = matches.length >= 2;
      const goldTriggered = matches.some((m) => m.goldBonus);
      let stepScore = crossBonus ? config.crossWordBonus : 0;
      const newRecords: SavedWordRecord[] = [];

      for (let i = 0; i < matches.length; i++) {
        const m = matches[i];
        stepScore += m.score;
        newRecords.push({
          id: `c${nextCursor}-${state.savedWords.length + i}-${m.word}`,
          word: m.word,
          axis: m.axis,
          score: m.score,
          crossBonus,
          goldBonus: m.goldBonus,
          shiftNumber: state.shiftsMade,
        });
      }

      const allSaved = [...newRecords.reverse(), ...state.savedWords];
      const uniqueSet = new Set(allSaved.map((w) => w.word));
      let longest = state.stats.longestWord;
      let fiveCount = state.stats.fiveLetterWords;
      let goldCount = state.stats.goldWordsFound;
      for (const w of newRecords) {
        if (w.word.length > longest.length) longest = w.word;
        if (w.word.length === 5) fiveCount += 1;
        if (w.goldBonus) goldCount += 1;
      }

      const flash: FlashStep = {
        matches,
        matchedCoords,
        boardBeforeReplace,
        boardAfterReplace: boardAfter,
        goldBeforeReplace,
        goldAfterReplace: goldAfter,
        stepScore,
        crossBonus,
        goldTriggered,
      };

      return {
        state: {
          ...state,
          board: boardAfter,
          goldTiles: goldAfter,
          score: state.score + stepScore,
          tileDrawCursor: nextCursor,
          savedWords: allSaved,
          undoStack: [], // Word claim commits all prior shifts
          stats: {
            ...state.stats,
            totalWordsFound: allSaved.length,
            uniqueWordsCount: uniqueSet.size,
            fiveLetterWords: fiveCount,
            crossWordsFound: state.stats.crossWordsFound + (crossBonus ? 1 : 0),
            goldWordsFound: goldCount,
            bestSingleClaim: Math.max(state.stats.bestSingleClaim, stepScore),
            longestWord: longest,
          },
          updatedAt: timestamp,
        },
        flash,
      };
    }

    case 'UNDO_SHIFT': {
      if (state.undoStack.length === 0) {
        return { state, flash: null, error: 'Nothing to undo' };
      }
      const lastOp = state.undoStack[state.undoStack.length - 1];
      const inv = invertShift(lastOp);
      const revertedBoard = applyShift(state.board, inv);
      const revertedGold = applyShift(state.goldTiles, inv);
      const nextShifts = Math.max(0, state.shiftsMade - 1);

      return {
        state: {
          ...state,
          board: revertedBoard,
          goldTiles: revertedGold,
          score: state.score + config.shiftCost,
          shiftsMade: nextShifts,
          undoStack: state.undoStack.slice(0, -1),
          dailyComplete: false,
          stats: { ...state.stats, shiftsMade: nextShifts },
          updatedAt: timestamp,
        },
        flash: null,
      };
    }

    case 'RESET_SHIFTS': {
      const count = state.undoStack.length;
      if (count === 0) {
        return { state, flash: null, error: 'Nothing to reset' };
      }
      let revertedBoard = cloneGrid(state.board);
      let revertedGold = cloneGrid(state.goldTiles);
      for (let i = count - 1; i >= 0; i--) {
        const inv = invertShift(state.undoStack[i]);
        revertedBoard = applyShift(revertedBoard, inv);
        revertedGold = applyShift(revertedGold, inv);
      }
      const nextShifts = Math.max(0, state.shiftsMade - count);

      return {
        state: {
          ...state,
          board: revertedBoard,
          goldTiles: revertedGold,
          score: state.score + count * config.shiftCost,
          shiftsMade: nextShifts,
          undoStack: [],
          dailyComplete: false,
          stats: { ...state.stats, shiftsMade: nextShifts },
          updatedAt: timestamp,
        },
        flash: null,
      };
    }
  }
}
