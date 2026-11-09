import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat, createFighter } from "../src/combat/engine";
import { CHARACTERS, CHARACTER_IDS } from "../src/combat/characters";
import {
  NEUTRAL as N,
  type CharacterId,
  type MoveId,
} from "../src/combat/types";
import { attackPose, joints } from "../src/render/motion";
import { hurtbox } from "../src/combat/geometry";
import { canGrab } from "../src/combat/grappling";
test("V3.6 wall throw whiff exposes its leaning body and every style can punish either player", () => {
  for (const c of CHARACTER_IDS)
    for (const wall of ["left", "right"])
      for (const slot of [0, 1]) {
        const pair: [CharacterId, CharacterId] = slot ? [c, "qin"] : ["qin", c],
          g = new Combat(pair);
        g.phase = "fight";
        const a = g.fighters[slot],
          b = g.fighters[1 - slot],
          dir = wall === "left" ? 1 : -1;
        a.x = wall === "left" ? 35 : 605;
        b.x = a.x + dir * 90;
        g.face();
        a.state = "attack";
        a.move = "counter";
        a.frame = 0;
        const m = CHARACTERS.qin.moves.counter;
        for (let n = 0; n < m.startup + m.active + 20; n++) g.step([N, N]);
        const h = hurtbox(a);
        assert.ok(h.w >= 60, "extended grab posture needs an exposed hurtbox");
        b.state = "attack";
        b.move = "jab";
        b.frame = CHARACTERS[c].moves.jab.startup - 1;
        b.connected = false;
        const before = a.hp;
        g.step([
          slot ? N : { ...N, defend: true },
          slot ? { ...N, defend: true } : N,
        ]);
        assert.ok(a.hp < before, `${c}/${wall}/${slot}`);
        assert.equal(a.state, "hitstun");
      }
});
test("V3.6 grab range stays strict at walls, cannot reach behind and keeps a punishable commitment after V3.8 adjustment", () => {
  const g = new Combat(["qin", "iwa"]);
  g.phase = "fight";
  const [a, b] = g.fighters,
    m = CHARACTERS.qin.moves.counter;
  a.x = 605 - m.reach;
  b.x = 605;
  a.facing = 1;
  a.state = "attack";
  a.move = "counter";
  a.frame = m.startup;
  assert.ok(
    m.startup >= 12 && m.recovery >= 50 && m.reach <= 64 && m.damage <= 145,
  );
  assert.equal(canGrab(a, b), true);
  b.x = 605.01;
  assert.equal(canGrab(a, b), false);
  b.x = 525;
  assert.equal(canGrab(a, b), false);
});
test("V3.6 durability belongs to the character, resets correctly and timeout compares remaining percentage", () => {
  assert.ok(CHARACTERS.iwa.health > CHARACTERS.haku.health);
  assert.ok(CHARACTERS.rin.health < CHARACTERS.haku.health);
  for (const c of CHARACTER_IDS) {
    const g = new Combat([c, c]);
    assert.equal(g.fighters[0].hp, CHARACTERS[c].health);
    assert.equal(g.fighters[0].maxHp, CHARACTERS[c].health);
    g.fighters[0].hp = 1;
    g.reset();
    assert.equal(g.fighters[0].hp, g.fighters[0].maxHp);
  }
  const g = new Combat(["iwa", "rin"]);
  g.phase = "fight";
  g.time = 1;
  g.fighters[0].hp = g.fighters[0].maxHp * 0.5;
  g.fighters[1].hp = g.fighters[1].maxHp * 0.55;
  g.step([N, N]);
  assert.equal(g.winner, 1);
});
test("V3.6 all 48 attacks ease into first contact while keeping authoritative active joint positions", () => {
  for (const c of CHARACTER_IDS)
    for (const id of Object.keys(CHARACTERS[c].moves) as MoveId[]) {
      const m = CHARACTERS[c].moves[id],
        a = attackPose(id, m.startup - 1, c),
        b = attackPose(id, m.startup, c);
      const peak = Math.max(
        ...joints.map((k) => Math.hypot(a[k][0] - b[k][0], a[k][1] - b[k][1])),
      );
      assert.ok(
        peak <= (m.startup >= 8 ? 14 : 22),
        `${c}/${id} contact jump ${peak.toFixed(1)}`,
      );
    }
});
