import type { Fighter, Intent } from "./types";
/** Values are simulation frames at 60Hz; presentation never changes this reserve. */
export const GUARD_RULES = {
  capacity: 180,
  lockout: 60,
  regenDelay: 30,
  regenPerFrame: 2,
  rearm: 60,
} as const;
export function guardRequested(f: Fighter, input: Intent = f.input): boolean {
  return input.defend || input.x * f.facing < 0;
}
export function guardAvailable(f: Fighter): boolean {
  return f.guardMeter > 0 && !f.guardExhausted && f.guardLockout === 0;
}
/** Called once per unfrozen combat tick, after action selection and before contact sampling. */
export function advanceGuard(f: Fighter) {
  f.guardLockout = Math.max(0, f.guardLockout - 1);
  if (guardRequested(f)) {
    f.guardRegenDelay = GUARD_RULES.regenDelay;
    if (
      f.y >= 0 &&
      f.vy >= 0 &&
      ["guard", "blockstun"].includes(f.state) &&
      guardAvailable(f)
    ) {
      f.guardMeter = Math.max(0, f.guardMeter - 1);
      if (f.guardMeter === 0) {
        f.guardExhausted = true;
        f.guardLockout = GUARD_RULES.lockout;
        // Existing hit/block stun must finish; exhaustion itself adds no stun or invulnerability.
        if (f.state === "guard") {
          f.state =
            f.input.down && !f.input.up
              ? "crouch"
              : f.input.x
                ? "walk"
                : "idle";
          f.guardLow = false;
          f.frame = 0;
        }
      }
    }
  } else {
    if (f.guardRegenDelay > 0) f.guardRegenDelay--;
    else
      f.guardMeter = Math.min(
        GUARD_RULES.capacity,
        f.guardMeter + GUARD_RULES.regenPerFrame,
      );
    if (
      f.guardExhausted &&
      f.guardLockout === 0 &&
      f.guardMeter >= GUARD_RULES.rearm
    )
      f.guardExhausted = false;
  }
}
