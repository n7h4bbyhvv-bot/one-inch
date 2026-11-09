import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../src/combat/engine";
import { CHARACTERS, moveFor } from "../src/combat/characters";
import { MOVES, RULES, totalFrames } from "../src/combat/data";
import { hitbox } from "../src/combat/geometry";
import {
  NEUTRAL as N,
  type CharacterId,
  type MoveId,
} from "../src/combat/types";
import { attackPose } from "../src/render/motion";
import { Opponent } from "../src/game/ai";
const ids = Object.keys(MOVES) as MoveId[];
const BASELINE_IDS: CharacterId[] = ["haku", "sumi", "iwa"];
function fight(pair: [CharacterId, CharacterId], gap = 40) {
  const g = new Combat(pair);
  g.phase = "fight";
  g.fighters[0].x = 300 - gap / 2;
  g.fighters[1].x = 300 + gap / 2;
  return g;
}
function start(g: Combat, id: MoveId, player = 0) {
  const f = g.fighters[player];
  if (id === "air") {
    f.state = "jump";
    f.y = -45;
  }
  f.state = "attack";
  f.move = id;
  f.frame = 0;
}
test("V3 roster keeps distinct speed, reach and durability tradeoffs", () => {
  const [a, b, c] = BASELINE_IDS.map((id) => CHARACTERS[id]);
  assert.ok(b.speed > a.speed && a.speed > c.speed);
  assert.ok(b.health < a.health && a.health < c.health);
  for (const id of ids) {
    assert.ok(
      b.moves[id].recovery < a.moves[id].recovery &&
        a.moves[id].recovery <= c.moves[id].recovery,
      id,
    );
    assert.ok(c.moves[id].damage >= a.moves[id].damage, id);
  }
});
test("V3 every character's six moves use their own actual damage and exact active windows", () => {
  for (const character of BASELINE_IDS)
    for (const id of ids) {
      const g = fight([character, "haku"]),
        f = g.fighters[0],
        m = moveFor(f, id);
      start(g, id);
      for (let n = 0; n < totalFrames(m) + 18; n++) g.step([N, N]);
      assert.equal(g.fighters[1].hp, RULES.hp - m.damage, `${character}/${id}`);
      f.state = "attack";
      f.move = id;
      for (let n = 0; n < totalFrames(m); n++) {
        f.frame = n;
        assert.equal(
          Boolean(hitbox(f)),
          n >= m.startup && n < m.startup + m.active,
        );
      }
    }
});
test("V3 all nine pairings mirror six moves without favoring a player slot", () => {
  for (const ca of BASELINE_IDS)
    for (const cb of BASELINE_IDS)
      for (const id of ids) {
        const a = fight([ca, cb]),
          b = fight([cb, ca]);
        start(a, id);
        start(b, id, 1);
        for (let n = 0; n < 115; n++) {
          a.step([N, N]);
          b.step([N, N]);
          assert.ok(
            Math.abs(a.fighters[0].x - (600 - b.fighters[1].x)) < 1e-7,
            `${ca}/${cb}/${id}`,
          );
          assert.equal(a.fighters[1].hp, b.fighters[0].hp);
          assert.equal(a.fighters[0].state, b.fighters[1].state);
          assert.equal(a.hitstop, b.hitstop);
        }
      }
});
test("V3 attacks remain anchored to the selected character's fist or foot trajectory", () => {
  for (const character of BASELINE_IDS)
    for (const id of ids) {
      const m = CHARACTERS[character].moves[id];
      for (let n = 0; n < m.active; n++) {
        const p = attackPose(id, m.startup + n, character),
          point = m.path[Math.min(n, m.path.length - 1)];
        assert.deepEqual(
          m.limb === "foot" ? [p.foot[0] + 3, p.foot[1] - 3] : p[m.limb],
          point,
          `${character}/${id}/${n}`,
        );
      }
    }
});
test("V3 selected roster survives rounds, can be replaced and does not share mutable move tables", () => {
  const g = fight(["iwa", "sumi"]);
  g.fighters[0].hp = 1;
  g.reset(true);
  assert.deepEqual(
    g.fighters.map((f) => f.character),
    ["iwa", "sumi"],
  );
  assert.ok(g.fighters.every((f) => f.hp === f.maxHp));
  g.reset(false, ["sumi", "iwa"]);
  assert.deepEqual(
    g.fighters.map((f) => f.character),
    ["sumi", "iwa"],
  );
  const before = CHARACTERS.sumi.moves.jab.damage;
  const old = MOVES.jab.damage;
  try {
    MOVES.jab.damage = old + 1;
    assert.equal(CHARACTERS.sumi.moves.jab.damage, before);
  } finally {
    MOVES.jab.damage = old;
  }
});
test("V3 all character pairings complete AI bouts with valid states and contact", () => {
  for (const a of BASELINE_IDS)
    for (const b of BASELINE_IDS) {
      const g = new Combat([a, b]),
        ai = new Opponent();
      ai.difficulty = "hard";
      for (let n = 0; n < 7000 && g.phase !== "over"; n++) {
        const f = g.fighters[0],
          gap = Math.abs(f.x - g.fighters[1].x);
        g.step([
          {
            ...N,
            x: gap > 58 ? f.facing : 0,
            down: n % 120 > 75,
            attack: n % 43 === 0,
          },
          ai.read(g),
        ]);
        assert.ok(
          g.fighters.every(
            (f) => Number.isFinite(f.x) && f.hp >= 0 && f.hp <= f.maxHp,
          ),
        );
      }
      assert.equal(g.phase, "over");
      assert.ok(
        g.fighters.some((f) => f.hp < f.maxHp),
        `${a}/${b}`,
      );
    }
});

