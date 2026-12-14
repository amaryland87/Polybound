// Runs the AI search and the post-game review off the main thread so animations and input stay smooth.
import { getAIMove } from './aiLogic';
import { findMisses } from './review';
import type { WorkerJob } from './aiClient';

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<{ id: number; job: WorkerJob }>) => void) | null;
  postMessage: (message: unknown) => void;
};

scope.onmessage = e => {
  const { id, job } = e.data;
  if (job.kind === 'move') {
    const r = job.req;
    scope.postMessage({ id, result: getAIMove(r.player, r.pieces, r.opponentPieces, r.board, r.history, r.profile, r.gems) });
  } else {
    scope.postMessage({ id, result: findMisses(job.start, job.history, job.player, job.hand) });
  }
};
