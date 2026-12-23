import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from 'react';
import { Player, Piece, Point, GameState, ROCK } from './types';
import { PIECES_TEMPLATE, PLAYER_COLORS } from './constants';
import {
  rotatePiece, flipPiece, normalizeShape, isValidMove, applyMove, advanceTurn, keepTurn, isFreePiece, applyFreeMove, canPlayerMove, findAllValidMoves, createInitialState, finishGame,
  getAnchors, hasPlaced, opponentOf, clampOrigin, originAround, pivotOf, ownedCells, isInCore, withScores,
  explainInvalid, moveGain, bridgedSquares, analyzeTurnMoves, enclosureThreats, placePiece,
  removablePieces, removePieceToContinue,
} from './utils/gameLogic';
import { AIDifficulty, AIProfile, AI_PROFILES } from './utils/aiLogic';
import { requestAIMove } from './utils/aiClient';
import {
  sfx, isMuted, setMuted, isMusicMuted, setMusicMuted, isHapticsEnabled, setHapticsEnabled,
  initAudioOnGesture, suspendAudioForBackground, resumeAudioFromBackground,
} from './utils/sound';
import {
  Mode, Prefs, SavedGame, GameRecord, loadGame, saveGame, loadPrefs, savePrefs, loadStats, recordResult,
  loadProgress, recordGame, RecordOutcome, startDailyTry,
  markPuzzleSolved, completeTutorialLevel, loadSeenMechanics, markMechanicsSeen,
  clearOnlineGame, loadOnlineGame, ONLINE_SAVE_KEY, parseOnlineGame, saveOnlineGame,
} from './utils/storage';
import { dailyChallenge, dailyFirstPlayer, dateKey, currentStreak } from './utils/daily';
import { themeById, skinById } from './utils/cosmetics';
import { publicUrl, onAppLinkOpen, onAppStateChange, shareOrCopy } from './utils/native';
import {
  isNotificationsSupported, notificationsEnabled, syncNotificationState,
  setNotificationsEnabled, maybePromptNotifications, refreshNotifications, NotificationContext,
} from './utils/notifications';
import { kvGet, kvSet } from './utils/kv';
import { frameAt } from './utils/review';
import { isRatedMode, recordRated, ratingTier } from './utils/rating';
import ReplayBar from './components/ReplayBar';
import { clearPendingResult, flushPendingResult, savePendingResult } from './utils/pendingResult';
import ScoreCard from './components/ScoreCard';
import { CoreBar, LevelStrip } from './components/HudStrips';
import { WarnIcon } from './components/UiIcons';
import { Icon, MiniBtn, Svg } from './components/GameControls';
import { cellName, dailyMovesRow, invalidText } from './utils/gameText';
import ContinueOffer, { ContinueKind } from './components/ContinueOffer';
import { LESSONS, Lesson, lessonState, applyLessonMove, targetCells, matchesTarget, targetOrigin, onTarget } from './utils/lessons';
import CoachPointer from './components/CoachPointer';
import { PUZZLES, puzzleMovesMade } from './utils/puzzles';
import HintShop from './components/HintShop';
import { hintBalance, spendHint, addHints, recordWinForHint, WINS_PER_HINT } from './utils/hints';
import {
  BOOSTERS, HINT_ICON_IMAGE, BoosterId, BoosterInventory, loadBoosters, spendBooster, awardBoosters,
  leastHeldBooster, formatBoosterGrant, makePocketPiece, makeBridgePiece, canSpinToday, boosterUnlocked,
} from './utils/boosters';
import SpinWheelModal from './components/SpinWheelModal';
import { LivesSnapshot, livesState, spendLife, grantLife, grantUnlimited } from './utils/lives';
import LivesModal from './components/LivesModal';
import BoosterShop from './components/BoosterShop';
import { GameCenterPlayer, initGameCenter, reportGameCenterAchievements, submitGameCenterScores } from './utils/gameCenter';
import { identifyRevenueCatUser, initRevenueCat } from './utils/revenuecat';
import { DAILY_TRIES, dailyShareText, dailyStatus } from './utils/weekly';
import { achievementTitle, achievementReward, totalStars as sumStars } from './utils/achievements';
import { coinBalance, addCoins, spendCoins, continuePrice, levelWinCoins, MAX_CONTINUES, CONTINUE_SECONDS, DAILY_WIN_COINS } from './utils/coins';
import {
  applyCombo, applyShockwave, applySwap, blastArea, blastTargets, bestShockwave, boosterValue, canBlast,
  isCombo, swapChoices, swingOf, isBonusPiece, COMBO_BOOSTERS,
} from './utils/boosterPower';
import { PreLevelPick, PRE_LEVEL, preLevelCost, validPicks } from './utils/preLevel';
import { clearLevelFails, giftPieces, levelFails, levelHelp, recordLevelFail } from './utils/levelHelp';
import { canStillSucceed, closenessOf, pointsStillReachable, undoTarget, winningRemovals } from './utils/continues';
import { getLevel, quickHand, makeQuickBoard, goalMet, goalStatusFor, levelStars, costsLifeOnFinish, levelCostsLife, FREE_WORLDS, LEVEL_COUNT, WORLDS } from './utils/levels';
import { rivalAvatar } from './utils/ladder';
import LevelIntro from './components/LevelIntro';
import DevLevels from './components/DevLevels';
import ProfilePage, { ProfileSection } from './components/ProfilePage';
import WeeklyBoard from './components/WeeklyBoard';
import { connect, Link, LinkHandle, LinkSnapshot, joinCodeFromUrl, parseLinkSnapshot } from './utils/online';
import { NetMessage, applyRemoteMove } from './utils/netProtocol';
import Board, { BoardEffect, applyTouchLift, cellFromPoint, TOUCH_LIFT } from './components/Board';
import PieceTray, { PieceGlyph } from './components/PieceTray';
import { LevelUpAnim } from './components/LevelMap';
import RulesModal from './components/RulesModal';
import Landing, { HomeTab, OnlineLobby, modeLabel, recordText } from './components/Landing';
import Summary from './components/Summary';
import SettingsModal from './components/SettingsModal';
import PauseModal from './components/PauseModal';
import MechanicIntroModal, { MechanicId, isBoosterIntro } from './components/MechanicIntroModal';
import SplashLoader from './components/SplashLoader';

// On touch screens the finger hides whatever is under it, so a dragged piece is held this far above it
// The AI waits at least this long so its move doesn't appear instantly
const AI_MIN_DELAY = 520;




// How long the board stays in view after the last piece before the results appear
const FINALE_MS = 2900;
// Unlimited lives for clearing a boss level
const BOSS_UNLIMITED_MS = 30 * 60 * 1000;






// dropped: mid-game, the link went quiet and is being restored (a phone call, a locked phone, a lost signal)
// Tells this window's saved online game from one another window is playing
const TAB_ID = Math.random().toString(36).slice(2);

type OnlineState = { status: OnlineLobby['status']; role?: 'host' | 'guest'; code?: string; error?: string; dropped?: boolean };

// A room code in the URL (?join=ABCDE) opens the online lobby with it filled in
function takeJoinCode(): string {
  try {
    const params = new URLSearchParams(location.search);
    const code = joinCodeFromUrl(location.href);
    if (params.has('join')) {
      params.delete('join');
      const rest = params.toString();
      history.replaceState(null, '', `${location.pathname}${rest ? `?${rest}` : ''}${location.hash}`);
    }
    return code;
  } catch {
    return '';
  }
}

// Dev-only shortcut: ?level=46 opens that level's intro card directly for playtesting
function takeDevLevel(): number | null {
  if (!import.meta.env.DEV) return null;
  try {
    const raw = new URLSearchParams(location.search).get('level');
    if (!raw) return null;
    const n = Number(raw);
    return Number.isInteger(n) && n >= 1 && n <= LEVEL_COUNT ? n - 1 : null;
  } catch {
    return null;
  }
}

const showHintsPref = (p: Prefs) => p.showHints;

