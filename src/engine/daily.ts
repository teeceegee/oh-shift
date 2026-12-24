import type { CompactDictionary } from './dictionary';
import { createNewGame } from './reducer';
import type { GameState, GridSize, MinMatchLength, SavedWordRecord } from './types';

export const LIVE_GAME_URL = 'https://teeceegee.github.io/oh-shift/';

export const TILE_BADGES = {
  blank: '🃏',
  gold: '🌟',
  cross: '⚡',
} as const;

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDailyGame(
  dateKey: string,
  dict: CompactDictionary,
  minMatchLength: MinMatchLength = 4,
  gridSize: GridSize = 5,
): GameState {
  return createNewGame({
    seed: `daily-${dateKey}`,
    mode: 'daily',
    gridSize,
    minMatchLength,
    dict,
    gameId: `ohshift-daily-${dateKey}`,
  });
}

export interface DailyRank {
  emoji: string;
  title: string;
}

export function getDailyRank(score: number): DailyRank {
  if (score >= 600) return { emoji: '👑', title: 'Grand Shifter' };
  if (score >= 400) return { emoji: '🏆', title: 'Word Wizard' };
  if (score >= 250) return { emoji: '🔥', title: 'Grid Tactician' };
  if (score >= 120) return { emoji: '🎯', title: 'Letter Wrangler' };
  if (score >= 0) return { emoji: '🧭', title: 'Tile Explorer' };
  return { emoji: '🎲', title: 'Bold Experimenter' };
}

function getWordMosaicTile(record: SavedWordRecord): string {
  if (record.blankUsed) return TILE_BADGES.blank;
  if (record.goldBonus) return TILE_BADGES.gold;
  if (record.crossBonus) return TILE_BADGES.cross;
  if (record.word.length >= 6) return '6️⃣';
  if (record.word.length === 5) return '5️⃣';
  if (record.word.length === 4) return '4️⃣';
  return '3️⃣';
}

/**
 * Builds a crisp, spoiler-free emoji highlight reel (oldest -> newest), wrapped to 5 per row.
 * Uses the exact same badges as the in-app tiles (🃏 Blank, 🌟 Gold, ⚡ Cross) plus keycap lengths.
 */
export function buildDailyEmojiMosaic(savedWords: readonly SavedWordRecord[]): string {
  if (savedWords.length === 0) return '⬜⬜⬜⬜⬜';
  const chronological = savedWords.slice().reverse();

  // Deduplicate paired blank/cross entries sharing the same claim cursor prefix (`c<N>-...`)
  const seenClaims = new Set<string>();
  const tiles: string[] = [];
  for (const record of chronological) {
    const claimKey = record.id.split('-')[0];
    if ((record.blankUsed || record.crossBonus) && seenClaims.has(claimKey)) continue;
    seenClaims.add(claimKey);
    tiles.push(getWordMosaicTile(record));
  }

  const limit = 20;
  const shown = tiles.slice(0, limit);
  const rows: string[] = [];
  for (let i = 0; i < shown.length; i += 5) {
    rows.push(shown.slice(i, i + 5).join(' '));
  }
  if (tiles.length > limit) {
    rows.push(`+${tiles.length - limit} more`);
  }
  return rows.join('\n');
}

/**
 * Generates a tidy, iMessage-friendly, spoiler-free Daily Challenge share card.
 */
export function formatDailyShareSummary(state: GameState): string {
  const dateLabel = state.seed.replace(/^daily-/, '');
  const rank = getDailyRank(state.score);
  const mosaic = buildDailyEmojiMosaic(state.savedWords);

  const wordCountLabel = `${state.stats.totalWordsFound} ${
    state.stats.totalWordsFound === 1 ? 'word' : 'words'
  }`;

  const badges: string[] = [];
  if (state.stats.goldWordsFound > 0) badges.push(`${state.stats.goldWordsFound} ${TILE_BADGES.gold}`);
  if (state.stats.crossWordsFound > 0) badges.push(`${state.stats.crossWordsFound} ${TILE_BADGES.cross}`);
  if (state.stats.blankWordsFound > 0) badges.push(`${state.stats.blankWordsFound} ${TILE_BADGES.blank}`);

  const lines = [
    `Shift Word · ${dateLabel}`,
    `${rank.emoji} ${state.score} pts`,
    '',
    mosaic,
    '',
    wordCountLabel,
  ];

  const highestWord = state.savedWords.reduce<SavedWordRecord | null>(
    (best, item) => (!best || item.score > best.score ? item : best),
    null,
  );
  if (highestWord) {
    lines.push(`Best word: ${highestWord.word} (+${highestWord.score})`);
  }
  if (state.stats.bestSingleClaim > 0 && state.stats.bestSingleClaim !== highestWord?.score) {
    lines.push(`Best turn: +${state.stats.bestSingleClaim}`);
  }
  if (badges.length > 0) {
    lines.push(badges.join(' · '));
  }

  return lines.join('\n');
}
