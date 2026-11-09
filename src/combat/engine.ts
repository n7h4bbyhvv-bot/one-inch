import {
  canGrab,
  bindThrow,
  advanceThrow,
  releaseSpacing,
  type Grapple,
} from "./grappling";
import { FLOOR, RULES, ROUND_FLOW, totalFrames } from "./data";
import { characterFor, moveFor } from "./characters";
import { Arbiter } from "./arbiter";
import { GUARD_RULES, guardAvailable, advanceGuard } from "./guard";
import { CHAIN_MOVES, CHAIN_RULES } from "./chain-data";
import { clearChain, canContinueChain } from "./chain";
import {
  airborne,
  bodybox,
  hitbox,
  hurtbox,
  hurtboxes,
  lowProfile,
  intersects,
  instantContact,
  sweepContact,
  type Contact,
} from "./geometry";
import {
  NEUTRAL,
  type CombatEvent,
  type Fighter,
  type Intent,
  type Phase,
  type MoveId,
  type CharacterId,
  type Move,
} from "./types";
export interface ContactTrace {
  comboStage?: number;
  fighter: number;
  move: MoveId;
  frame: number;
  from: import("./types").Rect;
  to: import("./types").Rect;
  targetFrom: import("./types").Rect;
  targetTo: import("./types").Rect;
  contact: Contact | null;
  swept: boolean;
  result: "hit" | "block" | "miss" | "protected";
}
export function createFighter(
  id: number,
  x: number,
  character: CharacterId = "haku",
): Fighter {
  return {
    id,
    character,
    x,
    y: 0,
    vy: 0,
    airX: 0,
    airUsed: false,
    facing: id === 0 ? 1 : -1,
    hp: characterFor({ character }).health,
    maxHp: characterFor({ character }).health,
    guardMeter: GUARD_RULES.capacity,
    guardLockout: 0,
    guardRegenDelay: 0,
    guardExhausted: false,
    comboStage: 0,
    comboWindow: 0,
    comboQueued: false,
    comboHits: 0,
    comboDamage: 0,
    comboDisplay: 0,
    comboTargetRecovery: 0,
    state: "idle",
    frame: 0,
    move: null,
    connected: false,
    stun: 0,
    invulnerable: 0,
    throwProtection: 0,
    fallFromThrow: false,
    throwSource: null,
    vx: 0,
    input: { ...NEUTRAL },
    buffer: null,
    lastMove: null,
    result: null,
    flash: 0,
    recoveries: 0,
    jumpBuffer: 0,
    lastInput: "—",
    guardLow: false,
    knockdownPending: 0,
  };
}
const actionable = (f: Fighter) =>
  ["idle", "walk", "crouch", "guard"].includes(f.state);
