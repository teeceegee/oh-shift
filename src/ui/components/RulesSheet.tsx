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
          <strong>Tactile 5×5 or 6×6 word-shifting:</strong> swipe rows and columns to align UK
          English words horizontally (→) or vertically (↓), then <strong>tap the first letter</strong> to claim.
        </p>

        <div>
          <strong>1. Shifting &amp; Claiming</strong>
          <ul style={{ margin: '4px 0 0', paddingLeft: '18px' }}>
            <li><strong>Swipe left, right, up, or down</strong> across any row or column (costs <strong>−{DEFAULT_ECONOMY.shiftCost} pt</strong>; Undo/Reset refunds).</li>
            <li>Tile values (<code>1</code>–<code>10</code>) multiply by length: <strong>×2</strong> (3), <strong>×4</strong> (4), <strong>×8</strong> (5), <strong>×12</strong> (6).</li>
            <li><strong>2× Gold Tiles</strong> double the word score. <strong>Cross-Words</strong> add <strong>+{DEFAULT_ECONOMY.crossWordBonus} pts</strong>.</li>
            <li>Missed taps cost <strong>−{DEFAULT_ECONOMY.missPenalty} pt</strong>.</li>
          </ul>
        </div>

        <div>
          <strong>2. Blank Wildcard Tiles (<code>+</code>)</strong>
          <ul style={{ margin: '4px 0 0', paddingLeft: '18px' }}>
            <li>A blank tile can act as <strong>any letter A–Z</strong>, worth 0 tile points.</li>
            <li>It <strong>must simultaneously form both a horizontal and a vertical word</strong> passing through it.</li>
            <li><strong>Tap the blank tile itself</strong> to claim both words (plus the +{DEFAULT_ECONOMY.crossWordBonus} Cross-Word Bonus)!</li>
          </ul>
        </div>

        <div>
          <strong>3. Challenge Mode (High-Stakes Jeopardy)</strong>
          <ul style={{ margin: '4px 0 0', paddingLeft: '18px' }}>
            <li><strong>Streak Multiplier (1× → 1.5× → 2× → 3×):</strong> Claim a word within <strong>{DEFAULT_ECONOMY.challengeStreakWindow} shifts</strong> of the last one to keep climbing.</li>
            <li><strong>Expiring Gold Tiles:</strong> Gold tiles tick down each shift (<code>2×·N</code>) and vanish at 0.</li>
            <li><strong>Fuse Hazards:</strong> Red numbered tiles count down to 0. Claim them in a word to <strong>defuse for +{DEFAULT_ECONOMY.challengeFuseDefuseBonus} pts</strong>, or suffer a <strong>−{DEFAULT_ECONOMY.challengeFuseBlastPenalty} pt blast</strong>!</li>
            <li><strong>Round Quotas &amp; 3 Strikes:</strong> Hit each round’s point quota within <strong>{DEFAULT_ECONOMY.challengeShiftsPerRound} shifts</strong> (leftover shifts award <strong>+{DEFAULT_ECONOMY.challengeLeftoverShiftBonus} pts each</strong>). <strong>{DEFAULT_ECONOMY.challengeMaxStrikes} missed taps</strong> ends the run.</li>
          </ul>
        </div>
      </div>
    </BottomSheet>
  );
}
