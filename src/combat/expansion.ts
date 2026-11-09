import { MOVES } from "./data";
import type { Character } from "./characters";
import type { Move, MoveId } from "./types";
type NewId = "lie" | "yue" | "rin" | "arco" | "qin";
const ids: MoveId[] = ["jab", "straight", "upper", "sweep", "counter", "air"];
export type Technique = readonly [
  string,
  string,
  Move["limb"],
  number,
  number,
  number,
  number,
  number,
  number,
];
/** Every technique owns its contact trajectory and motion; no inherited kick drift on a punch. */
export function technique(id: MoveId, t: Technique): Move {
  const [
    name,
    english,
    limb,
    damage,
    startup,
    active,
    recovery,
    reach,
    travel,
  ] = t;
  const size: [number, number] =
    limb === "shoulder" ? [24, 24] : limb === "elbow" ? [18, 18] : [20, 20];
  const far = reach - size[0] / 2;
  const path = Array.from({ length: active }, (_, n) => {
    const t = active === 1 ? 1 : n / (active - 1);
    const x =
      id === "jab"
        ? far - Math.sin(t * Math.PI) * 2
        : id === "upper"
          ? n === 0
            ? Math.min(26, far)
            : far - Math.max(0, n - 1) * 2
          : Math.min(28, far) +
            (far - Math.min(28, far)) * Math.min(1, t * 1.5);
    const y =
      id === "upper"
        ? -60 - t * 52
        : id === "sweep"
          ? -10
          : id === "air"
            ? -42 + t * 12
            : limb === "knee"
              ? -56
              : limb === "shoulder"
                ? -58
                : -64;
    return [Math.round(x), Math.round(y)] as [number, number];
  });
  return {
    ...MOVES.jab,
    id,
    name,
    english,
    kind: "strike",
    limb,
    lowProfile: false,
    lowWindow: null,
    hurt: null,
    damage,
    startup,
    active,
    recovery,
    reach,
    size,
    path,
    level: id === "sweep" ? "low" : id === "air" ? "high" : "mid",
    hitstun: damage >= 95 ? 20 : damage >= 60 ? 16 : 11,
    blockstun: damage >= 95 ? 11 : damage >= 60 ? 9 : 7,
    push:
      limb === "shoulder"
        ? 27
        : id === "straight"
          ? 25
          : damage >= 90
            ? 22
            : 15,
    stop: damage >= 95 ? 10 : damage >= 60 ? 8 : 5,
    drift: travel / Math.max(1, startup - 3),
    driftStart: 3,
    driftEnd: startup,
    launch: id === "upper" ? -6.8 : 0,
    knockdown: id === "sweep" ? 16 : 0,
  };
}
const techniques: Record<NewId, readonly Technique[]> = {
  lie: [
    ["短摆肘", "SHORT ELBOW", "elbow", 42, 7, 3, 19, 52, 0],
    ["前蹬", "TEEP", "foot", 65, 11, 3, 28, 90, 0],
    ["进步冲膝", "STEP KNEE", "knee", 105, 10, 4, 32, 52, 12],
    ["低位胫扫", "LOW SHIN KICK", "foot", 75, 13, 4, 29, 82, 0],
    ["退步横肘", "RETREAT ELBOW", "elbow", 95, 17, 3, 34, 66, -8],
    ["飞膝", "FLYING KNEE", "knee", 85, 8, 4, 23, 50, 0],
  ],
  yue: [
    ["撑拳", "BRACING PUNCH", "hand", 40, 6, 3, 17, 58, 4],
    ["进步顶肘", "ADVANCING ELBOW", "elbow", 85, 11, 3, 28, 54, 18],
    ["提身挑肘", "RISING ELBOW", "elbow", 105, 10, 4, 33, 45, 6],
    ["震脚截腿", "STAMP CHECK", "foot", 65, 13, 3, 28, 75, 4],
    ["回身贴靠", "TURNING BODY CHECK", "shoulder", 110, 18, 3, 36, 66, 12],
    ["腾空劈山掌", "AIR SPLITTING PALM", "hand", 75, 8, 4, 24, 60, 0],
  ],
  rin: [
    ["刻突", "KIZAMI ZUKI", "hand", 33, 5, 2, 16, 58, 0],
    ["追突", "OI ZUKI", "hand", 88, 12, 3, 29, 78, 16],
    ["上扬里拳", "RISING BACKFIST", "hand", 90, 8, 4, 30, 44, 0],
    ["足扫", "ASHI BARAI", "foot", 58, 12, 3, 27, 72, 0],
    ["引步逆突", "RETREAT GYAKU ZUKI", "hand", 95, 16, 3, 36, 90, -18],
    ["飞身前蹴", "AIR MAE GERI", "foot", 65, 7, 4, 22, 62, 0],
  ],
  arco: [
    ["半月前摆", "MEIA LUA DE FRENTE", "foot", 38, 8, 3, 20, 64, 0],
    ["正蹬", "BENCAO", "foot", 78, 13, 4, 30, 88, 8],
    ["手撑倒踢", "SCORPION KICK", "foot", 100, 12, 4, 34, 50, 0],
    ["贴地勾扫", "RASTEIRA", "foot", 70, 15, 4, 33, 85, 0],
    ["俯身旋踢", "MEIA LUA DE COMPASSO", "foot", 108, 22, 4, 40, 98, -8],
    ["腾空回旋", "AIR ARMADA", "foot", 85, 10, 5, 28, 72, 0],
  ],
  qin: [
    ["迎面直拳", "INTERCEPT JAB", "hand", 35, 6, 3, 17, 56, 0],
    ["垫步侧踹", "STEP SIDE KICK", "foot", 72, 11, 3, 27, 82, 10],
    ["高位摆腿", "RISING SWING KICK", "foot", 100, 12, 4, 34, 56, 0],
    ["低扫截腿", "LOW CHECK", "foot", 65, 12, 4, 28, 80, 0],
    ["抱腰别摔", "BODY LOCK THROW", "hand", 130, 18, 2, 38, 42, 0],
    ["腾空劈腿", "AIR AXE KICK", "foot", 70, 8, 5, 24, 60, 0],
  ],
};
function moves(id: NewId): Record<MoveId, Move> {
  const out = Object.fromEntries(
    ids.map((move, n) => [move, technique(move, techniques[id][n])]),
  ) as Record<MoveId, Move>;
  if (id === "lie") {
    out.straight.push = 34;
    out.upper.launch = -6.6;
    out.upper.path = [
      [28, -55],
      [42, -64],
      [40, -72],
      [38, -77],
    ];
  }
  if (id === "yue") {
    out.jab.push = 10;
    out.straight.push = 17;
    out.upper.path = [
      [26, -60],
      [36, -73],
      [34, -87],
      [31, -96],
    ];
    out.counter.hurt = { x: -22, y: -94, w: 83, h: 94 };
  }
  if (id === "arco") {
    out.counter.lowWindow = [6, 18];
    out.sweep.lowWindow = [6, 19];
    out.upper.lowWindow = [4, 10];
    out.counter.hurt = { x: -30, y: -94, w: 128, h: 94 };
    out.counter.hurtWindow = [22, 40];
    out.counter.path = [
      [28, -48],
      [60, -51],
      [88, -52],
      [86, -52],
    ];
    out.upper.hurt = { x: -26, y: -122, w: 86, h: 122 };
    out.upper.hurtWindow = [12, 28];
  }
  if (id === "qin") {
    out.counter.kind = "throw";
    out.counter.launch = 0;
    out.counter.knockdown = 0;
  }
  return out;
}
const info: Record<
  NewId,
  [
    string,
    string,
    string,
    string,
    string,
    string,
    number,
    number,
    number,
    number,
    number,
  ]
