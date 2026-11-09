import { test } from "node:test";
import assert from "node:assert/strict";
import {
  Input,
  BINDINGS,
  DEFAULT_BINDINGS,
  ALTERNATIVE_BINDINGS,
  bindingError,
  migrateLegacyBindings,
} from "../src/game/input";
import { Combat } from "../src/combat/engine";
import { NEUTRAL as N, type MoveId } from "../src/combat/types";
import { Arbiter } from "../src/combat/arbiter";
test("V1.1 defaults use J/K attacks with the original movement keys", () => {
  assert.deepEqual(DEFAULT_BINDINGS, [
    {
      up: "KeyW",
      left: "KeyA",
      down: "KeyS",
      right: "KeyD",
      attack: "KeyJ",
      defend: "KeyU",
    },
    {
      up: "ArrowUp",
      left: "ArrowLeft",
      down: "ArrowDown",
      right: "ArrowRight",
      attack: "KeyK",
      defend: "KeyI",
    },
  ]);
});
test("V1.1 upgrades saved attacks while preserving movement and the original data", () => {
  const old = DEFAULT_BINDINGS.map((b, i) => ({
    ...b,
    attack: i ? "KeyL" : "KeyF",
  }));
  old[0].up = "KeyE";
  const before = JSON.stringify(old),
    next = migrateLegacyBindings(old);
  assert.equal(next[0].attack, "KeyJ");
  assert.equal(next[1].attack, "KeyK");
  assert.equal(next[0].up, "KeyE");
  assert.equal(JSON.stringify(old), before);
});
test("V1.1 migration does not introduce a collision with a custom movement layout", () => {
  assert.deepEqual(
    migrateLegacyBindings(ALTERNATIVE_BINDINGS),
    ALTERNATIVE_BINDINGS,
  );
});
test("G both default players can tap every ground move and jump independently", () => {
  for (let player = 0; player < 2; player++)
    for (const id of [
      "jab",
      "straight",
      "upper",
      "sweep",
      "counter",
    ] as MoveId[]) {
      const input = new Input(false),
        g = new Combat();
      g.phase = "fight";
      const b = BINDINGS[player],
        facing = g.fighters[player].facing;
      const key =
        id === "straight"
          ? facing === 1
            ? b.right
            : b.left
          : id === "counter"
            ? facing === 1
              ? b.left
              : b.right
            : id === "upper"
              ? b.up
              : id === "sweep"
                ? b.down
                : null;
      if (key) input.press(key);
      input.press(b.attack);
      input.release(b.attack);
      if (key) input.release(key);
      for (let n = 0; n < 4; n++) g.step([input.read(0), input.read(1)]);
      assert.equal(g.fighters[player].move, id);
      assert.equal(g.fighters[1 - player].move, null);
    }
  for (let p = 0; p < 2; p++) {
    const i = new Input(false),
      g = new Combat();
    g.phase = "fight";
    i.press(BINDINGS[p].up);
    i.release(BINDINGS[p].up);
    for (let n = 0; n < 6; n++) g.step([i.read(0), i.read(1)]);
    assert.ok(g.fighters[p].y < 0);
  }
});
test("G held attacks never repeat, players can press simultaneously and opposing directions cancel", () => {
  const i = new Input(false);
  i.press("KeyJ");
  i.press("KeyK");
  assert.ok(i.read(0).attack && i.read(1).attack);
  i.press("KeyJ");
  assert.equal(i.read(0).attack, false);
  i.clear();
  i.press("KeyA");
  i.press("KeyD");
  assert.equal(i.read(0).x, 0);
  i.clear();
  assert.deepEqual(i.read(0), N);
});
test("G rebindings reject collisions and reserved keys and both presets are valid", () => {
  assert.equal(bindingError(DEFAULT_BINDINGS), null);
  assert.equal(bindingError(ALTERNATIVE_BINDINGS), null);
  const conflict = DEFAULT_BINDINGS.map((b) => ({ ...b }));
  conflict[1].attack = "KeyJ";
  assert.match(bindingError(conflict)!, /冲突/);
  const i = new Input(false);
  assert.equal(i.setBindings(ALTERNATIVE_BINDINGS), null);
  i.press("KeyQ");
  assert.ok(i.read(0).attack);
  i.setBindings(DEFAULT_BINDINGS);
});
test("G direction and attack tolerate either order for two frames, then lock", () => {
  for (let offset = 0; offset <= 2; offset++) {
    const a = new Arbiter();
    a.read({ ...N, attack: true }, 1, false);
    for (let n = 0; n < offset; n++) a.read(N, 1, false);
    const result = a.read({ ...N, down: true }, 1, false);
    if (offset < 2) assert.equal(result.move, "sweep");
    else assert.equal(result.move, null);
  }
  const a = new Arbiter();
  assert.equal(
    a.read({ ...N, up: true, attack: true }, 1, false).move,
    "upper",
  );
  assert.equal(a.read({ ...N, x: 1 }, 1, false).move, null);
});
test("G fast tapping does not starve a pending neutral jab", () => {
  const a = new Arbiter();
  a.read({ ...N, attack: true }, 1, false);
  a.read(N, 1, false);
  assert.equal(a.read({ ...N, attack: true }, 1, false).move, "jab");
});

test("V1.2 defense keys are held actions, independent for both players and released immediately", () => {
  const input = new Input(false);
  input.press("KeyU");
  input.press("KeyI");
  assert.ok(input.read(0).defend && input.read(1).defend);
  input.press("KeyD");
  input.release("KeyU");
  assert.equal(input.read(0).defend, false);
  assert.equal(input.read(1).defend, true);
  input.clear();
  assert.equal(input.read(1).defend, false);
});
test("V1.2 migrates old layouts by adding unused defense keys without changing movement or attacks", () => {
  const old = [
    { up: "KeyW", left: "KeyA", down: "KeyS", right: "KeyD", attack: "KeyJ" },
    {
      up: "ArrowUp",
      left: "ArrowLeft",
      down: "ArrowDown",
      right: "ArrowRight",
      attack: "KeyK",
    },
  ];
  const next = migrateLegacyBindings(old, false);
  assert.deepEqual(next, DEFAULT_BINDINGS);
  assert.equal(bindingError(next), null);
  const custom = old.map((b) => ({ ...b }));
  custom[0].up = "KeyU";
  custom[1].attack = "KeyI";
  const upgraded = migrateLegacyBindings(custom, false);
  assert.equal(upgraded[0].up, "KeyU");
  assert.equal(upgraded[1].attack, "KeyI");
  assert.equal(bindingError(upgraded), null);
  assert.notEqual(upgraded[0].defend, "KeyU");
  assert.notEqual(upgraded[1].defend, "KeyI");
});
test("V1.2 defense bindings participate in conflict checks and can be rebound", () => {
  const input = new Input(false),
    bindings = DEFAULT_BINDINGS.map((b) => ({ ...b }));
  bindings[0].defend = "KeyK";
  assert.match(input.setBindings(bindings)!, /冲突/);
  bindings[0].defend = "KeyO";
  assert.equal(input.setBindings(bindings), null);
  input.press("KeyO");
  assert.equal(input.read(0).defend, true);
  input.setBindings(DEFAULT_BINDINGS);
});
