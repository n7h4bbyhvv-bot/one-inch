import { test } from "node:test";
import assert from "node:assert/strict";
import { Combat } from "../src/combat/engine";
import { MOVES, RULES, totalFrames } from "../src/combat/data";
import { hitbox, hurtbox, toWorld } from "../src/combat/geometry";
import { NEUTRAL as N, type Intent, type MoveId } from "../src/combat/types";
import { FixedClock } from "../src/combat/clock";
export function fight(gap = 45) {
  const g = new Combat();
  g.phase = "fight";
  g.fighters[0].x = 300 - gap / 2;
  g.fighters[1].x = 300 + gap / 2;
  return g;
}
const tick = (g: Combat, n: number, a: Intent = N, b: Intent = N) => {
  for (let i = 0; i < n; i++) g.step([a, b]);
};
const attack = (id: MoveId, facing = 1): Intent => ({
  ...N,
  attack: true,
  x: id === "straight" ? facing : id === "counter" ? -facing : 0,
  up: id === "upper",
  down: id === "sweep",
});
function start(g: Combat, id: MoveId, player = 0) {
  if (id === "air") {
    g.fighters[player].y = -25;
    g.fighters[player].state = "jump";
  }
  const pair: [Intent, Intent] = [{ ...N }, { ...N }];
  pair[player] = attack(id, g.fighters[player].facing);
  g.step(pair);
}
for (const id of Object.keys(MOVES) as MoveId[]) {
  test(`A ${id}: mirror replay has identical position, startup, contact and damage`, () => {
    const a = fight(40),
      b = fight(40);
    start(a, id, 0);
    start(b, id, 1);
    for (let n = 0; n < 100; n++) {
      a.step([N, N]);
      b.step([N, N]);
      const x = a.fighters[0],
        y = b.fighters[1],
        dx = a.fighters[1],
        dy = b.fighters[0];
      assert.ok(Math.abs(x.x - (600 - y.x)) < 1e-8);
      assert.equal(x.y, y.y);
      assert.equal(x.frame, y.frame);
      assert.equal(x.state, y.state);
      assert.equal(dx.hp, dy.hp);
      assert.equal(a.hitstop, b.hitstop);
    }
  });
  test(`B ${id}: inside touches; exact edge and outside do not`, () => {
    for (const offset of [-0.01, 0, 0.01]) {
      const g = fight(150),
        f = g.fighters[0],
        other = g.fighters[1],
        m = MOVES[id];
      f.x = 200;
      f.state = "attack";
      f.move = id;
      f.frame = m.startup - 1;
      const end = m.path[0][0] + m.size[0] / 2;
      other.x = 200 + end + 14 + offset;
      g.step([N, N]);
      assert.equal(other.hp < RULES.hp, offset < 0);
    }
  });
}
test("A local rectangles mirror precisely around the shared world origin", () => {
  const f = fight().fighters[0],
    r = { x: 31, y: -70, w: 18, h: 16 };
  const right = toWorld(f, r);
  f.facing = -1;
  const left = toWorld(f, r);
  assert.equal(right.x + right.w - f.x, f.x - left.x);
  assert.equal(left.y, right.y);
});
test("C uppercut hits airborne approach and launches grounded opponents, but whiffs at long range", () => {
  const g = fight(38);
  g.fighters[1].y = -70;
  g.fighters[1].state = "jump";
  start(g, "upper");
  tick(g, 20);
  assert.ok(g.fighters[1].hp < 1000);
  assert.ok(g.fighters[1].vy < 0 || g.fighters[1].y < 0);
  const h = fight(38);
  start(h, "upper");
  tick(h, 12);
  assert.equal(h.fighters[1].hp, 1000 - MOVES.upper.damage);
  assert.ok(h.fighters[1].y < 0);
  const far = fight(100);
  start(far, "upper");
  tick(far, 50);
  assert.equal(far.fighters[1].hp, 1000);
  assert.equal(far.fighters[0].result, "whiff");
});
test("D complete guard height matrix and back direction after side swap", () => {
  for (const swapped of [false, true])
    for (const id of ["jab", "straight", "upper", "sweep", "air"] as MoveId[])
      for (const low of [false, true]) {
        const g = fight(32);
        if (swapped) {
          const [a, b] = g.fighters;
          [a.x, b.x] = [b.x, a.x];
          g.face();
        }
        const guard = { ...N, x: -g.fighters[1].facing, down: low };
        if (id === "air") {
          g.fighters[0].y = -15;
          g.fighters[0].state = "jump";
        }
        g.step([attack(id, g.fighters[0].facing), guard]);
        tick(g, 20, N, guard);
        const blocks = id === "sweep" ? low : id === "air" ? !low : true;
        assert.equal(
          g.fighters[1].hp === 1000,
          blocks,
          `${id} low=${low} swapped=${swapped}`,
        );
      }
  const g = fight(36);
  g.step([attack("sweep"), { ...N, down: true }]);
  tick(g, 16, N, { ...N, down: true });
  assert.equal(
    g.fighters[1].hp,
    1000 - MOVES.sweep.damage,
    "down alone is not crouch guard",
  );
});
test("E turning kick retreats its actual collider before striking and is punishable", () => {
  const g = fight(45),
    x = g.fighters[0].x;
  start(g, "counter");
  tick(g, 6);
  assert.equal(g.fighters[0].x, x - 12);
  assert.equal(hurtbox(g.fighters[0]).x, x - 12 - 14);
  tick(g, 18);
  assert.equal(g.fighters[1].hp, 1000 - MOVES.counter.damage);
  assert.equal(g.fighters[0].state, "attack");
});
test("F jump grace, no repeat while held, single air attack and proper landing", () => {
  const g = fight(200);
  tick(g, 3, { ...N, up: true });
  assert.equal(g.fighters[0].y, 0);
  tick(g, 1, { ...N, up: true });
  assert.ok(g.fighters[0].vy < 0);
  g.step([{ ...N, up: true, attack: true }, N]);
  assert.equal(g.fighters[0].move, "air");
  tick(g, 50, { ...N, up: true, attack: true });
  assert.equal(g.fighters[0].y, 0);
  assert.equal(g.fighters[0].airUsed, false);
  assert.notEqual(g.fighters[0].state, "jump");
});
test("F jumps can cross over without walking through bodies; facing correct on landing", () => {
  const g = fight(65);
  tick(g, 4, { ...N, up: true, x: 1 });
  tick(g, 40, { ...N, up: true });
  assert.ok(g.fighters[0].x > g.fighters[1].x);
  assert.equal(g.fighters[0].facing, -1);
});
test("G up then attack and attack then up both select ground uppercut", () => {
  for (const order of [0, 1]) {
    const g = fight(150);
    g.step([order ? { ...N, attack: true } : { ...N, up: true }, N]);
    g.step([order ? { ...N, up: true } : { ...N, up: true, attack: true }, N]);
    assert.equal(g.fighters[0].move, "upper");
    assert.equal(g.fighters[0].y, 0);
    tick(g, 5, N);
    assert.equal(g.fighters[0].move, "upper");
  }
});
test("H fixed stepping agrees at 30, 60, 144Hz including jumps, commands and hits", () => {
  const results = [30, 60, 144].map((hz) => {
    const g = fight(120),
      clock = new FixedClock();
    for (let i = 0; i < hz * 8; i++)
      clock.update(1000 / hz, () => {
        const t = g.tick;
        g.step([
          {
            ...N,
            x: t % 150 < 50 ? 1 : -1,
            up: t % 90 < 12,
            attack: t % 31 === 0,
          },
          { ...N, x: -1, attack: t % 43 === 0 },
        ]);
      });
    return JSON.stringify(g.fighters) + g.time;
  });
  assert.equal(results[0], results[1]);
  assert.equal(results[1], results[2]);
});
test("I 100 KO/rematches reset HP, air motion, buffers, flash and arbiter", () => {
  const g = fight();
  for (let i = 0; i < 100; i++) {
    g.phase = "fight";
    g.fighters[1].hp = MOVES.jab.damage;
    g.fighters[0].x = 280;
    g.fighters[1].x = 320;
    start(g, "jab");
    tick(g, 12);
    assert.equal(g.phase, "over");
    assert.equal(g.winner, 0);
    g.reset(i % 2 === 1);
    assert.ok(
      g.fighters.every(
        (f) =>
          f.hp === 1000 && f.y === 0 && !f.buffer && !f.flash && !f.airUsed,
      ),
    );
    assert.equal(g.arbiters[0].pending, null);
  }
});
test("J symmetric same-frame trades and double KO do not favor processing order", () => {
  const g = fight(40);
  g.fighters.forEach((f) => (f.hp = MOVES.jab.damage));
  g.step([attack("jab"), attack("jab", -1)]);
  tick(g, 10);
  assert.deepEqual(
    g.fighters.map((f) => f.hp),
    [0, 0],
  );
  assert.equal(g.winner, null);
});
test("J body walls stable, no permanent pressure stun, every swing only hits once", () => {
  const g = fight(40);
  g.time = 10000;
  g.fighters[1].hp = 10000;
  let longest = 0,
    stun = 0,
    free = 0,
    hits = 0;
  for (let i = 0; i < 1500; i++) {
    g.fighters[0].x = g.fighters[1].x - 40;
    g.step([{ ...N, attack: i % 2 === 0 }, N]);
    hits += g.events.filter((e) => e.kind === "hit").length;
    if (g.fighters[1].state === "hitstun") stun++;
    else {
      longest = Math.max(longest, stun);
      stun = 0;
      free++;
    }
    assert.ok(g.fighters.every((f) => f.x >= 35 && f.x <= 605));
  }
  assert.ok(hits > 10 && hits < 80);
  assert.ok(longest < 65);
  assert.ok(free > 250);
});
test("J landing can be punished, sweep misses an elevated target, attack frame windows are exact", () => {
  const g = fight(40);
  g.fighters[1].y = -80;
  g.fighters[1].state = "jump";
  start(g, "sweep");
  tick(g, 16);
  assert.equal(g.fighters[1].hp, 1000);
  const h = fight(40);
  h.fighters[1].state = "landing";
  h.fighters[1].stun = 5;
  const f = h.fighters[0];
  f.state = "attack";
  f.move = "jab";
  f.frame = 4;
  h.step([N, N]);
  assert.equal(h.fighters[1].hp, 1000 - MOVES.jab.damage);
  for (const id of Object.keys(MOVES) as MoveId[]) {
    f.move = id;
    f.state = "attack";
    const m = MOVES[id];
    for (let n = 0; n < totalFrames(m); n++) {
      f.frame = n;
      assert.equal(
        Boolean(hitbox(f)),
        n >= m.startup && n < m.startup + m.active,
      );
    }
  }
});

