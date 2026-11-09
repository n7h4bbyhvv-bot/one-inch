import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../src/combat/engine";
import { CHARACTER_IDS } from "../src/combat/characters";
import { NEUTRAL as N, type Intent } from "../src/combat/types";
import { FixedClock } from "../src/combat/clock";
import { trainingIntent } from "../src/game/training";
import { Opponent } from "../src/game/ai";
function ready() {
  const g = new Combat();
  g.phase = "fight";
  return g;
}
function run(g: Combat, n: number, a: Intent = N, b: Intent = N) {
  for (let i = 0; i < n; i++) g.step([a, b]);
}
test("V4.0 every style uses one 180F guard reserve and automatically drops all held guard forms", () => {
  for (const c of CHARACTER_IDS)
    for (const input of [
      { ...N, defend: true },
      { ...N, defend: true, down: true },
      { ...N, x: -1 },
      { ...N, x: -1, down: true },
    ]) {
      const g = new Combat([c, "haku"]);
      g.phase = "fight";
      const a = g.fighters[0];
      run(g, 179, input);
      assert.equal(a.guardMeter, 1);
      assert.equal(a.state, "guard");
      run(g, 1, input);
      assert.equal(a.guardMeter, 0);
      assert.equal(a.guardExhausted, true);
      assert.notEqual(a.state, "guard");
      run(g, 200, input);
      assert.equal(a.guardMeter, 0);
      assert.notEqual(a.state, "guard");
    }
});
test("V4.0 switching guard forms and tapping release cannot reset the time limit", () => {
  const g = ready(),
    a = g.fighters[0];
  for (let n = 0; n < 180; n++)
    g.step([
      n % 3 === 0
        ? { ...N, defend: true }
        : n % 3 === 1
          ? { ...N, x: -1, down: true }
          : { ...N, defend: true, down: true },
      N,
    ]);
  assert.ok(a.guardExhausted);
  run(g, 1);
  run(g, 1, { ...N, defend: true });
  assert.ok(a.guardExhausted);
  assert.equal(a.guardMeter, 0);
});
test("V4.0 exhausted guard needs release, lockout and recovery; partial release only preserves remaining reserve", () => {
  const g = ready(),
    a = g.fighters[0];
  run(g, 180, { ...N, defend: true });
  run(g, 30);
  assert.equal(a.guardMeter, 0);
  assert.ok(a.guardExhausted);
  run(g, 30);
  assert.equal(a.guardMeter, 60);
  assert.equal(a.guardExhausted, false);
  run(g, 1, { ...N, defend: true });
  assert.equal(a.guardMeter, 59);
  assert.equal(a.state, "guard");
  run(g, 10);
  assert.equal(a.guardMeter, 59);
  run(g, 1, { ...N, defend: true });
  assert.equal(a.guardMeter, 58);
  run(g, 150);
  assert.equal(a.guardMeter, 180);
});
test("V4.0 depleted defense cannot block, still permits retreat and attacks, and never cancels stun", () => {
  for (const state of ["idle", "blockstun"] as const) {
    const g = ready(),
      [a, b] = g.fighters;
    a.x = 280;
    b.x = 320;
    g.face();
    a.guardMeter = 0;
    a.guardExhausted = true;
    a.state = state;
    a.stun = 10;
    b.state = "attack";
    b.move = "jab";
    b.frame = 4;
    g.step([{ ...N, defend: true }, N]);
    assert.ok(a.hp < a.maxHp);
    assert.equal(a.state, "hitstun");
  }
  const g = ready(),
    a = g.fighters[0];
  a.guardMeter = 0;
  a.guardExhausted = true;
  const x = a.x;
  run(g, 1, { ...N, x: -1 });
  assert.ok(a.x < x);
  assert.equal(a.state, "walk");
  run(g, 1, { ...N, attack: true });
  run(g, 3);
  assert.equal(a.state, "attack");
});
test("V4.0 blocking consumes the shared reserve, while attack and air states do not", () => {
  const g = ready(),
    a = g.fighters[0];
  a.state = "blockstun";
  a.stun = 15;
  run(g, 10, { ...N, defend: true });
  assert.equal(a.guardMeter, 170);
  assert.equal(a.stun, 5);
  a.state = "attack";
  a.move = "counter";
  a.frame = 0;
  run(g, 8, { ...N, defend: true });
  assert.equal(a.guardMeter, 170);
  a.state = "jump";
  a.move = null;
  a.y = -60;
  a.vy = -2;
  run(g, 4, { ...N, defend: true });
  assert.equal(a.guardMeter, 170);
});
test("V4.0 guard is independent, freezes during hitstop/intro/result, and resets full each round", () => {
  const g = ready(),
    [a, b] = g.fighters;
  run(g, 60, { ...N, defend: true });
  assert.equal(a.guardMeter, 120);
  assert.equal(b.guardMeter, 180);
  g.hitstop = 5;
  run(g, 5, { ...N, defend: true });
  assert.equal(a.guardMeter, 120);
  g.phase = "intro";
  g.intro = 5;
  run(g, 5, { ...N, defend: true });
  assert.equal(a.guardMeter, 120);
  g.phase = "over";
  run(g, 5, { ...N, defend: true });
  assert.equal(a.guardMeter, 120);
  g.reset();
  assert.ok(
    g.fighters.every(
      (f) => f.guardMeter === 180 && !f.guardExhausted && f.guardLockout === 0,
    ),
  );
});
test("V4.0 guard timing is identical at 30, 60 and 144Hz render rates", () => {
  for (const fps of [30, 60, 144]) {
    const g = ready(),
      clock = new FixedClock();
    let ticks = 0;
    for (let frame = 0; frame < fps * 4; frame++)
      clock.update(1000 / fps, () =>
        g.step([ticks++ < 180 ? { ...N, defend: true } : N, N]),
      );
    assert.equal(ticks, 240);
    assert.equal(g.fighters[0].guardMeter, 60);
    assert.equal(g.fighters[0].guardExhausted, false);
  }
});
test("V4.0 throws freeze both guard timers until their shared animation finishes", () => {
  const g = new Combat(["qin", "haku"]);
  g.phase = "fight";
  const [a, b] = g.fighters;
  a.x = 280;
  b.x = 320;
  g.face();
  a.guardMeter = b.guardMeter = 73;
  a.state = "attack";
  a.move = "counter";
  a.frame = 11;
  run(g, 1);
  assert.ok(g.grapple);
  const before = g.fighters.map((f) => [
    f.guardMeter,
    f.guardLockout,
    f.guardRegenDelay,
  ]);
  run(g, 24, { ...N, defend: true }, { ...N, defend: true });
  assert.deepEqual(
    g.fighters.map((f) => [f.guardMeter, f.guardLockout, f.guardRegenDelay]),
    before,
  );
});
test("V4.0 training guards rest to full capacity and resume without moving or bypassing exhaustion", () => {
  for (const mode of ["stand", "low"] as const) {
    const g = ready(),
      b = g.fighters[1],
      x = b.x;
    for (let n = 0; n < 180; n++) g.step([N, trainingIntent(mode, b)]);
    assert.ok(b.guardExhausted);
    for (let n = 0; n < 120; n++) g.step([N, trainingIntent(mode, b)]);
    assert.equal(b.guardMeter, 180);
    assert.equal(b.x, x);
    g.step([N, trainingIntent(mode, b)]);
    assert.equal(b.guardMeter, 179);
    assert.equal(b.state, "guard");
  }
});
test("V4.0 CPU drops cached retreat guard when exhausted and never changes its own reserve directly", () => {
  const g = ready(),
    b = g.fighters[1],
    ai = new Opponent();
  b.guardMeter = 0;
  b.guardExhausted = true;
  ai.intent = { ...N, x: -b.facing, down: true };
  ai.wait = 10;
  for (let n = 0; n < 8; n++) {
    const before = JSON.stringify(g.fighters),
      intent = ai.read(g);
    assert.equal(intent.defend, false);
    assert.ok(intent.x * b.facing >= 0);
    assert.equal(intent.down, false);
    assert.equal(JSON.stringify(g.fighters), before);
  }
});
