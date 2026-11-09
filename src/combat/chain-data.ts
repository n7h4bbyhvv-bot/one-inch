import { MOVES } from "./data";
import type { CharacterId, Move } from "./types";
type Entry = readonly [
  string,
  Move["limb"],
  number,
  number,
  number,
  number,
  boolean?,
];
const rows: Record<CharacterId, readonly [Entry, Entry]> = {
  haku: [
    ["踏身侧踹", "foot", 5, 58, 78, 0],
    ["旋身横踢", "foot", 7, 90, 94, 0],
  ],
  sumi: [
    ["后手直拳", "hand", 4, 56, 76, 0],
    ["收身摆拳", "hand", 6, 84, 84, 0],
  ],
  iwa: [
    ["踏掌押进", "hand", 6, 70, 90, 8],
    ["重掌送出", "hand", 8, 100, 102, 0],
  ],
  lie: [
    ["垫步顶膝", "knee", 5, 64, 48, 26],
    ["横肘送击", "elbow", 7, 92, 60, 24],
  ],
  yue: [
    ["进身盘肘", "elbow", 5, 66, 52, 26],
    ["转身沉靠", "shoulder", 7, 98, 56, 28],
  ],
  rin: [
    ["逆突进击", "hand", 5, 60, 80, 4],
    ["踏步中段蹴", "foot", 7, 88, 92, 0],
  ],
  arco: [
    ["进身正蹬", "foot", 6, 64, 88, 0],
    ["横摆回旋", "foot", 8, 96, 104, 0],
  ],
  qin: [
    ["进步掌击", "hand", 5, 60, 78, 2],
    ["侧踹送离", "foot", 7, 88, 94, 0],
  ],
  zhen: [
    ["中线换拳", "hand", 4, 48, 72, 0],
    ["截膝收势", "foot", 6, 76, 86, 0, true],
  ],
  lan: [
    ["进步推掌", "hand", 6, 58, 84, 0],
    ["按掌送出", "hand", 8, 90, 100, 0],
  ],
  bian: [
    ["交臂通掌", "hand", 6, 64, 94, 0],
    ["回身长劈", "hand", 8, 96, 110, 0],
  ],
  gou: [
    ["换手崩拳", "hand", 4, 52, 78, 0],
    ["勾踢截势", "foot", 6, 82, 90, 0, true],
  ],
  botte: [
    ["直线刺踹", "foot", 5, 54, 90, 0],
    ["靴尖横扫", "foot", 7, 82, 104, 0, true],
  ],
  musubi: [
    ["襟前双推", "hand", 5, 52, 78, 4],
    ["进步扫足", "foot", 7, 84, 92, 0, true],
  ],
  ying: [
    ["进身挑肘", "elbow", 5, 56, 48, 30],
    ["转腰外绊", "foot", 7, 86, 92, 0, true],
  ],
  bo: [
    ["蹬步顶肩", "shoulder", 5, 60, 52, 28],
    ["踝绊送离", "foot", 7, 88, 92, 0, true],
  ],
};
export const CHAIN_RULES = {
  buffer: 6,
  maxWindow: 10,
  display: 75,
  scales: [1, 0.75, 0.5] as const,
} as const;
export const CHAIN_MOVES = Object.fromEntries(
  Object.entries(rows).map(([c, entries]) => [
    c,
    entries.map(
      ([name, limb, startup, damage, reach, travel, low], i): Move => {
        const size: readonly [number, number] =
          limb === "shoulder"
            ? [24, 24]
            : limb === "elbow"
              ? [18, 18]
              : [20, 20];
        const far = reach - size[0] / 2,
          y = low
            ? -12
            : limb === "shoulder"
              ? -58
              : limb === "knee"
                ? -56
                : -62;
        const m: Move = {
          ...MOVES.jab,
          id: "jab",
          name,
          english: `CHAIN ${i + 2}`,
          kind: "strike",
          limb,
          startup,
          active: 3,
          recovery: i === 0 ? 22 : 32,
          damage,
          reach,
          hitstun: i === 0 ? 18 : 12,
          blockstun: 7,
          push: i === 0 ? 4 : 36,
          stop: i === 0 ? 7 : 10,
          level: low ? "low" : "mid",
          path: [
            [Math.min(42, far), y],
            [(Math.min(42, far) + far) / 2, y],
            [far, y],
          ],
          size,
          drift: travel / Math.max(1, startup - 1),
          driftStart: 1,
          driftEnd: startup,
          launch: 0,
          knockdown: i === 0 ? 0 : 20,
          lowProfile: false,
          lowWindow: null,
          hurt: null,
          hurtWindow: null,
        };
        if (limb === "foot") m.limbHurt = { hold: 0, fold: [20, -30] };
        if (limb === "shoulder" || limb === "elbow") {
          m.hurt = { x: -18, y: -94, w: 78, h: 94 };
          m.hurtWindow = [startup, startup + 15];
        }
        if (c === "bian") {
          m.hurt = { x: -16, y: -96, w: 64, h: 96 };
          m.hurtWindow = [startup, startup + m.active + m.recovery];
          m.hurtFollow = true;
          m.limbHurt = { hold: 18, fold: [46, -59] };
        }
        return m;
      },
    ),
  ]),
) as Record<CharacterId, [Move, Move]>;
