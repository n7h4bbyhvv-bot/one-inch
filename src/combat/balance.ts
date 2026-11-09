import type { Character } from "./characters";
import type { CharacterId, Move, MoveId } from "./types";
type Changes = Partial<Pick<Move, "damage" | "startup" | "recovery" | "reach">>;
const patch: Record<
  "haku" | "sumi" | "iwa" | "lie" | "yue" | "rin" | "arco" | "qin",
  { health: number; moves: Partial<Record<MoveId, Changes>> }
> = {
  haku: {
    health: 1000,
    moves: {
      jab: { damage: 33 },
      straight: { damage: 72, startup: 10, recovery: 24 },
      upper: { damage: 108 },
      sweep: { damage: 62 },
      counter: { damage: 96 },
      air: { damage: 58 },
    },
  },
  sumi: {
    health: 970,
    moves: {
      jab: { damage: 30, reach: 52 },
      straight: { damage: 64, reach: 74 },
      upper: { damage: 96, reach: 42 },
      sweep: { damage: 54, reach: 59 },
      counter: { damage: 80, reach: 82 },
      air: { damage: 50, reach: 50 },
    },
  },
  iwa: {
    health: 1120,
    moves: {
      jab: { startup: 6, recovery: 17 },
      straight: { startup: 13, recovery: 30, damage: 100 },
      upper: { startup: 12, recovery: 34, damage: 116 },
      sweep: { startup: 15, recovery: 30 },
      counter: { startup: 28, recovery: 42, damage: 118 },
      air: { startup: 9 },
    },
  },
  lie: {
    health: 1020,
    moves: {
      jab: { startup: 8, damage: 40 },
      straight: { startup: 12, damage: 62, reach: 88 },
      upper: { startup: 10, damage: 100 },
      sweep: { startup: 13, damage: 72 },
      counter: { startup: 18, recovery: 38, damage: 90 },
      air: { damage: 78 },
    },
  },
  yue: {
    health: 1060,
    moves: {
      jab: { startup: 5, reach: 60 },
      straight: { startup: 9, reach: 58 },
      upper: { startup: 9, reach: 48 },
      sweep: { startup: 12, reach: 78 },
      counter: { startup: 17, reach: 68 },
      air: { startup: 7, reach: 62 },
    },
  },
  rin: {
    health: 950,
    moves: {
      jab: { damage: 31, reach: 56 },
      straight: { startup: 13, recovery: 32, damage: 82, reach: 76 },
      upper: { damage: 86 },
      sweep: { recovery: 28 },
      counter: { startup: 18, recovery: 40, damage: 88, reach: 86 },
      air: { damage: 62 },
    },
  },
  arco: {
    health: 1000,
    moves: {
      jab: { startup: 7 },
      straight: { startup: 12 },
      upper: { startup: 11, recovery: 32 },
      sweep: { startup: 14, recovery: 31 },
      counter: { startup: 24, recovery: 44, damage: 100, reach: 94 },
      air: { startup: 9, damage: 80 },
    },
  },
  qin: {
    health: 1000,
    moves: {
      jab: { damage: 33 },
      straight: { damage: 68 },
      upper: { damage: 95 },
      counter: { startup: 12, recovery: 52, reach: 64, damage: 145 },
      air: { damage: 65 },
    },
  },
};
/** Apply one explicit balance pass while preserving authored travel and shared visual/contact paths. */
export function applyBalance(roster: Record<CharacterId, Character>) {
  for (const id of Object.keys(patch) as (keyof typeof patch)[]) {
    const c = roster[id],
      p = patch[id];
    c.health = p.health;
    for (const move of Object.keys(p.moves) as MoveId[]) {
      const m = c.moves[move],
        changes = p.moves[move]!;
      const travel = m.drift * (m.driftEnd - m.driftStart),
        oldStartup = m.startup;
      if (changes.reach !== undefined) {
        const far = Math.max(...m.path.map((p) => p[0])),
          ratio = (changes.reach - m.size[0] / 2) / far;
        m.path = m.path.map(([x, y]) => [x * ratio, y]);
      }
      Object.assign(m, changes);
      if (changes.startup !== undefined) {
        m.driftEnd = Math.min(m.driftEnd, m.startup);
        m.driftStart = Math.min(m.driftStart, Math.max(0, m.driftEnd - 1));
        m.drift = travel / Math.max(1, m.driftEnd - m.driftStart);
        if (m.hurtWindow)
          m.hurtWindow = [
            m.hurtWindow[0] + m.startup - oldStartup,
            m.hurtWindow[1] + m.startup - oldStartup,
          ];
      }
    }
  }
  roster.iwa.hurtWidth = 44;
  roster.iwa.bodyWidth = 40;
  roster.iwa.speed = 1.45;
  roster.iwa.retreat = 1.1;
  const grab = roster.qin.moves.counter;
  grab.active = 4;
  grab.path = Array.from({ length: grab.active }, () => [48, -38] as const);
  grab.hurt = { x: -16, y: -82, w: 72, h: 82 };
  grab.hurtWindow = [grab.startup, grab.startup + grab.active + 32];
  roster.qin.strength = "拳腿接近 · 64px近身投";
  roster.qin.weakness = "投空前探暴露，52F收招可被追击";
}
