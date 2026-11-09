import { test } from "node:test";
import assert from "node:assert/strict";
import { SPRITE, VIEW, integerScale } from "../src/render/coordinates";
test("sprite UV mirroring preserves its world anchor and desktop scaling uses whole pixels", () => {
  assert.equal(SPRITE.originX * 2, SPRITE.width);
  assert.equal(integerScale(1240, 697), 3);
  assert.equal(integerScale(1920, 1080), 5);
  assert.equal(VIEW.width / VIEW.height, 16 / 9);
});

import { createFighter } from "../src/combat/engine";
import { attackPose, statePose, poses } from "../src/render/motion";
import { Presentation } from "../src/render/presentation";
import { MOVES, strikePoint, totalFrames } from "../src/combat/data";
import type { MoveId } from "../src/combat/types";
test("every visible active-frame fist/foot remains anchored to the authoritative strike trajectory", () => {
  for (const id of Object.keys(MOVES) as MoveId[]) {
    const m = MOVES[id];
    for (let n = 0; n < m.active; n++) {
      const pose = attackPose(id, m.startup + n),
        point = strikePoint(m, m.startup + n);
      if (m.limb === "foot")
        assert.deepEqual(pose.foot, [point[0] - 3, point[1] + 3]);
      else assert.deepEqual(pose[m.limb], point);
    }
  }
});
test("attack extension and recovery are continuous at phase boundaries, with no pose pop at idle", () => {
  for (const id of Object.keys(MOVES) as MoveId[]) {
    const m = MOVES[id],
      near = attackPose(id, m.startup - 0.001),
      at = attackPose(id, m.startup);
    assert.ok(
      Math.hypot(near.hand[0] - at.hand[0], near.hand[1] - at.hand[1]) < 0.1,
    );
    const recovery = attackPose(id, totalFrames(m) - 1),
      start = attackPose(id, 0);
    assert.deepEqual(recovery, start);
  }
});
test("presentation interpolates movement without mutating combat and snaps during inspection/hitstop", () => {
  const f = createFighter(0, 200),
    p = new Presentation();
  p.reset(f);
  f.x = 202;
  f.state = "walk";
  p.advance(f);
  const before = JSON.stringify(f),
    sample = p.sample(f, 0.25);
  assert.equal(sample.x, 200.5);
  assert.equal(p.sample(f, 0.25, true).x, 202);
  assert.equal(JSON.stringify(f), before);
});
test("crouch/guard transitions blend gradually, and walking has continuous foot lift and planting", () => {
  const f = createFighter(0, 200),
    p = new Presentation();
  p.reset(f);
  const standing = p.sample(f, 1, true).pose;
  f.state = "crouch";
  p.advance(f);
  assert.deepEqual(p.sample(f, 1, true).pose, standing);
  for (let n = 0; n < 6; n++) p.advance(f);
  assert.deepEqual(p.sample(f, 1, true).pose, poses.crouch[0]);
  f.state = "walk";
  const a = statePose(f, 1, 0.61),
    b = statePose(f, 1, 0.61001);
  assert.ok(Math.abs(a.foot[0] - b.foot[0]) < 0.01);
  assert.ok(a.foot[1] < 0);
  assert.equal(statePose(f, 1, 0.2).foot[1], 0);
});

test("frame inspection disables cosmetic transitions and shows the exact current logical posture", () => {
  const f = createFighter(0, 200),
    p = new Presentation();
  p.reset(f);
  f.state = "crouch";
  p.advance(f);
  p.inspect(f);
  assert.deepEqual(p.sample(f, 0.25, true).pose, poses.crouch[0]);
});
test("KO finishing strike is presented before the winner smoothly returns to stance", () => {
  const f = createFighter(0, 200),
    p = new Presentation();
  p.reset(f);
  p.finishImpact(f, "straight", MOVES.straight.startup + 2);
  assert.deepEqual(p.sample(f, 1, true).pose.foot, [74, -63]);
  for (let n = 0; n < 15; n++) p.advance(f);
  assert.ok(p.sample(f, 1, true).pose.foot[0] < 32);
});

test("hitstop freezes the subframe contact posture, then inspection restores the exact simulation frame", () => {
  const f = createFighter(0, 200);
  f.state = "attack";
  f.move = "straight";
  f.frame = MOVES.straight.startup;
  const p = new Presentation();
  p.reset(f);
  f.frame = MOVES.straight.startup + 1;
  p.advance(f);
  p.contactImpact(f, "straight", MOVES.straight.startup + 1, 0.5);
  assert.deepEqual(p.sample(f, 1, true).pose.foot, [47, -63]);
  for (let n = 0; n < 8; n++) {
    p.advance(f, true);
    assert.deepEqual(p.sample(f, 0.2, true).pose.foot, [47, -63]);
  }
  p.inspect(f);
  assert.deepEqual(p.sample(f, 1, true).pose.foot, [59, -63]);
});
