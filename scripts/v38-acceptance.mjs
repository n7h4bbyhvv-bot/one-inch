import assert from "node:assert/strict";
import path from "node:path";
import { enterMatch, fixedRoster } from "./roster-acceptance.mjs";
const techniques = [
  ["qin", "counter"],
  ["musubi", "straight"],
  ["musubi", "counter"],
  ["bo", "straight"],
  ["bo", "counter"],
];
export async function verifyV38(
  page,
  output,
  passed,
  { reproduce = false } = {},
) {
  const results = [];
  for (const [c, id] of techniques)
    for (const slot of reproduce ? [0] : [0, 1])
      for (const swapped of reproduce ? [false] : [false, true])
        for (const low of reproduce ? [false] : [false, true]) {
          await enterMatch(page, "local", slot ? ["iwa", c] : [c, "iwa"]);
          await page.evaluate((swapped) => {
            const s = oneInch.arena;
            s.setPaused(true, true);
            s.combat.reset(swapped);
            s.combat.phase = "fight";
            s.mode = "local";
            s.menu = false;
            s.endFrames = 0;
            s.controls.clear();
            s.presentations.forEach((p, i) => p.reset(s.combat.fighters[i]));
          }, swapped);
          const facing = (slot === 0 ? 1 : -1) * (swapped ? -1 : 1);
          const forward = slot
            ? facing === 1
              ? "ArrowRight"
              : "ArrowLeft"
            : facing === 1
              ? "KeyD"
              : "KeyA";
          const back = slot
            ? facing === 1
              ? "ArrowLeft"
              : "ArrowRight"
            : facing === 1
              ? "KeyA"
              : "KeyD";
          const guard = slot ? "KeyU" : "KeyI",
            down = slot ? "KeyS" : "ArrowDown",
            attack = slot ? "KeyK" : "KeyJ";
          await page.keyboard.down(guard);
          if (low) await page.keyboard.down(down);
          await page.keyboard.down(forward);
          await fixedRoster(page, 160);
          await page.keyboard.up(forward);
          const contactGap = await page.evaluate(() =>
            Math.abs(
              oneInch.arena.combat.fighters[0].x -
                oneInch.arena.combat.fighters[1].x,
            ),
          );
          const direction = id === "straight" ? forward : back;
          await page.keyboard.down(direction);
          await fixedRoster(page, 6);
          const commandGap = await page.evaluate(() =>
            Math.abs(
              oneInch.arena.combat.fighters[0].x -
                oneInch.arena.combat.fighters[1].x,
            ),
          );
          await page.keyboard.press(attack);
          await page.keyboard.up(direction);
          const startup = await page.evaluate(
            ({ c, id }) => oneInch.characters[c].moves[id].startup,
            { c, id },
          );
          await fixedRoster(page, startup + 10);
          const grabbed = await page.evaluate(
            () => !!oneInch.arena.combat.grapple,
          );
          if (!slot && !swapped && !low)
            await page.screenshot({
              path: path.join(
                output,
                `${reproduce ? "before" : "after"}-${c}-${id}.png`,
              ),
            });
          await fixedRoster(page, 110);
          await page.keyboard.up(guard);
          if (low) await page.keyboard.up(down);
          const outcome = await page.evaluate(
            ({ slot, c, id }) => {
              const g = oneInch.arena.combat,
                a = g.fighters[slot],
                b = g.fighters[1 - slot];
              return {
                move: a.lastMove,
                damage: b.maxHp - b.hp,
                expected: oneInch.characters[c].moves[id].damage,
                grapple: g.grapple,
                bounds: g.fighters.every((f) => f.x >= 35 && f.x <= 605),
              };
            },
            { slot, c, id },
          );
          const record = {
            c,
            id,
            slot,
            swapped,
            low,
            contactGap,
            commandGap,
            grabbed,
            ...outcome,
          };
          results.push(record);
          if (!reproduce) {
            assert.equal(outcome.move, id);
            assert.ok(grabbed, JSON.stringify(record));
            assert.equal(outcome.damage, outcome.expected);
            assert.equal(outcome.grapple, null);
            assert.ok(outcome.bounds);
            passed(
              `V3.8 walk in -> 100ms direction -> ${c}/${id}, player${slot + 1}, swapped=${swapped}, low=${low}`,
            );
          }
        }
  return results;
}

export async function verifyV38Live(page, output, passed) {
  const rows = [];
  for (const [c, id] of techniques) {
    await enterMatch(page, "practice", [c, "iwa"]);
    await page.waitForFunction(() => oneInch.arena.combat.phase === "fight");
    if (!(await page.locator("#debug-panel").isVisible()))
      await page.keyboard.press("F2");
    await page.locator("#dummy").selectOption("stand");
    await page.locator("#game canvas").click();
    const startX = await page.evaluate(
      () => oneInch.arena.combat.fighters[1].x,
    );
    await page.waitForTimeout(250);
    assert.equal(
      await page.evaluate(() => oneInch.arena.combat.fighters[1].x),
      startX,
      "training guard must stay in place before approach",
    );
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
    const direction = id === "straight" ? "KeyD" : "KeyA";
    await page.keyboard.down(direction);
    await page.waitForTimeout(100);
    await page.keyboard.press("KeyJ");
    await page.keyboard.up(direction);
    await page.waitForFunction(
      () => !!oneInch.arena.combat.grapple,
      {},
      { timeout: 2500 },
    );
    if (c === "bo" && id === "counter")
      await page.screenshot({
        path: path.join(output, "live-wrestling-throw.png"),
      });
    await page.waitForFunction(
      () => {
        const g = oneInch.arena.combat;
        return !g.grapple && g.fighters[1].hp < g.fighters[1].maxHp;
      },
      {},
      { timeout: 2500 },
    );
    const row = await page.evaluate(
      ({ c, id }) => {
        const s = oneInch.arena,
          b = s.combat.fighters[1];
        return {
          c,
          id,
          grabbed: true,
          damage: b.maxHp - b.hp,
          expected: oneInch.characters[c].moves[id].damage,
          paused: s.paused,
        };
      },
      { c, id },
    );
    assert.equal(row.damage, row.expected);
    assert.equal(row.paused, false);
    rows.push(row);
    passed(
      `V3.8 real-time ${c}/${id}: walk, hold direction 100ms, J, lift and damage without frame stepping`,
    );
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await enterMatch(page, "local", ["musubi", "bo"]);
  assert.ok(await page.locator("#throw-hint").isVisible());
  assert.match(await page.locator("#throw-hint").innerText(), /结 前／后＋J/);
  assert.match(await page.locator("#throw-hint").innerText(), /搏 前／后＋K/);
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.screenshot({ path: path.join(output, "narrow-throw-hint.png") });
  passed(
    "V3.8 narrow in-match throw commands show J/K without horizontal overflow",
  );
  return rows;
}
