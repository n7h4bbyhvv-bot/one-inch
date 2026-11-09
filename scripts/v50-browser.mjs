import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  enterMatch,
  prepareRoster,
  rosterCombo,
  fixedRoster,
} from "./roster-acceptance.mjs";
const output = process.env.QA_OUTPUT ?? path.join(tmpdir(), "one-inch-v5.0-qa");
const quick = process.env.QUICK === "1";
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
async function until(slot, stage) {
  return page.evaluate(
    ({ slot, stage }) => {
      const s = oneInch.arena,
        g = s.combat,
        a = g.fighters[slot],
        b = g.fighters[1 - slot],
        hits = [];
      for (let n = 0; n < 120; n++) {
        if (
          stage < 3
            ? a.comboStage === stage && a.comboWindow > 0
            : a.comboHits === 3
        )
          break;
        s.step();
        for (const e of g.events)
          if (e.kind === "hit")
            hits.push({
              stage: e.comboStage,
              damage: e.damage,
              recovery: b.recoveries,
            });
      }
      s.draw(0);
      oneInch.ui.render(true);
      return {
        stage: a.comboStage,
        window: a.comboWindow,
        hits,
        comboHits: a.comboHits,
        damage: a.comboDamage,
        hp: b.hp,
        max: b.maxHp,
      };
    },
    { slot, stage },
  );
}
async function perform(c, slot = 0, dir = 1, wall = false, ko = false) {
  await enterMatch(page, "local", slot ? ["iwa", c] : [c, "iwa"]);
  await prepareRoster(page, 40);
  const expected = await page.evaluate(
    ({ c, slot, ko }) => {
      const m = oneInch.chainMoves[c];
      const damage =
        oneInch.characters[c].moves.jab.damage +
        Math.round(m[0].damage * 0.75) +
        Math.round(m[1].damage * 0.5);
      if (ko) oneInch.arena.combat.fighters[1 - slot].hp = damage - 1;
      return damage;
    },
    { c, slot, ko },
  );
  if (dir === -1 || wall)
    await page.evaluate(
      ({ slot, dir, wall }) => {
        const g = oneInch.arena.combat,
          a = g.fighters[slot],
          b = g.fighters[1 - slot];
        b.x = wall ? (dir === 1 ? 605 : 35) : 300 + dir * 40;
        a.x = b.x - dir * 40;
        g.face();
      },
      { slot, dir, wall },
    );
  const key = slot ? "KeyK" : "KeyJ",
    log = [];
  await rosterCombo(page, null, key);
  for (const stage of [1, 2]) {
    const r = await until(slot, stage);
    log.push(...r.hits);
    assert.ok(r.window > 0, `${c}/${slot} link${stage}`);
    await page.keyboard.press(key);
  }
  const r = await until(slot, 3);
  log.push(...r.hits);
  assert.equal(r.comboHits, 3, `${c}/${slot}`);
  assert.equal(log.length, 3);
  assert.ok(
    log.every((e) => e.recovery === log[0].recovery),
    "no actionable frame between hits",
  );
  assert.equal(ko ? r.hp : r.max - r.hp, ko ? 0 : expected);
  assert.equal(r.damage, expected);
  assert.match(
    await page.locator(`#combo-readout-${slot}`).innerText(),
    /3 HIT/,
  );
  if (ko) {
    assert.equal(await page.evaluate(() => oneInch.arena.combat.phase), "over");
    await page.screenshot({ path: path.join(output, "finisher-ko.png") });
    await page.keyboard.press("Enter");
    const reset = await page.evaluate(() =>
      oneInch.arena.combat.fighters.map((f) => ({
        hp: f.hp,
        max: f.maxHp,
        stage: f.comboStage,
        hits: f.comboHits,
        damage: f.comboDamage,
        guard: f.guardMeter,
        character: f.character,
      })),
    );
    assert.ok(
      reset.every(
        (f) =>
          f.hp === f.max &&
          f.stage === 0 &&
          f.hits === 0 &&
          f.damage === 0 &&
          f.guard === 180,
      ),
    );
    assert.deepEqual(
      reset.map((f) => f.character),
      slot ? ["iwa", c] : [c, "iwa"],
    );
    passed(
      "V5.0 third-hit KO and Enter restart clear chain state and restore guard without changing roster",
    );
    return;
  }
  if (await page.evaluate(() => innerWidth < 620))
    await page.screenshot({
      path: path.join(output, "narrow-active-chain.png"),
    });
  if (
    slot === 0 &&
    dir === 1 &&
    !wall &&
    ["sumi", "botte", "bo", "bian"].includes(c)
  )
    await page.screenshot({ path: path.join(output, `${c}-three-hit.png`) });
  await page.keyboard.press(key);
  await fixedRoster(page, 115);
  const end = await page.evaluate((slot) => {
    const g = oneInch.arena.combat;
    return {
      hp: g.fighters[1 - slot].hp,
      gap: Math.abs(g.fighters[0].x - g.fighters[1].x),
      bounds: g.fighters.every((f) => f.x >= 35 && f.x <= 605),
    };
  }, slot);
  assert.equal(end.hp, r.hp, "fourth tap cannot add a hit");
  assert.ok(end.gap >= 90);
  assert.ok(end.bounds);
  passed(
    `V5.0 ${c}, P${slot + 1}, dir${dir}, wall=${wall}: three actual taps, scaled damage, true chain and release`,
  );
}
try {
  await page.goto(process.env.ONE_INCH_URL ?? "http://localhost:4181/");
  await page.waitForFunction(() => window.oneInch?.arena.sprites.length === 2);
  assert.equal(await page.title(), "寸｜ONE INCH");
  assert.match(await page.locator(".menu-version").innerText(), /V5.0/);
  const ids = quick
    ? ["sumi", "bo"]
    : await page.evaluate(() => Object.keys(oneInch.characters));
  for (const c of ids) for (const slot of [0, 1]) await perform(c, slot);
  for (const c of quick ? ["bo"] : ["sumi", "lie", "musubi", "bo"])
    for (const dir of [1, -1]) await perform(c, 1, dir, true);
  for (const mode of ["block", "whiff", "held"]) {
    await enterMatch(page, "local", ["haku", "iwa"]);
    await prepareRoster(page, mode === "whiff" ? 180 : 40);
    if (mode === "block") await page.keyboard.down("KeyI");
    await page.keyboard.down("KeyJ");
    await fixedRoster(page, 110);
    await page.keyboard.up("KeyJ");
    const r = await page.evaluate(() => ({
      stage: oneInch.arena.combat.fighters[0].comboStage,
      hp: oneInch.arena.combat.fighters[1].hp,
      hits: oneInch.arena.combat.fighters[0].comboHits,
    }));
    assert.ok(r.stage <= 1);
    assert.equal(r.hp, mode === "held" ? 1120 - 33 : 1120);
    assert.ok(r.hits <= 1);
    if (mode === "block") {
      await page.keyboard.up("KeyI");
      await rosterCombo(page, null);
      await fixedRoster(page, 5);
      assert.ok(
        (await page.locator("#combo-readout-0").getAttribute("hidden")) !==
          null,
      );
    }
    passed(`V5.0 ${mode}: no automatic chain or guard cancel`);
  }
  // Normal running: three physical taps on the visible hit-confirm windows.
  for (const c of quick ? ["sumi", "bo"] : ["sumi", "iwa", "bo"]) {
    await enterMatch(page, "practice", [c, "iwa"]);
    await page.waitForFunction(() => oneInch.arena.combat.phase === "fight");
    if (!(await page.locator("#debug-panel").isVisible()))
      await page.keyboard.press("F2");
    await page.locator("#dummy").selectOption("idle");
    await page.locator("#game canvas").click();
    await page.keyboard.down("KeyD");
    await page.waitForFunction(
      () =>
        Math.abs(
          oneInch.arena.combat.fighters[0].x -
            oneInch.arena.combat.fighters[1].x,
        ) <= 40,
      {},
      { timeout: 6000 },
    );
    await page.keyboard.up("KeyD");
    await page.waitForTimeout(70);
    await page.keyboard.press("KeyJ");
    for (const stage of [1, 2]) {
      await page.waitForFunction(
        (stage) => {
          const a = oneInch.arena.combat.fighters[0];
          return a.comboStage === stage && a.comboWindow > 0;
        },
        stage,
        { timeout: 2500 },
      );
      await page.keyboard.press("KeyJ");
    }
    await page.waitForFunction(
      () => oneInch.arena.combat.fighters[0].comboHits === 3,
      {},
      { timeout: 2000 },
    );
    assert.equal(await page.evaluate(() => oneInch.arena.paused), false);
    await page.waitForFunction(() =>
      document
        .querySelector("#combo-readout-0")
        .textContent.startsWith("3 HIT"),
    );
    if (c === "bo")
      await page.screenshot({
        path: path.join(output, "live-wrestling-chain.png"),
      });
    passed(`V5.0 real-time ${c}: no stepping, three physical hit-confirm taps`);
  }
  await perform("bo", 0, 1, false, true);
  await page.setViewportSize({ width: 390, height: 844 });
  await perform("musubi");
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.screenshot({ path: path.join(output, "narrow-chain.png") });
  passed(
    "V5.0 narrow chain hint, damage readout and guard timers fit without overflow",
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
    path.join(output, quick ? "quick-results.json" : "results.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
} catch (e) {
  await page.screenshot({ path: path.join(output, "failure.png") });
  console.error(
    await page.evaluate(() => ({
      fighters: oneInch.arena.combat.fighters,
      events: oneInch.arena.combat.events,
    })),
  );
  throw e;
} finally {
  await browser.close();
}
