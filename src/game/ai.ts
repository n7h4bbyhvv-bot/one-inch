import type { Combat } from "../combat/engine";
import { characterFor, moveFor } from "../combat/characters";
import {
  NEUTRAL,
  type Intent,
  type Difficulty,
  type MoveId,
  type State,
  type CharacterId,
} from "../combat/types";
interface Observation {
  character: CharacterId;
  x: number;
  y: number;
  state: State;
  move: MoveId | null;
  frame: number;
  comboStage: 0 | 1 | 2 | 3;
}
export const AI_PROFILES = {
  easy: {
    reaction: 22,
    decision: 14,
    guard: 0.38,
    throwRead: 0.12,
    error: 0.3,
    cooldown: 40,
  },
  normal: {
    reaction: 12,
    decision: 9,
    guard: 0.7,
    throwRead: 0.24,
    error: 0.1,
    cooldown: 26,
  },
  hard: {
    reaction: 7,
    decision: 5,
    guard: 0.9,
    throwRead: 0.42,
    error: 0.025,
    cooldown: 18,
  },
};
/** Only delayed, already executed world states are observed. Parameters never alter combat rules. */
export class Opponent {
  seed = 912713;
  wait = 0;
  intent: Intent = { ...NEUTRAL };
  attackCooldown = 0;
  history: Observation[] = [];
  difficulty: Difficulty = "normal";
  comboTapped = 0;
  random() {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }
  reset() {
    this.wait = 0;
    this.attackCooldown = 0;
    this.history = [];
    this.intent = { ...NEUTRAL };
    this.comboTapped = 0;
  }
  read(game: Combat): Intent {
    const enemy = game.fighters[0],
      me = game.fighters[1],
      p = AI_PROFILES[this.difficulty];
    this.history.push({
      character: enemy.character,
      x: enemy.x,
      y: enemy.y,
      state: enemy.state,
      move: enemy.move,
      frame: enemy.frame,
      comboStage: enemy.comboStage,
    });
    if (this.history.length > 32) this.history.shift();
    this.attackCooldown--;
    if (me.comboStage === 0 || (me.comboStage === 1 && me.comboHits === 0))
      this.comboTapped = 0;
    if (
      me.comboWindow > 0 &&
      !me.comboQueued &&
      me.comboStage !== this.comboTapped
    ) {
      this.comboTapped = me.comboStage;
      if (this.random() > p.error) {
        this.intent = { ...NEUTRAL };
        return { ...NEUTRAL, attack: true };
      }
    }
    // Do not let the ordinary decision overwrite a just-tapped neutral followup
    // while its two-frame direction arbitration is still pending.
    if (me.state === "attack" && me.move === "jab" && me.comboStage > 0)
      return { ...NEUTRAL };
    const recoverGuard = (intent: Intent): Intent =>
      me.guardExhausted && !intent.attack
        ? {
            ...intent,
            defend: false,
            down: false,
            x: intent.x * me.facing < 0 ? 0 : intent.x,
          }
        : intent;
    const observed =
        this.history[Math.max(0, this.history.length - 1 - p.reaction)],
      gap = Math.abs(observed.x - me.x),
      toward = me.facing;
    const moves = characterFor(me).moves;
    const range = (id: MoveId) => {
      const m = moves[id];
      if (m.kind === "throw")
        return m.reach + Math.max(0, m.drift * (m.driftEnd - m.driftStart));
      return (
        m.reach +
        characterFor(enemy).hurtWidth / 2 +
        m.drift * (m.driftEnd - m.driftStart)
      );
    };
    const straightRange = range("straight"),
      counterRange = range("counter");
    const engageRange = Math.max(
      straightRange,
      counterRange,
      range("jab"),
      range("sweep"),
    );
    if (--this.wait > 0) return recoverGuard({ ...this.intent, attack: false });
    this.wait = p.decision + Math.floor(this.random() * 5);
    let next: Intent = { ...NEUTRAL };
    const strike = (move: MoveId) => {
      if (moves[move].kind === "throw" && gap > range(move))
        move =
          (["jab", "sweep", "upper"] as MoveId[]).find(
            (id) => gap < range(id),
          ) ?? "jab";
      next.attack = true;
      this.attackCooldown = p.cooldown + Math.floor(this.random() * 18);
      if (move === "upper") next.up = true;
      if (move === "sweep") next.down = true;
      if (move === "straight") next.x = toward;
      if (move === "counter") next.x = -toward;
    };
    if (me.y < 0) {
      if (!me.airUsed && gap < 80 && this.attackCooldown <= 0) strike("air");
    } else if (
      observed.y < -18 &&
      gap < range("upper") + 12 &&
      this.attackCooldown <= 0 &&
      this.random() > p.error
    ) {
      strike("upper");
    } else if (
      moves.straight.kind === "throw" &&
      observed.state === "attack" &&
      observed.move &&
      observed.frame >=
        moveFor(observed, observed.move).startup +
          moveFor(observed, observed.move).active
    ) {
      // A grappler closes during a visible whiff instead of guarding throughout recovery.
      if (this.attackCooldown <= 0 && gap < range("jab") - 4) strike("jab");
      else if (this.attackCooldown <= 0 && gap < range("sweep") - 4)
        strike("sweep");
      else next.x = toward;
    } else if (
      this.difficulty === "hard" &&
      observed.state === "attack" &&
      observed.move &&
      observed.frame >=
        moveFor(observed, observed.move).startup +
          moveFor(observed, observed.move).active &&
      gap < straightRange - 4 &&
      this.attackCooldown <= 0
    ) {
      strike(gap < range("jab") - 4 ? "jab" : "straight");
    } else if (
      observed.state === "attack" &&
      observed.move &&
      moveFor(observed, observed.move).kind === "throw" &&
      gap < 65 &&
      this.random() < p.throwRead
    ) {
      if (this.attackCooldown <= 0 && gap < range("jab") && this.random() > 0.5)
        strike("jab");
      else if (this.random() < 0.65) next.up = true;
      else next.x = -toward;
    } else if (
      observed.state === "attack" &&
      gap <
        (observed.move ? moveFor(observed, observed.move).reach + 20 : 105) &&
      this.random() < p.guard
    ) {
      next.x = -toward;
      next.down =
        observed.move !== null &&
        moveFor(observed, observed.move).level === "low" &&
        this.random() > p.error;
    } else if (
      gap > straightRange - 22 &&
      gap < counterRange - 8 &&
      this.attackCooldown <= 0 &&
      this.random() > p.error
    ) {
      strike("counter");
    } else if (gap > engageRange - 8) {
      next.x = toward;
      if (this.random() < (this.difficulty === "easy" ? 0.025 : 0.1))
        next.up = true;
    } else if (this.attackCooldown <= 0 && this.random() > p.error) {
      const r = this.random();
      strike(
        gap > range("jab")
          ? moves.straight.kind === "throw" && gap > range("straight")
            ? "sweep"
            : "straight"
          : r < 0.3
            ? "sweep"
            : r < 0.43
              ? "upper"
              : r < 0.6
                ? "counter"
                : r < 0.82
                  ? "jab"
                  : "straight",
      );
    } else if (gap < 50) next.x = -toward;
    else next.x = this.random() < 0.5 ? toward : -toward;
    this.intent = recoverGuard({ ...next, attack: false });
    return recoverGuard(next);
  }
}
