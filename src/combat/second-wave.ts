import type { Character } from "./characters";
import type { Move, MoveId } from "./types";
import { technique, type Technique } from "./expansion";
export const WAVE_IDS = [
  "zhen",
  "lan",
  "bian",
  "gou",
  "botte",
  "musubi",
  "ying",
  "bo",
] as const;
export type WaveId = (typeof WAVE_IDS)[number];
const ids: MoveId[] = ["jab", "straight", "upper", "sweep", "counter", "air"];
const rows: Record<WaveId, readonly Technique[]> = {
  zhen: [
    ["日字短拳", "CENTERLINE PUNCH", "hand", 28, 4, 3, 14, 50, 0],
    ["肘底撑掌", "BRACING PALM", "hand", 60, 8, 3, 24, 68, 8],
    ["寸挑拳", "INCH RISE", "hand", 90, 8, 4, 30, 42, 0],
    ["截膝低踢", "KNEE CHECK", "foot", 52, 10, 3, 25, 68, 0],
    ["撤桥标掌", "RETREAT BIL PALM", "hand", 80, 17, 3, 36, 82, -8],
    ["斜身冲拳", "AIR CENTERLINE", "hand", 50, 7, 4, 23, 50, 0],
  ],
  lan: [
    ["探步试掌", "TESTING PALM", "hand", 28, 6, 3, 18, 56, 0],
    ["搂膝推掌", "BRUSH KNEE PUSH", "hand", 68, 13, 3, 31, 82, 6],
    ["穿掌上托", "RISING PALM", "hand", 90, 10, 4, 34, 50, 0],
    ["进步截脚", "ADVANCING CHECK", "foot", 60, 14, 4, 31, 78, 4],
    ["退步按掌", "WITHDRAWING PUSH", "hand", 92, 20, 3, 40, 96, -22],
    ["腾空斜掌", "AIR DIAGONAL PALM", "hand", 60, 9, 4, 25, 56, 0],
  ],
  bian: [
    ["短抡掌", "SHORT SWING PALM", "hand", 31, 7, 3, 20, 68, 0],
    ["通臂劈挂", "SPLITTING LONG ARM", "hand", 84, 16, 4, 38, 110, 4],
    ["撩掌挑击", "UPWARD SWING", "hand", 98, 11, 4, 35, 62, 0],
    ["长扫鞭腿", "LONG WHIP SWEEP", "foot", 68, 15, 4, 34, 94, 0],
    ["回身抡劈", "TURNING ARM WHIP", "hand", 104, 28, 4, 48, 116, -10],
    ["下劈长掌", "AIR SPLITTING ARM", "hand", 72, 10, 4, 28, 78, 0],
  ],
  gou: [
    ["钩手点打", "HOOK HAND TAP", "hand", 29, 5, 4, 18, 54, 0],
    ["进步崩拳", "ADVANCING CRUSH", "hand", 64, 9, 4, 26, 72, 8],
    ["挑肘撩击", "HOOKING ELBOW", "elbow", 94, 9, 4, 33, 48, 0],
    ["勾踢截步", "HOOKING STEP CHECK", "foot", 58, 12, 4, 30, 74, 0],
    ["撤身挂掌", "RETREAT HANGING PALM", "hand", 82, 18, 5, 39, 88, -12],
    ["腾空劈拳", "AIR SPLITTING FIST", "hand", 58, 7, 4, 24, 54, 0],
  ],
  botte: [
    ["前足点踢", "FOUETTE TAP", "foot", 28, 6, 3, 17, 66, 0],
    ["刺踹", "CHASSE", "foot", 60, 13, 3, 33, 100, 0],
    ["鞭踢截空", "RISING FOUETTE", "foot", 94, 9, 4, 33, 55, 0],
    ["靴尖低点", "COUP DE PIED BAS", "foot", 48, 12, 3, 30, 83, 0],
    ["撤步反蹬", "RETREAT CHASSE", "foot", 82, 21, 3, 43, 100, -16],
    ["腾空直踢", "AIR CHASSE", "foot", 62, 8, 4, 25, 70, 0],
  ],
  musubi: [
    ["襟前推手", "LAPEL PUSH", "hand", 34, 5, 3, 16, 60, 0],
    ["大外刈", "O SOTO GARI", "hand", 170, 14, 4, 54, 64, 0],
    ["架臂上托", "ARM LIFT", "hand", 86, 10, 4, 32, 42, 0],
    ["出足扫", "DE ASHI BARAI", "foot", 62, 11, 3, 27, 82, 0],
    ["背负投", "SEOI NAGE", "hand", 190, 15, 4, 58, 60, 0],
    ["腾空推掌", "AIR PUSH", "hand", 56, 9, 4, 25, 48, 0],
  ],
  ying: [
    ["掌缘切击", "PALM EDGE CUT", "hand", 32, 6, 3, 18, 56, 0],
    ["矮步斜掌", "LOW STEP PALM", "hand", 72, 11, 3, 29, 70, 14],
    ["立身挑肘", "RISING SILAT ELBOW", "elbow", 94, 10, 4, 33, 46, 0],
    ["外绊低踢", "OUTSIDE TRIP KICK", "foot", 60, 13, 3, 30, 78, 0],
    ["沉身反踹", "LOW TURNING KICK", "foot", 90, 20, 3, 40, 94, -10],
    ["斜身膝击", "AIR DIAGONAL KNEE", "knee", 65, 9, 4, 27, 50, 0],
  ],
  bo: [
    ["搭手推掌", "COLLAR TIE PUSH", "hand", 36, 6, 3, 16, 58, 0],
    ["低身抱腿", "DOUBLE LEG SHOT", "hand", 160, 16, 4, 56, 58, 22],
    ["提身顶肩", "RISING SHOULDER", "shoulder", 98, 12, 4, 33, 46, 4],
    ["踝部绊扫", "ANKLE TRIP", "foot", 64, 12, 3, 28, 82, 0],
    ["转身抱腰摔", "BODY LOCK RETURN", "hand", 180, 14, 4, 54, 66, 0],
    ["腾空肩压", "AIR SHOULDER PRESS", "shoulder", 60, 10, 4, 29, 48, 0],
  ],
};
type Profile = [
  number,
  number,
  number,
  number,
  number,
  string,
  string,
  string,
  string,
  string,
];
const profiles: Record<WaveId, Profile> = {
  zhen: [
    1000,
    1.75,
    1.45,
    28,
    30,
    "针",
    "ZHEN",
    "咏春拳 · 中线短打",
    "守住中线，半步争先。",
    "短拳快收 · 截膝抢拍",
  ],
  lan: [
    1040,
    1.4,
    1.6,
    32,
    32,
    "澜",
    "LAN",
    "太极拳 · 退步推掌",
    "圆转开合，借退步重置距离。",
    "推掌击退 · 后撤控距",
  ],
  bian: [
    990,
    1.65,
    1.2,
    30,
    32,
    "鞭",
    "BIAN",
    "劈挂拳 · 长臂抡劈",
    "松肩抡臂，以长击远。",
    "长臂覆盖 · 抡劈惩罚",
  ],
  gou: [
    970,
    1.8,
    1.4,
    28,
    30,
    "钩",
    "GOU",
    "螳螂拳 · 钩手截步",
    "钩手试探，截住对手的步点。",
    "持续判定 · 肘击拦截",
  ],
  botte: [
    940,
    1.9,
    1.55,
    26,
    28,
    "靴",
    "BOTTE",
    "萨瓦特 · 靴尖控距",
    "靴尖轻点，刺踹划开距离。",
    "细快腿技 · 远端刺踹",
  ],
  musubi: [
    1100,
    1.35,
    1.1,
    40,
    38,
    "结",
    "MUSUBI",
    "柔道 · 刈足背负",
    "稳步近身，刈足转背。",
    "高耐久 · 两种近身投",
  ],
  ying: [
    980,
    1.75,
    1.4,
    28,
    30,
    "影",
    "YING",
    "西拉特 · 矮步切入",
    "低身切入，起肘封线。",
    "有限低姿态 · 斜掌接近",
  ],
  bo: [
    1080,
    1.5,
    1.15,
    42,
    38,
    "搏",
    "BO",
    "自由式摔跤 · 抱腿抱腰",
    "降低重心，抱腿起摔。",
    "22px抱腿接近 · 近身抱腰",
  ],
};
const weaknesses: Record<WaveId, string> = {
  zhen: "拳短、空中较弱，不能取消动作或自动连拳",
  lan: "前进较慢，推掌落空有明显收招",
  bian: "长臂伸出会暴露受击框，抡劈慢且收招长",
  gou: "单次伤害偏低，钩手不会自动反击或抓人",
  botte: "耐久低，近身吃紧，伸腿后需要收膝",
  musubi: "移动慢，投空54/58F，可被跳起或短拳打断",
  ying: "低姿态只持续指定帧，出手时恢复高度",
  bo: "抱腿须先移动22px再检查58px距离，投空56F暴露",
};
export const SECOND_WAVE = Object.fromEntries(
  WAVE_IDS.map((id) => {
    const [
      health,
      speed,
      retreat,
      hurtWidth,
      bodyWidth,
      name,
      english,
      style,
      description,
      strength,
    ] = profiles[id];
    const moves = Object.fromEntries(
      ids.map((key, i) => [key, technique(key, rows[id][i])]),
    ) as Record<MoveId, Move>;
    if (id === "zhen")
      for (const m of Object.values(moves)) m.push = Math.min(15, m.push);
    if (id === "lan") {
      moves.straight.push = 40;
      moves.counter.push = 48;
    }
    if (id === "bian")
      for (const key of ["straight", "counter", "air"] as MoveId[]) {
        const m = moves[key];
        m.hurt = { x: -16, y: -96, w: 64, h: 96 };
        m.hurtWindow = [m.startup, m.startup + m.active + m.recovery];
        m.hurtFollow = true;
        m.limbHurt = { hold: 18, fold: [46, -59] };
      }
    if (id === "botte") {
      const folds: Record<MoveId, readonly [number, number]> = {
        jab: [20, -34],
        straight: [22, -36],
        upper: [20, -28],
        sweep: [12, -24],
        counter: [5, -34],
        air: [14, -17],
      };
      for (const key of ids)
        moves[key].limbHurt = { hold: 0, fold: folds[key] };
    }
    if (id === "ying") {
      moves.straight.lowWindow = [4, 8];
      moves.counter.lowWindow = [6, 12];
    }
    // Elbows and shoulders cannot follow a fist's overhead trajectory without stretching the torso.
    if (id === "gou" || id === "ying")
      moves.upper.path = [
        [24, -58],
        [moves.upper.reach - 9, -72],
        [moves.upper.reach - 10, -84],
        [moves.upper.reach - 12, -88],
      ];
    if (id === "bo") {
      moves.straight.lowWindow = [4, 10];
      moves.upper.path = [
        [30, -57],
        [34, -66],
        [34, -70],
        [32, -66],
      ];
    }
    if (id === "musubi" || id === "bo")
      for (const key of ["straight", "counter"] as MoveId[]) {
        const m = moves[key];
        m.kind = "throw";
        m.launch = 0;
        m.knockdown = 0;
        m.path = Array.from({ length: m.active }, () => [
          48,
          id === "bo" && key === "straight" ? -36 : -48,
        ]);
        m.hurt = { x: -20, y: -82, w: 76, h: 82 };
        m.hurtWindow = [m.startup, m.startup + m.active + 32];
      }
    return [
      id,
      {
        id,
        health,
        speed,
        retreat,
        hurtWidth,
        bodyWidth,
        name,
        english,
        style,
        description,
        strength,
        weakness: weaknesses[id],
        jumpSpeed: 2.15,
        moves,
      } satisfies Character,
    ];
  }),
) as Record<WaveId, Character>;
