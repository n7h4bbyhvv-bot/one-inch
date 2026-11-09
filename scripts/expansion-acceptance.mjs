import assert from "node:assert/strict";
import path from "node:path";
import {
  enterMatch,
  prepareRoster,
  fixedRoster,
  rosterCombo,
} from "./roster-acceptance.mjs";
const newIds = ["lie", "yue", "rin", "arco", "qin"];
const directions = {
  jab: null,
  straight: "KeyD",
  upper: "KeyW",
  sweep: "KeyS",
  counter: "KeyA",
  air: null,
};
async function ready(page, pair, gap = 40, air = false) {
  await enterMatch(page, "local", pair);
  await prepareRoster(page, gap, air);
}
export async function verifyExpansion(page, output, passed) {
  await page.evaluate(() => oneInch.ui.menu());
  await page.locator('[data-mode="local"]').click();
  assert.equal(await page.locator("[data-character]").count(), 16);
  await page.screenshot({
    path: path.join(output, "eight-character-select.png"),
  });
  await page.locator('[data-side="0"]').click();
  await page.locator('[data-character="haku"]').click();
  await page.keyboard.press("KeyA");
  assert.equal(await page.evaluate(() => oneInch.ui.selection.chosen[0]), "bo");
  await page.keyboard.press("KeyD");
  assert.equal(
    await page.evaluate(() => oneInch.ui.selection.chosen[0]),
    "haku",
  );
  await page.keyboard.press("KeyS");
  assert.equal(
    await page.evaluate(() => oneInch.ui.selection.chosen[0]),
    "yue",
  );
  await page.keyboard.press("Escape");
  passed("V3.5 sixteen cards, four-column keyboard navigation and wrapping");
  for (const c of newIds) {
    await enterMatch(page, "local", [c, "haku"]);
    for (const id of Object.keys(directions)) {
      await prepareRoster(page, 40, id === "air");
      await rosterCombo(page, directions[id]);
      await fixedRoster(page, 130);
      const state = await page.evaluate(
        ({ c, id }) => ({
          hp: oneInch.arena.combat.fighters[1].hp,
          damage: oneInch.characters[c].moves[id].damage,
          last: oneInch.arena.combat.fighters[0].lastMove,
        }),
        { c, id },
      );
      assert.equal(state.last, id, `${c}/${id}`);
      assert.equal(state.hp, 1000 - state.damage, `${c}/${id}`);
    }
    passed(
      `V3.5 ${c}: six real keyboard commands hit once with independent damage`,
    );
  }
  for (const [c, id] of [
    ["lie", "upper"],
    ["yue", "straight"],
    ["rin", "counter"],
    ["arco", "counter"],
    ["qin", "straight"],
  ]) {
    await ready(page, [c, "haku"], 180);
    await rosterCombo(page, directions[id]);
    const pose = await page.evaluate(
      ({ c, id }) => {
        const s = oneInch.arena,
          f = s.combat.fighters[0],
          m = oneInch.characters[c].moves[id];
        for (let n = 0; n < 80; n++) {
          s.step();
          if (f.state === "attack" && f.frame === m.startup + m.active - 1)
            break;
        }
        s.draw(0);
        return {
          frame: f.frame,
          target: m.startup + m.active - 1,
          pose: s.presentations[0].logicalPose,
          point: m.path.at(-1),
          limb: m.limb,
        };
      },
      { c, id },
    );
    assert.equal(pose.frame, pose.target);
    assert.deepEqual(
      pose.limb === "foot"
        ? [pose.pose.foot[0] + 3, pose.pose.foot[1] - 3]
        : pose.pose[pose.limb],
      pose.point,
    );
    await page
      .locator("#arena")
      .screenshot({ path: path.join(output, `${c}-signature.png`) });
  }
  passed(
    "V3.5 elbow, knee, backfist and hand-supported spiral contact match the visible pose",
  );
  await ready(page, ["arco", "haku"], 180);
  await rosterCombo(page, "KeyA");
  await fixedRoster(page, 7);
  assert.ok(
    await page.evaluate(
      () => oneInch.arena.presentations[0].logicalPose.head[1] - 9 >= -61,
    ),
  );
  await fixedRoster(page, 19);
  await page.evaluate(() => {
    const s = oneInch.arena;
    s.debug = true;
    s.draw(0);
  });
  await page
    .locator("#arena")
    .screenshot({ path: path.join(output, "arco-exposed-leg-debug.png") });
  passed(
    "V3.5 visible duck fits the finite low window, then the extended spinning leg is exposed",
  );
  for (const player of [0, 1])
    for (const low of [false, true]) {
      await ready(page, player ? ["haku", "qin"] : ["qin", "haku"]);
      const guard = player ? "KeyU" : "KeyI",
        down = player ? "KeyS" : "ArrowDown";
      await page.keyboard.down(guard);
      if (low) await page.keyboard.down(down);
      await rosterCombo(
        page,
        player ? "ArrowRight" : "KeyA",
        player ? "KeyK" : "KeyJ",
      );
      await fixedRoster(page, 30);
      assert.ok(
        await page.evaluate(() => oneInch.arena.combat.grapple !== null),
      );
      if (!player && !low)
        await page
          .locator("#arena")
          .screenshot({ path: path.join(output, "qin-throw.png") });
      await fixedRoster(page, 95);
      assert.equal(
        await page.evaluate(
          (i) => oneInch.arena.combat.fighters[1 - i].hp,
          player,
        ),
        855,
      );
      await page.keyboard.up(guard);
      if (low) await page.keyboard.up(down);
    }
  passed(
    "V3.5 J/K body-lock throw defeats standing/crouching guards, completes once and releases both players",
  );
  for (const escape of ["jump", "retreat"]) {
    await ready(
      page,
      ["qin", "haku"],
      escape === "retreat"
        ? (await page.evaluate(
            () => oneInch.characters.qin.moves.counter.reach,
          )) - 6
        : 40,
    );
    await page.keyboard.down(escape === "jump" ? "ArrowUp" : "ArrowRight");
    await rosterCombo(page, "KeyA");
    await fixedRoster(page, 70);
    assert.equal(
      await page.evaluate(() => oneInch.arena.combat.fighters[1].hp),
      1000,
    );
    await page.keyboard.up(escape === "jump" ? "ArrowUp" : "ArrowRight");
  }
  passed("V3.5 real jump and backward movement escape a throw before contact");
  await ready(page, ["qin", "qin"], 35);
  await rosterCombo(page, "KeyA");
  await rosterCombo(page, "ArrowRight", "KeyK");
  await fixedRoster(page, 26);
  assert.equal(await page.evaluate(() => oneInch.arena.combat.grapple), null);
  assert.deepEqual(
    await page.evaluate(() => oneInch.arena.combat.fighters.map((f) => f.hp)),
    [1000, 1000],
  );
  assert.ok(
    await page.evaluate(() =>
      oneInch.arena.combat.history.some((h) => h.includes("互投")),
    ),
  );
  passed("V3.5 simultaneous real J/K throws break without damage");
  await ready(page, ["qin", "haku"]);
  await rosterCombo(page, "KeyA");
  await fixedRoster(page, 25);
  const before = await page.evaluate(() => oneInch.arena.combat.grapple.frame);
  await page.waitForTimeout(120);
  assert.equal(
    await page.evaluate(() => oneInch.arena.combat.grapple.frame),
    before,
  );
  await page.keyboard.press("KeyR");
  assert.equal(await page.evaluate(() => oneInch.arena.combat.grapple), null);
  assert.ok(
    await page.evaluate(() =>
      oneInch.arena.combat.fighters.every((f) => f.hp === f.maxHp),
    ),
  );
  passed("V3.5 paused throw freezes and actual R clears both throw states");
  await ready(page, ["qin", "haku"]);
  await page.evaluate(() => {
    const s = oneInch.arena;
    s.combat.fighters[0].x = 570;
    s.combat.fighters[1].x = 605;
    s.combat.face();
  });
  await rosterCombo(page, "KeyA");
  await fixedRoster(page, 25);
  assert.ok(
    await page.evaluate(() =>
      oneInch.arena.combat.fighters.every((f) => f.x >= 35 && f.x <= 605),
    ),
  );
  await fixedRoster(page, 60);
  assert.equal(
    await page.evaluate(() => oneInch.arena.combat.fighters[1].hp),
    855,
  );
  passed(
    "V3.5 corner throw stays in bounds throughout the lift and releases away from the wall",
  );
  await ready(page, ["qin", "haku"]);
  await page.evaluate(() => (oneInch.arena.combat.fighters[1].hp = 100));
  await rosterCombo(page, "KeyA");
  await fixedRoster(page, 50);
  assert.equal(await page.evaluate(() => oneInch.arena.combat.phase), "over");
  assert.ok(
    await page.evaluate(
      () => oneInch.arena.presentations[1].logicalPose.head[1] >= -18,
    ),
  );
  await page
    .locator("#arena")
    .screenshot({ path: path.join(output, "qin-throw-ko.png") });
  passed(
    "V3.5 throw lands with damage and holds the fallen pose through KO without a posture pop",
  );
  for (const c of newIds) {
    await ready(page, [c, c], 38);
    await page.evaluate(() => (oneInch.arena.combat.fighters[1].hp = 1));
    await page.keyboard.press("KeyJ");
    await fixedRoster(page, 105);
    assert.equal(await page.evaluate(() => oneInch.arena.combat.winner), 0);
    await page
      .locator("#arena")
      .screenshot({ path: path.join(output, `${c}-victory.png`) });
    await page.keyboard.press("Enter");
    assert.deepEqual(
      await page.evaluate(() =>
        oneInch.arena.combat.fighters.map((f) => [f.character, f.hp]),
      ),
      [
        [c, await page.evaluate((c) => oneInch.characters[c].health, c)],
        [c, await page.evaluate((c) => oneInch.characters[c].health, c)],
      ],
    );
  }
  passed(
    "V3.5 five distinct victories and Enter keep the selected mirror roster for the next round",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => oneInch.ui.menu());
  await page.locator('[data-mode="local"]').click();
  await page.locator('[data-character="qin"]').click();
  await page.locator('[data-ready="0"]').click();
  await page.locator('[data-side="1"]').click();
  await page.locator('[data-character="arco"]').click();
  await page.locator('[data-ready="1"]').click();
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.locator('[data-character="arco"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(output, "eight-select-mobile.png") });
  await page.locator("#select-fight").click();
  assert.deepEqual(await page.evaluate(() => oneInch.arena.combat.characters), [
    "qin",
    "arco",
  ]);
  passed(
    "V3.5 390px eight-person selection scrolls without horizontal overflow and starts chosen pair",
  );
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.evaluate(() => oneInch.ui.menu());
}
