import type { Facing, Intent, MoveId } from "./types";
// Horizontal SOCD is neutralized by the input layer. Vertical SOCD is neutral.
// Vertical commands win over horizontal commands; direction is captured on the press edge.
export function command(i: Intent, facing: Facing): MoveId {
  if (i.down && !i.up) return "sweep";
  if (i.up && !i.down) return "upper";
  if (i.x * facing > 0) return "straight";
  if (i.x * facing < 0) return "counter";
  return "jab";
}
