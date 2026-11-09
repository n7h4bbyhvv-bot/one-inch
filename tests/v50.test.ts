import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../src/combat/engine";
import { CHARACTERS, CHARACTER_IDS, moveFor } from "../src/combat/characters";
import { NEUTRAL as N, type CharacterId } from "../src/combat/types";
import { Input } from "../src/game/input";
import { CHAIN_MOVES } from "../src/combat/chain-data";
import { attackPose, joints, stancePose } from "../src/render/motion";
import { FixedClock } from "../src/combat/clock";
import { Opponent } from "../src/game/ai";
function ready(c: CharacterId = "haku", slot = 0, dir = 1, gap = 40) {
  const g = new Combat(slot ? ["iwa", c] : [c, "iwa"]);
  g.phase = "fight";
  const a = g.fighters[slot],
    b = g.fighters[1 - slot];
  a.x = 300;
  b.x = 300 + dir * gap;
  g.face();
  return g;
}
function step(g: Combat, slot = 0, attack = false, defend = false) {
  g.step(
    slot
      ? [
          { ...N, defend },
          { ...N, attack },
        ]
      : [
          { ...N, attack },
          { ...N, defend },
        ],
  );
}
test("V5.0 all sixteen fighters can confirm exactly three true strikes, with scaling and final separation", () => {
  for (const c of CHARACTER_IDS)
    for (const slot of [0, 1])
      for (const dir of [1, -1]) {
        const g = ready(c, slot, dir),
          a = g.fighters[slot],
          b = g.fighters[1 - slot];
        let taps = 0,
          hits = 0,
          total = 0,
          seenRecoveries = -1;
        step(g, slot, true);
        taps++;
        for (let n = 0; n < 210; n++) {
          const tap = a.comboWindow > 0 && taps < 3 && a.comboStage === taps;
          if (tap) taps++;
          step(g, slot, tap);
          for (const e of g.events)
            if (e.kind === "hit") {
              hits++;
              total += e.damage!;
              if (hits === 1) seenRecoveries = b.recoveries;
              else
                assert.equal(
                  b.recoveries,
                  seenRecoveries,
                  `${c} target never had an actionable gap`,
                );
            }
        }
        assert.equal(taps, 3, c);
        assert.equal(hits, 3, c);
        assert.equal(b.maxHp - b.hp, total);
        assert.ok(total < 220 && total > 60, c);
        assert.ok(Math.abs(a.x - b.x) >= 90, c);
        assert.ok(b.recoveries > seenRecoveries, c);
      }
});
test("V5.0 block and whiff never open followups, and no further press means only one hit", () => {
  for (const situation of ["block", "whiff", "single"]) {
    const g = ready("sumi", 0, 1, situation === "whiff" ? 160 : 40),
      a = g.fighters[0],
      b = g.fighters[1];
    let maxStage = 0;
    step(g, 0, true, situation === "block");
    for (let n = 0; n < 100; n++) {
      step(
        g,
        0,
        situation === "single" ? false : n % 4 === 0,
        situation === "block",
      );
      maxStage = Math.max(maxStage, a.comboStage);
      assert.equal(a.comboWindow > 0 && situation !== "single", false);
    }
    assert.ok(maxStage <= 1);
    assert.equal(
      b.maxHp - b.hp,
      situation === "single" ? CHARACTERS.sumi.moves.jab.damage : 0,
    );
  }
});
test("V5.0 directional attacks and throws never enter the neutral three-tap chain", () => {
  for (const c of ["qin", "musubi", "bo"] as CharacterId[]) {
    const g = ready(c);
    g.step([{ ...N, x: -1, attack: true }, N]);
    for (let n = 0; n < 100; n++) g.step([N, N]);
    assert.equal(g.fighters[0].comboStage, 0);
    assert.equal(g.fighters[0].comboWindow, 0);
  }
});
test("V5.0 three hits stay true at the opener outer edge against wide/narrow bodies, crouch and both walls", () => {
  for (const c of CHARACTER_IDS)
    for (const target of ["iwa", "botte"] as CharacterId[])
      for (const wall of [35, 605])
        for (const low of [false, true]) {
          const g = new Combat([c, target]);
          g.phase = "fight";
          const [a, b] = g.fighters,
            m = CHARACTERS[c].moves.jab,
            dir = wall === 605 ? 1 : -1;
          const gap =
            Math.max(...m.path.map((p) => p[0])) +
            m.size[0] / 2 +
            CHARACTERS[target].hurtWidth / 2 +
            m.drift * (m.driftEnd - m.driftStart) -
            0.1;
          b.x = wall;
          a.x = wall - dir * gap;
          g.face();
          let taps = 1,
            hits = 0,
            recovery = -1;
          g.step([
            { ...N, attack: true },
            { ...N, down: low },
          ]);
          for (let n = 0; n < 200; n++) {
            const tap = a.comboWindow > 0 && taps < 3 && a.comboStage === taps;
            if (tap) taps++;
            g.step([
              { ...N, attack: tap },
              { ...N, down: low },
            ]);
            for (const e of g.events)
              if (e.kind === "hit") {
                hits++;
                if (hits === 1) recovery = b.recoveries;
                else
                  assert.equal(
                    b.recoveries,
                    recovery,
                    `${c}/${target}/${wall}/${low} true chain`,
                  );
              }
            assert.ok(g.fighters.every((f) => f.x >= 35 && f.x <= 605));
          }
          assert.equal(hits, 3, `${c}/${target}/${wall}/${low}`);
          assert.ok(Math.abs(a.x - b.x) >= 90, `${c} corner release`);
        }
});
test("V5.0 holding one physical attack press never generates followups", () => {
  const g = ready("sumi"),
    input = new Input(false);
  input.press("KeyJ");
  for (let n = 0; n < 150; n++) g.step([input.read(0), N]);
  assert.equal(
    g.fighters[1].maxHp - g.fighters[1].hp,
    CHARACTERS.sumi.moves.jab.damage,
  );
  assert.equal(g.fighters[0].comboHits, 1);
});
test("V5.0 all roles accept three separate physical taps at a 150ms rhythm without reading the confirm flag", () => {
  for (const c of CHARACTER_IDS)
    for (const slot of [0, 1])
      for (const dir of [1, -1]) {
        const g = ready(c, slot, dir),
          input = new Input(false);
        const key = slot ? "KeyK" : "KeyJ";
        let hits = 0;
        for (let n = 0; n < 150; n++) {
          if ([0, 9, 18].includes(n)) input.press(key);
          else input.release(key);
          g.step([input.read(0), input.read(1)]);
          hits += g.events.filter((e) => e.kind === "hit").length;
        }
        assert.equal(hits, 3, `${c}/P${slot + 1}/${dir}`);
      }
});
test("V5.0 simultaneous starter trades close both windows and captured followup damage survives interruption order", () => {
  const g = new Combat();
  g.phase = "fight";
  g.fighters[0].x = 280;
  g.fighters[1].x = 320;
  g.face();
  const [a, b] = g.fighters;
  g.step([
    { ...N, attack: true },
    { ...N, attack: true },
  ]);
  for (let n = 0; n < 14; n++) g.step([N, N]);
  assert.equal(a.comboWindow, 0);
  assert.equal(b.comboWindow, 0);
  const h = new Combat(),
    [x, y] = h.fighters;
  h.phase = "fight";
  x.x = 280;
  y.x = 320;
  h.face();
  x.state = y.state = "attack";
  x.move = y.move = "jab";
  x.comboStage = 2;
  x.frame = 4;
  y.frame = 4;
  h.step([N, N]);
  assert.equal(y.maxHp - y.hp, 44);
  assert.equal(x.maxHp - x.hp, 33);
  assert.equal(x.comboWindow, 0);
  assert.equal(y.comboWindow, 0);
});
test("V5.0 repeated pressure never exceeds three hits before recovery and gives actual actionable frames", () => {
  for (const c of CHARACTER_IDS) {
    const g = ready(c),
      a = g.fighters[0],
      b = g.fighters[1];
    g.time = 100000;
    b.hp = 100000;
    let hits = 0,
      recovery = 0,
      actionable = 0;
    for (let n = 0; n < 1500; n++) {
      a.x = b.x - a.facing * 40;
      g.step([{ ...N, attack: n % 2 === 0 }, N]);
      if (b.recoveries !== recovery) {
        hits = 0;
        recovery = b.recoveries;
      }
      hits += g.events.filter((e) => e.kind === "hit").length;
      assert.ok(hits <= 3, c);
      if (["idle", "walk", "crouch", "guard", "jump"].includes(b.state))
        actionable++;
    }
    assert.ok(actionable > 100, `${c} actionable frames=${actionable}`);
  }
});
test("V5.0 all 32 followups have authored motion, exact active limb contact and neutral recovery", () => {
  for (const c of CHARACTER_IDS)
    for (const stage of [2, 3]) {
      const m = CHAIN_MOVES[c][stage === 2 ? 0 : 1];
      assert.equal(m.kind, "strike");
      for (let n = 0; n < m.active; n++) {
        const p = attackPose("jab", m.startup + n, c, stage),
          point =
            m.limb === "foot" ? [p.foot[0] + 3, p.foot[1] - 3] : p[m.limb];
        assert.deepEqual(point, m.path[n], `${c}/${stage}`);
        assert.ok(
          Math.hypot(p.shoulder[0] - p.hip[0], p.shoulder[1] - p.hip[1]) < 57,
          `${c}/${stage} torso`,
        );
      }
      assert.deepEqual(
        attackPose("jab", m.startup + m.active + m.recovery - 1, c, stage),
        stancePose(c),
      );
      const a = attackPose("jab", m.startup - 1, c, stage),
        b = attackPose("jab", m.startup, c, stage);
      assert.ok(
        Math.max(
          ...joints.map((k) =>
            Math.hypot(a[k][0] - b[k][0], a[k][1] - b[k][1]),
          ),
        ) < 24,
        `${c}/${stage} contact transition`,
      );
    }
});
test("V5.0 fourth tap during the finisher does not create another hit and reset clears all chain state", () => {
  const g = ready("zhen"),
    a = g.fighters[0];
  let taps = 1;
  step(g, 0, true);
  for (let n = 0; n < 100; n++) {
    const tap = a.comboWindow > 0 && taps < 3 && a.comboStage === taps;
    if (tap) taps++;
    step(g, 0, tap);
    if (a.comboHits === 3) break;
  }
  const hp = g.fighters[1].hp;
  step(g, 0, true);
  for (let n = 0; n < 120; n++) step(g);
  assert.equal(g.fighters[1].hp, hp);
  g.reset();
  assert.ok(
    g.fighters.every(
      (f) =>
        f.comboStage === 0 &&
        f.comboWindow === 0 &&
        !f.comboQueued &&
        f.comboHits === 0 &&
        f.comboDamage === 0,
    ),
  );
});
test("V5.0 adaptive windows do not extend opener stun and a late press cannot restart an ended chain", () => {
  const g = ready("sumi"),
    a = g.fighters[0],
    b = g.fighters[1];
  step(g, 0, true);
  for (let n = 0; n < 30 && a.comboWindow === 0; n++) step(g);
  assert.equal(b.stun, CHARACTERS.sumi.moves.jab.hitstun);
  while (g.hitstop || a.comboWindow > 0) step(g);
  step(g, 0, true);
  let maxStage: number = a.comboStage;
  for (let n = 0; n < 80; n++) {
    step(g);
    maxStage = Math.max(maxStage, a.comboStage);
  }
  assert.ok(maxStage <= 1);
});
test("V5.0 three-tap replay is deterministic at 30/60/144Hz and AI can use the same public followup window", () => {
  const results = [];
  for (const fps of [30, 60, 144]) {
    const g = ready("sumi"),
      clock = new FixedClock();
    let taps = 0;
    for (let f = 0; f < fps * 3; f++)
      clock.update(1000 / fps, () => {
        const a = g.fighters[0],
          tap =
            taps === 0 ||
            (a.comboWindow > 0 && taps < 3 && a.comboStage === taps);
        if (tap) taps++;
        step(g, 0, tap);
      });
    results.push(
      g.fighters.map((f) => ({
        x: f.x,
        hp: f.hp,
        state: f.state,
        stage: f.comboStage,
      })),
    );
  }
  assert.deepEqual(results[0], results[1]);
  assert.deepEqual(results[0], results[2]);
  const g = ready("sumi", 1),
    ai = new Opponent();
  ai.difficulty = "hard";
  ai.seed = 17;
  step(g, 1, true);
  for (let n = 0; n < 90; n++) {
    const a = g.fighters[1];
    g.step([N, a.comboWindow > 0 ? ai.read(g) : N]);
  }
  assert.equal(g.fighters[1].comboHits, 3);
});
test("V5.0 AI still records one delayed public observation per tick during its own chain", () => {
  const g = ready("sumi", 1),
    ai = new Opponent(),
    me = g.fighters[1];
  me.state = "attack";
  me.move = "jab";
  me.comboStage = 1;
  for (let n = 0; n < 12; n++) {
    g.fighters[0].x = 200 + n;
    ai.read(g);
  }
  assert.equal(ai.history.length, 12);
  assert.equal(ai.history[11].x, 211);
});
