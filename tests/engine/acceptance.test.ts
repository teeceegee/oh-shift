import { describe, expect, it } from 'vitest';
import { getBundledDictionary } from '../../src/data/loadDictionary';
import {
  applyShift,
  BLANK_TILE,
  createEmptyNumberGrid,
  createNewGame,
  DEFAULT_ECONOMY,
  dispatchAction,
  findBlankMatchesAt,
  getLetterBoardCap,
  getVowelBounds,
  VOWELS,
} from '../../src/engine';

const dict = getBundledDictionary();

function countBoardVowels(board: string[][]): number {
  let v = 0;
  for (const row of board) {
    for (const ch of row) {
      if (VOWELS.has(ch)) v++;
    }
  }
  return v;
}

describe('Oh! Shift v6 — 6x6 Grid, Blank Wildcard Cross-Tiles & Challenge Mode', () => {
  it('Supports 6x6 grid generation with balanced vowels and 6-letter x12 scoring', () => {
    const game6 = createNewGame({ seed: 'v6-six-grid', gridSize: 6, dict });
    expect(game6.board).toHaveLength(6);
    expect(game6.board[0]).toHaveLength(6);
    const bounds = getVowelBounds(6);
    const v = countBoardVowels(game6.board);
    expect(v).toBeGreaterThanOrEqual(bounds.min);
    expect(v).toBeLessThanOrEqual(bounds.max);

    // Put 6-letter PLANET on row 0: P(3)+L(1)+A(1)+N(1)+E(1)+T(1) = 8 * 12 = 96
    const board = game6.board.map((r) => r.slice());
    board[0] = ['P', 'L', 'A', 'N', 'E', 'T'];
    const res = dispatchAction(
      {
        ...game6,
        board,
        goldTiles: createEmptyNumberGrid(6),
        fuseTiles: createEmptyNumberGrid(6),
      },
      { type: 'CLAIM_AT', coord: { row: 0, col: 0 } },
      dict,
    );
    expect(res.error).toBeUndefined();
    expect(res.flash!.matches[0].word).toBe('PLANET');
    expect(res.flash!.stepScore).toBe(96);
  });

  it('Blank wildcard (*) requires both horizontal AND vertical words passing through it, claimed by tapping the blank tile', () => {
    const base = createNewGame({ seed: 'v6-blank-cross', gridSize: 5, dict, minMatchLength: 4 });
    // Put '*' at (1, 1):
    // Row 1: ['P', '*', 'A', 'N', 'T'] -> with 'L' spells PLANT (horiz)
    // Col 1: ['S', '*', 'A', 'T', 'E'] -> with 'L' spells SLATE (vert)
    const board = [
      ['C', 'S', 'K', 'J', 'W'],
      ['P', BLANK_TILE, 'A', 'N', 'T'],
      ['V', 'A', 'X', 'G', 'H'],
      ['M', 'T', 'C', 'V', 'B'],
      ['F', 'E', 'N', 'P', 'W'],
    ];

    const blankRes = findBlankMatchesAt(board, { row: 1, col: 1 }, dict, 4);
    expect(blankRes).not.toBeNull();
    expect(blankRes!.resolvedLetter).toBe('L');
    expect(blankRes!.matches.map((m) => m.word).sort()).toEqual(['PLANT', 'SLATE']);

    // Tapping normal tile 'P' at (1, 0) must NOT match through the blank wildcard!
    const normalTap = dispatchAction(
      {
        ...base,
        board,
        goldTiles: createEmptyNumberGrid(5),
        fuseTiles: createEmptyNumberGrid(5),
      },
      { type: 'CLAIM_AT', coord: { row: 1, col: 0 } },
      dict,
    );
    expect(normalTap.flash).toBeNull();
    expect(normalTap.error).toMatch(/No 4\+ letter/);

    // Tapping the blank tile itself at (1, 1) claims BOTH words + Cross-Word Bonus!
    const blankTap = dispatchAction(
      {
        ...base,
        board,
        goldTiles: createEmptyNumberGrid(5),
        fuseTiles: createEmptyNumberGrid(5),
      },
      { type: 'CLAIM_AT', coord: { row: 1, col: 1 } },
      dict,
    );
    expect(blankTap.error).toBeUndefined();
    expect(blankTap.flash!.crossBonus).toBe(false);
    expect(blankTap.flash!.blankResolvedLetter).toBe('L');
    expect(blankTap.flash!.boardBeforeReplace[1][1]).toBe('L');
    expect(blankTap.state.stats.blankWordsFound).toBe(1);
    expect(blankTap.state.stats.crossWordsFound).toBe(0);
    // PLANT without L: P(3)+A(1)+N(1)+T(1) = 6 * 8 = 48
    // SLATE without L: S(1)+A(1)+T(1)+E(1) = 4 * 8 = 32
    // No +30 Cross-Word bonus on Joker; combined word score is quadrupled (4x) -> (48 + 32) * 4 = 320!
    expect(blankTap.flash!.stepScore).toBe((48 + 32) * DEFAULT_ECONOMY.jokerMultiplier);

    // If only one axis forms a word, blank claim must fail!
    const oneAxisBoard = board.map((r) => r.slice());
    oneAxisBoard[0][1] = 'Q';
    oneAxisBoard[2][1] = 'Z';
    expect(findBlankMatchesAt(oneAxisBoard, { row: 1, col: 1 }, dict, 4)).toBeNull();
  });

  it('Challenge Mode: expiring gold, fuse defusal, fuse blast, streak multiplier, 5 strikes, and round quota clear', () => {
    const start = createNewGame({ seed: 'v6-challenge', mode: 'challenge', gridSize: 5, dict });
    expect(start.strikesLeft).toBe(5);
    expect(start.roundQuota).toBe(50);

    // Put a fuse with 2 shifts left at (0, 1) and expiring gold with 2 shifts left at (0, 2)
    // Put STARE on row 0: S(1)+T(1)+A(1)+R(1)+E(1) = 5 * 8 = 40; with 2x gold = 80; + fuse defuse 30 = 110
    const board = [
      ['S', 'T', 'A', 'R', 'E'],
      ['P', 'L', 'A', 'N', 'T'],
      ['C', 'K', 'J', 'W', 'D'],
      ['M', 'B', 'V', 'F', 'G'],
      ['H', 'N', 'P', 'C', 'L'],
    ];
    const goldTiles = createEmptyNumberGrid(5);
    goldTiles[0][2] = 2;
    const fuseTiles = createEmptyNumberGrid(5);
    fuseTiles[0][1] = 2;

    let s = { ...start, board, goldTiles, fuseTiles };

    // Claim STARE on row 0 -> streak=1 (1x), gold 2x (80) + fuse defuse (30) = 110 -> clears Round 1 quota (50)!
    const c1 = dispatchAction(s, { type: 'CLAIM_AT', coord: { row: 0, col: 0 } }, dict);
    expect(c1.flash!.goldTriggered).toBe(true);
    expect(c1.flash!.fusesDefused).toBe(1);
    expect(c1.flash!.stepScore).toBe(110);
    expect(c1.flash!.roundCleared).toBe(true);
    expect(c1.state.challengeRound).toBe(2);
    expect(c1.state.roundQuota).toBe(100);
    expect(c1.state.roundShiftsLeft).toBe(
      DEFAULT_ECONOMY.challengeShiftsPerRound + DEFAULT_ECONOMY.challengeShiftsStep,
    );
    expect(c1.state.streakCount).toBe(1);

    // Immediately claim PLANT on row 1 -> streak=2 (1.5x -> 84 pts toward Round 2 quota of 100)
    const c2 = dispatchAction(c1.state, { type: 'CLAIM_AT', coord: { row: 1, col: 0 } }, dict);
    expect(c2.flash!.streakMultiplier).toBe(1.5);
    expect(c2.flash!.roundCleared).toBe(false);
    expect(c2.state.challengeRound).toBe(2);
    expect(c2.state.roundScore).toBe(c2.flash!.stepScore);

    // Test fuse blast, gold expiry (never teleports onto another tile), & undo snapshot rollback!
    const blastGold = createEmptyNumberGrid(5);
    blastGold[1][3] = 1;
    const blastFuse = createEmptyNumberGrid(5);
    blastFuse[2][2] = 1;
    const beforeBlast = { ...c2.state, goldTiles: blastGold, fuseTiles: blastFuse, score: 100 };
    const blasted = dispatchAction(
      beforeBlast,
      { type: 'SHIFT', op: { axis: 'row', index: 0, direction: 'right' } },
      dict,
    );
    expect(blasted.events.some((e) => e.includes('Fuse blasted'))).toBe(true);
    expect(blasted.events.some((e) => e.includes('Gold expired'))).toBe(true);
    expect(blasted.state.goldTiles.flat().every((v) => v === 0)).toBe(true);
    expect(blasted.state.score).toBe(100 - 1 - DEFAULT_ECONOMY.challengeFuseBlastPenalty);
    expect(blasted.state.streakCount).toBe(0);

    // Undo restores score, gold countdown, fuse countdown, and streak!
    const undone = dispatchAction(blasted.state, { type: 'UNDO_SHIFT' }, dict);
    expect(undone.state.score).toBe(100);
    expect(undone.state.goldTiles[1][3]).toBe(1);
    expect(undone.state.fuseTiles[2][2]).toBe(1);
    expect(undone.state.streakCount).toBe(c2.state.streakCount);

    // 5 missed taps trigger Run Over (strikes)
    let missState = { ...beforeBlast, board, strikesLeft: 5 };
    for (let expectedLeft = 4; expectedLeft >= 1; expectedLeft--) {
      missState = dispatchAction(missState, { type: 'CLAIM_AT', coord: { row: 2, col: 0 } }, dict).state;
      expect(missState.strikesLeft).toBe(expectedLeft);
      expect(missState.challengeOver).toBe(false);
    }
    const finalMiss = dispatchAction(missState, { type: 'CLAIM_AT', coord: { row: 2, col: 0 } }, dict);
    expect(finalMiss.state.strikesLeft).toBe(0);
    expect(finalMiss.state.challengeOver).toBe(true);
    expect(finalMiss.state.challengeEndReason).toBe('strikes');
  });

  it('Enforces vowel bounds and per-letter caps on 5x5 and 6x6 replacement draws', () => {
    for (const gridSize of [5, 6] as const) {
      let state = createNewGame({ seed: `v6-cap-${gridSize}`, gridSize, dict });
      const bounds = getVowelBounds(gridSize);

      for (let step = 0; step < 20; step++) {
        const patched = state.board.map((r) => r.slice());
        const targetRow = step % gridSize;
        patched[targetRow] = gridSize === 6 ? ['P', 'L', 'A', 'N', 'E', 'T'] : ['P', 'L', 'A', 'N', 'T'];
        const res = dispatchAction(
          { ...state, board: patched },
          { type: 'CLAIM_AT', coord: { row: targetRow, col: 0 } },
          dict,
        );
        expect(res.error).toBeUndefined();
        state = res.state;

        const v = countBoardVowels(state.board);
        expect(v).toBeGreaterThanOrEqual(bounds.min);
        expect(v).toBeLessThanOrEqual(bounds.max);

        const counts: Record<string, number> = {};
        for (const r of state.board) {
          for (const ch of r) {
            if (!ch || ch === BLANK_TILE) continue;
            counts[ch] = (counts[ch] ?? 0) + 1;
            expect(counts[ch]).toBeLessThanOrEqual(getLetterBoardCap(ch, gridSize));
          }
        }
      }
    }

    expect(applyShift([['S', 'T', 'A', 'R', 'E']], { axis: 'row', index: 0, direction: 'right' })[0]).toEqual(['E', 'S', 'T', 'A', 'R']);
  });
});
