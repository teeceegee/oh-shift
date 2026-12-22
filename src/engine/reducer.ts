import {
  applyShift,
  cloneGrid,
  collectUniqueCoords,
  findBlankMatchesAt,
  findMatchesStartingAt,
} from './board';
import {
  BLANK_TILE,
  DEFAULT_ECONOMY,
  getStreakMultiplier,
  SCHEMA_VERSION,
} from './config';
import type { CompactDictionary } from './dictionary';
import { applyBoardAwareReplacements, countNonZero, generateStartingBoard } from './generator';
import { createPrng } from './prng';
import type {
  Coord,
  DispatchResult,
  EconomyConfig,
  FlashStep,
  GameAction,
  GameMode,
  GameState,
  GridSize,
  MinMatchLength,
  RunStats,
  SavedWordRecord,
  WordMatch,
} from './types';

export interface CreateGameOptions {
  seed: string;
  mode?: GameMode;
  gridSize?: GridSize;
  minMatchLength?: MinMatchLength;
  dict: CompactDictionary;
  config?: EconomyConfig;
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
    sixLetterWords: 0,
    crossWordsFound: 0,
    goldWordsFound: 0,
    blankWordsFound: 0,
    fusesDefused: 0,
    bestSingleClaim: 0,
    bestStreak: 0,
    longestWord: '',
  };
}

export function createNewGame(options: CreateGameOptions): GameState {
  const config = options.config ?? DEFAULT_ECONOMY;
  const mode = options.mode ?? 'solo';
  const gridSize = options.gridSize ?? 5;
  const minMatchLength = options.minMatchLength ?? 4;
  const { board, goldTiles, fuseTiles } = generateStartingBoard(
    options.seed,
    gridSize,
    mode,
    config,
  );

  return {
    schemaVersion: SCHEMA_VERSION,
    gameId: options.gameId ?? `ohshift-${mode}-${gridSize}-${options.seed}`,
    seed: options.seed,
    dictionaryVersion: options.dict.version,
    mode,
    gridSize,
    minMatchLength,
    board,
    goldTiles,
    fuseTiles,
    score: 0,
    shiftsMade: 0,
    tileDrawCursor: 0,
    savedWords: [],
    undoStack: [],
    undoSnapshots: [],
    dailyComplete: false,
    challengeRound: 1,
    roundScore: 0,
    roundQuota: config.challengeBaseQuota,
    roundShiftsLeft: config.challengeShiftsPerRound,
    strikesLeft: config.challengeMaxStrikes,
    streakCount: 0,
    shiftsSinceLastClaim: 0,
    challengeOver: false,
    challengeEndReason: null,
    stats: createInitialStats(),
    updatedAt: options.nowIso ?? new Date().toISOString(),
  };
}

function tickChallengeTimers(
  board: readonly (readonly string[])[],
  goldGrid: readonly (readonly number[])[],
  fuseGrid: readonly (readonly number[])[],
  seed: string,
  shiftNumber: number,
  config: EconomyConfig,
): {
  nextGold: number[][];
  nextFuse: number[][];
  goldExpired: boolean;
  fuseBlasted: boolean;
} {
  const size = board.length;
  const nextGold = cloneGrid(goldGrid);
  const nextFuse = cloneGrid(fuseGrid);
  let goldExpired = false;
  let fuseBlasted = false;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (nextGold[r][c] > 0) {
        nextGold[r][c] -= 1;
        if (nextGold[r][c] === 0) {
          goldExpired = true;
        }
      }
      if (nextFuse[r][c] > 0) {
        nextFuse[r][c] -= 1;
        if (nextFuse[r][c] === 0) {
          fuseBlasted = true;
        }
      }
    }
  }

  // Keep Challenge mode lively: if gold expired and none remain, spawn a fresh expiring gold
  if (countNonZero(nextGold) === 0) {
    const prng = createPrng(`${seed}:respawn-gold:${shiftNumber}`);
    const candidates: Coord[] = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (board[r][c] && board[r][c] !== BLANK_TILE && nextFuse[r][c] === 0) {
          candidates.push({ row: r, col: c });
        }
      }
    }
    if (candidates.length > 0) {
      const pick = prng.pick(candidates);
      nextGold[pick.row][pick.col] = config.challengeGoldLifetime;
    }
  }

  return { nextGold, nextFuse, goldExpired, fuseBlasted };
}

