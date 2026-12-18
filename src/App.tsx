import { useEffect, useMemo, useRef, useState } from 'react';
import { getBundledDictionary } from './data/loadDictionary';
import {
  createDailyGame,
  createNewGame,
  DEFAULT_ECONOMY,
  dispatchAction,
  formatDailyShareSummary,
  getLocalDateKey,
  invertShift,
} from './engine';
import type { Coord, GameState, MinMatchLength, ShiftOp } from './engine';
import {
  createEmptyRecords,
  loadGameState,
  loadLifetimeRecords,
  recordGameSnapshot,
  saveGameState,
  type LifetimeRecords,
} from './storage/db';
import { playMissThud, playShiftTick, playWordChime } from './ui/audio';
import {
  BoardGrid,
  type FloatingScorePopup,
  type ShiftAnimState,
} from './ui/components/BoardGrid';
import { HistorySheet } from './ui/components/HistorySheet';
import { MenuSheet } from './ui/components/MenuSheet';
import { PwaUpdateBanner } from './ui/components/PwaUpdateBanner';
import { RulesSheet } from './ui/components/RulesSheet';
import { SavedWordsList } from './ui/components/SavedWordsList';
import { StatsSheet } from './ui/components/StatsSheet';

interface ToastState {
  text: string;
  tone: 'info' | 'error' | 'bonus';
}

