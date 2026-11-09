import { RULES } from "./data";
import { moveFor } from "./characters";
import { airborne, toWorld } from "./geometry";
import type { Fighter, Rect, MoveId } from "./types";
export interface Grapple {
  move: MoveId;
  attacker: number;
  target: number;
  frame: number;
  direction: number;
  origin: number;
  targetOrigin: number;
  damage: number;
}
export function grabbox(f: Fighter): Rect | null {
  if (f.state !== "attack" || !f.move) return null;
  const m = moveFor(f, f.move);
  return m.kind === "throw" &&
    f.frame >= m.startup &&
    f.frame < m.startup + m.active
    ? toWorld(f, { x: 0, y: -65, w: m.reach, h: 65 })
    : null;
}
export function canGrab(a: Fighter, b: Fighter): boolean {
  if (!grabbox(a) || a.connected || airborne(a) || airborne(b)) return false;
  if (
    b.hp <= 0 ||
    b.invulnerable ||
    b.throwProtection ||
    !["idle", "walk", "crouch", "guard", "attack"].includes(b.state)
  )
    return false;
  const distance = (b.x - a.x) * a.facing;
  return distance >= 0 && distance <= moveFor(a, a.move!).reach + 1e-7;
}
/** Space out toward the existing facing. At a wall the attacker yields the required distance. */
export function releaseSpacing(
  a: Fighter,
  b: Fighter,
  direction: number,
  gap = 90,
) {
  b.x = Math.max(RULES.left, Math.min(RULES.right, a.x + direction * gap));
  a.x = b.x - direction * gap;
  if (a.x < RULES.left) {
    a.x = RULES.left;
    b.x = a.x + gap;
  }
  if (a.x > RULES.right) {
    a.x = RULES.right;
    b.x = a.x - gap;
  }
}
export function bindThrow(a: Fighter, b: Fighter): Grapple {
  const move = a.move!;
  const g = {
    move,
    attacker: a.id,
    target: b.id,
    frame: 0,
    direction: a.facing,
    origin: a.x,
    targetOrigin: b.x,
    damage: moveFor(a, a.move!).damage,
  };
  a.connected = true;
  a.result = "hit";
  for (const f of [a, b]) {
    f.state = f === a ? "throwing" : "thrown";
    f.frame = 0;
    f.buffer = null;
    f.jumpBuffer = 0;
    f.vx = f.vy = f.airX = 0;
    f.guardLow = false;
    f.knockdownPending = 0;
    f.throwSource = { character: a.character, move };
  }
  b.move = null;
  return g;
}
export function advanceThrow(g: Grapple, fighters: [Fighter, Fighter]) {
  g.frame++;
  const a = fighters[g.attacker],
    b = fighters[g.target],
    t = Math.min(1, g.frame / 16);
  a.frame = b.frame = g.frame;
  b.x =
    g.targetOrigin +
    (g.origin + g.direction * 70 - g.targetOrigin) * (t * t * (3 - 2 * t));
  b.x = Math.max(RULES.left, Math.min(RULES.right, b.x));
  b.y = -Math.sin(t * Math.PI) * 40;
  const impact = g.frame === 16;
  if (impact) b.hp = Math.max(0, b.hp - g.damage);
  if (g.frame >= 24) {
    releaseSpacing(a, b, g.direction);
    for (const f of [a, b]) {
      f.y = 0;
      f.vy = 0;
      f.move = null;
      f.frame = 0;
      f.throwProtection = 12;
      f.buffer = null;
      f.jumpBuffer = 0;
    }
    a.state = "landing";
    a.stun = 12;
    b.fallFromThrow = true;
    b.state = "knockdown";
    b.stun = 24;
  }
  return { impact, done: g.frame >= 24 };
}
