import { test } from "node:test";
import assert from "node:assert/strict";
import { CHARACTERS, CHARACTER_IDS } from "../src/combat/characters";
import { Combat, createFighter } from "../src/combat/engine";
import { hitbox, hurtbox, lowProfile } from "../src/combat/geometry";
import { attackPose, statePose } from "../src/render/motion";
import { openingPose, victoryPose } from "../src/render/ceremony";
import {
  NEUTRAL as N,
  type CharacterId,
  type MoveId,
} from "../src/combat/types";
import { totalFrames } from "../src/combat/data";
const newcomers: CharacterId[] = ["lie", "yue", "rin", "arco", "qin"];
const grabFrame = CHARACTERS.qin.moves.counter.startup - 1;
const ids: MoveId[] = ["jab", "straight", "upper", "sweep", "counter", "air"];
function ready(
  pair: [CharacterId, CharacterId] = ["qin", "haku"],
  gap = 40,
  swapped = false,
) {
  const g = new Combat(pair);
  g.phase = "fight";
  g.fighters[0].x = 300 + ((swapped ? 1 : -1) * gap) / 2;
  g.fighters[1].x = 300 + ((swapped ? -1 : 1) * gap) / 2;
  g.face();
  return g;
}
function attack(g: Combat, player = 0, id: MoveId = "counter", frame = 0) {
  const f = g.fighters[player];
  f.state = "attack";
  f.move = id;
  f.frame = frame;
  f.connected = false;
}
function steps(g: Combat, n = 130) {
  for (let i = 0; i < n; i++) g.step([N, N]);
}
test("V3.5 eight styles have independent six-move tables and actual contact anatomy", () => {
  assert.equal(CHARACTER_IDS.length, 16);
  for (const c of newcomers) {
    assert.equal(Object.keys(CHARACTERS[c].moves).length, 6);
    for (const id of ids) {
      const m = CHARACTERS[c].moves[id];
      assert.ok(m.recovery > m.blockstun);
      for (let n = 0; n < m.active; n++) {
        const p = attackPose(id, m.startup + n, c);
        assert.deepEqual(
          m.limb === "foot" ? [p.foot[0] + 3, p.foot[1] - 3] : p[m.limb],
          m.path[n],
        );
      }
    }
  }
  assert.equal(CHARACTERS.lie.moves.jab.limb, "elbow");
  assert.equal(CHARACTERS.lie.moves.upper.limb, "knee");
  assert.equal(CHARACTERS.qin.moves.counter.kind, "throw");
});
test("V3.5 all newcomer strikes do real damage and all eight styles return to their own stance", () => {
  for (const c of CHARACTER_IDS) {
    const f = createFighter(0, 200, c),
      p = statePose(f, 0, 0);
    assert.deepEqual(openingPose(c, 105), p);
    assert.deepEqual(victoryPose(c, 0), p);
    for (const id of ids) {
      const m = CHARACTERS[c].moves[id];
      if (id !== "air")
        assert.deepEqual(attackPose(id, totalFrames(m) - 1, c), p);
      if (!newcomers.includes(c) || m.kind === "throw") continue;
      const g = ready([c, "haku"]);
      attack(g, 0, id);
      if (id === "air") {
        g.fighters[0].y = -45;
        g.fighters[0].vy = -2;
      }
      steps(g);
      assert.equal(g.fighters[1].hp, 1000 - m.damage, `${c}/${id}`);
    }
  }
});
test("V3.5 capoeira low profile has a finite startup window and exposes the raised leg", () => {
  const f = createFighter(0, 200, "arco");
  f.state = "attack";
  f.move = "counter";
  f.frame = 5;
  assert.equal(lowProfile(f), false);
  f.frame = 8;
  assert.equal(lowProfile(f), true);
  f.frame = 22;
  assert.equal(lowProfile(f), false);
  assert.ok(hurtbox(f).h >= 90);
  f.state = "idle";
  assert.equal(lowProfile(f), false);
});
test("V3.5 ground throw defeats either guard once and releases into separated recoveries", () => {
  for (const low of [false, true])
    for (const swapped of [false, true]) {
      const g = ready(["qin", "haku"], 40, swapped);
      attack(g);
      for (let i = 0; i < 85; i++)
        g.step([N, { ...N, defend: true, down: low }]);
      assert.equal(
        g.fighters[1].hp,
        1000 - CHARACTERS.qin.moves.counter.damage,
      );
      assert.equal(g.grapple, null);
      assert.ok(Math.abs(g.fighters[0].x - g.fighters[1].x) >= 90);
      assert.equal(g.fighters[1].state, "guard");
    }
});
test("V3.5 throw range is center-based and cannot vacuum, catch airborne or stun-protected targets", () => {
  for (const situation of [
    "far",
    "air",
    "stun",
    "block",
    "protected",
    "down",
  ] as const) {
    const g = ready(
        ["qin", "haku"],
        situation === "far" ? CHARACTERS.qin.moves.counter.reach + 3 : 40,
      ),
      b = g.fighters[1];
    attack(g, 0, "counter", grabFrame);
    if (situation === "air") {
      b.y = -30;
      b.state = "jump";
    }
    if (situation === "stun" || situation === "block") {
      b.state = situation === "stun" ? "hitstun" : "blockstun";
      b.stun = 10;
    }
    if (situation === "protected") b.throwProtection = 12;
    if (situation === "down") {
      b.state = "knockdown";
      b.stun = 20;
    }
    g.step([N, N]);
    assert.equal(g.grapple, null, situation);
    assert.equal(b.hp, 1000);
    assert.equal(hitbox(g.fighters[0]), null);
  }
});
test("V3.5 same-tick strike interrupts throw for either player; simultaneous throws break symmetrically", () => {
  for (const slot of [0, 1]) {
    const pair: [CharacterId, CharacterId] = slot
      ? ["haku", "qin"]
      : ["qin", "haku"];
    const g = ready(pair, 35);
    attack(g, slot, "counter", grabFrame);
    attack(g, 1 - slot, "jab", 4);
    g.step([N, N]);
    assert.equal(g.grapple, null);
    assert.ok(g.fighters[slot].hp < g.fighters[slot].maxHp);
    assert.equal(g.fighters[1 - slot].hp, 1000);
  }
  const g = ready(["qin", "qin"], 35);
  attack(g, 0, "counter", grabFrame);
  attack(g, 1, "counter", grabFrame);
  g.step([N, N]);
  assert.equal(g.grapple, null);
  assert.ok(g.fighters.every((f) => f.hp === f.maxHp));
  assert.ok(Math.abs(g.fighters[0].x - g.fighters[1].x) >= 70);
});
test("V3.5 throw cannot be converted on whiff or canceled by held defense", () => {
  const g = ready(["qin", "haku"], 70);
  attack(g);
  for (let i = 0; i < 55; i++) {
    g.step([{ ...N, defend: true, attack: i === 40 }, N]);
    assert.equal(g.fighters[0].state, "attack");
  }
  assert.equal(g.fighters[1].hp, 1000);
  steps(g, 8);
  assert.equal(g.grapple, null);
});
test("V3.5 throw is escapable through real jump arbitration and retreat", () => {
  for (const escape of ["jump", "retreat"] as const) {
    const g = ready(
      ["qin", "haku"],
      escape === "retreat" ? CHARACTERS.qin.moves.counter.reach - 6 : 40,
    );
    g.step([
      { ...N, x: -1, attack: true },
      escape === "jump" ? { ...N, up: true } : { ...N, x: 1 },
    ]);
    for (let i = 0; i < 65; i++)
      g.step([N, escape === "jump" ? N : { ...N, x: 1 }]);
    assert.equal(g.fighters[1].hp, 1000, escape);
  }
});
test("V3.5 throw survives the timer, finishes KO once, and reset clears both bindings", () => {
  const g = ready();
  g.fighters[1].hp = 100;
  attack(g, 0, "counter", grabFrame);
  g.step([N, N]);
  assert.ok(g.grapple);
  g.time = 1;
  steps(g, 25);
  assert.equal(g.phase, "over");
  assert.equal(g.winner, 0);
  assert.equal(g.grapple, null);
  g.reset();
  assert.ok(
    g.fighters.every((f) => f.hp === f.maxHp && f.throwProtection === 0),
  );
  assert.equal(g.grapple, null);
});
test("V3.5 corner throw keeps fighters in bounds and restores an actionable throw-protection window", () => {
  for (const swapped of [false, true]) {
    const g = ready(["qin", "haku"], 35, swapped);
    g.fighters[0].x = swapped ? 70 : 570;
    g.fighters[1].x = swapped ? 35 : 605;
    attack(g, 0, "counter", grabFrame);
    g.step([N, N]);
    steps(g, 48);
    assert.ok(g.fighters.every((f) => f.x >= 35 && f.x <= 605));
    const b = g.fighters[1];
    assert.ok(b.throwProtection > 0);
    assert.ok(!["knockdown", "thrown", "hitstun"].includes(b.state));
    assert.ok(Math.abs(g.fighters[0].x - b.x) >= 90);
  }
});
test("V3.5 all 256 pairings mirror six inputs, including grab resolution and release positions", () => {
  for (const ca of CHARACTER_IDS)
    for (const cb of CHARACTER_IDS)
      for (const id of ids) {
        const a = ready([ca, cb]),
          b = ready([cb, ca]);
        attack(a, 0, id);
        attack(b, 1, id);
        if (id === "air") {
          a.fighters[0].y = b.fighters[1].y = -45;
          a.fighters[0].state = b.fighters[1].state = "attack";
        }
        for (let n = 0; n < 125; n++) {
          a.step([N, N]);
          b.step([N, N]);
          assert.ok(
            Math.abs(a.fighters[0].x - (600 - b.fighters[1].x)) < 1e-6,
            `${ca}/${cb}/${id}/${n}`,
          );
          assert.equal(a.fighters[1].hp, b.fighters[0].hp);
          assert.equal(a.fighters[0].state, b.fighters[1].state);
        }
        assert.ok(
          a.fighters[1].hp < a.fighters[1].maxHp,
          `${ca}/${cb}/${id} must connect`,
        );
      }
});
test("V3.5 newcomers obey guard levels and their full-motion range boundary", () => {
  for (const c of newcomers)
    for (const id of ids) {
      const m = CHARACTERS[c].moves[id];
      for (const low of [false, true]) {
        const g = ready([c, "haku"]);
        attack(g, 0, id);
        if (id === "air") g.fighters[0].y = -45;
        for (let n = 0; n < 125; n++)
          g.step([N, { ...N, defend: true, down: low }]);
        const blocked =
          m.kind !== "throw" &&
          (m.level === "low" ? low : m.level === "high" ? !low : true);
        assert.equal(g.fighters[1].hp === 1000, blocked, `${c}/${id}/${low}`);
      }
      if (m.kind === "throw") continue;
      const limit =
        Math.max(...m.path.map((p) => p[0])) +
        m.size[0] / 2 +
        14 +
        m.drift * (m.driftEnd - m.driftStart);
      for (const offset of [-0.05, 0, 0.05]) {
        const g = ready([c, "haku"], limit + offset);
        attack(g, 0, id);
        if (id === "air") {
          g.fighters[0].y = -45;
          g.fighters[0].vy = -2;
        }
        steps(g);
        assert.equal(
          g.fighters[1].hp < 1000,
          offset < 0,
          `${c}/${id}/${offset}`,
        );
      }
    }
});
test("V3.5 corner grappling never crosses arena bounds during the airborne part", () => {
  const g = ready();
  g.fighters[0].x = 570;
  g.fighters[1].x = 605;
  attack(g, 0, "counter", grabFrame);
  g.step([N, N]);
  for (let n = 0; n < 24; n++) {
    g.step([N, N]);
    assert.ok(
      g.fighters.every((f) => f.x >= 35 && f.x <= 605),
      `frame ${n}`,
    );
  }
});
test("V3.5 the raised spinning leg is vulnerable only when actually extended", () => {
  const f = createFighter(0, 200, "arco");
  f.state = "attack";
  f.move = "counter";
  f.frame = 0;
  assert.equal(hurtbox(f).w, 28);
  f.frame = 24;
  const h = hurtbox(f);
  assert.ok(h.x + h.w >= f.x + 98);
});
import { Opponent } from "../src/game/ai";
test("V3.5 all 256 AI pairings finish with valid bounds, damage, and no retained throw states", () => {
  for (const a of CHARACTER_IDS)
    for (const b of CHARACTER_IDS) {
      const g = new Combat([a, b]),
        ai = new Opponent();
      ai.difficulty = "hard";
      for (let n = 0; n < 8000 && g.phase !== "over"; n++) {
        const f = g.fighters[0],
          gap = Math.abs(f.x - g.fighters[1].x);
        g.step([
          {
            ...N,
            x: gap > 55 ? f.facing : 0,
            down: n % 120 > 75,
            attack: n % 43 === 0,
          },
          ai.read(g),
        ]);
        assert.ok(
          g.fighters.every(
            (f) =>
              Number.isFinite(f.x) &&
              f.x >= 35 &&
              f.x <= 605 &&
              f.hp >= 0 &&
              f.hp <= f.maxHp,
          ),
          `${a}/${b}`,
        );
      }
      assert.equal(g.phase, "over", `${a}/${b}`);
      assert.ok(g.fighters.some((f) => f.hp < f.maxHp));
      assert.equal(g.grapple, null);
    }
});
test("V3.5 stun recovery grants throw protection before the first actionable frame", () => {
  for (const state of ["hitstun", "blockstun", "knockdown"] as const) {
    const g = ready(),
      b = g.fighters[1];
    b.state = state;
    b.stun = 1;
    attack(g, 0, "counter", grabFrame);
    g.step([N, N]);
    assert.equal(g.grapple, null);
    assert.ok(b.throwProtection >= 12);
  }
});
test("V3.5 capoeira visibly ducks before its finite low hurtbox begins", () => {
  const f = createFighter(0, 200, "arco");
  f.state = "attack";
  f.move = "counter";
  for (let n = 6; n < 18; n++) {
    f.frame = n;
    const p = attackPose("counter", n, "arco");
    assert.ok(p.head[1] - 9 >= -61, `low frame ${n} visible head must fit`);
  }
});
test("V3.5 all five newcomers leave actionable gaps under repeated jab pressure", () => {
  for (const c of newcomers) {
    const g = ready([c, "haku"]);
    g.time = 100000;
    g.fighters[1].hp = 100000;
    let free = 0,
      longest = 0,
      locked = 0;
    for (let n = 0; n < 1500; n++) {
      g.fighters[0].x = g.fighters[1].x - 40;
      g.step([{ ...N, attack: n % 2 === 0 }, N]);
      if (g.fighters[1].state === "hitstun") locked++;
      else {
        longest = Math.max(longest, locked);
        locked = 0;
        free++;
      }
    }
    assert.ok(free > 250 && longest < 65, c);
  }
});
test("V3.5 every newcomer whiffed back attack can be chased and punished despite held defense", () => {
  for (const c of newcomers) {
    const g = ready([c, "haku"], 110),
      a = g.fighters[0],
      m = CHARACTERS[c].moves.counter;
    attack(g);
    steps(g, m.startup + m.active);
    for (let n = 0; n < 18; n++)
      g.step([
        { ...N, defend: true },
        { ...N, x: -1 },
      ]);
    g.step([
      { ...N, defend: true },
      { ...N, x: -1, attack: true },
    ]);
    for (let n = 0; n < 40; n++) g.step([{ ...N, defend: true }, N]);
    assert.ok(a.hp < a.maxHp, c);
  }
});
test("V3.5 throw impact lands on frame 16 and the victim stays down into KO or recovery", () => {
  for (const lethal of [false, true]) {
    const g = ready();
    g.fighters[1].hp = lethal ? 100 : 1000;
    attack(g, 0, "counter", grabFrame);
    g.step([N, N]);
    steps(g, 16);
    const b = g.fighters[1];
    assert.ok(Math.abs(b.y) < 1e-7);
    assert.equal(statePose(b, 0, 0).head[1], -17);
    steps(g, 8);
    assert.equal(statePose(b, 0, 0).head[1], -17);
    assert.equal(g.phase, lethal ? "over" : "fight");
  }
});
