import type { Arena } from "./scene";
import { RULES, ROUND_FLOW, totalFrames } from "../combat/data";
import { GUARD_RULES, guardRequested } from "../combat/guard";
import { characterFor, moveFor } from "../combat/characters";
import type { CharacterId, Mode, MoveId, Difficulty } from "../combat/types";
import { CharacterSelect } from "./select";
import {
  BINDINGS,
  DEFAULT_BINDINGS,
  ALTERNATIVE_BINDINGS,
  ACTIONS,
  keyLabel,
  type Action,
} from "./input";
const $ = (s: string) => document.querySelector<HTMLElement>(s)!;
const stateNames: Record<string, string> = {
  throwing: "摔投演出",
  thrown: "被投掷",
  idle: "待机",
  walk: "移动",
  crouch: "下蹲",
  attack: "出招",
  hitstun: "受击硬直",
  blockstun: "格挡硬直",
  ko: "倒地",
  guard: "防御",
  jump: "跳跃",
  landing: "落地",
  knockdown: "倒地恢复",
};
export class UI {
  selection: CharacterSelect;
  wins = [0, 0];
  lastRender = 0;
  record = { white: 0, ink: 0, draws: 0 };
  settingsWasPaused = false;
  constructor(public scene: Arena) {
    scene.onFrame = () => this.render();
    scene.onEnd = () => this.roundEnd();
    scene.onShortcut = (c) => this.shortcut(c);
    this.selection = new CharacterSelect(
      (mode, pair) => this.start(mode, pair),
      () => scene.controls.clear(),
      () => scene.sprites.length === 2,
    );
    document
      .querySelectorAll<HTMLButtonElement>("[data-mode]")
      .forEach(
        (b) => (b.onclick = () => this.selection.open(b.dataset.mode as Mode)),
      );
    $("#sound").onclick = () => {
      scene.audio.unlock();
      scene.audio.muted = !scene.audio.muted;
      $("#sound").setAttribute("aria-pressed", String(!scene.audio.muted));
      $("#sound-label").textContent = scene.audio.muted ? "声音 关" : "声音 开";
    };
    $("#fullscreen").onclick = () => {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void $("#arena").requestFullscreen();
    };
    $("#pause").onclick = () => scene.setPaused(!scene.paused);
    $("#continue").onclick = () => scene.setPaused(false);
    $("#return-menu").onclick = () => this.menu();
    $("#over-menu").onclick = () => this.menu();
    $("#again").onclick = () => this.next();
    $("#hitboxes").onclick = () => this.toggleBoxes();
    $("#motion-toggle").onclick = () => {
      scene.smoothMotion = !scene.smoothMotion;
      $("#motion-toggle").setAttribute(
        "aria-pressed",
        String(scene.smoothMotion),
      );
    };
    $("#debug-toggle").onclick = () => this.toggleDebug();
    $("#guide-toggle").onclick = () => {
      const p = $("#guide");
      p.hidden = !p.hidden;
      $("#guide-toggle").setAttribute("aria-expanded", String(!p.hidden));
    };
    $("#swap").onclick = () => {
      const [a, b] = scene.combat.fighters;
      [a.x, b.x] = [b.x, a.x];
      scene.combat.face();
    };
    $("#reset").onclick = () => {
      this.wins = [0, 0];
      scene.rematch();
    };
    $("#step").onclick = () => {
      scene.setPaused(true, true);
      scene.step();
      this.render(true);
    };
    $("#dummy").onchange = () => {
      scene.dummy = ($("#dummy") as HTMLSelectElement)
        .value as typeof scene.dummy;
    };
    $("#move-select").onchange = () => this.loadParams();
    $("#tune-player").onchange = () => this.loadParams();
    document.querySelectorAll<HTMLInputElement>("[data-param]").forEach(
      (el) =>
        (el.onchange = () => {
          const id = ($("#move-select") as HTMLSelectElement).value as MoveId;
          const target =
            scene.combat.fighters[
              Number(($("#tune-player") as HTMLSelectElement).value)
            ];
          const moves = characterFor(target).moves;
          const key = el.dataset.param as
            "startup" | "active" | "recovery" | "damage" | "reach" | "drift";
          const parsed = Number(el.value),
            value = Number.isFinite(parsed) ? parsed : Number(el.min);
          const n = Math.max(
            Number(el.min),
            Math.min(
              Number(el.max),
              key === "drift" ? value : Math.round(value),
            ),
          );
          if (key === "reach") {
            const m = moves[id],
              old = Math.max(...m.path.map((p) => p[0])),
              ratio = (n - m.size[0] / 2) / old;
            m.path = m.path.map(([x, y]) => [x * ratio, y] as const);
          }
          moves[id][key] = n;
          scene.rebuildFighters();
          el.value = String(n);
          this.render(true);
        }),
    );
    this.loadParams();
    try {
      const r = JSON.parse(
        localStorage.getItem("one-inch-v1-record") ?? "null",
      );
      if (
        r &&
        ["white", "ink", "draws"].every(
          (k) => Number.isSafeInteger(r[k]) && r[k] >= 0,
        )
      )
        this.record = r;
    } catch {}
    ($("#difficulty") as HTMLSelectElement).onchange = () =>
      (scene.ai.difficulty = ($("#difficulty") as HTMLSelectElement)
        .value as Difficulty);
    $("#settings-open").onclick = () => this.openSettings();
    $("#settings-close").onclick = () => this.closeSettings();
    ($("#settings-dialog") as HTMLDialogElement).addEventListener(
      "cancel",
      (e) => {
        e.preventDefault();
        this.closeSettings();
      },
    );
    $("#bindings-default").onclick = () => {
      scene.controls.setBindings(DEFAULT_BINDINGS);
      this.renderBindings();
    };
    $("#bindings-alternative").onclick = () => {
      scene.controls.setBindings(ALTERNATIVE_BINDINGS);
      this.renderBindings();
    };
    this.renderBindings();
  }
  openSettings() {
    this.settingsWasPaused = this.scene.paused;
    if (!this.scene.menu) this.scene.setPaused(true);
    ($("#settings-dialog") as HTMLDialogElement).showModal();
    this.renderBindings();
  }
  closeSettings() {
    this.scene.controls.capture = null;
    this.scene.controls.clear();
    ($("#settings-dialog") as HTMLDialogElement).close();
    if (!this.scene.menu && !this.settingsWasPaused)
      this.scene.setPaused(false);
    this.renderBindings();
  }
  renderBindings() {
    const names = {
      up: "上 / 跳跃",
      left: "左",
      down: "下 / 蹲下",
      right: "右",
      attack: "攻击",
      defend: "防御 / 按住",
    };
    $("#binding-table").innerHTML =
      `<table><thead><tr><th>动作</th><th>P1</th><th>P2</th></tr></thead><tbody>${ACTIONS.map((a) => `<tr><th>${names[a]}</th>${BINDINGS.map((b, i) => `<td><button data-bind="${i}:${a}">${keyLabel(b[a])}</button></td>`).join("")}</tr>`).join("")}</tbody></table>`;
    document.querySelectorAll<HTMLButtonElement>("[data-bind]").forEach(
      (button) =>
        (button.onclick = () => {
          const [player, action] = button.dataset.bind!.split(":");
          button.textContent = "按下新键…";
          $("#binding-message").textContent = "Esc 取消";
          this.scene.controls.capture = (code) => {
            if (code === "Escape") {
              this.scene.controls.capture = null;
              this.renderBindings();
              return;
            }
            const bindings = BINDINGS.map((b) => ({ ...b }));
            bindings[Number(player)][action as Action] = code;
            const error = this.scene.controls.setBindings(bindings);
            $("#binding-message").textContent = error ?? "已保存";
            if (!error) {
              this.scene.controls.capture = null;
              this.renderBindings();
            }
          };
        }),
    );
    BINDINGS.forEach((b, i) => {
      $(`#p${i + 1}-controls`).innerHTML =
        `<b>P${i + 1}</b> ${[b.up, b.left, b.down, b.right].map((c) => `<kbd>${keyLabel(c)}</kbd>`).join("")} ＋ <kbd>${keyLabel(b.attack)}</kbd> 攻 / <kbd>${keyLabel(b.defend)}</kbd> 防`;
    });
    $("#menu-bindings").innerHTML =
      `P1 <kbd>${keyLabel(BINDINGS[0].attack)}</kbd> 攻 <kbd>${keyLabel(BINDINGS[0].defend)}</kbd> 防<span> / </span>P2 <kbd>${keyLabel(BINDINGS[1].attack)}</kbd> 攻 <kbd>${keyLabel(BINDINGS[1].defend)}</kbd> 防`;
  }
  start(
    mode: Mode,
    characters: [CharacterId, CharacterId] = this.selection.chosen,
  ) {
    this.wins = [0, 0];
    this.scene.start(mode, characters);
    this.loadParams();
    document
      .querySelectorAll<HTMLElement>(".move-guide p strong")
      .forEach((el, i) => {
        const ids: MoveId[] = [
          "jab",
          "straight",
          "upper",
          "sweep",
          "counter",
          "air",
        ];
        const a = moveFor(this.scene.combat.fighters[0], ids[i]).name;
        const b = moveFor(this.scene.combat.fighters[1], ids[i]).name;
        el.textContent = a === b ? a : `${a} / ${b}`;
      });
    this.render(true);
    document.activeElement instanceof HTMLElement &&
      document.activeElement.blur();
  }
  menu() {
    this.scene.menu = true;
    this.scene.paused = false;
    this.scene.controls.clear();
    this.scene.combat.reset();
    this.wins = [0, 0];
    this.render(true);
  }
  roundEnd() {
    const w = this.scene.combat.winner;
    if (w !== null) this.wins[w]++;
    if (Math.max(...this.wins) >= 2) {
      if (w === 0) this.record.white++;
      else if (w === 1) this.record.ink++;
      try {
        localStorage.setItem("one-inch-v1-record", JSON.stringify(this.record));
      } catch {}
    }
    if (w === null) {
      this.record.draws++;
      try {
        localStorage.setItem("one-inch-v1-record", JSON.stringify(this.record));
      } catch {}
    }
    this.render(true);
  }
  next() {
    const matchOver = Math.max(...this.wins) >= 2;
    if (matchOver) {
      this.wins = [0, 0];
      this.scene.rematch();
    } else this.scene.rematch(this.scene.combat.round + 1);
    this.render(true);
  }
  shortcut(code: string) {
    if (this.selection.dialog.open) return;
    if (($("#settings-dialog") as HTMLDialogElement).open) {
      if (code === "Escape") this.closeSettings();
      return;
    }
    if (code === "F2") {
      this.toggleDebug();
      return;
    }
    if (code === "KeyH") {
      this.toggleBoxes();
      return;
    }
    if (code === "F3") {
      this.scene.setPaused(true, true);
      this.scene.step();
      this.render(true);
      return;
    }
    if (
      code === "Escape" &&
      !this.scene.menu &&
      this.scene.combat.phase !== "over"
    )
      this.scene.setPaused(!this.scene.paused);
    if (code === "KeyR" && !this.scene.menu) {
      if (this.scene.combat.phase === "over") this.next();
      else {
        this.wins = [0, 0];
        this.scene.rematch();
      }
    }
    if ((code === "Space" || code === "Enter") && this.scene.menu)
      this.selection.open("cpu");
    else if (code === "Enter" && this.scene.combat.phase === "over")
      this.next();
  }
  toggleBoxes() {
    this.scene.debug = !this.scene.debug;
    $("#hitboxes").setAttribute("aria-pressed", String(this.scene.debug));
  }
  toggleDebug() {
    const panel = $("#debug-panel");
    panel.hidden = !panel.hidden;
    $("#debug-toggle").setAttribute("aria-expanded", String(!panel.hidden));
  }
  loadParams() {
    const id = ($("#move-select") as HTMLSelectElement).value as MoveId;
    const target =
      this.scene.combat.fighters[
        Number(($("#tune-player") as HTMLSelectElement).value)
      ];
    const moves = characterFor(target).moves;
    const select = $("#move-select") as HTMLSelectElement;
    select.innerHTML = Object.values(moves)
      .map((m) => `<option value="${m.id}">${m.name}</option>`)
      .join("");
    select.value = id || "jab";
    document
      .querySelectorAll<HTMLInputElement>("[data-param]")
      .forEach(
        (el) =>
          (el.value = String(
            moves[select.value as MoveId][
              el.dataset.param as
                "startup" | "active" | "recovery" | "damage" | "reach" | "drift"
            ],
          )),
      );
  }
  render(force = false) {
    if (!force && performance.now() - this.lastRender < 45) return;
    this.lastRender = performance.now();
    const s = this.scene,
      g = s.combat;
    if (this.selection.dialog.open) this.selection.refreshReady();
    $("#menu").hidden = !s.menu;
    $("#pause-overlay").hidden =
      !s.paused || s.inspecting || s.menu || g.phase === "over";
    $("#result-overlay").hidden =
      s.menu || g.phase !== "over" || s.endFrames < ROUND_FLOW.result;
    $("#hud").hidden = s.menu;
    const throwCommands = g.fighters.flatMap((f, i) => {
      const c = characterFor(f);
      const commands = (["straight", "counter"] as MoveId[])
        .filter((id) => c.moves[id].kind === "throw")
        .map((id) => (id === "straight" ? "前" : "后"));
      return commands.length
        ? [`${c.name} ${commands.join("／")}＋${keyLabel(BINDINGS[i].attack)}`]
        : [];
    });
    $("#throw-hint").hidden = s.menu || !throwCommands.length;
    $("#throw-hint").textContent =
      `贴近投摔 · ${throwCommands.join("　·　")}　站／蹲防不可挡；可起跳或快招打断。`;
    $("#ko-call").hidden = s.menu || g.phase !== "over" || s.endFrames >= 48;
    $("#ko-call").textContent =
      g.time <= 0 ? "TIME UP" : g.winner === null ? "DOUBLE K.O." : "K.O.";
    $("#victory-call").hidden =
      s.menu ||
      g.phase !== "over" ||
      g.winner === null ||
      s.endFrames < 48 ||
      s.endFrames >= ROUND_FLOW.result;
    $("#victory-name").textContent =
      g.winner === null
        ? ""
        : `${characterFor(g.fighters[g.winner]).name} · 胜`;
    $("#round-call").hidden = s.menu || s.paused || g.phase !== "intro";
    $("#call-number").textContent = `ROUND ${String(g.round).padStart(2, "0")}`;
    $("#call-word").textContent = g.intro > 28 ? "以礼相迎" : "开始";
    $("#call-english").textContent =
      g.intro > 28 ? "RESPECT. THEN COMMIT." : "FIGHT";
    $("#mode-label").textContent = s.menu
      ? "选择对战模式"
      : s.mode === "cpu"
        ? "单人对练 · CPU"
        : s.mode === "local"
          ? "本地双人 · 1 VS 1"
          : "自由练习 · DUMMY";
    $("#p2-type").textContent =
      s.mode === "local" ? "PLAYER 02" : s.mode === "cpu" ? "CPU" : "DUMMY";
    $("#timer").textContent =
      s.mode === "practice"
        ? "∞"
        : String(Math.max(0, Math.ceil(g.time / 60))).padStart(2, "0");
    $("#pause").hidden = s.menu;
    $("#practice-tools").hidden = s.mode !== "practice" || s.menu;
    g.fighters.forEach((f, i) => {
      const character = characterFor(f);
      $(`#name-${i}`).innerHTML =
        `${character.name} <small>${character.english}</small>`;
      const tuneOption = document.querySelector<HTMLOptionElement>(
        `#tune-player option[value="${i}"]`,
      )!;
      tuneOption.textContent = `P${i + 1} ${character.name}`;
      $(`#hp-${i}`).style.transform = `scaleX(${f.hp / f.maxHp})`;
      $(`#health-${i}`).textContent = String(f.hp).padStart(4, "0");
      const combo = $(`#combo-readout-${i}`),
        link = f.comboWindow > 0;
      combo.hidden = !(link || (f.comboDisplay > 0 && f.comboHits >= 2));
      combo.classList.toggle("link-ready", link);
      combo.textContent = link
        ? `${f.comboHits} HIT · 点按 ${keyLabel(BINDINGS[i].attack)} 续击`
        : `${f.comboHits} HIT · ${f.comboDamage}`;
      const meter = $(`#guard-${i}`);
      meter.style.transform = `scaleX(${f.guardMeter / GUARD_RULES.capacity})`;
      const track = $(`#guard-track-${i}`);
      track.setAttribute("aria-valuenow", String(f.guardMeter));
      track.setAttribute(
        "aria-valuetext",
        f.guardExhausted
          ? "防守耗尽，松开防守后恢复"
          : `可防守 ${(f.guardMeter / 60).toFixed(1)} 秒`,
      );
      const status = f.guardExhausted
        ? guardRequested(f)
          ? "耗尽 · 松开防守"
          : "恢复中"
        : "防守";
      $(`#guard-status-${i}`).textContent = status;
      $(`#guard-time-${i}`).textContent = `${(f.guardMeter / 60).toFixed(1)}s`;
      track.parentElement!.classList.toggle("exhausted", f.guardExhausted);
      track.parentElement!.classList.toggle(
        "low",
        !f.guardExhausted && f.guardMeter <= 60,
      );
      $(`#wins-${i}`).innerHTML = [0, 1]
        .map((n) => `<i class="${this.wins[i] > n ? "won" : ""}"></i>`)
        .join("");
      const m = f.move ? moveFor(f, f.move) : null;
      $(`#state-${i}`).textContent =
        `${stateNames[f.state]}${m ? " / " + m.name : ""} · ${f.frame}F`;
      $(`#detail-${i}`).textContent = m
        ? `${g.grapple ? "投段" : f.frame < m.startup ? "前摇" : f.frame < m.startup + m.active ? "有效" : "收招"} | ${f.frame}/${totalFrames(m)}F`
        : `HP ${f.hp} | 硬直 ${f.stun}F | 保护 ${f.invulnerable}F · 投保护 ${f.throwProtection}F | ${f.facing > 0 ? "朝右" : "朝左"}`;
      $(`#detail-${i}`).textContent +=
        ` | 连段 ${f.comboStage}/3 续击窗${f.comboWindow}F${f.comboQueued ? " 已输入" : ""}` +
        ` | 防守 ${f.guardMeter}/${GUARD_RULES.capacity}${f.guardExhausted ? " 耗尽" : ""} 冷却${f.guardLockout}F` +
        ` | 投保护 ${f.throwProtection}F${g.grapple ? " | 投段 " + g.grapple.frame + "/24F" : ""} | ${f.facing > 0 ? "→" : "←"} Z${Math.round(-f.y)} | 输入 ${f.lastInput} | ${f.result ?? "—"}`;
    });
    $("#distance").textContent =
      `${Math.round(Math.abs(g.fighters[0].x - g.fighters[1].x))} PX`;
    $("#hitstop").textContent = `${g.hitstop}F`;
    const scans = g.traces.map(
      (t) =>
        `${t.fighter + 1}P ${t.swept ? "连续" : "当前"} · ${t.result}${t.contact ? " @" + t.contact.time.toFixed(3) + "F" : ""}`,
    );
    $("#event-log").textContent =
      [...scans, ...g.history].join("\n") || "等待接触…";
    $("#held-keys").textContent =
      [...s.controls.held].map(keyLabel).join(" + ") || "—";
    $("#pad-status").textContent = s.controls.gamepadNames
      .map((n, i) => `P${i + 1}: ${n}`)
      .join(" / ");
    $("#match-record").textContent =
      `累计对局胜场：P1 ${this.record.white} / P2 ${this.record.ink} · 平局回合 ${this.record.draws}`;
    if (g.phase === "over") {
      const matchOver = Math.max(...this.wins) >= 2,
        w = g.winner;
      $("#result-kicker").textContent =
        g.time <= 0 ? "TIME UP" : w === null ? "DOUBLE K.O." : "KNOCK OUT";
      $("#result-title").textContent =
        w === null
          ? "平 局"
          : `${characterFor(g.fighters[w]).name} · ${matchOver ? "对局" : "回合"}获胜`;
      $("#result-score").textContent = `${this.wins[0]} — ${this.wins[1]}`;
      $("#again").innerHTML =
        `${matchOver ? "再战一局" : "下一回合"} <span>↵</span>`;
    }
  }
}
