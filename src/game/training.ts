import { NEUTRAL, type Intent, type Fighter } from "../combat/types";
import { GUARD_RULES } from "../combat/guard";
export type TrainingMode = "idle" | "stand" | "low";
export function trainingIntent(mode: TrainingMode, fighter?: Fighter): Intent {
  const resting = Boolean(
    fighter &&
    (fighter.guardExhausted ||
      (fighter.guardMeter < GUARD_RULES.capacity &&
        !["guard", "blockstun"].includes(fighter.state))),
  );
  return {
    ...NEUTRAL,
    defend: mode !== "idle" && !resting,
    down: mode === "low",
  };
}