export function dispatchAction(
  state: GameState,
  action: GameAction,
  dict: CompactDictionary,
  config: EconomyConfig = DEFAULT_ECONOMY,
  nowIso?: string,
): DispatchResult {
  const timestamp = nowIso ?? new Date().toISOString();
  const events: string[] = [];

  switch (action.type) {
    case 'SHIFT': {
      if (state.mode === 'daily' && state.dailyComplete) {
        return {
          state,
          flash: null,
          events,
          error: 'Daily 25-shift limit reached — claim any remaining words!',
        };
      }
      if (state.mode === 'challenge' && (state.challengeOver || state.roundShiftsLeft <= 0)) {
        return {
          state,
          flash: null,
          events,
          error: state.challengeOver
            ? 'Challenge run over — start a new run from the Menu!'
            : 'No shifts left this round — claim a word on the board to clutch it!',
        };
      }

      const snapshot = {
        board: cloneGrid(state.board),
        goldTiles: cloneGrid(state.goldTiles),
        fuseTiles: cloneGrid(state.fuseTiles),
        score: state.score,
        shiftsMade: state.shiftsMade,
        streakCount: state.streakCount,
        shiftsSinceLastClaim: state.shiftsSinceLastClaim,
      };

      const nextBoard = applyShift(state.board, action.op);
      let nextGold = applyShift(state.goldTiles, action.op);
      let nextFuse = applyShift(state.fuseTiles, action.op);
      const nextShiftNumber = state.shiftsMade + 1;

      let nextScore = state.score - config.shiftCost;
      let nextStreak = state.streakCount;
      let nextShiftsSince = state.shiftsSinceLastClaim;
      let nextRoundShiftsLeft = state.roundShiftsLeft;
      const dailyComplete =
        state.mode === 'daily' && nextShiftNumber >= config.dailyShiftLimit;

      if (state.mode === 'challenge') {
        nextRoundShiftsLeft = Math.max(0, state.roundShiftsLeft - 1);
        nextShiftsSince = state.shiftsSinceLastClaim + 1;

        if (nextStreak > 0 && nextShiftsSince > config.challengeStreakWindow) {
          nextStreak = 0;
          events.push('Streak broken!');
        }

        const ticked = tickChallengeTimers(
          nextBoard,
          nextGold,
          nextFuse,
          state.seed,
          nextShiftNumber,
          config,
        );
        nextGold = ticked.nextGold;
        nextFuse = ticked.nextFuse;

        if (ticked.goldExpired) {
          events.push('2× Gold expired!');
        }
        if (ticked.fuseBlasted) {
          nextScore -= config.challengeFuseBlastPenalty;
          nextStreak = 0;
          events.push(`Fuse blasted! −${config.challengeFuseBlastPenalty} pts`);
        }
      }

      return {
        state: {
          ...state,
          board: nextBoard,
          goldTiles: nextGold,
          fuseTiles: nextFuse,
          score: nextScore,
          shiftsMade: nextShiftNumber,
          undoStack: dailyComplete ? [] : [...state.undoStack, action.op],
          undoSnapshots: dailyComplete ? [] : [...state.undoSnapshots, snapshot],
          dailyComplete,
          roundShiftsLeft: nextRoundShiftsLeft,
          streakCount: nextStreak,
          shiftsSinceLastClaim: nextShiftsSince,
          stats: {
            ...state.stats,
            shiftsMade: nextShiftNumber,
          },
          updatedAt: timestamp,
        },
        flash: null,
        events,
      };
    }

    case 'CLAIM_AT': {
      if (state.mode === 'challenge' && state.challengeOver) {
        return { state, flash: null, events };
      }

      const ch = state.board[action.coord.row]?.[action.coord.col] ?? '';
      if (!ch) {
        return { state, flash: null, events };
      }

      let matches: WordMatch[] = [];
      let blankResolvedLetter: string | undefined;
      const isBlankTap = ch === BLANK_TILE;

      if (isBlankTap) {
        const blankRes = findBlankMatchesAt(
          state.board,
          action.coord,
          dict,
          state.minMatchLength,
          config,
          state.goldTiles,
        );
        if (!blankRes) {
          return handleMiss(
            state,
            action.coord,
            `Joker tile needs both a → and ↓ ${state.minMatchLength}+ letter word`,
            config,
            timestamp,
          );
        }
        matches = blankRes.matches;
        blankResolvedLetter = blankRes.resolvedLetter;
      } else {
        matches = findMatchesStartingAt(
          state.board,
          action.coord,
          dict,
          state.minMatchLength,
          config,
          state.goldTiles,
        );
        if (matches.length === 0) {
          return handleMiss(
            state,
            action.coord,
            `No ${state.minMatchLength}+ letter → or ↓ word starts at "${ch}"`,
            config,
            timestamp,
          );
        }
      }

      const matchedCoords = collectUniqueCoords(matches, state.gridSize);
      const boardBeforeReplace = cloneGrid(state.board);
      const goldBeforeReplace = cloneGrid(state.goldTiles);
      const fuseBeforeReplace = cloneGrid(state.fuseTiles);

      // Show the resolved letter inside the blank tile during the flash animation!
      if (isBlankTap && blankResolvedLetter) {
        boardBeforeReplace[action.coord.row][action.coord.col] = blankResolvedLetter;
      }

      const fusesDefused = matchedCoords.filter((c) => fuseBeforeReplace[c.row][c.col] > 0).length;
      const finalSweepNoRespawn = state.mode === 'daily' && state.dailyComplete;

      const { boardAfter, goldAfter, fuseAfter, nextCursor } = applyBoardAwareReplacements(
        state.board,
        goldBeforeReplace,
        fuseBeforeReplace,
        matchedCoords,
        state.seed,
        state.tileDrawCursor,
        state.gridSize,
        state.mode,
        finalSweepNoRespawn,
        config,
      );

      const crossBonus = matches.length >= 2;
      const goldTriggered = matches.some((m) => m.goldBonus);

      // Streak multiplier applies in Challenge mode; Joker quadruples the full cross claim
      const nextStreak = state.mode === 'challenge' ? state.streakCount + 1 : state.streakCount;
      const streakMult = state.mode === 'challenge' ? getStreakMultiplier(nextStreak) : 1;
      const jokerMult = isBlankTap ? config.jokerMultiplier : 1;
      const totalMult = streakMult * jokerMult;

      let baseSum = crossBonus ? config.crossWordBonus : 0;
      const newRecords: SavedWordRecord[] = [];
      for (let i = 0; i < matches.length; i++) {
        const m = matches[i];
        baseSum += m.score;
        newRecords.push({
          id: `c${nextCursor}-${state.savedWords.length + i}-${m.word}`,
          word: m.word,
          axis: m.axis,
          score: Math.round(m.score * totalMult),
          crossBonus,
          goldBonus: m.goldBonus,
          blankUsed: isBlankTap,
          shiftNumber: state.shiftsMade,
        });
      }

      const defuseBonus = fusesDefused * config.challengeFuseDefuseBonus;
      const stepScore = Math.round(baseSum * totalMult) + defuseBonus;

      const allSaved = [...newRecords.reverse(), ...state.savedWords];
      const uniqueSet = new Set(allSaved.map((w) => w.word));
      let longest = state.stats.longestWord;
      let fiveCount = state.stats.fiveLetterWords;
      let sixCount = state.stats.sixLetterWords;
      let goldCount = state.stats.goldWordsFound;
      for (const w of newRecords) {
        if (w.word.length > longest.length) longest = w.word;
        if (w.word.length === 5) fiveCount += 1;
        if (w.word.length >= 6) sixCount += 1;
        if (w.goldBonus) goldCount += 1;
      }

      let nextScore = state.score + stepScore;
      let nextRound = state.challengeRound;
      let nextRoundScore = state.roundScore + stepScore;
      let nextRoundQuota = state.roundQuota;
      let nextRoundShiftsLeft = state.roundShiftsLeft;
      let roundCleared = false;

      if (state.mode === 'challenge' && nextRoundScore >= state.roundQuota) {
        roundCleared = true;
        const leftoverBonus = nextRoundShiftsLeft * config.challengeLeftoverShiftBonus;
        nextScore += leftoverBonus;
        nextRound += 1;
        nextRoundScore = 0;
        nextRoundQuota = config.challengeBaseQuota + (nextRound - 1) * config.challengeQuotaStep;
        nextRoundShiftsLeft =
          config.challengeShiftsPerRound + (nextRound - 1) * config.challengeShiftsStep;
        events.push(
          `Round ${nextRound - 1} Cleared! +${leftoverBonus} shift bonus → Round ${nextRound} (Quota: ${nextRoundQuota})`,
        );
      }

      if (fusesDefused > 0) {
        events.push(`Defused ${fusesDefused} fuse (+${defuseBonus})!`);
      }

      const flash: FlashStep = {
        matches,
        matchedCoords,
        boardBeforeReplace,
        boardAfterReplace: boardAfter,
        goldBeforeReplace,
        goldAfterReplace: goldAfter,
        fuseBeforeReplace,
        fuseAfterReplace: fuseAfter,
        stepScore,
        streakMultiplier: streakMult,
        crossBonus,
        goldTriggered,
        fusesDefused,
        blankResolvedLetter,
        roundCleared,
      };

      return {
        state: {
          ...state,
          board: boardAfter,
          goldTiles: goldAfter,
          fuseTiles: fuseAfter,
          score: nextScore,
          tileDrawCursor: nextCursor,
          savedWords: allSaved,
          undoStack: [],
          undoSnapshots: [],
          challengeRound: nextRound,
          roundScore: nextRoundScore,
          roundQuota: nextRoundQuota,
          roundShiftsLeft: nextRoundShiftsLeft,
          streakCount: nextStreak,
          shiftsSinceLastClaim: 0,
          stats: {
            ...state.stats,
            totalWordsFound: allSaved.length,
            uniqueWordsCount: uniqueSet.size,
            fiveLetterWords: fiveCount,
            sixLetterWords: sixCount,
            crossWordsFound: state.stats.crossWordsFound + (crossBonus ? 1 : 0),
            goldWordsFound: goldCount,
            blankWordsFound: state.stats.blankWordsFound + (isBlankTap ? 1 : 0),
            fusesDefused: state.stats.fusesDefused + fusesDefused,
            bestSingleClaim: Math.max(state.stats.bestSingleClaim, stepScore),
            bestStreak: Math.max(state.stats.bestStreak, nextStreak),
            longestWord: longest,
          },
          updatedAt: timestamp,
        },
        flash,
        events,
      };
    }

    case 'UNDO_SHIFT': {
      if (state.mode === 'daily' && state.dailyComplete) {
        return {
          state,
          flash: null,
          events,
          error: "Today's Daily Shift is complete — shifts are locked",
        };
      }
      if (state.undoSnapshots.length === 0) {
        return { state, flash: null, events, error: 'Nothing to undo' };
      }
      const prev = state.undoSnapshots[state.undoSnapshots.length - 1];
      const nextRoundShifts =
        state.mode === 'challenge' ? state.roundShiftsLeft + 1 : state.roundShiftsLeft;

      return {
        state: {
          ...state,
          board: prev.board,
          goldTiles: prev.goldTiles,
          fuseTiles: prev.fuseTiles,
          score: prev.score,
          shiftsMade: prev.shiftsMade,
          streakCount: prev.streakCount,
          shiftsSinceLastClaim: prev.shiftsSinceLastClaim,
          roundShiftsLeft: nextRoundShifts,
          undoStack: state.undoStack.slice(0, -1),
          undoSnapshots: state.undoSnapshots.slice(0, -1),
          dailyComplete: false,
          stats: { ...state.stats, shiftsMade: prev.shiftsMade },
          updatedAt: timestamp,
        },
        flash: null,
        events,
      };
    }

    case 'RESET_SHIFTS': {
      if (state.mode === 'daily' && state.dailyComplete) {
        return {
          state,
          flash: null,
          events,
          error: "Today's Daily Shift is complete — shifts are locked",
        };
      }
      if (state.undoSnapshots.length === 0) {
        return { state, flash: null, events, error: 'Nothing to reset' };
      }
      const first = state.undoSnapshots[0];
      const count = state.undoSnapshots.length;
      const nextRoundShifts =
        state.mode === 'challenge' ? state.roundShiftsLeft + count : state.roundShiftsLeft;

      return {
        state: {
          ...state,
          board: first.board,
          goldTiles: first.goldTiles,
          fuseTiles: first.fuseTiles,
          score: first.score,
          shiftsMade: first.shiftsMade,
          streakCount: first.streakCount,
          shiftsSinceLastClaim: first.shiftsSinceLastClaim,
          roundShiftsLeft: nextRoundShifts,
          undoStack: [],
          undoSnapshots: [],
          dailyComplete: false,
          stats: { ...state.stats, shiftsMade: first.shiftsMade },
          updatedAt: timestamp,
        },
        flash: null,
        events,
      };
    }
  }
}

