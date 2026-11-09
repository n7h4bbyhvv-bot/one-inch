import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../src/combat/engine";
import { CHARACTERS } from "../src/combat/characters";
import { bodybox, hurtbox } from "../src/combat/geometry";
import { NEUTRAL as N } from "../src/combat/types";
test("V3.1 IWA is a sumo with larger midrange palm and rushing coverage", () => {
  const c = CHARACTERS.iwa;
  assert.match(c.style, /相扑/);
  assert.ok(c.moves.jab.reach >= 64 && c.moves.straight.reach >= 90);
  assert.equal(c.moves.straight.limb, "hand");
  assert.ok(
    c.moves.counter.drift *
      (c.moves.counter.driftEnd - c.moves.counter.driftStart) >=
      40,
  );
  assert.ok(c.moves.straight.startup >= 13 && c.moves.counter.recovery >= 42);
});
test("V3.1 IWA push reaches 110px and rush reaches 114px for both sides", () => {
  for (const swapped of [false, true])
    for (const [id, gap] of [
      ["straight", 110],
      ["counter", 114],
    ] as const) {
      const g = new Combat(["iwa", "haku"]);
      g.phase = "fight";
      g.fighters[0].x = swapped ? 200 + gap : 200;
      g.fighters[1].x = swapped ? 200 : 200 + gap;
      g.face();
      g.step([
        {
          ...N,
          attack: true,
          x: id === "straight" ? g.fighters[0].facing : -g.fighters[0].facing,
        },
        N,
      ]);
      for (let n = 0; n < 120; n++) g.step([N, N]);
      assert.ok(g.fighters[1].hp < 1000, `${id}/${swapped}`);
    }
});
test("V3.1 wider sumo body is actually vulnerable, durability compensates for the wider vulnerable body", () => {
  const g = new Combat(["iwa", "haku"]);
  assert.ok(hurtbox(g.fighters[0]).w > hurtbox(g.fighters[1]).w);
  assert.ok(bodybox(g.fighters[0]).w > bodybox(g.fighters[1]).w);
  assert.ok(g.fighters[0].maxHp > g.fighters[1].maxHp);
  assert.equal(g.fighters[0].invulnerable, 0);
});
