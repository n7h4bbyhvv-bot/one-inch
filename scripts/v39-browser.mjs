import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import {
  enterMatch,
  prepareRoster,
  rosterCombo,
  fixedRoster,
} from "./roster-acceptance.mjs";
const specs = [
  ["qin", "counter", 64, 145],
  ["musubi", "straight", 64, 170],
  ["musubi", "counter", 60, 190],
  ["bo", "straight", 58, 160],
  ["bo", "counter", 66, 180],
];
const output = process.env.QA_OUTPUT ?? path.join(tmpdir(), "one-inch-v3.9-qa");
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true }),
  page = await browser.newPage({ viewport: { width: 1440, height: 1100 } }),
  errors = [],
  checks = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
try {
  await page.goto(process.env.ONE_INCH_URL ?? "http://localhost:4179/");
  await page.waitForFunction(() => window.oneInch?.arena.sprites.length === 2);
  assert.equal(await page.title(), "寸｜ONE INCH");
  assert.match(await page.locator(".menu-version").innerText(), /V3.9/);
  for (const [c, id, reach, damage] of specs)
    for (const slot of [0, 1])
      for (const dir of [1, -1])
        for (const outside of [false, true]) {
          await enterMatch(page, "local", slot ? ["iwa", c] : [c, "iwa"]);
          await prepareRoster(page, 100);
          const m = await page.evaluate(
            ({ c, id }) => oneInch.characters[c].moves[id],
            { c, id },
          );
          assert.equal(m.reach, reach);
          assert.equal(m.damage, damage);
          const distance =
              reach +
              Math.max(0, m.drift * (m.driftEnd - m.driftStart)) +
              (outside ? 1 : -1),
            wall = dir === 1 ? 605 : 35;
          await page.evaluate(
            ({ slot, dir, distance, wall }) => {
              const s = oneInch.arena,
                g = s.combat;
              g.fighters[1 - slot].x = wall;
              g.fighters[slot].x = wall - dir * distance;
              g.face();
              s.presentations.forEach((p, i) => p.reset(g.fighters[i]));
            },
            { slot, dir, distance, wall },
          );
          const forward = slot
            ? dir === 1
              ? "ArrowRight"
              : "ArrowLeft"
            : dir === 1
              ? "KeyD"
              : "KeyA";
          const back = slot
            ? dir === 1
              ? "ArrowLeft"
              : "ArrowRight"
            : dir === 1
              ? "KeyA"
              : "KeyD";
          const guard = slot ? "KeyU" : "KeyI",
            down = slot ? "KeyS" : "ArrowDown";
          await page.keyboard.down(guard);
          if (dir === -1) await page.keyboard.down(down);
          await rosterCombo(
            page,
            id === "straight" ? forward : back,
            slot ? "KeyK" : "KeyJ",
          );
          await fixedRoster(page, m.startup + 1);
          const grabbed = await page.evaluate(
            () => !!oneInch.arena.combat.grapple,
          );
          assert.equal(
            grabbed,
            !outside,
            `${c}/${id}/${slot}/${dir}/${outside}`,
          );
          if (c === "qin" && !slot && dir === 1 && outside) {
            await page.evaluate(() => {
              oneInch.arena.debug = true;
              oneInch.arena.draw(0);
            });
            await page.screenshot({
              path: path.join(output, "expanded-grab-zone.png"),
            });
          }
          await fixedRoster(page, 9);
          if (
            c === "musubi" &&
            id === "counter" &&
            !slot &&
            dir === 1 &&
            !outside
          )
            await page.screenshot({
              path: path.join(output, "judo-expanded-range.png"),
            });
          await fixedRoster(page, 110);
          await page.keyboard.up(guard);
          if (dir === -1) await page.keyboard.up(down);
          const result = await page.evaluate((slot) => {
            const g = oneInch.arena.combat,
              a = g.fighters[slot],
              b = g.fighters[1 - slot];
            return {
              last: a.lastMove,
              damage: b.maxHp - b.hp,
              grapple: g.grapple,
              bounds: g.fighters.every((f) => f.x >= 35 && f.x <= 605),
            };
          }, slot);
          assert.equal(result.last, id);
          assert.equal(result.damage, outside ? 0 : damage);
          assert.equal(result.grapple, null);
          assert.ok(result.bounds);
          const check = {
            c,
            id,
            slot,
            dir,
            outside,
            distance,
            grabbed,
            damage: result.damage,
          };
          checks.push(check);
          console.log("PASS", JSON.stringify(check));
        }
  assert.deepEqual(errors, []);
  const report = {
    url: page.url(),
    passed: checks.length,
    errors,
    bundle: await page.locator('script[type="module"]').getAttribute("src"),
    checks,
  };
  await writeFile(
    path.join(output, "range-results.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(
    JSON.stringify({ passed: checks.length, errors, bundle: report.bundle }),
  );
} finally {
  await browser.close();
}
