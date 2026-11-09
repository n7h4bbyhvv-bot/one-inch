import assert from "node:assert/strict";
import path from "node:path";
import {
  enterMatch,
  prepareRoster,
  fixedRoster,
  rosterCombo,
} from "./roster-acceptance.mjs";
const keys = {
  jab: null,
  straight: "KeyD",
  upper: "KeyW",
  sweep: "KeyS",
  counter: "KeyA",
  air: null,
};
async function poseAt(page, character, id) {
  await prepareRoster(page, 180, id === "air");
  await rosterCombo(page, keys[id]);
  return page.evaluate(
    ({ character, id }) => {
      const s = oneInch.arena,
        f = s.combat.fighters[0],
        m = oneInch.characters[character].moves[id];
      const target = m.startup + m.active - 1;
      for (let n = 0; n < 100; n++) {
        s.step();
        if (f.move === id && f.frame === target) break;
      }
      s.particles = [];
      s.impact = 0;
      s.draw(0);
      oneInch.ui.render(true);
      return {
        pose: s.presentations[0].logicalPose,
        frame: f.frame,
        point: m.path[m.path.length - 1],
        limb: m.limb,
        target,
      };
    },
    { character, id },
  );
}
export async function verifyStyles(page, output, passed) {
  await enterMatch(page, "local", ["haku", "sumi"]);
  await page.waitForFunction(() => oneInch.arena.combat.phase === "fight");
  for (const id of Object.keys(keys)) {
    const actual = await poseAt(page, "haku", id);
    assert.equal(actual.frame, actual.target);
    assert.equal(actual.limb, "foot");
    assert.deepEqual(
      [actual.pose.foot[0] + 3, actual.pose.foot[1] - 3],
      actual.point,
    );
    if (["straight", "upper", "air"].includes(id))
      await page
        .locator("#arena")
        .screenshot({ path: path.join(output, `haku-${id}-kick.png`) });
  }
  passed(
    "TAEKWONDO: all six HAKU inputs strike with the foot, including rising and airborne kicks",
  );
  await enterMatch(page, "local", ["sumi", "iwa"]);
  await page.waitForFunction(() => oneInch.arena.combat.phase === "fight");
  const bodyHook = await poseAt(page, "sumi", "sweep");
  assert.equal(bodyHook.limb, "hand");
  assert.ok(bodyHook.pose.head[1] > -50);
  assert.equal(bodyHook.pose.foot[1], 0);
  await page
    .locator("#arena")
    .screenshot({ path: path.join(output, "sumi-body-hook.png") });
  passed("BOXING: SUMI down input ducks into a body hook with planted feet");
  for (const character of ["haku", "sumi", "iwa"]) {
    await enterMatch(page, "local", [character, "haku"]);
    await page.waitForFunction(() => oneInch.arena.combat.phase === "fight");
    for (const low of [false, true]) {
      await prepareRoster(page, 40);
      await page.keyboard.down("KeyI");
      if (low) await page.keyboard.down("ArrowDown");
      await rosterCombo(page, "KeyS");
      await fixedRoster(page, 120);
      const hp = await page.evaluate(() => oneInch.arena.combat.fighters[1].hp);
      const damage = await page.evaluate(
        (c) => oneInch.characters[c].moves.sweep.damage,
        character,
      );
      assert.equal(
        hp,
        low || character === "sumi" ? 1000 : 1000 - damage,
        `${character}/${low}`,
      );
      await page.keyboard.up("KeyI");
      if (low) await page.keyboard.up("ArrowDown");
    }
  }
  passed(
    "guard levels follow techniques: boxing body hook blocks high or low, leg sweeps require low guard",
  );
  for (const player of [0, 1]) {
    await enterMatch(page, "local", player ? ["haku", "iwa"] : ["iwa", "haku"]);
    await page.waitForFunction(() => oneInch.arena.combat.phase === "fight");
    for (const [id, gap, damage] of [
      ["straight", 110, 100],
      ["counter", 114, 118],
    ]) {
      await prepareRoster(page, gap);
      const direction = player
        ? id === "straight"
          ? "ArrowLeft"
          : "ArrowRight"
        : id === "straight"
          ? "KeyD"
          : "KeyA";
      await rosterCombo(page, direction, player ? "KeyK" : "KeyJ");
      await fixedRoster(page, 130);
      assert.equal(
        await page.evaluate(
          (i) => oneInch.arena.combat.fighters[1 - i].hp,
          player,
        ),
        1000 - damage,
        `${id}/${player}`,
      );
    }
  }
  passed(
    "SUMO: actual J/K palm hits at 110px and rushing body hits at 114px for either player",
  );
  await enterMatch(page, "local", ["iwa", "haku"]);
  await page.waitForFunction(() => oneInch.arena.combat.phase === "fight");
  const palm = await poseAt(page, "iwa", "straight");
  assert.deepEqual(palm.pose.hand, [84, -61]);
  assert.equal(palm.pose.palm, 1);
  await page
    .locator("#arena")
    .screenshot({ path: path.join(output, "sumo-long-palm.png") });
  const charge = await poseAt(page, "iwa", "counter");
  assert.equal(charge.limb, "shoulder");
  assert.deepEqual(charge.pose.shoulder, [40, -58]);
  await page
    .locator("#arena")
    .screenshot({ path: path.join(output, "sumo-rushing-push.png") });
  const widths = await page.evaluate(() =>
    oneInch.arena.combat.fighters.map((f) => [
      oneInch.characters[f.character].hurtWidth,
      oneInch.characters[f.character].bodyWidth,
    ]),
  );
  assert.ok(widths[0][0] > widths[1][0] && widths[0][1] > widths[1][1]);
  passed(
    "SUMO artwork and contact use open palms, exposed broad body and a moving shoulder impact",
  );
  await page.evaluate(() => oneInch.ui.menu());
}
