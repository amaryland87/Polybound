// A level result held back while the "So close!" continue offer is on screen. It's saved as the offer
// appears, so if the app is closed before the player chooses, the next start records the game anyway.
// Continuing clears it; turning the offer down records the game normally and clears it.
import { GameRecord, Mode, RecordOutcome, Stats, recordGame, recordResult } from './storage';
import { achievementReward } from './achievements';
import { addHints } from './hints';
import { BoosterInventory, awardBoosters } from './boosters';
import { kvGet, kvRemove, kvSet } from './kv';

const KEY = 'polybound-pending-result-v1';

export interface PendingResult {
  mode: Mode;
  result: 'wins' | 'losses' | 'draws';
  record: GameRecord;
}

export function savePendingResult(p: PendingResult) {
  kvSet(KEY, JSON.stringify(p));
}

export function clearPendingResult() {
  kvRemove(KEY);
}

function loadPendingResult(): PendingResult | null {
  try {
    const p = JSON.parse(kvGet(KEY) ?? 'null');
    if (p && typeof p.mode === 'string' && typeof p.result === 'string' && p.record && typeof p.record.won === 'boolean') return p;
  } catch {
    // unreadable: drop it below
  }
  return null;
}

// Records a result left behind by an app closed on the continue offer, with any achievement rewards
// it earned. The life was already taken when the offer appeared. Returns what changed, or null.
export function flushPendingResult(): { stats: Stats; outcome: RecordOutcome } | null {
  const p = loadPendingResult();
  clearPendingResult();
  if (!p) return null;
  const stats = recordResult(p.mode, p.result);
  const outcome = recordGame(p.record);
  const grant: Partial<BoosterInventory> = {};
  let hints = 0;
  for (const id of outcome.achieved) {
    const r = achievementReward(id);
    if (!r) continue;
    if (r.kind === 'hint') hints += r.amount;
    else if (r.kind === 'booster' && r.booster) grant[r.booster] = (grant[r.booster] ?? 0) + r.amount;
  }
  if (hints) addHints(hints);
  if (Object.keys(grant).length) awardBoosters(grant);
  return { stats, outcome };
}
