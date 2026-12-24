import { useEffect, useMemo, useRef, useState } from 'react';
import { getBundledDictionary } from './data/loadDictionary';
import {
  buildDailyEmojiMosaic,
  createDailyGame,
  createNewGame,
  DEFAULT_ECONOMY,
  dispatchAction,
  formatDailyShareSummary,
  getDailyRank,
  getLocalDateKey,
  getStreakMultiplier,
  hasAnyClaimableWord,
  invertShift,
} from './engine';
import type {
  Coord,
  GameMode,
  GameState,
  GridSize,
  MinMatchLength,
  ShiftOp,
} from './engine';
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
    createDailyGame(todayKey, dict, 4, 5),
  );
  const [records, setRecords] = useState<LifetimeRecords>(createEmptyRecords);
  const [hydrated, setHydrated] = useState(false);

  const [displayBoard, setDisplayBoard] = useState<string[][] | null>(null);
  const [displayGold, setDisplayGold] = useState<number[][] | null>(null);
  const [displayFuse, setDisplayFuse] = useState<number[][] | null>(null);
  const [flashingCoords, setFlashingCoords] = useState<Coord[]>([]);
  const [freshCoords, setFreshCoords] = useState<Coord[]>([]);
  const [shakingCoord, setShakingCoord] = useState<Coord | null>(null);
  const [boardShaking, setBoardShaking] = useState(false);
  const [flashVariant, setFlashVariant] = useState<'normal' | 'gold' | 'cross' | 'blank'>('normal');
  const [scoreBump, setScoreBump] = useState<'up' | 'down' | null>(null);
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
  const [shareCopied, setShareCopied] = useState(false);
  const [dailyFinishedEarly, setDailyFinishedEarly] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.mode = state.mode;
  }, [state.mode]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [savedDaily, savedRecords] = await Promise.all([
        loadGameState(`daily:${todayKey}`),
        loadLifetimeRecords(),
      ]);
      if (cancelled) return;
      if (savedDaily) {
        setState(savedDaily);
      }
      setRecords(savedRecords);
      setHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [todayKey]);

  const persistState = (next: GameState) => {
    if (!hydrated) return;
    void saveGameState(next);
    void recordGameSnapshot(next).then(setRecords);
  };

  const resetAnimation = () => {
    animTokenRef.current += 1;
    setDisplayBoard(null);
    setDisplayGold(null);
    setDisplayFuse(null);
    setFlashingCoords([]);
    setFreshCoords([]);
    setShakingCoord(null);
    setShiftAnim(null);
    setFloatingPopup(null);
    setAnimating(false);
  };

  const triggerScoreBump = (dir: 'up' | 'down') => {
    setScoreBump(dir);
    window.setTimeout(() => setScoreBump((prev) => (prev === dir ? null : prev)), 260);
  };

  const handleShift = (op: ShiftOp) => {
    if (animating) return;
    const res = dispatchAction(state, { type: 'SHIFT', op }, dict);
    if (res.error) {
      setToast({ text: res.error, tone: 'error' });
      return;
    }

    const hadBlast = res.events.some((e) => e.includes('blasted'));
    if (hadBlast) {
      playMissThud(soundEnabled);
      setBoardShaking(true);
      window.setTimeout(() => setBoardShaking(false), 360);
    } else {
      playShiftTick(soundEnabled);
    }
    triggerScoreBump('down');

    animSeqRef.current += 1;
    setShiftAnim({ op, seq: animSeqRef.current });
    setShakingCoord(null);
    setState(res.state);
    persistState(res.state);

    if (res.events.length > 0) {
      setToast({
        text: res.events.join(' · '),
        tone: hadBlast ? 'error' : 'info',
      });
    }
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
        setToast({
          text: res.events.length > 0 ? `${res.error} — ${res.events[0]}` : res.error,
          tone: 'error',
        });
      }
      return;
    }

    const myToken = ++animTokenRef.current;
    const seq = ++animSeqRef.current;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const staggerTail = Math.max(0, (res.flash.matchedCoords.length - 1) * 48);
    const flashMs = reducedMotion ? 160 : 480 + staggerTail;
    const popMs = reducedMotion ? 80 : 280 + staggerTail;

    setAnimating(true);
    setShiftAnim(null);
    setShakingCoord(null);
    triggerScoreBump('up');

    const variant: 'normal' | 'gold' | 'cross' | 'blank' = res.flash.blankResolvedLetter
      ? 'blank'
      : res.flash.goldTriggered
        ? 'gold'
        : res.flash.crossBonus
          ? 'cross'
          : 'normal';
    setFlashVariant(variant);

    const isHighBonus =
      res.flash.crossBonus ||
      res.flash.goldTriggered ||
      res.flash.fusesDefused > 0 ||
      Boolean(res.flash.roundCleared);
    playWordChime(soundEnabled, isHighBonus);

    const wordsLabel = res.flash.matches.map((m) => m.word).join(' + ');
    const tags = [
      res.flash.blankResolvedLetter
        ? `🃏 Joker "${res.flash.blankResolvedLetter}" (${DEFAULT_ECONOMY.jokerMultiplier}×)`
        : '',
      res.flash.goldTriggered ? '🌟 2× Gold' : '',
      res.flash.crossBonus && !res.flash.blankResolvedLetter ? '⚡ Cross' : '',
      res.flash.streakMultiplier > 1 ? `${res.flash.streakMultiplier}× Streak` : '',
      res.flash.fusesDefused > 0 ? 'Defused!' : '',
    ]
      .filter(Boolean)
      .join(' · ');

    setToast({
      text: `${wordsLabel} (+${res.flash.stepScore} pts${tags ? ` · ${tags}` : ''})${
        res.flash.roundCleared ? ` · Round ${res.state.challengeRound - 1} Cleared!` : ''
      }`,
      tone: 'bonus',
    });

    const sublabel = res.flash.roundCleared
      ? `ROUND ${res.state.challengeRound - 1} CLEAR!`
      : res.flash.blankResolvedLetter
        ? `🃏 ${DEFAULT_ECONOMY.jokerMultiplier}× "${res.flash.blankResolvedLetter}"`
        : res.flash.goldTriggered
          ? '🌟 2× GOLD'
          : res.flash.crossBonus
            ? '⚡ CROSS!'
            : res.flash.fusesDefused > 0
              ? 'DEFUSED!'
              : undefined;

    setFloatingPopup({
      coord,
      label: `+${res.flash.stepScore} ${wordsLabel}`,
      sublabel,
      gold: res.flash.goldTriggered || Boolean(res.flash.roundCleared),
      seq,
      burst: isHighBonus || Boolean(res.flash.blankResolvedLetter),
    });

    // 1. Flash matched tiles (with resolved letter inside blank wildcard if used)
    setFreshCoords([]);
    setDisplayBoard(res.flash.boardBeforeReplace);
    setDisplayGold(res.flash.goldBeforeReplace);
    setDisplayFuse(res.flash.fuseBeforeReplace);
    setFlashingCoords(res.flash.matchedCoords);
    await sleep(flashMs);
    if (animTokenRef.current !== myToken) return;

    // 2. Replace with fresh board-aware letters (or blank slots in Daily Final Sweep)
    setFlashingCoords([]);
    setDisplayBoard(res.flash.boardAfterReplace);
    setDisplayGold(res.flash.goldAfterReplace);
    setDisplayFuse(res.flash.fuseAfterReplace);
    setFreshCoords(res.flash.matchedCoords);
    await sleep(popMs);
    if (animTokenRef.current !== myToken) return;

    setDisplayBoard(null);
    setDisplayGold(null);
    setDisplayFuse(null);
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
    const count = state.undoStack.length;
    const res = dispatchAction(state, { type: 'RESET_SHIFTS' }, dict);
    if (res.error) return;
    playShiftTick(soundEnabled);
    setShiftAnim(null);
    setState(res.state);
    persistState(res.state);
    setToast({
      text: `Rewound ${count} uncommitted shifts`,
      tone: 'info',
    });
  };

  const handleSwitchMode = async (mode: GameMode) => {
    resetAnimation();
    setDailyFinishedEarly(false);
    if (mode === 'daily') {
      const savedDaily = await loadGameState(`daily:${todayKey}`);
      const next = savedDaily ?? createDailyGame(todayKey, dict, 4, 5);
      setState(next);
      void saveGameState(next);
      setToast({
        text: next.dailyComplete
          ? `Today's Daily Shift (${todayKey}) is complete — come back tomorrow!`
          : `Daily ${DEFAULT_ECONOMY.dailyShiftLimit}-Shift Challenge (${todayKey})`,
        tone: next.dailyComplete ? 'bonus' : 'info',
      });
    } else if (mode === 'challenge') {
      const savedChallenge = await loadGameState('challenge');
      const next =
        savedChallenge && !savedChallenge.challengeOver
          ? savedChallenge
          : createNewGame({
              seed: makeRandomSeed(),
              mode: 'challenge',
              gridSize: state.gridSize,
              minMatchLength: state.minMatchLength,
              dict,
            });
      setState(next);
      void saveGameState(next);
      setToast({ text: 'Challenge Mode: Hit the quota, defuse fuses, keep your streak!', tone: 'bonus' });
    } else {
      const savedSolo = await loadGameState('solo');
      const next =
        savedSolo ??
        createNewGame({
          seed: makeRandomSeed(),
          mode: 'solo',
          gridSize: state.gridSize,
          minMatchLength: 4,
          dict,
        });
      setState(next);
      void saveGameState(next);
      setToast({ text: 'Resumed Endless Board', tone: 'info' });
    }
  };

  const handleStartNewGame = (
    mode: 'solo' | 'challenge',
    gridSize: GridSize,
    minMatchLength: MinMatchLength,
    customSeed?: string,
  ) => {
    resetAnimation();
    setDailyFinishedEarly(false);
    const seed = customSeed || makeRandomSeed();
    const fresh = createNewGame({ seed, mode, gridSize, minMatchLength, dict });
    setState(fresh);
    persistState(fresh);
    setToast({
      text: `New ${gridSize}×${gridSize} ${mode === 'challenge' ? 'Challenge Run' : 'Endless Board'}`,
      tone: mode === 'challenge' ? 'bonus' : 'info',
    });
  };

  const handleImportState = (imported: GameState) => {
    if (imported.mode === 'daily') {
      const dateKey = imported.seed.replace(/^daily-/, '');
      if (records.dailiesCompleted.includes(dateKey) && !imported.dailyComplete) {
        setToast({
          text: `You've already completed the Daily Shift for ${dateKey}.`,
          tone: 'error',
        });
        return;
      }
    }
    resetAnimation();
    setDailyFinishedEarly(false);
    setState(imported);
    persistState(imported);
    setToast({ text: `Restored saved board (${imported.score} pts)`, tone: 'bonus' });
  };

  const handleReplayDaily = () => {
    if (state.mode !== 'daily') return;
    resetAnimation();
    setDailyFinishedEarly(false);
    const fresh = createDailyGame(todayKey, dict, 4, 5);
    setState(fresh);
    void saveGameState(fresh);
    setToast(null);
  };

  const handleShareDaily = async () => {
    const summary = formatDailyShareSummary(state);
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Shift Word Daily', text: summary });
        setShareCopied(true);
      } else {
        await navigator.clipboard.writeText(summary);
        setShareCopied(true);
        setToast({ text: 'Daily share card copied — paste it into any chat!', tone: 'bonus' });
      }
      window.setTimeout(() => setShareCopied(false), 2600);
    } catch {
      setToast({ text: 'Could not share result.', tone: 'error' });
    }
  };

  const activeBoard = displayBoard ?? state.board;
  const activeGold = displayGold ?? state.goldTiles;
  const activeFuse = displayFuse ?? state.fuseTiles;
  const dailyShiftsLeft =
    state.mode === 'daily'
      ? Math.max(0, DEFAULT_ECONOMY.dailyShiftLimit - state.shiftsMade)
      : null;
  const hasRemainingDailyWords = useMemo(
    () =>
      state.mode === 'daily' &&
      state.dailyComplete &&
      hasAnyClaimableWord(state.board, dict, state.minMatchLength),
    [state.mode, state.dailyComplete, state.board, state.minMatchLength, dict],
  );
  const isDailyFinalSweep =
    state.mode === 'daily' && state.dailyComplete && hasRemainingDailyWords && !dailyFinishedEarly;
  const isDailyDone = state.mode === 'daily' && state.dailyComplete && !isDailyFinalSweep;
  const streakMult = state.mode === 'challenge' ? getStreakMultiplier(state.streakCount) : 1;
  const quotaPct =
    state.mode === 'challenge'
      ? Math.min(100, Math.round((state.roundScore / Math.max(1, state.roundQuota)) * 100))
      : 0;
  const isClutch =
    state.mode === 'challenge' &&
    !state.challengeOver &&
    state.roundShiftsLeft === 0 &&
    state.roundScore < state.roundQuota;

  return (
    <div className="app-shell">
      {/* Top Masthead */}
      <header className="top-header">
        <div className="brand-group">
          <h1 className="brand-title">Shift Word</h1>
          <span
            className={`mode-badge ${
              state.mode === 'challenge'
                ? 'mode-badge--challenge'
                : state.mode === 'daily'
                  ? 'mode-badge--daily'
                  : ''
            }`}
          >
            {state.mode === 'daily'
              ? isDailyFinalSweep
                ? 'Daily · Final Sweep'
                : isDailyDone
                  ? 'Daily · Complete'
                  : `Daily · ${dailyShiftsLeft} left`
              : state.mode === 'challenge'
                ? `Challenge · R${state.challengeRound}`
                : `${state.gridSize}×${state.gridSize} Endless`}
          </span>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setMenuOpen(true)}
            aria-label="Game menu and mode switcher"
            title="Menu"
          >
            <svg className="header-icon" viewBox="0 0 24 24" aria-hidden="true">
              <line x1="4" y1="7" x2="20" y2="7" />
              <line x1="4" y1="12" x2="20" y2="12" />
              <line x1="4" y1="17" x2="20" y2="17" />
            </svg>
            <span className="header-btn-label">Menu</span>
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setStatsOpen(true)}
            aria-label="Statistics and records"
            title="Stats"
          >
            <svg className="header-icon" viewBox="0 0 24 24" aria-hidden="true">
              <line x1="6" y1="20" x2="6" y2="13" />
              <line x1="12" y1="20" x2="12" y2="6" />
              <line x1="18" y1="20" x2="18" y2="10" />
            </svg>
            <span className="header-btn-label">Stats</span>
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setRulesOpen(true)}
            aria-label="How to play"
            title="How to play"
          >
            <svg className="header-icon" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M9.6 9.4a2.5 2.5 0 0 1 4.8.8c0 1.6-2.4 2.1-2.4 3.6" />
              <circle cx="12" cy="17.2" r="0.6" fill="currentColor" stroke="none" />
            </svg>
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setSoundEnabled((s) => !s)}
            aria-label={soundEnabled ? 'Mute sound effects' : 'Enable tactile sound effects'}
            aria-pressed={soundEnabled}
            title={soundEnabled ? 'Sound On' : 'Sound Off'}
          >
            {soundEnabled ? (
              <svg className="header-icon" viewBox="0 0 24 24" aria-hidden="true">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="none" />
                <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                <path d="M18.6 5.4a9.4 9.4 0 0 1 0 13.2" />
              </svg>
            ) : (
              <svg className="header-icon" viewBox="0 0 24 24" aria-hidden="true">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="none" />
                <line x1="21" y1="9" x2="15" y2="15" />
                <line x1="15" y1="9" x2="21" y2="15" />
              </svg>
            )}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
            title={theme === 'light' ? 'Dark mode' : 'Light mode'}
          >
            {theme === 'light' ? (
              <svg className="header-icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20 14.5A8 8 0 0 1 9.5 4a7 7 0 1 0 10.5 10.5Z" />
              </svg>
            ) : (
              <svg className="header-icon" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="4.2" />
                <line x1="12" y1="3" x2="12" y2="5.4" />
                <line x1="12" y1="18.6" x2="12" y2="21" />
                <line x1="3" y1="12" x2="5.4" y2="12" />
                <line x1="18.6" y1="12" x2="21" y2="12" />
                <line x1="5.6" y1="5.6" x2="7.3" y2="7.3" />
                <line x1="16.7" y1="16.7" x2="18.4" y2="18.4" />
                <line x1="18.4" y1="5.6" x2="16.7" y2="7.3" />
                <line x1="7.3" y1="16.7" x2="5.6" y2="18.4" />
              </svg>
            )}
          </button>
        </div>
      </header>

      <PwaUpdateBanner />

      {/* Mode-Aware HUD */}
      {state.mode === 'challenge' ? (
        <section className="challenge-hud" aria-label="Challenge status">
          <div className="hud-strip hud-strip--four">
            <div className="hud-card">
              <span className="hud-label">Score</span>
              <span
                className={`hud-value ${state.score < 0 ? 'hud-value--shifts' : ''} ${
                  scoreBump ? `hud-value--bump-${scoreBump}` : ''
                }`}
              >
                {state.score}
              </span>
            </div>
            <div className="hud-card">
              <span className="hud-label">Shifts</span>
              <span
                className={`hud-value ${state.roundShiftsLeft <= 3 ? 'hud-value--shifts' : ''}`}
              >
                {state.roundShiftsLeft}
              </span>
            </div>
            <div className="hud-card">
              <span className="hud-label">Strikes</span>
              <span className="hud-value hud-value--strikes" aria-label={`${state.strikesLeft} strikes remaining`}>
                {'♥'.repeat(state.strikesLeft)}
                {'♡'.repeat(Math.max(0, DEFAULT_ECONOMY.challengeMaxStrikes - state.strikesLeft))}
              </span>
            </div>
            <div className="hud-card">
              <span className="hud-label">Streak</span>
              <span className={`hud-value ${streakMult > 1 ? 'hud-value--gold' : ''}`}>
                {streakMult}×
              </span>
            </div>
          </div>

          <div className="quota-bar-wrap" aria-label={`Round ${state.challengeRound} quota progress`}>
            <div className="quota-bar-labels">
              <span>
                <strong>Round {state.challengeRound} Quota:</strong> {state.roundScore} /{' '}
                {state.roundQuota} pts
              </span>
              {state.streakCount > 0 && (
                <span>
                  Streak timer:{' '}
                  <strong>
                    {Math.max(0, DEFAULT_ECONOMY.challengeStreakWindow - state.shiftsSinceLastClaim)}
                  </strong>{' '}
                  shifts
                </span>
              )}
            </div>
            <div className="quota-track">
              <div className="quota-fill" style={{ width: `${quotaPct}%` }} />
            </div>
          </div>
        </section>
      ) : (
        <section
          className={`hud-strip ${state.mode === 'daily' ? '' : 'hud-strip--two'}`}
          aria-label="Game status"
        >
          <div className="hud-card">
            <span className="hud-label">Score</span>
            <span
              className={`hud-value ${state.score < 0 ? 'hud-value--shifts' : ''} ${
                scoreBump ? `hud-value--bump-${scoreBump}` : ''
              }`}
            >
              {state.score}
            </span>
          </div>
          <button
            type="button"
            className="hud-card hud-card--interactive"
            onClick={() => setHistoryOpen(true)}
            aria-label={`View saved words (${state.stats.totalWordsFound})`}
          >
            <span className="hud-label">Words</span>
            <span className="hud-value hud-value--insight">{state.stats.totalWordsFound}</span>
          </button>
          {state.mode === 'daily' && (
            <div className="hud-card">
              <span className="hud-label">Shifts Left</span>
              <span className="hud-value hud-value--shifts">{dailyShiftsLeft}</span>
            </div>
          )}
        </section>
      )}

      {/* Challenge Run Over Banner */}
      {state.mode === 'challenge' && state.challengeOver && (
        <section className="phase-complete-card phase-complete-card--danger" aria-label="Challenge run over">
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>
              Run Over! — {state.score} pts (Round {state.challengeRound})
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              {state.challengeEndReason === 'strikes'
                ? `All ${DEFAULT_ECONOMY.challengeMaxStrikes} strikes used.`
                : 'Missed the final clutch word for the quota.'}{' '}
              {state.stats.totalWordsFound} words · {state.stats.fusesDefused} fuses defused.
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-warm"
              onClick={() => handleStartNewGame('challenge', state.gridSize, state.minMatchLength)}
            >
              Play Again
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => void handleSwitchMode('solo')}
            >
              Endless
            </button>
          </div>
        </section>
      )}

      {/* Challenge Clutch Warning */}
      {isClutch && (
        <section className="phase-complete-card phase-complete-card--danger" aria-label="Final clutch warning">
          <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>
            Out of shifts! Need <strong>{state.roundQuota - state.roundScore} pts</strong> — claim a
            word on the board to survive!
          </div>
        </section>
      )}

      {/* Daily Final Sweep Banner (only while valid words remain on the board) */}
      {isDailyFinalSweep && (
        <section className="phase-complete-card" aria-label="Daily final sweep">
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>
              Last shift played — Final Sweep!
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
              No more shifts left, but valid words remain on the grid. Claim them before finishing.
            </div>
          </div>
          <button
            type="button"
            className="btn-primary"
            onClick={() => setDailyFinishedEarly(true)}
          >
            Finish &amp; Share
          </button>
        </section>
      )}

      {/* Daily Complete Share Card (shown once no words remain or player finishes early) */}
      {isDailyDone && (
        <section className="daily-share-card" aria-label="Daily challenge summary">
          <div className="daily-share-top">
            <div>
              <div className="daily-rank-line">
                <span aria-hidden="true">{getDailyRank(state.score).emoji}</span>
                <strong>Daily Complete</strong>
                <span className="daily-rank-score">{state.score} pts</span>
              </div>
              <div className="daily-share-sub">
                Board locked — share your result or come back tomorrow!
              </div>
            </div>
            <pre className="daily-mosaic-preview" aria-label="Spoiler-free emoji mosaic preview">
              {buildDailyEmojiMosaic(state.savedWords)}
            </pre>
          </div>
          <div className="daily-share-actions">
            <button
              type="button"
              className={`btn-share-daily ${shareCopied ? 'btn-share-daily--copied' : ''}`}
              onClick={handleShareDaily}
            >
              {shareCopied ? '✓ Card Ready to Paste!' : '✨ Share Daily Card'}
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
          <BoardGrid
            board={activeBoard}
            goldTiles={activeGold}
            fuseTiles={activeFuse}
            gridSize={state.gridSize}
            flashingCoords={flashingCoords}
            freshCoords={freshCoords}
            shakingCoord={shakingCoord}
            boardShaking={boardShaking}
            flashVariant={flashVariant}
            shiftAnim={shiftAnim}
            floatingPopup={floatingPopup}
            shiftsDisabled={
              animating ||
              (state.mode === 'daily' && state.dailyComplete) ||
              (state.mode === 'challenge' && (state.challengeOver || state.roundShiftsLeft <= 0))
            }
            tilesDisabled={
              animating || isDailyDone || (state.mode === 'challenge' && state.challengeOver)
            }
            onShift={handleShift}
            onClaimAt={(coord) => void handleClaimAt(coord)}
            onBoardTripleTap={state.mode === 'daily' ? handleReplayDaily : undefined}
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
                <span className="action-hint">
                  Swipe to shift · tap <strong>first letter</strong> to claim
                </span>
              )}
            </div>

            {state.undoStack.length > 0 && !animating && !state.challengeOver && !state.dailyComplete && (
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

          <div className="mobile-probes-wrap">
            <SavedWordsList
              words={state.savedWords}
              maxVisible={18}
              onViewAll={() => setHistoryOpen(true)}
            />
          </div>
        </div>

        <aside className="side-column" aria-label="Saved words collection">
          <SavedWordsList
            words={state.savedWords}
            maxVisible={40}
            onViewAll={() => setHistoryOpen(true)}
          />
        </aside>
      </main>

      {menuOpen && (
        <MenuSheet
          state={state}
          todayKey={todayKey}
          dailyCompletedToday={records.dailiesCompleted.includes(todayKey)}
          onSwitchMode={(m) => void handleSwitchMode(m)}
          onStartNewGame={handleStartNewGame}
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
