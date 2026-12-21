import { useState } from 'react';
import { DEFAULT_ECONOMY } from '../../engine';
import type { GameMode, GameState, GridSize, MinMatchLength } from '../../engine';
import { decodeSaveCode, encodeSaveCode } from '../../storage/db';
import { checkForAppUpdate } from '../pwaUpdate';
import { BottomSheet } from './BottomSheet';

interface MenuSheetProps {
  state: GameState;
  todayKey: string;
  dailyCompletedToday?: boolean;
  onSwitchMode: (mode: GameMode) => void;
  onStartNewGame: (mode: 'solo' | 'challenge', gridSize: GridSize, minMatchLength: MinMatchLength, customSeed?: string) => void;
  onImportState: (imported: GameState) => void;
  onClose: () => void;
}

export function MenuSheet({
  state,
  todayKey,
  dailyCompletedToday = false,
  onSwitchMode,
  onStartNewGame,
  onImportState,
  onClose,
}: MenuSheetProps) {
  const [targetMode, setTargetMode] = useState<'solo' | 'challenge'>(
    state.mode === 'challenge' ? 'challenge' : 'solo',
  );
  const [gridSize, setGridSize] = useState<GridSize>(state.gridSize);
  const [minLen, setMinLen] = useState<MinMatchLength>(state.minMatchLength);
  const [customSeed, setCustomSeed] = useState('');
  const [importText, setImportText] = useState('');
  const [copyStatus, setCopyStatus] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<string | null>(null);

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    setUpdateStatus('Checking for updates…');
    const result = await checkForAppUpdate(true);
    setCheckingUpdate(false);
    if (result === 'update-found') {
      setUpdateStatus('New version found — close Menu and tap Update.');
    } else if (result === 'up-to-date') {
      setUpdateStatus('You are on the latest version.');
    } else if (result === 'offline') {
      setUpdateStatus('Offline — reconnect to check for updates.');
    } else {
      setUpdateStatus('Update checks are unavailable in this session.');
    }
  };

  const handleCopySaveCode = async () => {
    const code = encodeSaveCode(state);
    try {
      await navigator.clipboard.writeText(code);
      setCopyStatus('Save Code copied to clipboard!');
    } catch {
      setCopyStatus('Copy failed — try again.');
    }
  };

  const handleImport = () => {
    const res = decodeSaveCode(importText);
    if (res.error || !res.state) {
      setImportError(res.error ?? 'Invalid Save Code');
      return;
    }
    setImportError(null);
    onImportState(res.state);
    onClose();
  };

  const modeLabel = (m: GameMode) =>
    m === 'daily'
      ? `Daily (${DEFAULT_ECONOMY.dailyShiftLimit} Shifts)`
      : m === 'challenge'
        ? 'Challenge'
        : 'Endless';

  return (
    <BottomSheet title="Game Menu & Backup" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '0.9rem' }}>
        <section style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div className="section-heading">
            <span>Resume Mode</span>
            <span>Active: {modeLabel(state.mode)}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
            <button
              type="button"
              className={state.mode === 'solo' ? 'btn-primary' : 'btn-secondary'}
              onClick={() => {
                onSwitchMode('solo');
                onClose();
              }}
            >
              Endless
            </button>
            <button
              type="button"
              className={state.mode === 'challenge' ? 'btn-warm' : 'btn-secondary'}
              onClick={() => {
                onSwitchMode('challenge');
                onClose();
              }}
            >
              Challenge
            </button>
            <button
              type="button"
              className={state.mode === 'daily' ? 'btn-primary' : 'btn-secondary'}
              onClick={() => {
                onSwitchMode('daily');
                onClose();
              }}
            >
              Daily{dailyCompletedToday ? ' ✓' : ''}
            </button>
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            {dailyCompletedToday
              ? `Today's Daily (${todayKey}) is complete — come back tomorrow!`
              : `Daily (${todayKey}) uses the shared 5×5 board & 25 shifts (once per day).`}
          </div>
        </section>

        <section
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: '12px',
          }}
        >
          <div className="section-heading">
            <span>Start New Game</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
            <button
              type="button"
              className={targetMode === 'solo' ? 'btn-primary' : 'btn-secondary'}
              onClick={() => setTargetMode('solo')}
            >
              Endless (Relaxed)
            </button>
            <button
              type="button"
              className={targetMode === 'challenge' ? 'btn-warm' : 'btn-secondary'}
              onClick={() => setTargetMode('challenge')}
            >
              Challenge (Jeopardy)
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
            <button
              type="button"
              className={gridSize === 5 ? 'btn-primary' : 'btn-secondary'}
              onClick={() => setGridSize(5)}
            >
              5×5 Grid
            </button>
            <button
              type="button"
              className={gridSize === 6 ? 'btn-primary' : 'btn-secondary'}
              onClick={() => setGridSize(6)}
            >
              6×6 Grid
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
            {([3, 4, 5] as const).map((len) => (
              <button
                key={len}
                type="button"
                className={minLen === len ? 'btn-primary' : 'btn-secondary'}
                onClick={() => setMinLen(len)}
              >
                {len === 3 ? '3+ Casual' : len === 4 ? '4+ Std' : '5 Only'}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={customSeed}
            onChange={(e) => setCustomSeed(e.target.value)}
            placeholder="Optional seed (leave blank for random)"
            aria-label="Optional custom seed"
            style={{
              minHeight: '44px',
              padding: '0 10px',
              borderRadius: '8px',
              border: '1px solid var(--border-strong)',
              background: 'var(--bg-page)',
              color: 'var(--text-primary)',
              fontSize: '0.88rem',
            }}
          />

          <button
            type="button"
            className={targetMode === 'challenge' ? 'btn-warm' : 'btn-primary'}
            onClick={() => {
              onStartNewGame(targetMode, gridSize, minLen, customSeed.trim() || undefined);
              onClose();
            }}
          >
            Start {gridSize}×{gridSize} {targetMode === 'challenge' ? 'Challenge Run' : 'Endless Board'}
          </button>
        </section>

        <section
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: '12px',
          }}
        >
          <div className="section-heading">
            <span>Travel Save Backup</span>
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
            Auto-saves to IndexedDB after every move. Export an <code>OS6:</code> Save Code to
            transfer between iPhone and iPad.
          </div>

          <button type="button" className="btn-secondary" onClick={handleCopySaveCode}>
            Copy Save Code
          </button>
          {copyStatus && (
            <div style={{ fontSize: '0.78rem', color: 'var(--accent-primary)', fontWeight: 600 }}>
              {copyStatus}
            </div>
          )}

          <div style={{ display: 'flex', gap: '6px' }}>
            <input
              type="text"
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="Paste OS6:... Save Code"
              aria-label="Paste Save Code to import"
              style={{
                flex: 1,
                minHeight: '44px',
                padding: '0 10px',
                borderRadius: '8px',
                border: '1px solid var(--border-strong)',
                background: 'var(--bg-page)',
                color: 'var(--text-primary)',
                fontSize: '0.82rem',
              }}
            />
            <button
              type="button"
              className="btn-primary"
              disabled={!importText.trim()}
              onClick={handleImport}
            >
              Restore
            </button>
          </div>
          {importError && (
            <div style={{ fontSize: '0.78rem', color: 'var(--accent-warm)', fontWeight: 600 }}>
              {importError}
            </div>
          )}
        </section>

        <section
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: '12px',
          }}
        >
          <div className="section-heading">
            <span>App Updates</span>
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
            Checks automatically when you return to the app or reconnect online.
          </div>
          <button
            type="button"
            className="btn-secondary"
            disabled={checkingUpdate}
            onClick={() => void handleCheckUpdate()}
          >
            {checkingUpdate ? 'Checking…' : 'Check for Updates'}
          </button>
          {updateStatus && (
            <div style={{ fontSize: '0.78rem', color: 'var(--accent-primary)', fontWeight: 600 }}>
              {updateStatus}
            </div>
          )}
        </section>
      </div>
    </BottomSheet>
  );
}
