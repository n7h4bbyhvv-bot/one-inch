import type { Pose } from "./motion";
import type { WaveId } from "../combat/second-wave";
export function waveCeremony(
  id: WaveId,
  frame: number,
  win: boolean,
  stance: Pose,
  mix: (a: Pose, b: Pose, t: number) => Pose,
): Pose {
  const p = (v: Partial<Pose>): Pose => ({ ...stance, ...v });
  const greet: Record<WaveId, Pose> = {
    zhen: p({
      palm: 1,
      head: [3, -79],
      hand: [15, -64],
      rearHand: [12, -64],
      elbow: [25, -47],
      rearElbow: [-10, -47],
    }),
    lan: p({
      palm: 1,
      hand: [5, -72],
      rearHand: [-2, -46],
      elbow: [26, -55],
      rearElbow: [-26, -46],
      hip: [-12, -32],
      head: [-8, -80],
    }),
    bian: p({
      hand: [-30, -105],
      elbow: [-37, -78],
      rearHand: [36, -48],
      rearElbow: [22, -37],
      turn: 0.6,
    }),
    gou: p({
      hand: [32, -79],
      rearHand: [8, -73],
      elbow: [29, -55],
      rearElbow: [-15, -53],
      foot: [27, -5],
      knee: [19, -24],
    }),
    botte: p({
      head: [-6, -80],
      shoulder: [-4, -64],
      hand: [22, -67],
      rearHand: [1, -62],
      knee: [32, -31],
      foot: [46, -5],
      rearFoot: [-26, 0],
    }),
    musubi: p({
      palm: 1,
      head: [15, -65],
      shoulder: [9, -50],
      hip: [-4, -31],
      hand: [21, -30],
      elbow: [20, -37],
      rearHand: [-14, -30],
      rearElbow: [-18, -36],
      foot: [26, 0],
      rearFoot: [-26, 0],
    }),
    ying: p({
      hand: [4, -57],
      elbow: [24, -38],
      rearHand: [-2, -55],
      rearElbow: [-22, -37],
      head: [-3, -69],
      shoulder: [-6, -52],
      hip: [-10, -26],
    }),
    bo: p({
      head: [14, -61],
      shoulder: [6, -44],
      hip: [-10, -24],
      hand: [29, -18],
      elbow: [27, -30],
      rearHand: [-18, -20],
      rearElbow: [-20, -32],
      knee: [24, -13],
      rearKnee: [-28, -13],
    }),
  };
  const celebrate: Record<WaveId, Pose> = {
    zhen: p({
      head: [5, -77],
      shoulder: [0, -62],
      hand: [21, -36],
      rearHand: [-15, -34],
      elbow: [22, -48],
      rearElbow: [-20, -47],
      foot: [17, 0],
      rearFoot: [-17, 0],
    }),
    lan: p({
      palm: 1,
      head: [-2, -86],
      shoulder: [-3, -69],
      hand: [27, -72],
      rearHand: [-17, -36],
      elbow: [26, -51],
      rearElbow: [-22, -49],
      hip: [-4, -38],
      foot: [20, 0],
      rearFoot: [-19, 0],
    }),
    bian: p({
      hand: [22, -63],
      rearHand: [15, -63],
      elbow: [32, -46],
      rearElbow: [-17, -47],
      head: [2, -84],
      turn: 0,
    }),
    gou: p({
      palm: 1,
      hand: [18, -66],
      rearHand: [13, -66],
      elbow: [29, -47],
      rearElbow: [-17, -47],
      foot: [21, 0],
      rearFoot: [-21, 0],
      head: [1, -81],
    }),
    botte: p({
      turn: 0.65,
      head: [2, -83],
      shoulder: [-3, -68],
      hand: [17, -43],
      rearHand: [-19, -42],
      elbow: [20, -54],
      rearElbow: [-21, -54],
      foot: [17, 0],
      rearFoot: [-17, 0],
    }),
    musubi: p({
      head: [19, -60],
      shoulder: [11, -47],
      hip: [-3, -31],
      hand: [20, -25],
      rearHand: [-14, -25],
      elbow: [23, -32],
      rearElbow: [-20, -32],
      foot: [24, 0],
      rearFoot: [-24, 0],
    }),
    ying: p({
      head: [-12, -78],
      shoulder: [-13, -61],
      hand: [13, -59],
      rearHand: [9, -59],
      elbow: [27, -41],
      rearElbow: [-22, -43],
      hip: [-20, -31],
      rearFoot: [-42, 0],
    }),
    bo: p({
      head: [3, -83],
      shoulder: [0, -66],
      hip: [-5, -36],
      hand: [33, -112],
      elbow: [39, -84],
      rearHand: [-33, -110],
      rearElbow: [-39, -83],
      foot: [31, 0],
      rearFoot: [-31, 0],
    }),
  };
  const ease = (v: number) => {
    v = Math.max(0, Math.min(1, v));
    return v * v * (3 - 2 * v);
  };
  if (!win) {
    if (frame < 26) return mix(stance, greet[id], ease(frame / 26));
    if (frame < 47) return greet[id];
    return mix(greet[id], stance, ease((frame - 47) / 35));
  }
  // Wrestling kneel/chest tap precedes the raised-arm finish; judo adjusts its collar before bowing.
  const intermediate =
    id === "bo"
      ? p({
          head: [9, -51],
          shoulder: [3, -34],
          hip: [-9, -15],
          hand: [6, -27],
          rearHand: [-15, -14],
          knee: [24, -9],
          foot: [35, 0],
          rearKnee: [-23, 0],
          rearFoot: [-38, 0],
        })
      : id === "musubi"
        ? p({
            hand: [7, -59],
            rearHand: [-3, -58],
            elbow: [25, -44],
            rearElbow: [-20, -43],
          })
        : greet[id];
  if (frame < 24) return mix(stance, intermediate, ease(frame / 24));
  return mix(intermediate, celebrate[id], ease((frame - 30) / 30));
}
