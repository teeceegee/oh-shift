import { DEFAULT_ECONOMY, TILE_BADGES } from '../../engine';
import { BottomSheet } from './BottomSheet';

interface RulesSheetProps {
  onClose: () => void;
}

const sectionStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
  borderTop: '1px solid var(--border-subtle)',
  paddingTop: '10px',
};

const listStyle: React.CSSProperties = {
  margin: 0,
  paddingLeft: '18px',
  display: 'flex',
  flexDirection: 'column',
  gap: '4px',
};

export function RulesSheet({ onClose }: RulesSheetProps) {
  return (
    <BottomSheet title="How to Play Shift Word" onClose={onClose}>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          fontSize: '0.88rem',
          lineHeight: 1.5,
        }}
      >
        <p style={{ margin: 0 }}>
          <strong>Shift Word</strong> is a tactile word-shifting puzzle. Swipe rows and columns to
          line up valid UK English words reading <strong>left → right</strong> or{' '}
          <strong>top → bottom</strong>, then tap to claim them.
        </p>

        {/* Quick Start + Visual Word Row Example */}
        <section style={sectionStyle}>
          <strong>Quick Start</strong>
          <div className="rules-demo-row" aria-label="Example word row STARE with swipe arrows and first letter highlighted">
            <span className="rules-swipe-arrow" aria-hidden="true">⇄</span>
            <div className="rules-mini-row">
              {[
                { ch: 'S', pts: 1, first: true },
                { ch: 'T', pts: 1 },
                { ch: 'A', pts: 1 },
                { ch: 'R', pts: 1 },
                { ch: 'E', pts: 1 },
              ].map((t) => (
                <div
                  key={t.ch}
                  className={`rules-mini-tile ${t.first ? 'rules-mini-tile--claim' : ''}`}
                >
                  <span>{t.ch}</span>
                  <span className="rules-mini-sub">{t.pts}</span>
                </div>
              ))}
            </div>
            <span className="rules-swipe-arrow" aria-hidden="true">⇄</span>
          </div>
          <div className="rules-caption">Tap the highlighted first letter (<strong>S</strong>) to claim <strong>STARE</strong>.</div>

          <ol style={listStyle}>
            <li>
              <strong>Swipe</strong> any row left/right or any column up/down to shift tiles (tiles
              wrap around the edge).
            </li>
            <li>
              <strong>Spot</strong> a valid word reading horizontally (→) or vertically (↓).
            </li>
            <li>
              <strong>Tap the first letter</strong> of the word to claim it and flip in fresh tiles.
            </li>
          </ol>
        </section>

        {/* Visual Tile Guide */}
        <section style={sectionStyle}>
          <strong>Tile Guide</strong>
          <div className="rules-tile-grid">
            <div className="rules-tile-card">
              <div className="rules-mini-tile">
                <span>Q</span>
                <span className="rules-mini-sub">10</span>
              </div>
              <div className="rules-tile-info">
                <strong>Letter Value</strong>
                <span>1–10 pts × length</span>
              </div>
            </div>

            <div className="rules-tile-card">
              <div className="rules-mini-tile rules-mini-tile--gold">
                <span className="rules-mini-gold">2×</span>
                <span>E</span>
                <span className="rules-mini-sub">1</span>
              </div>
              <div className="rules-tile-info">
                <strong>{TILE_BADGES.gold} Gold Tile</strong>
                <span>Doubles word score</span>
              </div>
            </div>

            <div className="rules-tile-card">
              <div className="rules-mini-tile rules-mini-tile--joker">
                <span className="rules-mini-joker">{TILE_BADGES.blank}</span>
              </div>
              <div className="rules-tile-info">
                <strong>Joker Tile</strong>
                <span>Any letter · {DEFAULT_ECONOMY.jokerMultiplier}× cross</span>
              </div>
            </div>

            <div className="rules-tile-card">
              <div className="rules-mini-tile rules-mini-tile--fuse">
                <span className="rules-mini-fuse">3</span>
                <span>F</span>
                <span className="rules-mini-sub">4</span>
              </div>
              <div className="rules-tile-info">
                <strong>Fuse Hazard</strong>
                <span>+{DEFAULT_ECONOMY.challengeFuseDefuseBonus} defuse / −{DEFAULT_ECONOMY.challengeFuseBlastPenalty}</span>
              </div>
            </div>
          </div>
        </section>

        {/* Scoring & Special Tiles */}
        <section style={sectionStyle}>
          <strong>Scoring &amp; Special Tiles</strong>
          <ul style={listStyle}>
            <li>
              Each shift costs <strong>−{DEFAULT_ECONOMY.shiftCost} pt</strong> (negative scores are
              allowed). Use <strong>Undo</strong> or <strong>Reset</strong> to reverse uncommitted
              shifts and refund their points.
            </li>
            <li>
              Letter values (<code>1</code>–<code>10</code>) are summed and multiplied by word
              length: <strong>×{DEFAULT_ECONOMY.multThreeLetter}</strong> (3 letters),{' '}
              <strong>×{DEFAULT_ECONOMY.multFourLetter}</strong> (4),{' '}
              <strong>×{DEFAULT_ECONOMY.multFiveLetter}</strong> (5),{' '}
              <strong>×{DEFAULT_ECONOMY.multSixLetter}</strong> (6).
            </li>
            <li>
              <strong>{TILE_BADGES.gold} 2× Gold Tiles:</strong> Include a gold tile in a word to
              double that word’s score.
            </li>
            <li>
              <strong>{TILE_BADGES.cross} Cross-Words:</strong> If one tapped first letter starts
              both a horizontal and vertical word, you claim both plus a{' '}
              <strong>+{DEFAULT_ECONOMY.crossWordBonus} pt</strong> bonus.
            </li>
            <li>
              <strong>Missed taps</strong> shake the tile and cost{' '}
              <strong>−{DEFAULT_ECONOMY.missPenalty} pt</strong>.
            </li>
          </ul>
        </section>

        {/* Joker Tiles + Visual Cross Diagram */}
        <section style={sectionStyle}>
          <strong>
            {TILE_BADGES.blank} Joker Tiles ({DEFAULT_ECONOMY.jokerMultiplier}× Score!)
          </strong>
          <div className="rules-cross-wrap" aria-label="Example Joker tile crossing both SLATE vertically and PLANT horizontally">
            <div className="rules-cross-grid">
              <div className="rules-cross-empty" />
              <div className="rules-mini-tile rules-mini-tile--cross">S</div>
              <div className="rules-cross-empty" />
              <div className="rules-cross-empty" />
              <div className="rules-cross-empty" />
              <div className="rules-mini-tile rules-mini-tile--cross">P</div>
              <div className="rules-mini-tile rules-mini-tile--joker">
                <span className="rules-mini-joker">{TILE_BADGES.blank}</span>
              </div>
              <div className="rules-mini-tile rules-mini-tile--cross">A</div>
              <div className="rules-mini-tile rules-mini-tile--cross">N</div>
              <div className="rules-mini-tile rules-mini-tile--cross">T</div>
              <div className="rules-cross-empty" />
              <div className="rules-mini-tile rules-mini-tile--cross">A</div>
              <div className="rules-cross-empty" />
              <div className="rules-cross-empty" />
              <div className="rules-cross-empty" />
              <div className="rules-cross-empty" />
              <div className="rules-mini-tile rules-mini-tile--cross">T</div>
              <div className="rules-cross-empty" />
              <div className="rules-cross-empty" />
              <div className="rules-cross-empty" />
              <div className="rules-cross-empty" />
              <div className="rules-mini-tile rules-mini-tile--cross">E</div>
              <div className="rules-cross-empty" />
              <div className="rules-cross-empty" />
              <div className="rules-cross-empty" />
            </div>
            <div className="rules-caption">
              Tap <strong>{TILE_BADGES.blank}</strong> (= <strong>L</strong>) to claim{' '}
              <strong>PLANT</strong> + <strong>SLATE</strong> for{' '}
              <strong>{DEFAULT_ECONOMY.jokerMultiplier}×</strong> points!
            </div>
          </div>
          <ul style={listStyle}>
            <li>
              Acts as <strong>any letter A–Z</strong> and is worth <strong>0 tile points</strong>.
            </li>
            <li>
              It <strong>must simultaneously form both a horizontal and a vertical word</strong>{' '}
              passing through it.
            </li>
            <li>
              <strong>Tap the joker tile itself</strong> to claim both words plus the{' '}
              <strong>+{DEFAULT_ECONOMY.crossWordBonus} pt</strong> Cross-Word bonus — and{' '}
              <strong>quadruple ({DEFAULT_ECONOMY.jokerMultiplier}×)</strong> the total score!
            </li>
          </ul>
        </section>

        {/* Game Modes */}
        <section style={sectionStyle}>
          <strong>Game Modes</strong>
          <ul style={listStyle}>
            <li>
              <strong>Endless:</strong> Relaxed play with no shift limit and permanent 2× Gold
              tiles. Choose <strong>5×5</strong> or <strong>6×6</strong> in <strong>Menu</strong>.
            </li>
            <li>
              <strong>Daily Shift:</strong> Everyone starts with the same <strong>5×5</strong>{' '}
              grid, the same <strong>balanced replacement tile sequence</strong> (including Gold
              and Joker order), and <strong>{DEFAULT_ECONOMY.dailyShiftLimit} shifts</strong>. When
              shifts run out, enter the <strong>Final Sweep</strong> — no new tiles spawn, so clear
              every remaining word before sharing your score card.
            </li>
            <li>
              <strong>Challenge:</strong> High-stakes rounds with:
              <ul style={{ margin: '4px 0 0', paddingLeft: '16px' }}>
                <li>
                  <strong>Streak Multiplier (1× → 1.5× → 2× → 3×):</strong> Claim a word within{' '}
                  <strong>{DEFAULT_ECONOMY.challengeStreakWindow} shifts</strong> of the last one.
                </li>
                <li>
                  <strong>Expiring Gold (<code>{TILE_BADGES.gold}N</code>):</strong> Gold tiles
                  count down each shift and disappear at 0.
                </li>
                <li>
                  <strong>Fuse Hazards (red badge):</strong> Count down each shift. Claim them in a
                  word to <strong>defuse for +{DEFAULT_ECONOMY.challengeFuseDefuseBonus} pts</strong>,
                  or suffer a <strong>−{DEFAULT_ECONOMY.challengeFuseBlastPenalty} pt blast</strong>.
                </li>
                <li>
                  <strong>
                    Round Quotas &amp; {DEFAULT_ECONOMY.challengeMaxStrikes} Strikes:
                  </strong>{' '}
                  Reach each round’s target (starting at{' '}
                  <strong>{DEFAULT_ECONOMY.challengeBaseQuota} pts</strong>, +
                  {DEFAULT_ECONOMY.challengeQuotaStep} each round) within{' '}
                  <strong>{DEFAULT_ECONOMY.challengeShiftsPerRound} shifts</strong> (+
                  {DEFAULT_ECONOMY.challengeShiftsStep} each round; leftover shifts pay{' '}
                  <strong>+{DEFAULT_ECONOMY.challengeLeftoverShiftBonus} pts each</strong>).{' '}
                  <strong>{DEFAULT_ECONOMY.challengeMaxStrikes} missed taps</strong> end the run.
                </li>
              </ul>
            </li>
          </ul>
        </section>

        {/* Settings & Tips */}
        <section style={sectionStyle}>
          <strong>Settings &amp; Tips</strong>
          <ul style={listStyle}>
            <li>
              Switch between <strong>5×5</strong> and <strong>6×6</strong> grids, or word lengths (
              <strong>3+ Casual</strong>, <strong>4+ Std</strong>, <strong>5 Only</strong>), anytime
              in <strong>Menu</strong>.
            </li>
            <li>
              Normal word claims cannot pass through a <strong>{TILE_BADGES.blank}</strong> joker
              tile — tap the joker tile itself once both crossing words are lined up.
            </li>
            <li>
              Use <strong>Save Code</strong> in <strong>Menu</strong> to back up or transfer your
              progress between devices.
            </li>
          </ul>
        </section>
      </div>
    </BottomSheet>
  );
}