function getInitialTheme(): 'light' | 'dark' {
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

function makeRandomSeed(): string {
  return `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export function App() {
  const dict = useMemo(() => getBundledDictionary(), []);
  const todayKey = useMemo(() => getLocalDateKey(), []);

  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [state, setState] = useState<GameState>(() =>
    createNewGame({ seed: 'oh-shift-v5', mode: 'solo', minMatchLength: 4, dict }),
  );
  const [records, setRecords] = useState<LifetimeRecords>(createEmptyRecords);
  const [hydrated, setHydrated] = useState(false);

  const [displayBoard, setDisplayBoard] = useState<string[][] | null>(null);
  const [displayGold, setDisplayGold] = useState<boolean[][] | null>(null);
  const [flashingCoords, setFlashingCoords] = useState<Coord[]>([]);
  const [freshCoords, setFreshCoords] = useState<Coord[]>([]);
  const [shakingCoord, setShakingCoord] = useState<Coord | null>(null);
  const [shiftAnim, setShiftAnim] = useState<ShiftAnimState | null>(null);
  const [floatingPopup, setFloatingPopup] = useState<FloatingScorePopup | null>(null);
  const [animating, setAnimating] = useState(false);
  const animTokenRef = useRef(0);
  const animSeqRef = useRef(0);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [savedSolo, savedRecords] = await Promise.all([
        loadGameState('solo'),
        loadLifetimeRecords(),
      ]);
      if (cancelled) return;
      if (savedSolo) {
        setState(savedSolo);
      }
      setRecords(savedRecords);
      setHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const persistState = (next: GameState) => {
    if (!hydrated) return;
    void saveGameState(next);
    void recordGameSnapshot(next).then(setRecords);
  };

  const resetAnimation = () => {
    animTokenRef.current += 1;
    setDisplayBoard(null);
    setDisplayGold(null);
    setFlashingCoords([]);
    setFreshCoords([]);
    setShakingCoord(null);
    setShiftAnim(null);
    setFloatingPopup(null);
    setAnimating(false);
  };

  const handleShift = (op: ShiftOp) => {
    if (animating) return;
    const res = dispatchAction(state, { type: 'SHIFT', op }, dict);
    if (res.error) {
      setToast({ text: res.error, tone: 'error' });
      return;
    }
    playShiftTick(soundEnabled);
    animSeqRef.current += 1;
    setShiftAnim({ op, seq: animSeqRef.current });
    setShakingCoord(null);
    setState(res.state);
    persistState(res.state);
  };

  const handleClaimAt = async (coord: Coord) => {
    if (animating) return;
    const res = dispatchAction(state, { type: 'CLAIM_AT', coord }, dict);

    if (res.error || !res.flash) {
      if (res.missedCoord) {
        playMissThud(soundEnabled);
        setShiftAnim(null);
        setShakingCoord(res.missedCoord);
        setState(res.state);
        persistState(res.state);
        window.setTimeout(() => {
          setShakingCoord((prev) =>
            prev?.row === res.missedCoord?.row && prev?.col === res.missedCoord?.col ? null : prev,
          );
        }, 280);
      }
      if (res.error) {
        setToast({ text: res.error, tone: 'error' });
      }
      return;
    }

    const myToken = ++animTokenRef.current;
    const seq = ++animSeqRef.current;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const flashMs = reducedMotion ? 160 : 480;
    const popMs = reducedMotion ? 80 : 210;

    setAnimating(true);
    setShiftAnim(null);
    setShakingCoord(null);

    const isHighBonus = res.flash.crossBonus || res.flash.goldTriggered;
    playWordChime(soundEnabled, isHighBonus);

    const wordsLabel = res.flash.matches.map((m) => m.word).join(' + ');
    const tags = [
      res.flash.goldTriggered ? '2× Gold!' : '',
      res.flash.crossBonus ? '★ Cross!' : '',
    ]
      .filter(Boolean)
      .join(' · ');

    setToast({
      text: `${wordsLabel} (+${res.flash.stepScore} pts${tags ? ` · ${tags}` : ''})`,
      tone: 'bonus',
    });

    setFloatingPopup({
      coord,
      label: `+${res.flash.stepScore} ${wordsLabel}${res.flash.goldTriggered ? ' 2×' : ''}`,
      gold: res.flash.goldTriggered,
      seq,
    });

    // 1. Flash matched tiles
    setFreshCoords([]);
    setDisplayBoard(res.flash.boardBeforeReplace);
    setDisplayGold(res.flash.goldBeforeReplace);
    setFlashingCoords(res.flash.matchedCoords);
    await sleep(flashMs);
    if (animTokenRef.current !== myToken) return;

    // 2. Replace with fresh board-aware letters (or blank slots in Daily Final Sweep)
    setFlashingCoords([]);
    setDisplayBoard(res.flash.boardAfterReplace);
    setDisplayGold(res.flash.goldAfterReplace);
    setFreshCoords(res.flash.matchedCoords);
    await sleep(popMs);
    if (animTokenRef.current !== myToken) return;

    setDisplayBoard(null);
    setDisplayGold(null);
    setFlashingCoords([]);
    setFreshCoords([]);
    setAnimating(false);
    setState(res.state);
    persistState(res.state);

    window.setTimeout(() => {
      setFloatingPopup((prev) => (prev?.seq === seq ? null : prev));
    }, 300);
  };

  const handleUndo = () => {
    if (animating || state.undoStack.length === 0) return;
    const lastOp = state.undoStack[state.undoStack.length - 1];
    const res = dispatchAction(state, { type: 'UNDO_SHIFT' }, dict);
    if (res.error) return;
    playShiftTick(soundEnabled);
    animSeqRef.current += 1;
    setShiftAnim({ op: invertShift(lastOp), seq: animSeqRef.current });
    setState(res.state);
    persistState(res.state);
  };

  const handleResetShifts = () => {
    if (animating || state.undoStack.length === 0) return;
    const res = dispatchAction(state, { type: 'RESET_SHIFTS' }, dict);
    if (res.error) return;
    playShiftTick(soundEnabled);
    setShiftAnim(null);
    setState(res.state);
    persistState(res.state);
    setToast({
      text: `Rewound ${state.undoStack.length} uncommitted shifts (+${state.undoStack.length} pts refunded)`,
      tone: 'info',
    });
  };

  const handleSwitchMode = async (mode: 'solo' | 'daily') => {
    resetAnimation();
    if (mode === 'daily') {
      const savedDaily = await loadGameState(`daily:${todayKey}`);
      const next = savedDaily ?? createDailyGame(todayKey, dict, 4);
      setState(next);
      void saveGameState(next);
      setToast({
        text: `Daily ${DEFAULT_ECONOMY.dailyShiftLimit}-Shift Challenge (${todayKey})`,
        tone: 'info',
      });
    } else {
      const savedSolo = await loadGameState('solo');
      const next =
        savedSolo ?? createNewGame({ seed: makeRandomSeed(), mode: 'solo', minMatchLength: 4, dict });
      setState(next);
      void saveGameState(next);
      setToast({ text: 'Resumed Endless Board', tone: 'info' });
    }
  };

  const handleStartNewEndless = (minMatchLength: MinMatchLength, customSeed?: string) => {
    resetAnimation();
    const seed = customSeed || makeRandomSeed();
    const fresh = createNewGame({ seed, mode: 'solo', minMatchLength, dict });
    setState(fresh);
    persistState(fresh);
    setToast({
      text: `New ${minMatchLength === 5 ? '5-Letter' : `${minMatchLength}+ Letter`} Endless Board`,
      tone: 'info',
    });
  };

  const handleImportState = (imported: GameState) => {
    resetAnimation();
    setState(imported);
    persistState(imported);
    setToast({ text: `Restored saved board (${imported.score} pts)`, tone: 'bonus' });
  };

  const handleShareDaily = async () => {
    const summary = formatDailyShareSummary(state);
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Oh! Shift Daily', text: summary });
      } else {
        await navigator.clipboard.writeText(summary);
        setToast({ text: 'Daily result copied to clipboard!', tone: 'bonus' });
      }
    } catch {
      setToast({ text: 'Could not share result.', tone: 'error' });
    }
  };

  const activeBoard = displayBoard ?? state.board;
  const activeGold = displayGold ?? state.goldTiles;
  const shiftsRemaining =
    state.mode === 'daily'
      ? Math.max(0, DEFAULT_ECONOMY.dailyShiftLimit - state.shiftsMade)
      : null;

  return (
    <div className="app-shell">
      {/* Top Masthead */}
      <header className="top-header">
        <div className="brand-group">
          <h1 className="brand-title">Oh! Shift</h1>
          <span className="mode-badge">
            {state.mode === 'daily'
              ? `Daily · ${shiftsRemaining} left`
              : state.minMatchLength === 5
                ? '5-Letter'
                : `${state.minMatchLength}+ Letters`}
          </span>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setMenuOpen(true)}
            aria-label="Game menu and mode switcher"
          >
            Menu
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setStatsOpen(true)}
            aria-label="Statistics and records"
          >
            Stats
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setHistoryOpen(true)}
            aria-label={`Saved words (${state.savedWords.length})`}
          >
            Words ({state.savedWords.length})
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setRulesOpen(true)}
            aria-label="How to play"
          >
            ?
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setSoundEnabled((s) => !s)}
            aria-label={soundEnabled ? 'Mute sound effects' : 'Enable tactile sound effects'}
            aria-pressed={soundEnabled}
            title={soundEnabled ? 'Sound On' : 'Sound Off'}
          >
            {soundEnabled ? '🔊' : '🔇'}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
          >
            {theme === 'light' ? '☾' : '☀'}
          </button>
        </div>
      </header>

      <PwaUpdateBanner />

      {/* Clean HUD: Score & Words (plus Shifts Left in Daily mode) */}
      <section
        className={`hud-strip ${state.mode === 'daily' ? '' : 'hud-strip--two'}`}
        aria-label="Game status"
      >
        <div className="hud-card">
          <span className="hud-label">Score</span>
          <span className={`hud-value ${state.score < 0 ? 'hud-value--shifts' : ''}`}>
            {state.score}
          </span>
        </div>
        <div className="hud-card">
          <span className="hud-label">Words</span>
          <span className="hud-value hud-value--insight">{state.stats.totalWordsFound}</span>
        </div>
        {state.mode === 'daily' && (
          <div className="hud-card">
            <span className="hud-label">Shifts Left</span>
            <span className="hud-value hud-value--shifts">{shiftsRemaining}</span>
          </div>
        )}
      </section>

      {/* Daily Challenge Final Sweep Banner */}
      {state.dailyComplete && (
        <section className="phase-complete-card" aria-label="Daily challenge summary">
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>
              Final Sweep! — {state.score} pts
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Tap any remaining words on the board (cleared tiles won’t respawn), then share!
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" className="btn-primary" onClick={handleShareDaily}>
              Share Result
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => void handleSwitchMode('solo')}
            >
              Play Endless
            </button>
          </div>
        </section>
      )}

      {/* Main Responsive Play Area */}
      <main className="play-layout">
        <div className="board-column">
          {/* 5x5 Tactile Grid: Edge Arrows or Swipe to Shift, Tap First Letter to Claim */}
          <BoardGrid
            board={activeBoard}
            goldTiles={activeGold}
            flashingCoords={flashingCoords}
            freshCoords={freshCoords}
            shakingCoord={shakingCoord}
            shiftAnim={shiftAnim}
            floatingPopup={floatingPopup}
            shiftsDisabled={animating || state.dailyComplete}
            tilesDisabled={animating}
            onShift={handleShift}
            onClaimAt={(coord) => void handleClaimAt(coord)}
          />

          {/* Compact Status & Multi-Step Undo / Reset Strip */}
          <div className="action-strip">
            <div style={{ flex: 1 }}>
              {toast ? (
                <div
                  className={`toast-banner ${
                    toast.tone === 'error'
                      ? 'toast-banner--error'
                      : toast.tone === 'bonus'
                        ? 'toast-banner--bonus'
                        : ''
                  }`}
                  role="status"
                  aria-live="polite"
                >
                  {toast.text}
                </div>
              ) : (
                <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  Shift with arrows or swipe · tap <strong>first letter</strong> of any → or ↓ word
                </span>
              )}
            </div>

            {state.undoStack.length > 0 && !animating && (
              <div style={{ display: 'flex', gap: '6px' }}>
                <button type="button" className="undo-btn" onClick={handleUndo}>
                  ↶ Undo ({state.undoStack.length})
                </button>
                {state.undoStack.length >= 2 && (
                  <button type="button" className="undo-btn" onClick={handleResetShifts}>
                    Reset
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Saved Words (Portrait Mobile) */}
          <div className="mobile-probes-wrap">
            <SavedWordsList words={state.savedWords} maxVisible={18} />
          </div>
        </div>

        {/* Right Column (iPad Landscape & Desktop): Saved Words Collection */}
        <aside className="side-column" aria-label="Saved words collection">
          <SavedWordsList words={state.savedWords} maxVisible={40} />
        </aside>
      </main>

      {menuOpen && (
        <MenuSheet
          state={state}
          todayKey={todayKey}
          onSwitchMode={(m) => void handleSwitchMode(m)}
          onStartNewEndless={handleStartNewEndless}
          onImportState={handleImportState}
          onClose={() => setMenuOpen(false)}
        />
      )}

      {statsOpen && (
        <StatsSheet state={state} records={records} onClose={() => setStatsOpen(false)} />
      )}

      {historyOpen && (
        <HistorySheet words={state.savedWords} onClose={() => setHistoryOpen(false)} />
      )}

      {rulesOpen && <RulesSheet onClose={() => setRulesOpen(false)} />}
    </div>
  );
}
