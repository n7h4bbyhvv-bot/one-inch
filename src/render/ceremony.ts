import { expandedCeremony } from "./expanded-ceremony";
import { WAVE_IDS, type WaveId } from "../combat/second-wave";
import { waveCeremony } from "./wave-ceremony";
import { base, ease, mix, stancePose, type Pose } from "./motion";
import type { CharacterId } from "../combat/types";

const pose = (p: Partial<Pose>): Pose => ({ ...base, ...p });
const relaxed = pose({
  hand: [25, -43],
  elbow: [18, -48],
  rearHand: [-13, -39],
  rearElbow: [-21, -50],
});
const salute = pose({
  head: [0, -81],
  shoulder: [-1, -64],
  hand: [21, -65],
  elbow: [26, -48],
  rearElbow: [-10, -51],
  rearHand: [12, -65],
});
const bow = pose({
  ...salute,
  head: [6, -73],
  shoulder: [1, -58],
  hip: [-6, -35],
  hand: [22, -60],
  rearHand: [13, -60],
});
const wrap = pose({
  head: [2, -79],
  shoulder: [1, -63],
  hand: [18, -59],
  elbow: [23, -43],
  rearHand: [10, -58],
  rearElbow: [-12, -45],
});
const ready = pose({
  head: [-3, -82],
  shoulder: [-3, -65],
  hand: [22, -79],
  elbow: [21, -56],
  rearHand: [3, -69],
  rearElbow: [-15, -51],
});
const raised = pose({
  head: [1, -86],
  shoulder: [0, -69],
  hip: [-4, -38],
  elbow: [18, -100],
  hand: [9, -124],
  rearElbow: [-20, -50],
  rearHand: [-13, -35],
});
type Key = readonly [number, Pose];
const openings: Key[][] = [
  [
    [0, relaxed],
    [12, salute],
    [28, salute],
    [48, bow],
    [65, salute],
    [82, base],
  ],
  [
    [0, relaxed],
    [16, wrap],
    [32, { ...wrap, head: [5, -77] }],
    [48, wrap],
    [65, ready],
    [82, base],
  ],
  [
    [
      0,
      pose({
        palm: 1,
        head: [-1, -78],
        shoulder: [-1, -60],
        hip: [-5, -30],
        foot: [39, 0],
        rearFoot: [-39, 0],
        hand: [12, -58],
        rearHand: [4, -58],
      }),
    ],
    [
      22,
      pose({
        palm: 1,
        head: [-1, -76],
        shoulder: [-1, -58],
        hip: [-5, -29],
        hand: [15, -56],
        elbow: [26, -40],
        rearHand: [7, -56],
        rearElbow: [-12, -40],
        foot: [39, 0],
        rearFoot: [-39, 0],
      }),
    ],
    [
      45,
      pose({
        palm: 1,
        head: [-3, -70],
        shoulder: [-3, -52],
        hip: [-7, -25],
        hand: [29, -50],
        rearHand: [-2, -44],
        foot: [40, 0],
        rearFoot: [-40, 0],
        knee: [24, -13],
        rearKnee: [-30, -13],
      }),
    ],
    [65, stancePose("iwa")],
    [82, stancePose("iwa")],
  ],
];
const victories: Key[][] = [
  [
    [0, base],
    [14, relaxed],
    [44, raised],
    [65, raised],
  ],
  [
    [0, base],
    [18, salute],
    [44, bow],
    [65, salute],
  ],
  [
    [0, stancePose("iwa")],
    [
      24,
      pose({
        ...stancePose("iwa"),
        palm: 1,
        hand: [12, -61],
        rearHand: [-10, -36],
        elbow: [28, -43],
      }),
    ],
    [
      58,
      pose({
        ...stancePose("iwa"),
        palm: 1,
        head: [-1, -79],
        hand: [18, -109],
        elbow: [33, -81],
        rearHand: [-15, -32],
        rearElbow: [-27, -43],
      }),
    ],
    [
      65,
      pose({
        ...stancePose("iwa"),
        palm: 1,
        head: [-1, -79],
        hand: [18, -109],
        elbow: [33, -81],
        rearHand: [-15, -32],
        rearElbow: [-27, -43],
      }),
    ],
  ],
];
const ceremonyIndex = (character: "haku" | "sumi" | "iwa") =>
  ({ haku: 0, sumi: 1, iwa: 2 })[character];
function sequence(keys: Key[], frame: number): Pose {
  if (frame <= keys[0][0]) return keys[0][1];
  for (let n = 1; n < keys.length; n++) {
    const [end, b] = keys[n],
      [start, a] = keys[n - 1];
    if (frame <= end) return mix(a, b, ease((frame - start) / (end - start)));
  }
  return keys[keys.length - 1][1];
}
/** Role-owned cosmetic sequences: player slot never changes a character's animation. */
export function openingPose(character: CharacterId, frame: number): Pose {
  if ((WAVE_IDS as readonly string[]).includes(character))
    return waveCeremony(
      character as WaveId,
      frame,
      false,
      stancePose(character),
      mix,
    );
  if (character !== "haku" && character !== "sumi" && character !== "iwa")
    return expandedCeremony(
      character,
      frame,
      false,
      stancePose(character),
      mix,
    );
  const p = sequence(openings[ceremonyIndex(character)], frame);
  return frame > 65
    ? mix(p, stancePose(character), ease((frame - 65) / 17))
    : p;
}
export function victoryPose(character: CharacterId, frame: number): Pose {
  if ((WAVE_IDS as readonly string[]).includes(character))
    return waveCeremony(
      character as WaveId,
      frame,
      true,
      stancePose(character),
      mix,
    );
  if (character !== "haku" && character !== "sumi" && character !== "iwa")
    return expandedCeremony(character, frame, true, stancePose(character), mix);
  let p = sequence(victories[ceremonyIndex(character)], frame);
  if (frame < 14) p = mix(stancePose(character), p, ease(frame / 14));
  if (frame <= 65) return p;
  const breath = Math.sin((frame - 65) / 15) * 0.6;
  return {
    ...p,
    head: [p.head[0], p.head[1] + breath],
    hand: [p.hand[0], p.hand[1] + breath],
    rearHand: [p.rearHand[0], p.rearHand[1] + breath],
  };
}
