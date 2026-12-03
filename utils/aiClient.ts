import { Player, Piece, PlacedPiece } from '../types';
import { Board, Move } from './gameLogic';
import { getAIMove, AIProfile } from './aiLogic';
import { findMisses, Miss } from './review';

export interface AIRequest {
  player: Player;
  pieces: Piece[];
  opponentPieces: Piece[];
  board: Board;
  history: PlacedPiece[];
  profile: AIProfile;
}

export type WorkerJob =
  | { kind: 'move'; req: AIRequest }
  | { kind: 'review'; start: Board; history: PlacedPiece[]; player: Player; hand: Piece[] };

function runHere(job: WorkerJob): unknown {
  if (job.kind === 'move') {
    const r = job.req;
    return getAIMove(r.player, r.pieces, r.opponentPieces, r.board, r.history, r.profile);
  }
  return findMisses(job.start, job.history, job.player, job.hand);
}

let worker: Worker | null | undefined;
let nextId = 0;
const pending = new Map<number, { job: WorkerJob; resolve: (result: unknown) => void }>();

function getWorker(): Worker | null {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL('./aiWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ id: number; result: unknown }>) => {
      pending.get(e.data.id)?.resolve(e.data.result);
      pending.delete(e.data.id);
    };
    worker.onerror = () => {
      // Fall back to the main thread for anything in flight and from now on
      worker?.terminate();
      worker = null;
      for (const [id, { job, resolve }] of pending) {
        pending.delete(id);
        resolve(runHere(job));
      }
    };
  } catch {
    worker = null;
  }
  return worker;
}

function run<T>(job: WorkerJob): Promise<T> {
  const w = getWorker();
  if (!w) return new Promise(resolve => setTimeout(() => resolve(runHere(job) as T), 0));
  return new Promise(resolve => {
    const id = ++nextId;
    pending.set(id, { job, resolve: r => resolve(r as T) });
    w.postMessage({ id, job });
  });
}

export const requestAIMove = (req: AIRequest) => run<Move | null>({ kind: 'move', req });

export const requestReview = (start: Board, history: PlacedPiece[], player: Player, hand: Piece[]) =>
  run<Miss[]>({ kind: 'review', start, history, player, hand });
