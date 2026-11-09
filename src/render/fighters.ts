import { drawExpandedFighter } from "./expanded-fighters";
import { drawWaveFighter } from "./wave-fighters";
import Phaser from "phaser";
import { MOVES, totalFrames } from "../combat/data";
import { CHARACTERS, moveFor } from "../combat/characters";
import { CHAIN_MOVES } from "../combat/chain-data";
import type { CharacterId, Fighter, MoveId } from "../combat/types";
import { SPRITE } from "./coordinates";
import {
  poses,
  attackPose,
  joints,
  stancePose,
  type Pose,
  type P,
} from "./motion";

export function createFighterTextures(
  scene: Phaser.Scene,
  characters: [CharacterId, CharacterId] = ["haku", "haku"],
) {
  for (const key of scene.textures.getTextureKeys())
    if (key.startsWith("fighter-")) scene.textures.remove(key);
  const save = (key: string, p: Pose, id: number) => {
    const canvas = document.createElement("canvas");
    canvas.width = SPRITE.width;
    canvas.height = SPRITE.height;
    const c = canvas.getContext("2d", { willReadFrequently: true })!;
    rasterize(
      canvas,
      c,
      p,
      characters[id],
      id === 1 && characters[0] === characters[1],
    );
    scene.textures.addCanvas(key, canvas);
  };
  for (let id = 0; id < 2; id++) {
    for (const [name, frames] of Object.entries(poses))
      if (!(name in MOVES))
        frames.forEach((p, i) => save(`fighter-${id}-${name}-${i}`, p, id));
    for (const name of Object.keys(MOVES) as MoveId[])
      for (
        let n = 0;
        n < totalFrames(CHARACTERS[characters[id]].moves[name]);
        n++
      )
        save(
          `fighter-${id}-${name}-${n}`,
          attackPose(name, n, characters[id]),
          id,
        );
    for (const stage of [2, 3])
      for (
        let n = 0;
        n < totalFrames(CHAIN_MOVES[characters[id]][stage === 2 ? 0 : 1]);
        n++
      )
        save(
          `fighter-${id}-chain${stage}-${n}`,
          attackPose("jab", n, characters[id], stage),
          id,
        );
  }
}
const shades = [16, 40, 72, 112, 156, 200, 232, 245];
const palette = Uint8Array.from({ length: 256 }, (_, v) =>
  shades.reduce((a, b) => (Math.abs(a - v) < Math.abs(b - v) ? a : b)),
);
function rasterize(
  canvas: HTMLCanvasElement,
  c: CanvasRenderingContext2D,
  p: Pose,
  character: CharacterId,
  alternate = false,
  anchorX: number = SPRITE.originX,
  anchorY: number = SPRITE.originY,
) {
  c.resetTransform();
  c.clearRect(0, 0, canvas.width, canvas.height);
  c.translate(anchorX, anchorY);
  drawFighter(c, p, character, alternate);
  c.resetTransform();
  const data = c.getImageData(0, 0, canvas.width, canvas.height);
  for (let n = 0; n < data.data.length; n += 4) {
    if (data.data[n + 3] < 128) {
      data.data[n + 3] = 0;
      continue;
    }
    const v = palette[data.data[n]];
    data.data[n] = data.data[n + 1] = data.data[n + 2] = v;
    data.data[n + 3] = 255;
  }
  c.putImageData(data, 0, 0);
}
/** Two persistent main canvases; upload only when rounded pixel joints actually change. */
export class PixelAnimator {
  private signatures = new Map<string, string>();
  updates = 0;
  constructor(private scene: Phaser.Scene) {}
  draw(
    id: number,
    pose: Pose,
    slot = "main",
    character: CharacterId = "haku",
    alternate = false,
  ): string {
    const key = `fighter-live-${slot}-${id}`,
      rounded = {} as Pose;
    rounded.turn = Math.round(pose.turn * 16) / 16;
    rounded.palm = Math.round(pose.palm * 16) / 16;
    for (const joint of joints)
      rounded[joint] = [Math.round(pose[joint][0]), Math.round(pose[joint][1])];
    const signature =
      character + alternate + Object.values(rounded).flat().join(",");
    if (!this.scene.textures.exists(key)) {
      const canvas = document.createElement("canvas");
      canvas.width = SPRITE.width;
      canvas.height = SPRITE.height;
      canvas.getContext("2d", { willReadFrequently: true });
      this.scene.textures.addCanvas(key, canvas);
      this.signatures.delete(key);
    }
    if (this.signatures.get(key) !== signature) {
      const texture = this.scene.textures.get(
          key,
        ) as Phaser.Textures.CanvasTexture,
        canvas = texture.getSourceImage() as HTMLCanvasElement;
      rasterize(
        canvas,
        canvas.getContext("2d")!,
        rounded,
        character,
        alternate,
      );
      texture.refresh();
      this.signatures.set(key, signature);
      this.updates++;
    }
    return key;
  }
}
export function drawPortrait(
  canvas: HTMLCanvasElement,
  character: CharacterId,
) {
  canvas.width = 144;
  canvas.height = 144;
  rasterize(
    canvas,
    canvas.getContext("2d", { willReadFrequently: true })!,
    stancePose(character),
    character,
    false,
    72,
    126,
  );
}
export function drawFighter(
  c: CanvasRenderingContext2D,
  p: Pose,
  character: CharacterId,
  alternate = false,
) {
  if (drawWaveFighter(c, p, character, alternate)) return;
  if (drawExpandedFighter(c, p, character, alternate)) return;
  const swift = character === "sumi",
    heavy = character === "iwa";
  const dark = swift ? !alternate : alternate;
  const ink = "#101012",
    skin = heavy ? "#bcbcbc" : swift ? "#c8c8c8" : "#d9d9d9",
    light = "#f5f5f5",
    shade = swift ? "#6e6e6e" : "#8d8d8d";
  const cloth = heavy ? skin : dark ? "#373739" : "#dddddf",
    clothShade = heavy ? shade : dark ? "#202022" : "#505050",
    edge = heavy ? light : dark ? "#a4a4a8" : "#f3f3f3";
  const poly = (pts: P[], fill: string, stroke = ink) => {
    c.beginPath();
    pts.forEach(([x, y], i) =>
      i
        ? c.lineTo(Math.round(x), Math.round(y))
        : c.moveTo(Math.round(x), Math.round(y)),
    );
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = 1.5;
      c.stroke();
    }
  };
  const line = (a: P, b: P, color: string, w = 1) => {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(Math.round(a[0]), Math.round(a[1]));
    c.lineTo(Math.round(b[0]), Math.round(b[1]));
    c.stroke();
  };
  const px = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), w, h);
  };
  const limb = (
    a: P,
    b: P,
    wa: number,
    wb: number,
    color: string,
    highlight: string,
  ) => {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      l = Math.hypot(dx, dy) || 1,
      nx = -dy / l,
      ny = dx / l;
    poly(
      [
        [a[0] + (nx * wa) / 2, a[1] + (ny * wa) / 2],
        [
          (a[0] + b[0]) * 0.5 + nx * wa * 0.58,
          (a[1] + b[1]) * 0.5 + ny * wa * 0.58,
        ],
        [b[0] + (nx * wb) / 2, b[1] + (ny * wb) / 2],
        [b[0] - (nx * wb) / 2, b[1] - (ny * wb) / 2],
        [
          (a[0] + b[0]) * 0.5 - nx * wa * 0.5,
          (a[1] + b[1]) * 0.5 - ny * wa * 0.5,
        ],
        [a[0] - (nx * wa) / 2, a[1] - (ny * wa) / 2],
      ],
      color,
    );
    line(
      [a[0] + nx * (wa / 2 - 2), a[1] + ny * (wa / 2 - 2)],
      [b[0] + nx * (wb / 2 - 2), b[1] + ny * (wb / 2 - 2)],
      highlight,
      2,
    );
  };
  const boot = (f: P, heelFirst = false) => {
    if (heavy) {
      poly(
        [
          [f[0] - 7, f[1] - 6],
          [f[0] + 4, f[1] - 6],
          [f[0] + 11, f[1] - 2],
          [f[0] + 10, f[1]],
          [f[0] - 8, f[1]],
        ],
        skin,
      );
      line([f[0] - 4, f[1] - 4], [f[0] + 4, f[1] - 4], light, 2);
      for (let n = 0; n < 3; n++) px(f[0] + 4 + n * 2, f[1] - 2, 1, 1, shade);
      return;
    }
    c.save();
    if (heelFirst) {
      c.translate(f[0] * 2, 0);
      c.scale(-1, 1);
    }
    poly(
      [
        [f[0] - 6, f[1] - 7],
        [f[0] + 4, f[1] - 7],
        [f[0] + 10, f[1] - 3],
        [f[0] + 10, f[1]],
        [f[0] - 7, f[1]],
      ],
      ink,
      edge,
    );
    px(f[0] - 4, f[1] - 4, 8, 1, "#858585");
    c.restore();
  };
  const fist = (h: P, rear = false) => {
    if (p.palm > 0.5 && !rear) {
      poly(
        [
          [h[0] - 5, h[1] + 3],
          [h[0] - 5, h[1] - 5],
          [h[0] - 2, h[1] - 9],
          [h[0] + 5, h[1] - 9],
          [h[0] + 7, h[1] - 5],
          [h[0] + 6, h[1] + 4],
          [h[0], h[1] + 6],
        ],
        skin,
      );
      line([h[0], h[1] - 8], [h[0], h[1] - 2], shade);
      line([h[0] + 3, h[1] - 8], [h[0] + 3, h[1] - 2], ink);
      line([h[0] - 3, h[1] + 2], [h[0] + 4, h[1] + 1], light, 2);
      return;
    }
    poly(
      [
        [h[0] - 5, h[1] - 5],
        [h[0] + 4, h[1] - 5],
        [h[0] + 7, h[1] - 2],
        [h[0] + 7, h[1] + 3],
        [h[0] + 2, h[1] + 5],
        [h[0] - 5, h[1] + 3],
      ],
      swift ? (alternate ? light : "#484848") : rear ? shade : light,
    );
    line([h[0] - 2, h[1] - 3], [h[0] + 4, h[1] - 3], skin);
    line([h[0] - 3, h[1] + 1], [h[0] + 3, h[1] + 1], shade);
    px(h[0] - 5, h[1] - 3, 2, 6, ink);
  };
  // Far limbs are shaded and laid behind the torso; proportions stay fixed across every pose.
  limb(
    [p.hip[0] - 5, p.hip[1]],
    p.rearKnee,
    heavy ? 23 : 15,
    heavy ? 18 : 12,
    clothShade,
    shade,
  );
  limb(
    p.rearKnee,
    p.rearFoot,
    heavy ? 18 : 12,
    heavy ? 12 : 8,
    clothShade,
    shade,
  );
  boot(p.rearFoot);
  limb(
    [p.shoulder[0] - 8, p.shoulder[1] + 3],
    p.rearElbow,
    heavy ? 18 : 10,
    heavy ? 13 : 8,
    shade,
    skin,
  );
  limb(p.rearElbow, p.rearHand, heavy ? 14 : 8, heavy ? 10 : 6, shade, skin);
  fist(p.rearHand, true);
  limb(
    [p.hip[0] + 5, p.hip[1]],
    p.knee,
    heavy ? 25 : 17,
    heavy ? 19 : 13,
    cloth,
    edge,
  );
  limb(p.knee, p.foot, heavy ? 19 : 13, heavy ? 12 : 8, cloth, edge);
  boot(p.foot, p.turn > 0.5 && p.foot[1] < -20);
  line(
    [p.knee[0] - 3, p.knee[1] - 1],
    [p.knee[0] + 4, p.knee[1] + 3],
    clothShade,
    2,
  );
  const [sx, sy] = p.shoulder,
    [hx, hy] = p.hip;
  const turned = p.turn > 0.5;
  if (heavy) {
    // The sumo silhouette uses bare limbs and a broad belly, with a contrasting mawashi.
    poly(
      [
        [sx - 15, sy - 5],
        [sx + 14, sy - 5],
        [sx + 21, sy + 9],
        [hx + 23, hy - 9],
        [hx + 21, hy + 5],
        [hx - 21, hy + 5],
        [hx - 25, hy - 8],
        [sx - 22, sy + 12],
      ],
      skin,
    );
    poly(
      [
        [sx - 15, sy + 5],
        [sx - 13, sy + 18],
        [hx - 17, hy + 1],
        [hx - 22, hy - 8],
      ],
      shade,
      "",
    );
    line([sx - 10, sy + 8], [sx - 1, sy + 11], light, 2);
    line([sx + 2, sy + 11], [sx + 12, sy + 8], light, 2);
    line([hx - 12, hy - 13], [hx + 12, hy - 12], shade, 2);
    px(hx + 1, hy - 8, 2, 2, ink);
    const belt = alternate ? "#e0e0e0" : "#282828";
    poly(
      [
        [hx - 24, hy - 3],
        [hx + 23, hy - 3],
        [hx + 22, hy + 7],
        [hx - 22, hy + 7],
      ],
      belt,
      edge,
    );
    poly(
      [
        [hx - 8, hy + 6],
        [hx + 8, hy + 6],
        [hx + 7, hy + 19],
        [hx - 6, hy + 19],
      ],
      belt,
      edge,
    );
    line(
      [hx - 19, hy + 1],
      [hx + 18, hy + 1],
      alternate ? shade : "#888888",
      2,
    );
  } else {
    poly(
      [
        [sx - 9, sy - 3],
        [sx + 7, sy - 4],
        [sx + 14, sy + 3],
        [sx + 10, sy + 16],
        [hx + 12, hy - 1],
        [hx + 10, hy + 6],
        [hx - 11, hy + 5],
        [hx - 13, hy - 3],
        [sx - 12, sy + 12],
        [sx - 14, sy + 3],
      ],
      cloth,
    );
    if (!turned)
      poly(
        [
          [sx - 4, sy - 3],
          [sx + 4, sy - 4],
          [sx + 7, sy + 4],
          [sx, sy + 14],
          [sx - 7, sy + 5],
        ],
        skin,
      );
    if (turned) {
      line([sx, sy + 3], [hx, hy - 2], clothShade, 2);
      line([sx - 9, sy + 5], [sx + 7, sy + 5], edge, 2);
      // Back seam and crossed folds make the rotation readable without flipping the combat root.
    } else {
      line([sx - 7, sy + 2], [sx + 4, sy + 18], edge, 3);
      line([sx + 7, sy + 1], [hx - 4, hy - 1], clothShade, 2);
    }
    line([sx - 9, sy + 16], [hx - 8, hy - 3], edge, 2);
    line([sx + 6, sy + 20], [hx + 6, hy - 2], clothShade, 2);
    // Belt, hanging knots, fabric seams and pixel clusters make a readable martial-arts silhouette.
    poly(
      [
        [hx - 12, hy - 2],
        [hx + 11, hy - 2],
        [hx + 11, hy + 3],
        [hx - 12, hy + 4],
      ],
      dark ? light : ink,
      ink,
    );
    poly(
      [
        [hx + 1, hy + 2],
        [hx + 5, hy + 2],
        [hx + 10, hy + 17],
        [hx + 6, hy + 15],
      ],
      dark ? skin : ink,
      ink,
    );
    px(hx - 8, hy + 8, 3, 5, clothShade);
    line([sx - 9, sy + 11], [sx - 4, sy + 17], clothShade, 2);
    line([sx + 5, sy + 19], [sx + 9, sy + 11], edge, 1);
    poly(
      [
        [hx - 11, hy + 6],
        [hx - 4, hy + 9],
        [hx - 13, hy + 13],
      ],
      clothShade,
      "",
    );
    poly(
      [
        [p.knee[0] - 4, p.knee[1] - 6],
        [p.knee[0] + 5, p.knee[1] - 2],
        [p.knee[0] + 2, p.knee[1] + 3],
      ],
      clothShade,
      "",
    );
    px(hx + 6, hy + 10, 2, 6, edge);
  }
  const [nx, ny] = p.head;
  limb([sx, sy - 1], [nx, ny + 8], 8, 8, skin, light);
  c.save();
  if (turned) {
    c.translate(nx * 2, 0);
    c.scale(-1, 1);
  }
  poly(
    [
      [nx - 6, ny - 9],
      [nx + 4, ny - 9],
      [nx + 8, ny - 4],
      [nx + 7, ny],
      [nx + 10, ny + 3],
      [nx + 7, ny + 5],
      [nx + 5, ny + 10],
      [nx - 2, ny + 10],
      [nx - 7, ny + 4],
      [nx - 8, ny - 4],
    ],
    skin,
  );
  if (!heavy)
    poly(
      [
        [nx - 8, ny],
        [nx - 9, ny - 9],
        [nx - 5, ny - 13],
        [nx + 5, ny - 12],
        [nx + 9, ny - 7],
        [nx + 7, ny - 3],
        [nx + 2, ny - 4],
        [nx - 1, ny],
        [nx - 4, ny - 2],
        [nx - 4, ny + 4],
      ],
      swift ? light : ink,
    );
  else {
    px(nx - 7, ny - 10, 12, 4, ink);
    poly(
      [
        [nx - 5, ny - 10],
        [nx - 7, ny - 16],
        [nx - 2, ny - 20],
        [nx + 4, ny - 17],
        [nx + 4, ny - 12],
      ],
      ink,
      shade,
    );
    line([nx - 7, ny - 7], [nx + 5, ny - 7], ink, 2);
    px(nx + 1, ny + 7, 5, 3, ink);
  }
  if (!heavy) px(nx - 8, ny - 4, 15, 3, swift ? ink : "#f0f0f0");
  px(nx + 4, ny + 1, 3, 2, ink);
  px(nx + 7, ny + 4, 2, 2, light);
  px(nx + 2, ny + 7, 4, 1, ink);
  px(nx - 4, ny + 4, 2, 3, shade);
  if (!heavy)
    poly(
      [
        [nx - 7, ny - 3],
        [nx - 12, ny - 1],
        [nx - 23, ny - 4],
        [nx - 15, ny + 2],
        [nx - 8, ny],
      ],
      swift ? skin : light,
    );
  c.restore();
  const shoulder: P = [sx + 8, sy + 4];
  limb(shoulder, p.elbow, heavy ? 21 : 12, heavy ? 15 : 9, skin, light);
  limb(p.elbow, p.hand, heavy ? 16 : 9, heavy ? 11 : 7, skin, light);
  // Tendon and wrist-wrap details are kept in the same local limb space.
  const wx = p.hand[0] * 0.75 + p.elbow[0] * 0.25,
    wy = p.hand[1] * 0.75 + p.elbow[1] * 0.25;
  limb([wx, wy], p.hand, 9, 8, light, shade);
  fist(p.hand);
  px(sx + 8, sy + 5, 3, 5, shade);
}
export function textureFor(f: Fighter, visualFrame: number): string {
  let name = "idle",
    frame = 0;
  if (f.state === "attack" && f.move) {
    name = f.move;
    if (f.comboStage >= 2) name = `chain${f.comboStage}`;
    frame = Math.min(f.frame, totalFrames(moveFor(f, f.move)) - 1);
  } else if (f.state === "ko" || f.state === "knockdown") {
    name = "ko";
    frame = f.state === "ko" ? (visualFrame < 18 ? 0 : 1) : 1;
  } else if (f.state === "hitstun") {
    name = f.guardLow && f.y === 0 ? "lowhit" : "hit";
    frame = name === "lowhit" ? 0 : f.stun > 7 ? 0 : 1;
  } else if (f.state === "landing") {
    name = "land";
    frame = f.stun > 2 ? 0 : 1;
  } else if (f.state === "jump") {
    name = f.y > -6 && f.vy < 0 ? "takeoff" : "jump";
    frame = f.vy < 0 ? 0 : 1;
  } else if (f.state === "guard" || f.state === "blockstun") {
    name = f.guardLow
      ? "lowguard"
      : f.state === "guard" && !f.input.defend
        ? "retreat"
        : "guard";
    frame = name === "retreat" ? Math.floor(f.frame / 7) % 4 : 0;
  } else if (f.state === "crouch") name = "crouch";
  else if (f.state === "walk") {
    name = "walk";
    frame = Math.floor(f.frame / 6) % 4;
  } else frame = Math.floor(f.frame / 12) % 4;
  return `fighter-${f.id}-${name}-${frame}`;
}
export const moveNames = Object.keys(MOVES) as MoveId[];
