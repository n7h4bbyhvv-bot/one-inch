import assert from "node:assert/strict";
import path from "node:path";
import {
  enterMatch,
  prepareRoster,
  fixedRoster,
  rosterCombo,
} from "./roster-acceptance.mjs";
const added = ["zhen", "lan", "bian", "gou", "botte", "musubi", "ying", "bo"];
const directions = {
  jab: null,
  straight: "KeyD",
  upper: "KeyW",
  sweep: "KeyS",
  counter: "KeyA",
  air: null,
};
const throws = [
  ["musubi", "straight"],
  ["musubi", "counter"],
  ["bo", "straight"],
  ["bo", "counter"],
];
export async function verifyV37(page, output, passed) {
  await page.evaluate(() => oneInch.ui.menu());
  await page.locator('[data-mode="local"]').click();
  assert.equal(await page.locator("[data-character]").count(), 16);
  assert.match(await page.locator(".select-top").innerText(), /16 FIGHTERS/);
  await page.locator('[data-character="bo"]').click();
  await page.keyboard.press("KeyD");
  assert.equal(
    await page.evaluate(() => oneInch.ui.selection.chosen[0]),
    "haku",
  );
  await page.keyboard.press("KeyW");
  assert.equal(
    await page.evaluate(() => oneInch.ui.selection.chosen[0]),
    "botte",
  );
  await page.keyboard.press("KeyJ");
  await page.keyboard.press("KeyK");
  assert.ok(await page.locator("#select-fight").isEnabled());
  await page.setViewportSize({ width: 1440, height: 1600 });
  await page.locator('[data-character="bo"]').click();
  await page.locator('[data-side="1"]').click();
  await page.locator('[data-character="musubi"]').click();
  await page.evaluate(
    () => (document.querySelector("#character-select").scrollTop = 0),
  );
  await page.screenshot({ path: path.join(output, "v37-sixteen-select.png") });
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1440, height: 1100 });
  passed(
    "V3.7 16 distinct cards, 4x4 keyboard wrapping and independent J/K confirmation",
  );
  for (const c of added) {
    await enterMatch(page, "local", [c, "haku"]);
    for (const [id, dir] of Object.entries(directions)) {
      await prepareRoster(page, 40, id === "air");
      await rosterCombo(page, dir);
      await fixedRoster(page, 145);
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
      `V3.7 ${c}: six real J/direction inputs, single damage and full recovery`,
    );
    // Real command first, inspect the actual late active frame with frozen presentation.
    await prepareRoster(page, 190);
    await rosterCombo(
      page,
      directions[c === "botte" ? "straight" : c === "bo" ? "upper" : "counter"],
    );
    await page.evaluate(() => {
      const s = oneInch.arena,
        f = s.combat.fighters[0];
      for (let i = 0; i < 85; i++) {
        if (
          f.state === "attack" &&
          f.frame ===
            oneInch.characters[f.character].moves[f.move].startup +
              oneInch.characters[f.character].moves[f.move].active -
              1
        )
          break;
        s.step();
      }
      s.draw(0);
      oneInch.ui.render(true);
    });
    await page.screenshot({
      path: path.join(output, `v37-${c}-technique.png`),
    });
  }
  for (const [c, id] of throws)
    for (const slot of [0, 1]) {
      await enterMatch(page, "local", slot ? ["iwa", c] : [c, "iwa"]);
      await prepareRoster(page, 39);
      const dir = slot
        ? id === "straight"
          ? "ArrowLeft"
          : "ArrowRight"
        : directions[id];
      await rosterCombo(page, dir, slot ? "KeyK" : "KeyJ");
      await fixedRoster(
        page,
        (await page.evaluate(
          ({ c, id }) => oneInch.characters[c].moves[id].startup,
          { c, id },
        )) + 10,
      );
      assert.equal(
        await page.evaluate(() => !!oneInch.arena.combat.grapple),
        true,
        `${c}/${id}/${slot}`,
      );
      await page.screenshot({
        path: path.join(output, `v37-${c}-${id}-throw-${slot}.png`),
      });
      await fixedRoster(page, 100);
      const result = await page.evaluate(
        ({ c, id, slot }) => {
          const g = oneInch.arena.combat;
          return {
            hp: g.fighters[1 - slot].hp,
            expected:
              g.fighters[1 - slot].maxHp -
              oneInch.characters[c].moves[id].damage,
            grapple: g.grapple,
            bounds: g.fighters.every((f) => f.x >= 35 && f.x <= 605),
          };
        },
        { c, id, slot },
      );
      assert.equal(result.hp, result.expected);
      assert.equal(result.grapple, null);
      assert.ok(result.bounds);
    }
  passed(
    "V3.7 four new throws via J/K in both slots: largest body, source damage and clean release",
  );
  await enterMatch(page, "local", ["bo", "musubi"]);
  for (const gap of [78, 82]) {
    await prepareRoster(page, gap);
    await rosterCombo(page, "KeyD");
    await fixedRoster(page, 32);
    assert.equal(
      await page.evaluate(() => !!oneInch.arena.combat.grapple),
      gap === 78,
    );
  }
  passed(
    "V3.7 real wrestling shot: 78px approach catches, 82px whiffs without vacuum",
  );
  // Both walls, both controls: whiff and react during exposed recovery, defense held throughout.
  for (const [c, id] of throws)
    for (const slot of [0, 1])
      for (const wall of [35, 605]) {
        await enterMatch(page, "local", slot ? ["sumi", c] : [c, "sumi"]);
        await prepareRoster(page, 90);
        await page.evaluate(
          ({ slot, wall }) => {
            const g = oneInch.arena.combat,
              a = g.fighters[slot],
              b = g.fighters[1 - slot];
            a.x = wall;
            b.x = wall + (wall === 35 ? 90 : -90);
            g.face();
          },
          { slot, wall },
        );
        const forward = slot
          ? wall === 35
            ? "ArrowRight"
            : "ArrowLeft"
          : wall === 35
            ? "KeyD"
            : "KeyA";
        const back = slot
          ? wall === 35
            ? "ArrowLeft"
            : "ArrowRight"
          : wall === 35
            ? "KeyA"
            : "KeyD";
        await rosterCombo(
          page,
          id === "straight" ? forward : back,
          slot ? "KeyK" : "KeyJ",
        );
        const frames = await page.evaluate(
          ({ c, id }) =>
            oneInch.characters[c].moves[id].startup +
            oneInch.characters[c].moves[id].active +
            14,
          { c, id },
        );
        await fixedRoster(page, frames + 3);
        await page.keyboard.down(slot ? "KeyI" : "KeyU");
        await rosterCombo(page, null, slot ? "KeyJ" : "KeyK");
        await fixedRoster(page, 12);
        await page.keyboard.up(slot ? "KeyI" : "KeyU");
        assert.ok(
          await page.evaluate((slot) => {
            const a = oneInch.arena.combat.fighters[slot];
            return a.hp < a.maxHp;
          }, slot),
          `${c}/${id}/${slot}/${wall}`,
        );
      }
  passed(
    "V3.7 16 real-input wall whiff punish scenarios, held defense cannot cancel throw recovery",
  );
  for (const c of added) {
    await enterMatch(page, "local", [c, c]);
    await prepareRoster(page, 160);
    const result = await page.evaluate(() => {
      const s = oneInch.arena,
        g = s.combat;
      g.phase = "intro";
      g.intro = 65;
      s.step();
      s.draw(0);
      const opening = s.presentations[0].logicalPose;
      g.phase = "over";
      g.winner = 0;
      s.endFrames = 110;
      s.step();
      s.draw(0);
      const victory = s.presentations[0].logicalPose;
      return {
        opening,
        victory,
        textures: s.sprites.map((p) => p.texture.key),
      };
    });
    assert.notDeepEqual(result.opening, result.victory);
    assert.notEqual(result.textures[0], result.textures[1]);
  }
  passed(
    "V3.7 all eight opening/victory poses and independent mirror palettes",
  );
  await page.evaluate(() => oneInch.ui.menu());
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('[data-mode="local"]').click();
  await page.locator('[data-character="haku"]').click();
  await page.keyboard.press("KeyS");
  assert.equal(
    await page.evaluate(() => oneInch.ui.selection.chosen[0]),
    "iwa",
  );
  await page.locator('[data-character="bo"]').click();
  await page.keyboard.press("KeyJ");
  await page.locator('[data-side="1"]').click();
  await page.locator('[data-character="musubi"]').click();
  await page.keyboard.press("KeyK");
  await page.locator("#select-fight").scrollIntoViewIfNeeded();
  assert.ok(await page.locator("#select-fight").isVisible());
  assert.ok(
    await page.evaluate(
      () =>
        document.querySelector("#character-select").scrollWidth <=
        document.querySelector("#character-select").clientWidth + 1,
    ),
  );
  await page.screenshot({ path: path.join(output, "v37-narrow-select.png") });
  await page.locator("#select-fight").click();
  assert.deepEqual(
    await page.evaluate(() =>
      oneInch.arena.combat.fighters.map((f) => f.character),
    ),
    ["bo", "musubi"],
  );
  await page.setViewportSize({ width: 1440, height: 1100 });
  passed(
    "V3.7 narrow 2-column navigation, all 16 cards and reachable confirmation without overflow",
  );
}
