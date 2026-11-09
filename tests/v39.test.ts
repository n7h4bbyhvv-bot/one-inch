import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../src/combat/engine";
import { CHARACTERS } from "../src/combat/characters";
import { canGrab, grabbox } from "../src/combat/grappling";
import {
  NEUTRAL as N,
  type CharacterId,
  type MoveId,
} from "../src/combat/types";
const throws: [CharacterId, MoveId, number, number][] = [
  ["qin", "counter", 64, 145],
  ["musubi", "straight", 64, 170],
  ["musubi", "counter", 60, 190],
  ["bo", "straight", 58, 160],
  ["bo", "counter", 66, 180],
];
test("V3.9 newly covered throw distance works through actual command, both walls and player slots, with increased single damage", () => {
  for (const [c, id, reach, damage] of throws)
    for (const slot of [0, 1])
      for (const wall of [35, 605])
        for (const low of [false, true]) {
          const g = new Combat(slot ? ["iwa", c] : [c, "iwa"]);
          g.phase = "fight";
          const a = g.fighters[slot],
            b = g.fighters[1 - slot],
            m = CHARACTERS[c].moves[id],
            dir = wall === 605 ? 1 : -1;
          b.x = wall;
          a.x =
            wall -
            dir *
              (reach + Math.max(0, m.drift * (m.driftEnd - m.driftStart)) - 1);
          g.face();
          const attack = {
              ...N,
              x: dir * (id === "straight" ? 1 : -1),
              attack: true,
            },
            guard = { ...N, defend: true, down: low };
          g.step(slot ? [guard, attack] : [attack, guard]);
          let hits = 0;
          for (let n = 0; n < 125; n++) {
            g.step(slot ? [guard, N] : [N, guard]);
            hits += g.events.filter((e) => e.kind === "hit").length;
            assert.ok(g.fighters.every((f) => f.x >= 35 && f.x <= 605));
          }
          assert.equal(a.lastMove, id);
          assert.equal(
            b.maxHp - b.hp,
            damage,
            `${c}/${id}/${slot}/${wall}/${low}`,
          );
          assert.equal(hits, 1);
          assert.equal(g.grapple, null);
        }
});
test("V3.9 expanded displayed grab area matches strict current center-distance boundaries, including mirror", () => {
  for (const [c, id, reach] of throws)
    for (const dir of [1, -1] as const) {
      const g = new Combat([c, "haku"]),
        [a, b] = g.fighters;
      a.x = 300;
      a.facing = dir;
      a.state = "attack";
      a.move = id;
      a.frame = CHARACTERS[c].moves[id].startup;
      assert.equal(grabbox(a)!.w, reach);
      b.x = a.x + dir * reach;
      assert.ok(canGrab(a, b));
      b.x += dir * 0.01;
      assert.ok(!canGrab(a, b));
      b.x = a.x - dir;
      assert.ok(!canGrab(a, b));
    }
});
