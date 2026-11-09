import type { Fighter } from "../combat/types";
import type { Pose } from "./motion";
export function throwPose(base: Pose, f: Fighter, fallen: Pose): Pose {
  const t = Math.min(1, f.frame / 16);
  const source = f.throwSource,
    role = source?.character,
    move = source?.move;
  if (f.state === "throwing" && role === "musubi") {
    if (move === "straight")
      return {
        ...base,
        palm: 1,
        turn: 0.2,
        head: [14 + t * 6, -73 + t * 16],
        shoulder: [12 + t * 7, -56 + t * 14],
        hip: [-2, -30],
        hand: [35 + t * 8, -54 + t * 30],
        elbow: [29, -36],
        rearHand: [28 + t * 9, -49 + t * 28],
        rearElbow: [6, -34],
        knee: [29 + t * 9, -28 + t * 17],
        foot: [40 + t * 19, -23 + t * 23],
        rearFoot: [-34, 0],
      };
    return {
      ...base,
      palm: 1,
      turn: 1,
      head: [12 + t * 17, -76 + t * 30],
      shoulder: [8 + t * 16, -59 + t * 25],
      hip: [-4 + t * 5, -30],
      hand: [20 + t * 24, -76 + t * 53],
      elbow: [27 + t * 8, -49 + t * 17],
      rearHand: [15 + t * 21, -73 + t * 52],
      rearElbow: [-2 + t * 21, -50 + t * 14],
      knee: [21, -14],
      foot: [31, 0],
      rearFoot: [-30, 0],
    };
  }
  if (f.state === "throwing" && role === "bo") {
    if (move === "straight")
      return {
        ...base,
        palm: 1,
        head: [21 + t * 6, -53 - Math.sin(t * Math.PI) * 25],
        shoulder: [12 + t * 8, -36 - Math.sin(t * Math.PI) * 23],
        hip: [-6 + t * 9, -22 - Math.sin(t * Math.PI) * 12],
        elbow: [29, -24],
        hand: [38, -27 - Math.sin(t * Math.PI) * 22 + t * 5],
        rearElbow: [4, -22],
        rearHand: [31, -23 - Math.sin(t * Math.PI) * 22 + t * 6],
        knee: [28, -12],
        foot: [43, 0],
        rearFoot: [-31, 0],
      };
    return {
      ...base,
      palm: 1,
      turn: 0.3 + t * 0.6,
      head: [9 + t * 17, -73 + t * 13],
      shoulder: [3 + t * 18, -56 + t * 12],
      hip: [-5 + t * 9, -29],
      hand: [32 + t * 13, -48 + t * 25],
      elbow: [27, -31],
      rearHand: [26 + t * 15, -44 + t * 25],
      rearElbow: [1 + t * 9, -33],
      knee: [24, -15],
      foot: [38, 0],
      rearFoot: [-36, 0],
    };
  }
  if (f.state === "throwing")
    return {
      ...base,
      palm: 1,
      turn: 0.3,
      head: [8, -65 - Math.sin(t * Math.PI) * 10],
      shoulder: [5, -48],
      hip: [-6, -28],
      hand: [29, -43 + t * 25],
      elbow: [25, -30],
      rearHand: [19, -41 + t * 24],
      rearElbow: [-3, -29],
      knee: [19, -15],
      foot: [33, 0],
      rearFoot: [-33, 0],
    };
  const angle = t * Math.PI * 0.9,
    c = Math.cos(angle),
    s = Math.sin(angle);
  const rotate = (p: [number, number]): [number, number] => [
    p[0] * c - (p[1] + 35) * s,
    p[0] * s + (p[1] + 35) * c - 30,
  ];
  const out = { ...base, turn: t, palm: 1 };
  for (const k of [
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
  ] as const)
    out[k] = rotate(base[k]);
  // The last half of the arc settles into the same down pose used after release.
  const settle = Math.max(0, Math.min(1, (t - 0.5) * 2)),
    weight = settle * settle * (3 - 2 * settle);
  for (const k of [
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
  ] as const)
    out[k] = [
      out[k][0] + (fallen[k][0] - out[k][0]) * weight,
      out[k][1] + (fallen[k][1] - out[k][1]) * weight,
    ];
  out.turn *= 1 - weight;
  out.palm *= 1 - weight;
  return out;
}
