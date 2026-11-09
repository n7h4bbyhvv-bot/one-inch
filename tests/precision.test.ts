import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../src/combat/engine";
import { NEUTRAL as N } from "../src/combat/types";
function fight() {
  const g = new Combat();
  g.phase = "fight";
  g.fighters[0].x = 280;
  g.fighters[1].x = 360;
  return g;
}
test("same-tick trade recoil is accumulated symmetrically rather than overwritten by player order", () => {
  const g = fight();
  g.fighters[0].x = 300;
  g.fighters[1].x = 340;
  g.step([
    { ...N, attack: true },
    { ...N, attack: true },
  ]);
  for (let i = 0; i < 45; i++) {
    g.step([N, N]);
    assert.ok(Math.abs(g.fighters[0].vx + g.fighters[1].vx) < 1e-8);
    assert.ok(Math.abs(g.fighters[0].x + g.fighters[1].x - 640) < 1e-8);
  }
});

import {
  sweepContact,
  intersects,
  hitbox,
  hurtbox,
} from "../src/combat/geometry";
import { MOVES } from "../src/combat/data";
const r = (x: number, y: number, w = 4, h = 4) => ({ x, y, w, h });
test("continuous relative contact catches an intervening target with no endpoint overlap", () => {
  const a = r(0, 0),
    b = r(20, 0),
    target = r(10, 0);
  assert.equal(intersects(a, target), false);
  assert.equal(intersects(b, target), false);
  const hit = sweepContact(a, b, target, target);
  assert.ok(hit && hit.time > 0 && hit.time < 1);
  assert.ok(Math.abs(hit.point.x - 10) < 1e-5);
});
test("continuous contact uses relative defender motion, not just attacker movement", () => {
  const a = r(0, 0),
    hit = sweepContact(a, a, r(10, 0), r(-10, 0));
  assert.ok(hit && hit.time > 0 && hit.time < 1);
});
test("a diagonal swept bounding union cannot manufacture contact in an empty corner", () => {
  assert.equal(sweepContact(r(0, 0), r(20, 20), r(0, 20), r(0, 20)), null);
  assert.equal(
    sweepContact(r(0, 0), r(10, 0), r(14, 0), r(14, 0)),
    null,
    "touch at t=1 is not overlap",
  );
});
test("sweep contact is mirrored exactly and is bounded by the two motion endpoints", () => {
  const mirror = (a: ReturnType<typeof r>) => ({ ...a, x: 100 - a.x - a.w });
  const a0 = r(0, 2),
    a1 = r(24, 4),
    b0 = r(14, 0, 4, 8),
    b1 = r(8, 1, 4, 8),
    first = sweepContact(a0, a1, b0, b1)!,
    second = sweepContact(mirror(a0), mirror(a1), mirror(b0), mirror(b1))!;
  assert.ok(Math.abs(first.time - second.time) < 1e-8);
  assert.ok(Math.abs(first.point.x + second.point.x - 100) < 1e-8);
});
test("only consecutive active frames sweep: startup and recovery never become damaging", () => {
  const g = fight(),
    f = g.fighters[0];
  f.state = "attack";
  f.move = "straight";
  f.frame = MOVES.straight.startup - 1;
  g.step([N, N]);
  assert.ok(g.traces.every((t) => !t.swept));
  f.connected = false;
  f.frame = MOVES.straight.startup + 1;
  g.fighters[1].hp = 1000;
  g.step([N, N]);
  assert.ok(g.traces.every((t) => t.swept));
  const h = fight(),
    last = h.fighters[0];
  last.state = "attack";
  last.move = "straight";
  last.frame = MOVES.straight.startup + MOVES.straight.active - 1;
  h.step([N, N]);
  assert.equal(hitbox(last), null);
  assert.equal(h.traces.length, 0);
});

test("a descending fighter can be caught during the active sweep path even when both sampled endpoints miss", () => {
  const g = fight();
  g.fighters[0].x = 280;
  g.fighters[1].x = 320;
  g.fighters[1].y = -50;
  g.fighters[1].state = "jump";
  g.step([{ ...N, down: true, attack: true }, N]);
  let caught = false;
  for (let n = 0; n < 20; n++) {
    g.step([N, N]);
    if (g.events.some((e) => e.kind === "hit")) {
      const trace = g.traces[0];
      assert.ok(trace.swept);
      assert.equal(intersects(trace.from, trace.targetFrom), false);
      assert.equal(intersects(trace.to, trace.targetTo), false);
      assert.ok(
        trace.contact && trace.contact.time > 0 && trace.contact.time < 1,
      );
      caught = true;
      break;
    }
  }
  assert.equal(caught, true);
});

test("swept inequalities also handle changing hurtbox dimensions and preserve strict boundaries", () => {
  const target = r(10, 0, 2, 4),
    hit = sweepContact(r(0, 0, 2, 4), r(0, 0, 12, 4), target, target);
  assert.ok(hit && Math.abs(hit.time - 0.8) < 1e-5);
  const edge = r(12, 0, 2, 4);
  assert.equal(sweepContact(r(0, 0, 2, 4), r(0, 0, 12, 4), edge, edge), null);
});
import { lerpRect } from "../src/combat/geometry";
test("continuous solver agrees with sampled overlap and reports a valid interior contact across 400 seeded motions", () => {
  let seed = 21819;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let n = 0; n < 400; n++) {
    const box = () => ({
      x: rand() * 60,
      y: rand() * 60,
      w: 2 + rand() * 10,
      h: 2 + rand() * 10,
    });
    const a0 = box(),
      a1 = box(),
      b0 = box(),
      b1 = box(),
      hit = sweepContact(a0, a1, b0, b1);
    let sampled = false;
    for (let t = 0; t <= 300; t++)
      if (intersects(lerpRect(a0, a1, t / 300), lerpRect(b0, b1, t / 300))) {
        sampled = true;
        break;
      }
    if (sampled) assert.ok(hit);
    if (hit) {
      assert.ok(intersects(hit.strike, hit.target));
      assert.ok(hit.time >= 0 && hit.time <= 1);
    }
  }
});
