import type { CompactDictionary } from './dictionary';
import { createNewGame } from './reducer';
import type { GameState, GridSize, MinMatchLength, SavedWordRecord } from './types';

export const LIVE_GAME_URL = 'https://teeceegee.github.io/oh-shift/';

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
  if (record.blankUsed) return '🟦';
  if (record.goldBonus) return '🟨';
  if (record.crossBonus) return '🟧';
  if (record.word.length >= 5) return '🟪';
  return '🟩';
}

/**
 * Builds a crisp, uniform square-emoji mosaic (oldest -> newest), wrapped to 5 per row.
 * Collapses paired cross-word/blank records created in the same claim ID prefix.
 */
export function buildDailyEmojiMosaic(savedWords: readonly SavedWordRecord[]): string {
  if (savedWords.length === 0) return '⬜⬜⬜⬜⬜';
  const chronological = savedWords.slice().reverse();

  // Deduplicate paired blank/cross entries sharing the same claim cursor prefix (`c<N>-...`)
  const seenClaims = new Set<string>();
  const tiles: string[] = [];
  for (const record of chronological) {
    const claimKey = record.id.split('-')[0];
    if (record.blankUsed && seenClaims.has(claimKey)) continue;
    seenClaims.add(claimKey);
    tiles.push(getWordMosaicTile(record));
  }

  const limit = 20;
  const shown = tiles.slice(0, limit);
  const rows: string[] = [];
  for (let i = 0; i < shown.length; i += 5) {
    rows.push(shown.slice(i, i + 5).join(''));
  }
  if (tiles.length > limit) {
    rows.push(`+${tiles.length - limit} more`);
  }
  return rows.join('\n');
}

/**
 * Generates a tidy, iMessage-friendly, spoiler-free Daily Challenge share card.
 * Every line stays short enough to avoid awkward wrapping inside mobile chat bubbles.
 */
export function formatDailyShareSummary(state: GameState): string {
  const dateLabel = state.seed.replace(/^daily-/, '');
  const rank = getDailyRank(state.score);
  const mosaic = buildDailyEmojiMosaic(state.savedWords);

  const summaryBits: string[] = [
    `${state.stats.totalWordsFound} ${state.stats.totalWordsFound === 1 ? 'word' : 'words'}`,
  ];
  if (state.stats.bestSingleClaim > 0) {
    summaryBits.push(`Best +${state.stats.bestSingleClaim}`);
  }

  const badges: string[] = [];
  if (state.stats.goldWordsFound > 0) badges.push(`${state.stats.goldWordsFound} Gold`);
  if (state.stats.crossWordsFound > 0) badges.push(`${state.stats.crossWordsFound} Cross`);
  if (state.stats.blankWordsFound > 0) badges.push(`${state.stats.blankWordsFound} Blank`);

  const lines = [
    `Oh! Shift · ${dateLabel}`,
    `${rank.emoji} ${state.score} pts`,
    '',
    mosaic,
    '',
    summaryBits.join(' · '),
  ];

  if (state.stats.longestWord) {
    lines.push(`Longest: ${state.stats.longestWord}`);
  }
  if (badges.length > 0) {
    lines.push(badges.join(' · '));
  }

  lines.push('', LIVE_GAME_URL);
  return lines.join('\n');
}
