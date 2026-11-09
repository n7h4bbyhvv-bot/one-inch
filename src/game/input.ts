import { NEUTRAL, type Intent } from "../combat/types";
export type Action = "up" | "left" | "down" | "right" | "attack" | "defend";
export type Binding = Record<Action, string>;
export const ACTIONS: Action[] = [
  "up",
  "left",
  "down",
  "right",
  "attack",
  "defend",
];
export const DEFAULT_BINDINGS: Binding[] = [
  {
    up: "KeyW",
    left: "KeyA",
    down: "KeyS",
    right: "KeyD",
    attack: "KeyJ",
    defend: "KeyU",
  },
  {
    up: "ArrowUp",
    left: "ArrowLeft",
    down: "ArrowDown",
    right: "ArrowRight",
    attack: "KeyK",
    defend: "KeyI",
  },
];
export const ALTERNATIVE_BINDINGS: Binding[] = [
  {
    up: "KeyE",
    left: "KeyS",
    down: "KeyD",
    right: "KeyF",
    attack: "KeyQ",
    defend: "KeyZ",
  },
  {
    up: "KeyI",
    left: "KeyJ",
    down: "KeyK",
    right: "KeyL",
    attack: "KeyU",
    defend: "KeyO",
  },
];
export const BINDINGS = DEFAULT_BINDINGS.map((b) => ({ ...b }));
const storageKey = "one-inch-v1.2-bindings";
const previousStorageKey = "one-inch-v1.1-bindings";
const legacyStorageKey = "one-inch-v1-bindings";
type PreviousBinding = Omit<Binding, "defend"> & { defend?: string };
const previousActions = ["up", "left", "down", "right", "attack"] as const;
// Add conflict-free defense keys without changing existing movement or V1.1 attacks.
export function migrateLegacyBindings(
  saved: PreviousBinding[],
  upgradeAttacks = true,
): Binding[] {
  const upgraded = saved.map((b, i) => ({ ...b, attack: i ? "KeyK" : "KeyJ" }));
  const upgradedCodes = upgraded.flatMap((b) =>
    previousActions.map((a) => b[a]),
  );
  const base =
    upgradeAttacks && new Set(upgradedCodes).size === upgradedCodes.length
      ? upgraded
      : saved;
  const used = new Set(base.flatMap((b) => previousActions.map((a) => b[a])));
  return base.map((binding, i) => {
    const choices = [
      binding.defend,
      DEFAULT_BINDINGS[i].defend,
      ..."UIOZCVBNMPTGQEXFYASDJKLW".split("").map((k) => "Key" + k),
    ];
    const defend = choices.find(
      (k) =>
        k &&
        !used.has(k) &&
        !["KeyR", "KeyH"].includes(k) &&
        /^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space)$/.test(k),
    )!;
    used.add(defend);
    return { ...binding, defend };
  });
}
export const keyLabel = (code: string) =>
  ({
    ArrowUp: "↑",
    ArrowDown: "↓",
    ArrowLeft: "←",
    ArrowRight: "→",
    Space: "SPACE",
  })[code] ?? code.replace(/^Key|^Digit/, "");
