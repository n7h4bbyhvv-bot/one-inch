import { test } from "node:test";
import assert from "node:assert/strict";
import { CHARACTERS, CHARACTER_IDS } from "../src/combat/characters";
import { attackPose } from "../src/render/motion";
import { createFighter, Combat } from "../src/combat/engine";
import { hurtbox } from "../src/combat/geometry";
import { NEUTRAL as N, type MoveId } from "../src/combat/types";
const ids: MoveId[] = ["jab", "straight", "upper", "sweep", "counter", "air"];
test("V3.1 three styles have different striking anatomy rather than scaled copies", () => {
  assert.ok(
    Object.values(CHARACTERS.haku.moves).every((m) => m.limb === "foot"),
  );
  assert.ok(
    Object.values(CHARACTERS.sumi.moves).every((m) => m.limb === "hand"),
  );
  assert.equal(CHARACTERS.iwa.moves.straight.limb, "hand");
  assert.equal(CHARACTERS.iwa.moves.upper.limb, "hand");
  assert.equal(CHARACTERS.iwa.moves.counter.limb, "shoulder");
  assert.equal(
    attackPose("straight", CHARACTERS.iwa.moves.straight.startup, "iwa").palm,
    1,
  );
  assert.equal(
    attackPose("straight", CHARACTERS.sumi.moves.straight.startup, "sumi").palm,
    0,
  );
});
test("V3.1 fists feet palms and shoulders stay attached to their authoritative contact paths", () => {
  for (const c of CHARACTER_IDS)
    for (const id of ids) {
      const m = CHARACTERS[c].moves[id];
      for (let n = 0; n < m.active; n++) {
        const p = attackPose(id, m.startup + n, c),
          target = m.path[n];
        const actual =
          m.limb === "foot" ? [p.foot[0] + 3, p.foot[1] - 3] : p[m.limb];
        assert.deepEqual(actual, target, `${c}/${id}/${n}`);
      }
    }
});
test("V3.1 low profile follows the actual technique, and boxing body hook is a mid attack", () => {
  const a = createFighter(0, 200, "haku"),
    b = createFighter(1, 300, "sumi");
  for (const f of [a, b]) {
    f.state = "attack";
    f.move = "sweep";
    f.frame = 11;
  }
  assert.equal(
    hurtbox(a).h,
    94,
    "standing shin kick does not gain a crouching hurtbox",
  );
  assert.equal(
    hurtbox(b).h,
    61,
    "ducking body hook actually lowers the hurtbox",
  );
  assert.equal(CHARACTERS.sumi.moves.sweep.level, "mid");
  for (const low of [false, true]) {
    const g = new Combat(["sumi", "haku"]);
    g.phase = "fight";
    g.fighters[0].x = 280;
    g.fighters[1].x = 320;
    g.step([
      { ...N, down: true, attack: true },
      { ...N, defend: true, down: low },
    ]);
    for (let n = 0; n < 55; n++) g.step([N, { ...N, defend: true, down: low }]);
    assert.equal(g.fighters[1].hp, 1000);
  }
});
test("V3.1 sumo pressure stays committed and exposes the larger body", () => {
  const m = CHARACTERS.iwa.moves;
  assert.ok(m.straight.reach >= 90 && m.counter.reach >= 50);
  assert.ok(m.straight.recovery >= 30 && m.counter.recovery >= 42);
  const f = createFighter(0, 200, "iwa");
  f.state = "attack";
  f.move = "counter";
  f.frame = 27;
  assert.ok(hurtbox(f).w > 28, "leaning body is exposed rather than armored");
});

test("V3.1 interruption keeps the actual low or standing hurt profile, independent of held down input", () => {
  for (const character of ["haku", "sumi"] as const) {
    const g = new Combat([character, "haku"]);
    g.phase = "fight";
    const [a, b] = g.fighters;
    a.x = 200;
    b.x = 240;
    a.state = "attack";
    a.move = "sweep";
    a.frame = CHARACTERS[character].moves.sweep.startup + 1;
    b.state = "attack";
    b.move = "jab";
    b.frame = CHARACTERS.haku.moves.jab.startup - 1;
    g.step([{ ...N, down: true }, N]);
    assert.equal(a.state, "hitstun");
    assert.equal(hurtbox(a).h, character === "sumi" ? 61 : 94);
  }
});
