import assert from "node:assert/strict";
import path from "node:path";
import {
  enterMatch,
  prepareRoster,
  fixedRoster,
  rosterCombo,
} from "./roster-acceptance.mjs";
export async function verifyV36(page, output, passed) {
  for (const c of ["sumi", "iwa", "rin"])
    for (const wall of ["left", "right"])
      for (const slot of [0, 1]) {
        await enterMatch(page, "local", slot ? [c, "qin"] : ["qin", c]);
        await prepareRoster(page, 90);
        await page.evaluate(
          ({ slot, wall }) => {
            const s = oneInch.arena,
              a = s.combat.fighters[slot],
              b = s.combat.fighters[1 - slot],
              dir = wall === "left" ? 1 : -1;
            a.x = wall === "left" ? 35 : 605;
            b.x = a.x + dir * 90;
            s.combat.face();
          },
          { slot, wall },
        );
        const back = slot
          ? wall === "left"
            ? "ArrowLeft"
            : "ArrowRight"
          : wall === "left"
            ? "KeyA"
            : "KeyD";
        await rosterCombo(page, back, slot ? "KeyK" : "KeyJ");
        const commitment = await page.evaluate(() => {
          const m = oneInch.characters.qin.moves.counter;
          return m.startup + m.active + 21;
        });
        await fixedRoster(page, commitment);
        const guard = slot ? "KeyI" : "KeyU";
        await page.keyboard.down(guard);
        if (c === "sumi" && wall === "right" && !slot) {
          await page.evaluate(() => {
            oneInch.arena.debug = true;
            oneInch.arena.draw(0);
          });
          await page.locator("#arena").screenshot({
            path: path.join(output, "wall-throw-whiff-exposed.png"),
          });
        }
        await page.keyboard.press(slot ? "KeyJ" : "KeyK");
        await fixedRoster(page, 16);
        await page.keyboard.up(guard);
        assert.equal(
          await page.evaluate((i) => oneInch.arena.combat.fighters[i].hp, slot),
          1000 -
            (await page.evaluate(
              (c) => oneInch.characters[c].moves.jab.damage,
              c,
            )),
          `${c}/${wall}/${slot}`,
        );
        assert.equal(
          await page.evaluate(() => oneInch.arena.combat.grapple),
          null,
        );
        if (c === "sumi" && wall === "right" && !slot)
          await page
            .locator("#arena")
            .screenshot({ path: path.join(output, "wall-throw-punished.png") });
      }
  passed(
    "V3.6 actual J/K punish wall throw whiffs with short and heavy jabs, on both walls and player slots, despite held guard",
  );
  await enterMatch(page, "local", ["iwa", "rin"]);
  await prepareRoster(page, 180);
  assert.deepEqual(
    await page.evaluate(() =>
      oneInch.arena.combat.fighters.map((f) => [f.hp, f.maxHp]),
    ),
    [
      [1120, 1120],
      [950, 950],
    ],
  );
  assert.ok(
    Math.abs(
      (await page
        .locator("#hp-0")
        .evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a)) - 1,
    ) < 1e-6,
  );
  await page.evaluate(() => {
    const g = oneInch.arena.combat;
    g.fighters[0].hp = 560;
    g.fighters[1].hp = 523;
    g.time = 1;
    oneInch.arena.step();
    oneInch.ui.render(true);
  });
  assert.equal(await page.evaluate(() => oneInch.arena.combat.winner), 1);
  passed(
    "V3.6 character HP and full health bars reset correctly; timeout compares percentage for unequal maximum health",
  );
  for (const c of ["haku", "sumi", "iwa", "lie", "yue", "rin", "arco", "qin"]) {
    await enterMatch(page, "local", [c, "haku"]);
    await prepareRoster(page, 180);
    await rosterCombo(page, "KeyD");
    const result = await page.evaluate(() => {
      const s = oneInch.arena,
        f = s.combat.fighters[0],
        m = oneInch.characters[f.character].moves.straight;
      for (let n = 0; n < 65; n++) {
        s.step();
        if (f.frame === m.startup - 1 && f.state === "attack") break;
      }
      const a = structuredClone(s.presentations[0].logicalPose);
      s.step();
      const b = s.presentations[0].logicalPose;
      s.draw(0);
      return Math.max(
        ...Object.keys(a)
          .filter((k) => Array.isArray(a[k]))
          .map((k) => Math.hypot(a[k][0] - b[k][0], a[k][1] - b[k][1])),
      );
    });
    assert.ok(result <= 14, `${c} first-contact pose pop ${result}`);
  }
  passed(
    "V3.6 eight styles ease into active contact in the real renderer without changing frame timing",
  );
  await page.evaluate(() => oneInch.ui.menu());
}