export function bindingError(bindings: Binding[]): string | null {
  const all = bindings.flatMap((b) => ACTIONS.map((a) => b[a]));
  if (
    all.some(
      (c) =>
        typeof c !== "string" ||
        !/^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space)$/.test(c),
    )
  )
    return "请选择字母、数字、方向键或空格。";
  if (all.some((c) => ["KeyR", "KeyH"].includes(c)))
    return "R / H 已用于重开与判定框，请使用其他键。";
  if (new Set(all).size !== all.length)
    return "按键冲突：每个动作、两名玩家必须使用不同按键。";
  return null;
}
export class Input {
  held = new Set<string>();
  attacks = new Map<number, Intent>();
  taps = new Map<number, Intent>();
  capture: ((code: string) => void) | null = null;
  padSlots: (number | null)[] = [null, null];
  padPrevious = [false, false];
  gamepadNames = ["未连接", "未连接"];
  onShortcut: (code: string) => void = () => {};
  constructor(listen = true) {
    if (!listen) return;
    try {
      let saved = JSON.parse(localStorage.getItem(storageKey) ?? "null");
      if (saved === null) {
        for (const [key, upgrade] of [
          [previousStorageKey, false],
          [legacyStorageKey, true],
        ] as const) {
          const old = JSON.parse(localStorage.getItem(key) ?? "null");
          if (
            Array.isArray(old) &&
            old.length === 2 &&
            old.every((b) => b && typeof b === "object")
          ) {
            const migrated = migrateLegacyBindings(old, upgrade);
            if (!bindingError(migrated)) {
              saved = migrated;
              break;
            }
          }
        }
      }
      if (Array.isArray(saved) && saved.length === 2 && !bindingError(saved))
        saved.forEach((b, i) => Object.assign(BINDINGS[i], b));
      localStorage.setItem(storageKey, JSON.stringify(BINDINGS));
    } catch {}
    window.addEventListener("keydown", (e) => {
      if (this.capture) {
        e.preventDefault();
        if (!e.repeat) this.capture(e.code);
        return;
      }
      if (
        e.target instanceof HTMLElement &&
        e.target.matches("input,select,textarea") &&
        !["Escape", "F2", "F3"].includes(e.code)
      )
        return;
      if (
        BINDINGS.some((b) => Object.values(b).includes(e.code)) ||
        ["Space", "Escape", "F2", "F3"].includes(e.code)
      )
        e.preventDefault();
      if (!e.repeat) this.press(e.code);
    });
    window.addEventListener("keyup", (e) => this.release(e.code));
    window.addEventListener("blur", () => this.clear());
  }
  setBindings(bindings: Binding[]) {
    const error = bindingError(bindings);
    if (error) return error;
    bindings.forEach((b, i) => Object.assign(BINDINGS[i], b));
    try {
      localStorage.setItem(storageKey, JSON.stringify(BINDINGS));
    } catch {}
    this.clear();
    return null;
  }
  press(code: string) {
    if (this.held.has(code)) return;
    this.held.add(code);
    BINDINGS.forEach((b, i) => {
      if (code === b.attack)
        this.attacks.set(i, { ...this.direction(i), attack: true });
      else if ([b.up, b.down, b.left, b.right].includes(code))
        this.taps.set(i, this.direction(i));
    });
    this.onShortcut(code);
  }
  release(code: string) {
    this.held.delete(code);
  }
  private direction(i: number): Intent {
    const b = BINDINGS[i];
    return {
      x: Number(this.held.has(b.right)) - Number(this.held.has(b.left)),
      up: this.held.has(b.up),
      down: this.held.has(b.down),
      attack: false,
      defend: this.held.has(b.defend),
    };
  }
  private gamepad(i: number): Intent {
    const pads =
      typeof navigator !== "undefined" && navigator.getGamepads
        ? Array.from(navigator.getGamepads())
        : [];
    if (this.padSlots[i] !== null && !pads[this.padSlots[i]!])
      this.padSlots[i] = null;
    if (this.padSlots[i] === null) {
      const index = pads.findIndex((p, n) => p && !this.padSlots.includes(n));
      if (index >= 0) this.padSlots[i] = index;
    }
    const pad = this.padSlots[i] === null ? null : pads[this.padSlots[i]!];
    if (!pad) {
      this.gamepadNames[i] = "未连接";
      this.padPrevious[i] = false;
      return { ...NEUTRAL };
    }
    this.gamepadNames[i] = pad.id;
    const pressed = (n: number) => pad.buttons[n]?.pressed ?? false;
    const x =
      Number(pressed(15) || pad.axes[0] > 0.35) -
      Number(pressed(14) || pad.axes[0] < -0.35);
    const held = pressed(2) || pressed(1),
      attack = held && !this.padPrevious[i];
    this.padPrevious[i] = held;
    return {
      x,
      up: pressed(0) || pressed(12) || pad.axes[1] < -0.35,
      down: pressed(13) || pad.axes[1] > 0.35,
      attack,
      defend: pressed(4) || pressed(5),
    };
  }
  read(i: number): Intent {
    const snapshot = this.attacks.get(i),
      tap = this.taps.get(i),
      dir = this.direction(i),
      pad = this.gamepad(i);
    this.attacks.delete(i);
    this.taps.delete(i);
    const keys =
      snapshot ?? (!dir.x && !dir.up && !dir.down && tap ? tap : dir);
    return {
      x: keys.x || pad.x,
      up: keys.up || pad.up,
      down: keys.down || pad.down,
      attack: Boolean(snapshot) || pad.attack,
      defend: dir.defend || pad.defend,
    };
  }
  clear() {
    this.held.clear();
    this.attacks.clear();
    this.taps.clear();
  }
}
