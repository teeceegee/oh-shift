import type { GameState } from '../../engine';
import type { LifetimeRecords } from '../../storage/db';
import { BottomSheet } from './BottomSheet';

interface StatsSheetProps {
  state: GameState;
  records: LifetimeRecords;
  onClose: () => void;
}

export function StatsSheet({ state, records, onClose }: StatsSheetProps) {
  return (
    <BottomSheet title="Statistics & Records" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <section style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div className="section-heading">
            <span>
              Current ({state.mode} · {state.gridSize}×{state.gridSize})
            </span>
            <span>Seed: {state.seed}</span>
          </div>
          <div className="hud-strip">
            <div className="hud-card">
              <span className="hud-label">Score</span>
              <span className="hud-value">{state.score}</span>
            </div>
            <div className="hud-card">
              <span className="hud-label">Words</span>
              <span className="hud-value">{state.stats.totalWordsFound}</span>
            </div>
            <div className="hud-card">
              <span className="hud-label">Best Claim</span>
              <span className="hud-value hud-value--shifts">+{state.stats.bestSingleClaim}</span>
            </div>
          </div>
          <div
            style={{
              fontSize: '0.82rem',
              color: 'var(--text-secondary)',
              display: 'flex',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '6px',
            }}
          >
            <span>2× Gold: <strong>{state.stats.goldWordsFound}</strong></span>
            <span>Jokers: <strong>{state.stats.blankWordsFound}</strong></span>
            <span>Crosses: <strong>{state.stats.crossWordsFound}</strong></span>
            {state.mode === 'challenge' && (
              <span>Fuses Defused: <strong>{state.stats.fusesDefused}</strong></span>
            )}
          </div>
        </section>

        <section
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: '12px',
          }}
        >
          <div className="section-heading">
            <span>Lifetime Records</span>
          </div>
          <div className="hud-strip">
            <div className="hud-card">
              <span className="hud-label">Endless Best</span>
              <span className="hud-value">{records.bestEndlessScore}</span>
            </div>
            <div className="hud-card">
              <span className="hud-label">Challenge</span>
              <span className="hud-value">{records.bestChallengeScore}</span>
            </div>
            <div className="hud-card">
              <span className="hud-label">Max Round</span>
              <span className="hud-value">R{records.bestChallengeRound}</span>
            </div>
          </div>
          <div
            style={{
              fontSize: '0.82rem',
              color: 'var(--text-secondary)',
              display: 'flex',
              justifyContent: 'space-between',
            }}
          >
            <span>Best Daily: <strong>{records.bestDailyScore}</strong></span>
            <span>Best Streak: <strong>{records.bestStreakEver}</strong></span>
            <span>Best Claim: <strong>+{records.bestSingleClaimEver}</strong></span>
          </div>
        </section>
      </div>
    </BottomSheet>
  );
}