test("V3 slow airborne heavy strike needs enough airtime; fast air jab can fit a late window", () => {
  for (const character of ["sumi", "iwa"] as CharacterId[]) {
    const g = fight([character, "haku"]);
    start(g, "air");
    g.fighters[0].y = -15;
    for (let n = 0; n < 55; n++) g.step([N, N]);
    assert.equal(g.fighters[1].hp < 1000, character === "sumi");
  }
});
test("V3 every style respects the full-motion reach boundary", () => {
  for (const character of BASELINE_IDS)
    for (const id of ids) {
      const m = CHARACTERS[character].moves[id];
      const end =
        Math.max(...m.path.map((p) => p[0])) +
        m.size[0] / 2 +
        14 +
        m.drift * (m.driftEnd - m.driftStart);
      for (const delta of [-0.05, 0, 0.05]) {
        const g = fight([character, "haku"]);
        g.fighters[0].x = 200;
        g.fighters[1].x = 200 + end + delta;
        start(g, id);
        for (let n = 0; n < 115; n++) g.step([N, N]);
        assert.equal(
          g.fighters[1].hp < 1000,
          delta < 0,
          `${character}/${id}/${delta}`,
        );
      }
    }
});

import { createFighter } from "../src/combat/engine";
import { statePose } from "../src/render/motion";
import { openingPose, victoryPose } from "../src/render/ceremony";
test("V3 every style ends its ground attacks and opening in its own neutral stance", () => {
  for (const character of BASELINE_IDS) {
    const f = createFighter(0, 200, character),
      neutral = statePose(f, 0, 0);
    for (const id of ids.filter((id) => id !== "air"))
      assert.deepEqual(
        attackPose(
          id,
          totalFrames(CHARACTERS[character].moves[id]) - 1,
          character,
        ),
        neutral,
        `${character}/${id}`,
      );
    assert.deepEqual(openingPose(character, 105), neutral);
    assert.deepEqual(victoryPose(character, 0), neutral);
  }
});
test("V3 all styles retain the standing/crouching guard height matrix", () => {
  for (const character of BASELINE_IDS)
    for (const id of ids)
      for (const low of [false, true]) {
        const g = fight([character, "haku"]),
          guard = { ...N, defend: true, down: low };
        start(g, id);
        for (let n = 0; n < 100; n++) g.step([N, guard]);
        const level = CHARACTERS[character].moves[id].level;
        const blocked = level === "low" ? low : level === "high" ? !low : true;
        assert.equal(
          g.fighters[1].hp === 1000,
          blocked,
          `${character}/${id}/${low}`,
        );
      }
});
test("V3 faster jabs cannot keep opponents in permanent stun", () => {
  for (const character of BASELINE_IDS) {
    const g = fight([character, "haku"]);
    g.time = 100000;
    g.fighters[1].hp = 100000;
    let free = 0,
      longest = 0,
      stun = 0;
    for (let n = 0; n < 1500; n++) {
      g.fighters[0].x = g.fighters[1].x - 40;
      g.step([{ ...N, attack: n % 2 === 0 }, N]);
      if (g.fighters[1].state === "hitstun") stun++;
      else {
        longest = Math.max(longest, stun);
        stun = 0;
        free++;
      }
    }
    assert.ok(free > 250 && longest < 65, character);
  }
});
