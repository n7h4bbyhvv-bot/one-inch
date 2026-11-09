import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../src/combat/engine";
import { Opponent, AI_PROFILES } from "../src/game/ai";
import { NEUTRAL, type Difficulty } from "../src/combat/types";
import { RULES } from "../src/combat/data";
for (const difficulty of ["easy", "normal", "hard"] as Difficulty[])
  test(`I ${difficulty}: 15 seeded full AI bouts finish with valid states`, () => {
    const g = new Combat();
    let contacts = 0;
    for (let match = 0; match < 15; match++) {
      g.reset(match % 2 === 1);
      const ai = new Opponent();
      ai.seed = match + 1;
      ai.difficulty = difficulty;
      for (let frame = 0; frame < 10000 && g.phase !== "over"; frame++) {
        const [a, b] = g.fighters,
          gap = Math.abs(b.x - a.x);
        g.step([
          {
            ...NEUTRAL,
            x: gap > 75 ? a.facing : frame % 100 < 50 ? a.facing : 0,
            down: gap < 75 && frame % 100 >= 50,
            up: frame % 240 < 10,
            attack: gap < 95 && frame % 37 === 0,
          },
          ai.read(g),
        ]);
        contacts += g.events.filter((e) => e.kind === "hit").length;
        for (const f of g.fighters) {
          assert.ok(Number.isFinite(f.x) && Number.isFinite(f.y));
          assert.ok(f.x >= RULES.left && f.x <= RULES.right);
          assert.ok(f.hp >= 0 && f.hp <= RULES.hp);
          assert.ok(f.y <= 0);
        }
      }
      assert.equal(g.phase, "over");
      assert.ok(g.fighters.some((f) => f.hp < RULES.hp));
    }
    assert.ok(contacts > 75);
  });
test("AI difficulty changes observation/decisions, never fighter attributes or unseen input", () => {
  assert.ok(
    AI_PROFILES.easy.reaction > AI_PROFILES.normal.reaction &&
      AI_PROFILES.normal.reaction > AI_PROFILES.hard.reaction,
  );
  for (const difficulty of ["easy", "normal", "hard"] as Difficulty[]) {
    const g = new Combat(),
      h = new Combat(),
      a = new Opponent(),
      b = new Opponent();
    a.difficulty = b.difficulty = difficulty;
    for (let n = 0; n < 100; n++) {
      h.fighters[0].input = {
        x: 1,
        up: true,
        down: true,
        attack: true,
        defend: true,
      };
      assert.deepEqual(a.read(g), b.read(h));
    }
    assert.deepEqual(
      g.fighters.map((f) => f.hp),
      [1000, 1000],
    );
  }
});
