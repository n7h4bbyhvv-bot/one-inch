import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { verifyV38, verifyV38Live } from "./v38-acceptance.mjs";
const output = process.env.QA_OUTPUT ?? path.join(tmpdir(), "one-inch-v3.8-qa");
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
  await page.goto(process.env.ONE_INCH_URL ?? "http://localhost:4178/");
  await page.waitForFunction(() => oneInch?.arena.sprites.length === 2);
  assert.equal(await page.title(), "寸｜ONE INCH");
  const reproduce = process.env.REPRO === "1";
  const live = process.env.LIVE_ONLY === "1";
  const rows = await (live ? verifyV38Live : verifyV38)(
    page,
    output,
    (name) => {
      checks.push(name);
      console.log("PASS", name);
    },
    { reproduce },
  );
  assert.deepEqual(errors, []);
  const result = {
    url: page.url(),
    reproduce,
    passed: checks.length,
    failures: rows.filter((r) => !r.grabbed || r.damage !== r.expected).length,
    errors,
    rows,
  };
  await writeFile(
    path.join(
      output,
      reproduce ? "before.json" : live ? "live-results.json" : "results.json",
    ),
    JSON.stringify(result, null, 2),
  );
  console.log(JSON.stringify(result, null, 2));
} finally {
  await browser.close();
}
