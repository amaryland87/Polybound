import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from 'react';
import { Player, Piece, Point, GameState, ROCK } from './types';
import { PIECES_TEMPLATE, PLAYER_COLORS } from './constants';
import {
  rotatePiece, flipPiece, normalizeShape, isValidMove, applyMove, createInitialState, finishGame,
  getAnchors, hasPlaced, opponentOf, clampOrigin, originAround, pivotOf, ownedCells, isInCore, withScores,
  explainInvalid, moveGain, bridgedSquares, analyzeTurnMoves, enclosureThreats, InvalidReason, placePiece,
} from './utils/gameLogic';
import { AIDifficulty, AIProfile, AI_PROFILES } from './utils/aiLogic';
import { requestAIMove } from './utils/aiClient';
import {
  sfx, isMuted, setMuted, isMusicMuted, setMusicMuted, isHapticsEnabled, setHapticsEnabled,
  initAudioOnGesture, suspendAudioForBackground, resumeAudioFromBackground,
} from './utils/sound';
import {
  Mode, Prefs, SavedGame, loadGame, saveGame, loadPrefs, savePrefs, loadStats, recordResult,
  loadProgress, recordGame, RecordOutcome, startDailyTry,
  markPuzzleSolved, completeTutorialLevel, loadSeenMechanics, markMechanicsSeen,
  clearOnlineGame, loadOnlineGame, ONLINE_SAVE_KEY, parseOnlineGame, saveOnlineGame,
} from './utils/storage';
import { dailyChallenge, dailyFirstPlayer, dateKey, currentStreak } from './utils/daily';
import { themeById, skinById } from './utils/cosmetics';
import { publicUrl, onAppStateChange, shareOrCopy } from './utils/native';
import { kvGet, kvSet } from './utils/kv';
import { replay } from './utils/review';
import { LESSONS, Lesson, lessonState, applyLessonMove, targetCells, matchesTarget, targetOrigin, onTarget } from './utils/lessons';
import CoachPointer from './components/CoachPointer';
import { PUZZLES, puzzleMovesMade } from './utils/puzzles';
import HintShop from './components/HintShop';
import { hintBalance, spendHint, addHints } from './utils/hints';
import {
  BOOSTERS, HINT_ICON_IMAGE, BoosterId, BoosterInventory, loadBoosters, spendBooster, awardBoosters,
  leastHeldBooster, formatBoosterGrant, makePocketPiece, makeBridgePiece, canSpinToday,
} from './utils/boosters';
import SpinWheelModal from './components/SpinWheelModal';
import { LivesSnapshot, livesState, spendLife, grantLife } from './utils/lives';
import LivesModal from './components/LivesModal';
import BoosterShop from './components/BoosterShop';
import { GameCenterPlayer, initGameCenter, reportGameCenterAchievements, submitGameCenterScores } from './utils/gameCenter';
import { identifyRevenueCatUser, initRevenueCat } from './utils/revenuecat';
import { DAILY_TRIES, dailyShareText, dailyStatus } from './utils/weekly';
import { achievementTitle, achievementReward, totalStars as sumStars } from './utils/achievements';
import { getLevel, quickHand, makeQuickBoard, goalMet, goalProgress, goalText, GoalStatus, levelStars, costsLifeOnFinish, LEVEL_COUNT, WORLDS } from './utils/levels';
import { rivalAvatar } from './utils/ladder';
import LevelIntro from './components/LevelIntro';
import AchievementsModal from './components/AchievementsModal';
import WeeklyBoard from './components/WeeklyBoard';
import { connect, Link, LinkHandle, LinkSnapshot, normalizeCode, parseLinkSnapshot, CODE_LENGTH } from './utils/online';
import { NetMessage, applyRemoteMove } from './utils/netProtocol';
import Board, { BoardEffect, applyTouchLift, cellFromPoint, TOUCH_LIFT } from './components/Board';
import PieceTray, { PieceGlyph } from './components/PieceTray';
import { LevelUpAnim } from './components/LevelMap';
import RulesModal from './components/RulesModal';
import Landing, { HomeTab, OnlineLobby, modeLabel, recordText } from './components/Landing';
import Summary from './components/Summary';
import Locker from './components/Locker';
import SettingsModal from './components/SettingsModal';
import PauseModal from './components/PauseModal';
import MechanicIntroModal, { MechanicId } from './components/MechanicIntroModal';
import SplashLoader from './components/SplashLoader';

// On touch screens the finger hides whatever is under it, so a dragged piece is held this far above it
// The AI waits at least this long so its move doesn't appear instantly
const AI_MIN_DELAY = 400;

const formatTime = (seconds: number) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

// What to say when a piece doesn't fit
function invalidText(r: InvalidReason): string {
  switch (r.kind) {
    case 'offboard': return 'Off the board';
    case 'occupied':
      return r.water
        ? 'Only bridge squares can cross water'
        : r.ice
          ? 'Place next to cracked ice to shatter it'
          : r.rock
            ? 'Blocked by a rock'
            : 'Squares are occupied';
    case 'ownEdge': return r.nearCore ? 'Edges can only touch inside the Core' : "Can't share an edge with your piece";
    case 'homeRow': return 'First piece must touch your home row';
    case 'noCorner': return 'Must touch your pieces corner to corner';
  }
}

// Board coordinates as spoken to screen readers: columns A–N from the left, rows 1–14 from Crimson's side
const cellName = (p: Point, n: number) => `${String.fromCharCode(65 + p.x)}${n - p.y}`;

// How long the board stays in view after the last piece before the results appear
const FINALE_MS = 2900;

