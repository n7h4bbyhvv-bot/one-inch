import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../src/combat/engine";
import { CHARACTERS, CHARACTER_IDS } from "../src/combat/characters";
import {
  NEUTRAL as N,
  type CharacterId,
  type MoveId,
} from "../src/combat/types";
import { canGrab } from "../src/combat/grappling";
import { hurtbox, hurtboxes, intersects } from "../src/combat/geometry";
import { attackPose } from "../src/render/motion";
import { FLOOR } from "../src/combat/data";
const moveIds: MoveId[] = [
  "jab",
  "straight",
  "upper",
  "sweep",
  "counter",
  "air",
];
const added = [
  "zhen",
  "lan",
  "bian",
  "gou",
  "botte",
  "musubi",
  "ying",
  "bo",
] as CharacterId[];
const throws = [
  ["musubi", "straight"],
  ["musubi", "counter"],
  ["bo", "straight"],
  ["bo", "counter"],
] as [CharacterId, MoveId][];
test("V3.7 has sixteen complete independent fighters and wrestling replaces drunken boxing", () => {
  assert.equal(CHARACTER_IDS.length, 16);
  for (const id of added) {
    const c = CHARACTERS[id];
    assert.ok(c, id);
    assert.equal(Object.keys(c.moves).length, 6);
    assert.ok(c.health >= 940 && c.health <= 1100);
    for (const m of Object.values(c.moves)) {
      assert.equal(m.path.length, m.active);
      assert.ok(m.recovery > m.hitstun);
    }
  }
  assert.match(CHARACTERS.bo.style, /摔跤/);
  assert.ok(!Object.values(CHARACTERS).some((c) => c.style.includes("醉")));
});
test("V3.7 four throws fit every body at minimum spacing, both walls and player slots, preserve move identity", () => {
  for (const [id, move] of throws)
    for (const target of CHARACTER_IDS)
      for (const slot of [0, 1])
        for (const wall of [35, 605]) {
          const g = new Combat(slot ? [target, id] : [id, target]);
          g.phase = "fight";
          const a = g.fighters[slot],
            b = g.fighters[1 - slot],
            m = CHARACTERS[id].moves[move];
          const dir = wall === 35 ? 1 : -1;
          a.x = wall;
          b.x =
            wall +
            (dir * (CHARACTERS[id].bodyWidth + CHARACTERS[target].bodyWidth)) /
              2;
          g.face();
          a.state = "attack";
          a.move = move;
          a.frame = m.startup;
          assert.ok(canGrab(a, b), `${id}/${move}/${target}/${wall}`);
          g.step([N, N]);
          assert.ok(g.grapple);
          assert.equal(g.grapple.move, move);
          const before = b.hp;
          let hits = 0;
          for (let i = 0; i < 24; i++) {
            g.step([N, N]);
            for (const e of g.events)
              if (e.kind === "hit") {
                hits++;
                assert.equal(e.move, move);
              }
          }
          assert.equal(before - b.hp, m.damage);
          assert.equal(hits, 1);
          assert.equal(Math.abs(a.x - b.x), 90);
          assert.ok(a.x >= 35 && a.x <= 605 && b.x >= 35 && b.x <= 605);
        }
});
test("V3.7 strict signed center grab range never incorporates approach travel or catches protected targets", () => {
  for (const [id, move] of throws) {
    const g = new Combat([id, "iwa"]);
    g.phase = "fight";
    const [a, b] = g.fighters,
      m = CHARACTERS[id].moves[move];
    a.x = 200;
    a.facing = 1;
    a.state = "attack";
    a.move = move;
    a.frame = m.startup;
    b.x = a.x + m.reach;
    assert.ok(canGrab(a, b));
    b.x += 0.01;
    assert.ok(!canGrab(a, b));
    b.x = a.x - 1;
    assert.ok(!canGrab(a, b));
    b.x = a.x + m.reach;
    for (const state of [
      "jump",
      "landing",
      "hitstun",
      "blockstun",
      "knockdown",
    ] as const) {
      b.state = state;
      assert.ok(!canGrab(a, b));
    }
    b.state = "idle";
    b.throwProtection = 1;
    assert.ok(!canGrab(a, b));
    b.throwProtection = 0;
    b.y = -1;
    assert.ok(!canGrab(a, b));
  }
});
test("V3.7 wrestling shot physically advances 22px before its strict current center-distance check", () => {
  for (const gap of [78, 82]) {
    const g = new Combat(["bo", "iwa"]);
    g.phase = "fight";
    const [a, b] = g.fighters;
    a.x = 220;
    b.x = 220 + gap;
    g.face();
    a.state = "attack";
    a.move = "straight";
    a.frame = 0;
    for (let i = 0; i < 28; i++) g.step([N, N]);
    assert.equal(!!g.grapple, gap === 78, `initial gap ${gap}`);
    // Body separation may give half a pixel back at the 39px minimum gap.
    assert.ok(a.x >= 241.5 - 1e-7 && a.x <= 242 + 1e-7);
  }
});
test("V3.7 extended long limbs and missed grabs remain punishable during early recovery", () => {
  for (const [id, move] of [
    ...throws,
    ["bian", "straight"],
    ["bian", "counter"],
  ] as [CharacterId, MoveId][]) {
    const g = new Combat([id, "sumi"]);
    g.phase = "fight";
    const [a, b] = g.fighters,
      m = CHARACTERS[id].moves[move];
    a.state = "attack";
    a.move = move;
    a.frame = m.startup + m.active + 12;
    const h = hurtbox(a);
    assert.ok(h.w > CHARACTERS[id].hurtWidth, `${id}/${move} exposes body`);
    assert.ok(m.recovery >= 38);
  }
});
test("V3.7 finite low windows are visibly low for their entire duration", () => {
  for (const id of ["ying", "bo"] as CharacterId[])
    for (const m of Object.values(CHARACTERS[id].moves)) {
      if (!m.lowWindow) continue;
      for (let n = m.lowWindow[0]; n < m.lowWindow[1]; n++)
        assert.ok(
          attackPose(m.id, n, id).head[1] - 9 >= -61,
          `${id}/${m.id}/${n}`,
        );
    }
});
test("V3.7 extended shoe can be struck without inventing a vulnerable torso in empty space", () => {
  const g = new Combat(["botte", "sumi"]);
  g.phase = "fight";
  const [a, b] = g.fighters;
  a.x = 200;
  b.x = 310;
  g.face();
  a.state = "attack";
  a.move = "straight";
  a.frame = 13;
  const parts = hurtboxes(a);
  assert.equal(parts.length, 2);
  assert.ok(
    !parts.some((r) => intersects(r, { x: 280, y: FLOOR - 90, w: 3, h: 3 })),
    "no phantom upper body beyond the boot",
  );
  b.state = "attack";
  b.move = "jab";
  b.frame = 3;
  g.step([N, N]);
  assert.ok(a.hp < a.maxHp, "short fist can punish extended shoe");
});
test("V3.7 active body and folded elbows retain plausible proportions, including rising shoulder", () => {
  for (const id of added)
    for (const m of Object.values(CHARACTERS[id].moves))
      for (let n = 0; n < m.active; n++) {
        const p = attackPose(m.id, m.startup + n, id);
        assert.ok(
          Math.hypot(p.shoulder[0] - p.hip[0], p.shoulder[1] - p.hip[1]) < 53,
          `${id}/${m.id} torso`,
        );
        if (m.limb === "elbow")
          assert.ok(
            Math.hypot(p.elbow[0] - p.hand[0], p.elbow[1] - p.hand[1]) < 35,
            `${id}/${m.id} forearm`,
          );
      }
});
test("V3.7 every new strike respects its full travel range boundary in both facings", () => {
  for (const c of added)
    for (const id of moveIds) {
      const m = CHARACTERS[c].moves[id];
      if (m.kind === "throw") continue;
      const edge = m.reach + 14 + m.drift * (m.driftEnd - m.driftStart);
      for (const direction of [1, -1])
        for (const outside of [false, true]) {
          const g = new Combat([c, "haku"]);
          g.phase = "fight";
          const [a, b] = g.fighters;
          a.x = 300;
          b.x = 300 + direction * (edge + (outside ? 0.1 : -0.1));
          g.face();
          a.state = "attack";
          a.move = id;
          if (id === "air") {
            a.y = -45;
            a.vy = -2;
          }
          for (let n = 0; n < 125; n++) g.step([N, N]);
          assert.equal(
            b.hp < 1000,
            !outside,
            `${c}/${id}/${direction}/${outside}`,
          );
        }
    }
});
test("V3.7 all new techniques obey standing/low guard levels including all four throws", () => {
  for (const c of added)
    for (const id of moveIds)
      for (const low of [false, true]) {
        const g = new Combat([c, "haku"]);
        g.phase = "fight";
        const [a, b] = g.fighters,
          m = CHARACTERS[c].moves[id];
        a.x = 280;
        b.x = 320;
        g.face();
        a.state = "attack";
        a.move = id;
        a.frame = m.startup - 1;
        if (id === "air") a.y = -12;
        for (let n = 0; n < 70; n++)
          g.step([N, { ...N, defend: true, down: low }]);
        const blocked =
          m.kind !== "throw" &&
          (m.level === "mid" || (m.level === "low" ? low : !low));
        assert.equal(
          b.hp,
          1000 - (blocked ? 0 : m.damage),
          `${c}/${id}/${low}`,
        );
      }
});
test("V3.7 strikes beat every simultaneous new throw, while all paired throws tech without damage", () => {
  for (const [c, id] of throws)
    for (const slot of [0, 1]) {
      const g = new Combat(slot ? ["sumi", c] : [c, "sumi"]);
      g.phase = "fight";
      const a = g.fighters[slot],
        b = g.fighters[1 - slot];
      a.x = 280;
      b.x = 319;
      g.face();
      a.state = b.state = "attack";
      a.move = id;
      a.frame = CHARACTERS[c].moves[id].startup - 1;
      b.move = "jab";
      b.frame = 3;
      g.step([N, N]);
      assert.equal(g.grapple, null);
      assert.ok(a.hp < a.maxHp);
      assert.equal(b.hp, b.maxHp);
    }
  for (const [ca, ma] of throws)
    for (const [cb, mb] of throws) {
      const g = new Combat([ca, cb]);
      g.phase = "fight";
      const [a, b] = g.fighters;
      a.x = 280;
      b.x = 318;
      g.face();
      for (const [f, id] of [
        [a, ma],
        [b, mb],
      ] as const) {
        f.state = "attack";
        f.move = id;
        f.frame = CHARACTERS[f.character].moves[id].startup - 1;
      }
      g.step([N, N]);
      assert.equal(g.grapple, null);
      assert.ok(g.events.some((e) => e.kind === "tech"));
      assert.ok(g.fighters.every((f) => f.hp === f.maxHp));
    }
});
test("V3.7 every new jab leaves actionable gaps under sustained pressure", () => {
  for (const c of added) {
    const g = new Combat([c, "haku"]);
    g.phase = "fight";
    g.time = 100000;
    const [a, b] = g.fighters;
    b.hp = 100000;
    let free = 0,
      locked = 0,
      longest = 0;
    for (let n = 0; n < 1500; n++) {
      a.x = b.x - 40;
      g.step([{ ...N, attack: n % 2 === 0 }, N]);
      if (b.state === "hitstun") locked++;
      else {
        longest = Math.max(longest, locked);
        locked = 0;
        free++;
      }
    }
    assert.ok(free > 250 && longest < 65, c);
  }
});
test("V3.7 each new throw completes a timer-expired KO once and reset clears throw identity", () => {
  for (const [c, id] of throws) {
    const g = new Combat([c, "haku"]);
    g.phase = "fight";
    const [a, b] = g.fighters;
    a.x = 280;
    b.x = 320;
    g.face();
    a.state = "attack";
    a.move = id;
    a.frame = CHARACTERS[c].moves[id].startup - 1;
    b.hp = 50;
    g.step([N, N]);
    assert.ok(g.grapple);
    g.time = 1;
    for (let n = 0; n < 25; n++) g.step([N, N]);
    assert.equal(g.phase, "over");
    assert.equal(g.winner, 0);
    assert.equal(g.grapple, null);
    g.reset();
    assert.ok(g.fighters.every((f) => !f.throwSource && f.hp === f.maxHp));
  }
});
test("V3.7 a newly appearing limb records instant contact even when the incoming fist was already active", () => {
  const g = new Combat(["sumi", "botte"]);
  g.phase = "fight";
  const [a, b] = g.fighters;
  a.x = 300;
  b.x = 200;
  g.face();
  a.state = b.state = "attack";
  a.move = b.move = "jab";
  a.frame = 4;
  b.frame = 5;
  g.step([N, N]);
  const trace = g.traces.find((t) => t.result === "hit");
  assert.ok(trace);
  assert.equal(trace.targetTo.w, 37);
  assert.equal(trace.swept, false);
  assert.deepEqual(trace.from, trace.to);
});
