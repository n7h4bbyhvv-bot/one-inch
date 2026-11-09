import { CHAIN_MOVES } from "./chain-data";
import type { Fighter } from "./types";
export function clearChain(f: Fighter) {
  f.comboStage = 0;
  f.comboWindow = 0;
  f.comboQueued = false;
}
export function canContinueChain(f: Fighter, target: Fighter): boolean {
  if (
    f.state !== "attack" ||
    f.move !== "jab" ||
    !f.connected ||
    f.result !== "hit" ||
    f.comboStage < 1 ||
    f.comboStage >= 3 ||
    f.comboWindow <= 0 ||
    f.y < 0 ||
    target.y < 0
  )
    return false;
  const next = CHAIN_MOVES[f.character][f.comboStage === 1 ? 0 : 1];
  return (
    target.hp > 0 &&
    target.state === "hitstun" &&
    target.recoveries === f.comboTargetRecovery &&
    target.stun >= next.startup + next.active + 1
  );
}