const Icon = {
  rotate: <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />,
  flip: <path fillRule="evenodd" d="M10 2a1 1 0 011 1v14a1 1 0 11-2 0V3a1 1 0 011-1zM7.3 5.3a.75.75 0 01.2.5v8.4a.75.75 0 01-1.3.5L2.4 10.5a.75.75 0 010-1l3.8-4.2a.75.75 0 011.1 0zm5.4 0a.75.75 0 011.1 0l3.8 4.2a.75.75 0 010 1l-3.8 4.2a.75.75 0 01-1.3-.5V5.8a.75.75 0 01.2-.5z" clipRule="evenodd" />,
  undo: <path fillRule="evenodd" d="M7.7 3.3a1 1 0 010 1.4L5.4 7H11a6 6 0 010 12H9a1 1 0 110-2h2a4 4 0 000-8H5.4l2.3 2.3a1 1 0 11-1.4 1.4l-4-4a1 1 0 010-1.4l4-4a1 1 0 011.4 0z" clipRule="evenodd" />,
  spark: <path d="M10 1.5l1.9 4.6 4.6 1.9-4.6 1.9L10 14.5l-1.9-4.6L3.5 8l4.6-1.9L10 1.5zM15.5 13l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9.9-2.1z" />,
  hint: <path d="M10 2a6 6 0 00-3.5 10.9V15a1 1 0 001 1h5a1 1 0 001-1v-2.1A6 6 0 0010 2zM8 17.5a.5.5 0 01.5-.5h3a.5.5 0 01.5.5 1.5 1.5 0 01-1.5 1.5h-1A1.5 1.5 0 018 17.5z" />,
  check: <path fillRule="evenodd" d="M16.7 5.3a1 1 0 010 1.4l-8 8a1 1 0 01-1.4 0l-4-4a1 1 0 111.4-1.4L8 12.6l7.3-7.3a1 1 0 011.4 0z" clipRule="evenodd" />,
  cancel: <path fillRule="evenodd" d="M4.3 4.3a1 1 0 011.4 0L10 8.6l4.3-4.3a1 1 0 111.4 1.4L11.4 10l4.3 4.3a1 1 0 01-1.4 1.4L10 11.4l-4.3 4.3a1 1 0 01-1.4-1.4L8.6 10 4.3 5.7a1 1 0 010-1.4z" clipRule="evenodd" />,
  flag: <path fillRule="evenodd" d="M3 2a1 1 0 011 1v.3l1.3-.4a8 8 0 015.3.2l.2.1a6 6 0 004 .2l1.9-.6A1 1 0 0118 3.7v8a1 1 0 01-.7 1l-2.3.7a8 8 0 01-5.3-.2l-.2-.1a6 6 0 00-4-.2L4 13.4V18a1 1 0 11-2 0V3a1 1 0 011-1z" clipRule="evenodd" />,
};

const Svg: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = 'h-5 w-5' }) => (
  <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 20 20" fill="currentColor" aria-hidden>{children}</svg>
);

// One square per daily move of yours, for the share: gold for the Core, a burst for an enclosure
function dailyMovesRow(state: GameState, me: Player): string {
  return replay(state).filter(st => st.player === me)
    .map(st => (st.enclosed ? '💥' : st.core ? '🟨' : '🟥')).join('');
}

// Tile colours shared with the menu's tab bar: [top, bottom, edge]
const TILE: Record<string, [string, string, string]> = {
  blue: ['#8fd8ff', '#2f9ff0', '#1a5ea3'],
  green: ['#a6f07a', '#36b04f', '#1c6e30'],
  purple: ['#c9a4ff', '#8152ff', '#4c24b8'],
  yellow: ['#fff071', '#ffbe0b', '#c27a00'],
  red: ['#ff9aa8', '#ff3d5a', '#a3112a'],
  white: ['#ffffff', '#dfe3ff', '#9ea6e3'],
};

// Game control that sits in the piece tray's header line; icon-only unless showLabel, so the status text keeps room
const MiniBtn: React.FC<{
  onClick: () => void; icon?: React.ReactNode; emoji?: string; image?: string; label: string; color?: keyof typeof TILE; gradient?: readonly string[]; disabled?: boolean;
  showLabel?: boolean; title?: string; ariaLabel?: string; badge?: React.ReactNode; badgeDone?: boolean; pressed?: boolean; pulse?: boolean;
  coach?: string; // lets the lesson coach point at this button
}> = ({ onClick, icon, emoji, image, label, color = 'blue', gradient, disabled, showLabel, title, ariaLabel, badge, badgeDone, pressed, pulse, coach }) => {
  const [top, bottom, edge] = gradient ?? TILE[color];
  const dark = !gradient && color === 'white';
  return (
    <button onClick={onClick} disabled={disabled} title={title ?? label} aria-label={ariaLabel ?? label} aria-pressed={pressed}
      data-coach={coach} className="group relative shrink-0 disabled:opacity-40">
      <span className={`relative h-[34px] min-w-[36px] ${showLabel ? (image ? 'pl-1.5 pr-2.5' : 'px-2.5') : image ? 'px-0.5' : 'px-1.5'} rounded-[12px] flex items-center justify-center gap-1 transition-transform group-active:translate-y-[2px] ${pressed ? 'ring-2 ring-[#3b2fae]' : ''} ${pulse ? 'confirm-ready' : ''}`}
        style={{ background: `linear-gradient(180deg, ${top}, ${bottom})`, boxShadow: `0 3px 0 ${edge}, inset 0 1.5px 0 rgba(255,255,255,0.55)`, color: dark ? '#3b2fae' : 'white' }}>
        <span className="shrink-0 flex" aria-hidden>
          {image ? (
            <img src={image} alt="" draggable={false} className={`${showLabel ? 'w-[26px] h-[26px] rounded-[7px]' : 'w-[31px] h-[31px] rounded-[10px]'}`} />
          ) : emoji ? (
            <span className="text-[15px] leading-none">{emoji}</span>
          ) : (
            <Svg className="h-[18px] w-[18px]">{icon}</Svg>
          )}
        </span>
        {showLabel && <span className="font-display text-[12px] leading-none whitespace-nowrap" style={{ textShadow: dark ? 'none' : '0 1px 0 rgba(0,0,0,0.28)' }}>{label}</span>}
        {badge !== undefined && (
          <span className={`absolute -top-1.5 -right-1.5 min-w-[16px] h-[16px] px-1 rounded-full font-display text-[9.5px] leading-[16px] text-center ${badgeDone ? 'bg-[#2fbf3a] text-white' : 'bg-[#ffbe0b] text-[#6e3b00]'}`}
            style={{ boxShadow: '0 1.5px 0 rgba(0,0,0,0.25)' }} aria-hidden>{badge}</span>
        )}
      </span>
    </button>
  );
};

