// Messages exchanged between two browsers in an online game. Both sides run the same rules engine
// and apply each other's moves, so a move is only accepted when it is legal on the local board too.
import { Cell, GameState, Player, Point } from '../types';
import { applyMove, bridgedSquares, getOrientations, hasPlaced, isValidMove, normalizeShape, shapeKey } from './gameLogic';

// 2: pieces closed in by their own owner are sealed and score for nobody
// 3: the host picks the board size and the starting hand
// 4: game messages are numbered and acknowledged so a dropped link can resume without losing any
export const PROTOCOL_VERSION = 4;

export type NetMessage =
  | { t: 'hello'; v: number }
  | { t: 'start'; timeLimit: number | null; first: Player; size: number; pieces: string[]; loserFirst?: boolean }
  | { t: 'move'; turn: number; pieceId: string; shape: Cell[]; origin: Point; clock: number }
  | { t: 'resign' }
  | { t: 'timeout' }
  | { t: 'rematch' };

// What actually travels over the data channel. Game messages ride in numbered envelopes; the rest belong to the link.
export type WireMessage =
  | { t: 'hello'; v: number }
  | { t: 'env'; seq: number; ack: number; m: NetMessage }
  | { t: 'ping'; ack: number }
  | { t: 'bye' };

export function parseWire(data: unknown): WireMessage | null {
  if (!isObj(data)) return null;
  const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
  switch (data.t) {
    case 'hello':
      return typeof data.v === 'number' ? { t: 'hello', v: data.v } : null;
    case 'ping':
      return isCount(data.ack) ? { t: 'ping', ack: data.ack } : null;
    case 'bye':
      return { t: 'bye' };
    case 'env': {
      if (!isCount(data.seq) || !isCount(data.ack)) return null;
      const m = parseMessage(data.m);
      return m && m.t !== 'hello' ? { t: 'env', seq: data.seq, ack: data.ack, m } : null;
    }
    default:
      return null;
  }
}

type Envelope = Extract<WireMessage, { t: 'env' }>;

// Everything a channel needs to carry on after the page reloads
export interface ChannelState {
  nextSeq: number;
  received: number;
  outbox: { seq: number; m: NetMessage }[];
}

export function isChannelState(v: unknown): v is ChannelState {
  if (!isObj(v)) return false;
  const count = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
  return count(v.nextSeq) && count(v.received) && Array.isArray(v.outbox)
    && v.outbox.every(e => isObj(e) && count(e.seq) && parseMessage(e.m) !== null);
}

// Keeps every game message until the other side confirms it, and drops repeats on the way in.
// After a reconnect, whatever the other side never confirmed is sent again, in order.
export class ReliableChannel {
  private nextSeq = 1;
  private received = 0;
  private outbox: { seq: number; m: NetMessage }[] = [];

  constructor(saved?: ChannelState) {
    if (saved) {
      this.nextSeq = saved.nextSeq;
      this.received = saved.received;
      this.outbox = saved.outbox.map(e => ({ seq: e.seq, m: parseMessage(e.m)! }));
    }
  }

  save(): ChannelState {
    return { nextSeq: this.nextSeq, received: this.received, outbox: this.outbox.map(e => ({ ...e })) };
  }

  get ack() { return this.received; }
  get unconfirmed() { return this.outbox.length; }

  wrap(m: NetMessage): Envelope {
    const seq = this.nextSeq++;
    this.outbox.push({ seq, m });
    return { t: 'env', seq, ack: this.received, m };
  }

  confirm(ack: number) {
    if (this.outbox.length && this.outbox[0].seq <= ack) this.outbox = this.outbox.filter(e => e.seq > ack);
  }

  // The message to hand to the game, or null for a repeat (or one that arrived ahead of a gap; it will come again)
  accept(env: Envelope): NetMessage | null {
    this.confirm(env.ack);
    if (env.seq !== this.received + 1) return null;
    this.received = env.seq;
    return env.m;
  }

  pending(): Envelope[] {
    return this.outbox.map(e => ({ t: 'env', seq: e.seq, ack: this.received, m: e.m }));
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isPlayer = (v: unknown): v is Player => v === 1 || v === 2;
const isPoint = (v: unknown): v is Point => isObj(v) && Number.isInteger(v.x) && Number.isInteger(v.y);

export function parseMessage(data: unknown): NetMessage | null {
  if (!isObj(data)) return null;
  switch (data.t) {
    case 'hello':
      return typeof data.v === 'number' ? { t: 'hello', v: data.v } : null;
    case 'start':
      return isPlayer(data.first) && (data.timeLimit === null || typeof data.timeLimit === 'number')
        && Number.isInteger(data.size) && (data.size as number) >= 6 && (data.size as number) <= 20
        && Array.isArray(data.pieces) && data.pieces.length > 0 && data.pieces.every(id => typeof id === 'string')
        ? { t: 'start', first: data.first, timeLimit: data.timeLimit, size: data.size as number, pieces: data.pieces as string[], ...(data.loserFirst === true ? { loserFirst: true } : {}) }
        : null;
    case 'move':
      if (typeof data.turn !== 'number' || typeof data.pieceId !== 'string' || typeof data.clock !== 'number') return null;
      if (!isPoint(data.origin) || !Array.isArray(data.shape) || !data.shape.every(isPoint)) return null;
      return {
        t: 'move', turn: data.turn, pieceId: data.pieceId, clock: data.clock,
        origin: { x: data.origin.x, y: data.origin.y },
        shape: (data.shape as Cell[]).map(c => ({ x: c.x, y: c.y, ...(c.bridge ? { bridge: true } : {}) })),
      };
    case 'resign':
    case 'timeout':
    case 'rematch':
      return { t: data.t };
    default:
      return null;
  }
}

// Returns the new state, or null if the move doesn't fit the local game (out of turn, unknown piece, illegal).
export function applyRemoteMove(state: GameState, msg: Extract<NetMessage, { t: 'move' }>, remote: Player): GameState | null {
  if (state.gameOver || state.currentPlayer !== remote || msg.turn !== state.turn) return null;
  const hand = remote === 1 ? state.player1Pieces : state.player2Pieces;
  const piece = hand.find(p => p.id === msg.pieceId);
  if (!piece || msg.shape.length !== piece.shape.length) return null;
  const wanted = shapeKey(normalizeShape(msg.shape));
  const shape = getOrientations(piece.shape).find(o => shapeKey(o) === wanted);
  if (!shape || !isValidMove(shape, msg.origin, remote, state.board, !hasPlaced(state.placedHistory, remote), bridgedSquares(state.placedHistory, state.board))) return null;
  const next = applyMove(state, { ...piece, shape }, msg.origin);
  if (state.timeLimit === null) return next;
  return { ...next, timers: { ...next.timers, [remote]: Math.max(0, Math.min(msg.clock, state.timeLimit)) } };
}
