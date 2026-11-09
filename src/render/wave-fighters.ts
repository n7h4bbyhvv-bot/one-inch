import type { CharacterId } from "../combat/types";
import type { WaveId } from "../combat/second-wave";
import type { Pose, P } from "./motion";
// Original articulated pixel costumes. All frames share anatomy, palette and clothing construction.
type Outfit = {
  top: string;
  pants: string;
  skin: string;
  arm: number;
  leg: number;
  body: number;
  sleeve: number;
};
const costumes: Record<WaveId, Outfit> = {
  zhen: {
    top: "#282828",
    pants: "#484848",
    skin: "#c8c8c8",
    arm: 10,
    leg: 13,
    body: 11,
    sleeve: 0.55,
  },
  lan: {
    top: "#c8c8c8",
    pants: "#282828",
    skin: "#c8c8c8",
    arm: 13,
    leg: 18,
    body: 14,
    sleeve: 1,
  },
  bian: {
    top: "#282828",
    pants: "#c8c8c8",
    skin: "#9c9c9c",
    arm: 10,
    leg: 17,
    body: 12,
    sleeve: 0,
  },
  gou: {
    top: "#707070",
    pants: "#282828",
    skin: "#c8c8c8",
    arm: 9,
    leg: 13,
    body: 10,
    sleeve: 0.65,
  },
  botte: {
    top: "#282828",
    pants: "#282828",
    skin: "#e8e8e8",
    arm: 9,
    leg: 11,
    body: 10,
    sleeve: 0,
  },
  musubi: {
    top: "#e8e8e8",
    pants: "#c8c8c8",
    skin: "#9c9c9c",
    arm: 15,
    leg: 19,
    body: 17,
    sleeve: 0.82,
  },
  ying: {
    top: "#282828",
    pants: "#484848",
    skin: "#9c9c9c",
    arm: 11,
    leg: 16,
    body: 12,
    sleeve: 0.35,
  },
  bo: {
    top: "#484848",
    pants: "#484848",
    skin: "#c8c8c8",
    arm: 16,
    leg: 19,
    body: 17,
    sleeve: 0,
  },
};
export function drawWaveFighter(
  c: CanvasRenderingContext2D,
  p: Pose,
  character: CharacterId,
  alternate: boolean,
): boolean {
  if (!(character in costumes)) return false;
  const id = character as WaveId,
    raw = costumes[id],
    o = { ...raw };
  const ink = "#101010",
    shadow = "#484848",
    white = "#e8e8e8",
    light = "#9c9c9c";
  if (alternate) {
    o.top = raw.top === white || raw.top === "#c8c8c8" ? "#282828" : "#c8c8c8";
    o.pants = raw.pants === "#c8c8c8" ? "#484848" : "#c8c8c8";
  }
  const poly = (pts: P[], fill: string, edge = ink) => {
    c.beginPath();
    pts.forEach(([x, y], i) =>
      i
        ? c.lineTo(Math.round(x), Math.round(y))
        : c.moveTo(Math.round(x), Math.round(y)),
    );
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = 1.5;
      c.stroke();
    }
  };
  const line = (a: P, b: P, color: string, w = 1) => {
    c.beginPath();
    c.moveTo(Math.round(a[0]), Math.round(a[1]));
    c.lineTo(Math.round(b[0]), Math.round(b[1]));
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  };
  const px = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), w, h);
  };
  const lerp = (a: P, b: P, t: number): P => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
  ];
  const seg = (
    a: P,
    b: P,
    w: number,
    end: number,
    fill: string,
    highlight = light,
  ) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      nx = -(b[1] - a[1]) / len,
      ny = (b[0] - a[0]) / len;
    poly(
      [
        [a[0] + (nx * w) / 2, a[1] + (ny * w) / 2],
        [b[0] + (nx * end) / 2, b[1] + (ny * end) / 2],
        [b[0] - (nx * end) / 2, b[1] - (ny * end) / 2],
        [a[0] - (nx * w) / 2, a[1] - (ny * w) / 2],
      ],
      fill,
    );
    line(
      [a[0] + nx * (w / 2 - 2), a[1] + ny * (w / 2 - 2)],
      [b[0] + nx * (end / 2 - 2), b[1] + ny * (end / 2 - 2)],
      highlight,
      2,
    );
  };
  const shoe = (f: P, rear: boolean) => {
    const boot = id === "botte",
      wrestle = id === "bo",
      cloth = id === "zhen" || id === "lan" || id === "bian" || id === "gou";
    const fill = boot
      ? white
      : cloth
        ? ink
        : wrestle
          ? shadow
          : rear
            ? shadow
            : o.skin;
    if (boot || wrestle)
      poly(
        [
          [f[0] - 6, f[1] - 13],
          [f[0] + 3, f[1] - 13],
          [f[0] + 4, f[1] - 5],
          [f[0] + 11, f[1] - 3],
          [f[0] + 12, f[1]],
          [f[0] - 7, f[1]],
        ],
        fill,
      );
    else
      poly(
        [
          [f[0] - 6, f[1] - 6],
          [f[0] + 3, f[1] - 5],
          [f[0] + 10, f[1] - 2],
          [f[0] + 9, f[1]],
          [f[0] - 7, f[1]],
        ],
        fill,
      );
    line([f[0] - 6, f[1]], [f[0] + 10, f[1]], cloth ? white : ink, 2);
    if (boot || wrestle) {
      for (let i = 0; i < 3; i++)
        line(
          [f[0] - 2, f[1] - 10 + i * 3],
          [f[0] + 3, f[1] - 9 + i * 3],
          boot ? shadow : white,
        );
      px(f[0] + 6, f[1] - 3, 4, 2, boot ? ink : white);
    }
    if (!cloth && !boot && !wrestle)
      for (let i = 0; i < 3; i++) px(f[0] + 3 + i * 2, f[1] - 2, 1, 1, shadow);
  };
  const leg = (hip: P, knee: P, foot: P, rear: boolean) => {
    const pants = rear ? shadow : o.pants;
    if (id === "bo") {
      const hem = lerp(hip, knee, 0.57);
      seg(hip, hem, o.leg + 2, 17, pants, white);
      seg(hem, knee, 16, 13, rear ? light : o.skin);
      seg(knee, foot, 13, 8, rear ? light : o.skin);
      line(lerp(hip, hem, 0.2), lerp(hip, hem, 0.95), white, 3);
      px(knee[0] - 5, knee[1] - 3, 9, 6, shadow);
    } else {
      seg(hip, knee, o.leg, o.leg - 2, pants, rear ? light : white);
      seg(
        knee,
        foot,
        o.leg - 2,
        id === "botte" ? 7 : 9,
        pants,
        rear ? light : white,
      );
      line([knee[0] - 3, knee[1] - 3], [knee[0] + 3, knee[1] + 1], ink, 2);
      if (id === "botte")
        line(lerp(hip, knee, 0.2), lerp(knee, foot, 0.86), white, 2);
      if (id === "ying") {
        line(lerp(knee, foot, 0.74), lerp(knee, foot, 0.9), ink, 4);
      }
      if (id === "musubi" || id === "lan" || id === "bian")
        line(
          lerp(hip, knee, 0.35),
          lerp(knee, foot, 0.25),
          rear ? ink : shadow,
          1,
        );
    }
    shoe(foot, rear);
  };
  const hand = (h: P, rear: boolean) => {
    const fill = id === "botte" ? shadow : rear ? light : o.skin;
    if (id === "gou") {
      poly(
        [
          [h[0] - 4, h[1] + 4],
          [h[0] - 5, h[1] - 4],
          [h[0] + 3, h[1] - 6],
          [h[0] + 7, h[1] - 3],
          [h[0] + 6, h[1] + 2],
          [h[0] + 3, h[1] + 4],
          [h[0] + 2, h[1] - 1],
        ],
        fill,
      );
      line([h[0] - 1, h[1] - 3], [h[0] + 4, h[1] - 2], white, 1);
    } else if (p.palm > 0.5) {
      poly(
        [
          [h[0] - 4, h[1] + 4],
          [h[0] - 5, h[1] - 4],
          [h[0] - 2, h[1] - 8],
          [h[0] + 3, h[1] - 8],
          [h[0] + 6, h[1] - 3],
          [h[0] + 5, h[1] + 4],
        ],
        fill,
      );
      for (let i = 0; i < 2; i++)
        line([h[0] + i * 3, h[1] - 6], [h[0] + i * 3, h[1] - 1], shadow);
    } else {
      poly(
        [
          [h[0] - 4, h[1] - 5],
          [h[0] + 4, h[1] - 5],
          [h[0] + 7, h[1] - 1],
          [h[0] + 5, h[1] + 4],
          [h[0] - 4, h[1] + 4],
        ],
        fill,
      );
      line([h[0] - 1, h[1] - 3], [h[0] + 4, h[1] - 2], white, 2);
      line([h[0] - 1, h[1] + 1], [h[0] + 4, h[1] + 1], shadow);
    }
  };
  const arm = (a: P, e: P, h: P, rear: boolean) => {
    const skin = rear ? light : o.skin;
    seg(a, e, o.arm, o.arm - 2, skin);
    seg(e, h, o.arm - 2, 6, skin);
    if (o.sleeve > 0) {
      const end =
        o.sleeve > 0.7
          ? lerp(e, h, (o.sleeve - 0.7) * 3)
          : lerp(a, e, o.sleeve / 0.7);
      seg(a, end, o.arm + 5, o.arm + 3, rear ? shadow : o.top, white);
      line([end[0] - 3, end[1]], [end[0] + 3, end[1] + 2], shadow, 2);
    }
    if (id === "zhen" || id === "gou")
      seg(
        lerp(e, h, 0.72),
        lerp(e, h, 0.95),
        9,
        8,
        id === "zhen" ? white : ink,
        light,
      );
    if (id === "bo") {
      line(lerp(a, e, 0.25), lerp(a, e, 0.7), shadow, 2);
      line(lerp(e, h, 0.2), lerp(e, h, 0.62), white, 1);
    }
    hand(h, rear);
  };
  leg([p.hip[0] - 5, p.hip[1]], p.rearKnee, p.rearFoot, true);
  arm([p.shoulder[0] - 8, p.shoulder[1] + 2], p.rearElbow, p.rearHand, true);
  leg([p.hip[0] + 5, p.hip[1]], p.knee, p.foot, false);
  const [sx, sy] = p.shoulder,
    [hx, hy] = p.hip,
    w = o.body;
  poly(
    [
      [sx - w, sy - 4],
      [sx + w - 2, sy - 4],
      [sx + w + 2, sy + 8],
      [hx + w, hy + 4],
      [hx - w, hy + 4],
      [sx - w - 3, sy + 9],
    ],
    o.top,
  );
  poly(
    [
      [sx - w + 2, sy + 5],
      [sx - 4, sy + 10],
      [hx - 3, hy + 2],
      [hx - w + 1, hy + 2],
    ],
    shadow,
    "",
  );
  line([sx + w - 2, sy + 8], [hx + w - 2, hy + 1], light, 2);
  if (id === "musubi") {
    if (p.turn > 0.55) {
      poly(
        [
          [sx - 8, sy + 7],
          [sx + 8, sy + 7],
          [sx + 9, sy + 20],
          [sx - 7, sy + 20],
        ],
        light,
        shadow,
      );
      line([sx, sy + 9], [hx, hy - 4], shadow, 2);
      for (let n = 0; n < 3; n++)
        line([sx - 5, sy + 10 + n * 3], [sx + 5, sy + 10 + n * 3], white);
    } else {
      poly(
        [
          [sx - 6, sy - 4],
          [sx + 6, sy - 4],
          [sx + 4, sy + 5],
          [sx, sy + 12],
          [sx - 6, sy + 1],
        ],
        o.skin,
      );
      line([sx - 8, sy - 1], [hx + 8, hy], white, 4);
      line([sx + 7, sy - 1], [hx - 7, hy], shadow, 3);
    }
    line([hx - w, hy], [hx + w, hy], ink, 5);
    line([hx + 2, hy], [hx + 9, hy + 15], ink, 4);
    line([hx + 6, hy], [hx + 16, hy + 11], ink, 3);
    for (let n = 0; n < 3; n++)
      line([sx + 9 + n, sy + 9], [hx + 8 + n, hy - 3], light, 1);
  } else if (id === "bo") {
    poly(
      [
        [sx - 8, sy - 4],
        [sx + 8, sy - 4],
        [sx + 8, sy + 4],
        [sx + 3, sy + 13],
        [sx - 3, sy + 13],
        [sx - 8, sy + 4],
      ],
      o.skin,
    );
    line([sx - w + 4, sy], [hx - w + 3, hy + 1], white, 3);
    line([sx + w - 4, sy], [hx + w - 4, hy + 1], white, 3);
    line([sx - 6, sy + 19], [sx + 6, sy + 19], light, 1);
    px(sx - 2, sy + 20, 4, 7, ink);
  } else if (id === "zhen" || id === "gou") {
    line([sx - 4, sy - 5], [sx + 4, sy - 5], ink, 5);
    line([sx + 2, sy], [hx + 2, hy], ink, 2);
    for (let i = 0; i < 3; i++) {
      const v = lerp([sx + 2, sy + 5], [hx + 2, hy - 5], i / 2);
      line([v[0] - 3, v[1]], [v[0] + 4, v[1]], white, 2);
      px(v[0] + 2, v[1] - 1, 2, 3, ink);
    }
    if (id === "gou") line([hx - w, hy], [hx + w, hy], ink, 3);
  } else if (id === "lan") {
    line([sx - 5, sy - 4], [hx + 5, hy - 2], white, 3);
    line([hx - w, hy], [hx + w, hy], shadow, 3);
    poly(
      [
        [hx - w, hy],
        [hx + w, hy],
        [hx + w + 4, hy + 12],
        [hx + 1, hy + 10],
        [hx - 3, hy + 15],
        [hx - w - 4, hy + 10],
      ],
      o.top,
    );
    line([hx + 1, hy], [hx + 1, hy + 9], shadow, 1);
  } else if (id === "bian") {
    poly(
      [
        [sx - 6, sy - 4],
        [sx + 5, sy - 4],
        [sx + 5, sy + 6],
        [sx, sy + 10],
        [sx - 6, sy + 2],
      ],
      o.skin,
    );
    line([sx - 7, sy], [hx + 3, hy], white, 2);
    line([hx - w, hy], [hx + w, hy], ink, 4);
    poly(
      [
        [hx - w, hy],
        [hx - 2, hy],
        [hx - 4, hy + 10],
        [hx - w - 2, hy + 13],
      ],
      o.top,
    );
  } else if (id === "ying") {
    line([hx - w - 2, hy - 2], [hx + w + 1, hy - 2], white, 6);
    poly(
      [
        [hx + 1, hy],
        [hx + 10, hy],
        [hx + 18, hy + 20],
        [hx + 9, hy + 19],
      ],
      shadow,
      white,
    );
    line([sx - 5, sy], [hx + 5, hy], light, 2);
  } else {
    line([sx - w + 2, sy], [hx - w + 2, hy], white, 2);
    line([sx + w - 2, sy], [hx + w - 2, hy], white, 2);
    px(sx - 3, sy + 12, 6, 2, white);
  }
  const [nx, ny] = p.head;
  seg([sx, sy - 1], [nx, ny + 7], 8, 7, o.skin);
  c.save();
  if (p.turn > 0.5) {
    c.translate(nx * 2, 0);
    c.scale(-1, 1);
  }
  // Profile face: brow, nose, cheek, jaw and small eye highlight remain readable at 1x.
  poly(
    [
      [nx - 7, ny - 7],
      [nx + 4, ny - 8],
      [nx + 7, ny - 3],
      [nx + 7, ny],
      [nx + 10, ny + 2],
      [nx + 7, ny + 4],
      [nx + 6, ny + 9],
      [nx, ny + 11],
      [nx - 6, ny + 7],
      [nx - 8, ny + 1],
    ],
    o.skin,
  );
  poly(
    [
      [nx - 6, ny + 1],
      [nx - 2, ny + 5],
      [nx + 6, ny + 7],
      [nx + 4, ny + 10],
      [nx - 2, ny + 10],
      [nx - 6, ny + 7],
    ],
    light,
    "",
  );
  px(nx + 3, ny - 1, 4, 1, ink);
  px(nx + 5, ny, 2, 2, ink);
  px(nx + 5, ny, 1, 1, white);
  px(nx + 4, ny + 6, 3, 1, shadow);
  px(nx - 6, ny, 2, 4, shadow);
  const hair = id === "lan" ? light : ink;
  poly(
    [
      [nx - 8, ny - 7],
      [nx - 3, ny - 11],
      [nx + 5, ny - 10],
      [nx + 7, ny - 6],
      [nx + 3, ny - 5],
      [nx, ny - 6],
      [nx - 4, ny - 2],
      [nx - 5, ny + 4],
      [nx - 8, ny + 3],
    ],
    hair,
  );
  line([nx - 5, ny - 7], [nx + 2, ny - 8], id === "lan" ? white : shadow, 2);
  if (id === "lan")
    poly(
      [
        [nx - 9, ny - 10],
        [nx - 13, ny - 8],
        [nx - 14, ny - 3],
        [nx - 9, ny],
        [nx - 7, ny - 5],
      ],
      light,
      white,
    );
  if (id === "musubi" || id === "bian") {
    poly(
      [
        [nx - 7, ny - 6],
        [nx - 12, ny - 4],
        [nx - 10, ny + 5],
        [nx - 14, ny + 10],
        [nx - 11, ny + 13],
        [nx - 6, ny + 6],
      ],
      ink,
    );
    px(nx - 11, ny + 7, 3, 2, white);
  }
  if (id === "ying") {
    line([nx - 7, ny - 4], [nx + 6, ny - 5], white, 3);
    line([nx - 8, ny - 4], [nx - 18, ny + 4], ink, 4);
    line([nx - 10, ny - 3], [nx - 21, ny - 1], light, 2);
  }
  if (id === "bo") {
    line([nx - 5, ny - 9], [nx - 5, ny + 6], white, 2);
    poly(
      [
        [nx - 9, ny - 3],
        [nx - 4, ny - 3],
        [nx - 3, ny + 5],
        [nx - 7, ny + 7],
        [nx - 10, ny + 3],
      ],
      shadow,
      white,
    );
    px(nx - 8, ny, 3, 3, ink);
  }
  if (id === "botte") line([nx - 6, ny - 8], [nx + 3, ny - 8], white, 1);
  c.restore();
  arm([sx + 7, sy + 2], p.elbow, p.hand, false);
  return true;
}
