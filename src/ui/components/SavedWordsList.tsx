import { TILE_BADGES } from '../../engine';
import type { SavedWordRecord } from '../../engine';

interface SavedWordsListProps {
  words: readonly SavedWordRecord[];
  maxVisible?: number;
}

export function SavedWordsList({ words, maxVisible = 16 }: SavedWordsListProps) {
  const visible = words.slice(0, maxVisible);

  return (
    <section className="saved-words-section" aria-label="Saved words">
      <div className="section-heading">
        <span>Saved Words ({words.length})</span>
        <span>Tap first letter · or {TILE_BADGES.blank} blank</span>
      </div>

      {visible.length === 0 ? (
        <p className="probe-empty">
          <strong>Swipe</strong> rows or columns to shift, then tap the <strong>first letter</strong> of
          any → or ↓ word. Blank wildcard tiles (<strong>{TILE_BADGES.blank}</strong>) must cross both a horizontal
          and vertical word — tap the blank tile to claim both!
        </p>
      ) : (
        <div className="saved-words-grid">
          {visible.map((item) => (
            <div
              key={item.id}
              className={`saved-word-chip ${
                item.goldBonus
                  ? 'saved-word-chip--gold'
                  : item.word.length >= 5
                    ? 'saved-word-chip--five'
                    : ''
              }`}
            >
              <span className="saved-word-text">{item.word}</span>
              <span className="saved-word-meta">
                +{item.score}
                {item.goldBonus ? ` ${TILE_BADGES.gold}` : ''}
                {item.blankUsed ? ` ${TILE_BADGES.blank}` : ''}
                {item.crossBonus && !item.blankUsed ? ` ${TILE_BADGES.cross}` : ''}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
