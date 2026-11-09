import { strikePoint } from "../combat/data";
import { CHARACTERS } from "../combat/characters";
import { CHAIN_MOVES } from "../combat/chain-data";
import { chainKeys } from "./chain-keys";
import {
  expandedStances,
  makeExpandedKeys,
  type NewStyle,
} from "./expanded-keys";
import { throwPose } from "./throw-motion";
import { waveStances, makeWaveKeys } from "./wave-keys";
import type { WaveId } from "../combat/second-wave";
import { makeStyleKeys } from "./style-keys";
import type { CharacterId, Fighter, MoveId } from "../combat/types";
export type P = [number, number];
export interface Pose {
  turn: number;
  palm: number;
  head: P;
  shoulder: P;
  hip: P;
  elbow: P;
  hand: P;
  rearElbow: P;
  rearHand: P;
  knee: P;
  foot: P;
  rearKnee: P;
  rearFoot: P;
}
export const base: Pose = {
  turn: 0,
  palm: 0,
  head: [1, -83],
  shoulder: [0, -66],
  hip: [-6, -37],
  elbow: [23, -53],
  hand: [29, -69],
  rearElbow: [-15, -51],
  rearHand: [8, -60],
  knee: [13, -20],
  foot: [28, 0],
  rearKnee: [-21, -20],
  rearFoot: [-28, 0],
};
const pose = (p: Partial<Pose>): Pose => ({ ...base, ...p });
export const poses: Record<string, Pose[]> = {
  idle: [
    base,
    pose({
      head: [1, -82],
      shoulder: [0, -65],
      elbow: [24, -52],
      hand: [30, -68],
    }),
    pose({
      head: [1, -81],
      shoulder: [0, -64],
      hip: [-6, -36],
      hand: [29, -67],
    }),
    pose({ head: [1, -82], shoulder: [0, -65], hand: [28, -68] }),
  ],
  walk: [
    base,
    pose({
      rearKnee: [-11, -21],
      rearFoot: [-15, -1],
      knee: [15, -21],
      foot: [30, 0],
    }),
    pose({
      rearKnee: [-5, -24],
      rearFoot: [-4, -4],
      knee: [16, -20],
      foot: [28, 0],
      head: [3, -82],
    }),
    pose({
      rearKnee: [-13, -21],
      rearFoot: [-20, 0],
      knee: [8, -20],
      foot: [16, 0],
    }),
  ],
  crouch: [
    pose({
      head: [-7, -55],
      shoulder: [-10, -40],
      hip: [-17, -23],
      elbow: [18, -31],
      hand: [23, -48],
      rearElbow: [-25, -28],
      rearHand: [-1, -43],
      knee: [12, -13],
      foot: [30, 0],
      rearKnee: [-30, -12],
      rearFoot: [-28, 0],
    }),
  ],
  guard: [
    pose({
      head: [-4, -83],
      shoulder: [-4, -65],
      elbow: [18, -58],
      hand: [17, -83],
      rearElbow: [-6, -52],
      rearHand: [9, -74],
    }),
  ],
  hit: [
    pose({
      head: [-15, -83],
      shoulder: [-12, -65],
      hip: [-4, -35],
      elbow: [7, -50],
      hand: [20, -57],
      rearElbow: [-26, -58],
      rearHand: [-22, -40],
      rearKnee: [-20, -19],
      rearFoot: [-32, 0],
    }),
    pose({
      head: [-20, -79],
      shoulder: [-15, -61],
      hip: [-3, -34],
      elbow: [9, -49],
      hand: [20, -48],
    }),
  ],
  ko: [
    pose({
      head: [-30, -55],
      shoulder: [-24, -38],
      hip: [-3, -23],
      elbow: [2, -27],
      hand: [16, -21],
      rearElbow: [-40, -31],
      rearHand: [-44, -14],
      knee: [21, -16],
      foot: [38, 0],
      rearKnee: [-18, -10],
      rearFoot: [-28, 0],
    }),
    pose({
      head: [-49, -17],
      shoulder: [-33, -15],
      hip: [-2, -11],
      elbow: [-20, -5],
      hand: [-35, -4],
      rearElbow: [-43, -5],
      rearHand: [-56, -4],
      knee: [21, -8],
      foot: [42, -2],
      rearKnee: [-8, -3],
      rearFoot: [14, 0],
    }),
  ],
  jab: [
    pose({ hand: [18, -68], elbow: [12, -49], head: [-3, -83] }),
    pose({
      head: [5, -83],
      shoulder: [4, -66],
      elbow: [37, -68],
      hand: [56, -68],
      rearHand: [8, -65],
    }),
    pose({ hand: [39, -65], elbow: [25, -59], head: [3, -82] }),
    base,
  ],
  straight: [
    pose({
      head: [-7, -81],
      shoulder: [-6, -64],
      hand: [9, -60],
      elbow: [-2, -46],
      rearHand: [-7, -70],
    }),
    pose({
      head: [12, -78],
      shoulder: [10, -61],
      hip: [2, -35],
      elbow: [50, -65],
      hand: [87, -65],
      rearHand: [11, -57],
      rearElbow: [-5, -44],
      knee: [23, -18],
      foot: [36, 0],
      rearKnee: [-20, -22],
      rearFoot: [-36, 0],
    }),
    pose({
      head: [8, -79],
      shoulder: [6, -63],
      hand: [58, -64],
      elbow: [33, -59],
      hip: [-2, -36],
      foot: [32, 0],
    }),
    base,
  ],
  upper: [
    pose({
      head: [-9, -65],
      shoulder: [-10, -48],
      hip: [-15, -28],
      hand: [14, -35],
      elbow: [3, -28],
      rearHand: [4, -50],
      knee: [11, -15],
    }),
    pose({
      head: [7, -91],
      shoulder: [3, -73],
      hip: [-4, -40],
      hand: [40, -106],
      elbow: [34, -79],
      rearHand: [10, -62],
      rearElbow: [-15, -55],
      knee: [15, -22],
      foot: [28, 0],
      rearKnee: [-19, -24],
      rearFoot: [-27, 0],
    }),
    pose({
      head: [6, -87],
      shoulder: [4, -69],
      hand: [30, -91],
      elbow: [33, -65],
      rearHand: [9, -61],
    }),
    base,
  ],
  sweep: [
    pose({
      head: [-10, -62],
      shoulder: [-12, -46],
      hip: [-17, -25],
      elbow: [12, -35],
      hand: [21, -48],
      knee: [8, -12],
      rearKnee: [-30, -13],
      rearFoot: [-31, 0],
    }),
    pose({
      head: [-13, -53],
      shoulder: [-16, -37],
      hip: [-19, -18],
      elbow: [12, -27],
      hand: [21, -41],
      rearElbow: [-32, -28],
      rearHand: [-23, -47],
      knee: [37, -12],
      foot: [78, -5],
      rearKnee: [-32, -9],
      rearFoot: [-33, 0],
    }),
    pose({
      head: [-12, -58],
      shoulder: [-14, -41],
      hip: [-17, -22],
      knee: [23, -15],
      foot: [52, -3],
    }),
    base,
  ],
  counter: [
    pose({
      turn: 1,
      head: [-11, -82],
      shoulder: [-9, -65],
      hip: [2, -39],
      hand: [-28, -66],
      elbow: [-28, -48],
      rearElbow: [14, -53],
      rearHand: [-4, -72],
      knee: [21, -58],
      foot: [17, -35],
      rearKnee: [-12, -20],
      rearFoot: [-19, 0],
    }),
    pose({
      turn: 1,
      head: [-28, -77],
      shoulder: [-22, -60],
      hip: [12, -42],
      elbow: [-34, -40],
      hand: [-40, -58],
      rearElbow: [-5, -42],
      rearHand: [-16, -65],
      knee: [65, -47],
      foot: [117, -49],
      rearKnee: [-5, -23],
      rearFoot: [-17, 0],
    }),
    pose({
      turn: 1,
      head: [-13, -80],
      shoulder: [-9, -63],
      hip: [2, -38],
      knee: [31, -51],
      foot: [27, -30],
      elbow: [-28, -47],
      hand: [-30, -64],
      rearHand: [-5, -68],
      rearFoot: [-20, 0],
    }),
    base,
  ],
};

