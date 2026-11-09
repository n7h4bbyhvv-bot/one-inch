import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../src/combat/engine";
import { MOVES, RULES } from "../src/combat/data";
import { NEUTRAL as N } from "../src/combat/types";
import { attackPose } from "../src/render/motion";
function round(gap: number, swapped = false) {
  const g = new Combat();
  g.reset(swapped);
  g.phase = "fight";
  g.fighters[0].x = swapped ? 200 + gap : 200;
  g.fighters[1].x = swapped ? 200 : 200 + gap;
  g.face();
  return g;
}
function kick(g: Combat, defend = false, low = false) {
  const attack = { ...N, x: -g.fighters[0].facing, attack: true };
  const guard = { ...N, defend, down: low };
  g.step([attack, guard]);
  for (let n = 0; n < 75; n++) g.step([N, guard]);
}
test("V2.2 back attack is a long-range turning kick with readable startup and punishable recovery", () => {
  const m = MOVES.counter;
  assert.equal(m.name, "转身后蹬");
  assert.ok(m.reach > MOVES.straight.reach && m.reach <= 110);
  assert.ok(m.startup >= 15 && m.recovery >= 30);
  for (const swapped of [false, true]) {
    const g = round(106, swapped);
    kick(g);
    assert.equal(g.fighters[1].hp, RULES.hp - m.damage);
    const h = round(106, swapped);
    h.step([{ ...N, attack: true, x: h.fighters[0].facing }, N]);
    for (let n = 0; n < 60; n++) h.step([N, N]);
    assert.equal(
      h.fighters[1].hp,
      RULES.hp,
      "straight cannot cover the same gap",
    );
  }
});
test("V2.2 turning kick's foot follows every authoritative active point; hands stay close", () => {
  const m = MOVES.counter;
  for (let n = 0; n < m.active; n++) {
    const p = attackPose("counter", m.startup + n);
    assert.deepEqual(p.foot, [m.path[n][0] - 3, m.path[n][1] + 3]);
    assert.ok(p.hand[0] < 35);
  }
});
test("V2.2 turning kick can be blocked standing or crouching and cannot cancel its long recovery", () => {
  for (const low of [false, true]) {
    const g = round(70);
    kick(g, true, low);
    assert.equal(g.fighters[1].hp, RULES.hp);
    assert.ok(g.history.some((v) => v.includes("格挡")));
  }
  const g = round(220);
  g.step([{ ...N, x: -1, attack: true }, N]);
  for (let n = 0; n < 28; n++) g.step([N, N]);
  g.step([{ ...N, attack: true, defend: true }, N]);
  assert.equal(g.fighters[0].move, "counter");
  assert.equal(g.fighters[0].state, "attack");
});
test("V2.2 opening freezes battle, discards attack presses, and reset clears all round results", () => {
  const g = new Combat();
  const initial = g.fighters.map((f) => [f.x, f.y, f.hp]);
  for (let n = 0; n < 105; n++) {
    g.step([
      { ...N, x: 1, attack: true },
      { ...N, up: true, attack: true },
    ]);
    assert.equal(g.time, RULES.seconds * 60);
    assert.deepEqual(
      g.fighters.map((f) => [f.x, f.y, f.hp]),
      initial,
    );
  }
  assert.equal(g.phase, "fight");
  for (let n = 0; n < 4; n++) g.step([N, N]);
  assert.ok(g.fighters.every((f) => !f.move && !f.buffer));
  g.reset();
  assert.equal(g.phase, "intro");
  assert.equal(g.winner, null);
  assert.equal(g.intro, 105);
});

import { openingPose, victoryPose } from "../src/render/ceremony";
import { base, stancePose } from "../src/render/motion";
import { Presentation } from "../src/render/presentation";
test("V2.2 both opening sequences are distinct, continuous and end in a playable neutral stance", () => {
  assert.notDeepEqual(openingPose("haku", 30), openingPose("sumi", 30));
  for (const id of ["haku", "sumi"] as const) {
    assert.deepEqual(openingPose(id, 105), stancePose(id));
    for (const frame of [12, 28, 48, 65, 82]) {
      const a = openingPose(id, frame - 0.001),
        b = openingPose(id, frame);
      assert.ok(Math.hypot(a.head[0] - b.head[0], a.head[1] - b.head[1]) < 0.1);
    }
  }
});
test("V2.2 victory presents an elevated fist or salute while retaining a stable planted stance", () => {
  assert.deepEqual(victoryPose("haku", 0), base);
  assert.deepEqual(victoryPose("sumi", 0), stancePose("sumi"));
  assert.ok(victoryPose("haku", 65).hand[1] < -110);
  assert.ok(victoryPose("sumi", 65).head[1] > base.head[1]);
  for (const id of ["haku", "sumi"] as const) {
    assert.equal(victoryPose(id, 200).foot[1], 0);
    assert.equal(victoryPose(id, 200).rearFoot[1], 0);
  }
});
test("V2.2 ceremony presentation interpolates without changing combat, inspection and reset clear it", () => {
  const g = new Combat(),
    f = g.fighters[0],
    p = new Presentation();
  p.reset(f);
  const snapshot = JSON.stringify(f);
  p.perform(f, openingPose("haku", 30));
  assert.equal(JSON.stringify(f), snapshot);
  assert.notDeepEqual(p.sample(f, 1, true).pose, base);
  p.inspect(f);
  assert.deepEqual(p.sample(f, 1, true).pose, base);
  p.perform(f, victoryPose("haku", 70));
  p.reset(f);
  assert.deepEqual(p.sample(f, 1, true).pose, base);
});
