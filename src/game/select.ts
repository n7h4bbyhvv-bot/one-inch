import { CHARACTERS, CHARACTER_IDS } from "../combat/characters";
import { CHAIN_MOVES } from "../combat/chain-data";
import type { CharacterId, Mode, MoveId } from "../combat/types";
import { drawPortrait } from "../render/fighters";
import { BINDINGS, keyLabel } from "./input";
import "../selection.css";
const levels = { mid: "中", low: "低", high: "高" };
const commands = ["·", "前", "上", "下", "后", "空"];
const moves: MoveId[] = ["jab", "straight", "upper", "sweep", "counter", "air"];
export class CharacterSelect {
  chosen: [CharacterId, CharacterId] = ["haku", "sumi"];
  ready = [false, false];
  active = 0;
  mode: Mode = "cpu";
  dialog = document.querySelector<HTMLDialogElement>("#character-select")!;
  constructor(
    private begin: (mode: Mode, pair: [CharacterId, CharacterId]) => void,
    private clear: () => void,
    private canStart: () => boolean,
  ) {
    this.dialog.innerHTML = `
      <div class="select-top"><div><small>CHOOSE YOUR DISTANCE / ${String(CHARACTER_IDS.length).padStart(2, "0")} FIGHTERS</small><h2 id="select-title">选择你的风格。</h2></div><button id="select-cancel" aria-label="取消选人">×</button></div>
      <p id="select-mode" class="select-mode"></p>
      <div class="select-targets">${[0, 1].map((i) => `<div class="select-player"><button data-side="${i}" aria-pressed="${i === 0}"><small id="select-slot-${i}"></small><strong id="select-name-${i}"></strong></button><button data-ready="${i}"></button></div>`).join("")}</div>
      <div class="select-roster">${CHARACTER_IDS.map((id, i) => `<button class="roster-card" data-character="${id}" aria-pressed="false"><small>${String(i + 1).padStart(2, "0")}<span data-mark="${id}"></span></small><canvas data-portrait="${id}" aria-hidden="true"></canvas><strong>${CHARACTERS[id].name}<span>${CHARACTERS[id].english}</span></strong><p>${CHARACTERS[id].style}</p></button>`).join("")}</div>
      <div class="select-details">${[0, 1].map((i) => `<section id="select-detail-${i}"></section>`).join("")}</div>
      <div class="select-footer"><div><p id="select-status" role="status" aria-live="polite"></p><small id="select-help"></small></div><button id="select-fight" class="primary" disabled>开始对战 <span>ENTER ↗</span></button></div>`;
    this.dialog.querySelector<HTMLButtonElement>("#select-cancel")!.onclick =
      () => this.close();
    this.dialog.querySelector<HTMLButtonElement>("#select-fight")!.onclick =
      () => this.confirm();
    this.dialog.addEventListener("cancel", (e) => {
      e.preventDefault();
      this.close();
    });
    this.dialog.querySelectorAll<HTMLButtonElement>("[data-side]").forEach(
      (b) =>
        (b.onclick = () => {
          this.active = Number(b.dataset.side);
          this.render();
        }),
    );
    this.dialog
      .querySelectorAll<HTMLButtonElement>("[data-ready]")
      .forEach(
        (b) => (b.onclick = () => this.toggleReady(Number(b.dataset.ready))),
      );
    this.dialog
      .querySelectorAll<HTMLButtonElement>("[data-character]")
      .forEach(
        (b) =>
          (b.onclick = () =>
            this.choose(this.active, b.dataset.character as CharacterId)),
      );
    this.dialog
      .querySelectorAll<HTMLCanvasElement>("[data-portrait]")
      .forEach((c) => drawPortrait(c, c.dataset.portrait as CharacterId));
    document.addEventListener("keydown", (e) => this.key(e), true);
  }
  open(mode: Mode) {
    this.mode = mode;
    this.ready = [false, false];
    this.active = 0;
    this.clear();
    this.render();
    this.dialog.showModal();
    this.dialog.querySelector<HTMLButtonElement>('[data-side="0"]')!.focus();
  }
  close() {
    this.dialog.close();
    this.clear();
  }
  choose(player: number, character: CharacterId) {
    this.active = player;
    this.chosen[player] = character;
    this.ready[player] = false;
    this.render();
    this.dialog
      .querySelector(`[data-character="${character}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }
  toggleReady(player: number) {
    this.active = player;
    this.ready[player] = !this.ready[player];
    this.render();
  }
  confirm() {
    if (!this.ready.every(Boolean) || !this.canStart()) return;
    const pair: [CharacterId, CharacterId] = [...this.chosen];
    this.close();
    this.begin(this.mode, pair);
  }
  private key(e: KeyboardEvent) {
    if (!this.dialog.open) return;
    if (e.code === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      this.close();
      return;
    }
    if (e.code === "Enter" && this.ready.every(Boolean)) {
      e.preventDefault();
      e.stopPropagation();
      this.confirm();
      return;
    }
    if (["Space", "Tab", "Enter"].includes(e.code)) {
      e.stopPropagation();
      return;
    }
    for (let i = 0; i < 2; i++) {
      const b = BINDINGS[i];
      if ([b.left, b.right, b.up, b.down, b.attack].includes(e.code)) {
        e.preventDefault();
        e.stopPropagation();
        if (e.repeat) return;
        if (e.code === b.attack) this.toggleReady(i);
        else {
          const at = CHARACTER_IDS.indexOf(this.chosen[i]);
          const columns = getComputedStyle(
            this.dialog.querySelector(".select-roster")!,
          ).gridTemplateColumns.split(" ").length;
          this.choose(
            i,
            CHARACTER_IDS[
              (at +
                (e.code === b.right
                  ? 1
                  : e.code === b.left
                    ? -1
                    : e.code === b.down
                      ? columns
                      : -columns) +
                CHARACTER_IDS.length) %
                CHARACTER_IDS.length
            ],
          );
        }
        return;
      }
    }
  }
  render() {
    const $ = (s: string) => this.dialog.querySelector<HTMLElement>(s)!;
    $("#select-mode").textContent =
      this.mode === "local"
        ? "本地双人 · 双方独立选择，可选同一角色"
        : this.mode === "cpu"
          ? "单人对练 · 选择你的角色与 CPU 对手"
          : "自由练习 · 选择你的角色与练习木桩";
    for (let i = 0; i < 2; i++) {
      const c = CHARACTERS[this.chosen[i]];
      $(`#select-slot-${i}`).textContent =
        i === 0
          ? "PLAYER 01"
          : this.mode === "local"
            ? "PLAYER 02"
            : this.mode === "cpu"
              ? "CPU OPPONENT"
              : "TRAINING DUMMY";
      $(`#select-name-${i}`).textContent = `${c.name} / ${c.english}`;
      $(`[data-side="${i}"]`).setAttribute(
        "aria-pressed",
        String(this.active === i),
      );
      const ready = $(`[data-ready="${i}"]`);
      ready.textContent = this.ready[i]
        ? `P${i + 1} 已确认 ✓`
        : `确认 P${i + 1}`;
      ready.setAttribute("aria-pressed", String(this.ready[i]));
      $(`#select-detail-${i}`).innerHTML =
        `<div class="style-heading"><strong>P${i + 1} / ${c.style}</strong><span>移动 ${c.speed.toFixed(2)} px/F</span></div><p>体力 ${c.health} · ${c.strength}<br><span>${c.weakness}</span></p><table><thead><tr><th>输入</th><th>招式</th><th>伤害</th><th>前摇</th><th>收招</th><th title="含招式位移，不含对手受击框">覆盖px</th></tr></thead><tbody>${moves
          .map((id, n) => {
            const m = c.moves[id];
            return `<tr><td>${commands[n]} <small class="strike-level">${m.kind === "throw" ? "投" : levels[m.level]}</small></td><th>${m.name}</th><td>${m.damage}</td><td>${m.startup}F</td><td>${m.recovery}F</td><td>${m.kind === "throw" ? "≤" + m.reach : Math.round((m.reach + m.drift * (m.driftEnd - m.driftStart)) * 10) / 10}</td></tr>`;
          })
          .join("")}</tbody></table>`;
      $(`#select-detail-${i}`).innerHTML +=
        `<p class="chain-route">${keyLabel(BINDINGS[i].attack)} → ${keyLabel(BINDINGS[i].attack)} → ${keyLabel(BINDINGS[i].attack)} · ${c.moves.jab.name} → ${CHAIN_MOVES[c.id][0].name} → ${CHAIN_MOVES[c.id][1].name}<br><span>命中后点按，第二／三击伤害75%／50%；被挡或落空不能派生。</span></p>`;
    }
    for (const id of CHARACTER_IDS) {
      $(`[data-character="${id}"]`).setAttribute(
        "aria-pressed",
        String(this.chosen[this.active] === id),
      );
      $(`[data-mark="${id}"]`).textContent = this.chosen
        .map((v, i) => (v === id ? `P${i + 1}` : ""))
        .filter(Boolean)
        .join(" / ");
    }
    $("#select-status").textContent = this.ready.every(Boolean)
      ? "双方已确认，准备开战。覆盖含位移；投技按中心距。"
      : `正在选择 P${this.active + 1} · 两位玩家均需确认`;
    $("#select-help").textContent =
      `P1 ${keyLabel(BINDINGS[0].left)}/${keyLabel(BINDINGS[0].right)} 选择 · ${keyLabel(BINDINGS[0].attack)} 确认　 P2 ${keyLabel(BINDINGS[1].left)}/${keyLabel(BINDINGS[1].right)} 选择 · ${keyLabel(BINDINGS[1].attack)} 确认　ESC 返回`;
    this.refreshReady();
  }
  refreshReady() {
    this.dialog.querySelector<HTMLButtonElement>("#select-fight")!.disabled =
      !this.ready.every(Boolean) || !this.canStart();
  }
}