test("B all ground moves connect at minimum body spacing, including a cornered backstep", () => {
  for (const id of [
    "jab",
    "straight",
    "upper",
    "sweep",
    "counter",
  ] as MoveId[]) {
    const g = fight(30);
    start(g, id);
    tick(g, 28);
    assert.ok(g.fighters[1].hp < 1000, id);
  }
  const g = fight(30);
  g.fighters[0].x = 35;
  g.fighters[1].x = 65;
  start(g, "counter");
  tick(g, 30);
  assert.equal(g.fighters[1].hp, 1000 - MOVES.counter.damage);
});

test("B full execution: maximal reach includes deliberate movement, with no contact at or outside boundary", () => {
  for (const id of Object.keys(MOVES) as MoveId[]) {
    const m = MOVES[id],
      reach =
        Math.max(...m.path.map((p) => p[0])) +
        m.size[0] / 2 +
        14 +
        m.drift * (m.driftEnd - m.driftStart);
    for (const delta of [-0.05, 0, 0.05]) {
      const g = fight(150);
      g.fighters[0].x = 200;
      g.fighters[1].x = 200 + reach + delta;
      start(g, id);
      tick(g, 75);
      assert.equal(g.fighters[1].hp < 1000, delta < 0, `${id} delta=${delta}`);
    }
  }
});

test("J crouching hit keeps its low hurtbox and backstep has no universal invulnerability", () => {
  const g = fight(35);
  g.step([attack("jab"), { ...N, down: true }]);
  tick(g, 9, N, { ...N, down: true });
  assert.equal(g.fighters[1].state, "hitstun");
  assert.equal(hurtbox(g.fighters[1]).h, 61);
  const h = fight(40);
  h.step([attack("counter"), attack("straight", -1)]);
  tick(h, 12);
  assert.ok(h.fighters[0].hp < 1000);
  assert.equal(h.fighters[0].state, "hitstun");
});
