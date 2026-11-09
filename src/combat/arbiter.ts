import { RULES } from "./data";
import { command } from "./commands";
import { NEUTRAL, type Facing, type Intent, type MoveId } from "./types";
/** Direction/attack arbitration is advanced ONLY by the fixed simulation tick. */
export class Arbiter {
  tick = 0;
  wasUp = false;
  jumpDue = -1;
  pending: { at: number; facing: Facing } | null = null;
  recent: Intent = { ...NEUTRAL };
  recentAt = -99;
  reset() {
    this.tick = 0;
    this.wasUp = false;
    this.jumpDue = -1;
    this.pending = null;
    this.recent = { ...NEUTRAL };
    this.recentAt = -99;
  }
  read(
    i: Intent,
    facing: Facing,
    air: boolean,
  ): { move: MoveId | null; jump: boolean } {
    this.tick++;
    let move: MoveId | null = null,
      jump = false;
    const directional = Boolean(i.x || i.up !== i.down);
    if (directional) {
      this.recent = { ...i };
      this.recentAt = this.tick;
    }
    if (i.defend && !air) this.jumpDue = -1;
    if (i.up && !i.down && !i.defend && !this.wasUp && !air)
      this.jumpDue = this.tick + RULES.jumpGrace;
    this.wasUp = i.up;
    if (air) {
      this.jumpDue = -1;
      if (i.attack) {
        move = "air";
        this.pending = null;
      }
    } else if (i.attack) {
      const selected = directional
        ? i
        : this.tick - this.recentAt <= RULES.attackGrace
          ? this.recent
          : null;
      if (selected) {
        move = command(selected, facing);
        this.pending = null;
      } else if (!this.pending) this.pending = { at: this.tick, facing };
    }
    if (!move && this.pending) {
      if (directional) {
        move = command(i, this.pending.facing);
        this.pending = null;
      } else if (this.tick - this.pending.at >= RULES.attackGrace) {
        move = "jab";
        this.pending = null;
      }
    }
    if (move) this.jumpDue = -1;
    if (this.jumpDue >= 0 && this.tick >= this.jumpDue) {
      jump = true;
      this.jumpDue = -1;
    }
    return { move, jump };
  }
}
