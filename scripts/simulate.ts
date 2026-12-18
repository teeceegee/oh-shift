import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  applyBoardAwareReplacements,
  CompactDictionary,
  countGoldTiles,
  createNewGame,
  DICTIONARY_VERSION,
  findMatchesStartingAt,
  getLetterBoardCap,
  MAX_BOARD_VOWELS,
  MIN_BOARD_VOWELS,
  VOWELS,
} from '../src/engine';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataDir = resolve(__dirname, '../src/data');

const boardEncoded = readFileSync(resolve(dataDir, `board-${DICTIONARY_VERSION}.fc.txt`), 'utf8');
const targetEncoded = readFileSync(resolve(dataDir, `targets-${DICTIONARY_VERSION}.fc.txt`), 'utf8');
const dict = CompactDictionary.fromFrontCoded(boardEncoded, targetEncoded, DICTIONARY_VERSION);

const BOARDS = 100;
const CLAIMS_PER_BOARD = 25;
let totalClaimable4 = 0;
let vowelViolations = 0;
let capViolations = 0;
let goldSpawns = 0;

for (let i = 0; i < BOARDS; i++) {
  const state = createNewGame({ seed: `sim-v5-${i}`, dict, minMatchLength: 4 });
  let board = state.board;
  let gold = state.goldTiles;
  let cursor = 0;

  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      totalClaimable4 += findMatchesStartingAt(board, { row: r, col: c }, dict, 4, undefined, gold).length;
    }
  }

  for (let step = 0; step < CLAIMS_PER_BOARD; step++) {
    const row = step % 5;
    const cleared = [0, 1, 2, 3].map((col) => ({ row, col }));
    const next = applyBoardAwareReplacements(board, gold, cleared, state.seed, cursor, false);
    board = next.boardAfter;
    gold = next.goldAfter;
    cursor = next.nextCursor;
    if (countGoldTiles(gold) > 0) goldSpawns++;

    let v = 0;
    const counts: Record<string, number> = {};
    for (const r of board) {
      for (const ch of r) {
        if (VOWELS.has(ch)) v++;
        counts[ch] = (counts[ch] ?? 0) + 1;
        if (counts[ch] > getLetterBoardCap(ch)) capViolations++;
      }
    }
    if (v < MIN_BOARD_VOWELS || v > MAX_BOARD_VOWELS) vowelViolations++;
  }
}

console.log(`=== Oh! Shift v5 Long-Session Soak (${BOARDS} boards × ${CLAIMS_PER_BOARD} replacements = ${BOARDS * CLAIMS_PER_BOARD} draws) ===`);
console.log(`  Avg claimable 4+ H/V words at start: ${(totalClaimable4 / BOARDS).toFixed(2)}`);
console.log(`  Boards with active 2x Gold Tile:     ${((goldSpawns / (BOARDS * CLAIMS_PER_BOARD)) * 100).toFixed(1)}%`);
console.log(`  Vowel [8..11] violations:            ${vowelViolations}`);
console.log(`  Rare/letter cap violations:          ${capViolations}`);

if (vowelViolations > 0 || capViolations > 0) {
  process.exit(1);
}
