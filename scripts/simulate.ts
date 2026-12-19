import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  applyBoardAwareReplacements,
  BLANK_TILE,
  CompactDictionary,
  countNonZero,
  createNewGame,
  DICTIONARY_VERSION,
  findMatchesStartingAt,
  getLetterBoardCap,
  getVowelBounds,
  VOWELS,
} from '../src/engine';
import type { GridSize } from '../src/engine';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataDir = resolve(__dirname, '../src/data');

const boardEncoded = readFileSync(resolve(dataDir, `board-${DICTIONARY_VERSION}.fc.txt`), 'utf8');
const targetEncoded = readFileSync(resolve(dataDir, `targets-${DICTIONARY_VERSION}.fc.txt`), 'utf8');
const dict = CompactDictionary.fromFrontCoded(boardEncoded, targetEncoded, DICTIONARY_VERSION);

for (const gridSize of [5, 6] as GridSize[]) {
  const BOARDS = 50;
  const CLAIMS = 20;
  const bounds = getVowelBounds(gridSize);
  let totalClaimable4 = 0;
  let vowelViolations = 0;
  let capViolations = 0;
  let activeGold = 0;

  for (let i = 0; i < BOARDS; i++) {
    const state = createNewGame({ seed: `sim-v6-${gridSize}-${i}`, mode: 'challenge', gridSize, dict });
    let board = state.board;
    let gold = state.goldTiles;
    let fuse = state.fuseTiles;
    let cursor = 0;

    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        totalClaimable4 += findMatchesStartingAt(board, { row: r, col: c }, dict, 4, undefined, gold).length;
      }
    }

    for (let step = 0; step < CLAIMS; step++) {
      const row = step % gridSize;
      const cleared = [0, 1, 2, 3].map((col) => ({ row, col }));
      const next = applyBoardAwareReplacements(board, gold, fuse, cleared, state.seed, cursor, gridSize, 'challenge', false);
      board = next.boardAfter;
      gold = next.goldAfter;
      fuse = next.fuseAfter;
      cursor = next.nextCursor;
      if (countNonZero(gold) > 0) activeGold++;

      let v = 0;
      const counts: Record<string, number> = {};
      for (const r of board) {
        for (const ch of r) {
          if (!ch || ch === BLANK_TILE) continue;
          if (VOWELS.has(ch)) v++;
          counts[ch] = (counts[ch] ?? 0) + 1;
          if (counts[ch] > getLetterBoardCap(ch, gridSize)) capViolations++;
        }
      }
      if (v < bounds.min || v > bounds.max) vowelViolations++;
    }
  }

  console.log(`=== Oh! Shift v6 ${gridSize}x${gridSize} Challenge Soak (${BOARDS}x${CLAIMS}=${BOARDS * CLAIMS} draws) ===`);
  console.log(`  Avg claimable 4+ H/V words at start: ${(totalClaimable4 / BOARDS).toFixed(2)}`);
  console.log(`  Active 2x Gold coverage:             ${((activeGold / (BOARDS * CLAIMS)) * 100).toFixed(1)}%`);
  console.log(`  Vowel [${bounds.min}..${bounds.max}] violations: ${vowelViolations}`);
  console.log(`  Letter cap violations:               ${capViolations}`);

  if (vowelViolations > 0 || capViolations > 0) {
    process.exit(1);
  }
}
