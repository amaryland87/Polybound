import { Player, Piece, PlacedPiece, Point } from '../types';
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
  gems?: Point[];
}

export type WorkerJob =
  | { kind: 'move'; req: AIRequest }
  | { kind: 'review'; start: Board; history: PlacedPiece[]; player: Player; hand: Piece[] };

function runHere(job: WorkerJob): unknown {
  if (job.kind === 'move') {
    const r = job.req;
    return getAIMove(r.player, r.pieces, r.opponentPieces, r.board, r.history, r.profile, r.gems);
  }
  return findMisses(job.start, job.history, job.player, job.hand);
}

let moveWorker: Worker | null | undefined;
let reviewWorker: Worker | null | undefined;
let nextId = 0;
const movePending = new Map<number, { job: WorkerJob; resolve: (result: unknown) => void }>();
const reviewPending = new Map<number, { job: WorkerJob; resolve: (result: Miss[]) => void; fallbackTimer?: ReturnType<typeof setTimeout> }>();

function getMoveWorker(): Worker | null {
  if (moveWorker !== undefined) return moveWorker;
  try {
    moveWorker = new Worker(new URL('./aiWorker.ts', import.meta.url), { type: 'module' });
    moveWorker.onmessage = (e: MessageEvent<{ id: number; result: unknown }>) => {
      movePending.get(e.data.id)?.resolve(e.data.result);
      movePending.delete(e.data.id);
    };
    moveWorker.onerror = () => {
      // Fall back to the main thread for anything in flight and from now on
      moveWorker?.terminate();
      moveWorker = null;
      for (const [id, { job, resolve }] of movePending) {
        movePending.delete(id);
        resolve(runHere(job));
      }
    };
  } catch {
    moveWorker = null;
  }
  return moveWorker;
}

function getReviewWorker(): Worker | null {
  if (reviewWorker !== undefined) return reviewWorker;
  try {
    reviewWorker = new Worker(new URL('./aiWorker.ts', import.meta.url), { type: 'module' });
    reviewWorker.onmessage = (e: MessageEvent<{ id: number; result: Miss[] }>) => {
      reviewPending.get(e.data.id)?.resolve(e.data.result);
      reviewPending.delete(e.data.id);
    };
    reviewWorker.onerror = () => {
      reviewWorker?.terminate();
      reviewWorker = null;
      for (const [id, { job, resolve }] of reviewPending) {
        reviewPending.delete(id);
        resolve(runHere(job) as Miss[]);
      }
    };
  } catch {
    reviewWorker = null;
  }
  return reviewWorker;
}

export const requestAIMove = (req: AIRequest): Promise<Move | null> => {
  const job: WorkerJob = { kind: 'move', req };
  const w = getMoveWorker();
  if (!w) return new Promise(resolve => setTimeout(() => resolve(runHere(job) as Move | null), 0));
  return new Promise(resolve => {
    const id = ++nextId;
    movePending.set(id, { job, resolve: r => resolve(r as Move | null) });
    w.postMessage({ id, job });
  });
};

export const requestReview = (start: Board, history: PlacedPiece[], player: Player, hand: Piece[]): Promise<Miss[]> => {
  const job: WorkerJob = { kind: 'review', start, history, player, hand };
  const w = getReviewWorker();
  if (!w) {
    return new Promise(resolve => {
      const id = ++nextId;
      const fallbackTimer = setTimeout(() => {
        if (!reviewPending.has(id)) return;
        reviewPending.delete(id);
        resolve(runHere(job) as Miss[]);
      }, 0);
      reviewPending.set(id, { job, resolve, fallbackTimer });
    });
  }
  return new Promise(resolve => {
    const id = ++nextId;
    reviewPending.set(id, { job, resolve });
    w.postMessage({ id, job });
  });
};

// Terminates any in-flight post-game review worker so it never blocks a rematch or next level,
// and cleanly settles pending review promises to [].
export function cancelReview(): void {
  if (reviewWorker) {
    reviewWorker.terminate();
    reviewWorker = undefined;
  }
  for (const [id, entry] of reviewPending) {
    if (entry.fallbackTimer !== undefined) clearTimeout(entry.fallbackTimer);
    reviewPending.delete(id);
    entry.resolve([]);
  }
}
