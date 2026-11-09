import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import {
  enterMatch,
  prepareRoster,
  fixedRoster,
  rosterCombo,
} from "./roster-acceptance.mjs";
const output = process.env.QA_OUTPUT ?? path.join(tmpdir(), "one-inch-v4.0-qa");
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true }),
  page = await browser.newPage({ viewport: { width: 1440, height: 1100 } }),
  errors = [],
  checks = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
const passed = (name) => {
  checks.push(name);
  console.log("PASS", name);
};
const state = () =>
  page.evaluate(() =>
    oneInch.arena.combat.fighters.map((f) => ({
      meter: f.guardMeter,
      exhausted: f.guardExhausted,
      lock: f.guardLockout,
      state: f.state,
      hp: f.hp,
      max: f.maxHp,
      x: f.x,
    })),
  );
try {
  await page.goto(process.env.ONE_INCH_URL ?? "http://localhost:4180/");
  await page.waitForFunction(() => window.oneInch?.arena.sprites.length === 2);
  assert.equal(await page.title(), "寸｜ONE INCH");
  assert.match(await page.locator(".menu-version").innerText(), /V4.0/);
  await enterMatch(page, "local", ["haku", "sumi"]);
  await prepareRoster(page, 180);
  assert.equal(await page.getByRole("progressbar").count(), 2);
  for (const slot of [0, 1]) {
    assert.equal(
      await page.locator(`#guard-track-${slot}`).getAttribute("aria-valuenow"),
      "180",
    );
    const hp = await page.locator(`#hp-${slot}`).boundingBox(),
      meter = await page.locator(`#guard-track-${slot}`).boundingBox();
    assert.ok(meter.y > hp.y + hp.height);
  }
  passed("two accessible full guard timers sit below each health bar");
  await page.keyboard.down("KeyU");
  await page.keyboard.down("KeyI");
  await fixedRoster(page, 90);
  assert.ok(
    (await state()).every((f) => f.meter === 90 && f.state === "guard"),
  );
  assert.equal(await page.locator("#guard-time-0").innerText(), "1.5s");
  await page.screenshot({ path: path.join(output, "half-guard.png") });
  passed(
    "real U/I consume both reserves independently and show 1.5 seconds at halfway",
  );
  await page.keyboard.down("KeyS");
  await page.keyboard.up("KeyI");
  await page.keyboard.down("ArrowRight");
  await fixedRoster(page, 45);
  assert.ok((await state()).every((f) => f.meter === 45));
  await fixedRoster(page, 45);
  assert.ok(
    (await state()).every(
      (f) => f.meter === 0 && f.exhausted && f.state !== "guard",
    ),
  );
  assert.match(await page.locator("#guard-status-0").innerText(), /耗尽/);
  await page.screenshot({ path: path.join(output, "exhausted-guard.png") });
  passed(
    "switching standing, crouch and retreat guards shares one timer and automatically drops at 180F",
  );
  await fixedRoster(page, 120);
  assert.ok(
    (await state()).every(
      (f) => f.meter === 0 && f.exhausted && f.state !== "guard",
    ),
  );
  passed("continued held guard cannot automatically renew after lockout");
  for (const key of ["KeyU", "KeyS", "ArrowRight"]) await page.keyboard.up(key);
  await fixedRoster(page, 30);
  assert.ok((await state()).every((f) => f.meter === 0));
  await fixedRoster(page, 30);
  assert.ok((await state()).every((f) => f.meter === 60 && !f.exhausted));
  await page.keyboard.down("KeyU");
  await page.keyboard.down("KeyI");
  await fixedRoster(page, 1);
  assert.ok(
    (await state()).every((f) => f.meter === 59 && f.state === "guard"),
  );
  await page.keyboard.up("KeyU");
  await page.keyboard.up("KeyI");
  await fixedRoster(page, 150);
  assert.ok((await state()).every((f) => f.meter === 180));
  passed(
    "release and rest rearm the guard with a partial reserve, then refill to 3.0 seconds",
  );
  await page.keyboard.down("KeyU");
  await fixedRoster(page, 1);
  await page.evaluate(() => (oneInch.arena.combat.hitstop = 5));
  await fixedRoster(page, 5);
  assert.equal((await state())[0].meter, 179);
  await page.keyboard.up("KeyU");
  const frozen = await state();
  await page.waitForTimeout(180);
  assert.deepEqual(await state(), frozen);
  passed(
    "hitstop and paused inspection freeze the displayed and logical guard reserve",
  );
  // Same incoming actual K jab: fresh guard blocks it; depleted guard takes damage.
  for (const empty of [false, true]) {
    await prepareRoster(page, 40);
    if (empty)
      await page.evaluate(() => {
        const f = oneInch.arena.combat.fighters[0];
        f.guardMeter = 1;
      });
    await page.keyboard.down("KeyU");
    await fixedRoster(page, 1);
    await rosterCombo(page, null, "KeyK");
    await fixedRoster(page, 12);
    await page.keyboard.up("KeyU");
    assert.equal((await state())[0].hp, empty ? 970 : 1000);
  }
  passed(
    "actual K jab is blocked with reserve and hits after automatic exhaustion",
  );
  await enterMatch(page, "practice", ["haku", "iwa"]);
  await page.evaluate(() => {
    const s = oneInch.arena;
    s.setPaused(true, true);
    s.combat.reset();
    s.combat.phase = "fight";
    s.mode = "practice";
    s.dummy = "stand";
  });
  const start = (await state())[1].x;
  await fixedRoster(page, 180);
  assert.ok((await state())[1].exhausted);
  await fixedRoster(page, 120);
  assert.equal((await state())[1].meter, 180);
  await fixedRoster(page, 1);
  assert.equal((await state())[1].state, "guard");
  assert.equal((await state())[1].x, start);
  passed(
    "training dummy obeys exhaustion, rests to full and resumes without retreating",
  );
  await page.keyboard.press("KeyR");
  assert.ok((await state()).every((f) => f.meter === 180 && !f.exhausted));
  passed("actual R starts a fresh round with full independent timers");
  // Real-time path, with no stepping API or artificial reserve edits.
  await enterMatch(page, "local", ["haku", "sumi"]);
  await page.waitForFunction(() => oneInch.arena.combat.phase === "fight");
  await page.keyboard.down("KeyU");
  await page.waitForFunction(
    () => oneInch.arena.combat.fighters[0].guardExhausted,
    {},
    { timeout: 5000 },
  );
  assert.equal((await state())[0].meter, 0);
  assert.notEqual((await state())[0].state, "guard");
  assert.equal((await state())[1].meter, 180);
  await page.screenshot({ path: path.join(output, "live-exhaustion.png") });
  await page.waitForTimeout(200);
  assert.equal((await state())[0].meter, 0);
  await page.keyboard.up("KeyU");
  await page.waitForFunction(
    () => !oneInch.arena.combat.fighters[0].guardExhausted,
    {},
    { timeout: 2000 },
  );
  await page.keyboard.down("KeyU");
  await page.waitForFunction(
    () => oneInch.arena.combat.fighters[0].state === "guard",
  );
  await page.keyboard.up("KeyU");
  passed(
    "normal running real U input expires after about 3 seconds and works again only after release/rest",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await enterMatch(page, "local", ["iwa", "musubi"]);
  await prepareRoster(page, 180);
  await page.keyboard.down("KeyU");
  await fixedRoster(page, 180);
  await page.keyboard.up("KeyU");
  for (const slot of [0, 1]) {
    const meter = await page.locator(`#guard-track-${slot}`).boundingBox();
    assert.ok(meter.x >= 0 && meter.x + meter.width <= 390);
    const hp = await page.locator(`#hp-${slot}`).boundingBox();
    assert.ok(meter.y > hp.y + hp.height);
  }
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.screenshot({ path: path.join(output, "narrow-timers.png") });
  passed(
    "390px layout keeps both below-health guard timers readable without overflow",
  );
  assert.deepEqual(errors, []);
  const report = {
    url: page.url(),
    passed: checks.length,
    checks,
    errors,
    bundle: await page.locator('script[type="module"]').getAttribute("src"),
  };
  await writeFile(
    path.join(output, "results.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
