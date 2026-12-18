import { describe, expect, it } from 'vitest';
import { getBundledDictionary } from '../../src/data/loadDictionary';
import {
  applyShift,
  createEmptyGoldGrid,
  createNewGame,
  DEFAULT_ECONOMY,
  dispatchAction,
  getLetterBoardCap,
  MAX_BOARD_VOWELS,
  MIN_BOARD_VOWELS,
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

describe('Oh! Shift v5 — Board-Aware Draws, Scrabble Values, Gold Tiles, Multi-Undo & Final Sweep', () => {
  it('Defaults to 4+ letters, shifts cost -1 pt, and Scrabble values x length multiplier + 2x Gold apply', () => {
    const base = createNewGame({ seed: 'v5-scrabble-gold', dict });
    expect(base.minMatchLength).toBe(4);

    // Row 0: T, P, L, A, N -> shift left (-1 pt) -> P(3) L(1) A(1) N(1) T(1) = 7 * 8 (5-letter) = 56
    // Put a 2x Gold Tile at (0, 2) before shift -> shifts left to (0, 1), still inside PLANT -> 56 * 2 = 112!
    const board = [
      ['T', 'P', 'L', 'A', 'N'],
      ['X', 'R', 'M', 'C', 'K'],
      ['V', 'W', 'D', 'G', 'H'],
      ['J', 'B', 'S', 'N', 'Z'],
      ['F', 'Y', 'L', 'T', 'W'],
    ];
    const goldTiles = createEmptyGoldGrid();
    goldTiles[0][2] = true;

    const shifted = dispatchAction(
      { ...base, board, goldTiles },
      { type: 'SHIFT', op: { axis: 'row', index: 0, direction: 'left' } },
      dict,
    );
    expect(shifted.state.score).toBe(-1);
    // Gold tile must move in lockstep with 'L' from col 2 -> col 1!
    expect(shifted.state.goldTiles[0][1]).toBe(true);
    expect(shifted.state.goldTiles[0][2]).toBe(false);

    const claimed = dispatchAction(
      shifted.state,
      { type: 'CLAIM_AT', coord: { row: 0, col: 0 } },
      dict,
    );
    expect(claimed.error).toBeUndefined();
    expect(claimed.flash!.goldTriggered).toBe(true);
    expect(claimed.flash!.stepScore).toBe(112);
    expect(claimed.state.score).toBe(111); // 112 - 1 shift
    expect(claimed.state.undoStack).toHaveLength(0);
  });

  it('Tapping a shared first letter claims horizontal + vertical with +30 Cross-Word Bonus', () => {
    const base = createNewGame({ seed: 'v5-cross', dict, minMatchLength: 4 });
    // STARE: S(1)+T(1)+A(1)+R(1)+E(1) = 5 * 8 = 40
    // SLIM:  S(1)+L(1)+I(1)+M(3) = 6 * 4 = 24
    // Cross bonus: +30 -> Total = 94
    const board = [
      ['S', 'T', 'A', 'R', 'E'],
      ['L', 'K', 'Z', 'J', 'W'],
      ['I', 'W', 'D', 'G', 'H'],
      ['M', 'K', 'C', 'V', 'B'],
      ['F', 'Y', 'N', 'P', 'W'],
    ];
    const res = dispatchAction(
      { ...base, board, goldTiles: createEmptyGoldGrid() },
      { type: 'CLAIM_AT', coord: { row: 0, col: 0 } },
      dict,
    );
    expect(res.flash!.crossBonus).toBe(true);
    expect(res.flash!.stepScore).toBe(40 + 24 + DEFAULT_ECONOMY.crossWordBonus);
  });

  it('Enforces -1 pt miss penalty, preserves undoStack on miss, and blocks obscure 3-letter jargon', () => {
    const base = createNewGame({ seed: 'v5-anti-blind-tap', dict, minMatchLength: 3 });
    const board = [
      ['A', 'A', 'H', 'R', 'T'], // 'AAH' is obscure Scrabble jargon, NOT in common 3-letter tier
      ['C', 'A', 'T', 'M', 'P'], // 'CAT' IS in common 3-letter tier
      ['W', 'D', 'G', 'H', 'B'],
      ['K', 'C', 'V', 'B', 'N'],
      ['F', 'Y', 'N', 'P', 'L'],
    ];
    let state = { ...base, board, goldTiles: createEmptyGoldGrid() };

    // Make 2 shifts first so undoStack has 2 items
    state = dispatchAction(state, { type: 'SHIFT', op: { axis: 'row', index: 4, direction: 'right' } }, dict).state;
    state = dispatchAction(state, { type: 'SHIFT', op: { axis: 'row', index: 4, direction: 'left' } }, dict).state;
    expect(state.undoStack).toHaveLength(2);
    expect(state.score).toBe(-2);

    // Tapping 'AAH' at (0,0) must miss (-1 pt) and preserve undoStack!
    const miss = dispatchAction(state, { type: 'CLAIM_AT', coord: { row: 0, col: 0 } }, dict);
    expect(miss.error).toMatch(/−1 pt/);
    expect(miss.missedCoord).toEqual({ row: 0, col: 0 });
    expect(miss.state.score).toBe(-3);
    expect(miss.state.undoStack).toHaveLength(2);

    // Tapping 'CAT' at (1,0) succeeds: C(3)+A(1)+T(1) = 5 * 2 = 10
    const hit = dispatchAction(miss.state, { type: 'CLAIM_AT', coord: { row: 1, col: 0 } }, dict);
    expect(hit.error).toBeUndefined();
    expect(hit.flash!.matches[0].word).toBe('CAT');
    expect(hit.state.score).toBe(7);
  });

  it('Full multi-step undoStack and RESET_SHIFTS rewind board, goldTiles, and score accurately', () => {
    const start = createNewGame({ seed: 'v5-multi-undo', dict });
    let s = start;
    s = dispatchAction(s, { type: 'SHIFT', op: { axis: 'row', index: 0, direction: 'right' } }, dict).state;
    s = dispatchAction(s, { type: 'SHIFT', op: { axis: 'col', index: 2, direction: 'down' } }, dict).state;
    s = dispatchAction(s, { type: 'SHIFT', op: { axis: 'row', index: 3, direction: 'left' } }, dict).state;

    expect(s.undoStack).toHaveLength(3);
    expect(s.score).toBe(-3);

    // Undo 1 step
    const u1 = dispatchAction(s, { type: 'UNDO_SHIFT' }, dict).state;
    expect(u1.undoStack).toHaveLength(2);
    expect(u1.score).toBe(-2);

    // Reset remaining 2 steps
    const reset = dispatchAction(u1, { type: 'RESET_SHIFTS' }, dict).state;
    expect(reset.undoStack).toHaveLength(0);
    expect(reset.score).toBe(0);
    expect(reset.board).toEqual(start.board);
    expect(reset.goldTiles).toEqual(start.goldTiles);
  });

  it('Daily Final Sweep clears claimed words to blank without respawning new letters', () => {
    let state = createNewGame({ seed: 'daily-2026-12-18', mode: 'daily', dict });
    for (let i = 0; i < DEFAULT_ECONOMY.dailyShiftLimit; i++) {
      state = dispatchAction(
        state,
        { type: 'SHIFT', op: { axis: 'row', index: i % 5, direction: 'right' } },
        dict,
      ).state;
    }
    expect(state.dailyComplete).toBe(true);

    // Put RIPE on row 1 in Final Sweep state
    const board = [
      ['C', 'K', 'P', 'L', 'M'],
      ['R', 'I', 'P', 'E', 'Y'],
      ['W', 'D', 'T', 'G', 'P'],
      ['B', 'M', 'B', 'C', 'B'],
      ['H', 'L', 'M', 'N', 'P'],
    ];
    const sweep = dispatchAction(
      { ...state, board },
      { type: 'CLAIM_AT', coord: { row: 1, col: 0 } },
      dict,
    );
    expect(sweep.error).toBeUndefined();
    expect(sweep.state.board[1].slice(0, 4)).toEqual(['', '', '', '']);
  });

  it('Board-aware replacement generator keeps vowels in [8, 11] and respects rare letter caps over 60 claims', () => {
    let state = createNewGame({ seed: 'v5-balance-soak', dict });

    for (let step = 0; step < 60; step++) {
      // Force a 5-letter word onto row (step % 5) and claim it to stress replacement draws
      const r = step % 5;
      const patched = state.board.map((row) => row.slice());
      patched[r] = ['P', 'L', 'A', 'N', 'T'];
      const res = dispatchAction(
        { ...state, board: patched },
        { type: 'CLAIM_AT', coord: { row: r, col: 0 } },
        dict,
      );
      expect(res.error).toBeUndefined();
      state = res.state;

      const vowels = countBoardVowels(state.board);
      expect(vowels).toBeGreaterThanOrEqual(MIN_BOARD_VOWELS);
      expect(vowels).toBeLessThanOrEqual(MAX_BOARD_VOWELS);

      const counts: Record<string, number> = {};
      for (const row of state.board) {
        for (const ch of row) {
          counts[ch] = (counts[ch] ?? 0) + 1;
          expect(counts[ch]).toBeLessThanOrEqual(getLetterBoardCap(ch));
        }
      }
    }

    // Wraparound check preserved
    expect(applyShift([['S', 'T', 'A', 'R', 'E'], ...state.board.slice(1)], { axis: 'row', index: 0, direction: 'right' })[0]).toEqual(['E', 'S', 'T', 'A', 'R']);
  });
});