poses.retreat = [
  poses.guard[0],
  pose({
    head: [-5, -81],
    shoulder: [-5, -63],
    rearKnee: [-16, -17],
    rearFoot: [-25, 0],
    knee: [7, -18],
    foot: [20, 0],
    hand: [20, -78],
  }),
  poses.guard[0],
  pose({
    head: [-3, -82],
    shoulder: [-4, -64],
    rearKnee: [-26, -19],
    rearFoot: [-34, 0],
    knee: [11, -20],
    foot: [23, 0],
    hand: [20, -79],
  }),
];
poses.lowguard = [
  pose({
    ...poses.crouch[0],
    hand: [15, -61],
    elbow: [18, -35],
    rearHand: [6, -52],
    rearElbow: [-9, -30],
  }),
];
poses.lowhit = [
  pose({
    ...poses.crouch[0],
    head: [-16, -53],
    shoulder: [-17, -39],
    hand: [13, -37],
    elbow: [7, -26],
  }),
];
poses.takeoff = [
  pose({
    head: [-3, -75],
    shoulder: [-3, -58],
    hip: [-8, -30],
    knee: [13, -14],
    rearKnee: [-22, -15],
    hand: [26, -63],
  }),
  base,
];
poses.jump = [
  pose({
    head: [2, -87],
    shoulder: [2, -70],
    hip: [-3, -43],
    knee: [18, -36],
    foot: [13, -19],
    rearKnee: [-18, -28],
    rearFoot: [-29, -12],
    hand: [26, -74],
  }),
  pose({
    head: [0, -85],
    shoulder: [0, -68],
    hip: [-4, -42],
    knee: [18, -26],
    foot: [30, -6],
    rearKnee: [-18, -29],
    rearFoot: [-29, -12],
    hand: [28, -70],
  }),
];
poses.land = [
  pose({
    head: [-4, -72],
    shoulder: [-5, -55],
    hip: [-9, -28],
    knee: [15, -15],
    rearKnee: [-23, -15],
    hand: [28, -58],
  }),
  base,
];
poses.air = [
  pose({ ...poses.jump[0], hand: [18, -72], elbow: [15, -52] }),
  pose({
    head: [4, -78],
    shoulder: [3, -61],
    hip: [-7, -39],
    elbow: [22, -49],
    hand: [44, -40],
    rearHand: [-4, -65],
    rearElbow: [-18, -45],
    knee: [22, -26],
    foot: [36, -12],
    rearKnee: [-24, -35],
    rearFoot: [-34, -20],
  }),
  poses.jump[1],
  poses.jump[1],
];
export function mix(a: Pose, b: Pose, t: number): Pose {
  const out = {} as Pose;
  out.turn = a.turn + (b.turn - a.turn) * t;
  out.palm = a.palm + (b.palm - a.palm) * t;
  for (const k of joints)
    out[k] = [
      a[k][0] + (b[k][0] - a[k][0]) * t,
      a[k][1] + (b[k][1] - a[k][1]) * t,
    ];
  return out;
}
export const joints = [
  "head",
  "shoulder",
  "hip",
  "elbow",
  "hand",
  "rearElbow",
  "rearHand",
  "knee",
  "foot",
  "rearKnee",
  "rearFoot",
] as const;
export const ease = (t: number) => {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
};
const newStances = expandedStances(base);
const wave = waveStances(base);
export function stancePose(character: CharacterId): Pose {
  if (character in wave) return wave[character as WaveId];
  if (character in newStances) return newStances[character as NewStyle];
  if (character === "sumi")
    return pose({
      head: [2, -80],
      shoulder: [2, -63],
      hip: [-5, -35],
      elbow: [24, -53],
      hand: [24, -79],
      rearElbow: [-6, -51],
      rearHand: [10, -71],
      knee: [12, -18],
      foot: [23, 0],
      rearFoot: [-25, 0],
    });
  if (character === "iwa")
    return pose({
      palm: 1,
      head: [-1, -76],
      shoulder: [-1, -58],
      hip: [-5, -29],
      elbow: [22, -41],
      hand: [30, -56],
      rearElbow: [-23, -40],
      rearHand: [4, -50],
      knee: [22, -15],
      foot: [39, 0],
      rearKnee: [-30, -15],
      rearFoot: [-39, 0],
    });
  return base;
}
const styleKeys = {
  ...makeStyleKeys(base, poses, {
    haku: stancePose("haku"),
    sumi: stancePose("sumi"),
    iwa: stancePose("iwa"),
  }),
  ...makeExpandedKeys(newStances, poses.jump[0]),
  ...makeWaveKeys(wave, poses.jump[0]),
};
export function attackPose(
  id: MoveId,
  n: number,
  character: CharacterId = "haku",
  stage = 0,
): Pose {
  const m =
      stage >= 2
        ? CHAIN_MOVES[character][stage === 2 ? 0 : 1]
        : CHARACTERS[character].moves[id],
    keys =
      stage >= 2
        ? chainKeys(character, stage, stancePose(character))
        : styleKeys[character][id],
    neutral = id === "air" ? poses.jump[0] : stancePose(character);
  const active = (at: number): Pose => {
    const index = Math.max(0, Math.min(m.active - 1, at - m.startup)),
      a = strikePoint(m, m.startup + Math.floor(index)),
      b = strikePoint(m, m.startup + Math.ceil(index)),
      t = index - Math.floor(index);
    const point: P = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const p = { ...keys[1] };
    if (m.limb === "foot") {
      p.foot = [point[0] - 3, point[1] + 3];
      if (id === "upper")
        p.knee = [
          (p.hip[0] + point[0]) * 0.5 - 9,
          (p.hip[1] + point[1]) * 0.5 - 3,
        ];
      else if (id === "jab" && stage < 2)
        p.knee = [(p.hip[0] + point[0]) * 0.5 + 5, point[1] + 15];
      else
        p.knee = [
          (p.hip[0] + point[0]) * 0.5,
          id === "sweep" || m.level === "low"
            ? (p.hip[1] + point[1]) * 0.5 + 3
            : point[1] + 3,
        ];
    } else if (m.limb === "shoulder") {
      const dx = point[0] - p.shoulder[0],
        dy = point[1] - p.shoulder[1];
      for (const key of [
        "head",
        "elbow",
        "hand",
        "rearElbow",
        "rearHand",
      ] as const)
        p[key] = [p[key][0] + dx, p[key][1] + dy];
      p.hip = [p.hip[0] + dx * 0.25, p.hip[1] + dy * 0.25];
      p.shoulder = point;
    } else if (m.limb === "elbow") {
      const dx = point[0] - p.elbow[0],
        dy = point[1] - p.elbow[1];
      p.hand = [p.hand[0] + dx, p.hand[1] + dy];
      p.elbow = point;
    } else if (m.limb === "knee") {
      const dx = point[0] - p.knee[0],
        dy = point[1] - p.knee[1];
      p.foot = [p.foot[0] + dx * 0.65, p.foot[1] + dy * 0.65];
      p.knee = point;
    } else p.hand = point;
    return p;
  };
  if (n < m.startup) {
    const extension = Math.min(6, Math.max(3, Math.ceil(m.startup * 0.5)));
    const coil = Math.min(
      m.startup - 1,
      Math.max(
        0,
        m.startup - extension,
        keys[1].head[1] < -52 ? (m.lowWindow?.[1] ?? 0) : 0,
      ),
    );
    const prepare = m.lowWindow
      ? Math.min(coil, Math.max(1, m.lowWindow[0]))
      : coil;
    if (n < coil) return mix(neutral, keys[0], ease(n / prepare));
    const t = (n - coil) / (m.startup - coil);
    return mix(keys[0], active(m.startup), ease(t));
  }
  if (n < m.startup + m.active) return active(n);
  const t = Math.max(
    0,
    Math.min(1, (n - m.startup - m.active) / Math.max(1, m.recovery - 1)),
  );
  if (m.kind === "throw" || m.hurtFollow) {
    const recoveryFrame = n - m.startup - m.active,
      hold = Math.min(m.hurtFollow ? 18 : 28, m.recovery - 2);
    return mix(
      active(m.startup + m.active - 1),
      neutral,
      ease((recoveryFrame - hold) / Math.max(1, m.recovery - 1 - hold)),
    );
  }
  if (m.limb === "foot" || m.limb === "knee") {
    // Fold the leg before turning back, rather than dragging a straight leg through the floor.
    if (t < 0.35)
      return mix(active(m.startup + m.active - 1), keys[2], ease(t / 0.35));
    return mix(keys[2], neutral, ease((t - 0.35) / 0.65));
  }
  if (t < 0.3)
    return mix(active(m.startup + m.active - 1), keys[2], ease(t / 0.3));
  return mix(keys[2], neutral, ease((t - 0.3) / 0.7));
}
function loop(frames: Pose[], phase: number): Pose {
  const index = ((phase % frames.length) + frames.length) % frames.length,
    i = Math.floor(index);
  return mix(frames[i], frames[(i + 1) % frames.length], ease(index - i));
}
function footCycle(phase: number, direction: number): P {
  const t = ((phase % 1) + 1) % 1;
  if (t < 0.6) return [direction * (18 - (36 * t) / 0.6), 0];
  const swing = (t - 0.6) / 0.4;
  return [direction * (-18 + 36 * ease(swing)), -Math.sin(Math.PI * swing) * 9];
}
export function statePose(f: Fighter, age: number, gait: number): Pose {
  const p = rawStatePose(f, age, gait);
  if (
    f.character === "haku" ||
    f.state === "attack" ||
    ["ko", "knockdown", "hitstun", "throwing", "thrown"].includes(f.state)
  )
    return p;
  // Carry a recognizable stance into neutral/guard/movement without moving active strike points.
  const stance = stancePose(f.character);
  const out = { ...p };
  out.palm = stance.palm;
  const upperJoints = [
    "head",
    "shoulder",
    "elbow",
    "hand",
    "rearElbow",
    "rearHand",
  ] as const;
  const weight = f.state === "idle" ? 1 : 0.7;
  for (const key of f.state === "idle" ? joints : upperJoints)
    out[key] = [
      p[key][0] + (stance[key][0] - base[key][0]) * weight,
      p[key][1] + (stance[key][1] - base[key][1]) * weight,
    ];
  if (f.character === "arco" && f.state === "idle") {
    const sway = Math.sin(age / 15) * 4;
    for (const key of upperJoints)
      out[key] = [out[key][0] + sway, out[key][1] + Math.sin(age / 15) * 1.5];
  }
  return out;
}
function rawStatePose(f: Fighter, age: number, gait: number): Pose {
  if (f.state === "throwing" || f.state === "thrown")
    return throwPose(base, f, poses.ko[1]);
  if (f.state === "attack" && f.move)
    return attackPose(f.move, f.frame, f.character, f.comboStage);
  if (f.fallFromThrow && (f.state === "ko" || f.state === "knockdown"))
    return poses.ko[1];
  if (f.state === "ko") return mix(poses.ko[0], poses.ko[1], ease(age / 20));
  if (f.state === "knockdown")
    return mix(poses.ko[0], poses.ko[1], ease(age / 7));
  if (f.state === "hitstun") {
    if (f.guardLow && f.y === 0)
      return mix(
        poses.lowhit[0],
        poses.crouch[0],
        ease(Math.max(0, age - 3) / 22) * 0.4,
      );
    return mix(poses.hit[0], poses.hit[1], ease(age / 12));
  }
  if (f.state === "blockstun")
    return mix(
      f.guardLow ? poses.lowguard[0] : poses.guard[0],
      f.guardLow ? poses.crouch[0] : base,
      Math.sin(Math.min(1, age / 8) * Math.PI) * 0.12,
    );
  if (f.state === "landing") return mix(poses.land[0], base, ease(age / 5));
  if (f.state === "jump")
    return mix(poses.jump[0], poses.jump[1], ease((f.vy + 6) / 12));
  if (f.state === "crouch") return poses.crouch[0];
  if (f.state === "guard" && f.guardLow) return poses.lowguard[0];
  if (f.state === "walk" || (f.state === "guard" && !f.input.defend)) {
    const direction = f.state === "walk" ? 1 : -1,
      front = footCycle(gait, direction),
      back = footCycle(gait + 0.5, direction);
    const p = mix(
      f.state === "walk" ? base : poses.guard[0],
      f.state === "walk" ? poses.idle[1] : poses.retreat[1],
      0.3,
    );
    const own = stancePose(f.character);
    p.foot = [front[0] + own.foot[0] - base.foot[0], front[1]];
    p.rearFoot = [back[0] + own.rearFoot[0] - base.rearFoot[0], back[1]];
    p.knee = [(p.hip[0] + front[0]) * 0.5 + 8, -19 + front[1] * 0.35];
    p.rearKnee = [(p.hip[0] + back[0]) * 0.5 - 6, -19 + back[1] * 0.35];
    const bob = Math.sin(gait * Math.PI * 4) * 1.15;
    for (const key of [
      "head",
      "shoulder",
      "hip",
      "elbow",
      "hand",
      "rearElbow",
      "rearHand",
    ] as const)
      p[key] = [p[key][0], p[key][1] + bob];
    return p;
  }
  if (f.state === "guard")
    return mix(
      poses.guard[0],
      poses.retreat[1],
      (Math.sin(age / 14) + 1) * 0.12,
    );
  return loop(poses.idle, age / 14);
}
