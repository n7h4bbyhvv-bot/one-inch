import type { CharacterId } from "../combat/types";
import type { Pose } from "./motion";
/** Character-owned salute/celebration, sampled by the fixed round-flow clock. */
export function expandedCeremony(
  c: CharacterId,
  frame: number,
  win: boolean,
  stance: Pose,
  mix: (a: Pose, b: Pose, t: number) => Pose,
): Pose {
  const p = (v: Partial<Pose>): Pose => ({ ...stance, ...v });
  const greet: Partial<Record<CharacterId, Pose>> = {
    lie: p({
      palm: 1,
      hand: [13, -77],
      rearHand: [9, -77],
      elbow: [25, -52],
      rearElbow: [-12, -52],
      head: [3, -79],
    }),
    yue: p({
      palm: 1,
      hand: [19, -60],
      rearHand: [13, -60],
      elbow: [29, -43],
      rearElbow: [-10, -43],
      hip: [-9, -28],
      head: [1, -74],
    }),
    rin: p({
      head: [8, -71],
      shoulder: [4, -54],
      hip: [-5, -33],
      hand: [18, -34],
      rearHand: [-16, -34],
      elbow: [20, -45],
      rearElbow: [-18, -45],
      foot: [14, 0],
      rearFoot: [-14, 0],
    }),
    arco: p({
      head: [2, -47],
      shoulder: [-4, -30],
      hip: [-16, -22],
      hand: [21, 0],
      elbow: [15, -16],
      rearHand: [-17, -29],
      knee: [17, -13],
      foot: [34, 0],
    }),
    qin: p({
      head: [2, -76],
      hand: [18, -55],
      rearHand: [13, -54],
      elbow: [23, -39],
      rearElbow: [-12, -40],
    }),
  };
  const celebrate: Partial<Record<CharacterId, Pose>> = {
    lie: p({
      head: [0, -84],
      hand: [-3, -64],
      elbow: [24, -49],
      rearHand: [16, -64],
      rearElbow: [-17, -49],
    }),
    yue: greet.yue,
    rin: greet.rin,
    arco: p({
      turn: 0.8,
      head: [-3, -22],
      shoulder: [-8, -9],
      hip: [-7, -47],
      hand: [20, 0],
      elbow: [10, -5],
      rearHand: [-28, 0],
      rearElbow: [-20, -5],
      knee: [30, -80],
      foot: [62, -108],
      rearKnee: [-25, -83],
      rearFoot: [-38, -117],
    }),
    qin: p({
      head: [2, -82],
      hand: [18, -116],
      elbow: [31, -89],
      rearHand: [5, -59],
      rearElbow: [-14, -44],
    }),
  };
  const ease = (n: number) => {
    n = Math.max(0, Math.min(1, n));
    return n * n * (3 - 2 * n);
  };
  if (win) {
    if (c === "arco" && frame > 65)
      return mix(celebrate[c]!, stance, ease((frame - 65) / 23));
    return mix(stance, celebrate[c]!, ease(frame / 48));
  }
  if (frame < 25) return mix(stance, greet[c]!, ease(frame / 25));
  if (frame < 48) return greet[c]!;
  return mix(greet[c]!, stance, ease((frame - 48) / 34));
}