// dropped: mid-game, the link went quiet and is being restored (a phone call, a locked phone, a lost signal)
// Tells this window's saved online game from one another window is playing
const TAB_ID = Math.random().toString(36).slice(2);

type OnlineState = { status: OnlineLobby['status']; role?: 'host' | 'guest'; code?: string; error?: string; dropped?: boolean };

// A room code in the URL (?join=ABCDE) opens the online lobby with it filled in
function takeJoinCode(): string {
  try {
    const params = new URLSearchParams(location.search);
    const code = normalizeCode(params.get('join') ?? '');
    if (params.has('join')) {
      params.delete('join');
      const rest = params.toString();
      history.replaceState(null, '', `${location.pathname}${rest ? `?${rest}` : ''}${location.hash}`);
    }
    return code.length === CODE_LENGTH ? code : '';
  } catch {
    return '';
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
  // The level whose intro card is open
  const [introLevel, setIntroLevel] = useState<number | null>(null);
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

  // Settings of the game on screen (the menu selection can differ while a game is paused)
  const [mode, setMode] = useState<Mode>(prefs.mode);
  const [lesson, setLesson] = useState<number | null>(null);
  const [ladderRung, setLadderRung] = useState(0);
  const [levelUpAnim, setLevelUpAnim] = useState<LevelUpAnim | null>(null);
  const [dailyKey, setDailyKey] = useState<string | null>(null);
  // End of game: what it unlocked and whether the summary is hidden to see the board
  const [outcome, setOutcome] = useState<RecordOutcome | null>(null);
  const [peek, setPeek] = useState(false);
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
  const [usedBoosters, setUsedBoosters] = useState<BoosterId[]>([]);
  const [hammerMode, setHammerMode] = useState(false);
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
    return () => { active = false; };
  }, []);
  // Keep the 15-minute life regen countdown ticking only while visible on the landing screen
  useEffect(() => {
    if (lives.full || view !== 'landing' || !appActive) return;
    const id = window.setInterval(() => setLives(livesState()), 1000);
    return () => clearInterval(id);
  }, [lives.full, view, appActive]);
  // Native Capacitor + Web visibility lifecycle: pause audio/clocks/saves on background, recover on resume
  useEffect(() => onAppStateChange(active => {
    setAppActive(active);
    if (!active) {
      persistRef.current();
      suspendAudioForBackground();
    } else {
      resumeAudioFromBackground();
      setLives(livesState());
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
  const aiProfile: AIProfile = level ? level.profile : rival ? rival.profile : AI_PROFILES[(mode as AIDifficulty)] ?? AI_PROFILES.Medium;
  // Where you stand on the level's goal (and its stars)
  const goalStatus: GoalStatus = {
    core: gameState.breakdown[1].core,
    enclosed: gameState.breakdown[1].surround / 2,
    margin: gameState.scores[1] - gameState.scores[2],
    placed: gameState.placedHistory.filter(p => p.playerId === 1).length,
    ownEnclosed: gameState.placedHistory.filter(p => p.playerId === 1 && gameState.surrounded.includes(p.instanceId)).length,
  };
  const levelResult = level && gameState.gameOver
    ? { goalMet: goalMet(level.goal, goalStatus), stars: levelStars(level, gameState.winner === 1, goalMet(level.goal, goalStatus), goalStatus.margin) }
    : null;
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
  const isFirstMove = !hasPlaced(gameState.placedHistory, gameState.currentPlayer);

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

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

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
  const announceFirst = useRef(false);

  const beginOnlineGame = (timeLimit: number | null, first: Player, size: number, pieceIds: string[]) => {
    const pieces = PIECES_TEMPLATE.filter(p => pieceIds.includes(p.id));
    gameIdRef.current += 1;
    setGameId(gameIdRef.current);
    setMode('Online');
    setLesson(null);
    resetUi();
    loadState(createInitialState(timeLimit, first, [], { size, pieces: pieces.length ? pieces : PIECES_TEMPLATE }));
    announceFirst.current = true;
    setUndoStack([]);
    setOnline(o => ({ ...o, status: 'playing', error: undefined }));
    setView('game');
  };

  // Host only: start a game (or rematch) and tell the guest
  const hostStart = (timeLimit: number | null) => {
    const first = coinFlip();
    const size = prefs.boardSize;
    const pieces = quickHand(prefs.handSize).map(p => p.id);
    linkRef.current?.send({ t: 'start', timeLimit, first, size, pieces });
    beginOnlineGame(timeLimit, first, size, pieces);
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
          if (online.role === 'guest') beginOnlineGame(msg.timeLimit, msg.first, msg.size, msg.pieces);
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
            hostStart(stateRef.current.timeLimit);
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
    if (view !== 'game' || !isAITurn || mechanicIntro.length > 0) return;
    let cancelled = false;
    let timer = 0;
    const capturedId = gameIdRef.current;
    const s = stateRef.current;
    const started = performance.now();
    setIsAIThinking(true);
    requestAIMove({
      player: 2, pieces: s.player2Pieces, opponentPieces: s.player1Pieces, board: s.board, history: s.placedHistory,
      profile: aiProfile,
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
  }, [view, isAITurn, gameState.turn, mode, gameId, mechanicIntro.length]);

  // Chess-clock countdown for the player to move (the AI's clock doesn't run).
  // Uses wall-clock deltas so iOS timer throttling never causes drift, and pauses offline clocks on background.
  const clockOwner = isOnline ? localPlayer : null;
  const clockPaused = isAIThinking || headStartBusy || lessonDone || mechanicIntro.length > 0 || (isOnline && (online.status !== 'playing' || online.dropped || !appActive)) || (!isOnline && (showPause || showRules || !appActive));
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
      if (vsAI && placed.playerId === 2) sfx.aiMove();
      else sfx.place(placed.playerId);
      const cells = ownedCells(placed, gameState.board);
      const gained = gameState.breakdown[placed.playerId].core - prev.breakdown[placed.playerId].core;
      if (gained > 0) {
        sfx.core(gained);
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
      if (byScorer[mover] > 1) showToast(`${combo}  +${byScorer[mover] * 2}`);
      else if (byScorer[mover]) showToast(`${playerName(mover)} enclosed ${pieces(byScorer[mover])}  +${byScorer[mover] * 2}`);
      else showToast(`${playerName(mover)} boxed in ${byScorer[opponentOf(mover)] > 1 ? 'their own pieces' : 'their own piece'}  +${byScorer[opponentOf(mover)] * 2} ${playerName(opponentOf(mover))}`);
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
      const result = w === 'Draw' ? 'draws' : (localPlayer ?? 1) === w ? 'wins' : 'losses';
      setStats(recordResult(mode, result));
      if (localPlayer) {
        // Progress, unlocks, ladder and streak only count games with a player at this screen
        const me = gameState.breakdown[localPlayer];
        const rec = recordGame({
          won: w === localPlayer, score: gameState.scores[localPlayer], enclosures: me.surround / 2, core: me.core,
          ...(mode === 'Ladder' ? { ladder: ladderRung, levelStars: levelResult?.stars ?? 0 } : {}),
          ...(mode === 'Daily' && dailyKey ? {
            daily: dailyKey,
            dailyResult: `${w === localPlayer ? 'W' : w === 'Draw' ? 'D' : 'L'}${gameState.scores[localPlayer]}-${gameState.scores[localPlayer === 1 ? 2 : 1]}`,
            moves: dailyMovesRow(gameState, localPlayer),
          } : {}),
        });
        setOutcome(rec);
        setProgress(rec.progress);
        // Only defeat or resignation on Saga levels (2–100) costs 1 life; beating the rival keeps your life
        if (mode === 'Ladder' && level && level.index > 0 && costsLifeOnFinish(w === localPlayer)) {
          setLives(spendLife());
        }
        // Earn boosters from Boss clears, first-time 3-star clears, Daily first wins, and Achievements
        const grant: Partial<BoosterInventory> = {};
        let bonusHints = 0;
        let lifeGranted = false;
        if (mode === 'Ladder' && level) {
          if (level.boss && rec.ladderUp) {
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
        }
        for (const achId of rec.achieved) {
          const r = achievementReward(achId);
          if (!r) continue;
          if (r.kind === 'hint') bonusHints += r.amount;
          else if (r.kind === 'booster' && r.booster) {
            grant[r.booster] = (grant[r.booster] ?? 0) + r.amount;
          }
        }
        if (bonusHints > 0) {
          addHints(bonusHints);
          setHints(hintBalance());
        }
        const rewardParts: string[] = [];
        const boosterText = formatBoosterGrant(grant);
        if (boosterText) {
          setBoosters(awardBoosters(grant));
          rewardParts.push(boosterText);
        }
        if (bonusHints > 0) rewardParts.push(`+${bonusHints} AI ${bonusHints === 1 ? 'Hint' : 'Hints'}`);
        if (lifeGranted) rewardParts.push('+1 ♥ Life');
        const rewardText = rewardParts.join(' · ');
        if (rewardText) setBoosterReward(rewardText);
        if (rec.unlocked.length || rec.achieved.length || rewardText) sfx.unlock();
        submitGameCenterScores({
          stars: sumStars(rec.progress),
          streak: currentStreak(rec.progress.dailyWins),
          bestScore: rec.progress.bestScore,
        });
        if (rec.achieved.length) reportGameCenterAchievements(rec.achieved);
      }
      setAnnouncement(`Game over. ${w === 'Draw' ? 'Draw' : `${playerName(w as Player)} ${w === localPlayer ? 'win' : 'wins'}`}, ${gameState.scores[1]} to ${gameState.scores[2]}.`);
      if (isOnline && gameState.endReason === 'timeout' && w !== localPlayer) linkRef.current?.send({ t: 'timeout' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState]);

  // Say who won the coin flip once the new game is on screen
  useEffect(() => {
    if (!announceFirst.current || view !== 'game') return;
    announceFirst.current = false;
    const p = gameState.currentPlayer;
    const name = playerName(p);
    showToast(`Coin flip: ${name === 'You' ? 'you go' : `${name} goes`} first`);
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
          dailyBoosterText = `${formatBoosterGrant(grant)} · +1 ♥`;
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
      board: s.board, history: s.placedHistory, profile: { ...AI_PROFILES.Hard, noise: 0 },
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

  // Saga-level boosters (Rock Breaker, Pocket 1×1, Bonus Bridge) — Saga campaign only, 1 of each per level
  const boostersAllowed = !inLesson && mode === 'Ladder' && !gameState.gameOver;
  const hasRocks = useMemo(() => gameState.board.some(row => row.some(v => v === ROCK)), [gameState.board]);

  const useBooster = (id: BoosterId) => {
    if (!boostersAllowed || !humanCanAct) return;
    if (usedBoosters.includes(id)) {
      showToast('Already used on this level');
      return;
    }
    if (boosters[id] <= 0) {
      setPendingHint(false);
      setShowBoosterShop(true);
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
        setHammerMode(false);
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
      setHammerMode(false);
      // Keep clocks running as they are; undo shouldn't refund time
      setGameState(prev => ({ ...snapshot, timers: prev.timers }));
      sfx.undo();
      showToast('Last move undone!');
      return;
    }
    if (id === 'hammer') {
      setPendingBooster(null);
      if (!hasRocks) {
        showToast('No rocks left on this board');
        return;
      }
      sfx.booster();
      deselect();
      setHammerMode(m => !m);
      return;
    }
    // Require a quick second tap to confirm spending Pocket / Bridge so curious mobile taps don't waste boosters
    if (pendingBooster !== id) {
      sfx.tap();
      setHammerMode(false);
      setPendingBooster(id);
      showToast(id === 'pocket' ? 'Tap +1×1 again to add Pocket 1×1' : 'Tap Bridge again to add Bonus Bridge');
      return;
    }
    setPendingBooster(null);
    const nextInv = spendBooster(id);
    if (!nextInv) return;
    setBoosters(nextInv);
    setUsedBoosters(u => [...u, id]);
    setHammerMode(false);
    const bonus = id === 'pocket' ? makePocketPiece() : makeBridgePiece();
    setGameState(prev => withScores({
      ...prev,
      player1Pieces: id === 'pocket' ? [bonus, ...prev.player1Pieces] : [...prev.player1Pieces, bonus],
    }));
    setSelectedPiece(bonus);
    setPlacement(null);
    sfx.unlock(0);
    showToast(id === 'pocket' ? 'Pocket 1×1 added to your hand!' : 'Bonus Bridge added to your hand!');
  };

  const handleSmashRock = useCallback((cell: Point) => {
    if (!hammerMode || !boostersAllowed || !humanCanAct) return;
    if (stateRef.current.board[cell.y]?.[cell.x] !== ROCK) return;
    const nextInv = spendBooster('hammer');
    if (!nextInv) {
      setHammerMode(false);
      return;
    }
    setBoosters(nextInv);
    setUsedBoosters(u => [...u, 'hammer']);
    setHammerMode(false);
    setUndoStack([]);
    setGameState(prev => {
      const nextBoard = prev.board.map(row => [...row]);
      nextBoard[cell.y][cell.x] = null;
      return withScores({ ...prev, board: nextBoard });
    });
    sfx.surround(1);
    setShakeKey(k => k + 1);
    const k = ++effectKey.current;
    setEffects(list => [...list, { key: k, kind: 'enclose', text: '💥', color: '#ffd23f', cells: [cell] }]);
    window.setTimeout(() => setEffects(list => list.filter(e => e.key !== k)), 1400);
    showToast('Rock smashed!');
  }, [hammerMode, boostersAllowed, humanCanAct, showToast]);

  // Tapping a tray piece picks it up (including pre-selecting during AI turn); tapping it again rotates it
  const handleSelect = useCallback((piece: Piece) => {
    if ((!humanCanAct && !isAITurn) || performance.now() < suppressTrayClickUntil.current) return;
    setHammerMode(false);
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
    if ((!humanCanAct && !isAITurn) || e.button !== 0) return;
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
      setGameState(prev => (prev.turn === expectedTurn ? applyMove(prev, selectedPiece, previewOrigin) : prev));
    }
    deselect();
  }, [selectedPiece, placement, previewOrigin, humanCanAct, currentMoveIsValid, deselect, inLesson, isOnline]);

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
        if (hammerMode) setHammerMode(false);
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
  }, [view, showRules, showPause, handleRotate, handleFlip, placement, selectedPiece, deselect, confirmPlacement, nudge, toggleHints, hammerMode, pendingBooster, pendingHint]);

  // ---- Starting and leaving games ----

  const startGame = (gameMode: Mode, timeLimit: number | null, opts: { rung?: number; day?: string } = {}) => {
    // Abandoning an in-progress Saga level (after making at least one move) to start another game
    // counts as a forfeit so pausing to the menu cannot be used to dodge losing a life.
    const existing = saved ?? loadGame();
    if (
      existing &&
      existing.mode === 'Ladder' &&
      (existing.ladder ?? 0) > 0 &&
      !existing.state.gameOver &&
      existing.state.placedHistory.some(p => p.playerId === 1)
    ) {
      setLives(spendLife());
    }
    if (gameMode === 'Ladder' && (opts.rung ?? 0) > 0) {
      const curLives = livesState();
      setLives(curLives);
      if (curLives.count <= 0) {
        setShowLives(true);
        return;
      }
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
    const first: Player = challenge ? dailyFirstPlayer(challenge.key) : coinFlip();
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
      const opener: Player = l.rivalFirst ? 2 : 1;
      // Show a one-time explanation modal before Turn 1 whenever a Saga level introduces a new board element
      const present: MechanicId[] = [];
      if (l.rocks.length) present.push('rock');
      if (l.gems.length) present.push('gem');
      if (l.voids.length) present.push('shape');
      if (l.water.length) present.push('water');
      if (l.ice.length) present.push('ice');
      const seen = new Set(loadSeenMechanics());
      setMechanicIntro(present.filter(id => !seen.has(id)));
      const initial = createInitialState(l.timeLimit, opener, l.rocks, {
        size: l.size,
        pieces: l.hand,
        pieces2: l.rivalHand,
        voids: l.voids,
        water: l.water,
        ice: l.ice,
        gems: l.gems,
      });
      loadState({ ...initial, currentPlayer: opener, lastPlacement: null });
      if (l.headStart > 0) {
        // Compute head-start placements off the main thread in the AI worker
        setHeadStartBusy(true);
        (async () => {
          let s = initial;
          for (let k = 0; k < l.headStart; k++) {
            const m = await requestAIMove({
              player: 2, pieces: s.player2Pieces, opponentPieces: s.player1Pieces,
              board: s.board, history: s.placedHistory, profile: l.profile,
            });
            if (gameIdRef.current !== capturedId) return;
            if (!m) break;
            s = placePiece({ ...s, currentPlayer: 2 }, m.piece, m.origin);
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
    announceFirst.current = !challenge;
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
      startGame(mode, gameState.timeLimit, { rung: ladderRung, day: dailyKey ?? undefined });
    } else if (online.role === 'host') {
      hostStart(gameState.timeLimit);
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
      <div className={`screen landing-screen flex flex-col items-center ${fullBleed ? 'p-0 sm:py-4 sm:px-4' : 'landing-padded px-4 pb-4 sm:px-6 sm:pb-6'}`}>
        {background}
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
            locker: <Locker page progress={progress} theme={prefs.theme} skin={prefs.skin} onEquip={updatePrefs} />,
            awards: <AchievementsModal page progress={progress} />,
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
        {showSpin && (
          <SpinWheelModal
            boosters={boosters}
            onClaimed={inv => {
              setBoosters(inv);
              setHints(hintBalance());
              setLives(grantLife(1));
              setCanSpin(false);
            }}
            onClose={() => setShowSpin(false)}
          />
        )}
        {showLives && <LivesModal lives={lives} onRefilled={() => setLives(livesState())} onClose={() => setShowLives(false)} />}
        {showBoosterShop && (
          <BoosterShop
            boosters={boosters}
            onBought={() => setBoosters(loadBoosters())}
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
            gcPlayer={gcPlayer}
            onOpenShop={() => { setShowSettings(false); setShowBoosterShop(true); }}
            onTutorial={() => { setShowSettings(false); startLesson(0); }}
            onRules={() => { setShowSettings(false); setShowRules(true); }}
            onLocker={() => { setShowSettings(false); setHomeTab('locker'); }}
            onClose={() => setShowSettings(false)} />
        )}
        {showRules && <RulesModal onClose={() => setShowRules(false)} onTutorial={() => { setShowRules(false); startLesson(0); }} />}
        {introLevel !== null && (
          <LevelIntro level={getLevel(introLevel)} best={progress.stars[introLevel] ?? 0}
            resume={introLevel !== 0 && saved?.mode === 'Ladder' && saved.ladder === introLevel}
            boosters={boosters}
            lives={lives}
            onLives={() => { setIntroLevel(null); setShowLives(true); }}
            onPlay={() => {
              const rung = introLevel;
              setIntroLevel(null);
              if (rung === 0) startLesson(0, 'tutorial');
              else if (saved?.mode === 'Ladder' && saved.ladder === rung) resumeGame();
              else startGame('Ladder', null, { rung });
            }}
            onClose={() => setIntroLevel(null)} />
        )}
        {liveRegion}
        {showSplash && <SplashLoader onDone={handleSplashDone} />}
      </div>
    );
  }

  const winnerColor = gameState.winner === 1 ? PLAYER_COLORS[1] : gameState.winner === 2 ? PLAYER_COLORS[2] : null;
  const endTitle = levelResult && gameState.winner === localPlayer && !levelResult.goalMet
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

  const renderScoreCard = (p: Player) => {
    const active = gameState.currentPlayer === p && !gameState.gameOver;
    const colors = PLAYER_COLORS[p];
    const pieces = p === 1 ? gameState.player1Pieces : gameState.player2Pieces;
    const lowTime = gameState.timeLimit !== null && gameState.timers[p] < 30;
    const totalPts = Math.max(1, gameState.scores[1] + gameState.scores[2]);
    const sharePct = Math.round((gameState.scores[p] / totalPts) * 100);
    const name = playerName(p);
    const avatar = p === 2 ? rivalAvatar(name) : undefined;
    const emblem = p === 1
      ? <span className="w-2.5 h-2.5 rounded-full bg-white/90 shadow-[0_1px_2px_rgba(0,0,0,0.3)]" />
      : <span className="w-3 h-3 rounded-full border-[3px] border-white/90 shadow-[0_1px_2px_rgba(0,0,0,0.3)]" />;
    return (
      <div key={`score-${p}`} className={`score-card relative flex-1 min-w-0 flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-2xl ${p === 2 ? 'flex-row-reverse text-right' : ''} ${active ? 'active' : 'opacity-75'}`}
        style={{ ['--accent' as string]: colors.glow, ['--accent-solid' as string]: colors.primary }}
        aria-label={`${name}, ${colors.name}: ${gameState.scores[p]} points, ${pieces.length} pieces left${active ? ', to move' : ''}`}>
        {active && (
          <span className="turn-chip absolute -top-3 left-1/2 -translate-x-1/2 px-2.5 rounded-full font-display text-[10px] leading-[13px] text-white whitespace-nowrap z-10 tracking-wide"
            style={{ background: colors.primary, boxShadow: `0 2px 0 ${colors.dark}, inset 0 1px 0 rgba(255,255,255,0.45)` }} aria-hidden>
            {localPlayer === p ? 'YOUR TURN' : 'TURN'}
          </span>
        )}
        {avatar ? (
          <img src={avatar} alt="" aria-hidden draggable={false}
            className="w-7 h-7 sm:w-9 sm:h-9 shrink-0 rounded-[9px] sm:rounded-[11px] shadow-[0_2px_4px_rgba(0,0,0,0.32)]" />
        ) : (
          <span className="w-7 h-7 sm:w-9 sm:h-9 shrink-0 rounded-[9px] sm:rounded-[11px] flex items-center justify-center" aria-hidden
            style={{ background: `linear-gradient(180deg, ${colors.light}, ${colors.primary} 55%, ${colors.dark})`, boxShadow: `inset 0 -3px 0 ${colors.dark}, inset 0 2px 0 rgba(255,255,255,0.55), 0 2px 4px rgba(0,0,0,0.28)` }}>
            {emblem}
          </span>
        )}
        <div className="flex-1 min-w-0 flex flex-col gap-[3px]" aria-hidden>
          <div className={`flex items-center gap-1 text-[10px] sm:text-[11px] font-extrabold text-white/85 leading-none ${p === 2 ? 'justify-end' : ''}`}>
            <span className="truncate">{name}</span>
            <span className="hud-pieces shrink-0 text-[9.5px] leading-[13px] text-white/90 bg-white/15 px-1.5 rounded-full">{pieces.length}◼</span>
          </div>
          {gameState.timeLimit !== null && (
            <div className={`flex ${p === 2 ? 'justify-end' : ''}`}>
              <span className={`font-display text-[10.5px] leading-[15px] px-1.5 rounded-full tabular-nums ${lowTime ? 'bg-[#ff3d5a] text-white animate-pulse' : 'bg-[#1b1250]/80 text-white/95 ring-1 ring-white/15'}`}>
                {formatTime(gameState.timers[p])}
              </span>
            </div>
          )}
        </div>
        <span key={gameState.scores[p]} className="score-pop inline-block shrink-0 font-display text-[22px] sm:text-[28px] leading-none text-white txt-pop tabular-nums" aria-hidden>{gameState.scores[p]}</span>
        {/* Subtle territory share bar tucked along the bottom edge */}
        <span className="pointer-events-none absolute left-2.5 right-2.5 bottom-0.5 h-[3px] rounded-full bg-white/10 overflow-hidden" aria-hidden>
          <span
            className={`block h-full rounded-full transition-all duration-500 ${p === 2 ? 'ml-auto' : ''}`}
            style={{ width: `${sharePct}%`, background: `linear-gradient(90deg, ${colors.light}, ${colors.primary})` }}
          />
        </span>
      </div>
    );
  };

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
      <div className="game-hud w-[calc(100%+12px)] -mx-1.5 -mt-2 lg:-mt-4 px-2.5 pb-1.5 flex flex-col items-center shrink-0 rounded-b-[22px]">
      <div className="w-full max-w-[560px] flex items-center gap-2 shrink-0">
        {renderScoreCard(1)}
        <span className="hidden sm:inline font-display text-lg text-[#ffd23f] txt-pop" aria-hidden>VS</span>
        {renderScoreCard(2)}
        <button onClick={() => setShowPause(true)} className="btn3d btn-indigo btn-icon !w-10 !h-9 !rounded-xl self-start" aria-label={isOnline ? 'Menu' : 'Pause'}>
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden><rect x="4.5" y="3.5" width="4" height="13" rx="1.5" /><rect x="11.5" y="3.5" width="4" height="13" rx="1.5" /></svg>
        </button>
      </div>

      {!inLesson && (() => {
        const c1 = gameState.breakdown[1].core, c2 = gameState.breakdown[2].core;
        return (
          <div className="w-full max-w-[560px] mt-2 flex items-center gap-1.5 shrink-0 font-display text-[11px] leading-none"
            role="img" aria-label={`Core: ${playerName(1)} ${c1} squares, ${playerName(2)} ${c2} squares, out of 16`}>
            <span className="w-4 text-right text-white txt-pop tabular-nums" aria-hidden>{c1}</span>
            <div className="well flex-1 flex gap-[2px] h-[9px] p-[2px] rounded-full" aria-hidden>
              {Array.from({ length: 16 }, (_, i) => {
                const owner = i < c1 ? 1 : i >= 16 - c2 ? 2 : null;
                const col = owner ? PLAYER_COLORS[owner] : null;
                return (
                  <span key={i} className="flex-1 rounded-full transition-all duration-500"
                    style={col
                      ? { background: `linear-gradient(180deg, ${col.light}, ${col.primary})`, boxShadow: `inset 0 -1px 0 ${col.dark}, 0 0 6px ${col.glow}` }
                      : { background: 'rgba(255, 210, 63, 0.16)' }} />
                );
              })}
            </div>
            <span className="w-4 text-white txt-pop tabular-nums" aria-hidden>{c2}</span>
            <span className={`px-1.5 rounded-full text-[10px] leading-[15px] text-[#5a2b00] bg-gradient-to-b from-[#fff071] to-[#ffbe0b] shadow-[0_1.5px_0_#c27a00,inset_0_1px_0_rgba(255,255,255,0.65)] ${c1 + c2 > 0 ? 'ring-1 ring-[#fff7b8]/80' : ''}`} aria-hidden>CORE ×2</span>
          </div>
        );
      })()}

      {level && (() => {
        const progress = level.goal ? goalProgress(level.goal, goalStatus) : null;
        const met = progress ? progress[0] >= progress[1] : false;
        return (
          <div className="w-full max-w-[560px] mt-1.5 flex items-center gap-1.5 font-display text-[11px] text-white" aria-live="polite">
            <span className="px-2 py-0.5 rounded-full shrink-0 txt-pop" style={{ background: `linear-gradient(180deg, rgba(16,8,54,0.35), rgba(16,8,54,0.45)), linear-gradient(180deg, ${WORLDS[level.world].sky[0]}, ${WORLDS[level.world].sky[1]})`, boxShadow: '0 0 0 1.5px rgba(255,255,255,0.85)' }}>
              {level.boss ? 'BOSS ' : ''}LVL {level.number}
            </span>
            {level.goal && progress ? (
              <span className={`flex-1 min-w-0 truncate px-2 py-0.5 rounded-full ${met ? 'bg-[#2fbf3a]' : 'bg-[#1b1250]/50'}`}>
                {goalText(level.goal)} · {level.goal.kind === 'safe' ? (met ? 'safe' : 'missed') : `${Math.min(progress[0], progress[1])}/${progress[1]}`}{met ? ' ✓' : ''}
              </span>
            ) : <span className="flex-1" />}
            {(() => {
              const lead = gameState.scores[1] - gameState.scores[2];
              const lit = lead >= level.stars[1] ? 3 : lead >= level.stars[0] ? 2 : lead > 0 ? 1 : 0;
              return (
                <span
                  className="shrink-0 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#1b1250]/45"
                  title={`1★: win · 2★: win by ${level.stars[0]}+ · 3★: win by ${level.stars[1]}+`}
                  aria-label={`${lit} of 3 stars at current score. 2 stars at +${level.stars[0]}, 3 stars at +${level.stars[1]}.`}
                >
                  {[1, 2, 3].map(s => (
                    <svg key={s} viewBox="0 0 24 24" className={`w-3.5 h-3.5 transition-transform duration-300 ${s <= lit ? 'scale-110' : 'opacity-40'}`} aria-hidden>
                      <path
                        d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3 6.2 20.4l1.1-6.5-4.7-4.6 6.5-.9z"
                        fill={s <= lit ? '#ffd23f' : 'rgba(255,255,255,0.28)'}
                        stroke={s <= lit ? '#a85d00' : 'rgba(255,255,255,0.4)'}
                        strokeWidth="1.6"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ))}
                </span>
              );
            })()}
          </div>
        );
      })()}
      </div>

      {currentLesson && lesson !== null && (
        <div className={`panel-light w-full max-w-[560px] mt-1.5 px-3 py-2 rounded-2xl transition-colors shrink-0 pop-in ${lessonDone ? '!bg-gradient-to-b !from-white !to-[#dcffd0]' : ''}`}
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
            board={gameState.board}
            placedHistory={gameState.placedHistory}
            surrounded={gameState.surrounded}
            currentPlayer={gameState.currentPlayer}
            selectedPiece={humanCanAct ? selectedPiece : null}
            previewOrigin={previewOrigin}
            staged={!!placement}
            isValid={currentMoveIsValid}
            invalid={invalidReason}
            gain={previewGain}
            opponentName={playerName(opponentOf(gameState.currentPlayer))}
            lastPlacement={gameState.lastPlacement}
            recent={recentMoves}
            anchors={showHints ? anchors : null}
            guide={boardGuide}
            threats={threats}
            effects={effects}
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
            onSmashRock={handleSmashRock}
            gems={gameState.gems}
          />

          {hammerMode && (
            <div role="status" className="absolute top-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3.5 py-1.5 rounded-full font-display text-[13px] whitespace-nowrap text-[#5a2b00] bg-gradient-to-b from-[#ffe27a] to-[#ffb800] shadow-[0_3px_0_#a86a00,0_8px_18px_rgba(20,8,70,0.35)] border-2 border-white pop-in">
              <span>🔨 Tap any rock to smash it</span>
              <button onClick={() => setHammerMode(false)} className="px-3 py-1.5 rounded-full bg-white/90 text-[#3b2fae] text-[12px] leading-none hover:bg-white">
                Cancel
              </button>
            </div>
          )}

          {movesLeft !== null && movesLeft > 0 && movesLeft <= 3 && !toast && !hammerMode && (
            <div role="status" className="absolute top-3 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full font-display text-[13px] whitespace-nowrap text-[#4a2a00] bg-gradient-to-b from-[#ffe27a] to-[#ffb800] shadow-[0_3px_0_#a86a00] fade-in">
              ⚠ Only {movesLeft} {movesLeft === 1 ? 'move' : 'moves'} left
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
          skin={skinId}
          gridBudget={trayBudget}
          headerActions={selectedPiece && humanCanAct ? (
            <div className="flex gap-1 shrink-0">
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
            <div className="flex gap-1 shrink-0">
              {BOOSTERS.map(b => {
                const used = usedBoosters.includes(b.id);
                const count = boosters[b.id];
                const active = (b.id === 'hammer' && hammerMode) || pendingBooster === b.id;
                const unavailable = (b.id === 'hammer' && !hasRocks) || (b.id === 'undo' && undoStack.length === 0);
                const off = !humanCanAct || used || count <= 0 || unavailable;
                return (
                  <MiniBtn key={b.id} gradient={b.colors} onClick={() => useBooster(b.id)} disabled={off && !active} pressed={active}
                    image={b.image}
                    label={b.id === 'hammer' && hammerMode ? 'Cancel' : pendingBooster === b.id ? 'Confirm' : b.short}
                    showLabel={active} title={`${b.name}: ${b.detail}`}
                    ariaLabel={`${b.name}, ${used ? 'used on this level' : `${count} left`}`}
                    badge={used ? '✓' : count} badgeDone={used} />
                );
              })}
              <MiniBtn color="green" onClick={askHint} disabled={!humanCanAct || hintBusy || gameState.gameOver}
                pressed={pendingHint} image={HINT_ICON_IMAGE}
                label={hintBusy ? 'Thinking' : pendingHint ? 'Confirm' : 'Hint'} showLabel={pendingHint}
                title="Ask the AI for its best move (one free a day)"
                ariaLabel={`Ask AI for a hint, ${hints.total} left`} badge={hints.total || '+'} />
            </div>
          ) : hintsAllowed ? (
            <div className="flex gap-1 shrink-0">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4 bg-[#1c1552]/70 backdrop-blur-sm fade-in">
          <div className="panel rounded-3xl text-center p-6 pop-in" role="alert">
            <h2 className="text-3xl font-display mb-2 text-white txt-pop">OPPONENT LEFT</h2>
            <p className="text-sm text-slate-200 mb-6">The connection to your opponent closed.</p>
            <button onClick={goToMenu} className="btn3d btn-green px-8 py-3 font-display text-lg rounded-2xl">MAIN MENU</button>
          </div>
        </div>
      )}

      {reconnecting && !opponentLeft && (
        // The game is paused, not over: whoever went away (a call, a locked phone, a lost signal) can come back
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4 bg-[#1c1552]/60 backdrop-blur-sm fade-in">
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

      {gameState.gameOver && !peek && !finale && (
        <Summary
          state={gameState}
          title={endTitle}
          subtitle={endSubtitle}
          titleColor={winnerColor?.primary ?? '#cbd5e1'}
          titleGlow={winnerColor?.glow ?? 'transparent'}
          playerName={playerName}
          localPlayer={localPlayer}
          record={record ? `${modeLabel(mode)}${rival ? ` · ${rival.name}` : ''} · ${record.replace('Your record: ', '')}` : null}
          outcome={outcome}
          rewardLine={rewardLine}
          dailyKey={mode === 'Daily' ? dailyKey : null}
          share={shareDaily}
          note={dailyNote}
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
        />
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
          leaveCostsLife={mode === 'Ladder' && !!level && level.index > 0 && gameState.placedHistory.some(p => p.playerId === 1)}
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
          lives={lives}
          onLives={() => { setIntroLevel(null); setShowLives(true); }}
          onPlay={() => {
            const rung = introLevel;
            setIntroLevel(null);
            if (rung === 0) startLesson(0, 'tutorial');
            else if (saved?.mode === 'Ladder' && saved.ladder === rung) resumeGame();
            else startGame('Ladder', null, { rung });
          }}
          onClose={() => setIntroLevel(null)} />
      )}
      {showLives && <LivesModal lives={lives} onRefilled={() => setLives(livesState())} onClose={() => setShowLives(false)} />}
      {showBoosterShop && (
        <BoosterShop
          boosters={boosters}
          onBought={() => setBoosters(loadBoosters())}
          onClose={() => setShowBoosterShop(false)}
        />
      )}
      {showShop && <HintShop balance={hints} onBought={() => setHints(hintBalance())} onClose={() => setShowShop(false)} />}
      {liveRegion}
    </div>
  );
};

export default App;
