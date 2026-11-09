import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../src/combat/engine";
import { MOVES, totalFrames } from "../src/combat/data";
import { NEUTRAL as N, type Intent } from "../src/combat/types";
function fight(gap: number, swapped = false) {
  const g = new Combat();
  g.phase = "fight";
  g.fighters[0].x = swapped ? 200 + gap : 200;
  g.fighters[1].x = swapped ? 200 : 200 + gap;
  g.face();
  return g;
}
function tick(g: Combat, count: number, b: Intent = N) {
  for (let n = 0; n < count; n++) g.step([N, b]);
}
function start(g: Combat) {
  g.step([{ ...N, x: -g.fighters[0].facing, attack: true }, N]);
}
test("V2.3 back kick has a restrained reach and longer commitment", () => {
  const m = MOVES.counter;
  assert.ok(m.reach <= 110 && m.reach > MOVES.straight.reach);
  assert.ok(m.startup >= 24);
  assert.ok(m.recovery >= 42);
  assert.ok(m.damage >= 90 && m.damage <= 100);
});
test("V2.3 old 120px kick range now whiffs, while 106px still connects on either side", () => {
  for (const swapped of [false, true])
    for (const gap of [106, 120]) {
      const g = fight(gap, swapped);
      start(g);
      tick(g, 100);
      assert.equal(
        g.fighters[1].hp,
        gap === 106 ? 1000 - MOVES.counter.damage : 1000,
      );
      assert.equal(g.fighters[0].result, gap === 106 ? "hit" : "whiff");
    }
});
test("V2.3 a responding straight can interrupt the turning startup, symmetrically", () => {
  for (const swapped of [false, true]) {
    const g = fight(60, swapped);
    start(g);
    tick(g, 9);
    g.step([N, { ...N, attack: true, x: g.fighters[1].facing }]);
    tick(g, 13);
    assert.ok(
      g.fighters[0].hp < 1000,
      "kick startup can be reacted to and interrupted",
    );
    assert.equal(g.fighters[1].hp, 1000);
    assert.equal(g.fighters[0].state, "hitstun");
  }
});
test("V2.3 stepping in after a whiff punishes recovery before the kicker can guard", () => {
  for (const swapped of [false, true]) {
    const g = fight(120, swapped),
      [kicker, opponent] = g.fighters;
    start(g);
    tick(g, MOVES.counter.startup + MOVES.counter.active);
    assert.equal(kicker.result, null);
    assert.equal(opponent.hp, 1000);
    tick(g, 18, { ...N, x: opponent.facing });
    g.step([
      { ...N, defend: true },
      { ...N, x: opponent.facing, attack: true },
    ]);
    for (let n = 0; n < 16; n++) g.step([{ ...N, defend: true }, N]);
    assert.ok(kicker.hp < 1000);
    assert.equal(opponent.hp, 1000);
    assert.equal(kicker.state, "hitstun");
  }
});
test("V2.3 after blocking, advancing then striking punishes kick recovery", () => {
  for (const swapped of [false, true]) {
    const g = fight(88, swapped),
      [kicker, opponent] = g.fighters;
    g.step([
      { ...N, x: -kicker.facing, attack: true },
      { ...N, defend: true },
    ]);
    for (let n = 0; n < 45 && !g.history.length; n++)
      g.step([N, { ...N, defend: true }]);
    assert.ok(g.history.some((h) => h.includes("格挡")));
    for (
      let n = 0;
      n < 25 && (g.hitstop > 0 || opponent.state === "blockstun");
      n++
    )
      g.step([N, { ...N, defend: true }]);
    tick(g, 14, { ...N, x: opponent.facing });
    g.step([
      { ...N, defend: true },
      { ...N, attack: true, x: opponent.facing },
    ]);
    for (let n = 0; n < 16; n++) g.step([{ ...N, defend: true }, N]);
    assert.ok(
      kicker.hp < 1000,
      "blocked kick leaves enough time to walk in and punish",
    );
    assert.equal(opponent.hp, 1000);
  }
});
test("V2.3 holding guard or early buffered attacks cannot shorten kick commitment", () => {
  const g = fight(200),
    f = g.fighters[0];
  start(g);
  tick(g, 40);
  g.step([{ ...N, defend: true, attack: true }, N]);
  for (let n = 41; n < totalFrames(MOVES.counter); n++) {
    assert.equal(f.state, "attack");
    assert.equal(f.move, "counter");
    g.step([{ ...N, defend: true }, N]);
  }
  assert.equal(f.state, "guard");
  assert.equal(f.move, null);
});
