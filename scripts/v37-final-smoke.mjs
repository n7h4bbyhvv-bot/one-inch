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
const output = process.env.QA_OUTPUT ?? path.join(tmpdir(), "one-inch-v3.7-qa");
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } }),
  errors = [],
  checks = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
try {
  await page.goto(process.env.ONE_INCH_URL ?? "http://localhost:4177/");
  await page.waitForFunction(() => window.oneInch?.arena.sprites.length === 2);
  assert.match(await page.locator(".menu-version").innerText(), /V3\.[789]/);
  assert.match(await page.locator(".guard-note").textContent(), /结与搏/);
  const throws = [
    ["musubi", "straight", "KeyD"],
    ["musubi", "counter", "KeyA"],
    ["bo", "straight", "KeyD"],
    ["bo", "counter", "KeyA"],
  ];
  for (const [c, id, dir] of throws) {
    await enterMatch(page, "local", [c, "iwa"]);
    await prepareRoster(page, 39);
    await page.evaluate(() => (oneInch.arena.combat.fighters[1].hp = 50));
    await rosterCombo(page, dir);
    await fixedRoster(page, 38);
    const source = await page.evaluate(() => ({
      g: oneInch.arena.combat.grapple,
      source: oneInch.arena.combat.fighters[0].throwSource,
    }));
    assert.equal(source.g.move, id);
    assert.deepEqual(source.source, { character: c, move: id });
    await page.screenshot({
      path: path.join(output, `v37-final-${c}-${id}.png`),
    });
    await fixedRoster(page, 60);
    assert.equal(await page.evaluate(() => oneInch.arena.combat.phase), "over");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => oneInch.arena.combat.phase !== "over");
    assert.ok(
      await page.evaluate(() =>
        oneInch.arena.combat.fighters.every(
          (f) => f.hp === f.maxHp && !f.throwSource,
        ),
      ),
    );
    assert.deepEqual(
      await page.evaluate(() =>
        oneInch.arena.combat.fighters.map((f) => f.character),
      ),
      [c, "iwa"],
    );
    checks.push(`${c}/${id}: actual input, distinct throw, KO and Enter reset`);
  }
  await enterMatch(page, "local", ["botte", "sumi"]);
  await prepareRoster(page, 117);
  await rosterCombo(page, "KeyD");
  await page.evaluate(() => {
    const s = oneInch.arena,
      a = s.combat.fighters[0];
    for (let n = 0; n < 30 && !(a.state === "attack" && a.frame === 10); n++)
      s.step();
  });
  await rosterCombo(page, null, "KeyK");
  const foot = await page.evaluate(() => {
    const s = oneInch.arena,
      [a, b] = s.combat.fighters;
    for (let n = 0; n < 16 && a.hp === a.maxHp; n++) s.step();
    s.debug = true;
    s.draw(0);
    oneInch.ui.render(true);
    return {
      hp: a.hp,
      max: a.maxHp,
      enemy: b.hp,
      trace: s.combat.traces.find((v) => v.result === "hit"),
    };
  });
  assert.equal(foot.hp, foot.max - 30);
  assert.equal(foot.enemy, 970);
  assert.equal(foot.trace.targetTo.w, 37);
  await page.screenshot({
    path: path.join(output, "v37-final-boot-punish.png"),
  });
  checks.push(
    "actual K jab hits the extended shoe while J kick misses the body",
  );
  await enterMatch(page, "local", ["bo", "haku"]);
  await prepareRoster(page, 180);
  await rosterCombo(page, "KeyW");
  const body = await page.evaluate(() => {
    const s = oneInch.arena,
      a = s.combat.fighters[0];
    for (let n = 0; n < 30 && !(a.state === "attack" && a.frame === 15); n++)
      s.step();
    s.draw(0);
    return s.presentations[0].logicalPose;
  });
  assert.ok(
    Math.hypot(body.shoulder[0] - body.hip[0], body.shoulder[1] - body.hip[1]) <
      53,
  );
  checks.push(
    "actual rising shoulder retains body proportions in the final production renderer",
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
    path.join(output, "final-smoke.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
