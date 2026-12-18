import { DEFAULT_ECONOMY } from '../../engine';
import { BottomSheet } from './BottomSheet';

interface RulesSheetProps {
  onClose: () => void;
}

export function RulesSheet({ onClose }: RulesSheetProps) {
  return (
    <BottomSheet title="How to Play Oh! Shift" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.9rem', lineHeight: 1.5 }}>
        <p style={{ margin: 0 }}>
          <strong>Tactile 5×5 word-shifting:</strong> slide rows and columns to align UK English
          words horizontally (left → right) or vertically (top → bottom), then{' '}
          <strong>tap the first letter</strong> to claim the word.
        </p>

        <div>
          <strong>1. Shifting (−{DEFAULT_ECONOMY.shiftCost} pt per shift)</strong>
          <ul style={{ margin: '4px 0 0', paddingLeft: '18px' }}>
            <li>Tap any red edge arrow (<strong>◀ ▶ ▲ ▼</strong>) — or swipe directly on any row or column — to slide it with wraparound.</li>
            <li>Each shift costs <strong>1 point</strong> (negative scores permitted).</li>
            <li>Use <strong>↶ Undo</strong> (or <strong>Reset</strong>) to step back any uncommitted shifts and refund all points.</li>
          </ul>
        </div>

        <div>
          <strong>2. Letter Values, Length &amp; 2× Gold Multipliers</strong>
          <ul style={{ margin: '4px 0 0', paddingLeft: '18px' }}>
            <li>
              Every tile carries a Scrabble-style value (<code>1</code>–<code>10</code>), multiplied
              by word length: <strong>×{DEFAULT_ECONOMY.multThreeLetter}</strong> (3 letters),{' '}
              <strong>×{DEFAULT_ECONOMY.multFourLetter}</strong> (4 letters), or{' '}
              <strong>×{DEFAULT_ECONOMY.multFiveLetter}</strong> (5 letters).
            </li>
            <li>
              <strong>2× Gold Tiles:</strong> Routing a word through a gold-rimmed tile{' '}
              <strong>doubles</strong> that word’s score!
            </li>
            <li>
              <strong>Cross-Word Bonus (+{DEFAULT_ECONOMY.crossWordBonus} pts):</strong> If a tapped
              first letter starts <em>both</em> a horizontal and a vertical word, both claim at once!
            </li>
            <li>
              Tapping a tile that starts no valid word costs <strong>−{DEFAULT_ECONOMY.missPenalty} pt</strong>.
            </li>
          </ul>
        </div>

        <div>
          <strong>3. Daily {DEFAULT_ECONOMY.dailyShiftLimit}-Shift Challenge &amp; Final Sweep</strong>
          <ul style={{ margin: '4px 0 0', paddingLeft: '18px' }}>
            <li>Everyone shares the same daily board and balanced tile stream for {DEFAULT_ECONOMY.dailyShiftLimit} shifts.</li>
            <li>Once shifts hit 0, claim any remaining words on the board in a <strong>Final Sweep</strong> (cleared tiles stay blank without respawning).</li>
          </ul>
        </div>
      </div>
    </BottomSheet>
  );
}
