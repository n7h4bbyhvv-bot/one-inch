import assert from "node:assert/strict";
import path from "node:path";
export async function enterMatch(page, mode, pair = ["haku", "haku"]) {
  await page.evaluate(() => oneInch.ui.menu());
  await page.locator(`[data-mode="${mode}"]`).click();
  await page.locator("#character-select").waitFor({ state: "visible" });
  for (let i = 0; i < 2; i++) {
    await page.locator(`[data-side="${i}"]`).click();
    await page.locator(`[data-character="${pair[i]}"]`).click();
    await page.locator(`[data-ready="${i}"]`).click();
  }
  await page.locator("#select-fight").click();
  await page.locator("#character-select").waitFor({ state: "hidden" });
}
async function fixed(page, n) {
  await page.evaluate((count) => {
    const s = oneInch.arena;
    for (let i = 0; i < count; i++) s.step();
    s.draw(0);
    oneInch.ui.render(true);
  }, n);
}
async function prepare(page, gap = 40, air = false) {
  await page.evaluate(
    ({ gap, air }) => {
      const s = oneInch.arena;
      s.setPaused(true, true);
      s.combat.reset();
      s.combat.phase = "fight";
      s.mode = "local";
      s.menu = false;
      s.endFrames = 0;
      s.particles = [];
      s.impact = 0;
      s.debug = false;
      s.combat.fighters[0].x = 300 - gap / 2;
      s.combat.fighters[1].x = 300 + gap / 2;
      if (air) {
        s.combat.fighters[0].y = -45;
        s.combat.fighters[0].state = "jump";
      }
      s.presentations.forEach((p, i) => p.reset(s.combat.fighters[i]));
      oneInch.ui.render(true);
    },
    { gap, air },
  );
}
async function combo(page, direction, key = "KeyJ") {
  if (direction) await page.keyboard.down(direction);
  await page.keyboard.press(key);
  if (direction) await page.keyboard.up(direction);
}
export async function verifyRoster(page, output, passed) {
  await page.getByRole("button", { name: "本地双人" }).click();
  assert.equal(await page.evaluate(() => oneInch.arena.menu), true);
  assert.equal(await page.locator("#select-fight").isDisabled(), true);
  await page.locator('[data-character="iwa"]').click();
  await page.locator('[data-ready="0"]').click();
  assert.equal(await page.locator("#select-fight").isDisabled(), true);
  await page.locator('[data-side="1"]').click();
  await page.locator('[data-character="sumi"]').click();
  await page.locator('[data-ready="1"]').click();
  assert.equal(await page.locator("#select-fight").isEnabled(), true);
  assert.match(await page.locator("#select-detail-0").innerText(), /踏步推掌/);
  assert.match(await page.locator("#select-detail-1").innerText(), /撤步抄钩/);
  const portraits = await page.locator("[data-portrait]").evaluateAll((nodes) =>
    nodes.map((c) => {
      const bytes = c
        .getContext("2d")
        .getImageData(0, 0, c.width, c.height).data;
      let hash = 0,
        opaque = 0,
        gray = true;
      for (let n = 0; n < bytes.length; n += 4) {
        hash = (hash * 31 + bytes[n] + bytes[n + 3]) >>> 0;
        if (bytes[n + 3]) {
          opaque++;
          gray &&= bytes[n] === bytes[n + 1] && bytes[n] === bytes[n + 2];
        }
      }
      return { hash, opaque, gray };
    }),
  );
  assert.equal(new Set(portraits.map((p) => p.hash)).size, 16);
  assert.ok(portraits.every((p) => p.opaque > 1000 && p.gray));
  await page.screenshot({
    path: path.join(output, "character-select.png"),
    fullPage: false,
  });
  await page.locator("#select-fight").click();
  assert.deepEqual(
    await page.evaluate(() =>
      oneInch.arena.combat.fighters.map((f) => f.character),
    ),
    ["iwa", "sumi"],
  );
  assert.match(await page.locator("#name-0").innerText(), /岩/);
  assert.match(await page.locator("#name-1").innerText(), /墨/);
  await page.waitForFunction(() => oneInch.arena.combat.phase === "fight");
  await page
    .locator("#arena")
    .screenshot({ path: path.join(output, "iwa-vs-sumi.png") });
  passed(
    "character select gates combat, compares six moves and displays eight original grayscale portraits",
  );
  const directions = [null, "KeyD", "KeyW", "KeyS", "KeyA", null];
  const ids = ["jab", "straight", "upper", "sweep", "counter", "air"];
  const expected = await page.evaluate(() =>
    Object.fromEntries(
      ["haku", "sumi", "iwa"].map((c) => [
        c,
        Object.values(oneInch.characters[c].moves).map((m) => m.damage),
      ]),
    ),
  );
  const stats = [];
  for (const character of ["haku", "sumi", "iwa"]) {
    await enterMatch(page, "local", [character, "haku"]);
    await page.waitForFunction(() => oneInch.arena.combat.phase === "fight");
    for (let n = 0; n < ids.length; n++) {
      await prepare(page, 40, ids[n] === "air");
      await combo(page, directions[n]);
      await fixed(page, 115);
      const actual = await page.evaluate(() => ({
        hp: oneInch.arena.combat.fighters[1].hp,
        move: oneInch.arena.combat.fighters[0].lastMove,
      }));
      assert.equal(actual.move, ids[n]);
      assert.equal(
        actual.hp,
        1000 - expected[character][n],
        `${character}/${ids[n]}`,
      );
    }
    await prepare(page, 200);
    const x = await page.evaluate(() => oneInch.arena.combat.fighters[0].x);
    await page.keyboard.down("KeyD");
    await fixed(page, 10);
    await page.keyboard.up("KeyD");
    const measured = await page.evaluate(
      (initial) => ({
        dx: oneInch.arena.combat.fighters[0].x - initial,
        speed:
          oneInch.characters[oneInch.arena.combat.fighters[0].character].speed,
      }),
      x,
    );
    assert.ok(Math.abs(measured.dx - measured.speed * 10) < 1e-6);
    stats.push(
      await page.evaluate(() => {
        const c =
          oneInch.characters[oneInch.arena.combat.fighters[0].character];
        return [
          c.moves.jab.startup,
          c.moves.jab.damage,
          c.moves.straight.reach,
        ];
      }),
    );
    passed(
      `${character}: six real keyboard commands use character damage, matching movement speed`,
    );
  }
  assert.equal(new Set(stats.map((v) => v.join("/"))).size, 3);
  await enterMatch(page, "local", ["sumi", "iwa"]);
  await page.waitForFunction(() => oneInch.arena.combat.phase === "fight");
  await prepare(page, 150);
  await combo(page, "KeyA");
  await page.evaluate(() => {
    const s = oneInch.arena;
    for (let n = 0; n < 40; n++) {
      s.step();
      if (
        s.combat.fighters[0].move === "counter" &&
        s.combat.fighters[0].frame === 20
      )
        break;
    }
    s.draw(0);
  });
  const backfist = await page.evaluate(
    () => oneInch.arena.presentations[0].logicalPose,
  );
  assert.deepEqual(
    backfist.hand,
    await page.evaluate(() =>
      oneInch.characters.sumi.moves.counter.path.at(-1),
    ),
  );
  assert.equal(backfist.foot[1], 0);
  await page
    .locator("#arena")
    .screenshot({ path: path.join(output, "sumi-check-hook.png") });
  passed(
    "SUMI back command renders a retreating check hook instead of the universal long kick",
  );
  await enterMatch(page, "local", ["iwa", "haku"]);
  await page.waitForFunction(() => oneInch.arena.combat.phase === "fight");
  await prepare(page, 150);
  await combo(page, "KeyD");
  await page.evaluate(() => {
    const s = oneInch.arena;
    for (let n = 0; n < 40; n++) {
      s.step();
      if (
        s.combat.fighters[0].move === "straight" &&
        s.combat.fighters[0].frame ===
          oneInch.characters.iwa.moves.straight.startup + 2
      )
        break;
    }
    s.draw(0);
  });
  const palm = await page.evaluate(
    () => oneInch.arena.presentations[0].logicalPose,
  );
  assert.equal(palm.palm, 1);
  assert.deepEqual(palm.hand, [84, -61]);
  await page
    .locator("#arena")
    .screenshot({ path: path.join(output, "iwa-push.png") });
  passed(
    "IWA forward command uses a sumo long palm thrust with matching open-hand contact",
  );
  await enterMatch(page, "local", ["iwa", "iwa"]);
  await page.waitForFunction(() => oneInch.arena.combat.phase === "fight");
  await prepare(page, 38);
  await fixed(page, 1);
  const mirror = await page.evaluate(() => {
    const s = oneInch.arena;
    s.draw(0);
    return s.sprites.map((sprite) => {
      const c = s.textures.get(sprite.texture.key).getSourceImage(),
        data = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let hash = 0;
      for (let n = 0; n < data.length; n += 4)
        hash = (hash * 31 + data[n] + data[n + 3]) >>> 0;
      return { hash, origin: sprite.originX };
    });
  });
  assert.notEqual(mirror[0].hash, mirror[1].hash);
  assert.equal(mirror[0].origin, 0.5);
  assert.equal(mirror[1].origin, 0.5);
  await page
    .locator("#arena")
    .screenshot({ path: path.join(output, "mirror-match.png") });
  await page.evaluate(
    () =>
      (oneInch.arena.combat.fighters[1].hp =
        oneInch.characters.iwa.moves.jab.damage),
  );
  await page.keyboard.press("KeyJ");
  await fixed(page, 25);
  assert.equal(await page.evaluate(() => oneInch.arena.combat.phase), "over");
  await fixed(page, 100);
  assert.match(await page.locator("#victory-name").innerText(), /岩/);
  await page
    .locator("#arena")
    .screenshot({ path: path.join(output, "iwa-victory.png") });
  await page.keyboard.press("Enter");
  assert.deepEqual(
    await page.evaluate(() =>
      oneInch.arena.combat.fighters.map((f) => [f.character, f.hp]),
    ),
    [
      ["iwa", 1120],
      ["iwa", 1120],
    ],
  );
  passed(
    "mirror match has alternate costumes with equal rules, selected names and preserved roster next round",
  );
  await page.evaluate(() => oneInch.ui.menu());
  await page.locator('[data-mode="local"]').click();
  await page.locator('[data-character="sumi"]').click();
  await page.keyboard.press("Escape");
  assert.equal(await page.evaluate(() => oneInch.arena.menu), true);
  assert.equal(await page.locator("#character-select").isVisible(), false);
  passed(
    "Escape cancels selection and returns to menu without starting combat",
  );
  await page.locator('[data-mode="cpu"]').click();
  for (let i = 0; i < 2; i++) {
    await page.locator(`[data-side="${i}"]`).click();
    await page.locator('[data-character="haku"]').click();
  }
  await page.locator('[data-side="0"]').click();
  await page.locator('[data-character="haku"]').focus();
  await page.keyboard.press("Space");
  assert.equal(
    await page.evaluate(() => oneInch.ui.selection.chosen[0]),
    "haku",
  );
  await page.keyboard.press("Tab");
  assert.equal(
    await page.evaluate(
      () => document.activeElement.closest("#character-select") !== null,
    ),
    true,
  );
  await page.keyboard.press("KeyD");
  await page.keyboard.press("KeyJ");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("KeyK");
  assert.deepEqual(await page.evaluate(() => oneInch.ui.selection.chosen), [
    "sumi",
    "iwa",
  ]);
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => oneInch.arena.combat.phase === "fight");
  assert.deepEqual(
    await page.evaluate(() =>
      oneInch.arena.combat.fighters.map((f) => f.character),
    ),
    ["sumi", "iwa"],
  );
  await page.waitForFunction(
    () => oneInch.arena.combat.fighters[1].lastMove !== null,
  );
  assert.equal(await page.evaluate(() => oneInch.arena.mode), "cpu");
  passed(
    "keyboard selection, Tab/Space accessibility and Enter start work with the selected AI opponent",
  );
  await enterMatch(page, "practice", ["iwa", "sumi"]);
  await page.waitForFunction(() => oneInch.arena.combat.phase === "fight");
  assert.equal(await page.locator("#timer").innerText(), "∞");
  await page.keyboard.press("F2");
  await page.locator("#tune-player").selectOption("1");
  await page.locator("#move-select").selectOption("jab");
  assert.equal(await page.locator('[data-param="damage"]').inputValue(), "30");
  await page.locator('[data-param="damage"]').fill("31");
  await page.locator('[data-param="damage"]').dispatchEvent("change");
  assert.deepEqual(
    await page.evaluate(() => [
      oneInch.characters.iwa.moves.jab.damage,
      oneInch.characters.sumi.moves.jab.damage,
      oneInch.characters.haku.moves.jab.damage,
    ]),
    [48, 31, 33],
  );
  await page.locator('[data-param="damage"]').fill("30");
  await page.locator('[data-param="damage"]').dispatchEvent("change");
  await page.locator("#tune-player").selectOption("0");
  await page.keyboard.press("F2");
  passed(
    "practice selects its dummy and tuning changes only the targeted character",
  );
  await page.evaluate(() => oneInch.ui.menu());
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('[data-mode="local"]').click();
  const bounds = await page.locator("#character-select").evaluate((d) => ({
    scroll: d.scrollWidth,
    width: d.clientWidth,
    body: document.documentElement.scrollWidth,
    viewport: innerWidth,
  }));
  assert.ok(bounds.scroll <= bounds.width && bounds.body <= bounds.viewport);
  await page.screenshot({
    path: path.join(output, "select-mobile-top.png"),
    fullPage: false,
  });
  for (let i = 0; i < 2; i++) await page.locator(`[data-ready="${i}"]`).click();
  await page.locator("#select-fight").scrollIntoViewIfNeeded();
  await page.screenshot({
    path: path.join(output, "select-mobile-bottom.png"),
    fullPage: false,
  });
  await page.locator("#select-fight").click();
  assert.equal(await page.evaluate(() => oneInch.arena.menu), false);
  passed(
    "390px selection scrolls vertically with no horizontal overflow and reachable start button",
  );
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.evaluate(() => oneInch.ui.menu());
}

export { fixed as fixedRoster, prepare as prepareRoster, combo as rosterCombo };