export class Combat {
  characters: [CharacterId, CharacterId];
  fighters: [Fighter, Fighter] = [createFighter(0, 245), createFighter(1, 395)];
  arbiters = [new Arbiter(), new Arbiter()];
  grapple: Grapple | null = null;
  phase: Phase = "intro";
  tick = 0;
  time = RULES.seconds * 60;
  intro: number = ROUND_FLOW.intro;
  hitstop = 0;
  round = 1;
  winner: number | null = null;
  events: CombatEvent[] = [];
  history: string[] = [];
  traces: ContactTrace[] = [];
  constructor(characters: [CharacterId, CharacterId] = ["haku", "haku"]) {
    this.characters = [...characters];
    this.reset();
  }
  reset(
    swapped = false,
    characters: [CharacterId, CharacterId] = this.characters,
  ) {
    this.characters = [...characters];
    this.grapple = null;
    this.fighters = [
      createFighter(0, swapped ? 395 : 245, characters[0]),
      createFighter(1, swapped ? 245 : 395, characters[1]),
    ];
    this.arbiters.forEach((a) => a.reset());
    this.phase = "intro";
    this.time = RULES.seconds * 60;
    this.intro = ROUND_FLOW.intro;
    this.hitstop = 0;
    this.winner = null;
    this.events = [];
    this.history = [];
    this.traces = [];
    this.tick = 0;
    this.face();
  }
  face() {
    for (const f of this.fighters)
      if (actionable(f) || f.state === "landing")
        f.facing = this.fighters[1 - f.id].x >= f.x ? 1 : -1;
  }
  step(inputs: [Intent, Intent]) {
    this.events = [];
    this.tick++;
    if (this.phase === "over") return;
    if (this.phase === "intro") {
      if (--this.intro <= 0) {
        this.phase = "fight";
        this.events.push({ kind: "start", x: 320, y: 160, fighter: 0 });
      }
      return;
    }
    if (this.grapple) {
      this.time = Math.max(0, this.time - 1);
      const g = this.grapple,
        result = advanceThrow(g, this.fighters);
      this.arbiters.forEach((a) => a.reset());
      this.traces = [];
      if (result.impact) {
        const b = this.fighters[g.target];
        this.events.push({
          kind: "hit",
          character: this.fighters[g.attacker].character,
          x: b.x,
          y: FLOOR - 10,
          fighter: b.id,
          move: g.move,
          damage: g.damage,
        });
      }
      if (result.done) {
        this.grapple = null;
        if (this.fighters.some((f) => f.hp <= 0) || this.time <= 0)
          this.finish();
      }
      return;
    }
    this.face();
    this.fighters.forEach((f, i) => {
      f.input = { ...inputs[i], x: Math.sign(inputs[i].x) };
      if (f.input.defend) f.jumpBuffer = 0;
      const request = this.arbiters[i].read(f.input, f.facing, airborne(f));
      if (request.move && !(request.move === "air" && f.airUsed)) {
        if (
          request.move === "jab" &&
          canContinueChain(f, this.fighters[1 - f.id])
        ) {
          f.comboQueued = true;
          f.buffer = null;
        } else if (!(request.move === "jab" && f.comboQueued))
          f.buffer = {
            move: request.move,
            ttl:
              request.move === "jab" && f.state === "attack" && f.comboStage > 0
                ? CHAIN_RULES.buffer
                : RULES.buffer,
          };
        f.lastInput = request.move.toUpperCase() + " @" + this.tick + "F";
      }
      if (request.jump) f.jumpBuffer = RULES.buffer;
    });
    if (this.hitstop > 0) {
      this.hitstop--;
      return;
    }
    this.traces = [];
    const previous = this.fighters.map((f) => ({
      ...f,
      input: { ...f.input },
    }));
    this.time--;
    for (const f of this.fighters) this.advance(f);
    this.separate();
    this.face();
    const contacts = this.fighters.flatMap((a) => {
      const b = this.fighters[1 - a.id],
        box = hitbox(a);
      if (!box || a.connected) return [];
      const old = previous[a.id],
        oldTarget = previous[b.id],
        oldBox = hitbox(old);
      const swept = Boolean(
        oldBox &&
        old.move === a.move &&
        old.facing === a.facing &&
        old.frame + 1 === a.frame &&
        !oldTarget.invulnerable &&
        oldTarget.state !== "knockdown",
      );
      const parts = hurtboxes(b),
        oldParts = hurtboxes(oldTarget),
        from = swept ? oldBox! : box;
      const candidates = parts.map((target, i) => {
        const targetFrom = oldParts[i] ?? target;
        // A new limb has no prior continuous path; only consecutive parts can sweep.
        const continuous =
          swept &&
          (i === 0 ||
            (oldParts[i] &&
              oldTarget.move === b.move &&
              oldTarget.frame + 1 === b.frame));
        return {
          target,
          targetFrom,
          continuous: Boolean(continuous),
          contact: continuous
            ? sweepContact(from, box, targetFrom, target)
            : instantContact(box, target),
        };
      });
      const { target, targetFrom, contact, continuous } =
        candidates
          .filter((v) => v.contact)
          .sort((a, b) => a.contact!.time - b.contact!.time)[0] ??
        candidates[0];
      const protectedTarget = Boolean(
        b.invulnerable || b.state === "ko" || b.state === "knockdown",
      );
      const blocked = this.canBlock(b, moveFor(a, a.move!).level);
      this.traces.push({
        comboStage: a.comboStage,
        fighter: a.id,
        move: a.move!,
        frame: a.frame,
        from: continuous ? from : box,
        to: box,
        targetFrom,
        targetTo: target,
        contact,
        swept: continuous,
        result: protectedTarget
          ? "protected"
          : !contact
            ? "miss"
            : blocked
              ? "block"
              : "hit",
      });
      if (protectedTarget || !contact) return [];
      return [
        {
          a,
          b,
          contact,
          swept: continuous,
          move: a.move!,
          attack: moveFor(a, a.move!),
          stage: a.comboStage,
          targetStunned: b.state === "hitstun",
          targetGrounded: !airborne(b),
          counter:
            b.state === "attack" && b.frame < moveFor(b, b.move!).startup,
          blocked,
          targetLow: lowProfile(b),
        },
      ];
    });
    const throws = this.fighters.filter((a) =>
      canGrab(a, this.fighters[1 - a.id]),
    );
    // Both contacts were sampled before either fighter can be interrupted: trades are order independent.
    const impulses = [0, 0];
    for (const contact of contacts) {
      const m = contact.attack,
        direction = contact.a.facing;
      impulses[contact.b.id] +=
        direction * m.push * (contact.blocked ? 0.18 : 0.27);
      impulses[contact.a.id] -=
        direction * (contact.blocked ? 1.2 : contact.stage === 3 ? 18 : 0.6);
      this.resolve(contact);
    }
    this.fighters.forEach((f, i) => {
      if (impulses[i] !== 0) f.vx = impulses[i];
    });
    const validThrows = throws.filter(
      (a) => a.state === "attack" && canGrab(a, this.fighters[1 - a.id]),
    );
    if (validThrows.length === 2) {
      const [a, b] = this.fighters;
      const dir = a.facing;
      releaseSpacing(a, b, dir);
      for (const f of this.fighters) {
        f.state = "landing";
        f.stun = 12;
        f.frame = 0;
        f.connected = true;
        f.move = null;
        f.throwProtection = 12;
        f.buffer = null;
        f.jumpBuffer = 0;
        f.vx = 0;
      }
      this.history.unshift("互投解脱 · 双方无伤害");
      this.events.push({
        kind: "tech",
        x: (a.x + b.x) / 2,
        y: FLOOR - 60,
        fighter: 0,
      });
    } else if (validThrows.length === 1) {
      const a = validThrows[0],
        b = this.fighters[1 - a.id];
      this.grapple = bindThrow(a, b);
      this.hitstop = 0;
      this.history.unshift(`${a.id + 1}P ${moveFor(a, a.move!).name} · 投成立`);
      this.events.push({
        kind: "grab",
        character: a.character,
        x: b.x,
        y: FLOOR - 50,
        fighter: b.id,
        move: a.move!,
      });
    }
    this.history.length = Math.min(6, this.history.length);
    if (
      !this.grapple &&
      (this.fighters.some((f) => f.hp <= 0) || this.time <= 0)
    )
      this.finish();
  }
  private advance(f: Fighter) {
    f.comboDisplay = Math.max(0, f.comboDisplay - 1);
    const target = this.fighters[1 - f.id];
    if (f.comboWindow > 0 && !canContinueChain(f, target)) {
      f.comboWindow = 0;
      f.comboQueued = false;
    }
    const chained = f.comboQueued && canContinueChain(f, target);
    if (chained) {
      f.comboStage = f.comboStage === 1 ? 2 : 3;
      f.comboWindow = 0;
      f.comboQueued = false;
      f.frame = 0;
      f.connected = false;
      f.result = null;
      f.buffer = null;
      f.jumpBuffer = 0;
      this.arbiters[f.id].pending = null;
      f.lastInput = `CHAIN ${f.comboStage} @${this.tick}F`;
    }
    f.flash = Math.max(0, f.flash - 1);
    f.invulnerable = Math.max(0, f.invulnerable - 1);
    f.throwProtection = Math.max(0, f.throwProtection - 1);
    f.x += f.vx;
    f.vx *= 0.72;
    if (airborne(f)) {
      f.x += f.airX;
      f.y += f.vy;
      f.vy += RULES.gravity;
      if (f.y >= 0 && f.vy > 0) {
        f.y = 0;
        f.vy = 0;
        f.airX = 0;
        f.airUsed = false;
        f.frame = 0;
        if (f.state === "hitstun" || f.knockdownPending) {
          f.state = "knockdown";
          f.stun = Math.max(16, f.knockdownPending);
          f.knockdownPending = 0;
          f.move = null;
        } else {
          const attacked = f.state === "attack";
          f.state = "landing";
          f.stun = RULES.landing + (attacked ? 3 : 0);
          f.move = null;
        }
        this.events.push({ kind: "land", x: f.x, y: FLOOR, fighter: f.id });
      }
    }
    if (["hitstun", "blockstun", "knockdown", "landing"].includes(f.state)) {
      if (--f.stun <= 0) {
        const protectedState = f.state === "hitstun" || f.state === "knockdown";
        f.state = airborne(f) ? "jump" : "idle";
        f.frame = 0;
        f.move = null;
        clearChain(f);
        if (f.knockdownPending && !airborne(f)) {
          f.state = "knockdown";
          f.stun = f.knockdownPending;
          f.knockdownPending = 0;
        } else {
          if (protectedState) f.invulnerable = RULES.protection;
          f.throwProtection = 12;
          f.fallFromThrow = false;
          f.throwSource = null;
          f.recoveries++;
        }
      }
    } else if (f.state === "attack" && f.move) {
      if (!chained) f.frame++;
      const m = moveFor(f, f.move);
      if (!airborne(f) && f.frame >= m.driftStart && f.frame < m.driftEnd)
        f.x += f.facing * m.drift;
      if (f.frame === m.startup)
        this.events.push({
          kind: "swing",
          character: f.character,
          x: f.x,
          y: FLOOR + f.y - 60,
          fighter: f.id,
          move: f.move,
          comboStage: f.comboStage,
        });
      if (f.frame >= totalFrames(m)) {
        if (!f.connected) f.result = "whiff";
        f.state = airborne(f) ? "jump" : "idle";
        f.move = null;
        f.frame = 0;
        clearChain(f);
      }
    }
    if (actionable(f) || f.state === "jump") {
      if (
        f.buffer &&
        (f.buffer.move === "air") === airborne(f) &&
        !(f.buffer.move === "air" && f.airUsed)
      ) {
        f.move = f.buffer.move;
        f.lastMove = f.move;
        f.buffer = null;
        f.state = "attack";
        f.frame = 0;
        f.connected = false;
        f.result = null;
        clearChain(f);
        f.comboStage = f.move === "jab" && !airborne(f) ? 1 : 0;
        f.comboHits = 0;
        f.comboDamage = 0;
        f.comboDisplay = 0;
        if (f.move === "air") f.airUsed = true;
      } else if (actionable(f)) {
        if (f.input.defend && guardAvailable(f)) {
          f.guardLow = f.input.down && !f.input.up;
          f.state = "guard";
          f.frame++;
        } else if (f.jumpBuffer > 0) {
          f.state = "jump";
          f.y = -0.01;
          f.vy = RULES.jumpVelocity;
          f.airX = f.input.x * characterFor(f).jumpSpeed;
          f.airUsed = false;
          f.jumpBuffer = 0;
          f.frame = 0;
          this.events.push({ kind: "jump", x: f.x, y: FLOOR, fighter: f.id });
        } else if (f.input.down && !f.input.up) {
          f.guardLow = f.input.x * f.facing < 0 && guardAvailable(f);
          f.state = f.guardLow ? "guard" : "crouch";
          f.frame++;
        } else if (f.input.x) {
          f.guardLow = false;
          const backward = f.input.x * f.facing < 0;
          f.state = backward && guardAvailable(f) ? "guard" : "walk";
          f.x +=
            f.input.x *
            (backward ? characterFor(f).retreat : characterFor(f).speed);
          f.frame++;
        } else {
          f.guardLow = false;
          f.state = "idle";
          f.frame++;
        }
      } else f.frame++;
    }
    advanceGuard(f);
    if (f.comboWindow > 0) f.comboWindow--;
    if (f.buffer && --f.buffer.ttl <= 0) f.buffer = null;
    if (f.jumpBuffer > 0) f.jumpBuffer--;
    f.x = Math.max(RULES.left, Math.min(RULES.right, f.x));
  }
  private separate() {
    const [a, b] = this.fighters;
    if (!intersects(bodybox(a), bodybox(b))) return;
    const dir = b.x >= a.x ? 1 : -1,
      overlap = (bodybox(a).w + bodybox(b).w) / 2 - Math.abs(a.x - b.x);
    if (overlap <= 0) return;
    a.x -= (dir * overlap) / 2;
    b.x += (dir * overlap) / 2;
    for (const [f, other] of [
      [a, b],
      [b, a],
    ]) {
      if (f.x < RULES.left) {
        other.x += RULES.left - f.x;
        f.x = RULES.left;
      }
      if (f.x > RULES.right) {
        other.x -= f.x - RULES.right;
        f.x = RULES.right;
      }
    }
  }
  private canBlock(f: Fighter, level: string) {
    if (
      !guardAvailable(f) ||
      airborne(f) ||
      !["idle", "walk", "crouch", "guard", "blockstun"].includes(f.state)
    )
      return false;
    const back = f.input.defend || f.input.x * f.facing < 0,
      low = f.input.down && !f.input.up;
    if (!back) return false;
    return level === "low" ? low : level === "high" ? !low : true;
  }
  private resolve({
    a,
    b,
    contact,
    swept,
    move,
    counter,
    blocked,
    targetLow,
    attack,
    stage,
    targetStunned,
    targetGrounded,
  }: {
    a: Fighter;
    b: Fighter;
    contact: Contact;
    swept: boolean;
    move: MoveId;
    counter: boolean;
    blocked: boolean;
    targetLow: boolean;
    attack: Move;
    stage: number;
    targetStunned: boolean;
    targetGrounded: boolean;
  }) {
    const m = attack;
    a.connected = true;
    a.result = blocked ? "block" : "hit";
    const damage = blocked
      ? 0
      : Math.round(
          m.damage *
            (counter ? 1.15 : 1) *
            (stage === 2 ? 0.75 : stage === 3 ? 0.5 : 1),
        );
    b.hp = Math.max(0, b.hp - damage);
    b.state = blocked ? "blockstun" : "hitstun";
    b.stun = blocked ? m.blockstun : m.hitstun + (counter ? 2 : 0);
    b.frame = 0;
    b.buffer = null;
    b.jumpBuffer = 0;
    clearChain(b);
    b.guardLow = blocked ? b.input.down && !b.input.up : targetLow;
    b.flash = blocked ? 0 : 4;
    if (!blocked && stage > 0 && move === "jab") {
      const linked =
        stage === 1 ||
        (targetStunned &&
          b.recoveries === a.comboTargetRecovery &&
          a.comboHits === stage - 1);
      a.comboHits = linked ? stage : 1;
      a.comboDamage = linked && stage > 1 ? a.comboDamage + damage : damage;
      a.comboDisplay = CHAIN_RULES.display;
      if (stage === 1) a.comboTargetRecovery = b.recoveries;
      if (
        linked &&
        stage < 3 &&
        targetGrounded &&
        a.state === "attack" &&
        a.comboStage === stage
      ) {
        const next = CHAIN_MOVES[a.character][stage === 1 ? 0 : 1];
        a.comboWindow = Math.max(
          0,
          Math.min(
            CHAIN_RULES.maxWindow,
            b.stun - next.startup - next.active - 1,
          ),
        );
        if (a.buffer?.move === "jab" && a.comboWindow > 0) {
          a.comboQueued = true;
          a.buffer = null;
        }
      }
    } else {
      a.comboWindow = 0;
      a.comboQueued = false;
    }
    if (!blocked) {
      b.knockdownPending = m.knockdown;
      if (m.launch) {
        b.y = Math.min(-0.01, b.y);
        b.vy = m.launch;
        b.airX = a.facing * 1.2;
        b.knockdownPending = 18;
      } else if (airborne(b)) {
        b.vy = Math.min(b.vy, -2);
        b.airX = a.facing * 1.1;
        b.knockdownPending = 16;
      }
    }
    this.hitstop = Math.max(this.hitstop, blocked ? 4 : m.stop);
    const { x, y } = contact.point;
    this.events.push({
      kind: blocked ? "block" : "hit",
      character: a.character,
      x,
      y,
      fighter: b.id,
      move,
      damage,
      counter,
      time: contact.time,
      swept,
      comboStage: stage,
    });
    this.history.unshift(
      `${a.id + 1}P ${m.name} · ${blocked ? "格挡" : counter ? "COUNTER " + damage : "命中 " + damage}`,
    );
    this.history.length = Math.min(6, this.history.length);
  }
  private finish() {
    this.grapple = null;
    this.phase = "over";
    const [a, b] = this.fighters;
    const left = a.hp / a.maxHp,
      right = b.hp / b.maxHp;
    this.winner = Math.abs(left - right) < 1e-9 ? null : left > right ? 0 : 1;
    for (const f of this.fighters) {
      f.buffer = null;
      f.flash = 0;
      f.vx = 0;
      f.vy = 0;
      f.y = 0;
      f.airX = 0;
      f.frame = 0;
      f.jumpBuffer = 0;
      f.knockdownPending = 0;
      f.move = null;
      clearChain(f);
      f.state = f.hp <= 0 ? "ko" : "idle";
    }
    this.events.push({ kind: "ko", x: 320, y: 160, fighter: this.winner ?? 0 });
  }
}
