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
              <strong>Tap the joker tile itself</strong> to claim both words and{' '}
              <strong>quadruple ({DEFAULT_ECONOMY.jokerMultiplier}×)</strong> the combined word
              score.
            </li>
          </ul>
        </section>

        {/* Game Modes — Clean Card Layout */}
        <section style={sectionStyle}>
          <strong>Game Modes</strong>
          <div className="rules-modes-stack">
            <div className="rules-mode-card rules-mode-card--daily">
              <div className="rules-mode-header">
                <span className="rules-mode-pill rules-mode-pill--daily">Daily Shift</span>
                <span className="rules-mode-meta">5×5 · {DEFAULT_ECONOMY.dailyShiftLimit} shifts · Once/day</span>
              </div>
              <p className="rules-mode-desc">
                Everyone plays the same starting grid and replacement tile sequence. After shift{' '}
                {DEFAULT_ECONOMY.dailyShiftLimit}, claim any remaining words on the grid during{' '}
                <strong>Final Sweep</strong>, then share your score card.
              </p>
            </div>

            <div className="rules-mode-card rules-mode-card--endless">
              <div className="rules-mode-header">
                <span className="rules-mode-pill rules-mode-pill--endless">Endless</span>
                <span className="rules-mode-meta">5×5 or 6×6 · Unlimited shifts</span>
              </div>
              <p className="rules-mode-desc">
                Relaxed, open-ended play with permanent 2× Gold tiles and no timer or strike limit.
              </p>
            </div>

            <div className="rules-mode-card rules-mode-card--challenge">
              <div className="rules-mode-header">
                <span className="rules-mode-pill rules-mode-pill--challenge">Challenge</span>
                <span className="rules-mode-meta">5×5 or 6×6 · Escalating rounds</span>
              </div>
              <div className="rules-challenge-grid">
                <div className="rules-challenge-item">
                  <strong>Streak (1× → 3×)</strong>
                  <span>Claim within {DEFAULT_ECONOMY.challengeStreakWindow} shifts</span>
                </div>
                <div className="rules-challenge-item">
                  <strong>Expiring Gold ({TILE_BADGES.gold}N)</strong>
                  <span>Counts down &amp; vanishes at 0</span>
                </div>
                <div className="rules-challenge-item">
                  <strong>Fuse Hazards</strong>
                  <span>+{DEFAULT_ECONOMY.challengeFuseDefuseBonus} defuse · −{DEFAULT_ECONOMY.challengeFuseBlastPenalty} blast</span>
                </div>
                <div className="rules-challenge-item">
                  <strong>Quotas &amp; {DEFAULT_ECONOMY.challengeMaxStrikes} Strikes</strong>
                  <span>
                    {DEFAULT_ECONOMY.challengeBaseQuota} pts (+{DEFAULT_ECONOMY.challengeQuotaStep}/rd) ·{' '}
                    {DEFAULT_ECONOMY.challengeShiftsPerRound} shifts (+{DEFAULT_ECONOMY.challengeShiftsStep}/rd)
                  </span>
                </div>
              </div>
              <p className="rules-mode-note">
                Leftover shifts award <strong>+{DEFAULT_ECONOMY.challengeLeftoverShiftBonus} pts</strong> each.{' '}
                <strong>{DEFAULT_ECONOMY.challengeMaxStrikes} missed taps</strong> end the run.
              </p>
            </div>
          </div>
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
