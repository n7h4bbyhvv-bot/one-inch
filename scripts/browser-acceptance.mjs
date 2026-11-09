import { verifyV36 } from "./v36-acceptance.mjs";
import { verifyV37 } from "./v37-acceptance.mjs";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { enterMatch, verifyRoster } from "./roster-acceptance.mjs";
import { verifyExpansion } from "./expansion-acceptance.mjs";
import { verifyStyles } from "./style-acceptance.mjs";
const url = process.env.ONE_INCH_URL ?? "http://localhost:5173/";
const output = process.env.QA_OUTPUT ?? path.join(tmpdir(), "one-inch-v5.0-full-qa");
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL ?? "chrome",
  headless: process.env.HEADED !== "1",
});
const page = await browser.newPage({
  viewport: { width: 1440, height: 1100 },
  deviceScaleFactor: 1,
});
const errors = [],
  checks = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
const passed = (name) => {
  checks.push(name);
  console.log("PASS", name);
};
async function prepare(gap = 40, swapped = false) {
  await page.evaluate(
    ({ gap, swapped }) => {
      document.activeElement instanceof HTMLElement &&
        document.activeElement.blur();
      const s = oneInch.arena;
      s.setPaused(true);
      s.combat.reset();
      s.combat.phase = "fight";
      s.mode = "local";
      s.menu = false;
      s.particles = [];
      s.endFrames = 0;
      s.combat.fighters[0].x = 300 + ((swapped ? 1 : -1) * gap) / 2;
      s.combat.fighters[1].x = 300 + ((swapped ? -1 : 1) * gap) / 2;
      s.combat.face();
      s.setPaused(false);
      oneInch.ui.render(true);
    },
    { gap, swapped },
  );
}
async function combo(direction, key = "KeyJ") {
  if (direction) await page.keyboard.down(direction);
  await page.keyboard.press(key);
  if (direction) await page.keyboard.up(direction);
}
async function fixedSteps(count) {
  await page.evaluate((n) => {
    const s = oneInch.arena;
    for (let i = 0; i < n; i++) s.step();
    s.draw(0);
    oneInch.ui.render(true);
  }, count);
}
try {
  await page.addInitScript(() => {
    if (!localStorage.getItem("one-inch-v1.2-bindings"))
      localStorage.setItem(
        "one-inch-v1.1-bindings",
        JSON.stringify([
          {
            up: "KeyW",
            left: "KeyA",
            down: "KeyS",
            right: "KeyD",
            attack: "KeyJ",
          },
          {
            up: "ArrowUp",
            left: "ArrowLeft",
            down: "ArrowDown",
            right: "ArrowRight",
            attack: "KeyK",
          },
        ]),
      );
  });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.oneInch?.arena.sprites.length === 2);
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.title(), "寸｜ONE INCH");
  assert.ok((await page.locator("body").innerText()).includes("对练难度"));
  passed("identity, full menu, local assets");
  const migrated = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("one-inch-v1.2-bindings")),
  );
  assert.deepEqual(
    migrated.map((b) => [b.attack, b.defend]),
    [
      ["KeyJ", "KeyU"],
      ["KeyK", "KeyI"],
    ],
  );
  passed("V1.1 bindings migrate to U/I defense without changing J/K attacks");
  await page.screenshot({
    path: path.join(output, "menu.png"),
    fullPage: true,
  });
  await verifyRoster(page, output, passed);
  await verifyStyles(page, output, passed);
  await verifyExpansion(page, output, passed);
  await verifyV36(page, output, passed);
  await verifyV37(page, output, passed);
  await enterMatch(page, "local");
  await page.waitForFunction(() => oneInch.arena.combat.phase === "intro");
  await combo("KeyD");
  await page.keyboard.press("KeyK");
  await page.waitForFunction(() => oneInch.arena.combat.intro <= 60);
  const opening = await page.evaluate(() => {
    const s = oneInch.arena;
    s.setPaused(true, true);
    return {
      tick: s.combat.tick,
      time: s.combat.time,
      fighters: s.combat.fighters.map((f) => ({
        x: f.x,
        hp: f.hp,
        move: f.move,
      })),
      poses: s.presentations.map((p) => p.logicalPose),
    };
  });
  assert.deepEqual(opening.fighters, [
    { x: 245, hp: 1000, move: null },
    { x: 395, hp: 1000, move: null },
  ]);
  assert.equal(opening.time, 5400);
  assert.deepEqual(opening.poses[0], opening.poses[1]);
  await page.waitForTimeout(120);
  assert.equal(
    await page.evaluate(() => oneInch.arena.combat.tick),
    opening.tick,
  );
  assert.deepEqual(
    await page.evaluate(() =>
      oneInch.arena.presentations.map((p) => p.logicalPose),
    ),
    opening.poses,
  );
  await page.screenshot({
    path: path.join(output, "opening.png"),
    fullPage: true,
  });
  await page.evaluate(() => oneInch.arena.setPaused(false));
  await page.waitForFunction(() => oneInch.arena.combat.phase === "fight");
  assert.ok(
    await page.evaluate(() =>
      oneInch.arena.combat.fighters.every((f) => !f.move && !f.buffer),
    ),
  );
  passed(
    "mirrored opening poses / no intro damage or movement / pause freeze / no queued attacks",
  );
  assert.deepEqual(
    await page.evaluate(() => [
      oneInch.game.canvas.width,
      oneInch.game.canvas.height,
    ]),
    [384, 216],
  );
  assert.equal(
    await page.evaluate(() => oneInch.game.canvas.clientWidth / 384),
    3,
  );
  assert.deepEqual(
    await page.evaluate(() => oneInch.arena.sprites.map((s) => s.originX)),
    [0.5, 0.5],
  );
  passed("384x216 / integer 3x / centered mirror anchors");
  const moves = [
    [null, "jab", 33],
    ["KeyD", "straight", 72],
    ["KeyW", "upper", 108],
    ["KeyS", "sweep", 62],
    ["KeyA", "counter", 96],
  ];
  for (const [direction, id, damage] of moves) {
    await prepare(38);
    await combo(direction);
    await page.waitForFunction(
      (m) => oneInch.arena.combat.fighters[0].lastMove === m,
      id,
    );
    await page.waitForFunction(
      () => oneInch.arena.combat.fighters[1].hp < 1000,
    );
    assert.equal(
      await page.evaluate(() => oneInch.arena.combat.fighters[1].hp),
      1000 - damage,
    );
    passed("P1 command + contact " + id);
  }
  const p2moves = [
    [null, "jab"],
    ["ArrowLeft", "straight"],
    ["ArrowUp", "upper"],
    ["ArrowDown", "sweep"],
    ["ArrowRight", "counter"],
  ];
  for (const [direction, id] of p2moves) {
    await prepare(38);
    await combo(direction, "KeyK");
    await page.waitForFunction(
      (m) => oneInch.arena.combat.fighters[1].lastMove === m,
      id,
    );
    await page.waitForFunction(
      () => oneInch.arena.combat.fighters[0].hp < 1000,
    );
    passed("P2 command + K " + id);
  }
  for (const swapped of [false, true])
    for (const player of [0, 1]) {
      await prepare(106, swapped);
      const facing = await page.evaluate(
        (i) => oneInch.arena.combat.fighters[i].facing,
        player,
      );
      const direction = player
        ? facing > 0
          ? "ArrowLeft"
          : "ArrowRight"
        : facing > 0
          ? "KeyA"
          : "KeyD";
      await combo(direction, player ? "KeyK" : "KeyJ");
      await page.waitForFunction(
        (i) => oneInch.arena.combat.fighters[1 - i].hp === 904,
        player,
      );
      assert.equal(
        await page.evaluate(
          (i) => oneInch.arena.combat.fighters[i].lastMove,
          player,
        ),
        "counter",
      );
    }
  passed(
    "balanced turning kick reaches 106px for both players and swapped sides",
  );
  for (const low of [false, true]) {
    await prepare(106);
    await page.keyboard.down("KeyI");
    if (low) await page.keyboard.down("ArrowDown");
    await combo("KeyA");
    await page.waitForFunction(() =>
      oneInch.arena.combat.history.some(
        (h) => h.includes("转身后蹬") && h.includes("格挡"),
      ),
    );
    assert.equal(
      await page.evaluate(() => oneInch.arena.combat.fighters[1].hp),
      1000,
    );
    await page.keyboard.up("KeyI");
    if (low) await page.keyboard.up("ArrowDown");
  }
  passed(
    "turning back kick supports stationary standing and crouching defense",
  );
  await prepare(180);
  await page.evaluate(() => {
    oneInch.arena.setPaused(true, true);
    oneInch.arena.debug = true;
  });
  await combo("KeyA");
  const kickPixels = await page.evaluate(() => {
    const s = oneInch.arena,
      f = s.combat.fighters[0];
    for (let n = 0; n < 40; n++) {
      s.step();
      if (f.move === "counter" && f.frame === 27) break;
    }
    const p = s.presentations[0].logicalPose;
    s.draw(0);
    const image = s.textures.get(s.sprites[0].texture.key).getSourceImage(),
      c = image.getContext("2d");
    const edge = c.getImageData(image.width - 1, 0, 1, image.height).data;
    const footX = image.width / 2 + p.foot[0],
      footY = 160 + p.foot[1];
    return {
      turn: p.turn,
      foot: p.foot,
      hand: p.hand,
      facing: f.facing,
      clipped: [...edge].some((v, i) => i % 4 === 3 && v > 0),
      footAlpha: c.getImageData(footX, footY - 3, 1, 1).data[3],
    };
  });
  assert.equal(kickPixels.turn, 1);
  assert.deepEqual(kickPixels.foot, [93, -49]);
  assert.ok(kickPixels.hand[0] < 35);
  assert.equal(kickPixels.facing, 1);
  assert.equal(kickPixels.clipped, false);
  assert.equal(kickPixels.footAlpha, 255);
  await page
    .locator("#arena")
    .screenshot({ path: path.join(output, "turning-back-kick.png") });
  await page.evaluate(() => (oneInch.arena.debug = false));
  passed(
    "back-facing body and extended heel match collision without clipping or changing facing",
  );
  for (const swapped of [false, true]) {
    await prepare(120, swapped);
    await page.evaluate(() => oneInch.arena.setPaused(true, true));
    await combo(swapped ? "KeyD" : "KeyA");
    await fixedSteps(100);
    assert.deepEqual(
      await page.evaluate(() => oneInch.arena.combat.fighters.map((f) => f.hp)),
      [1000, 1000],
    );
    assert.equal(
      await page.evaluate(() => oneInch.arena.combat.fighters[0].result),
      "whiff",
    );
  }
  passed("old 120px kick range now whiffs on both sides");
  await prepare(60);
  await page.evaluate(() => oneInch.arena.setPaused(true, true));
  await combo("KeyA");
  await fixedSteps(10);
  await combo("ArrowLeft", "KeyK");
  await fixedSteps(13);
  assert.ok(
    await page.evaluate(() => oneInch.arena.combat.fighters[0].hp < 1000),
  );
  assert.equal(
    await page.evaluate(() => oneInch.arena.combat.fighters[1].hp),
    1000,
  );
  passed("real keyboard straight interrupts the readable turning startup");
  await prepare(120);
  await page.evaluate(() => oneInch.arena.setPaused(true, true));
  await combo("KeyA");
  await fixedSteps(29);
  await page.keyboard.down("ArrowLeft");
  await fixedSteps(18);
  await page.keyboard.down("KeyU");
  await combo("ArrowLeft", "KeyK");
  await fixedSteps(17);
  await page.keyboard.up("KeyU");
  assert.equal(
    await page.evaluate(() => oneInch.arena.combat.fighters[0].hp),
    928,
  );
  assert.equal(
    await page.evaluate(() => oneInch.arena.combat.fighters[1].hp),
    1000,
  );
  await page
    .locator("#arena")
    .screenshot({ path: path.join(output, "whiff-punish.png") });
  passed(
    "real keyboard advance and straight punish whiffed kick despite held guard",
  );
  await prepare(88);
  await page.evaluate(() => oneInch.arena.setPaused(true, true));
  await page.keyboard.down("KeyI");
  await combo("KeyA");
  await page.evaluate(() => {
    const s = oneInch.arena;
    for (let n = 0; n < 45 && !s.combat.history.length; n++) s.step();
    for (
      let n = 0;
      n < 25 &&
      (s.combat.hitstop > 0 || s.combat.fighters[1].state === "blockstun");
      n++
    )
      s.step();
  });
  assert.ok(
    await page.evaluate(() =>
      oneInch.arena.combat.history.some((h) => h.includes("格挡")),
    ),
  );
  await page.keyboard.up("KeyI");
  await page.keyboard.down("ArrowLeft");
  await fixedSteps(14);
  await page.keyboard.down("KeyU");
  await combo("ArrowLeft", "KeyK");
  await fixedSteps(17);
  await page.keyboard.up("KeyU");
  assert.equal(
    await page.evaluate(() => oneInch.arena.combat.fighters[0].hp),
    928,
  );
  assert.equal(
    await page.evaluate(() => oneInch.arena.combat.fighters[1].hp),
    1000,
  );
  await page
    .locator("#arena")
    .screenshot({ path: path.join(output, "block-punish.png") });
  passed(
    "real keyboard guard then advance and straight punish blocked kick recovery",
  );
  await prepare(38, true);
  await combo("KeyA");
  await page.waitForFunction(
    () => oneInch.arena.combat.fighters[0].lastMove === "straight",
  );
  await page.waitForFunction(() => oneInch.arena.combat.fighters[1].hp === 928);
  passed("side swap relative forward + precise contact");
  for (const [low, id, shouldBlock] of [
    [false, "straight", true],
    [false, "sweep", false],
    [true, "sweep", true],
    [true, "upper", true],
  ]) {
    await prepare(32);
    await page.keyboard.down("ArrowRight");
    if (low) await page.keyboard.down("ArrowDown");
    await combo(id === "sweep" ? "KeyS" : id === "upper" ? "KeyW" : "KeyD");
    await page.waitForFunction(() => oneInch.arena.combat.history.length > 0);
    assert.equal(
      await page.evaluate(() => oneInch.arena.combat.fighters[1].hp === 1000),
      shouldBlock,
    );
    await page.keyboard.up("ArrowRight");
    if (low) await page.keyboard.up("ArrowDown");
    passed(`guard ${low ? "crouch" : "stand"} vs ${id}`);
  }
  for (const player of [0, 1]) {
    await prepare(40);
    const guard = player ? "KeyI" : "KeyU",
      down = player ? "ArrowDown" : "KeyS";
    const position = await page.evaluate(
      (i) => oneInch.arena.combat.fighters[i].x,
      player,
    );
    await page.keyboard.down(guard);
    await page.waitForFunction(
      (i) => oneInch.arena.combat.fighters[i].state === "guard",
      player,
    );
    assert.equal(
      await page.evaluate((i) => oneInch.arena.combat.fighters[i].x, player),
      position,
    );
    await combo(null, player ? "KeyJ" : "KeyK");
    await page.waitForFunction(() => oneInch.arena.combat.history.length > 0);
    assert.equal(
      await page.evaluate((i) => oneInch.arena.combat.fighters[i].hp, player),
      1000,
    );
    await page.keyboard.up(guard);
    passed(`P${player + 1} independent stationary defense blocks punch`);
    await prepare(40);
    await page.keyboard.down(guard);
    await page.keyboard.down(down);
    await page.waitForFunction(
      (i) => oneInch.arena.combat.fighters[i].guardLow,
      player,
    );
    await combo(player ? "KeyS" : "ArrowDown", player ? "KeyJ" : "KeyK");
    await page.waitForFunction(() => oneInch.arena.combat.history.length > 0);
    assert.equal(
      await page.evaluate((i) => oneInch.arena.combat.fighters[i].hp, player),
      1000,
    );
    await page.keyboard.up(guard);
    await page.keyboard.up(down);
    passed(`P${player + 1} down plus defense blocks sweep`);
  }
  for (const player of [0, 1]) {
    await prepare(150);
    const jump = player ? "ArrowUp" : "KeyW",
      attack = player ? "KeyK" : "KeyJ";
    await page.keyboard.press(jump);
    await page.waitForFunction(
      (i) => oneInch.arena.combat.fighters[i].y < -30,
      player,
    );
    await page.keyboard.press(attack);
    await page.waitForFunction(
      (i) => oneInch.arena.combat.fighters[i].lastMove === "air",
      player,
    );
    if (!player) {
      await page.evaluate(() => {
        oneInch.arena.setPaused(true, true);
        oneInch.ui.render(true);
      });
      await page.screenshot({
        path: path.join(output, "jump.png"),
        fullPage: true,
      });
      await page.evaluate(() => oneInch.arena.setPaused(false));
    }
    await page.waitForFunction(
      (i) => oneInch.arena.combat.fighters[i].y === 0,
      player,
    );
    passed(`P${player + 1} jump / air strike / land`);
  }
  await prepare(60);
  await page.keyboard.down("KeyD");
  await page.keyboard.down("ArrowLeft");
  await page.waitForFunction(
    () =>
      Math.abs(
        oneInch.arena.combat.fighters[0].x - oneInch.arena.combat.fighters[1].x,
      ) <= 30.001,
  );
  await page.keyboard.up("KeyD");
  await page.keyboard.up("ArrowLeft");
  passed("both players move simultaneously / body collision");
  await prepare(60);
  for (const key of ["KeyA", "KeyS", "ArrowRight", "ArrowDown"])
    await page.keyboard.down(key);
  await page.waitForFunction(() =>
    oneInch.arena.combat.fighters.every(
      (f) => f.state === "guard" && f.guardLow,
    ),
  );
  for (const key of ["KeyA", "KeyS", "ArrowRight", "ArrowDown"])
    await page.keyboard.up(key);
  passed("both players hold crouch guard simultaneously");
  await prepare(60);
  await page.keyboard.down("KeyW");
  await page.keyboard.down("ArrowUp");
  await page.waitForFunction(() =>
    oneInch.arena.combat.fighters.every((f) => f.y < -20),
  );
  await page.keyboard.up("KeyW");
  await page.keyboard.up("ArrowUp");
  await page.waitForFunction(() =>
    oneInch.arena.combat.fighters.every((f) => f.y === 0),
  );
  passed("simultaneous independent jumps and landing");
  await prepare(32);
  await page.evaluate(() => {
    const s = oneInch.arena;
    s.combat.fighters[1].y = -70;
    s.combat.fighters[1].state = "jump";
  });
  await combo("KeyW");
  await page.waitForFunction(() => oneInch.arena.combat.fighters[1].hp === 892);
  passed("anti-air uppercut and launch");
  await prepare(38);
  await page.evaluate(() => {
    for (const code of ["KeyJ", "KeyK"])
      document.body.dispatchEvent(
        new KeyboardEvent("keydown", { code, bubbles: true }),
      );
    for (const code of ["KeyJ", "KeyK"])
      document.body.dispatchEvent(
        new KeyboardEvent("keyup", { code, bubbles: true }),
      );
  });
  await page.waitForFunction(() =>
    oneInch.arena.combat.fighters.every((f) => f.hp === 967),
  );
  passed("same-tick trade");
  const tradeVelocity = await page.evaluate(() =>
    oneInch.arena.combat.fighters.map((f) => f.vx),
  );
  assert.ok(Math.abs(tradeVelocity[0] + tradeVelocity[1]) < 1e-8);
  passed("same-tick trade recoil is symmetric for both players");
  await page.keyboard.press("Escape");
  await page.locator("#pause-overlay").waitFor({ state: "visible" });
  const t = await page.evaluate(() => oneInch.arena.combat.tick);
  await page.waitForTimeout(100);
  assert.equal(await page.evaluate(() => oneInch.arena.combat.tick), t);
  await page.getByRole("button", { name: "继续对战" }).click();
  passed("pause freezes combat, resume");
  await page.keyboard.press("F2");
  await page.keyboard.press("KeyH");
  await page.keyboard.press("F3");
  assert.equal(await page.locator("#pause-overlay").isVisible(), false);
  const step = await page.evaluate(() => oneInch.arena.combat.tick);
  await page.keyboard.press("F3");
  assert.equal(await page.evaluate(() => oneInch.arena.combat.tick), step + 1);
  passed("frame step + hitboxes + unobscured debug");
  await page.locator("#move-select").selectOption("jab");
  await page.locator('[data-param="startup"]').fill("12");
  await page.locator('[data-param="startup"]').dispatchEvent("change");
  const kickAlpha = await page.evaluate(() => {
    const image = oneInch.game.textures
      .get("fighter-0-jab-12")
      .getSourceImage();
    return image.getContext("2d").getImageData(image.width / 2 + 48, 92, 1, 1)
      .data[3];
  });
  assert.equal(kickAlpha, 255);
  assert.equal(await page.evaluate(() => oneInch.arena.inspecting), true);
  await page.locator('[data-param="startup"]').fill("5");
  await page.locator('[data-param="startup"]').dispatchEvent("change");
  passed("startup tuning rebuilds pixel animation and resets into inspection");
  await page.locator('[data-param="reach"]').fill("65");
  await page.locator('[data-param="reach"]').dispatchEvent("change");
  await prepare(75);
  await combo(null);
  await page.waitForFunction(() => oneInch.arena.combat.fighters[1].hp === 967);
  await page.locator('[data-param="reach"]').fill("55");
  await page.locator('[data-param="reach"]').dispatchEvent("change");
  passed("reach tuning changes real trajectory and matching sprite data");
  await page.getByRole("button", { name: "键位设置", exact: true }).click();
  await page.locator('[data-bind="0:attack"]').click();
  await page.keyboard.press("KeyK");
  assert.match(await page.locator("#binding-message").innerText(), /冲突/);
  await page.keyboard.press("KeyG");
  assert.equal(await page.locator('[data-bind="0:attack"]').innerText(), "G");
  await page.getByRole("button", { name: "关闭键位设置" }).click();
  await prepare(38);
  await page.keyboard.press("KeyG");
  await page.waitForFunction(() => oneInch.arena.combat.fighters[1].hp === 967);
  passed("duplicate binding rejected, new attack binding works");
  await page.getByRole("button", { name: "键位设置", exact: true }).click();
  await page.getByRole("button", { name: "恢复默认" }).click();
  await page.keyboard.press("Escape");
  await page.locator("#settings-dialog").waitFor({ state: "hidden" });
  passed("settings Escape and default restore");
  await page.getByRole("button", { name: "键位设置", exact: true }).click();
  await page.locator('[data-bind="0:defend"]').click();
  await page.keyboard.press("KeyK");
  assert.match(await page.locator("#binding-message").innerText(), /冲突/);
  await page.keyboard.press("KeyO");
  await page.getByRole("button", { name: "关闭键位设置" }).click();
  await prepare(40);
  await page.keyboard.down("KeyO");
  await page.waitForFunction(
    () => oneInch.arena.combat.fighters[0].state === "guard",
  );
  await page.keyboard.up("KeyO");
  await page.waitForFunction(
    () => oneInch.arena.combat.fighters[0].state === "idle",
  );
  await page.getByRole("button", { name: "键位设置", exact: true }).click();
  await page.getByRole("button", { name: "恢复默认" }).click();
  await page.keyboard.press("Escape");
  passed(
    "defense rebind validates conflicts, works while held and releases immediately",
  );
  await page.evaluate(() => (oneInch.ui.wins = [0, 0]));
  for (let r = 1; r <= 2; r++) {
    await prepare(38);
    await page.evaluate((round) => {
      oneInch.arena.combat.round = round;
      oneInch.arena.combat.fighters[1].hp = 33;
    }, r);
    await combo(null);
    if (r === 1) {
      await page.waitForFunction(() => oneInch.arena.combat.phase === "over");
      const celebration = await page.evaluate(() => {
        const s = oneInch.arena;
        s.setPaused(true, true);
        const battle = JSON.stringify(s.combat.fighters),
          time = s.combat.time;
        while (s.endFrames < 98) s.step();
        oneInch.ui.render(true);
        s.draw(0);
        return {
          hand: s.presentations[0].logicalPose.hand,
          loser: s.combat.fighters[1].state,
          unchanged:
            battle === JSON.stringify(s.combat.fighters) &&
            time === s.combat.time,
          poses: s.presentations.map((p) => p.logicalPose),
        };
      });
      assert.ok(celebration.hand[1] < -110);
      assert.equal(celebration.loser, "ko");
      assert.equal(celebration.unchanged, true);
      assert.equal(await page.locator("#victory-call").isVisible(), true);
      assert.equal(await page.locator("#result-overlay").isVisible(), false);
      await page.waitForTimeout(100);
      assert.deepEqual(
        await page.evaluate(() =>
          oneInch.arena.presentations.map((p) => p.logicalPose),
        ),
        celebration.poses,
      );
      await page
        .locator("#arena")
        .screenshot({ path: path.join(output, "victory-haku.png") });
      await page.evaluate(() => oneInch.arena.setPaused(false));
      passed(
        "HAKU victory after finishing strike / loser stays down / paused ceremony / no battle mutation",
      );
    }
    await page.locator("#result-overlay").waitFor({ state: "visible" });
    assert.equal(await page.evaluate(() => oneInch.ui.wins[0]), r);
    if (r === 1) {
      await page.getByRole("button", { name: "下一回合" }).click();
      assert.equal(
        await page.evaluate(() => oneInch.arena.combat.fighters[1].hp),
        1000,
      );
    }
  }
  await page.screenshot({ path: path.join(output, "ko.png"), fullPage: true });
  await page.getByRole("button", { name: "再战一局" }).click();
  assert.deepEqual(await page.evaluate(() => oneInch.ui.wins), [0, 0]);
  assert.ok(await page.evaluate(() => oneInch.ui.record.white >= 1));
  passed("KO / round reset / match reset / saved record");
  await prepare(38);
  await page.evaluate(() => (oneInch.arena.combat.fighters[0].hp = 33));
  await page.keyboard.press("KeyK");
  await page.waitForFunction(() => oneInch.arena.combat.phase === "over");
  const sumi = await page.evaluate(() => {
    const s = oneInch.arena;
    s.setPaused(true, true);
    while (s.endFrames < 98) s.step();
    oneInch.ui.render(true);
    s.draw(0);
    return {
      winner: s.combat.winner,
      pose: s.presentations[1].logicalPose,
      loser: s.combat.fighters[0].state,
    };
  });
  assert.equal(sumi.winner, 1);
  assert.equal(sumi.loser, "ko");
  assert.ok(sumi.pose.hand[1] < -110);
  await page
    .locator("#arena")
    .screenshot({ path: path.join(output, "victory-sumi.png") });
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => oneInch.arena.combat.phase), "intro");
  assert.equal(await page.evaluate(() => oneInch.arena.endFrames), 0);
  assert.ok(
    await page.evaluate(() =>
      oneInch.arena.combat.fighters.every(
        (f) => f.hp === 1000 && f.state === "idle",
      ),
    ),
  );
  passed(
    "P2 selected HAKU victory / Enter skips ceremony into a fresh opening",
  );
  await prepare(200);
  const timed = await page.evaluate(() => {
    const s = oneInch.arena;
    s.setPaused(true, true);
    s.combat.time = 1;
    s.combat.fighters[1].hp = 900;
    s.step();
    while (s.endFrames < 98) s.step();
    oneInch.ui.render(true);
    return {
      winner: s.combat.winner,
      hand: s.presentations[0].logicalPose.hand,
      hp: s.combat.fighters[1].hp,
    };
  });
  assert.equal(timed.winner, 0);
  assert.ok(timed.hand[1] < -110);
  assert.equal(timed.hp, 900);
  passed("time-up winner also celebrates without KO or extra damage");
  await prepare(38);
  await page.evaluate(() => {
    const s = oneInch.arena;
    s.setPaused(true, true);
    s.combat.fighters.forEach((f) => (f.hp = 33));
    s.controls.press("KeyJ");
    s.controls.press("KeyK");
    s.controls.release("KeyJ");
    s.controls.release("KeyK");
    for (let n = 0; n < 35 && s.combat.phase !== "over"; n++) s.step();
    while (s.endFrames < 98) s.step();
    oneInch.ui.render(true);
  });
  assert.equal(await page.evaluate(() => oneInch.arena.combat.winner), null);
  assert.ok(
    await page.evaluate(() =>
      oneInch.arena.combat.fighters.every((f) => f.state === "ko"),
    ),
  );
  assert.equal(await page.locator("#victory-call").isVisible(), false);
  passed("double KO has two falling fighters and no false winner celebration");
  await page.evaluate(() => {
    const s = oneInch.arena,
      u = oneInch.ui;
    for (let match = 0; match < 20; match++) {
      u.start("local");
      for (let r = 0; r < 2; r++) {
        s.combat.phase = "fight";
        s.combat.fighters[0].x = 280;
        s.combat.fighters[1].x = 320;
        s.combat.fighters[1].hp = 33;
        s.controls.press("KeyJ");
        s.controls.release("KeyJ");
        for (let n = 0; n < 30 && s.combat.phase !== "over"; n++) s.step();
        if (u.wins[0] !== r + 1) throw Error("score leak");
        u.next();
        if (
          s.combat.fighters.some((f) => f.hp !== 1000 || f.y !== 0 || f.buffer)
        )
          throw Error("reset leak");
      }
    }
  });
  passed("20 consecutive match cycles through live UI and combat API");
  // Use the normal browser Gamepad API surface with two simulated standard pads.
  await prepare(150);
  await page.evaluate(() => {
    window.qaPads = [0, 1].map((index) => ({
      index,
      id: "QA standard " + index,
      mapping: "standard",
      connected: true,
      axes: [0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
    }));
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => window.qaPads,
    });
    window.qaPads[0].buttons[2].pressed = true;
    window.qaPads[1].buttons[2].pressed = true;
  });
  await page.waitForFunction(() =>
    oneInch.arena.combat.fighters.every((f) => f.lastMove === "jab"),
  );
  await prepare(150);
  await page.evaluate(() => {
    for (const pad of window.qaPads) {
      pad.buttons[2].pressed = false;
      pad.buttons[4].pressed = true;
    }
  });
  await page.waitForFunction(() =>
    oneInch.arena.combat.fighters.every(
      (f) => f.state === "guard" && f.input.defend,
    ),
  );
  passed("simulated gamepad shoulder buttons hold independent defense");
  await page.evaluate(() => {
    window.qaPads[0] = null;
  });
  await page.waitForTimeout(50);
  assert.equal(
    await page.evaluate(() => oneInch.arena.controls.padSlots[1]),
    1,
  );
  passed(
    "two simulated gamepads / independent attacks / stable disconnect assignment",
  );
  await page.evaluate(() => {
    delete navigator.getGamepads;
  });
  for (const difficulty of ["easy", "normal", "hard"]) {
    await page.evaluate(() => oneInch.ui.menu());
    await page.locator("#difficulty").selectOption(difficulty);
    await enterMatch(page, "cpu");
    await page.waitForFunction(() => oneInch.arena.combat.phase === "fight");
    await page.waitForFunction(
      () => oneInch.arena.combat.fighters[1].lastMove !== null,
    );
    assert.equal(
      await page.evaluate(() => oneInch.arena.ai.difficulty),
      difficulty,
    );
    passed("CPU difficulty " + difficulty);
  }
  await prepare(200);
  const presentation = await page.evaluate(() => {
    const s = oneInch.arena,
      f = s.combat.fighters[0],
      p = s.presentations[0];
    s.setPaused(true, true);
    f.x = 200;
    f.state = "idle";
    p.reset(f);
    f.x = 202;
    f.state = "walk";
    p.advance(f);
    s.clock.accumulator = s.clock.stepMs * 0.25;
    s.paused = false;
    const before = JSON.stringify(s.combat.fighters);
    s.draw(0);
    const smooth = s.sprites[0].x;
    s.smoothMotion = false;
    s.draw(0);
    const raw = s.sprites[0].x;
    s.smoothMotion = true;
    const unchanged = JSON.stringify(s.combat.fighters) === before;
    f.state = "crouch";
    p.advance(f);
    s.setPaused(true, true);
    s.draw(0);
    return { smooth, raw, unchanged, inspectedHead: p.logicalPose.head };
  });
  assert.equal(presentation.smooth, 200.5);
  assert.equal(presentation.raw, 202);
  assert.ok(presentation.unchanged);
  assert.deepEqual(presentation.inspectedHead, [-7, -55]);
  passed("render interpolation and exact frame inspection never alter combat");
  await prepare(250);
  const beforeMotion = await page.evaluate(() => ({
    keys: oneInch.arena.textures.getTextureKeys().length,
    updates: oneInch.arena.animator.updates,
  }));
  const frameTimes = [];
  for (const [index, key] of ["KeyD", "KeyA"].entries()) {
    await page.keyboard.down(key);
    frameTimes.push(
      ...(await page.evaluate(async () => {
        const out = [];
        for (let n = 0; n < 35; n++) {
          await new Promise(requestAnimationFrame);
          out.push(oneInch.game.loop.rawDelta);
        }
        return out;
      })),
    );
    await page.screenshot({
      path: path.join(output, `walk-${index}.png`),
      fullPage: true,
    });
    await page.keyboard.up(key);
  }
  const afterMotion = await page.evaluate(() => ({
    keys: oneInch.arena.textures.getTextureKeys().length,
    updates: oneInch.arena.animator.updates,
    fps: oneInch.game.loop.actualFps,
  }));
  assert.equal(afterMotion.keys, beforeMotion.keys);
  assert.ok(afterMotion.updates > beforeMotion.updates + 15);
  passed("continuous forward/backward gait reuses bounded live textures");
  const sorted = frameTimes.slice().sort((a, b) => a - b);
  const motionMetrics = {
    fps: afterMotion.fps,
    medianMs: sorted[Math.floor(sorted.length * 0.5)],
    p95Ms: sorted[Math.floor(sorted.length * 0.95)],
    uploads: afterMotion.updates - beforeMotion.updates,
  };
  console.log("MOTION", JSON.stringify(motionMetrics));
  await prepare(40);
  await page.evaluate(() => {
    const s = oneInch.arena;
    s.combat.fighters[1].y = -50;
    s.combat.fighters[1].state = "jump";
    for (const code of ["KeyS", "KeyJ"])
      document.body.dispatchEvent(
        new KeyboardEvent("keydown", { code, bubbles: true }),
      );
    for (const code of ["KeyJ", "KeyS"])
      document.body.dispatchEvent(
        new KeyboardEvent("keyup", { code, bubbles: true }),
      );
  });
  await page.waitForFunction(
    () =>
      oneInch.arena.combat.fighters[1].hp === 938 &&
      oneInch.arena.combat.hitstop > 0,
  );
  const swept = await page.evaluate(() => {
    const t = oneInch.arena.combat.traces[0];
    const overlap = (a, b) =>
      a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    return {
      swept: t.swept,
      time: t.contact.time,
      endpoints: overlap(t.from, t.targetFrom) || overlap(t.to, t.targetTo),
    };
  });
  assert.ok(swept.swept && swept.time > 0 && swept.time < 1);
  assert.equal(swept.endpoints, false);
  const frozenContact = await page.evaluate(() => {
    const s = oneInch.arena,
      trace = s.combat.traces[0],
      p = s.presentations[0],
      sample = p.sample(s.combat.fighters[0], 1, true);
    const error = Math.abs(
      sample.x +
        sample.pose.foot[0] +
        3 -
        (trace.contact.strike.x + trace.contact.strike.w / 2),
    );
    const before = JSON.stringify(p.logicalPose);
    for (let n = 0; n < 2 && s.combat.hitstop > 0; n++) s.step();
    const held = before === JSON.stringify(p.logicalPose);
    s.paused = true;
    s.inspecting = true;
    s.debug = true;
    oneInch.ui.render(true);
    return { error, held };
  });
  assert.ok(frozenContact.error < 1e-5);
  assert.equal(frozenContact.held, true);
  await page.screenshot({
    path: path.join(output, "contact-hitstop.png"),
    fullPage: true,
  });
  passed(
    "hitstop holds the actual fractional contact pose without advancing combat",
  );
  await page.evaluate(() => {
    oneInch.arena.debug = true;
    oneInch.arena.setPaused(true, true);
    oneInch.ui.render(true);
  });
  await page.screenshot({
    path: path.join(output, "swept-contact.png"),
    fullPage: true,
  });
  passed(
    "continuous collision catches a descending target between nonoverlapping sampled endpoints",
  );
  await prepare(54);
  await page.evaluate(() => {
    const s = oneInch.arena,
      old = s.onFrame;
    s.onFrame = () => {
      old();
      if (s.combat.history.length && s.combat.hitstop > 0) {
        s.onFrame = old;
        s.setPaused(true, true);
      }
    };
  });
  await combo("KeyD");
  await page.waitForFunction(() => oneInch.arena.paused);
  await page.waitForTimeout(60);
  await page.screenshot({
    path: path.join(output, "impact-debug.png"),
    fullPage: true,
  });
  await page.evaluate(() => {
    const s = oneInch.arena;
    s.debug = false;
    for (let n = 0; n < 13; n++) s.step();
    oneInch.ui.render(true);
  });
  await page
    .locator("#arena")
    .screenshot({ path: path.join(output, "gameplay.png") });
  await page.evaluate(() => oneInch.ui.menu());
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: path.join(output, "mobile.png"),
    fullPage: true,
  });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  passed("390px layout / no horizontal overflow");
  assert.deepEqual(errors, []);
  passed("no page or console errors");
  console.log(
    JSON.stringify(
      {
        url,
        passed: checks.length,
        checks,
        errors,
        motionMetrics,
        screenshots: output,
      },
      null,
      2,
    ),
  );
  await writeFile(
    path.join(output, "results.json"),
    JSON.stringify(
      { url, passed: checks.length, checks, errors, motionMetrics },
      null,
      2,
    ),
  );
} catch (error) {
  await page.screenshot({
    path: path.join(output, "failure.png"),
    fullPage: true,
  });
  console.error(
    "STATE",
    await page.evaluate(() =>
      window.oneInch
        ? {
            phase: oneInch.arena.combat.phase,
            paused: oneInch.arena.paused,
            fighters: oneInch.arena.combat.fighters,
            history: oneInch.arena.combat.history,
          }
        : null,
    ),
  );
  console.error("BROWSER ERRORS", errors);
  throw error;
} finally {
  await browser.close();
}
