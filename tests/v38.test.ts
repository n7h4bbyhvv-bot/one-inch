import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../src/combat/engine";
import { trainingIntent } from "../src/game/training";
import { CHARACTERS, CHARACTER_IDS } from "../src/combat/characters";
import {
  NEUTRAL as N,
  type CharacterId,
  type MoveId,
  type Intent,
} from "../src/combat/types";
const throws: [CharacterId, MoveId][] = [
  ["qin", "counter"],
  ["musubi", "straight"],
  ["musubi", "counter"],
  ["bo", "straight"],
  ["bo", "counter"],
];
function step(g: Combat, slot: number, a: Intent, b: Intent = N) {
  g.step(slot ? [b, a] : [a, b]);
}
test("V3.8 walk from round spacing, hold the command direction for 100ms, then throw every body and either guard", () => {
  for (const [c, id] of throws)
    for (const target of CHARACTER_IDS)
      for (const slot of [0, 1])
        for (const swapped of [false, true])
          for (const low of [false, true]) {
            const g = new Combat(slot ? [target, c] : [c, target]);
            g.reset(swapped);
            g.phase = "fight";
            const a = g.fighters[slot],
              b = g.fighters[1 - slot],
              guard = { ...N, defend: true, down: low };
            for (let n = 0; n < 160; n++)
              step(g, slot, { ...N, x: a.facing }, guard);
            const direction = a.facing * (id === "straight" ? 1 : -1);
            for (let n = 0; n < 6; n++)
              step(g, slot, { ...N, x: direction }, guard);
            step(g, slot, { ...N, x: direction, attack: true }, guard);
            for (let n = 0; n < 130; n++) step(g, slot, N, guard);
            assert.equal(a.lastMove, id);
            assert.equal(
              b.hp,
              b.maxHp - CHARACTERS[c].moves[id].damage,
              `${c}/${id} vs ${target} slot${slot} swap${swapped} low${low}`,
            );
          }
});
test("V3.8 a near throw can catch a late passive guard but keeps long whiff commitment", () => {
  for (const [c, id] of throws) {
    const g = new Combat([c, "iwa"]);
    g.phase = "fight";
    const [a, b] = g.fighters;
    a.x = 280;
    b.x = 326;
    g.face();
    const m = CHARACTERS[c].moves[id];
    step(
      g,
      0,
      { ...N, x: id === "straight" ? 1 : -1, attack: true },
      { ...N, defend: true },
    );
    for (let n = 0; n < 90; n++)
      step(g, 0, N, n < 12 ? { ...N, defend: true } : { ...N, x: 1 });
    assert.equal(b.hp, b.maxHp - m.damage, `${c}/${id} late retreat`);
    assert.ok(
      m.startup >= 12 && m.startup <= 16 && m.active >= 4 && m.recovery >= 50,
    );
  }
});
test("V3.8 all throws remain escapable by immediate jump, a fast strike or retreat outside approach range", () => {
  for (const [c, id] of throws)
    for (const escape of ["jump", "strike", "retreat"]) {
      const g = new Combat([c, "sumi"]);
      g.phase = "fight";
      const [a, b] = g.fighters,
        m = CHARACTERS[c].moves[id];
      a.x = 250;
      b.x =
        250 +
        (escape === "retreat"
          ? m.reach + Math.max(0, m.drift * (m.driftEnd - m.driftStart)) - 1
          : 40);
      g.face();
      const defend =
        escape === "jump"
          ? { ...N, up: true }
          : escape === "strike"
            ? { ...N, attack: true }
            : { ...N, x: 1 };
      step(g, 0, { ...N, x: id === "straight" ? 1 : -1, attack: true }, defend);
      for (let n = 0; n < 80; n++)
        step(g, 0, N, escape === "retreat" ? defend : N);
      assert.equal(b.hp, b.maxHp, `${c}/${id}/${escape}`);
      assert.equal(g.grapple, null);
    }
});

test("V3.8 stand and low training guards stay in place throughout normal simulation", () => {
  for (const mode of ["stand", "low"] as const)
    for (const facing of [1, -1]) {
      const g = new Combat();
      g.reset(facing === 1);
      g.phase = "fight";
      const b = g.fighters[1],
        start = b.x;
      for (let n = 0; n < 120; n++) g.step([N, trainingIntent(mode)]);
      assert.equal(
        b.x,
        start,
        `${mode}/${facing} dummy should not retreat to the wall`,
      );
      assert.equal(b.state, "guard");
      assert.equal(b.guardLow, mode === "low");
    }
});
