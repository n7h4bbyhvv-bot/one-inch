import type { Fighter } from "../combat/types";
import { ease, mix, statePose, attackPose, type Pose } from "./motion";
export interface Presented {
  x: number;
  y: number;
  pose: Pose;
}
/** Read-only presentation history. It never feeds positions or poses back into combat. */
export class Presentation {
  private owner: Fighter | null = null;
  private previous: Presented | null = null;
  private current: Presented | null = null;
  private state = "";
  private age = 0;
  private gait = 0;
  private source: Pose | null = null;
  private transition = 0;
  private originY = 0;
  private settleY: number | null = null;
  reset(f: Fighter) {
    this.owner = f;
    this.age = 0;
    this.gait = 0;
    this.state = this.key(f);
    this.source = null;
    this.transition = 0;
    this.originY = f.y;
    this.settleY = null;
    this.current = { x: f.x, y: f.y, pose: statePose(f, 0, 0) };
    this.previous = this.current;
  }
  private key(f: Fighter) {
    return `${f.state}/${f.move}/${f.comboStage}/${f.guardLow}/${f.state === "guard" && f.input.defend}`;
  }
  advance(f: Fighter, frozen = false) {
    if (this.owner !== f || !this.current) {
      this.reset(f);
      return;
    }
    const before = this.current,
      key = this.key(f);
    this.previous = before;
    if (Math.abs(f.x - before.x) > 45) {
      this.reset(f);
      return;
    }
    if (frozen && key === this.state) return;
    if (key !== this.state) {
      this.settleY = null;
      this.state = key;
      this.age = 0;
      this.source = before.pose;
      this.originY = before.y;
      this.transition = ["hitstun", "knockdown", "ko", "blockstun"].includes(
        f.state,
      )
        ? 0
        : f.state === "attack"
          ? 2
          : f.state === "guard"
            ? 4
            : f.state === "crouch"
              ? 6
              : 6;
    } else if (!frozen) this.age++;
    if (
      !frozen &&
      (f.state === "walk" || (f.state === "guard" && !f.input.defend))
    )
      this.gait += Math.abs(f.x - before.x) / 60;
    let pose = statePose(f, this.age, this.gait);
    if (this.source && this.age < this.transition)
      pose = mix(this.source, pose, ease(this.age / this.transition));
    const y =
      this.settleY !== null
        ? this.settleY * (1 - ease(this.age / 14))
        : f.state === "ko"
          ? this.originY * (1 - ease(this.age / 20))
          : f.y;
    this.current = { x: f.x, y, pose };
  }
  sample(f: Fighter, alpha: number, snap = false): Presented {
    if (this.owner !== f || !this.current || !this.previous) this.reset(f);
    const a = this.previous!,
      b = this.current!;
    const t = snap ? 1 : Math.max(0, Math.min(1, alpha));
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      pose: mix(a.pose, b.pose, t),
    };
  }
  get logicalPose() {
    return this.current?.pose ?? null;
  }
  perform(f: Fighter, pose: Pose) {
    if (this.owner !== f || !this.current) this.reset(f);
    this.previous = this.current;
    this.current = { x: f.x, y: f.y, pose };
  }
  inspect(f: Fighter) {
    if (this.owner !== f || !this.current) this.reset(f);
    this.source = null;
    this.transition = 0;
    this.settleY = null;
    this.current = { x: f.x, y: f.y, pose: statePose(f, this.age, this.gait) };
    this.previous = this.current;
  }
  finishImpact(
    f: Fighter,
    move: import("../combat/types").MoveId,
    frame: number,
    stage = 0,
  ) {
    if (this.owner !== f || !this.current) this.reset(f);
    this.settleY = this.previous!.y;
    this.age = 0;
    this.transition = 10;
    this.source = attackPose(move, frame, f.character, stage);
    this.current = { x: f.x, y: this.settleY, pose: this.source };
    this.previous = this.current;
  }
  contactImpact(
    f: Fighter,
    move: import("../combat/types").MoveId,
    frame: number,
    time: number,
  ) {
    if (this.owner !== f || !this.current || !this.previous) this.reset(f);
    if (f.state !== "attack" || f.move !== move) return;
    const a = this.previous!,
      b = this.current!;
    this.current = {
      x: a.x + (b.x - a.x) * time,
      y: a.y + (b.y - a.y) * time,
      pose: attackPose(move, frame - 1 + time, f.character, f.comboStage),
    };
    this.previous = this.current;
  }
}
