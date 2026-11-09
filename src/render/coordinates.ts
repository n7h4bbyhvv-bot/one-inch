/** The anchor MUST be centered horizontally: texture UV flips then preserve world position. */
export const SPRITE = {
  width: 288,
  height: 192,
  originX: 144,
  originY: 160,
} as const;
export const VIEW = {
  width: 384,
  height: 216,
  worldWidth: 640,
  worldHeight: 360,
} as const;
export function integerScale(width: number, height: number) {
  const fit = Math.min(width / VIEW.width, height / VIEW.height);
  return fit < 1 ? fit : Math.floor(fit);
}
