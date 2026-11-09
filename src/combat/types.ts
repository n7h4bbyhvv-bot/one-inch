export type MoveId = "jab" | "straight" | "upper" | "sweep" | "counter" | "air";
export type CharacterId =
  | "haku"
  | "sumi"
  | "iwa"
  | "lie"
  | "yue"
  | "rin"
  | "arco"
  | "qin"
  | "zhen"
  | "lan"
  | "bian"
  | "gou"
  | "botte"
  | "musubi"
  | "ying"
  | "bo";
export type State =
  | "idle"
  | "walk"
  | "crouch"
  | "guard"
  | "attack"
  | "jump"
  | "landing"
  | "hitstun"
  | "blockstun"
  | "knockdown"
  | "ko"
  | "throwing"
  | "thrown";
export type Facing = 1 | -1;
export type Mode = "cpu" | "local" | "practice";
export type Difficulty = "easy" | "normal" | "hard";
export type Phase = "intro" | "fight" | "over";
export interface Intent {
  x: number;
  up: boolean;
  down: boolean;
  attack: boolean;
  defend: boolean;
}
export const NEUTRAL: Intent = {
  x: 0,
  up: false,
  down: false,
  attack: false,
  defend: false,
};
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Move {
  kind: "strike" | "throw";
  limb: "hand" | "foot" | "shoulder" | "elbow" | "knee";
  lowWindow: readonly [number, number] | null;
  lowProfile: boolean;
  hurt: Rect | null;
  hurtWindow: readonly [number, number] | null;
  /** Extend a long arm's hurtbox with its actual contact path and held recovery. */
  hurtFollow?: boolean;
  limbHurt?: { hold: number; fold: readonly [number, number] };
  id: MoveId;
  name: string;
  english: string;
  startup: number;
  active: number;
  recovery: number;
  damage: number;
  reach: number;
  hitstun: number;
  blockstun: number;
  push: number;
  stop: number;
  level: "mid" | "high" | "low";
  path: readonly (readonly [number, number])[];
  size: readonly [number, number];
  drift: number;
  driftStart: number;
  driftEnd: number;
  launch: number;
  knockdown: number;
}
export interface Fighter {
  id: number;
  character: CharacterId;
  x: number;
  y: number;
  vy: number;
  airX: number;
  airUsed: boolean;
  facing: Facing;
  hp: number;
  maxHp: number;
  guardMeter: number;
  guardLockout: number;
  guardRegenDelay: number;
  guardExhausted: boolean;
  comboStage: 0 | 1 | 2 | 3;
  comboWindow: number;
  comboQueued: boolean;
  comboHits: number;
  comboDamage: number;
  comboDisplay: number;
  comboTargetRecovery: number;
  state: State;
  frame: number;
  move: MoveId | null;
  connected: boolean;
  stun: number;
  invulnerable: number;
  throwProtection: number;
  fallFromThrow: boolean;
  /** Presentation identity survives release; never changes grab geometry. */
  throwSource: { character: CharacterId; move: MoveId } | null;
  vx: number;
  input: Intent;
  buffer: { move: MoveId; ttl: number } | null;
  lastMove: MoveId | null;
  result: "hit" | "block" | "whiff" | null;
  flash: number;
  recoveries: number;
  jumpBuffer: number;
  lastInput: string;
  guardLow: boolean;
  knockdownPending: number;
}
export interface CombatEvent {
  character?: CharacterId;
  kind:
    | "swing"
    | "hit"
    | "block"
    | "ko"
    | "start"
    | "jump"
    | "land"
    | "grab"
    | "tech";
  x: number;
  y: number;
  fighter: number;
  move?: MoveId;
  damage?: number;
  counter?: boolean;
  time?: number;
  swept?: boolean;
  comboStage?: number;
}
