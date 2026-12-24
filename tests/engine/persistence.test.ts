import { describe, expect, it } from 'vitest';
import { getBundledDictionary } from '../../src/data/loadDictionary';
import {
  createDailyGame,
  createNewGame,
  DEFAULT_ECONOMY,
  dispatchAction,
  formatDailyShareSummary,
  getLocalDateKey,
} from '../../src/engine';
import { decodeSaveCode, encodeSaveCode, getSaveSlotKey } from '../../src/storage/db';

const dict = getBundledDictionary();

describe('Oh! Shift v6 — Persistence, Save Codes & Daily Challenge', () => {
  it('Encodes and decodes portable OS6 Save Codes (6x6 Challenge with gold/fuse/undoSnapshots)', () => {
    let state = createNewGame({ seed: 'travel-v6', mode: 'challenge', gridSize: 6, dict });
    state = dispatchAction(
      state,
      { type: 'SHIFT', op: { axis: 'row', index: 0, direction: 'right' } },
      dict,
    ).state;

    const code = encodeSaveCode(state);
    expect(code.startsWith('OS6:')).toBe(true);

    const decoded = decodeSaveCode(code);
    expect(decoded.error).toBeUndefined();
    expect(decoded.state).toEqual(state);
  });

  it('Rejects invalid or older incompatible Save Codes safely', () => {
    expect(decodeSaveCode('OS5:abc').error).toMatch(/prefix/i);
    expect(decodeSaveCode('OS6:!!!bad!!!').error).toBeDefined();
    expect(decodeSaveCode('OS6:e30').error).toMatch(/corrupted|incompatible/i);
  });

  it('Computes local YYYY-MM-DD date keys, save slots, and Daily share summary', () => {
    expect(getLocalDateKey(new Date(2026, 11, 19, 10, 30, 0))).toBe('2026-12-19');
    expect(getSaveSlotKey('solo', 'run-1')).toBe('solo');
    expect(getSaveSlotKey('challenge', 'run-2')).toBe('challenge');
    expect(getSaveSlotKey('daily', 'daily-2026-12-19')).toBe('daily:2026-12-19');

    let state = createDailyGame('2026-12-19', dict, 4, 5);
    for (let i = 0; i < DEFAULT_ECONOMY.dailyShiftLimit; i++) {
      state = dispatchAction(
        state,
        { type: 'SHIFT', op: { axis: 'row', index: i % 5, direction: 'right' } },
        dict,
      ).state;
    }

    expect(state.dailyComplete).toBe(true);
    expect(state.undoStack).toHaveLength(0);
    expect(state.undoSnapshots).toHaveLength(0);
    expect(dispatchAction(state, { type: 'UNDO_SHIFT' }, dict).state.dailyComplete).toBe(true);
    expect(dispatchAction(state, { type: 'RESET_SHIFTS' }, dict).state.dailyComplete).toBe(true);

    const withWords = {
      ...state,
      stats: { ...state.stats, totalWordsFound: 2, longestWord: 'PLANET', bestSingleClaim: 72 },
      savedWords: [
        {
          id: 'w1',
          word: 'PLANET',
          axis: 'horizontal' as const,
          score: 48,
          crossBonus: false,
          goldBonus: false,
          blankUsed: false,
          shiftNumber: 1,
        },
        {
          id: 'w2',
          word: 'QUIZ',
          axis: 'vertical' as const,
          score: 72,
          crossBonus: false,
          goldBonus: false,
          blankUsed: false,
          shiftNumber: 2,
        },
      ],
    };
    const summary = formatDailyShareSummary(withWords);
    expect(summary).toContain('Shift Word · 2026-12-19');
    expect(summary).not.toContain('Grid Tactician');
    expect(summary).not.toContain('Tile Explorer');
    expect(summary).not.toContain('Longest:');
    expect(summary).toContain('Best word: QUIZ (+72)');
    expect(summary).not.toContain('Best turn:');
    expect(summary).not.toContain('https://teeceegee.github.io/oh-shift/');
    expect(summary).not.toContain('http');
    expect(summary).not.toContain('Play today');

    const withComboTurn = formatDailyShareSummary({
      ...withWords,
      stats: { ...withWords.stats, bestSingleClaim: 360 },
    });
    expect(withComboTurn).toContain('Best word: QUIZ (+72)');
    expect(withComboTurn).toContain('Best turn: +360');
  });
});