> = {
  lie: [
    "烈",
    "LIE",
    "泰拳 · 肘膝压迫",
    "以膝截步，以肘收寸。",
    "前蹬拦截 · 肘膝短打",
    "回撤慢，肘膝要近身，重腿收势长",
    1.55,
    1.2,
    2,
    30,
    30,
  ],
  yue: [
    "岳",
    "YUE",
    "八极拳 · 进步肘靠",
    "进半步，发整劲。",
    "进步顶肘 · 沉身贴靠",
    "进身暴露躯干，长收势需要判断",
    1.6,
    1.25,
    2,
    32,
    32,
  ],
  rin: [
    "凛",
    "RIN",
    "空手道 · 进退截击",
    "一线进退，一击即收。",
    "追突惩罚 · 引步逆突",
    "持续压迫弱，突进挥空有破绽",
    1.85,
    1.65,
    2.25,
    28,
    30,
  ],
  arco: [
    "弧",
    "ARCO",
    "卡波耶拉 · 低姿旋踢",
    "以弧绕线，随步换势。",
    "手撑旋踢 · 有限低姿闪避",
    "起手明显，伸腿仍暴露，旋踢收势长",
    1.8,
    1.45,
    2.35,
    28,
    30,
  ],
  qin: [
    "擒",
    "QIN",
    "散打 · 拳腿摔投",
    "拳腿开路，近身作决断。",
    "侧踹接近 · 42px近身投",
    "投空破绽大，起跳退开抢先可反制",
    1.7,
    1.25,
    2.1,
    32,
    32,
  ],
};
export const EXPANSION = Object.fromEntries(
  (Object.keys(info) as NewId[]).map((id) => {
    const [
      name,
      english,
      style,
      description,
      strength,
      weakness,
      speed,
      retreat,
      jumpSpeed,
      hurtWidth,
      bodyWidth,
    ] = info[id];
    return [
      id,
      {
        id,
        health: 1000,
        name,
        english,
        style,
        description,
        strength,
        weakness,
        speed,
        retreat,
        jumpSpeed,
        hurtWidth,
        bodyWidth,
        moves: moves(id),
      },
    ];
  }),
) as Record<NewId, Character>;
