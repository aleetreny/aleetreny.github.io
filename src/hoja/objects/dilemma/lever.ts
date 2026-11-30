// Weighted spring-and-detent mechanical lever physics and Iterated Prisoner's
// Dilemma (Axelrod) game-theory engine.
//
// Each lever travels along p ∈ [0, 1] (0 = armed/up, 1 = thrown/down) over a
// physical cam detent ridge at DETENT_POS = 0.56. Pulling past the ridge snaps
// the lever decisively onto the lower stop; releasing before it springs back.

export type DilemmaChoice = 'cooperate' | 'betray';
export type StrategyId = 'tft' | 'grim' | 'pavlov' | 'defect';

export type RoundRecord = {
  player: DilemmaChoice;
  opponent: DilemmaChoice;
  playerPayoff: number;
  opponentPayoff: number;
};

export const STRATEGIES: readonly StrategyId[] = ['tft', 'grim', 'pavlov', 'defect'];

export const DETENT_POS = 0.56;

/** Standard Axelrod payoff matrix: T=5 > R=3 > P=1 > S=0 with 2R > T+S. */
export function roundPayoff(player: DilemmaChoice, opponent: DilemmaChoice): [number, number] {
  if (player === 'cooperate' && opponent === 'cooperate') return [3, 3];
  if (player === 'cooperate' && opponent === 'betray') return [0, 5];
  if (player === 'betray' && opponent === 'cooperate') return [5, 0];
  return [1, 1];
}

/** Deterministic opponent move under a classic Axelrod iterated strategy. */
export function opponentMove(strategy: StrategyId, history: readonly RoundRecord[]): DilemmaChoice {
  const prev = history[history.length - 1];
  switch (strategy) {
    case 'tft':
      return prev ? prev.player : 'cooperate';
    case 'grim':
      return history.some((r) => r.player === 'betray') ? 'betray' : 'cooperate';
    case 'pavlov': {
      if (!prev) return 'cooperate';
      // Win-Stay, Lose-Shift: repeat move on R (3) or T (5), flip on P (1) or S (0).
      return prev.opponentPayoff >= 3 ? prev.opponent : prev.opponent === 'cooperate' ? 'betray' : 'cooperate';
    }
    case 'defect':
      return 'betray';
  }
}

export function playRound(
  strategy: StrategyId,
  history: readonly RoundRecord[],
  player: DilemmaChoice,
): RoundRecord {
  const opponent = opponentMove(strategy, history);
  const [playerPayoff, opponentPayoff] = roundPayoff(player, opponent);
  return { player, opponent, playerPayoff, opponentPayoff };
}

export function matchTotals(history: readonly RoundRecord[]) {
  let player = 0;
  let opponent = 0;
  let mutualCoop = 0;
  for (const r of history) {
    player += r.playerPayoff;
    opponent += r.opponentPayoff;
    if (r.player === 'cooperate' && r.opponent === 'cooperate') mutualCoop += 1;
  }
  return {
    rounds: history.length,
    player,
    opponent,
    mutualCoopRate: history.length > 0 ? mutualCoop / history.length : 0,
  };
}

export type LeverBody = {
  /** Normalized lever travel: 0 = up (armed), 1 = down (latched). */
  p: number;
  v: number;
  /** Target rest well: 0 or 1. */
  well: 0 | 1;
  dragging: boolean;
};

export function createLeverBody(): LeverBody {
  return { p: 0, v: 0, well: 0, dragging: false };
}

/** Compute the physical cam-and-detent resistance curve when dragging a lever
 *  by raw pointer fraction `raw ∈ [0, 1]`. */
export function detentWarp(raw: number): number {
  const x = Math.max(0, Math.min(1, raw));
  return Math.max(0, Math.min(1, x - 0.055 * Math.sin(x * Math.PI * 2)));
}

/** Step a free (non-dragged) lever under a double-well spring + detent cam.
 *  Returns true while still in motion. */
export function stepLever(body: LeverBody, dtSec: number): boolean {
  if (body.dragging || dtSec <= 0) return false;
  const dt = Math.min(0.05, Math.max(0.001, dtSec));

  if (body.well === 0 && body.p > DETENT_POS && body.v >= 0) {
    body.well = 1;
  } else if (body.well === 1 && body.p < DETENT_POS - 0.12 && body.v < 0) {
    body.well = 0;
  }

  const target = body.well;
  const dist = target - body.p;
  const ridgeDelta = body.p - DETENT_POS;
  const camForce = Math.abs(ridgeDelta) < 0.22 ? Math.sign(ridgeDelta || 1) * 32 * (1 - Math.abs(ridgeDelta) / 0.22) : 0;

  const stiffness = target === 1 ? 340 : 250;
  const damping = target === 1 ? 23 : 21;
  const accel = stiffness * dist + camForce - damping * body.v;

  body.v += accel * dt;
  body.p += body.v * dt;

  if (body.p < 0) {
    body.p = 0;
    body.v = -body.v * 0.18;
  } else if (body.p > 1) {
    body.p = 1;
    body.v = -body.v * 0.22;
  }

  if (Math.abs(target - body.p) < 0.002 && Math.abs(body.v) < 0.015) {
    body.p = target;
    body.v = 0;
    return false;
  }
  return true;
}
