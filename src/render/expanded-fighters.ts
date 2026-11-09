import type { CharacterId } from "../combat/types";
import type { Pose, P } from "./motion";
import type { NewStyle } from "./expanded-keys";
type Outfit = {
  skin: string;
  top: string;
  pants: string;
  shade: string;
  edge: string;
  arm: number;
  leg: number;
  shorts: boolean;
};
const costumes: Record<NewStyle, Outfit> = {
  lie: {
    skin: "#c8c8c8",
    top: "#c8c8c8",
    pants: "#282828",
    shade: "#707070",
    edge: "#e8e8e8",
    arm: 12,
    leg: 16,
    shorts: true,
  },
  yue: {
    skin: "#c8c8c8",
    top: "#707070",
    pants: "#c8c8c8",
    shade: "#484848",
    edge: "#e8e8e8",
    arm: 15,
    leg: 19,
    shorts: false,
  },
  rin: {
    skin: "#e8e8e8",
    top: "#282828",
    pants: "#282828",
    shade: "#484848",
    edge: "#c8c8c8",
    arm: 10,
    leg: 14,
    shorts: false,
  },
  arco: {
    skin: "#9c9c9c",
    top: "#c8c8c8",
    pants: "#282828",
    shade: "#484848",
    edge: "#e8e8e8",
    arm: 11,
    leg: 17,
    shorts: false,
  },
  qin: {
    skin: "#c8c8c8",
    top: "#282828",
    pants: "#484848",
    shade: "#707070",
    edge: "#e8e8e8",
    arm: 14,
    leg: 18,
    shorts: true,
  },
};
export function drawExpandedFighter(
  c: CanvasRenderingContext2D,
  p: Pose,
  character: CharacterId,
  alternate: boolean,
): boolean {
  if (!(character in costumes)) return false;
  const id = character as NewStyle,
    raw = costumes[id],
    o = { ...raw };
  if (alternate) {
    o.top =
      id === "lie" ? "#9c9c9c" : raw.top === "#282828" ? "#c8c8c8" : "#282828";
    o.pants =
      raw.pants === "#282828" || raw.pants === "#484848"
        ? "#c8c8c8"
        : "#484848";
    o.edge = "#e8e8e8";
  }
  const ink = "#101010",
    white = "#f5f5f5",
    dark = "#484848";
  const poly = (points: P[], fill: string, stroke = ink) => {
    c.beginPath();
    points.forEach(([x, y], n) =>
      n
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
    c.beginPath();
    c.strokeStyle = color;
    c.lineWidth = w;
    c.moveTo(Math.round(a[0]), Math.round(a[1]));
    c.lineTo(Math.round(b[0]), Math.round(b[1]));
    c.stroke();
  };
  const px = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), w, h);
  };
  const along = (a: P, b: P, t: number): P => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
  ];
  const segment = (
    a: P,
    b: P,
    w: number,
    end: number,
    fill: string,
    edge: string,
  ) => {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      len = Math.hypot(dx, dy) || 1,
      nx = -dy / len,
      ny = dx / len;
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
      edge,
      2,
    );
  };
  const foot = (f: P, rear: boolean) => {
    poly(
      [
        [f[0] - 6, f[1] - 6],
        [f[0] + 3, f[1] - 6],
        [f[0] + 10, f[1] - 2],
        [f[0] + 9, f[1]],
        [f[0] - 7, f[1]],
      ],
      id === "yue" ? ink : rear ? o.shade : o.skin,
      id === "yue" ? o.edge : ink,
    );
    line(
      [f[0] - 4, f[1] - 3],
      [f[0] + 5, f[1] - 2],
      id === "yue" ? dark : white,
      1,
    );
    if (id !== "yue")
      for (let i = 0; i < 3; i++) px(f[0] + 4 + i * 2, f[1] - 1, 1, 1, dark);
  };
  const hand = (h: P, rear: boolean) => {
    const fill = rear
      ? o.shade
      : id === "qin"
        ? alternate
          ? "#e8e8e8"
          : "#484848"
        : id === "lie"
          ? white
          : o.skin;
    if (p.palm > 0.5) {
      poly(
        [
          [h[0] - 4, h[1] + 4],
          [h[0] - 5, h[1] - 3],
          [h[0] - 2, h[1] - 8],
          [h[0] + 4, h[1] - 8],
          [h[0] + 6, h[1] - 3],
          [h[0] + 5, h[1] + 4],
        ],
        fill,
      );
      for (let i = 0; i < 2; i++)
        line([h[0] + i * 3, h[1] - 6], [h[0] + i * 3, h[1] - 1], dark);
    } else {
      poly(
        [
          [h[0] - 5, h[1] - 5],
          [h[0] + 3, h[1] - 5],
          [h[0] + 7, h[1] - 1],
          [h[0] + 6, h[1] + 4],
          [h[0] - 4, h[1] + 4],
        ],
        fill,
      );
      line([h[0] - 2, h[1] - 3], [h[0] + 4, h[1] - 2], white, 2);
      line([h[0] - 2, h[1] + 1], [h[0] + 4, h[1] + 1], dark);
    }
  };
  const leg = (hip: P, knee: P, f: P, rear: boolean) => {
    const color = rear ? o.shade : o.pants,
      highlight = rear ? "#9c9c9c" : o.edge;
    if (o.shorts) {
      const hem = along(hip, knee, 0.55);
      segment(hip, hem, o.leg + 2, o.leg, color, highlight);
      segment(hem, knee, o.leg - 3, 11, rear ? o.shade : o.skin, highlight);
      segment(knee, f, 11, 7, rear ? o.shade : o.skin, o.edge);
      const ankle = along(knee, f, 0.85);
      segment(ankle, f, 8, 8, id === "lie" ? white : o.pants, o.shade);
      line(
        along(hip, hem, 0.3),
        along(hip, hem, 0.95),
        id === "qin" ? white : o.shade,
        2,
      );
    } else {
      segment(hip, knee, o.leg, o.leg - 2, color, highlight);
      segment(knee, f, o.leg - 2, 8, color, highlight);
      line([knee[0] - 3, knee[1] - 5], [knee[0] + 4, knee[1] + 1], dark, 2);
      line(
        along(knee, f, 0.2),
        along(knee, f, 0.65),
        rear ? o.pants : o.shade,
        1,
      );
    }
    foot(f, rear);
  };
  const arm = (a: P, e: P, h: P, rear: boolean) => {
    segment(
      a,
      e,
      o.arm,
      o.arm - 3,
      rear ? o.shade : o.skin,
      rear ? "#9c9c9c" : o.edge,
    );
    segment(e, h, o.arm - 3, 6, rear ? o.shade : o.skin, o.edge);
    if (id === "yue" || id === "rin")
      segment(
        a,
        along(a, e, id === "yue" ? 0.5 : 0.75),
        o.arm + 4,
        o.arm + 1,
        rear ? o.shade : o.top,
        o.edge,
      );
    if (id === "lie") {
      segment(along(e, h, 0.67), h, 9, 8, white, dark);
      line(
        along(a, e, 0.35),
        along(a, e, 0.5),
        id === "lie" ? white : o.edge,
        3,
      );
    }
    if (id === "qin") segment(along(e, h, 0.83), h, 10, 10, o.pants, white);
    hand(h, rear);
  };
  leg([p.hip[0] - 5, p.hip[1]], p.rearKnee, p.rearFoot, true);
  arm([p.shoulder[0] - 7, p.shoulder[1] + 3], p.rearElbow, p.rearHand, true);
  leg([p.hip[0] + 5, p.hip[1]], p.knee, p.foot, false);
  const [sx, sy] = p.shoulder,
    [hx, hy] = p.hip,
    w = id === "yue" ? 16 : id === "qin" ? 14 : id === "lie" ? 12 : 11;
  poly(
    [
      [sx - w, sy - 4],
      [sx + w - 2, sy - 4],
      [sx + w + 3, sy + 7],
      [hx + w, hy + 3],
      [hx - w, hy + 4],
      [sx - w - 4, sy + 9],
    ],
    o.top,
  );
  poly(
    [
      [sx - w + 2, sy + 7],
      [sx - 5, sy + 11],
      [hx - 4, hy + 2],
      [hx - w + 1, hy + 2],
    ],
    id === "lie" ? o.shade : dark,
    "",
  );
  if (id === "lie") {
    line([sx - 8, sy + 8], [sx - 1, sy + 11], white, 2);
    line([sx + 2, sy + 11], [sx + 9, sy + 7], white, 2);
    line([sx, sy + 14], [hx, hy - 4], o.shade);
    line([hx - 6, hy - 10], [hx + 6, hy - 10], o.shade);
    px(hx, hy - 5, 2, 2, ink);
    poly(
      [
        [hx - 13, hy - 2],
        [hx + 13, hy - 2],
        [hx + 12, hy + 5],
        [hx - 12, hy + 5],
      ],
      o.pants,
      o.edge,
    );
    line([hx - 9, hy + 1], [hx + 9, hy + 1], white, 2);
  } else if (id === "yue") {
    poly(
      [
        [sx - 5, sy - 4],
        [sx + 5, sy - 4],
        [sx + 6, sy + 3],
        [sx - 4, sy + 4],
      ],
      dark,
      o.edge,
    );
    line([sx + 2, sy + 4], [hx + 2, hy - 1], ink, 2);
    for (let n = 0; n < 3; n++) {
      const b = along([sx + 2, sy + 6], [hx + 2, hy - 4], n / 2);
      line([b[0] - 3, b[1]], [b[0] + 4, b[1]], o.edge, 2);
      px(b[0] + 2, b[1] - 1, 2, 3, ink);
    }
    line([hx - 14, hy + 1], [hx + 14, hy + 1], ink, 4);
  } else if (id === "rin") {
    poly(
      [
        [sx - 5, sy - 4],
        [sx + 4, sy - 4],
        [sx + 3, sy + 8],
        [sx - 1, sy + 12],
        [sx - 6, sy + 3],
      ],
      o.skin,
    );
    line([sx - 6, sy], [hx + 6, hy], o.edge, 3);
    line([sx + 5, sy], [hx - 7, hy], dark, 2);
    line([hx - 12, hy], [hx + 12, hy], white, 4);
    poly(
      [
        [hx + 1, hy + 1],
        [hx + 5, hy + 1],
        [hx + 12, hy + 16],
        [hx + 7, hy + 16],
      ],
      o.edge,
    );
    poly(
      [
        [hx + 1, hy + 2],
        [hx - 2, hy + 2],
        [hx - 6, hy + 13],
        [hx - 2, hy + 14],
      ],
      white,
    );
  } else {
    poly(
      [
        [sx - 6, sy - 4],
        [sx + 5, sy - 4],
        [sx + 4, sy + 2],
        [sx - 4, sy + 3],
      ],
      o.skin,
    );
    line(
      [sx - w + 1, sy],
      [hx - w + 2, hy - 1],
      id === "qin" ? white : o.shade,
      3,
    );
    line(
      [sx + w - 2, sy + 1],
      [hx + w - 2, hy - 1],
      id === "qin" ? o.shade : white,
      2,
    );
    line(
      [hx - 12, hy + 1],
      [hx + 12, hy + 1],
      id === "arco" ? white : ink,
      id === "arco" ? 2 : 4,
    );
    if (id === "arco") {
      line([hx + 3, hy + 1], [hx + 13, hy + 21], white, 2);
      line([hx + 5, hy + 1], [hx + 15, hy + 16], o.edge, 2);
    } else {
      px(sx - 2, sy + 13, 7, 2, white);
      px(sx + 1, sy + 10, 2, 8, white);
    }
  }
  const [nx, ny] = p.head;
  segment([sx, sy - 1], [nx, ny + 7], 7, 7, o.skin, o.edge);
  c.save();
  if (p.turn > 0.5) {
    c.translate(nx * 2, 0);
    c.scale(-1, 1);
  }
  poly(
    [
      [nx - 7, ny - 8],
      [nx + 4, ny - 8],
      [nx + 7, ny - 3],
      [nx + 7, ny],
      [nx + 10, ny + 3],
      [nx + 6, ny + 6],
      [nx + 4, ny + 10],
      [nx - 3, ny + 9],
      [nx - 7, ny + 3],
      [nx - 8, ny - 4],
    ],
    o.skin,
  );
  if (id === "rin") {
    poly(
      [
        [nx - 10, ny + 10],
        [nx - 10, ny - 8],
        [nx - 6, ny - 14],
        [nx + 5, ny - 13],
        [nx + 9, ny - 7],
        [nx + 6, ny - 2],
        [nx + 2, ny - 5],
        [nx - 3, ny - 2],
        [nx - 4, ny + 9],
      ],
      alternate ? "#707070" : ink,
    );
    line([nx - 7, ny - 9], [nx + 3, ny - 10], o.edge);
    px(nx - 7, ny + 3, 3, 7, dark);
  } else if (id === "arco") {
    poly(
      [
        [nx - 9, ny + 2],
        [nx - 10, ny - 8],
        [nx - 7, ny - 14],
        [nx + 4, ny - 14],
        [nx + 9, ny - 9],
        [nx + 7, ny - 4],
        [nx + 1, ny - 5],
        [nx - 4, ny + 2],
      ],
      alternate ? dark : ink,
    );
    for (const [x, y] of [
      [-7, -13],
      [-2, -15],
      [4, -12],
      [-9, -7],
      [-7, -2],
    ]) {
      px(nx + x, ny + y, 4, 4, alternate ? "#9c9c9c" : "#484848");
      px(nx + x, ny + y, 2, 1, o.edge);
    }
  } else {
    poly(
      [
        [nx - 8, ny],
        [nx - 9, ny - 8],
        [nx - 5, ny - (id === "lie" ? 13 : 11)],
        [nx + 5, ny - 11],
        [nx + 8, ny - 6],
        [nx + 4, ny - 4],
        [nx - 3, ny - 4],
        [nx - 4, ny + 2],
      ],
      alternate ? "#707070" : ink,
    );
    line(
      [nx - 5, ny - 9],
      [nx + 4, ny - 9],
      id === "qin" ? o.edge : dark,
      id === "qin" ? 2 : 1,
    );
    px(nx - 7, ny, 2, 4, o.shade);
  }
  px(nx + 4, ny + 1, 3, 2, ink);
  px(nx + 7, ny + 4, 2, 1, white);
  line([nx + 2, ny + 7], [nx + 5, ny + 7], ink);
  px(nx - 3, ny + 3, 2, 3, o.shade);
  c.restore();
  arm([sx + 7, sy + 4], p.elbow, p.hand, false);
  return true;
}