function handleMiss(
  state: GameState,
  coord: Coord,
  reason: string,
  config: EconomyConfig,
  timestamp: string,
): DispatchResult {
  const nextScore = state.score - config.missPenalty;
  let nextStrikes = state.strikesLeft;
  let nextStreak = state.streakCount;
  let challengeOver = state.challengeOver;
  let challengeEndReason = state.challengeEndReason;
  const events: string[] = [];

  if (state.mode === 'challenge') {
    nextStrikes = Math.max(0, state.strikesLeft - 1);
    nextStreak = 0;
    if (nextStrikes === 0) {
      challengeOver = true;
      challengeEndReason = 'strikes';
      events.push('Out of strikes — Run Over!');
    } else if (state.roundShiftsLeft === 0 && state.roundScore < state.roundQuota) {
      challengeOver = true;
      challengeEndReason = 'quota';
      events.push('Missed final clutch — Run Over!');
    }
  }

  return {
    state: {
      ...state,
      score: nextScore,
      strikesLeft: nextStrikes,
      streakCount: nextStreak,
      challengeOver,
      challengeEndReason,
      stats: {
        ...state.stats,
        missedTaps: state.stats.missedTaps + 1,
      },
      updatedAt: timestamp,
    },
    flash: null,
    missedCoord: coord,
    events,
    error:
      state.mode === 'challenge'
        ? `${reason} (−${config.missPenalty} pt · Strike!)`
        : `${reason} (−${config.missPenalty} pt)`,
  };
}
