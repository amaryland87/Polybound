import { describe, expect, it } from 'vitest';
import { applyRemoteMove, isChannelState, parseMessage, parseWire, ReliableChannel } from '../utils/netProtocol';
import { createInitialState, getOrientations, rotatePiece } from '../utils/gameLogic';
import { piece } from './helpers';

const move = (overrides: Record<string, unknown> = {}) => ({
  t: 'move' as const, turn: 0, pieceId: '5-1', shape: piece('5-1').shape, origin: { x: 0, y: 13 }, clock: 100, ...overrides,
});

describe('parseMessage', () => {
  it('accepts well-formed messages and drops unknown fields', () => {
    expect(parseMessage({ t: 'resign', extra: 1 })).toEqual({ t: 'resign' });
    expect(parseMessage({ t: 'start', timeLimit: null, first: 2, size: 10, pieces: ['1-1', '2-1'] }))
      .toEqual({ t: 'start', timeLimit: null, first: 2, size: 10, pieces: ['1-1', '2-1'] });
    expect(parseMessage(move())).toMatchObject({ t: 'move', pieceId: '5-1' });
  });

  it('rejects malformed messages', () => {
    expect(parseMessage(null)).toBeNull();
    expect(parseMessage('move')).toBeNull();
    expect(parseMessage({ t: 'nope' })).toBeNull();
    expect(parseMessage({ t: 'start', timeLimit: 60, first: 3, size: 14, pieces: ['1-1'] })).toBeNull();
    expect(parseMessage({ t: 'start', timeLimit: 60, first: 1 })).toBeNull();
    expect(parseMessage({ t: 'start', timeLimit: 60, first: 1, size: 14, pieces: [] })).toBeNull();
    expect(parseMessage({ ...move(), origin: { x: 'a', y: 1 } })).toBeNull();
    expect(parseMessage({ ...move(), shape: [{ x: 0.5, y: 0 }] })).toBeNull();
  });
});

describe('applyRemoteMove', () => {
  const start = createInitialState(300, 1);

  it('applies a legal move from the player to move and syncs their clock', () => {
    const next = applyRemoteMove(start, move(), 1)!;
    expect(next).not.toBeNull();
    expect(next.board[13][0]).toBe(1);
    expect(next.timers[1]).toBe(100);
    expect(next.currentPlayer).toBe(2);
  });

  it('accepts any orientation of the piece', () => {
    const vertical = rotatePiece(piece('5-1').shape);
    expect(getOrientations(piece('5-1').shape)).toHaveLength(2);
    expect(applyRemoteMove(start, move({ shape: vertical, origin: { x: 0, y: 9 } }), 1)).not.toBeNull();
  });

  it('rejects moves out of turn, with the wrong turn number, unknown pieces, wrong shapes or illegal squares', () => {
    expect(applyRemoteMove(start, move(), 2)).toBeNull();
    expect(applyRemoteMove(start, move({ turn: 3 }), 1)).toBeNull();
    expect(applyRemoteMove(start, move({ pieceId: 'Z-9' }), 1)).toBeNull();
    expect(applyRemoteMove(start, move({ shape: piece('5-5').shape }), 1)).toBeNull();
    expect(applyRemoteMove(start, move({ origin: { x: 0, y: 5 } }), 1)).toBeNull();
    expect(applyRemoteMove(start, move({ origin: { x: 12, y: 13 } }), 1)).toBeNull();
  });
});

describe('ReliableChannel', () => {
  const resign = { t: 'resign' as const };
  const rematch = { t: 'rematch' as const };

  it('delivers each message once, in order, and resends what was never confirmed', () => {
    const a = new ReliableChannel();
    const b = new ReliableChannel();
    const first = a.wrap(resign);
    a.wrap(rematch); // lost while the link was down
    expect(b.accept(first)).toEqual(resign);
    expect(b.accept(first)).toBeNull(); // a repeat
    expect(a.unconfirmed).toBe(2);
    a.confirm(b.ack); // b's ping after the reconnect
    expect(a.unconfirmed).toBe(1);
    const resent = a.pending();
    expect(resent.map(e => e.seq)).toEqual([2]);
    expect(b.accept(resent[0])).toEqual(rematch);
    expect(b.ack).toBe(2);
  });

  it('holds back a message that arrives ahead of a gap', () => {
    const a = new ReliableChannel();
    const b = new ReliableChannel();
    const one = a.wrap(resign);
    const two = a.wrap(rematch);
    expect(b.accept(two)).toBeNull();
    expect(b.accept(one)).toEqual(resign);
    expect(b.accept(two)).toEqual(rematch);
  });

  it('confirms through acks carried on incoming messages', () => {
    const a = new ReliableChannel();
    const b = new ReliableChannel();
    b.accept(a.wrap(resign));
    a.accept(b.wrap(rematch));
    expect(a.unconfirmed).toBe(0);
  });
});

describe('parseWire', () => {
  it('reads link messages and checks envelopes', () => {
    expect(parseWire({ t: 'ping', ack: 3 })).toEqual({ t: 'ping', ack: 3 });
    expect(parseWire({ t: 'bye' })).toEqual({ t: 'bye' });
    expect(parseWire({ t: 'env', seq: 1, ack: 0, m: { t: 'resign' } })).toEqual({ t: 'env', seq: 1, ack: 0, m: { t: 'resign' } });
    expect(parseWire({ t: 'env', seq: 1, ack: 0, m: { t: 'nope' } })).toBeNull();
    expect(parseWire({ t: 'env', seq: -1, ack: 0, m: { t: 'resign' } })).toBeNull();
    expect(parseWire({ t: 'ping' })).toBeNull();
    expect(parseWire({ t: 'resign' })).toBeNull();
  });
});

describe('saving a channel', () => {
  it('carries on after a reload: same numbering, same unconfirmed messages', () => {
    const a = new ReliableChannel();
    const b = new ReliableChannel();
    b.accept(a.wrap({ t: 'resign' }));
    a.confirm(b.ack);
    const lost = a.wrap({ t: 'rematch' });
    const saved = JSON.parse(JSON.stringify(a.save()));
    expect(isChannelState(saved)).toBe(true);
    const again = new ReliableChannel(saved);
    expect(again.pending().map(e => e.seq)).toEqual([lost.seq]);
    expect(b.accept(again.pending()[0])).toEqual({ t: 'rematch' });
    expect(again.wrap({ t: 'resign' }).seq).toBe(3);
    expect(isChannelState({ nextSeq: 1, received: 0, outbox: [{ seq: 1, m: { t: 'nope' } }] })).toBe(false);
  });
});
