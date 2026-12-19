import { DEFAULT_ECONOMY } from './config';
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
  if (record.blankUsed) return '➕';
  if (record.goldBonus) return '🟨';
  if (record.crossBonus) return '⭐';
  if (record.word.length >= 5) return '🟪';
  return '🟩';
}

/**
 * Builds a spoiler-free visual emoji mosaic representing the player's Daily word haul
 * in chronological order (oldest -> newest), wrapped into clean rows of 5.
 */
export function buildDailyEmojiMosaic(savedWords: readonly SavedWordRecord[]): string {
  if (savedWords.length === 0) return '⬜⬜⬜⬜⬜';
  const chronological = savedWords.slice().reverse();
  const limit = 20;
  const shown = chronological.slice(0, limit).map(getWordMosaicTile);
  const rows: string[] = [];
  for (let i = 0; i < shown.length; i += 5) {
    rows.push(shown.slice(i, i + 5).join(''));
  }
  if (chronological.length > limit) {
    rows.push(`…+${chronological.length - limit} more`);
  }
  return rows.join('\n');
}

/**
 * Generates an imaginative, spoiler-free Daily Challenge share card
 * complete with rank badge, emoji word-haul mosaic, highlights, and play link.
 */
export function formatDailyShareSummary(state: GameState): string {
  const dateLabel = state.seed.replace(/^daily-/, '');
  const rank = getDailyRank(state.score);
  const mosaic = buildDailyEmojiMosaic(state.savedWords);
  const bestLen = state.stats.longestWord.length;

  const highlights: string[] = [];
  if (state.stats.goldWordsFound > 0) highlights.push(`🟨 ${state.stats.goldWordsFound} Gold`);
  if (state.stats.crossWordsFound > 0) highlights.push(`⭐ ${state.stats.crossWordsFound} Cross`);
  if (state.stats.blankWordsFound > 0) highlights.push(`➕ ${state.stats.blankWordsFound} Blank`);

  const lines = [
    `Oh! Shift Daily · ${dateLabel} 🔀`,
    `${rank.emoji} ${rank.title} — ${state.score} pts`,
    '',
    mosaic,
    '',
    `📚 ${state.stats.totalWordsFound} ${state.stats.totalWordsFound === 1 ? 'word' : 'words'}${
      bestLen > 0 ? ` · Longest: ${bestLen} letters` : ''
    } · ${state.shiftsMade}/${DEFAULT_ECONOMY.dailyShiftLimit} shifts`,
  ];

  if (highlights.length > 0) {
    lines.push(highlights.join(' · '));
  }
  if (state.stats.bestSingleClaim > 0) {
    lines.push(`💥 Best claim: +${state.stats.bestSingleClaim} pts`);
  }
  lines.push(`Play today’s grid: ${LIVE_GAME_URL}`);

  return lines.join('\n');
}