const App: React.FC = () => {
  const [initialJoinCode] = useState(takeJoinCode);
  const [prefs, setPrefs] = useState<Prefs>(() => {
    const p = loadPrefs();
    return initialJoinCode ? { ...p, mode: 'Online' } : p;
  });
  const [stats, setStats] = useState(loadStats);
  const [saved, setSaved] = useState<SavedGame | null>(loadGame);
  const [view, setView] = useState<'landing' | 'game'>('landing');
  const [showSplash, setShowSplash] = useState(true);
  const handleSplashDone = useCallback(() => setShowSplash(false), []);
  const [showRules, setShowRules] = useState(false);
  const [mechanicIntro, setMechanicIntro] = useState<MechanicId[]>([]);
  const [showPause, setShowPause] = useState(false);
  // Which menu tab is showing (invite links open straight to Quick Match)
  const [homeTab, setHomeTab] = useState<HomeTab>(() => (initialJoinCode ? 'quick' : 'home'));
  const [profileSection, setProfileSection] = useState<ProfileSection>('style');
  const [rivalPulseKey, setRivalPulseKey] = useState(0);
  // The level whose intro card is open
  const [introLevel, setIntroLevel] = useState<number | null>(takeDevLevel);
  const [showSettings, setShowSettings] = useState(false);
  const [progress, setProgress] = useState(loadProgress);
  // Today's challenge; refreshed whenever the menu is shown so a new day brings a new board
  const [daily, setDaily] = useState(() => dailyChallenge());
  const [muted, setMutedState] = useState(isMuted());
  const [musicMuted, setMusicMutedState] = useState(isMusicMuted());
  const [hapticsOn, setHapticsOnState] = useState(isHapticsEnabled());
  const toggleHaptics = useCallback(() => {
    setHapticsOnState(prev => {
      const next = !prev;
      setHapticsEnabled(next);
      return next;
    });
  }, []);
  useEffect(() => initAudioOnGesture(), []);
  // A level the app was closed on during its continue offer still counts as played
  useEffect(() => {
    const flushed = flushPendingResult();
    if (!flushed) return;
    setStats(flushed.stats);
    setProgress(flushed.outcome.progress);
    setHints(hintBalance());
    setBoosters(loadBoosters());
  }, []);

  // Settings of the game on screen (the menu selection can differ while a game is paused)
  const [mode, setMode] = useState<Mode>(prefs.mode);
  const [lesson, setLesson] = useState<number | null>(null);
  const [ladderRung, setLadderRung] = useState(0);
  const [levelUpAnim, setLevelUpAnim] = useState<LevelUpAnim | null>(null);
  const [dailyKey, setDailyKey] = useState<string | null>(null);
  // End of game: what it unlocked and whether the summary is hidden to see the board
  const [outcome, setOutcome] = useState<RecordOutcome | null>(null);
  const [peek, setPeek] = useState(false);
  // Moves shown while replaying a finished game, or null when not replaying
  const [replayAt, setReplayAt] = useState<number | null>(null);
  // Continue after a loss: the offer on screen, the options already used this try, and picking a piece to remove
  const [continueOffer, setContinueOffer] = useState(false);
  const [continuesUsed, setContinuesUsed] = useState<ContinueKind[]>([]);
  const [removeMode, setRemoveMode] = useState(false);
  // A life the continue offer took up front, given back if the player keeps playing
  const lifeHeldRef = useRef(false);
  // Turns the rival skips (the Rival Naps pre-level pick)
  const rivalSkipRef = useRef(0);
  // Quick Match against the AI: the rating after the game and the change it made
  const [ratingResult, setRatingResult] = useState<{ rating: number; delta: number } | null>(null);
  // A short pause after the last piece lands, so it can be seen before the results cover the board
  const [finale, setFinale] = useState(false);
  const finaleSoundRef = useRef<boolean | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [invalidShake, setInvalidShake] = useState(0);
  const [lessonDone, setLessonDone] = useState(false);
  // Lessons run either the tutorial or a puzzle
  const [track, setTrack] = useState<'tutorial' | 'puzzles'>('tutorial');
  const [hints, setHints] = useState(hintBalance);
  const [boosters, setBoosters] = useState<BoosterInventory>(loadBoosters);
  const [coins, setCoins] = useState(coinBalance);
  // What the shop opens on when a booster or continue can't be paid for
  const [shopFocus, setShopFocus] = useState<BoosterId | 'coins' | undefined>(undefined);
  const openShop = (focus?: BoosterId | 'coins') => { setShopFocus(focus); setShowBoosterShop(true); };
  const [usedBoosters, setUsedBoosters] = useState<BoosterId[]>([]);
  const [hammerMode, setHammerMode] = useState(false);
  // Shockwave aim: the top-left of the 2×2 the next tap fires at
  const [blastAim, setBlastAim] = useState<Point | null>(null);
  // Swap: the next tap on a tray piece trades it
  const [swapMode, setSwapMode] = useState(false);
  // Swap: the rival piece chosen to take, and whether the picker is open
  const [swapTarget, setSwapTarget] = useState<string | null>(null);
  const [swapPicker, setSwapPicker] = useState(false);
  // You have no move but hold a Wild Square or Core Bridge: asked before your turn is skipped
  const [stuckOffer, setStuckOffer] = useState(false);
  const stuckDeclinedRef = useRef(false);
  // Boosters used since your last move; two different ones make a combo
  const [turnBoosters, setTurnBoosters] = useState<BoosterId[]>([]);
  const [pendingBooster, setPendingBooster] = useState<BoosterId | null>(null);
  const [pendingHint, setPendingHint] = useState(false);
  const [boosterReward, setBoosterReward] = useState<string | null>(null);
  const [showSpin, setShowSpin] = useState(false);
  const [canSpin, setCanSpin] = useState(() => canSpinToday());
  const [lives, setLives] = useState<LivesSnapshot>(() => livesState());
  const [showLives, setShowLives] = useState(false);
  const [showBoosterShop, setShowBoosterShop] = useState(false);
  const [showShop, setShowShop] = useState(false);
  const [showWeekly, setShowWeekly] = useState(false);
  const [appActive, setAppActive] = useState(true);
  // Monotonic game generation ID to drop stale worker results and re-trigger rivalFirst rematches
  const gameIdRef = useRef(0);
  const [gameId, setGameId] = useState(0);
  const submittedTurnRef = useRef<number | null>(null);
  const [headStartBusy, setHeadStartBusy] = useState(false);
  const [aiTipSeen, setAiTipSeen] = useState(() => kvGet('polybound-ai-tip-seen') === '1');
  const aiTipShownThisTurnRef = useRef(false);
  const [gcPlayer, setGcPlayer] = useState<GameCenterPlayer | null>(null);
  const [notifsOn, setNotifsOn] = useState(() => isNotificationsSupported() && notificationsEnabled());
  const [notifsDenied, setNotifsDenied] = useState(false);
  const notifContextRef = useRef<NotificationContext>({
    ladderLevel: progress.ladder,
    dailyStreak: currentStreak(progress.dailyWins),
  });
  notifContextRef.current = {
    ladderLevel: progress.ladder,
    dailyStreak: currentStreak(progress.dailyWins),
  };

  // Configure RevenueCat straight away, then authenticate Game Center (iOS). Game Center sign-in can
  // wait on the player or never report back, so the shop must not depend on it; once a player signs
  // in, their Game Center ID becomes the RevenueCat app user ID.
  useEffect(() => {
    let active = true;
    const revenueCat = initRevenueCat();
    initGameCenter().then(async player => {
      if (!active) return;
      setGcPlayer(player);
      if (player && await revenueCat) await identifyRevenueCatUser(player.playerId);
    });
    if (isNotificationsSupported()) {
      void syncNotificationState(notifContextRef.current).then(status => {
        if (!active) return;
        setNotifsOn(status.enabled);
        setNotifsDenied(status.denied);
      });
    }
    return () => { active = false; };
  }, []);
  // Wake once when the next life regenerates (or unlimited expires) instead of re-rendering App every second;
  // visible MM:SS countdowns tick locally inside LiveLifeTimer.
  useEffect(() => {
    if (view !== 'landing' || !appActive) return;
    const waitMs = lives.unlimited ? lives.unlimitedMs : lives.full ? 0 : lives.msToNext;
    if (waitMs <= 0) return;
    const id = window.setTimeout(() => setLives(livesState()), Math.min(waitMs + 50, 2_147_483_647));
    return () => clearTimeout(id);
  }, [lives.full, lives.unlimited, lives.unlimitedMs, lives.msToNext, view, appActive]);
  // Native Capacitor + Web visibility lifecycle: pause audio/clocks/saves on background, recover on resume
  useEffect(() => onAppStateChange(active => {
    setAppActive(active);
    if (!active) {
      persistRef.current();
      suspendAudioForBackground();
      void refreshNotifications(notifContextRef.current);
    } else {
      resumeAudioFromBackground();
      setLives(livesState());
      if (isNotificationsSupported()) {
        void syncNotificationState(notifContextRef.current).then(status => {
          setNotifsOn(status.enabled);
          setNotifsDenied(status.denied);
        });
      }
    }
  }), []);
  // The in-app "Reduce motion" setting works through a class on <html>; the CSS also follows the device setting
  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', prefs.reduceMotion);
  }, [prefs.reduceMotion]);
  const [hintBusy, setHintBusy] = useState(false);
  const [online, setOnline] = useState<OnlineState>({ status: 'idle' });
  const [joinCode, setJoinCode] = useState(initialJoinCode);
  const [rematchAsked, setRematchAsked] = useState(false);
  const linkRef = useRef<Link | null>(null);
  const linkHandleRef = useRef<LinkHandle | null>(null);

  const [gameState, setGameState] = useState<GameState>(() => createInitialState(null));
  const [undoStack, setUndoStack] = useState<GameState[]>([]);
  const [puzzleCopied, setPuzzleCopied] = useState(false);
  const [selectedPiece, setSelectedPiece] = useState<Piece | null>(null);
  const [hoverCell, setHoverCell] = useState<Point | null>(null);
  // Pivot square of a piece set down on the board and awaiting confirmation
  const [placement, setPlacement] = useState<Point | null>(null);
  const [trayDragPiece, setTrayDragPiece] = useState<Piece | null>(null);
  const trayDragGhostRef = useRef<HTMLDivElement>(null);
  const boardSvgRef = useRef<SVGSVGElement>(null);
  // The board takes whatever height is left once the bars and tray are laid out
  const boardAreaRef = useRef<HTMLDivElement>(null);
  const [boardSize, setBoardSize] = useState(0);
  const [trayBudget, setTrayBudget] = useState(0);
  const suppressTrayClickUntil = useRef(0);
  const [isAIThinking, setIsAIThinking] = useState(false);
  const [toast, setToast] = useState<{ text: string; key: number } | null>(null);
  const [callout, setCallout] = useState<{ title: string; subtitle?: string; accent: [string, string, string]; key: number } | null>(null);
  const [rivalReaction, setRivalReaction] = useState<{ text: string; key: number } | null>(null);
  const [confirmResign, setConfirmResign] = useState(false);
  const [effects, setEffects] = useState<BoardEffect[]>([]);
  const effectKey = useRef(0);
  const [announcement, setAnnouncement] = useState('');

  const stateRef = useRef(gameState);
  stateRef.current = gameState;
  // Last state the feedback effect has seen; loading a state directly sets this so nothing is replayed
  const prevRef = useRef(gameState);

  const inLesson = lesson !== null;
  const trackList: Lesson[] = track === 'puzzles' ? PUZZLES : LESSONS;
  const puzzle = track === 'puzzles' && lesson !== null ? PUZZLES[lesson] : null;
  // A puzzle whose moves are used up without reaching the goal
  const puzzleFailed = !!puzzle && !lessonDone && puzzleMovesMade(gameState) >= puzzle.moves;
  const isOnline = !inLesson && mode === 'Online';
  const vsAI = !inLesson && (mode === 'Easy' || mode === 'Medium' || mode === 'Hard' || mode === 'Ladder' || mode === 'Daily');
  const level = mode === 'Ladder' ? getLevel(ladderRung) : null;
  const rival = level ? level.rival : mode === 'Daily' && dailyKey ? dailyChallenge(dailyKey).rival : null;
  // A level that keeps beating you eases off (see utils/levelHelp.ts)
  const help = useMemo(() => (level ? levelHelp(levelFails(level.index)) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ladderRung, gameId, mode]);
  const aiProfile: AIProfile = level
    ? (help && (help.easing > 0 || help.lookaheadScale < 1)
      ? { ...level.profile, noise: level.profile.noise + help.easing, lookahead: Math.floor(level.profile.lookahead * help.lookaheadScale) }
      : level.profile)
    : rival ? rival.profile : AI_PROFILES[(mode as AIDifficulty)] ?? AI_PROFILES.Medium;
  // Where you stand on the level's goal (and its stars)
  const goalStatusOf = goalStatusFor;
  const goalStatus = goalStatusOf(gameState);
  const levelResultFor = (gs: GameState) => {
    const st = goalStatusOf(gs);
    const met = level ? goalMet(level.goal, st) : true;
    return { goalMet: met, stars: level ? levelStars(level, gs.winner === 1, met, st.margin) : 0 };
  };
  // While a continue is on offer the level isn't over yet
  const levelResult = level && gameState.gameOver && !continueOffer ? levelResultFor(gameState) : null;
  // The player at this screen, or null in pass-and-play where both players share it
  const localPlayer: Player | null = inLesson || vsAI ? 1 : isOnline ? (online.role === 'guest' ? 2 : 1) : null;
  const isAITurn = vsAI && gameState.currentPlayer === 2 && !gameState.gameOver && !headStartBusy;
  const isRemoteTurn = isOnline && gameState.currentPlayer !== localPlayer && !gameState.gameOver;
  const humanCanAct = view === 'game' && !gameState.gameOver && !isAITurn && !headStartBusy && !isRemoteTurn &&
    !(inLesson && lessonDone) && !puzzleFailed && !(isOnline && online.status !== 'playing');
  const linkDropped = isOnline && online.status === 'playing' && !!online.dropped && !gameState.gameOver;
  // Blips that mend within a moment don't get a screen of their own
  const [reconnecting, setReconnecting] = useState(false);
  useEffect(() => {
    if (!linkDropped) { setReconnecting(false); return; }
    const timer = window.setTimeout(() => setReconnecting(true), 1500);
    return () => window.clearTimeout(timer);
  }, [linkDropped]);
  const currentPieces = gameState.currentPlayer === 1 ? gameState.player1Pieces : gameState.player2Pieces;
  const isFirstMove = !hasPlaced(gameState.placedHistory, gameState.currentPlayer, gameState.board);

  const quickMatchName = (m: Mode): string => {
    if (m === 'Easy') return 'Pip';
    if (m === 'Medium') return 'Bastion';
    if (m === 'Hard') return 'Oracle';
    return `AI · ${m}`;
  };

  const playerName = (p: Player) => {
    if (inLesson) return p === 1 ? 'You' : 'Cobalt';
    if (vsAI) return p === 1 ? 'You' : rival ? rival.name : quickMatchName(mode);
    if (isOnline) return p === localPlayer ? 'You' : 'Opponent';
    return PLAYER_COLORS[p].name;
  };
  const has = (p: Player) => (playerName(p) === 'You' ? 'have' : 'has');

  const updatePrefs = useCallback((patch: Partial<Prefs>) => {
    setPrefs(prev => {
      const next = { ...prev, ...patch };
      savePrefs(next);
      return next;
    });
  }, []);
  const showHints = prefs.showHints;
  const toggleHints = useCallback(() => updatePrefs({ showHints: !prefs.showHints }), [prefs.showHints, updatePrefs]);

  // Centre the piece on the staged square (or the pointer) and keep it inside the board
  const pivot = placement ?? hoverCell;
  // Lesson shadow: where the held piece is meant to go, and whether it's turned to match
  const guide = lesson !== null && !lessonDone ? trackList[lesson].guide : undefined;
  const guideTarget = useMemo(() => targetCells(guide, selectedPiece?.id), [guide, selectedPiece?.id]);
  const guideMatch = !!(guideTarget && selectedPiece && matchesTarget(selectedPiece.shape, guideTarget));
  const previewOrigin = useMemo<Point | null>(() => {
    if (!selectedPiece || !pivot) return null;
    const origin = originAround(selectedPiece.shape, pivot, gameState.board.length);
    // In a strict lesson a matching piece held next to its shadow snaps onto it
    if (guide?.strict && guideTarget && guideMatch) {
      const t = targetOrigin(guideTarget);
      if (Math.abs(origin.x - t.x) <= 1 && Math.abs(origin.y - t.y) <= 1) return t;
    }
    return origin;
  }, [selectedPiece, pivot, gameState.board.length, guide, guideTarget, guideMatch]);
  const guideOn = !!(guideTarget && selectedPiece && previewOrigin && onTarget(selectedPiece.shape, previewOrigin, guideTarget));

  const bridged = useMemo(() => bridgedSquares(gameState.placedHistory, gameState.board), [gameState.placedHistory, gameState.board]);

  // The opponent's last three placements, oldest first (lesson setup pieces don't count)
  // Continue by removing a piece: only the rival's pieces whose removal opens a move for you light up
  const helpfulRemovals = useMemo(
    () => {
      if (!removeMode) return null;
      const ok = new Set(winningRemovals(gameState, level?.goal ?? null));
      return removablePieces(gameState, 1).filter(p => ok.has(p.instanceId));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [removeMode, gameState, ladderRung]
  );
  const replayFrame = useMemo(
    () => (replayAt !== null && gameState.gameOver ? frameAt(gameState, replayAt) : null),
    [replayAt, gameState]
  );
  const recentMoves = useMemo(() => {
    const them = opponentOf(localPlayer ?? gameState.currentPlayer);
    return gameState.placedHistory.filter(p => p.playerId === them && !p.instanceId.startsWith('lesson-')).slice(-3);
  }, [gameState.placedHistory, gameState.currentPlayer, gameState.gameOver, localPlayer]);

  // Single-pass legal-move analysis: playable pieces + early-exiting low-move count (<= 3)
  const turnAnalysis = useMemo(() => {
    if (view !== 'game' || gameState.gameOver) return null;
    return analyzeTurnMoves(gameState.board, currentPieces, gameState.currentPlayer, gameState.placedHistory);
  }, [view, gameState.board, currentPieces, gameState.currentPlayer, gameState.gameOver, gameState.placedHistory]);

  const movesLeft = humanCanAct && !inLesson && !isFirstMove && turnAnalysis ? turnAnalysis.movesLeft : null;
  const playable = turnAnalysis ? turnAnalysis.playableIds : null;

  // The low-moves warning flashes once per turn and fades away so it never sits over the board
  const [movesWarning, setMovesWarning] = useState<number | null>(null);
  const placedCount = gameState.placedHistory.length;
  useEffect(() => {
    if (movesLeft === null || movesLeft <= 0 || movesLeft > 3 || gameState.gameOver) { setMovesWarning(null); return; }
    setMovesWarning(movesLeft);
    const t = setTimeout(() => setMovesWarning(null), 2200);
    return () => clearTimeout(t);
  }, [movesLeft, placedCount, gameState.gameOver]);

  const fitsBoard = !!(selectedPiece && previewOrigin && humanCanAct &&
    isValidMove(selectedPiece.shape, previewOrigin, gameState.currentPlayer, gameState.board, isFirstMove, bridged));
  // A strict lesson only takes the shadow spot
  const offShadow = fitsBoard && !!guide?.strict && !guideOn;
  const currentMoveIsValid = fitsBoard && !offShadow;


  // Why the preview doesn't fit, or what it would score if it does
  const invalidReason = useMemo(() => {
    if (!selectedPiece || !previewOrigin || !humanCanAct || currentMoveIsValid || offShadow) return null;
    return explainInvalid(selectedPiece.shape, previewOrigin, gameState.currentPlayer, gameState.board, isFirstMove, bridged);
  }, [selectedPiece, previewOrigin, humanCanAct, currentMoveIsValid, offShadow, gameState.currentPlayer, gameState.board, isFirstMove, bridged]);
  // Lesson coaching: which step of pick, turn, drop and confirm the player is on
  const coachStep: 'pick' | 'turn' | 'place' | 'confirm' | null = !guide || !humanCanAct ? null
    : !selectedPiece ? (guide.coach ? 'pick' : null)
    : !guideTarget ? null
    : !guideMatch ? 'turn'
    : guideOn && placement && currentMoveIsValid ? 'confirm'
    : 'place';
  const suggestedId = guide?.coach ? gameState.player1Pieces.find(p => guide.targets[p.id])?.id : undefined;
  const coachText = {
    pick: 'Pick a piece',
    turn: 'Turn it to match the shadow',
    place: offShadow ? 'Line it up with the shadow' : 'Drop it on the shadow',
    confirm: 'Perfect fit! Tap Confirm',
  };
  // What each step means, shown in the lesson panel while coaching
  const coachDetail = {
    pick: 'Your first piece must touch your home row at the bottom. The diamonds mark every square it can use, and the shadow shows one spot. Tap a piece below to pick it up.',
    turn: "It's turned the wrong way for its shadow. Tap Rotate to turn it a quarter turn, or just tap the piece again. Flip mirrors it.",
    place: offShadow ? 'Close! Slide it so it covers the shadow exactly.' : 'Now drag the piece onto the shadow, or simply tap the shadow.',
    confirm: "Perfect fit! Tap Confirm to lock it in. Changed your mind? Drag it somewhere else, or tap ✕ to put it back.",
  };
  const guideStatus = coachStep && (guide?.coach || coachStep === 'turn') ? coachText[coachStep] : null;
  // The shadow, once a piece is in hand (or, while coaching, the suggested piece's before that)
  const shadowCells = !guide || !humanCanAct ? null
    : selectedPiece ? (placement && guideOn ? null : guideTarget)
    : targetCells(guide, suggestedId);
  const shadowLabel = coachStep === 'pick' ? 'GOES HERE' : coachStep === 'turn' ? 'TURN TO FIT' : guide?.coach ? 'DROP HERE' : 'TRY HERE';
  const shadowKey = shadowCells?.map(c => `${c.x},${c.y}`).join('|') ?? '';
  // Stable between renders so the memoised board doesn't redraw for nothing
  const boardGuide = useMemo(
    () => (shadowKey ? { cells: shadowKey.split('|').map(k => { const [x, y] = k.split(',').map(Number); return { x, y }; }), label: shadowLabel } : null),
    [shadowKey, shadowLabel]
  );

  const previewGain = useMemo(
    () => (currentMoveIsValid && selectedPiece && previewOrigin ? moveGain(gameState, selectedPiece, previewOrigin) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentMoveIsValid, selectedPiece, previewOrigin, gameState.board, gameState.currentPlayer]
  );
  const threats = useMemo(
    () => (showHintsPref(prefs) && view === 'game' && !gameState.gameOver
      ? enclosureThreats(gameState.board, gameState.placedHistory, gameState.surrounded) : null),
    [prefs, view, gameState.board, gameState.placedHistory, gameState.surrounded, gameState.gameOver]
  );

  const anchors = useMemo(
    () => (humanCanAct ? getAnchors(gameState.currentPlayer, gameState.board, gameState.placedHistory) : null),
    [humanCanAct, gameState.currentPlayer, gameState.board, gameState.placedHistory]
  );

  const showToast = useCallback((text: string) => {
    setToast({ text, key: Date.now() });
    setAnnouncement(text);
  }, []);

  // In the iOS app, an invite link opens the online lobby with its code filled in. Mid-game it
  // only fills the code in, so a tapped link never throws away a game in progress.
  const inGameRef = useRef(false);
  inGameRef.current = view === 'game' || online.status !== 'idle';
  useEffect(() => onAppLinkOpen(url => {
    const code = joinCodeFromUrl(url);
    if (!code) return;
    setJoinCode(code);
    if (inGameRef.current) {
      showToast(`Leave this game to join room ${code}`);
      return;
    }
    setPrefs(p => ({ ...p, mode: 'Online' }));
    setHomeTab('quick');
  }), [showToast]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const showCallout = useCallback((title: string, subtitle?: string, accent: [string, string, string] = ['#fff071', '#ff9d00', '#a85200']) => {
    setCallout({ title, subtitle, accent, key: ++effectKey.current });
  }, []);
  useEffect(() => {
    if (!callout) return;
    const t = window.setTimeout(() => setCallout(null), 1600);
    return () => clearTimeout(t);
  }, [callout]);

  const triggerRivalReaction = useCallback((lines: string[]) => {
    if (!lines.length) return;
    const text = lines[Math.floor(Math.random() * lines.length)];
    setRivalReaction({ text, key: ++effectKey.current });
  }, []);
  useEffect(() => {
    if (!rivalReaction) return;
    const t = window.setTimeout(() => setRivalReaction(null), 1900);
    return () => clearTimeout(t);
  }, [rivalReaction]);

  const endFinale = useCallback(() => {
    setFinale(false);
    if (finaleSoundRef.current !== null) sfx.gameOver(finaleSoundRef.current);
    finaleSoundRef.current = null;
  }, []);
  useEffect(() => {
    if (!finale) return;
    // Long enough for the piece to land and its points or enclosure to pop
    const t = window.setTimeout(endFinale, FINALE_MS);
    return () => clearTimeout(t);
  }, [finale, endFinale]);

  const resetUi = () => {
    setSelectedPiece(null);
    setHoverCell(null);
    setPlacement(null);
    setHammerMode(false);
    setBlastAim(null);
    setSwapMode(false);
    setSwapTarget(null);
    setSwapPicker(false);
    setStuckOffer(false);
    stuckDeclinedRef.current = false;
    setTurnBoosters([]);
    setPendingBooster(null);
    setPendingHint(false);
    setIsAIThinking(false);
    setToast(null);
    setEffects([]);
    setConfirmResign(false);
    setRematchAsked(false);
    setOutcome(null);
    setBoosterReward(null);
    setPeek(false);
    setReplayAt(null);
    setRatingResult(null);
    setContinueOffer(false);
    setContinuesUsed([]);
    setRemoveMode(false);
    lifeHeldRef.current = false;
    rivalSkipRef.current = 0;
    setFinale(false);
    finaleSoundRef.current = null;
    submittedTurnRef.current = null;
  };

  // Show a state without replaying sounds, toasts or stats for how it was reached
  const loadState = (state: GameState) => {
    prevRef.current = state;
    setGameState(state);
  };

  useLayoutEffect(() => {
    const area = boardAreaRef.current;
    if (view !== 'game' || !area) return;
    const measure = () => {
      const style = getComputedStyle(area);
      const height = area.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      setBoardSize(Math.floor(Math.min(area.clientWidth, height, 560)));
      // Any height the board can't use (it's capped by the screen width) goes to the piece tray, so its tiles
      // grow as large as they can without ever shrinking the board
      const grid = document.querySelector<HTMLElement>('[data-tray-scroll]');
      if (grid) {
        const budget = Math.floor(grid.offsetHeight + Math.max(0, height - Math.min(area.clientWidth, 560)));
        setTrayBudget(prev => (Math.abs(prev - budget) > 2 ? budget : prev));
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    return () => observer.disconnect();
  }, [view]);

  // ---- Saving the game in progress ----

  const persistRef = useRef<() => void>(() => {});
  persistRef.current = () => {
    if (view === 'game' && !inLesson && mode === 'Online') {
      // An online game is kept until it ends, so a page the phone closed in the background can pick it back up
      const link = online.status === 'playing' ? linkHandleRef.current?.snapshot() : null;
      if (stateRef.current.gameOver) clearOnlineGame(TAB_ID);
      else if (link) saveOnlineGame({ tab: TAB_ID, state: stateRef.current, link });
      return;
    }
    if (view !== 'game' || inLesson || mode === 'Online') return;
    const state = stateRef.current;
    // Nothing worth resuming until a piece is down
    const game = state.gameOver || state.placedHistory.length === 0 ? null : {
      mode, state, undo: undoStack,
      ...(mode === 'Ladder' ? { ladder: ladderRung } : {}),
      ...(mode === 'Ladder' && usedBoosters.length ? { usedBoosters } : {}),
      ...(mode === 'Daily' && dailyKey ? { daily: dailyKey } : {}),
    };
    saveGame(game);
  };
  useEffect(() => {
    persistRef.current();
  }, [view, gameState.turn, gameState.gameOver, undoStack, online.status]);
  useEffect(() => {
    // Clocks tick every second, so their latest values are saved when the page is hidden instead
    const save = () => persistRef.current();
    const onVisibility = () => document.visibilityState === 'hidden' && save();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', save);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', save);
    };
  }, []);

  // ---- Online play ----

  // farewell: tell the other player you left (not when another window of yours is taking the game over)
  const closeLink = useCallback((farewell = true) => {
    linkHandleRef.current?.close(farewell);
    linkHandleRef.current = null;
    linkRef.current = null;
  }, []);
  useEffect(() => closeLink, [closeLink]);

  // Who moves first is a coin flip, announced when the game starts
  const coinFlip = (): Player => (Math.random() < 0.5 ? 1 : 2);
  // How the first player was picked, for the toast once the new game is on screen (false: say nothing)
  const announceFirst = useRef<false | 'coin' | 'loser'>(false);
  // In a rematch the player who lost moves first; a draw goes to a coin flip
  const rematchFirst = (): Player | null => {
    const w = stateRef.current.winner;
    return stateRef.current.gameOver && (w === 1 || w === 2) ? opponentOf(w) : null;
  };

  const beginOnlineGame = (timeLimit: number | null, first: Player, size: number, pieceIds: string[], loserFirst = false) => {
    const pieces = PIECES_TEMPLATE.filter(p => pieceIds.includes(p.id));
    gameIdRef.current += 1;
    setGameId(gameIdRef.current);
    setMode('Online');
    setLesson(null);
    resetUi();
    loadState(createInitialState(timeLimit, first, [], { size, pieces: pieces.length ? pieces : PIECES_TEMPLATE }));
    announceFirst.current = loserFirst ? 'loser' : 'coin';
    setUndoStack([]);
    setOnline(o => ({ ...o, status: 'playing', error: undefined }));
    setView('game');
  };

  // Host only: start a game (or rematch) and tell the guest
  const hostStart = (timeLimit: number | null, loser: Player | null = null) => {
    const first = loser ?? coinFlip();
    const size = prefs.boardSize;
    const pieces = quickHand(prefs.handSize).map(p => p.id);
    const loserFirst = loser !== null;
    linkRef.current?.send({ t: 'start', timeLimit, first, size, pieces, ...(loserFirst ? { loserFirst } : {}) });
    beginOnlineGame(timeLimit, first, size, pieces, loserFirst);
  };

  // Network events arrive outside React, so they go through a ref that always sees the latest render
  const netRef = useRef({
    open: (_link: Link) => {},
    message: (_msg: NetMessage) => {},
    drop: () => {},
    resume: () => {},
    close: () => {},
    error: (_text: string) => {},
  });
  netRef.current = {
    open: link => {
      linkRef.current = link;
    },
    message: msg => {
      const remote = opponentOf(localPlayer ?? 1);
      switch (msg.t) {
        case 'hello':
          // The host starts once it hears from the guest (the link makes sure the start arrives)
          if (online.role === 'host' && online.status === 'hosting') hostStart(prefs.timeLimit);
          break;
        case 'start':
          if (online.role === 'guest') beginOnlineGame(msg.timeLimit, msg.first, msg.size, msg.pieces, !!msg.loserFirst);
          break;
        case 'move': {
          // After a reload a move can arrive twice; the copy is already on the board
          if (msg.turn < stateRef.current.turn) break;
          const next = applyRemoteMove(stateRef.current, msg, remote);
          if (next) setGameState(next);
          else showToast('Received a move that doesn’t fit this board');
          break;
        }
        case 'resign':
          setGameState(prev => finishGame(prev, 'resign', remote));
          break;
        case 'timeout':
          setGameState(prev => finishGame({ ...prev, timers: { ...prev.timers, [remote]: 0 } }, 'timeout', remote));
          break;
        case 'rematch':
          if (online.role === 'host' && stateRef.current.gameOver) {
            showToast('Your opponent wants a rematch');
            hostStart(stateRef.current.timeLimit, rematchFirst());
          }
          break;
      }
    },
    drop: () => {
      setOnline(o => (o.status === 'playing' ? { ...o, dropped: true } : o));
    },
    resume: () => {
      setOnline(o => (o.dropped ? { ...o, dropped: false } : o));
    },
    close: () => {
      linkRef.current = null;
      clearOnlineGame(TAB_ID);
      if (online.status === 'playing') {
        setOnline(o => ({ ...o, status: 'closed', dropped: false }));
        if (!stateRef.current.gameOver) sfx.skip();
      } else {
        setOnline({ status: 'idle', error: 'The connection closed.' });
      }
    },
    error: text => {
      if (online.status === 'playing') showToast(text);
      else {
        closeLink();
        setOnline({ status: 'idle', error: text });
      }
    },
  };

  const openLink = (role: 'host' | 'guest', code?: string, resume?: LinkSnapshot) => {
    closeLink();
    if (!resume) setOnline({ status: role === 'host' ? 'hosting' : 'joining', role });
    linkHandleRef.current = connect({
      onCode: c => setOnline(o => ({ ...o, code: c })),
      onOpen: link => netRef.current.open(link),
      onMessage: msg => netRef.current.message(msg),
      onDrop: () => netRef.current.drop(),
      onResume: () => netRef.current.resume(),
      onClose: () => netRef.current.close(),
      onError: text => netRef.current.error(text),
    }, code, resume);
  };

  // Reopened mid-game (the phone closed the page during a call, or it was reloaded): go straight back in
  const resumeOnline = (state: GameState, link: LinkSnapshot) => {
    gameIdRef.current += 1;
    setGameId(gameIdRef.current);
    setMode('Online');
    setLesson(null);
    resetUi();
    loadState(state);
    setUndoStack([]);
    setOnline({ status: 'playing', role: link.role, code: link.code, dropped: true });
    setView('game');
    openLink(link.role, undefined, link);
  };
  const resumeRef = useRef(resumeOnline);
  resumeRef.current = resumeOnline;
  useEffect(() => {
    if (initialJoinCode) return; // a fresh invite wins over an old game
    const saved = loadOnlineGame();
    const link = saved && parseLinkSnapshot(saved.link);
    if (saved && link) resumeRef.current(saved.state, link);
    else if (saved) clearOnlineGame(saved.tab);
  }, [initialJoinCode]);

  // The same game opened in another window takes it over; this one steps aside quietly
  const takenOverRef = useRef(() => {});
  takenOverRef.current = () => {
    if (!isOnline || !linkHandleRef.current) return;
    closeLink(false);
    goToMenu();
    showToast('This game continued in another window');
  };
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== ONLINE_SAVE_KEY || !e.newValue) return;
      let other: ReturnType<typeof parseOnlineGame> = null;
      try { other = parseOnlineGame(JSON.parse(e.newValue)); } catch { /* not ours to read */ }
      if (other && other.tab !== TAB_ID) takenOverRef.current();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const lobby: OnlineLobby = {
    status: online.status,
    code: online.code,
    error: online.error,
    joinCode,
    setJoinCode,
    onHost: () => openLink('host'),
    onJoin: () => openLink('guest', joinCode),
    onCancel: () => {
      closeLink();
      setOnline({ status: 'idle' });
    },
  };

  // ---- Turn handling ----

  // AI turn handling. The search runs in a worker; stale answers (after undo, rematch or leaving) are dropped.
  useEffect(() => {
    if (view !== 'game' || !isAITurn || mechanicIntro.length > 0 || stuckOffer) return;
    // Stuck with a Wild Square or Core Bridge in reserve: ask before the turn passes you by
    if (!stuckDeclinedRef.current && (() => { const o = stuckOptions(stateRef.current); return o.wild || o.bridge; })()) {
      setStuckOffer(true);
      return;
    }
    if (rivalSkipRef.current > 0) {
      const s0 = stateRef.current;
      if (!canPlayerMove(1, s0.player1Pieces, s0.board, s0.placedHistory)) rivalSkipRef.current = 0;
      else {
        const t = window.setTimeout(() => {
          rivalSkipRef.current -= 1;
          setGameState(prev => (prev.turn === s0.turn && prev.currentPlayer === 2 && !prev.gameOver
            ? { ...prev, currentPlayer: 1, turn: prev.turn + 1, skipped: null } : prev));
          showToast(`💤 ${playerName(2)} naps through a turn. Go again!`);
        }, AI_MIN_DELAY);
        return () => clearTimeout(t);
      }
    }
    let cancelled = false;
    let timer = 0;
    const capturedId = gameIdRef.current;
    const s = stateRef.current;
    const started = performance.now();
    setIsAIThinking(true);
    requestAIMove({
      player: 2, pieces: s.player2Pieces, opponentPieces: s.player1Pieces, board: s.board, history: s.placedHistory,
      profile: aiProfile, gems: s.gems,
    }).then(move => {
      if (cancelled || gameIdRef.current !== capturedId) return;
      timer = window.setTimeout(() => {
        if (cancelled || gameIdRef.current !== capturedId) return;
        setGameState(prev => {
          if (prev.turn !== s.turn || prev.gameOver) return prev;
          return move ? applyMove(prev, move.piece, move.origin) : finishGame(prev, 'blocked');
        });
        setIsAIThinking(false);
      }, Math.max(0, AI_MIN_DELAY - (performance.now() - started)));
    });
    return () => {
      cancelled = true;
      clearTimeout(timer);
      setIsAIThinking(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, isAITurn, gameState.turn, mode, gameId, mechanicIntro.length, stuckOffer]);

  // Chess-clock countdown for the player to move (the AI's clock doesn't run).
  // Uses wall-clock deltas so iOS timer throttling never causes drift, and pauses offline clocks on background.
  const clockOwner = isOnline ? localPlayer : null;
  const clockPaused = isAIThinking || headStartBusy || lessonDone || mechanicIntro.length > 0 || stuckOffer || (isOnline && (online.status !== 'playing' || online.dropped || !appActive)) || (!isOnline && (showPause || showRules || !appActive));
  useEffect(() => {
    if (view !== 'game' || gameState.gameOver || gameState.timeLimit === null || clockPaused) return;
    let lastTick = Date.now();
    const interval = window.setInterval(() => {
      const now = Date.now();
      const elapsed = Math.floor((now - lastTick) / 1000);
      if (elapsed <= 0) return;
      lastTick += elapsed * 1000;
      setGameState(prev => {
        if (prev.gameOver) return prev;
        const before = prev.timers[prev.currentPlayer];
        const remaining = before - elapsed;
        const clamped = Math.max(0, remaining);
        const isLocal = clockOwner === null || prev.currentPlayer === clockOwner;
        if (isLocal && ((before > 30 && clamped <= 30) || (before > 10 && clamped <= 10 && clamped > 0))) {
          sfx.timerWarn();
        }
        const next = { ...prev, timers: { ...prev.timers, [prev.currentPlayer]: clamped } };
        return remaining <= 0 && isLocal ? finishGame(next, 'timeout', prev.currentPlayer) : next;
      });
    }, 500);
    return () => clearInterval(interval);
  }, [view, gameState.gameOver, gameState.timeLimit, clockPaused, clockOwner]);

  // Records a finished game: stats, progress, lives, rewards, rating and announcements
  // How a finished game goes into the stats and progress
  const resultOf = (gs: GameState) => {
    const w = gs.winner;
    return (w === 'Draw' ? 'draws' : (localPlayer ?? 1) === w ? 'wins' : 'losses') as 'wins' | 'losses' | 'draws';
  };
  const gameRecordOf = (gs: GameState, me: Player): GameRecord => {
    const w = gs.winner;
    const mine = gs.breakdown[me];
    return {
      won: w === me, score: gs.scores[me], enclosures: mine.surround / 2, core: mine.core,
      ...(mode === 'Ladder' ? { ladder: ladderRung, levelStars: level ? levelResultFor(gs).stars : 0 } : {}),
      ...(mode === 'Daily' && dailyKey ? {
        daily: dailyKey,
        dailyResult: `${w === me ? 'W' : w === 'Draw' ? 'D' : 'L'}${gs.scores[me]}-${gs.scores[me === 1 ? 2 : 1]}`,
        moves: dailyMovesRow(gs, me),
      } : {}),
    };
  };

  const recordGameEnd = (gs: GameState) => {
    clearPendingResult();
    const w = gs.winner;
    setStats(recordResult(mode, resultOf(gs)));
    if (localPlayer) {
      // Progress, unlocks, ladder and streak only count games with a player at this screen
      const rec = recordGame(gameRecordOf(gs, localPlayer));
      setOutcome(rec);
      setProgress(rec.progress);
      // Only defeat or resignation on levels after World 1 costs 1 life; a win or a draw keeps your life
      // (A continue offer may already have taken it)
      if (lossCostsLife(gs) && !lifeHeldRef.current) {
        setLives(spendLife());
      }
      // Earn boosters from Boss clears, first-time 3-star clears, Daily first wins, and Achievements
      const grant: Partial<BoosterInventory> = {};
      let bonusHints = 0;
      let lifeGranted = false;
      let unlimitedGranted = false;
      let coinsWon = 0;
      if (mode === 'Ladder' && level) {
        const stars = levelResultFor(gs).stars;
        coinsWon = levelWinCoins(stars, level.boss && rec.ladderUp);
        if (stars > 0) clearLevelFails(level.index);
        else recordLevelFail(level.index);
        if (level.boss && rec.ladderUp) {
          // Beating a boss also gives half an hour of unlimited lives to start the next world
          setLives(grantUnlimited(BOSS_UNLIMITED_MS));
          unlimitedGranted = true;
          grant.undo = 1;
          grant.hammer = 1;
          grant.pocket = 1;
          grant.bridge = 1;
        } else if (rec.firstThreeStar) {
          const pick = leastHeldBooster(loadBoosters());
          grant[pick] = 1;
        }
      } else if (mode === 'Daily' && rec.dailyFirstWin) {
        const pick = leastHeldBooster(loadBoosters());
        grant[pick] = 1;
        setLives(grantLife(1));
        lifeGranted = true;
        coinsWon = DAILY_WIN_COINS;
      }
      for (const achId of rec.achieved) {
        const r = achievementReward(achId);
        if (!r) continue;
        if (r.kind === 'hint') bonusHints += r.amount;
        else if (r.kind === 'booster' && r.booster) {
          grant[r.booster] = (grant[r.booster] ?? 0) + r.amount;
        }
      }
      // Quick Match against the AI is rated
      if (isRatedMode(mode)) {
        const r = recordRated(mode, w === localPlayer ? 1 : w === 'Draw' ? 0.5 : 0);
        if (r) setRatingResult({ rating: r.rating.rating, delta: r.delta });
      }
      // Every few wins against the AI earn a hint
      let winHint = false;
      if (w === localPlayer && (isRatedMode(mode) || mode === 'Ladder') && recordWinForHint()) {
        winHint = true;
        setHints(hintBalance());
      }
      if (bonusHints > 0) {
        addHints(bonusHints);
        setHints(hintBalance());
      }
      const rewardParts: string[] = [];
      if (coinsWon > 0) {
        setCoins(addCoins(coinsWon));
        rewardParts.push(`+${coinsWon} 🪙`);
      }
      const boosterText = formatBoosterGrant(grant);
      if (boosterText) {
        setBoosters(awardBoosters(grant));
        rewardParts.push(boosterText);
      }
      if (bonusHints > 0) rewardParts.push(`+${bonusHints} AI ${bonusHints === 1 ? 'Hint' : 'Hints'}`);
      if (winHint) rewardParts.push(`+1 AI Hint for ${WINS_PER_HINT} wins`);
      if (lifeGranted) rewardParts.push('+1 ♥ Life');
      if (unlimitedGranted) rewardParts.push('30 min ∞ Lives');
      const rewardText = rewardParts.join(' · ');
      if (rewardText) setBoosterReward(rewardText);
      if (rec.unlocked.length || rec.achieved.length || rewardText) sfx.unlock();
      submitGameCenterScores({
        stars: sumStars(rec.progress),
        streak: currentStreak(rec.progress.dailyWins),
        bestScore: rec.progress.bestScore,
      });
      if (rec.achieved.length) reportGameCenterAchievements(rec.achieved);
      if (isNotificationsSupported()) {
        const nextCtx: NotificationContext = {
          ladderLevel: rec.progress.ladder,
          dailyStreak: currentStreak(rec.progress.dailyWins),
        };
        if (w === localPlayer) {
          void maybePromptNotifications(nextCtx).then(status => {
            setNotifsOn(status.enabled);
            setNotifsDenied(status.denied);
          });
        } else {
          void refreshNotifications(nextCtx);
        }
      }
    }
    setAnnouncement(`Game over. ${w === 'Draw' ? 'Draw' : `${playerName(w as Player)} ${w === localPlayer ? 'win' : 'wins'}`}, ${gs.scores[1]} to ${gs.scores[2]}.`);
    if (isOnline && gs.endReason === 'timeout' && w !== localPlayer) linkRef.current?.send({ t: 'timeout' });
  };

  // Whether finishing this game as it stands costs a life (a lost level after World 1)
  const lossCostsLife = (gs: GameState) =>
    mode === 'Ladder' && !!level && levelCostsLife(level.index) && costsLifeOnFinish(gs.winner === localPlayer, gs.winner === 'Draw');

  // Continue after a loss (levels only): which options there are for a game that just ended
  // Only options that could still turn the level around are offered, up to MAX_CONTINUES a try
  const continueOptions = (gs: GameState) => {
    const none = { any: false, undo: false, remove: false, time: false };
    if (mode !== 'Ladder' || !level || level.index === 0 || !gs.gameOver || localPlayer !== 1) return none;
    if (continuesUsed.length >= MAX_CONTINUES) return none;
    if (gs.endReason === 'timeout') {
      // Your clock ran out: more time, if the game could still be won from here
      const time = gs.winner === 2 && gs.timeLimit !== null && canStillSucceed(gs, level.goal);
      return { any: time, undo: false, remove: false, time };
    }
    if (gs.endReason !== 'blocked') return none;
    const won = gs.winner === 1;
    const failed = !won || !levelResultFor(gs).goalMet;
    if (!failed) return none;
    const undo = undoStack.length > 0 && canStillSucceed(undoStack[undoTarget(undoStack.length)], level.goal);
    const remove = winningRemovals(gs, level.goal).length > 0;
    return { any: undo || remove, undo, remove, time: false };
  };

  // Feedback for what just happened: sounds, toasts, score effects, stats and announcements
  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = gameState;
    if (view !== 'game' || prev === gameState) return;
    if (gameState.turn < prev.turn) return; // undo

    const placed = gameState.lastPlacement;
    const newEffects: BoardEffect[] = [];
    const messages: string[] = [];
    if (placed && placed !== prev.lastPlacement) {
      if (vsAI && placed.playerId === 2) {
        sfx.aiMove();
        setRivalPulseKey(k => k + 1);
      } else sfx.place(placed.playerId);
      const cells = ownedCells(placed, gameState.board);
      const gained = gameState.breakdown[placed.playerId].core - prev.breakdown[placed.playerId].core;
      if (gained > 0) {
        sfx.core(gained);
        if (gained >= 2) setShakeKey(k => k + 1);
        if (placed.playerId === 1 && gained >= 4) {
          showCallout('CORE SURGE!', `+${gained} CORE BONUS`, ['#fff071', '#ff9d00', '#a85200']);
          if (vsAI) triggerRivalReaction(['My Core!', 'Whoa!', 'Not good…']);
        } else if (vsAI && placed.playerId === 2 && gained >= 2) {
          showToast(`${playerName(2)} grabbed +${gained} in the Core!`);
          triggerRivalReaction(['Mine now!', 'Core power!']);
        }
        newEffects.push({
          key: ++effectKey.current, kind: 'core', text: '', color: '#ffd23f',
          cells: cells.filter(p => isInCore(p.x, p.y, gameState.board.length)),
        });
      }
      // Float the points for the squares themselves (enclosures get their own label)
      const squares = gameState.breakdown[placed.playerId].placed - prev.breakdown[placed.playerId].placed + gained;
      if (squares > 0 && cells.length) {
        newEffects.push({
          key: ++effectKey.current, kind: 'gain', text: gained ? `+${squares} ◆` : `+${squares}`,
          color: gained ? '#ffd23f' : '#ffffff', cells,
        });
      }
      const first = placed.shape.reduce((a, b) => (b.y < a.y || (b.y === a.y && b.x < a.x) ? b : a));
      messages.push(`${PLAYER_COLORS[placed.playerId].name} placed a ${placed.shape.length}-square piece at ${cellName({ x: first.x + placed.origin.x, y: first.y + placed.origin.y }, gameState.board.length)}.`);
    }

    const newlySurrounded = gameState.surrounded.filter(id => !prev.surrounded.includes(id));
    if (newlySurrounded.length > 0) {
      const byScorer: Record<Player, number> = { 1: 0, 2: 0 };
      for (const id of newlySurrounded) {
        const piece = gameState.placedHistory.find(p => p.instanceId === id);
        if (!piece) continue;
        const scorer = opponentOf(piece.playerId);
        byScorer[scorer] += 1;
        newEffects.push({
          key: ++effectKey.current, kind: 'enclose', text: '+2', color: PLAYER_COLORS[scorer].light,
          cells: ownedCells(piece, gameState.board), big: newlySurrounded.length > 1,
        });
      }
      sfx.surround(newlySurrounded.length);
      setShakeKey(k => k + 1);
      const mover = placed?.playerId ?? 1;
      const pieces = (n: number) => (n > 1 ? `${n} pieces` : 'a piece');
      const combo = ['', '', 'DOUBLE ENCLOSURE!', 'TRIPLE ENCLOSURE!'][byScorer[mover]] ?? 'MEGA ENCLOSURE!';
      if (byScorer[mover] > 1) {
        showCallout(combo, `+${byScorer[mover] * 2} POINTS`, ['#ff8fd0', '#e0248a', '#8c1055']);
        if (vsAI) triggerRivalReaction(mover === 1 ? ['No way!', 'Boxed in!', 'Ouch!'] : ['Gotcha!', 'Trapped!']);
      } else if (byScorer[mover]) {
        showToast(`${playerName(mover)} enclosed ${pieces(byScorer[mover])}  +${byScorer[mover] * 2}`);
        if (vsAI) triggerRivalReaction(mover === 1 ? ['Hey!', 'Clever…', 'Watch it!'] : ['Gotcha!', 'Nice try!']);
      } else showToast(`${playerName(mover)} boxed in ${byScorer[opponentOf(mover)] > 1 ? 'their own pieces' : 'their own piece'}  +${byScorer[opponentOf(mover)] * 2} ${playerName(opponentOf(mover))}`);
    } else if (gameState.skipped && gameState.turn !== prev.turn) {
      sfx.skip();
      showToast(`${playerName(gameState.skipped)} ${has(gameState.skipped)} no moves, so the turn passes`);
    }

    if (newEffects.length) {
      setEffects(list => [...list, ...newEffects]);
      const keys = new Set(newEffects.map(e => e.key));
      window.setTimeout(() => setEffects(list => list.filter(e => !keys.has(e.key))), 1800);
    }
    if (messages.length && !newlySurrounded.length && !gameState.skipped) {
      setAnnouncement(`${messages.join(' ')} Score ${gameState.scores[1]} to ${gameState.scores[2]}.`);
    }

    if (gameState.gameOver && !prev.gameOver && !inLesson) {
      const w = gameState.winner;
      const happy = localPlayer ? w === localPlayer : w !== 'Draw';
      // When the board filled up, let the final move play out first; resigning or running out of time ends at once
      if (gameState.endReason === 'blocked' && gameState.lastPlacement) {
        finaleSoundRef.current = happy;
        setFinale(true);
      } else {
        sfx.gameOver(happy);
      }
      // A level that's about to be lost offers a continue first; the result is recorded once it's turned down
      if (continueOptions(gameState).any) {
        // Take the life now, not when the offer is turned down, so closing the app here can't dodge it;
        // continuing gives it back
        if (lossCostsLife(gameState)) {
          const before = livesState().count;
          const after = spendLife();
          setLives(after);
          lifeHeldRef.current = after.count < before;
        }
        // Saved so the game still counts if the app is closed before the player chooses
        savePendingResult({ mode, result: resultOf(gameState), record: gameRecordOf(gameState, 1) });
        setContinueOffer(true);
      } else {
        recordGameEnd(gameState);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState]);

  // Say who won the coin flip once the new game is on screen
  useEffect(() => {
    if (!announceFirst.current || view !== 'game') return;
    const how = announceFirst.current;
    announceFirst.current = false;
    const p = gameState.currentPlayer;
    const name = playerName(p);
    const who = name === 'You' ? 'you go' : `${name} goes`;
    showToast(how === 'loser' ? `Rematch: ${who} first` : `Coin flip: ${who} first`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, gameState]);

  const tutorialLeveledUpRef = useRef(false);

  // Lessons end as soon as their goal is met
  useEffect(() => {
    if (lesson === null || lessonDone || !trackList[lesson].isComplete(gameState)) return;
    setLessonDone(true);
    window.setTimeout(() => sfx.gameOver(true), 350);
    if (puzzle) {
      const solved = markPuzzleSolved(puzzle.id);
      let latest = solved.progress;
      const unlocked = [...solved.achieved];
      let dailyBoosterText = '';
      if (dailyKey) {
        const rec = recordGame({
          won: true,
          score: gameState.scores[1],
          enclosures: gameState.breakdown[1].surround / 2,
          core: gameState.breakdown[1].core,
          daily: dailyKey,
          dailyResult: 'W',
        });
        latest = rec.progress;
        unlocked.push(...rec.achieved);
        if (rec.dailyFirstWin) {
          const pick = leastHeldBooster(loadBoosters());
          const grant: Partial<BoosterInventory> = { [pick]: 1 };
          setBoosters(awardBoosters(grant));
          setLives(grantLife(1));
          setCoins(addCoins(DAILY_WIN_COINS));
          dailyBoosterText = `${formatBoosterGrant(grant)} · +1 ♥ · +${DAILY_WIN_COINS} 🪙`;
        }
      }
      if (unlocked.length) {
        const achGrant: Partial<BoosterInventory> = {};
        let achHints = 0;
        for (const id of unlocked) {
          const r = achievementReward(id);
          if (!r) continue;
          if (r.kind === 'hint') achHints += r.amount;
          else if (r.kind === 'booster' && r.booster) achGrant[r.booster] = (achGrant[r.booster] ?? 0) + r.amount;
        }
        if (achHints > 0) { addHints(achHints); setHints(hintBalance()); }
        if (formatBoosterGrant(achGrant)) setBoosters(awardBoosters(achGrant));
      }
      setProgress(latest);
      if (unlocked.length) {
        window.setTimeout(() => sfx.unlock(0), 200);
        showToast(`🏆 ${achievementTitle(unlocked[0])}`);
      } else if (dailyBoosterText) {
        window.setTimeout(() => sfx.unlock(0), 200);
        showToast(`🎁 ${dailyBoosterText}`);
      }
    } else if (lesson === LESSONS.length - 1) {
      updatePrefs({ tutorialDone: true });
      const res = completeTutorialLevel();
      tutorialLeveledUpRef.current = res.ladderUp;
      setProgress(res.progress);
      if (res.achieved.length) {
        const achGrant: Partial<BoosterInventory> = {};
        let achHints = 0;
        for (const id of res.achieved) {
          const r = achievementReward(id);
          if (!r) continue;
          if (r.kind === 'hint') achHints += r.amount;
          else if (r.kind === 'booster' && r.booster) achGrant[r.booster] = (achGrant[r.booster] ?? 0) + r.amount;
        }
        if (achHints > 0) { addHints(achHints); setHints(hintBalance()); }
        if (formatBoosterGrant(achGrant)) setBoosters(awardBoosters(achGrant));
        window.setTimeout(() => sfx.unlock(0), 200);
        showToast(`🏆 ${achievementTitle(res.achieved[0])}`);
      }
    }
    setAnnouncement(`${puzzle ? 'Puzzle solved' : 'Lesson complete'}. ${trackList[lesson].success}`);
  }, [lesson, lessonDone, gameState, trackList, puzzle, dailyKey, updatePrefs]);

  useEffect(() => {
    if (puzzleFailed) {
      if (dailyKey) setProgress(recordDailyPuzzleLoss(dailyKey).progress);
      window.setTimeout(() => sfx.invalid(), 300);
      setAnnouncement('Out of moves. Try the puzzle again.');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzleFailed]);

  // A new turn clears board staging/resign state while preserving a piece pre-selected during AI turn
  useEffect(() => {
    setSelectedPiece(prev => {
      if (!prev) return null;
      const hand = gameState.currentPlayer === 1 ? gameState.player1Pieces : gameState.player2Pieces;
      return hand.some(p => p.id === prev.id) ? prev : null;
    });
    setHoverCell(null);
    setPlacement(null);
    setConfirmResign(false);
    setPendingBooster(null);
    setPendingHint(false);
    submittedTurnRef.current = null;
  }, [gameState.turn, gameState.currentPlayer, gameState.player1Pieces, gameState.player2Pieces]);

  // Tell screen reader users where a staged piece is and whether it fits
  useEffect(() => {
    if (placement && selectedPiece && humanCanAct) {
      setAnnouncement(`${cellName(placement, gameState.board.length)}, ${currentMoveIsValid ? 'can place' : 'blocked'}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placement, selectedPiece]);

  // ---- Player actions ----

  const handleRotate = useCallback(() => {
    if (!selectedPiece || (!humanCanAct && !isAITurn)) return;
    sfx.rotate();
    setSelectedPiece({ ...selectedPiece, shape: normalizeShape(rotatePiece(selectedPiece.shape)) });
  }, [selectedPiece, humanCanAct, isAITurn]);

  const handleFlip = useCallback(() => {
    if (!selectedPiece || (!humanCanAct && !isAITurn)) return;
    sfx.rotate();
    setSelectedPiece({ ...selectedPiece, shape: normalizeShape(flipPiece(selectedPiece.shape)) });
  }, [selectedPiece, humanCanAct, isAITurn]);

  const deselect = useCallback(() => {
    setSelectedPiece(null);
    setPlacement(null);
    setHoverCell(null);
  }, []);

  // AI hint: the best move the strongest AI can find, set down on the board for the player to confirm
  // No AI hints in the Daily Mini: everyone plays today's board on their own
  const hintsAllowed = !inLesson && !isOnline && mode !== 'Daily';
  // The free hint comes back each day, so recount whenever a screen opens
  useEffect(() => setHints(hintBalance()), [view]);
  const askHint = () => {
    if (!humanCanAct || hintBusy || !hintsAllowed) return;
    const now = hintBalance();
    setHints(now);
    if (now.total === 0) {
      setPendingHint(false);
      setShowShop(true);
      return;
    }
    // Require a quick second tap to confirm spending an AI hint before computing/showing it
    if (!pendingHint) {
      sfx.tap();
      setHammerMode(false);
      setPendingBooster(null);
      setPendingHint(true);
      showToast(boostersAllowed ? 'Tap Hint again to use 1 AI Hint' : 'Tap Ask AI again to use 1 AI Hint');
      return;
    }
    setPendingHint(false);
    const capturedId = gameIdRef.current;
    const s = stateRef.current;
    const me = s.currentPlayer;
    setHintBusy(true);
    requestAIMove({
      player: me, pieces: me === 1 ? s.player1Pieces : s.player2Pieces, opponentPieces: me === 1 ? s.player2Pieces : s.player1Pieces,
      board: s.board, history: s.placedHistory, profile: { ...AI_PROFILES.Hard, noise: 0 }, gems: s.gems,
    }).then(move => {
      setHintBusy(false);
      // Ignore an answer that arrives after the game changed or the turn moved on
      if (!move || gameIdRef.current !== capturedId || stateRef.current.turn !== s.turn) return;
      spendHint();
      setHints(hintBalance());
      const shape = normalizeShape(move.piece.shape);
      sfx.select();
      setSelectedPiece({ ...move.piece, shape });
      setPlacement(pivotOf(shape, move.origin));
      showToast('AI hint: confirm to play it');
      setAnnouncement('AI hint placed on the board. Confirm to play it, or move it.');
    });
  };

  // Free Undo is available only in casual Quick Match against the AI (Easy / Medium)
  const freeUndoAllowed = !inLesson && !isOnline && (mode === 'Easy' || mode === 'Medium') && !gameState.gameOver;
  const handleFreeUndo = useCallback(() => {
    if (!freeUndoAllowed || !humanCanAct || undoStack.length === 0) return;
    const snapshot = undoStack[undoStack.length - 1];
    setUndoStack(prev => prev.slice(0, -1));
    setGameState(prev => ({ ...snapshot, timers: prev.timers }));
    sfx.undo();
    showToast('Last move undone');
  }, [freeUndoAllowed, humanCanAct, undoStack, showToast]);

  // Undo asks for a second tap, so a stray tap can't take a move back
  const [undoArmed, setUndoArmed] = useState(false);
  useEffect(() => {
    if (!undoArmed) return;
    const t = setTimeout(() => setUndoArmed(false), 3000);
    return () => clearTimeout(t);
  }, [undoArmed]);
  useEffect(() => { setUndoArmed(false); }, [gameState.placedHistory.length, selectedPiece]);
  const tapUndo = useCallback(() => {
    if (!undoArmed) { setUndoArmed(true); return; }
    setUndoArmed(false);
    handleFreeUndo();
  }, [undoArmed, handleFreeUndo]);

  // Saga-level boosters — Saga campaign only, 1 of each per level
  const boostersAllowed = !inLesson && mode === 'Ladder' && !gameState.gameOver;
  const blastable = useMemo(() => canBlast(gameState), [gameState.board]);
  const swappable = useMemo(
    () => swapChoices(gameState).length > 0 && gameState.player1Pieces.some(p => !isBonusPiece(p)),
    [gameState.player1Pieces, gameState.player2Pieces]);

  // Boosters that could rescue a player with no move: always a Wild Square, a Core Bridge where it fits
  const boosterReady = (id: BoosterId) =>
    mode === 'Ladder' && boosterUnlocked(id, ladderRung) && !usedBoosters.includes(id) && boosters[id] > 0;
  const stuckOptions = (gs: GameState) => {
    const none = { wild: false, bridge: false };
    if (mode !== 'Ladder' || !level || inLesson || gs.skipped !== 1 || gs.winner) return none;
    return {
      wild: boosterReady('pocket') && gs.board.some(row => row.includes(null)),
      bridge: boosterReady('bridge') && findAllValidMoves(1, [makeBridgePiece()], gs.board, gs.placedHistory).length > 0,
    };
  };

  const flashBooster = (cells: Point[], text: string, color: string) => {
    if (!cells.length) return;
    const k = ++effectKey.current;
    setEffects(list => [...list, { key: k, kind: 'booster', text, color, cells }]);
    window.setTimeout(() => setEffects(list => list.filter(e => e.key !== k)), 1600);
  };

  // A booster that makes or changes a move counts toward this turn's combo
  const noteTurnBooster = (id: BoosterId) => {
    const next = [...turnBoosters, id];
    setTurnBoosters(next);
    if (isCombo(next)) return ' · COMBO ready!';
    const others = COMBO_BOOSTERS.filter(b => b !== id && boosterUnlocked(b, ladderRung) && boosters[b] > 0 && !usedBoosters.includes(b));
    return others.length ? ' · 1 more = combo' : '';
  };

  const clearBoosterModes = () => {
    setHammerMode(false);
    setBlastAim(null);
    setSwapMode(false);
    setSwapTarget(null);
    setSwapPicker(false);
  };

  const useBooster = (id: BoosterId) => {
    if (!boostersAllowed || !humanCanAct) return;
    if (usedBoosters.includes(id)) {
      showToast('Already used on this level');
      return;
    }
    if (boosters[id] <= 0) {
      // An empty booster is one tap from buying another
      setPendingHint(false);
      setPendingBooster(null);
      clearBoosterModes();
      openShop(id);
      return;
    }
    setPendingHint(false);
    if (id === 'undo') {
      if (undoStack.length === 0) {
        setPendingBooster(null);
        showToast('No move to undo yet');
        return;
      }
      // Second tap confirms, like the other boosters
      if (pendingBooster !== 'undo') {
        sfx.tap();
        clearBoosterModes();
        setPendingBooster('undo');
        showToast('Tap Undo again to take back your last move');
        return;
      }
      setPendingBooster(null);
      const nextInv = spendBooster('undo');
      if (!nextInv) return;
      const snapshot = undoStack[undoStack.length - 1];
      setUndoStack(undoStack.slice(0, -1));
      setBoosters(nextInv);
      setUsedBoosters(u => [...u, 'undo']);
      setTurnBoosters([]);
      clearBoosterModes();
      // Keep clocks running as they are; undo shouldn't refund time
      setGameState(prev => ({ ...snapshot, timers: prev.timers }));
      sfx.undo();
      showToast('Last move undone!');
      return;
    }
    if (id === 'hammer') {
      setPendingBooster(null);
      setSwapMode(false);
      if (!blastable) {
        showToast('Nothing on the board to blast');
        return;
      }
      sfx.booster();
      deselect();
      setBlastAim(null);
      setHammerMode(m => {
        if (!m) {
          const best = bestShockwave(stateRef.current);
          showToast(`Tap a spot to aim${best && best.value > 0 ? ` · best blast +${best.value}` : ''}`);
        }
        return !m;
      });
      return;
    }
    if (id === 'swap') {
      setPendingBooster(null);
      setHammerMode(false);
      setBlastAim(null);
      if (!swappable) {
        showToast(`${playerName(2)} has no piece left to take`);
        return;
      }
      if (swapMode || swapPicker) {
        clearBoosterModes();
        return;
      }
      sfx.booster();
      deselect();
      // First choose which of their pieces to take
      setSwapPicker(true);
      return;
    }
    // Pocket / Bridge: the first tap says what it's worth, a second tap adds it
    if (pendingBooster !== id) {
      sfx.tap();
      clearBoosterModes();
      setPendingBooster(id);
      const worth = boosterValue(id, stateRef.current);
      const name = id === 'pocket' ? 'Wild Square' : 'Core Bridge';
      const afterBlast = turnBoosters.includes('hammer');
      const worthText = worth && worth.value > 0 ? (afterBlast ? ` · +${worth.value}, uses your move after a Shockwave` : ` · ${worth.text} now`) : '';
      showToast(`Tap again to add ${name}${worthText}`);
      return;
    }
    setPendingBooster(null);
    const nextInv = spendBooster(id);
    if (!nextInv) return;
    setBoosters(nextInv);
    setUsedBoosters(u => [...u, id]);
    clearBoosterModes();
    const bonus = id === 'pocket' ? makePocketPiece() : makeBridgePiece();
    setGameState(prev => withScores({
      ...prev,
      player1Pieces: id === 'pocket' ? [bonus, ...prev.player1Pieces] : [...prev.player1Pieces, bonus],
    }));
    setSelectedPiece(bonus);
    setPlacement(null);
    sfx.unlock(0);
    const combo = noteTurnBooster(id);
    const usesMove = turnBoosters.includes('hammer') ? ' · uses your move after a Shockwave' : '';
    showToast(`${id === 'pocket' ? 'Wild Square: any empty square' : 'Core Bridge: ★ end scores ×2'}${usesMove || combo}`);
  };

  // Shockwave: the first tap aims (and shows the swing), a second tap on the same spot fires
  const handleSmashRock = (cell: Point) => {
    if (!hammerMode || !boostersAllowed || !humanCanAct) return;
    const s = stateRef.current;
    const area = blastArea(cell, s.board.length);
    const aim = area[0];
    if (!blastAim || blastAim.x !== aim.x || blastAim.y !== aim.y) {
      setBlastAim(aim);
      sfx.tap();
      if (!blastTargets(s, area).length) showToast('Nothing to blast there. Aim at rocks or rival squares');
      return;
    }
    const next = applyShockwave(s, aim);
    if (!next) {
      sfx.invalid();
      return;
    }
    const nextInv = spendBooster('hammer');
    if (!nextInv) {
      clearBoosterModes();
      return;
    }
    const swing = swingOf(s, next);
    setBoosters(nextInv);
    setUsedBoosters(u => [...u, 'hammer']);
    clearBoosterModes();
    setUndoStack([]);
    setGameState(next);
    sfx.surround(2);
    setShakeKey(k => k + 1);
    flashBooster(blastTargets(s, area), swing > 0 ? `+${swing}` : '💥', '#ffb800');
    const combo = noteTurnBooster('hammer');
    if (swing >= 4) {
      showCallout('SHOCKWAVE!', `+${swing} POINT SWING`, ['#ffc466', '#ff6416', '#9e3206']);
      if (vsAI) triggerRivalReaction(['Oof!', 'My pieces!', 'Hey!']);
    } else {
      showToast(`Shockwave!${swing > 0 ? ` +${swing} swing` : ''}${combo}`);
    }
  };

  // Swap, step 1: the rival piece to take
  const chooseSwapTarget = (piece: Piece) => {
    setSwapTarget(piece.id);
    setSwapPicker(false);
    setSwapMode(true);
    sfx.tap();
    showToast(`Now tap a piece of yours to give up for their ${piece.shape.length}-square`);
  };

  // Swap, step 2: the tapped tray piece is given up; the rival loses the chosen piece
  const handleSwapPick = (piece: Piece) => {
    const s = stateRef.current;
    const got = s.player2Pieces.find(p => p.id === swapTarget);
    const next = got ? applySwap(s, piece.id, got.id) : null;
    if (!next || !got) {
      sfx.invalid();
      showToast(isBonusPiece(piece) ? 'Booster pieces can’t be traded. Pick one of your own' : 'That trade can’t be made');
      return;
    }
    const nextInv = spendBooster('swap');
    if (!nextInv) {
      clearBoosterModes();
      return;
    }
    setBoosters(nextInv);
    setUsedBoosters(u => [...u, 'swap']);
    clearBoosterModes();
    setUndoStack([]);
    setGameState(next);
    const incoming = next.player1Pieces[next.player1Pieces.length - 1];
    setSelectedPiece({ ...incoming, shape: normalizeShape(incoming.shape) });
    setPlacement(null);
    sfx.unlock(0);
    const combo = noteTurnBooster('swap');
    const net = got.shape.length - piece.shape.length;
    showToast(`Swapped! ${net >= 0 ? '+' : ''}${net} for you, −${got.shape.length} for ${playerName(2)}${combo}`);
  };

  // Stuck: play a Wild Square or Core Bridge instead of being skipped
  const useStuckBooster = (id: 'pocket' | 'bridge') => {
    const nextInv = spendBooster(id);
    if (!nextInv) return;
    setBoosters(nextInv);
    setUsedBoosters(u => [...u, id]);
    setStuckOffer(false);
    const piece = id === 'pocket' ? makePocketPiece() : makeBridgePiece();
    setGameState(prev => ({ ...prev, player1Pieces: [...prev.player1Pieces, piece], currentPlayer: 1, turn: prev.turn + 1, skipped: null }));
    setSelectedPiece(piece);
    setPlacement(null);
    sfx.unlock(0);
    showToast(id === 'pocket' ? 'Wild Square: drop it on any empty square' : 'Core Bridge: find a spot for it');
  };
  const declineStuck = () => {
    stuckDeclinedRef.current = true;
    setStuckOffer(false);
  };

  // ---- Continue after a loss ----

  const declineContinue = () => {
    setContinueOffer(false);
    setRemoveMode(false);
    recordGameEnd(stateRef.current);
    lifeHeldRef.current = false;
  };

  // Keeping on playing hands back the life the offer took
  const returnHeldLife = () => {
    clearPendingResult();
    if (!lifeHeldRef.current) return;
    lifeHeldRef.current = false;
    setLives(grantLife(1));
  };

  // A continue is paid with its booster when you hold one, otherwise with coins (dearer each time this try)
  const continueBooster = (kind: ContinueKind): BoosterId | null => (kind === 'undo' ? 'undo' : kind === 'remove' ? 'hammer' : null);
  const canPayContinue = (kind: ContinueKind) => {
    const id = continueBooster(kind);
    const price = continuePrice(continuesUsed.length);
    return (id !== null && boosters[id] > 0) || (price !== null && coins >= price);
  };
  const payContinue = (kind: ContinueKind): boolean => {
    const id = continueBooster(kind);
    if (id && boosters[id] > 0) {
      const inv = spendBooster(id);
      if (!inv) return false;
      setBoosters(inv);
      return true;
    }
    const price = continuePrice(continuesUsed.length);
    const left = price === null ? null : spendCoins(price);
    if (left === null) return false;
    setCoins(left);
    return true;
  };

  const pickContinue = (kind: ContinueKind) => {
    if (!canPayContinue(kind)) {
      openShop('coins');
      return;
    }
    if (kind === 'remove') {
      // Paid once a piece is picked
      setContinueOffer(false);
      setRemoveMode(true);
      return;
    }
    if (kind === 'time') {
      if (!payContinue('time')) return;
      setContinuesUsed(u => [...u, 'time']);
      setContinueOffer(false);
      returnHeldLife();
      setGameState(prev => ({ ...prev, gameOver: false, endReason: null, winner: null, currentPlayer: 1, timers: { ...prev.timers, 1: CONTINUE_SECONDS } }));
      showToast(`+${CONTINUE_SECONDS} seconds. Keep going!`);
      return;
    }
    if (undoStack.length === 0 || !payContinue('undo')) return;
    // Back to before your second-to-last move (or your only one)
    const idx = undoTarget(undoStack.length);
    const snapshot = undoStack[idx];
    setUndoStack(undoStack.slice(0, idx));
    setContinuesUsed(u => [...u, 'undo']);
    setContinueOffer(false);
    returnHeldLife();
    gameIdRef.current += 1;
    setGameId(gameIdRef.current);
    setGameState(prev => ({ ...snapshot, timers: prev.timers }));
    sfx.undo();
    showToast(idx < undoStack.length - 1 ? 'Last 2 turns undone. Keep going!' : 'Last turn undone. Keep going!');
  };

  const handleRemovePiece = (instanceId: string) => {
    if (!removeMode) return;
    const next = removePieceToContinue(stateRef.current, instanceId, 1);
    if (!next || !winningRemovals(stateRef.current, level?.goal ?? null).includes(instanceId)) {
      sfx.invalid();
      showToast("That wouldn't give you a way back. Pick a lit piece");
      return;
    }
    const piece = stateRef.current.placedHistory.find(p => p.instanceId === instanceId);
    const cells = piece ? ownedCells(piece, stateRef.current.board) : [];
    if (!payContinue('remove')) {
      openShop('coins');
      return;
    }
    setContinuesUsed(u => [...u, 'remove']);
    setRemoveMode(false);
    returnHeldLife();
    setUndoStack([]);
    gameIdRef.current += 1;
    setGameId(gameIdRef.current);
    setGameState(next);
    sfx.surround(1);
    setShakeKey(k => k + 1);
    const k = ++effectKey.current;
    setEffects(list => [...list, { key: k, kind: 'enclose', text: '💥', color: '#ffd23f', cells }]);
    window.setTimeout(() => setEffects(list => list.filter(e => e.key !== k)), 1400);
    showToast('Piece removed. Your move!');
  };


  // Tapping a tray piece picks it up (including pre-selecting during AI turn); tapping it again rotates it
  const swapModeRef = useRef(false);
  swapModeRef.current = swapMode;
  const swapPickRef = useRef<(p: Piece) => void>(() => {});
  swapPickRef.current = handleSwapPick;
  const handleSelect = useCallback((piece: Piece) => {
    if ((!humanCanAct && !isAITurn) || performance.now() < suppressTrayClickUntil.current) return;
    if (swapModeRef.current) {
      if (humanCanAct) swapPickRef.current(piece);
      return;
    }
    setHammerMode(false);
    setBlastAim(null);
    setPendingBooster(null);
    setPendingHint(false);
    setSelectedPiece(prev => {
      if (prev?.id === piece.id) {
        sfx.rotate();
        return { ...prev, shape: normalizeShape(rotatePiece(prev.shape)) };
      }
      sfx.select();
      return { ...piece, shape: normalizeShape(piece.shape) };
    });
    setPlacement(null);
    setAnnouncement(`${piece.size}-square piece selected.`);
  }, [humanCanAct, isAITurn]);

  // Drag a piece out of the tray and drop it on the board without 60–120Hz React state churn
  const handleTrayPointerDown = useCallback((piece: Piece, e: React.PointerEvent) => {
    if ((!humanCanAct && !isAITurn) || e.button !== 0 || swapModeRef.current) return;
    const { pointerId, clientX: startX, clientY: startY } = e;
    const touch = e.pointerType !== 'mouse';
    const lift = touch ? TOUCH_LIFT : 0;
    const dragPiece = selectedPiece?.id === piece.id ? selectedPiece : { ...piece, shape: normalizeShape(piece.shape) };
    const tray = (e.currentTarget as HTMLElement).closest<HTMLElement>('[data-tray-scroll]');
    const startScroll = tray?.scrollLeft ?? 0;
    let dragging = false;
    let scrolling = false;
    let lastCellKey = '';

    const updateGhost = (x: number, y: number, overBoard: boolean) => {
      const el = trayDragGhostRef.current;
      if (!el) return;
      el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
      el.style.opacity = overBoard ? '0' : '1';
    };

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      if (scrolling) {
        if (tray) tray.scrollLeft = startScroll - (ev.clientX - startX);
        return;
      }
      if (!dragging) {
        const dx = ev.clientX - startX, dy = ev.clientY - startY;
        if (Math.hypot(dx, dy) < 8) return;
        // The browser doesn't pan the tray (touch-action: none), so a sideways swipe scrolls it here
        if (touch && Math.abs(dx) > Math.abs(dy) * 1.5) {
          scrolling = true;
          suppressTrayClickUntil.current = performance.now() + 300;
          return;
        }
        // Only allow board dragging on the player's own turn (scrolling works anytime)
        if (!humanCanAct) return;
        dragging = true;
        sfx.select();
        setPendingBooster(null);
        setPendingHint(false);
        setSelectedPiece(dragPiece);
        setHoverCell(null);
        setTrayDragPiece(dragPiece);
      }
      const y = applyTouchLift(boardSvgRef.current, ev.clientY, lift);
      const cell = cellFromPoint(boardSvgRef.current, ev.clientX, y);
      updateGhost(ev.clientX, y, !!cell);
      const key = cell ? `${cell.x},${cell.y}` : '';
      if (key !== lastCellKey) {
        lastCellKey = key;
        if (cell) sfx.snap();
        setPlacement(cell);
      }
    };
    const onEnd = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
      if (scrolling) suppressTrayClickUntil.current = performance.now() + 300;
      if (!dragging) return;
      suppressTrayClickUntil.current = performance.now() + 300;
      setTrayDragPiece(null);
      // A drop on the board leaves the piece staged there; anywhere else it stays in hand
      if (ev.type === 'pointercancel') setPlacement(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
  }, [humanCanAct, isAITurn, selectedPiece]);

  const confirmPlacement = useCallback(() => {
    if (!selectedPiece || !placement || !previewOrigin || !humanCanAct) return;
    if (!currentMoveIsValid) {
      sfx.invalid();
      setInvalidShake(k => k + 1);
      return;
    }
    const expectedTurn = stateRef.current.turn;
    if (submittedTurnRef.current === expectedTurn) return;
    submittedTurnRef.current = expectedTurn;
    if (inLesson) {
      setGameState(prev => (prev.turn === expectedTurn ? applyLessonMove(prev, selectedPiece, previewOrigin) : prev));
    } else {
      if (isOnline) {
        linkRef.current?.send({
          t: 'move', turn: expectedTurn, pieceId: selectedPiece.id, shape: selectedPiece.shape, origin: previewOrigin,
          clock: stateRef.current.timers[stateRef.current.currentPlayer],
        });
      } else {
        setUndoStack(stack => [...stack, stateRef.current]);
      }
      // Two boosters this turn: the move scores double
      const combo = !isOnline && isCombo(turnBoosters);
      if (combo) {
        const before = stateRef.current;
        const placed = placePiece(before, selectedPiece, previewOrigin);
        const { state: boosted, bonus } = applyCombo(before, placed);
        const free = isFreePiece(selectedPiece) && !turnBoosters.includes('hammer');
        setGameState(prev => (prev.turn === expectedTurn ? (free ? keepTurn(boosted) : advanceTurn(boosted)) : prev));
        if (bonus > 0) {
          const cells = ownedCells(placed.lastPlacement!, placed.board);
          window.setTimeout(() => flashBooster(cells, `COMBO +${bonus}`, '#ff4fd8'), 250);
          sfx.unlock(0);
          showCallout('BOOSTER COMBO!', `+${bonus} BONUS`, ['#ff8fd0', '#8152ff', '#4c24b8']);
        }
      } else {
        // Wild Squares and Core Bridges are free actions (you keep your turn), except right after a Shockwave
        const free = isFreePiece(selectedPiece) && !turnBoosters.includes('hammer');
        setGameState(prev => (prev.turn === expectedTurn ? (free ? applyFreeMove(prev, selectedPiece, previewOrigin) : applyMove(prev, selectedPiece, previewOrigin)) : prev));
        if (free) window.setTimeout(() => showToast('Free action: still your turn!'), 120);
      }
    }
    stuckDeclinedRef.current = false;
    setTurnBoosters([]);
    deselect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPiece, placement, previewOrigin, humanCanAct, currentMoveIsValid, deselect, inLesson, isOnline, turnBoosters]);

  const nudge = useCallback((dx: number, dy: number) => {
    if (!selectedPiece || !humanCanAct) return;
    if (!previewOrigin) {
      // Keyboard placement starts where the piece fits as held, else at a connection point or the centre
      const { shape } = selectedPiece;
      const n = gameState.board.length;
      for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
          const origin = { x, y };
          if (isValidMove(shape, origin, gameState.currentPlayer, gameState.board, isFirstMove, bridged)) {
            setPlacement(pivotOf(shape, origin));
            return;
          }
        }
      }
      setPlacement(anchors?.[0] ?? { x: Math.floor(n / 2), y: Math.floor(n / 2) });
      return;
    }
    const origin = clampOrigin(selectedPiece.shape, { x: previewOrigin.x + dx, y: previewOrigin.y + dy }, gameState.board.length);
    setPlacement(pivotOf(selectedPiece.shape, origin));
  }, [selectedPiece, previewOrigin, humanCanAct, anchors, gameState.currentPlayer, gameState.board, isFirstMove, bridged]);

  const resignNow = () => {
    if (gameState.gameOver || inLesson) return;
    const loser = localPlayer ?? gameState.currentPlayer;
    if (isOnline) linkRef.current?.send({ t: 'resign' });
    setGameState(prev => finishGame(prev, 'resign', loser));
    setConfirmResign(false);
  };

  // Keyboard shortcuts
  useEffect(() => {
    if (view !== 'game') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || showRules || showPause) return;
      const key = e.key.toLowerCase();
      if (key === 'r') handleRotate();
      else if (key === 'f') handleFlip();
      else if (key === 'escape') {
        if (hammerMode || swapMode) clearBoosterModes();
        else if (pendingBooster) setPendingBooster(null);
        else if (pendingHint) setPendingHint(false);
        else if (placement) setPlacement(null);
        else deselect();
      }
      // Enter only confirms a staged piece, so it still activates focused buttons otherwise
      else if (key === 'enter' && placement) { e.preventDefault(); confirmPlacement(); }
      else if (key.startsWith('arrow') && selectedPiece) {
        e.preventDefault();
        nudge(key === 'arrowleft' ? -1 : key === 'arrowright' ? 1 : 0, key === 'arrowup' ? -1 : key === 'arrowdown' ? 1 : 0);
      }
      else if (key === 'h') toggleHints();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, showRules, showPause, handleRotate, handleFlip, placement, selectedPiece, deselect, confirmPlacement, nudge, toggleHints, hammerMode, swapMode, pendingBooster, pendingHint]);

  // ---- Starting and leaving games ----

  const startGame = (gameMode: Mode, timeLimit: number | null, opts: { rung?: number; day?: string; first?: Player | null; picks?: PreLevelPick[] } = {}) => {
    // Abandoning an in-progress Saga level (after making at least one move) to start another game
    // counts as a forfeit so pausing to the menu cannot be used to dodge losing a life.
    const existing = saved ?? loadGame();
    if (
      existing &&
      existing.mode === 'Ladder' &&
      levelCostsLife(existing.ladder ?? 0) &&
      !existing.state.gameOver &&
      existing.state.placedHistory.some(p => p.playerId === 1)
    ) {
      setLives(spendLife());
      recordLevelFail(existing.ladder ?? 0);
    }
    if (gameMode === 'Ladder' && levelCostsLife(opts.rung ?? 0)) {
      const curLives = livesState();
      setLives(curLives);
      if (curLives.count <= 0 && !curLives.unlimited) {
        setShowLives(true);
        return;
      }
    }
    // Pre-level picks are paid for once the level is sure to start
    let picks: PreLevelPick[] = gameMode === 'Ladder' ? validPicks(opts.picks ?? [], getLevel(opts.rung ?? 0).boss) : [];
    if (picks.length) {
      const left = spendCoins(preLevelCost(picks));
      if (left === null) {
        showToast('Not enough coins for those picks');
        picks = [];
      } else setCoins(left);
    }
    gameIdRef.current += 1;
    const capturedId = gameIdRef.current;
    setGameId(capturedId);
    const challenge = gameMode === 'Daily' ? dailyChallenge(opts.day ?? dateKey()) : null;
    if (challenge) {
      // Three tries a day; each one is spent as it starts
      if (dailyStatus(loadProgress().dailyTries[challenge.key]).done) {
        showToast('No daily tries left. New board tomorrow!');
        return;
      }
      setProgress(startDailyTry(challenge.key));
    }
    // Daily uses a deterministic first player so everyone shares identical opening conditions
    const first: Player = challenge ? dailyFirstPlayer(challenge.key) : opts.first ?? coinFlip();
    saveGame(null);
    setSaved(null);
    setMode(gameMode);
    setLesson(null);
    setUsedBoosters([]);
    setHeadStartBusy(false);
    if (gameMode === 'Ladder') setLadderRung(opts.rung ?? 0);
    setDailyKey(challenge?.key ?? null);
    resetUi();
    if (gameMode === 'Ladder') {
      const l = getLevel(opts.rung ?? 0);
      // Losing here again and again brings free extra pieces and takes away the rival's handicaps
      const help = levelHelp(levelFails(l.index));
      const rivalOpens = l.rivalFirst && !help.waiveHandicap;
      const rivalHeadStart = help.waiveHandicap ? 0 : l.headStart;
      // Rival Naps: a rival that would open loses that move; otherwise it skips its first turn
      const naps = picks.includes('skip');
      const opener: Player = rivalOpens && !naps ? 2 : 1;
      // Show a one-time explanation modal before Turn 1 whenever a Saga level introduces a new board element
      const present: MechanicId[] = [];
      if (l.rocks.length) present.push('rock');
      if (l.gems.length) present.push('gem');
      if (l.voids.length) present.push('shape');
      if (l.water.length) present.push('water');
      if (l.ice.length) present.push('ice');
      const seen = new Set(loadSeenMechanics());
      // A booster arriving on this level comes with one on the house, given (and marked seen) right away
      const newBoosters = BOOSTERS.filter(b => boosterUnlocked(b.id, l.index) && !seen.has(`booster-${b.id}`));
      if (newBoosters.length) {
        const ids = newBoosters.map(b => `booster-${b.id}` as MechanicId);
        markMechanicsSeen(ids);
        setBoosters(awardBoosters(Object.fromEntries(newBoosters.map(b => [b.id, 1]))));
        present.push(...ids);
      }
      setMechanicIntro(present.filter(id => isBoosterIntro(id) || !seen.has(id)));
      const gifts = giftPieces(help.gifts);
      const waivedExtras = help.waiveHandicap && (l.rivalHand.length > l.hand.length || l.rivalFirst || l.headStart > 0);
      if (gifts.length) window.setTimeout(() => showToast(`🎁 Tough level! Free ${help.gifts.map(g => g === 'pocket' ? 'Wild Square' : 'Core Bridge').join(' & ')}${waivedExtras ? `, and ${l.rival.name} loses its edge` : ''} this try`), 600);
      const initial = createInitialState(l.timeLimit, opener, l.rocks, {
        size: l.size,
        pieces: [...l.hand, ...gifts, ...(picks.includes('bridge') ? [makeBridgePiece('pre-CB')] : [])],
        // Waived help takes away the rival's extra pieces too
        pieces2: help.waiveHandicap ? l.rivalHand.filter(p => l.hand.some(h => h.id === p.id)) : l.rivalHand,
        voids: l.voids,
        water: l.water,
        ice: l.ice,
        gems: l.gems,
      });
      loadState({ ...initial, currentPlayer: opener, lastPlacement: null });
      if (naps && !rivalOpens) rivalSkipRef.current = 1;
      if (picks.length) {
        const names = picks.map(id => PRE_LEVEL.find(p => p.id === id)!.name).join(', ');
        window.setTimeout(() => showToast(`✨ ${names} on!`), 500);
      }
      const headStartPick = picks.includes('headStart');
      if (rivalHeadStart > 0 || headStartPick) {
        // Compute head-start placements off the main thread in the AI worker
        setHeadStartBusy(true);
        (async () => {
          let s = initial;
          for (let k = 0; k < rivalHeadStart; k++) {
            const m = await requestAIMove({
              player: 2, pieces: s.player2Pieces, opponentPieces: s.player1Pieces,
              board: s.board, history: s.placedHistory, profile: l.profile, gems: s.gems,
            });
            if (gameIdRef.current !== capturedId) return;
            if (!m) break;
            s = placePiece({ ...s, currentPlayer: 2 }, m.piece, m.origin);
          }
          // Head Start: the strongest AI puts your best opening piece down for you
          if (headStartPick) {
            const m = await requestAIMove({
              player: 1, pieces: s.player1Pieces.filter(p => !/^(boost|gift|pre)-/.test(p.id)), opponentPieces: s.player2Pieces,
              board: s.board, history: s.placedHistory, profile: AI_PROFILES.Hard, gems: s.gems,
            });
            if (gameIdRef.current !== capturedId) return;
            if (m) s = placePiece({ ...s, currentPlayer: 1 }, m.piece, m.origin);
          }
          if (gameIdRef.current !== capturedId) return;
          loadState({ ...s, currentPlayer: opener, lastPlacement: null });
          setHeadStartBusy(false);
        })();
      }
    } else if (challenge) {
      setMechanicIntro([]);
      loadState(createInitialState(null, first, challenge.rocks, { size: challenge.size, pieces: challenge.pieces }));
    } else {
      setMechanicIntro([]);
      const qb = makeQuickBoard(prefs.boardMode, prefs.boardSize);
      const quickPieces = quickHand(prefs.handSize);
      loadState(createInitialState(timeLimit, first, qb.rocks, {
        size: prefs.boardSize,
        pieces: quickPieces,
        voids: qb.voids,
        water: qb.water,
        ice: qb.ice,
        gems: qb.gems,
      }));
    }
    announceFirst.current = challenge ? false : opts.first ? 'loser' : 'coin';
    setUndoStack([]);
    setView('game');
  };

  const resumeGame = () => {
    if (!saved) return;
    gameIdRef.current += 1;
    setGameId(gameIdRef.current);
    setMode(saved.mode);
    setLesson(null);
    setHeadStartBusy(false);
    setUsedBoosters(saved.usedBoosters ?? []);
    if (saved.ladder !== undefined) setLadderRung(saved.ladder);
    setDailyKey(saved.daily ?? null);
    resetUi();
    loadState(withScores(saved.state));
    setUndoStack(saved.undo.map(withScores));
    setView('game');
  };

  const startLesson = (index: number, which: 'tutorial' | 'puzzles' = 'tutorial') => {
    gameIdRef.current += 1;
    setGameId(gameIdRef.current);
    setTrack(which);
    setLesson(index);
    setLessonDone(false);
    setHeadStartBusy(false);
    resetUi();
    loadState(lessonState((which === 'puzzles' ? PUZZLES : LESSONS)[index]));
    setUndoStack([]);
    setView('game');
  };

  const nextLesson = () => {
    if (lesson === null) return;
    if (lesson + 1 < trackList.length) startLesson(lesson + 1, track);
  };

  const finishTutorial = (openNext: boolean) => {
    updatePrefs({ tutorialDone: true });
    const leveledUp = tutorialLeveledUpRef.current;
    tutorialLeveledUpRef.current = false;
    goToMenu();
    setHomeTab('home');
    if (openNext || leveledUp) {
      setLevelUpAnim({ from: 0, to: 1, stars: 3, autoOpenNext: openNext });
      sfx.levelUp();
    }
  };

  // Daily Puzzles share the Daily Mini's three tries: each start or reset after a move spends one
  const recordDailyPuzzleLoss = (key: string) => recordGame({
    won: false, score: gameState.scores[1], enclosures: gameState.breakdown[1].surround / 2,
    core: gameState.breakdown[1].core, daily: key, dailyResult: 'L',
  });
  const dailyPuzzleUnderway = () => !!puzzle && !!dailyKey && !lessonDone && !puzzleFailed;
  const startDailyPuzzle = () => {
    const day = dailyChallenge();
    if (!day.puzzle) return;
    if (dailyStatus(loadProgress().dailyTries[day.key]).done) {
      showToast('No puzzle tries left. New puzzle tomorrow!');
      return;
    }
    setProgress(startDailyTry(day.key));
    startLesson(Math.max(0, PUZZLES.findIndex(p => p.id === day.puzzle!.id)), 'puzzles');
    setDailyKey(day.key);
  };
  const resetPuzzle = () => {
    if (lesson === null) return;
    // Nothing placed yet: start over on the same try
    if (!puzzle || !dailyKey || puzzleMovesMade(gameState) === 0) {
      startLesson(lesson, track);
      return;
    }
    if (dailyPuzzleUnderway()) setProgress(recordDailyPuzzleLoss(dailyKey).progress);
    startDailyPuzzle();
  };

  const goToMenu = () => {
    // Leaving a Daily Puzzle part way through loses that try
    if (dailyPuzzleUnderway()) recordDailyPuzzleLoss(dailyKey!);
    gameIdRef.current += 1;
    setGameId(gameIdRef.current);
    setHeadStartBusy(false);
    persistRef.current();
    if (isOnline) {
      closeLink();
      clearOnlineGame(TAB_ID);
      setOnline({ status: 'idle' });
    }
    setLesson(null);
    setLessonDone(false);
    setSaved(loadGame());
    setDaily(dailyChallenge());
    setCanSpin(canSpinToday());
    setBoosters(loadBoosters());
    setLives(livesState());
    setProgress(loadProgress());
    setHomeTab('home');
    setView('landing');
  };

  const rematch = () => {
    if (!isOnline) {
      // Levels and the Daily keep their own opener; other games give the loser the first move
      const first = mode === 'Ladder' || mode === 'Daily' ? null : rematchFirst();
      startGame(mode, gameState.timeLimit, { rung: ladderRung, day: dailyKey ?? undefined, first });
    } else if (online.role === 'host') {
      hostStart(gameState.timeLimit, rematchFirst());
    } else {
      linkRef.current?.send({ t: 'rematch' });
      setRematchAsked(true);
    }
  };

  const boardTheme = useMemo(() => themeById(prefs.theme), [prefs.theme]);
  const skinId = useMemo(() => skinById(prefs.skin).id, [prefs.skin]);
  const trayPlayer = localPlayer ?? gameState.currentPlayer;
  const trayPieces = localPlayer ? (localPlayer === 1 ? gameState.player1Pieces : gameState.player2Pieces) : currentPieces;
  const trayPiecesWithSelected = useMemo(
    () => trayPieces.map(p => (p.id === selectedPiece?.id && (humanCanAct || isAITurn) ? selectedPiece : p)),
    [trayPieces, selectedPiece, humanCanAct, isAITurn]
  );

  const smashRockRef = useRef(handleSmashRock);
  smashRockRef.current = handleSmashRock;
  const onSmashRockStable = useCallback((cell: Point) => smashRockRef.current(cell), []);
  const removePieceRef = useRef(handleRemovePiece);
  removePieceRef.current = handleRemovePiece;
  const onRemovePieceStable = useCallback((instanceId: string) => removePieceRef.current(instanceId), []);
  const blastAimCells = useMemo(
    () => (hammerMode && blastAim ? blastArea(blastAim, gameState.board.length) : null),
    [hammerMode, blastAim, gameState.board.length]
  );

  const background = (
    <div className="app-bg fixed inset-0 -z-10 overflow-hidden pointer-events-none" aria-hidden>
      {/* Gradient orbs are ~1.67x the old blurred circles' size, centred on the same spots, to cover the blur's spread */}
      <div className="bg-orb" style={{ width: 480, height: 480, top: -160, left: -160, ['--c' as string]: '#7dd3fc', ['--dur' as string]: '18s', ['--ox' as string]: '36px', ['--oy' as string]: '28px' }} />
      <div className="bg-orb" style={{ width: 532, height: 532, bottom: -186, right: -170, ['--c' as string]: '#f472b6', ['--dur' as string]: '22s', ['--ox' as string]: '-32px', ['--oy' as string]: '-26px' }} />
      <div className="bg-orb" style={{ width: 372, height: 372, top: 'calc(33.333% - 74px)', right: 'calc(25% - 74px)', ['--c' as string]: '#a78bfa', ['--dur' as string]: '16s', ['--ox' as string]: '-24px', ['--oy' as string]: '30px' }} />
      <div className="absolute inset-0 bg-pattern" />
    </div>
  );

  // Must stay above the `view === 'landing'` early return (Rules of Hooks).
  useEffect(() => {
    if (isAITurn && !aiTipSeen) {
      aiTipShownThisTurnRef.current = true;
    } else if (!isAITurn && aiTipShownThisTurnRef.current) {
      aiTipShownThisTurnRef.current = false;
      setAiTipSeen(true);
      kvSet('polybound-ai-tip-seen', '1');
    }
  }, [isAITurn, aiTipSeen]);

  const liveRegion = <div className="sr-only" role="status" aria-live="polite">{announcement}</div>;

  if (view === 'landing') {
    const fullBleed = homeTab === 'home';
    return (
      <div className={`screen landing-screen app-bg flex flex-col items-center ${fullBleed ? 'p-0 sm:py-4 sm:px-4' : 'landing-padded px-0 pb-0'}`}>
        {!fullBleed && background}
        <Landing
          prefs={prefs}
          onPrefs={updatePrefs}
          stats={stats}
          saved={saved}
          online={lobby}
          onStart={() => startGame(prefs.mode, prefs.timeLimit)}
          onResume={resumeGame}
          canSpin={canSpin}
          onSpin={() => { sfx.tap(); setShowSpin(true); }}
          lives={lives}
          onLives={() => { sfx.tap(); setShowLives(true); }}
          coins={coins}
          onCoins={() => { sfx.tap(); setHomeTab('shop'); }}
          tab={homeTab}
          onTab={t => {
            sfx.tap();
            if (homeTab === 'quick' && t !== 'quick' && (online.status === 'hosting' || online.status === 'joining')) {
              lobby.onCancel();
            }
            setHomeTab(t);
          }}
          levelUpAnim={levelUpAnim}
          onLevelUpDone={() => {
            const doneAnim = levelUpAnim;
            setLevelUpAnim(null);
            if (doneAnim?.autoOpenNext) setIntroLevel(doneAnim.to);
          }}
          pages={{
            shop: <BoosterShop page boosters={boosters} onBought={() => { setBoosters(loadBoosters()); setCoins(coinBalance()); }} />,
            profile: (
              <ProfilePage
                section={profileSection}
                onSection={s => { sfx.tap(); setProfileSection(s); }}
                progress={progress}
                theme={prefs.theme}
                skin={prefs.skin}
                onEquip={updatePrefs}
              />
            ),
          }}
          progress={progress}
          daily={daily}
          onDaily={() => {
            sfx.tap();
            if (daily.puzzle) {
              startDailyPuzzle();
            } else if (saved?.mode === 'Daily' && saved.daily === daily.key) {
              resumeGame();
            } else {
              startGame('Daily', null, { day: daily.key });
            }
          }}
          onLadderPlay={rung => { sfx.tap(); setIntroLevel(rung); }}
          onSettings={() => { sfx.tap(); setShowSettings(true); }}
        />
        {import.meta.env.DEV && (
          <DevLevels stars={progress.stars} onPick={index => {
            sfx.tap();
            if (!livesState().unlimited) setLives(grantUnlimited(24 * 60 * 60 * 1000));
            setIntroLevel(index);
          }} />
        )}
        {showSpin && (
          <SpinWheelModal
            boosters={boosters}
            onClaimed={inv => {
              setBoosters(inv);
              setHints(hintBalance());
              setCoins(coinBalance());
              setLives(grantLife(1));
              setCanSpin(false);
              if (isNotificationsSupported()) {
                void maybePromptNotifications(notifContextRef.current).then(status => {
                  setNotifsOn(status.enabled);
                  setNotifsDenied(status.denied);
                });
              }
            }}
            onClose={() => setShowSpin(false)}
          />
        )}
        {showLives && <LivesModal lives={lives} onRefilled={() => { setLives(livesState()); setCoins(coinBalance()); }} onClose={() => setShowLives(false)} />}
        {showBoosterShop && (
          <BoosterShop
            boosters={boosters}
            onBought={() => { setBoosters(loadBoosters()); setCoins(coinBalance()); }}
            focus={shopFocus}
          onClose={() => setShowBoosterShop(false)}
          />
        )}
        {showSettings && (
          <SettingsModal
            sound={!muted} onSound={on => { setMuted(!on); setMutedState(!on); }}
            hapticsOn={hapticsOn} onToggleHaptics={toggleHaptics}
            music={!musicMuted} onMusic={on => { setMusicMuted(!on); setMusicMutedState(!on); }}
            hints={prefs.showHints} onHints={on => updatePrefs({ showHints: on })}
            calm={prefs.reduceMotion} onCalm={on => updatePrefs({ reduceMotion: on })}
            notifications={notifsOn}
            notificationsDenied={notifsDenied}
            onNotifications={isNotificationsSupported() ? on => {
              void setNotificationsEnabled(on, notifContextRef.current).then(status => {
                setNotifsOn(status.enabled);
                setNotifsDenied(status.denied);
              });
            } : undefined}
            gcPlayer={gcPlayer}
            onOpenShop={() => { setShowSettings(false); setHomeTab('shop'); }}
            onTutorial={() => { setShowSettings(false); startLesson(0); }}
            onRules={() => { setShowSettings(false); setShowRules(true); }}
            onLocker={() => { setShowSettings(false); setProfileSection('style'); setHomeTab('profile'); }}
            onClose={() => setShowSettings(false)} />
        )}
        {showRules && <RulesModal onClose={() => setShowRules(false)} onTutorial={() => { setShowRules(false); startLesson(0); }} />}
        {introLevel !== null && (
          <LevelIntro level={getLevel(introLevel)} best={progress.stars[introLevel] ?? 0}
            resume={introLevel !== 0 && saved?.mode === 'Ladder' && saved.ladder === introLevel}
            boosters={boosters}
            fails={levelFails(introLevel)}
            coins={coins}
            lives={lives}
            onLives={() => { setIntroLevel(null); setShowLives(true); }}
            onPlay={(picks: PreLevelPick[] = []) => {
              const rung = introLevel;
              setIntroLevel(null);
              if (rung === 0) startLesson(0, 'tutorial');
              else if (saved?.mode === 'Ladder' && saved.ladder === rung) resumeGame();
              else startGame('Ladder', null, { rung, picks });
            }}
            onClose={() => setIntroLevel(null)} />
        )}
        {liveRegion}
        {showSplash && <SplashLoader onDone={handleSplashDone} />}
      </div>
    );
  }

  const winnerColor = gameState.winner === 1 ? PLAYER_COLORS[1] : gameState.winner === 2 ? PLAYER_COLORS[2] : null;
  // A level with a continue on offer isn't lost yet
  const endTitle = continueOffer || removeMode ? 'Keep going!'
    : levelResult && gameState.winner === localPlayer && !levelResult.goalMet
    ? 'Goal missed'
    : gameState.winner === 'Draw'
    ? 'Draw'
    : localPlayer ? (gameState.winner === localPlayer ? 'Victory' : 'Defeat')
      : gameState.winner ? `${playerName(gameState.winner)} wins` : '';
  const loserName = gameState.winner && gameState.winner !== 'Draw' ? playerName(opponentOf(gameState.winner)) : '';
  const endSubtitle = gameState.endReason === 'timeout'
    ? `${loserName} ran out of time`
    : gameState.endReason === 'resign'
      ? `${loserName} resigned`
      : 'No moves remain';
  const record = recordText(mode, stats);
  const opponentLeft = isOnline && online.status === 'closed';
  const nextRung = levelResult && levelResult.stars > 0 && ladderRung + 1 < LEVEL_COUNT ? ladderRung + 1 : null;
  const rewardLine = level && levelResult
    ? levelResult.stars > 0
      ? `Level ${level.number} cleared! ${'★'.repeat(levelResult.stars)}${'☆'.repeat(3 - levelResult.stars)}${outcome?.ladderUp && level.number < LEVEL_COUNT ? ` · Level ${level.number + 1} unlocked` : level.number === LEVEL_COUNT ? ' · You cleared every level!' : ''}`
      : gameState.winner === localPlayer && level.goal
        ? `You won, but the goal wasn't met. Try again!`
        : `${level.rival.name}: ${level.rival.taunt}`
    : null;
  const dailyDay = mode === 'Daily' && dailyKey && outcome ? dailyStatus(outcome.progress.dailyTries[dailyKey]) : null;
  const shareDaily = mode === 'Daily' && dailyKey && gameState.gameOver && outcome ? () =>
    dailyShareText(outcome.progress, dailyKey, `vs ${dailyChallenge(dailyKey).rival.name}`, publicUrl()) : null;
  const shareDailyPuzzle = async () => {
    if (!puzzle || !dailyKey) return;
    const text = dailyShareText(loadProgress(), dailyKey, `Puzzle: ${puzzle.title}`, publicUrl());
    if (await shareOrCopy({ text }) === 'copied') {
      setPuzzleCopied(true);
      setTimeout(() => setPuzzleCopied(false), 1800);
    }
  };
  const dailyNote = dailyDay
    ? dailyDay.won
      ? `Daily done in ${dailyDay.used}/${DAILY_TRIES}. New board tomorrow!`
      : dailyDay.left > 0
        ? `${dailyDay.left} ${dailyDay.left === 1 ? 'try' : 'tries'} left today`
        : 'Out of tries. New board tomorrow!'
    : null;


  const statusText = gameState.gameOver
    ? 'Game over'
    : inLesson && lessonDone
      ? 'Lesson complete'
      : guideStatus
        ? guideStatus
      : isAITurn || headStartBusy
        ? !aiTipSeen
          ? `${playerName(2)} is thinking… (browse pieces while you wait)`
          : `${playerName(2)} is thinking…`
        : isRemoteTurn
          ? opponentLeft ? 'Opponent left' : linkDropped ? 'Reconnecting…' : 'Opponent’s turn'
          : !selectedPiece
            ? `${localPlayer ? 'Your turn' : playerName(gameState.currentPlayer)}: pick or drag a piece`
            : !placement && invalidReason && hoverCell
              ? invalidText(invalidReason)
            : placement
              ? currentMoveIsValid ? 'Confirm, or drag / tap to adjust' : invalidReason ? invalidText(invalidReason) : "Can't go there: drag to adjust"
              : isFirstMove
                ? 'Touch your home row'
                : 'Connect corner to corner';

  const currentLesson = lesson !== null ? trackList[lesson] : null;

  return (
    <div className="screen game-shell flex flex-col items-center px-1.5 pt-2 lg:pt-4">
      {level ? (
        // Level games are played in their world's colours, like the map
        <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none" aria-hidden
          style={{ background: `linear-gradient(180deg, ${WORLDS[level.world].sky[0]}, ${WORLDS[level.world].sky[1]})` }}>
          <div className="absolute inset-0 bg-pattern opacity-30" />
        </div>
      ) : background}
      {/* Subtle turn-reactive ambient lighting overlay */}
      {!gameState.gameOver && (
        <div
          className="fixed inset-0 -z-10 pointer-events-none transition-opacity duration-700"
          aria-hidden
          style={{
            background: `radial-gradient(85% 55% at 50% ${gameState.currentPlayer === 1 ? '88%' : '12%'}, ${PLAYER_COLORS[gameState.currentPlayer].glow}, transparent 68%)`,
            opacity: 0.42,
          }}
        />
      )}
      <div className="game-hud relative z-20 w-[calc(100%+12px)] -mx-1.5 -mt-2 lg:-mt-4 px-2.5 pb-1.5 flex flex-col items-center shrink-0 rounded-b-[22px]">
      <div className="w-full max-w-[560px] flex items-center gap-2 shrink-0">
        <ScoreCard state={gameState} p={1} name={playerName(1)} localPlayer={localPlayer} />
        <span className="hidden sm:inline font-display text-lg text-[#ffd23f] txt-pop" aria-hidden>VS</span>
        <ScoreCard state={gameState} p={2} name={playerName(2)} avatar={rivalAvatar(playerName(2))} localPlayer={localPlayer} pulseKey={rivalPulseKey} reaction={vsAI ? rivalReaction : null} />
        <button onClick={() => setShowPause(true)} className="btn3d btn-indigo btn-icon !w-11 !h-11 !rounded-xl self-center" aria-label={isOnline ? 'Menu' : 'Pause'}>
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden><rect x="4.5" y="3.5" width="4" height="13" rx="1.5" /><rect x="11.5" y="3.5" width="4" height="13" rx="1.5" /></svg>
        </button>
      </div>

      {!inLesson && <CoreBar state={gameState} playerName={playerName} />}

      {level && <LevelStrip level={level} state={gameState} goalStatus={goalStatus} />}
      </div>

      {currentLesson && lesson !== null && (
        <div className={`panel-light w-full max-w-[560px] mt-1.5 px-3 ${lessonDone ? 'py-1.5' : 'py-2'} rounded-2xl transition-colors shrink-0 pop-in ${lessonDone ? '!bg-gradient-to-b !from-white !to-[#dcffd0]' : ''}`}
          aria-live="polite">
          <div className="flex items-center justify-between gap-3 mb-1">
            <h2 className={`font-display text-[17px] leading-none ${lessonDone ? 'text-[#1a8f2a]' : puzzleFailed ? 'text-[#c4102e]' : 'text-[#3b2fae]'}`}>
              {lessonDone ? (puzzle ? 'Daily Puzzle Solved!' : 'Nice!') : puzzleFailed ? 'Out of moves' : puzzle ? `Daily Puzzle: ${currentLesson.title}` : currentLesson.title}
            </h2>
            {puzzle ? (
              <span className="shrink-0 px-2 rounded-full font-display text-[13px] leading-[20px] text-white bg-[#5b4fd6]">
                {Math.max(0, puzzle.moves - puzzleMovesMade(gameState))} / {puzzle.moves} {puzzle.moves === 1 ? 'move' : 'moves'}
              </span>
            ) : (
              <span className="flex gap-1" aria-label={`Lesson ${lesson + 1} of ${LESSONS.length}`}>
                {LESSONS.map((_, i) => (
                  <span key={i} className={`w-2.5 h-2.5 rounded-full ${i < lesson || (i === lesson && lessonDone) ? 'bg-[#2fbf3a]' : i === lesson ? 'bg-[#ffbe0b]' : 'bg-[#cdd2f5]'}`} />
                ))}
              </span>
            )}
          </div>
          <p className={`text-[13px] shorter:text-xs text-[#2b2272] font-bold leading-snug ${currentLesson.guide?.coach && !lessonDone ? 'min-h-[3lh]' : ''}`}>
            {lessonDone ? currentLesson.success : puzzleFailed ? "That didn't reach the goal. Reset and try another line."
              : currentLesson.guide?.coach && coachStep ? coachDetail[coachStep] : currentLesson.goal}
          </p>
          {currentLesson.guide?.coach && !lessonDone && (() => {
            // Pick, turn, drop, confirm: the four steps of every move, with the current one lit up
            const order = ['pick', 'turn', 'place', 'confirm'] as const;
            const at = coachStep ? order.indexOf(coachStep) : 0;
            const steps: { label: string; icon: React.ReactNode }[] = [
              { label: 'Pick', icon: <><circle cx="10" cy="10" r="3.4" /><circle cx="10" cy="10" r="7.2" fill="none" stroke="currentColor" strokeWidth="1.8" opacity="0.75" /></> },
              { label: 'Turn', icon: Icon.rotate },
              { label: 'Drop', icon: <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 1.5v7.5M6.5 5.5 10 9l3.5-3.5" /><rect x="3" y="12" width="14" height="6" rx="1.5" strokeWidth="1.7" strokeDasharray="2.6 1.9" /></g> },
              { label: 'Confirm', icon: Icon.check },
            ];
            return (
              <ol className="mt-2 grid grid-cols-4 gap-1.5" aria-label="Steps for each move">
                {steps.map((st, i) => {
                  const done = i < at, now = i === at;
                  return (
                    <li key={st.label} aria-current={now ? 'step' : undefined}
                      className={`flex items-center justify-center gap-1 h-[30px] rounded-xl font-display text-[12.5px] leading-none transition-all duration-300
                        ${now ? 'text-white bg-gradient-to-b from-[#ffbe0b] to-[#f08a00] shadow-[0_3px_0_#b05f00] scale-[1.06] coach-step-now' : done ? 'text-white bg-gradient-to-b from-[#4fd65a] to-[#22a22e] shadow-[0_2px_0_#167a1f]' : 'text-[#7369c6] bg-[#e7e9ff]'}`}>
                        <Svg className="h-[15px] w-[15px] shrink-0">{done ? Icon.check : st.icon}</Svg>
                        <span>{st.label}</span>
                      </li>
                  );
                })}
              </ol>
            );
          })()}
          {puzzle && (lessonDone || puzzleFailed) && (() => {
            const st = dailyKey ? dailyStatus(progress.dailyTries[dailyKey]) : null;
            return (
              <>
                {st && (
                  <p className="text-[12px] font-extrabold text-[#6b5fb0] mt-1.5">
                    {st.won ? `Solved in ${st.used}/${DAILY_TRIES}. New puzzle tomorrow!`
                      : st.left > 0 ? `${st.left} ${st.left === 1 ? 'try' : 'tries'} left today`
                        : 'Out of tries. New puzzle tomorrow!'}
                  </p>
                )}
                <div className="flex gap-2 mt-2">
                  {st && st.done ? (
                    <button onClick={shareDailyPuzzle} className="btn3d btn-orange flex-1 py-2.5 rounded-xl font-display text-base">
                      {puzzleCopied ? 'COPIED!' : 'SHARE RESULT'}
                    </button>
                  ) : (
                    <button onClick={() => (dailyKey ? startDailyPuzzle() : startLesson(lesson, 'puzzles'))} className="btn3d btn-green flex-1 py-2.5 rounded-xl font-display text-base">
                      {st ? `TRY AGAIN (${st.left} LEFT)` : puzzleFailed ? 'TRY AGAIN' : 'PLAY AGAIN'}
                    </button>
                  )}
                  <button onClick={() => { goToMenu(); setHomeTab('daily'); }} className="btn3d btn-indigo px-4 py-2.5 rounded-xl font-display text-base">BACK TO DAILY</button>
                </div>
              </>
            );
          })()}
          {!puzzle && lessonDone && (
            <div className="flex gap-2 mt-2">
              {lesson + 1 < LESSONS.length ? (
                <button onClick={nextLesson} className="btn3d btn-green flex-1 py-2.5 rounded-xl font-display text-base">NEXT LESSON</button>
              ) : (
                <>
                  <button onClick={() => finishTutorial(true)} className="btn3d btn-green flex-1 py-2.5 rounded-xl font-display text-base">NEXT: LEVEL 2</button>
                  <button onClick={() => finishTutorial(false)} className="btn3d btn-indigo px-4 py-2.5 rounded-xl font-display text-base">MAP</button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      <div ref={boardAreaRef} className="flex-1 min-h-0 w-full flex items-center justify-center py-0.5 rise-in">
        <div className="relative">
          <Board
            size={boardSize}
            board={replayFrame?.board ?? gameState.board}
            placedHistory={replayFrame?.history ?? gameState.placedHistory}
            surrounded={replayFrame?.surrounded ?? gameState.surrounded}
            currentPlayer={gameState.currentPlayer}
            selectedPiece={humanCanAct ? selectedPiece : null}
            previewOrigin={previewOrigin}
            staged={!!placement}
            isValid={currentMoveIsValid}
            invalid={invalidReason}
            gain={previewGain}
            opponentName={playerName(opponentOf(gameState.currentPlayer))}
            lastPlacement={replayFrame ? replayFrame.last : gameState.lastPlacement}
            recent={replayFrame ? (replayFrame.last ? [replayFrame.last] : []) : recentMoves}
            // The words inside the Core say what it is at the start; they fade once you've put your first piece down
            showCoreLabel={inLesson || !hasPlaced(gameState.placedHistory, localPlayer ?? 1)}
            anchors={showHints ? anchors : null}
            guide={boardGuide}
            threats={replayFrame ? null : threats}
            effects={replayFrame ? [] : effects}
            shakeKey={shakeKey}
            invalidShake={invalidShake}
            theme={boardTheme}
            skin={skinId}
            interactive={humanCanAct && !hammerMode}
            svgRef={boardSvgRef}
            onHover={setHoverCell}
            onStage={setPlacement}
            onRotate={handleRotate}
            smashMode={hammerMode}
            blastAim={blastAimCells}
            onSmashRock={onSmashRockStable}
            removable={removeMode ? helpfulRemovals : null}
            onRemovePiece={onRemovePieceStable}
            gems={gameState.gems}
            danger={movesLeft !== null && movesLeft > 0 && movesLeft <= 3 && !gameState.gameOver}
          />

          {(hammerMode || swapMode) && (() => {
            // What the aimed blast would swing, shown before it's fired
            const aimHits = hammerMode && blastAim ? blastTargets(gameState, blastArea(blastAim, gameState.board.length)).length : 0;
            const aimSwing = hammerMode && blastAim ? (() => {
              const after = applyShockwave(gameState, blastAim);
              return after ? swingOf(gameState, after) : 0;
            })() : null;
            return (
              <div role="status" className="absolute top-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3.5 py-1.5 rounded-full font-display text-[13px] whitespace-nowrap text-[#5a2b00] bg-gradient-to-b from-[#ffe27a] to-[#ffb800] shadow-[0_3px_0_#a86a00,0_8px_18px_rgba(20,8,70,0.35)] border-2 border-white pop-in">
                <span>{swapMode
                  ? '⇄ Tap a piece in your hand to trade'
                  : aimSwing === null ? '💥 Tap a spot to aim the Shockwave'
                    : aimSwing > 0 ? `💥 +${aimSwing} swing · tap again to fire`
                      : aimHits ? `💥 Clears ${aimHits} ${aimHits === 1 ? 'rock' : 'rocks'} · tap again to fire` : '💥 Nothing to blast there'}</span>
                <button onClick={clearBoosterModes} className="px-3 py-1.5 rounded-full bg-white/90 text-[#3b2fae] text-[12px] leading-none hover:bg-white">
                  Cancel
                </button>
              </div>
            );
          })()}

          {swapPicker && (
            <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#140846]/55 fade-in" onClick={clearBoosterModes}>
              <div role="dialog" aria-label="Choose a piece to take" className="mx-4 max-w-sm w-full rounded-3xl bg-white p-4 shadow-2xl pop-in" onClick={e => e.stopPropagation()}>
                <div className="font-display text-[17px] text-[#3b2fae] text-center">⇄ Take one of {playerName(2)}'s pieces</div>
                <div className="text-[12px] text-[#6b5fb0] text-center mb-3">They lose it. Next, pick one of yours to give up.</div>
                <div className="grid grid-cols-3 gap-2 max-h-[50vh] overflow-y-auto">
                  {swapChoices(gameState).map(p => (
                    <button key={p.id} onClick={() => chooseSwapTarget(p)}
                      className="flex flex-col items-center gap-1 rounded-2xl border-2 border-[#e4defc] p-2 hover:border-[#7b6cf6] hover:bg-[#f4f1ff]">
                      <PieceGlyph piece={p} player={2} size={56} skin={skinId} />
                      <span className="text-[11px] font-bold text-[#3b2fae]">{p.shape.length} {p.shape.length === 1 ? 'square' : 'squares'}</span>
                    </button>
                  ))}
                </div>
                <button onClick={clearBoosterModes} className="mt-3 w-full py-2 rounded-full bg-[#efeafe] text-[#3b2fae] font-display text-[14px]">Cancel</button>
              </div>
            </div>
          )}

          {stuckOffer && (() => {
            const o = stuckOptions(gameState);
            return (
              <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#140846]/55 fade-in">
                <div role="dialog" aria-label="No moves left" className="mx-4 max-w-xs w-full rounded-3xl bg-white p-4 shadow-2xl pop-in text-center">
                  <div className="font-display text-[18px] text-[#3b2fae]">You're boxed in!</div>
                  <div className="text-[13px] text-[#6b5fb0] mb-3">None of your pieces fit. Use a booster instead of losing your turn?</div>
                  <div className="flex flex-col gap-2">
                    {o.wild && (
                      <button onClick={() => useStuckBooster('pocket')} className="py-2.5 rounded-full font-display text-[15px] text-white bg-gradient-to-b from-[#8f7bff] to-[#5b45e0] shadow-[0_3px_0_#3a28a8]">
                        Use Wild Square ({boosters.pocket})
                      </button>
                    )}
                    {o.bridge && (
                      <button onClick={() => useStuckBooster('bridge')} className="py-2.5 rounded-full font-display text-[15px] text-white bg-gradient-to-b from-[#8f7bff] to-[#5b45e0] shadow-[0_3px_0_#3a28a8]">
                        Use Core Bridge ({boosters.bridge})
                      </button>
                    )}
                    <button onClick={declineStuck} className="py-2 rounded-full bg-[#efeafe] text-[#3b2fae] font-display text-[14px]">Skip my turn</button>
                  </div>
                </div>
              </div>
            );
          })()}

          {removeMode && (
            <div role="status" className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3.5 py-1.5 rounded-full font-display text-[13px] whitespace-nowrap text-[#5a2b00] bg-gradient-to-b from-[#ffe27a] to-[#ffb800] shadow-[0_3px_0_#a86a00,0_8px_18px_rgba(20,8,70,0.35)] border-2 border-white pop-in">
              <span className="inline-flex items-center gap-1.5">
                <img src="./boosters/hammer.png" alt="" aria-hidden draggable={false} className="w-5 h-5 rounded-[5px]" />
                Tap a {playerName(2)} piece to remove it
              </span>
              <button onClick={() => { setRemoveMode(false); setContinueOffer(true); }} className="px-3 py-1.5 rounded-full bg-white/90 text-[#3b2fae] text-[12px] leading-none hover:bg-white">
                Back
              </button>
            </div>
          )}

          {movesWarning !== null && !toast && !callout && !hammerMode && !swapMode && (
            <div key={`moves-${placedCount}-${movesWarning}`} role="status" className="toast pointer-events-none absolute top-3 left-1/2 z-30 inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-display text-[13px] whitespace-nowrap text-[#4a2a00] bg-gradient-to-b from-[#ffe27a] to-[#ffb800] shadow-[0_3px_0_#a86a00]">
              <WarnIcon className="w-4 h-4" />
              <span>Only {movesWarning} {movesWarning === 1 ? 'move' : 'moves'} left</span>
            </div>
          )}

          {callout && (
            <div
              key={callout.key}
              aria-hidden
              className="hero-callout pointer-events-none absolute left-1/2 top-1/2 z-40 flex flex-col items-center"
            >
              <span
                className="px-5 py-2 rounded-2xl border-[3px] border-white font-display text-[26px] sm:text-[32px] leading-none tracking-wide text-white txt-pop whitespace-nowrap"
                style={{
                  background: `linear-gradient(180deg, ${callout.accent[0]}, ${callout.accent[1]})`,
                  boxShadow: `0 6px 0 ${callout.accent[2]}, 0 16px 36px rgba(15, 6, 55, 0.55), inset 0 2px 0 rgba(255,255,255,0.6)`,
                }}
              >
                {callout.title}
              </span>
              {callout.subtitle && (
                <span
                  className="-mt-1.5 px-3.5 py-0.5 rounded-full bg-white font-display text-[13px] text-[#3b2fae] whitespace-nowrap"
                  style={{ boxShadow: '0 3px 0 rgba(25, 10, 75, 0.28)' }}
                >
                  {callout.subtitle}
                </span>
              )}
            </div>
          )}

          {toast && (
            <div key={toast.key} className="toast panel-light absolute -top-2.5 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-full z-30 font-display text-[14px] whitespace-nowrap" aria-hidden>
              {toast.text}
            </div>
          )}

          {(isAIThinking || headStartBusy) && !toast && (
            <div className="panel absolute top-4 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full flex items-center gap-2 z-30 fade-in">
              <span className="thinking-dot" /><span className="thinking-dot" style={{ animationDelay: '0.15s' }} /><span className="thinking-dot" style={{ animationDelay: '0.3s' }} />
              <span className="font-display text-[14px] text-white ml-1 txt-soft">Thinking…</span>
            </div>
          )}

        </div>
      </div>

      <div className="game-sheet w-[calc(100%+12px)] -mx-1.5 px-2.5 pt-2 flex flex-col items-center shrink-0 rounded-t-[22px] z-40">
      <div className="w-full max-w-[560px] flex flex-col gap-2 shrink-0">
        <PieceTray
          player={trayPlayer}
          pieces={trayPiecesWithSelected}
          playable={humanCanAct ? playable : null}
          selectedPieceId={selectedPiece?.id || null}
          onSelectPiece={handleSelect}
          onPiecePointerDown={handleTrayPointerDown}
          disabled={!humanCanAct && !isAITurn}
          label={localPlayer ? 'Your pieces' : `${playerName(gameState.currentPlayer)} pieces`}
          statusText={statusText}
          statusHidden={!!guide?.coach && coachStep === 'pick' && !!suggestedId && !showPause && !showRules}
          skin={skinId}
          gridBudget={trayBudget}
          headerActions={selectedPiece && humanCanAct ? (
            <div className="flex gap-1.5 shrink-0">
              <MiniBtn color="blue" onClick={handleRotate} icon={Icon.rotate} label="Rotate" showLabel={coachStep === 'turn'} coach="rotate" title="Rotate (R / right-click / tap the piece)" />
              <MiniBtn color="blue" onClick={handleFlip} icon={Icon.flip} label="Flip" title="Flip (F)" />
              <MiniBtn color="white" onClick={deselect} icon={Icon.cancel} label="Put back" title="Put the piece back (Esc)" />
              <MiniBtn color="green" onClick={confirmPlacement} disabled={!placement || !currentMoveIsValid} pulse={!!placement && currentMoveIsValid} coach="confirm"
                icon={Icon.check} label={placement ? 'Confirm' : 'Place'} showLabel title="Confirm placement (Enter)" />
            </div>
          ) : inLesson ? (
            puzzle && dailyKey && puzzleMovesMade(gameState) > 0 && dailyStatus(progress.dailyTries[dailyKey]).left === 0
              ? undefined
              : <MiniBtn color="purple" onClick={resetPuzzle} icon={Icon.undo}
                label={puzzle ? (dailyKey && puzzleMovesMade(gameState) > 0 ? `Reset (${dailyStatus(progress.dailyTries[dailyKey]).left} left)` : 'Reset puzzle') : 'Reset lesson'} showLabel
                title={puzzle ? 'Start this puzzle again (uses a try)' : 'Start this lesson again'} />
          ) : boostersAllowed ? (
            <div className="flex gap-1.5 shrink-0">
              {BOOSTERS.filter(b => boosterUnlocked(b.id, ladderRung)).map(b => {
                const used = usedBoosters.includes(b.id);
                const count = boosters[b.id];
                const active = (b.id === 'hammer' && hammerMode) || (b.id === 'swap' && (swapMode || swapPicker)) || pendingBooster === b.id;
                const unavailable = (b.id === 'hammer' && !blastable) || (b.id === 'undo' && undoStack.length === 0) || (b.id === 'swap' && !swappable);
                // An empty booster stays tappable and opens the shop on it
                const empty = count <= 0 && !used;
                const off = !humanCanAct || used || (unavailable && !empty);
                return (
                  <MiniBtn key={b.id} gradient={b.colors} onClick={() => useBooster(b.id)} disabled={off && !active} pressed={active}
                    image={b.image}
                    label={(b.id === 'hammer' && hammerMode) || (b.id === 'swap' && (swapMode || swapPicker)) ? 'Cancel' : pendingBooster === b.id ? 'Confirm' : b.short}
                    showLabel={active} title={`${b.name}: ${b.detail}`}
                    ariaLabel={`${b.name}, ${used ? 'used on this level' : empty ? 'none left, tap to get more' : `${count} left`}`}
                    badge={used ? '✓' : empty ? '+' : count} badgeDone={used} />
                );
              })}
              <MiniBtn color="green" onClick={askHint} disabled={!humanCanAct || hintBusy || gameState.gameOver}
                pressed={pendingHint} image={HINT_ICON_IMAGE}
                label={hintBusy ? 'Thinking' : pendingHint ? 'Confirm' : 'Hint'} showLabel={pendingHint}
                title="Ask the AI for its best move (one free a day)"
                ariaLabel={`Ask AI for a hint, ${hints.total} left`} badge={hints.total || '+'} />
            </div>
          ) : hintsAllowed ? (
            <div className="flex gap-1.5 shrink-0">
              {freeUndoAllowed && (
                <MiniBtn color={undoArmed ? 'red' : 'blue'} onClick={tapUndo} disabled={!humanCanAct || undoStack.length === 0} pressed={undoArmed}
                  icon={undoArmed ? Icon.check : Icon.undo} label={undoArmed ? 'Undo?' : 'Undo'} showLabel
                  title={undoArmed ? 'Tap again to undo your last move' : 'Undo last move'} ariaLabel={undoArmed ? 'Confirm undo' : 'Undo last move'} />
              )}
              <MiniBtn color="purple" onClick={askHint} disabled={!humanCanAct || hintBusy || gameState.gameOver}
                pressed={pendingHint} image={HINT_ICON_IMAGE}
                label={hintBusy ? 'Thinking' : pendingHint ? 'Confirm' : 'Ask AI'} showLabel
                title="Ask the AI for its best move (one free a day)"
                ariaLabel={`Ask AI for a hint, ${hints.total} left`} badge={hints.total || '+'} />
            </div>
          ) : undefined}
        />
      </div>
      </div>

      {guide?.coach && coachStep && !showPause && !showRules && (() => {
        const pointer = coachStep === 'pick' && suggestedId
          ? { target: `[data-piece-id="${suggestedId}"]`, text: 'Tap to pick it up' }
          : coachStep === 'turn'
            ? { target: '[data-coach="rotate"]', text: 'Tap to turn it', align: 'left' as const }
            : coachStep === 'confirm'
              ? { target: '[data-coach="confirm"]', text: 'Tap to place it' }
              : null;
        return pointer ? <CoachPointer key={coachStep} target={pointer.target} text={pointer.text} align={'align' in pointer ? pointer.align : 'center'} /> : null;
      })()}

      {opponentLeft && !gameState.gameOver && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4 bg-[#1c1552]/82 fade-in">
          <div className="panel rounded-3xl text-center p-6 pop-in" role="alert">
            <h2 className="text-3xl font-display mb-2 text-white txt-pop">OPPONENT LEFT</h2>
            <p className="text-sm text-slate-200 mb-6">The connection to your opponent closed.</p>
            <button onClick={goToMenu} className="btn3d btn-green px-8 py-3 font-display text-lg rounded-2xl">MAIN MENU</button>
          </div>
        </div>
      )}

      {reconnecting && !opponentLeft && (
        // The game is paused, not over: whoever went away (a call, a locked phone, a lost signal) can come back
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4 bg-[#1c1552]/78 fade-in">
          <div className="panel rounded-3xl text-center p-6 pop-in max-w-xs" role="status" aria-live="polite">
            <h2 className="text-3xl font-display mb-2 text-white txt-pop">RECONNECTING…</h2>
            <p className="text-sm text-slate-200 mb-6">
              The connection to your opponent dropped. The game is paused{gameState.timeLimit !== null ? ' and the clocks are stopped' : ''}, and it picks up right where it left off when you’re both back.
            </p>
            <button onClick={goToMenu} className="btn3d btn-red px-8 py-3 font-display text-lg rounded-2xl">LEAVE GAME</button>
          </div>
        </div>
      )}

      {gameState.gameOver && finale && (
        // The game is over but the results wait a moment. The banner sits over the tray, which is done with,
        // so it never hides the board; a tap anywhere shows the results now
        <button onClick={endFinale} aria-label={`${endTitle || 'Game over'}. Show results`}
          className="fixed inset-0 z-50 flex items-end justify-center cursor-pointer fade-in"
          style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 40px)' }}>
          <span className="pop-in flex flex-col items-center px-6 py-2.5 rounded-3xl text-[#5a2b00] bg-gradient-to-b from-[#fff071] to-[#ffbe0b] border-[3px] border-white shadow-[0_4px_0_#a86a00,0_14px_30px_rgba(20,8,70,0.45)]">
            <span className="font-display text-[26px] leading-none tracking-wide">{(endTitle || 'Game over').toUpperCase()}</span>
            <span className="mt-1 font-bold text-[12.5px] leading-none">No moves left · tap for results</span>
          </span>
        </button>
      )}

      {gameState.gameOver && continueOffer && !finale && (() => {
        const opts = continueOptions(gameState);
        return (
          <ContinueOffer
            rivalName={playerName(2)}
            behindBy={gameState.scores[2] - gameState.scores[1]}
            reachable={pointsStillReachable(gameState, 1).total}
            closeness={closenessOf(gameState)}
            outOfTime={gameState.endReason === 'timeout'}
            boosters={boosters}
            coins={coins}
            price={continuePrice(continuesUsed.length)}
            options={opts}
            taken={continuesUsed.length}
            max={MAX_CONTINUES}
            costsLife={lifeHeldRef.current}
            onPick={pickContinue}
            onDecline={declineContinue}
          />
        );
      })()}

      {gameState.gameOver && !peek && !finale && replayAt === null && !continueOffer && !removeMode && (
        <Summary
          state={gameState}
          title={endTitle}
          subtitle={endSubtitle}
          titleColor={winnerColor?.primary ?? '#cbd5e1'}
          titleGlow={winnerColor?.glow ?? 'transparent'}
          playerName={playerName}
          localPlayer={localPlayer}
          record={record ? `${modeLabel(mode)}${rival ? ` · ${rival.name}` : ''} · ${record.replace('Your record: ', '')}` : null}
          rating={ratingResult ? { ...ratingResult, tier: ratingTier(ratingResult.rating) } : null}
          outcome={outcome}
          rewardLine={rewardLine}
          dailyKey={mode === 'Daily' ? dailyKey : null}
          share={shareDaily}
          note={dailyNote ?? (level && level.index === FREE_WORLDS * 10 - 1 && levelResult && levelResult.stars > 0
            ? 'World 1 complete! From World 2 on, losing a level costs a life ♥'
            : null)}
          onWeekly={mode === 'Daily' ? () => setShowWeekly(true) : undefined}
          levelStars={levelResult ? levelResult.stars : null}
          boosterReward={boosterReward}
          primary={dailyDay && dailyDay.left === 0 ? null : nextRung !== null
            ? {
              label: `NEXT: LEVEL ${nextRung + 1}`,
              onClick: () => {
                // Return to the main saga map and play the celebratory travel animation up to the next level
                const anim: LevelUpAnim = {
                  from: ladderRung,
                  to: nextRung,
                  stars: levelResult?.stars ?? 1,
                  autoOpenNext: true,
                };
                goToMenu();
                setHomeTab('home');
                setLevelUpAnim(anim);
                sfx.levelUp();
              },
            }
            : opponentLeft ? null
              : {
                label: isOnline && online.role === 'guest' ? (rematchAsked ? 'WAITING FOR HOST…' : 'ASK FOR REMATCH')
                  : dailyDay ? `TRY AGAIN (${dailyDay.left} LEFT)` : (levelResult && !levelResult.stars) ? 'TRY AGAIN' : mode === 'Ladder' ? 'PLAY AGAIN' : 'REMATCH',
                onClick: rematch, disabled: rematchAsked,
              }}
          secondary={nextRung !== null ? { label: 'PLAY AGAIN', onClick: rematch } : null}
          onMenu={() => {
            if (mode === 'Ladder' && outcome?.ladderUp && ladderRung + 1 < LEVEL_COUNT) {
              const anim: LevelUpAnim = {
                from: ladderRung,
                to: ladderRung + 1,
                stars: levelResult?.stars ?? 1,
                autoOpenNext: false,
              };
              goToMenu();
              setHomeTab('home');
              setLevelUpAnim(anim);
              sfx.levelUp();
            } else {
              goToMenu();
            }
          }}
          onPeek={() => setPeek(true)}
          onReplay={gameState.placedHistory.length > 0 ? () => setReplayAt(0) : undefined}
        />
      )}

      {gameState.gameOver && replayAt !== null && replayFrame && (
        <ReplayBar at={replayAt} total={gameState.placedHistory.length} scores={replayFrame.scores}
          mover={replayFrame.last?.playerId ?? null} playerName={playerName}
          onSeek={setReplayAt} onClose={() => setReplayAt(null)} />
      )}

      {gameState.gameOver && peek && !finale && (
        <button onClick={() => setPeek(false)}
          style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 64px)' }}
          className="btn3d btn-yellow fixed left-1/2 -translate-x-1/2 z-50 whitespace-nowrap px-7 py-3 rounded-full font-display text-base pop-in">
          SHOW RESULTS
        </button>
      )}

      {trayDragPiece && (
        <div
          ref={trayDragGhostRef}
          className="fixed top-0 left-0 z-[60] pointer-events-none drop-shadow-[0_10px_14px_rgba(20,8,80,0.55)]"
          style={{ opacity: 0, willChange: 'transform' }}
        >
          <PieceGlyph piece={trayDragPiece} player={trayPlayer} size={72} skin={skinId} />
        </div>
      )}

      {mechanicIntro.length > 0 && (
        <MechanicIntroModal
          mechanics={mechanicIntro}
          onClose={() => {
            markMechanicsSeen(mechanicIntro);
            setMechanicIntro([]);
          }}
        />
      )}
      {showPause && (
        <PauseModal
          online={isOnline}
          sound={!muted} onSound={on => { setMuted(!on); setMutedState(!on); }}
          hapticsOn={hapticsOn} onToggleHaptics={toggleHaptics}
          music={!musicMuted} onMusic={on => { setMusicMuted(!on); setMusicMutedState(!on); }}
          hints={showHints} onHints={on => { if (on !== showHints) toggleHints(); }}
          onRules={() => { setShowPause(false); setShowRules(true); }}
          onResign={!inLesson && !gameState.gameOver ? () => { setShowPause(false); resignNow(); } : undefined}
          onMenu={() => { setShowPause(false); goToMenu(); }}
          onClose={() => setShowPause(false)}
          leaveCostsLife={mode === 'Ladder' && !!level && levelCostsLife(level.index) && !lives.unlimited && gameState.placedHistory.some(p => p.playerId === 1)}
        />
      )}
      {showRules && (
        <RulesModal onClose={() => setShowRules(false)}
          // Leaving a game for the tutorial saves it first, so it can be resumed from the menu
          onTutorial={inLesson || isOnline ? undefined : () => { setShowRules(false); persistRef.current(); startLesson(0); }} />
      )}
      {showWeekly && <WeeklyBoard progress={outcome?.progress ?? progress} onClose={() => setShowWeekly(false)} />}
      {introLevel !== null && (
        <LevelIntro level={getLevel(introLevel)} best={progress.stars[introLevel] ?? 0}
          resume={introLevel !== 0 && saved?.mode === 'Ladder' && saved.ladder === introLevel}
          boosters={boosters}
          fails={levelFails(introLevel)}
          coins={coins}
          lives={lives}
          onLives={() => { setIntroLevel(null); setShowLives(true); }}
          onPlay={(picks: PreLevelPick[] = []) => {
            const rung = introLevel;
            setIntroLevel(null);
            if (rung === 0) startLesson(0, 'tutorial');
            else if (saved?.mode === 'Ladder' && saved.ladder === rung) resumeGame();
            else startGame('Ladder', null, { rung, picks });
          }}
          onClose={() => setIntroLevel(null)} />
      )}
      {showLives && <LivesModal lives={lives} onRefilled={() => { setLives(livesState()); setCoins(coinBalance()); }} onClose={() => setShowLives(false)} />}
      {showBoosterShop && (
        <BoosterShop
          boosters={boosters}
          onBought={() => { setBoosters(loadBoosters()); setCoins(coinBalance()); }}
          focus={shopFocus}
          onClose={() => setShowBoosterShop(false)}
        />
      )}
      {showShop && <HintShop balance={hints} onBought={() => setHints(hintBalance())} onClose={() => setShowShop(false)} />}
      {liveRegion}
    </div>
  );
};

export default App;
