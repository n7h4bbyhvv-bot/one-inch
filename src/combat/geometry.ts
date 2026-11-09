import { FLOOR, strikePoint } from "./data";
import { characterFor, moveFor } from "./characters";
import type { Fighter, Rect } from "./types";
export const intersects = (a: Rect, b: Rect) =>
  // Half-open boundaries: ignore floating-point residue from fractional movement.
  a.x < b.x + b.w - 1e-7 &&
  a.x + a.w > b.x + 1e-7 &&
  a.y < b.y + b.h - 1e-7 &&
  a.y + a.h > b.y + 1e-7;
export function toWorld(f: Pick<Fighter, "x" | "y" | "facing">, r: Rect): Rect {
  return {
    x: f.x + (f.facing === 1 ? r.x : -r.x - r.w),
    y: FLOOR + f.y + r.y,
    w: r.w,
    h: r.h,
  };
}
export function airborne(f: Fighter) {
  return f.y < 0 || f.vy < 0;
}
export function lowProfile(f: Fighter): boolean {
  return (
    !airborne(f) &&
    (f.state === "crouch" ||
      (f.state === "guard" && f.guardLow) ||
      ((f.state === "blockstun" || f.state === "hitstun") && f.guardLow) ||
      (f.state === "attack" &&
        f.move !== null &&
        (moveFor(f, f.move).lowProfile ||
          (moveFor(f, f.move).lowWindow !== null &&
            f.frame >= moveFor(f, f.move).lowWindow![0] &&
            f.frame < moveFor(f, f.move).lowWindow![1]))))
  );
}
export function hurtbox(f: Fighter): Rect {
  const width = characterFor(f).hurtWidth;
  const lowWidth = Math.max(36, width + 8);
  let custom =
    f.state === "attack" &&
    f.move &&
    (!moveFor(f, f.move).hurtWindow ||
      (f.frame >= moveFor(f, f.move).hurtWindow![0] &&
        f.frame < moveFor(f, f.move).hurtWindow![1]))
      ? moveFor(f, f.move).hurt
      : null;
  if (custom && f.move) {
    const m = moveFor(f, f.move);
    if (m.hurtFollow) {
      const t = Math.max(
        0,
        Math.min(
          1,
          (f.frame - m.startup - m.active - 18) /
            Math.max(1, m.recovery - 1 - 18),
        ),
      );
      custom = { ...custom, w: 64 + (width - 64) * t * t * (3 - 2 * t) };
    }
  }
  const r = lowProfile(f)
    ? { x: -lowWidth / 2 - 4, y: -61, w: lowWidth, h: 61 }
    : custom
      ? custom
      : airborne(f)
        ? { x: -width / 2, y: -89, w: width, h: 77 }
        : { x: -width / 2, y: -94, w: width, h: 94 };
  return toWorld(f, r);
}
/** Extra distal limb is a separate rectangle. Never turn the empty space above a kick into a torso. */
export function hurtboxes(f: Fighter): Rect[] {
  const body = hurtbox(f);
  if (f.state !== "attack" || !f.move) return [body];
  const m = moveFor(f, f.move),
    exposed = m.limbHurt;
  if (!exposed || f.frame < m.startup) return [body];
  const recovery = Math.max(0, f.frame - m.startup - m.active),
    duration = m.hurtFollow ? m.recovery - 1 : Math.ceil(m.recovery * 0.35),
    t = Math.max(
      0,
      Math.min(
        1,
        (recovery - exposed.hold) / Math.max(1, duration - exposed.hold),
      ),
    );
  if (t >= 1) return [body];
  const point = strikePoint(m, Math.min(f.frame, m.startup + m.active - 1)),
    weight = t * t * (3 - 2 * t),
    x = point[0] + (exposed.fold[0] - point[0]) * weight,
    y = point[1] + (exposed.fold[1] - point[1]) * weight;
  const limb =
    m.limb === "hand"
      ? { x: 20, y: y - 9, w: Math.max(1, x + 7 - 20), h: 18 }
      : { x: x - 29, y: y - 9, w: 37, h: 18 };
  return [body, toWorld(f, limb)];
}
export function bodybox(f: Fighter): Rect {
  const width = characterFor(f).bodyWidth;
  return toWorld(f, {
    x: -width / 2,
    y: airborne(f) ? -80 : -65,
    w: width,
    h: 65,
  });
}
export function hitbox(f: Fighter): Rect | null {
  if (f.state !== "attack" || !f.move) return null;
  const m = moveFor(f, f.move);
  if (m.kind === "throw") return null;
  if (f.frame < m.startup || f.frame >= m.startup + m.active) return null;
  const [x, y] = strikePoint(m, f.frame),
    [w, h] = m.size;
  return toWorld(f, { x: x - w / 2, y: y - h / 2, w, h });
}

export interface Contact {
  time: number;
  point: { x: number; y: number };
  strike: Rect;
  target: Rect;
}
export function lerpRect(a: Rect, b: Rect, t: number): Rect {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    w: a.w + (b.w - a.w) * t,
    h: a.h + (b.h - a.h) * t,
  };
}
function contactPoint(a: Rect, b: Rect) {
  return {
    x: (Math.max(a.x, b.x) + Math.min(a.x + a.w, b.x + b.w)) / 2,
    y: (Math.max(a.y, b.y) + Math.min(a.y + a.h, b.y + b.h)) / 2,
  };
}
export function instantContact(a: Rect, b: Rect): Contact | null {
  return intersects(a, b)
    ? { time: 1, point: contactPoint(a, b), strike: a, target: b }
    : null;
}
/** Solve the four strict overlap inequalities over t∈[0,1]. No broad bounding union. */
export function sweepContact(
  a0: Rect,
  a1: Rect,
  b0: Rect,
  b1: Rect,
): Contact | null {
  const gaps = (a: Rect, b: Rect) => [
    a.x + a.w - b.x,
    b.x + b.w - a.x,
    a.y + a.h - b.y,
    b.y + b.h - a.y,
  ];
  const start = gaps(a0, b0),
    end = gaps(a1, b1);
  let entry = 0,
    exit = 1;
  for (let i = 0; i < 4; i++) {
    const velocity = end[i] - start[i];
    if (Math.abs(velocity) < 1e-12) {
      if (start[i] <= 1e-7) return null;
      continue;
    }
    const crossing = (1e-7 - start[i]) / velocity;
    if (velocity > 0) entry = Math.max(entry, crossing);
    else exit = Math.min(exit, crossing);
  }
  if (entry >= exit - 1e-10 || exit <= 0 || entry >= 1) return null;
  const time =
    Math.max(0, entry) + Math.min(1e-8, (exit - Math.max(0, entry)) / 2);
  const strike = lerpRect(a0, a1, time),
    target = lerpRect(b0, b1, time);
  return { time, point: contactPoint(strike, target), strike, target };
}
