import { TILE_BADGES } from '../../engine';
import type { SavedWordRecord } from '../../engine';

interface SavedWordsListProps {
  words: readonly SavedWordRecord[];
  maxVisible?: number;
  onViewAll?: () => void;
}

export function SavedWordsList({ words, maxVisible = 16, onViewAll }: SavedWordsListProps) {
  const visible = words.slice(0, maxVisible);

  return (
    <section className="saved-words-section" aria-label="Saved words">
      <div className="section-heading">
        <span>Saved Words ({words.length})</span>
        {words.length > 0 && onViewAll && (
          <button type="button" className="text-link-btn" onClick={onViewAll}>
            View all
          </button>
        )}
      </div>

      {visible.length === 0 ? (
        <p className="probe-empty probe-empty--muted">Claimed words appear here.</p>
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
