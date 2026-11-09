import { Combat } from "../src/combat/engine.ts";
import { CHARACTERS, CHARACTER_IDS } from "../src/combat/characters.ts";
import { Opponent } from "../src/game/ai.ts";
import { writeFileSync, readFileSync } from "node:fs";
if (process.argv[3]) {
  const old = JSON.parse(readFileSync(process.argv[3], "utf8")).characters;
  for (const id of CHARACTER_IDS)
    if (old[id])
      Object.assign(CHARACTERS[id], old[id], {
        health: old[id].health ?? 1000,
      });
}
const seeds = [17, 293, 8249, 4127, 901, 177013, 6821];
const rows = Object.fromEntries(
  CHARACTER_IDS.map((c) => [
    c,
    { wins: 0, draws: 0, losses: 0, rounds: 0, remaining: 0 },
  ]),
);
const matchups = [];
for (let a = 0; a < CHARACTER_IDS.length; a++)
  for (let b = a + 1; b < CHARACTER_IDS.length; b++)
    for (const seed of seeds)
      for (const swapped of [false, true]) {
        const pair = swapped
          ? [CHARACTER_IDS[b], CHARACTER_IDS[a]]
          : [CHARACTER_IDS[a], CHARACTER_IDS[b]];
        const g = new Combat(pair),
          ai = [new Opponent(), new Opponent()];
        ai.forEach((brain, n) => {
          brain.difficulty = "hard";
          brain.seed = seed + (pair[n] === CHARACTER_IDS[a] ? 0 : 119);
        });
        for (let n = 0; n < 8500 && g.phase !== "over"; n++)
          g.step([
            ai[0].read({ fighters: [g.fighters[1], g.fighters[0]] }),
            ai[1].read(g),
          ]);
        if (g.phase !== "over") throw Error(`unfinished ${pair}`);
        pair.forEach((c, n) => {
          const r = rows[c];
          r.rounds++;
          if (g.winner === null) r.draws++;
          else if (g.winner === n) r.wins++;
          else r.losses++;
          r.remaining += g.fighters[n].hp / (g.fighters[n].maxHp ?? 1000);
        });
        matchups.push({
          pair,
          seed,
          winner: g.winner,
          health: g.fighters.map((f) => f.hp),
          time: g.time,
        });
      }
for (const r of Object.values(rows)) {
  r.score = +((100 * (r.wins + r.draws * 0.5)) / r.rounds).toFixed(1);
  r.remaining = +(r.remaining / r.rounds).toFixed(3);
}
const report = {
  method:
    "Same delayed-observation Hard AI, 7 fixed seeds, both player slots; AI proxy, not human balance proof.",
  characters: CHARACTERS,
  rows,
  matchups,
};
writeFileSync(
  process.argv[2] ?? "/tmp/one-inch-balance.json",
  JSON.stringify(report, null, 2),
);
console.table(
  Object.fromEntries(
    Object.entries(rows).map(([id, r]) => [
      id,
      {
        rounds: r.rounds,
        wins: r.wins,
        draws: r.draws,
        score: r.score,
        remaining: r.remaining,
      },
    ]),
  ),
);
