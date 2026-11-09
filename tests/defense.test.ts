import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../src/combat/engine";
import { NEUTRAL as N, type Intent, type MoveId } from "../src/combat/types";
function game(swapped = false) {
  const g = new Combat();
  g.phase = "fight";
  g.fighters[0].x = swapped ? 320 : 280;
  g.fighters[1].x = swapped ? 280 : 320;
  g.face();
  return g;
}
function frames(g: Combat, n: number, a: Intent = N, b: Intent = N) {
  for (let i = 0; i < n; i++) g.step([a, b]);
}
test("defense key holds stationary standing guard on both sides and releases cleanly", () => {
  for (const swapped of [false, true]) {
    const g = game(swapped),
      x = g.fighters.map((f) => f.x);
    frames(g, 15, { ...N, x: 1, defend: true }, { ...N, x: -1, defend: true });
    assert.deepEqual(
      g.fighters.map((f) => f.x),
      x,
    );
    assert.ok(g.fighters.every((f) => f.state === "guard" && !f.guardLow));
    g.step([N, N]);
    assert.ok(g.fighters.every((f) => f.state === "idle"));
  }
});
test("defense key: standing guards mid/high, crouch guards mid/low, for either player after swapping", () => {
  for (const swapped of [false, true])
    for (const attacker of [0, 1])
      for (const move of ["straight", "sweep", "air"] as MoveId[])
        for (const low of [false, true]) {
          const g = game(swapped),
            f = g.fighters[attacker],
            m =
              move === "straight"
                ? { ...N, x: f.facing, attack: true }
                : move === "sweep"
                  ? { ...N, down: true, attack: true }
                  : { ...N, attack: true };
          if (move === "air") {
            f.y = -15;
            f.state = "jump";
          }
          const defend = { ...N, down: low, defend: true },
            inputs: [Intent, Intent] = attacker ? [defend, m] : [m, defend];
          g.step(inputs);
          for (let i = 0; i < 20; i++)
            g.step(attacker ? [defend, N] : [N, defend]);
          const shouldBlock =
            move === "sweep" ? low : move === "air" ? !low : true;
          assert.equal(
            g.fighters[1 - attacker].hp === 1000,
            shouldBlock,
            `${move}/${low}/${swapped}/${attacker}`,
          );
        }
});
test("defense cannot cancel attack or block during attack; attack input wins over held defense", () => {
  const g = game();
  g.step([{ ...N, attack: true, defend: true }, N]);
  frames(g, 3, { ...N, defend: true });
  assert.equal(g.fighters[0].state, "attack");
  assert.equal(g.fighters[0].move, "jab");
  const h = game();
  h.step([
    { ...N, up: true, attack: true, defend: true },
    { ...N, attack: true },
  ]);
  frames(h, 10, { ...N, defend: true });
  assert.ok(h.fighters[0].hp < 1000);
  assert.equal(h.fighters[0].state, "hitstun");
});
test("held defense prevents jump and cannot provide air guard", () => {
  const g = game();
  frames(g, 15, { ...N, up: true, defend: true });
  assert.equal(g.fighters[0].y, 0);
  assert.equal(g.fighters[0].state, "guard");
  const h = game();
  h.fighters[0].state = "jump";
  h.fighters[0].y = -15;
  h.step([
    { ...N, defend: true },
    { ...N, attack: true },
  ]);
  frames(h, 10, { ...N, defend: true });
  assert.ok(h.fighters[0].hp < 1000);
});
