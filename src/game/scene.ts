import Phaser from "phaser";
import { Combat } from "../combat/engine";
import { FixedClock } from "../combat/clock";
import { FLOOR, RULES, ROUND_FLOW, strikePoint } from "../combat/data";
import { moveFor } from "../combat/characters";
import { grabbox } from "../combat/grappling";
import { hitbox, hurtboxes, bodybox } from "../combat/geometry";
import { trainingIntent } from "./training";
import { NEUTRAL, type Mode, type CharacterId } from "../combat/types";
import { createFighterTextures, PixelAnimator } from "../render/fighters";
import { Audio } from "../render/audio";
import { Presentation } from "../render/presentation";
import { statePose } from "../render/motion";
import { openingPose, victoryPose } from "../render/ceremony";
import { SPRITE, VIEW, integerScale } from "../render/coordinates";
import { Input } from "./input";
import { Opponent } from "./ai";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
  white: boolean;
}
export class Arena extends Phaser.Scene {
  combat = new Combat();
  clock = new FixedClock();
  controls = new Input();
  ai = new Opponent();
  audio = new Audio();
  mode: Mode = "cpu";
  menu = true;
  paused = false;
  inspecting = false;
  debug = false;
  dummy: "idle" | "stand" | "low" = "idle";
  presentations = [new Presentation(), new Presentation()];
  animator!: PixelAnimator;
  smoothMotion = true;
  private textureRoster = "";
  sprites: Phaser.GameObjects.Sprite[] = [];
  ghosts: Phaser.GameObjects.Sprite[] = [];
  effects!: Phaser.GameObjects.Graphics;
  boxes!: Phaser.GameObjects.Graphics;
  weather!: Phaser.GameObjects.Graphics;
  particles: Particle[] = [];
  visualFrame = 0;
  endFrames = 0;
  impact = 0;
  simFrames = 0;
  onFrame: () => void = () => {};
  onEnd: () => void = () => {};
  onShortcut: (code: string) => void = () => {};
  constructor() {
    super("Arena");
    this.controls.onShortcut = (code) => this.onShortcut(code);
  }
  preload() {
    this.load.image("rooftop", "assets/rooftop.png");
  }
  create() {
    this.cameras.main.setZoom(VIEW.width / VIEW.worldWidth).centerOn(320, 180);
    const arena = document.querySelector<HTMLElement>("#arena")!;
    const resize = () => {
      const scale = integerScale(arena.clientWidth, arena.clientHeight);
      arena.style.setProperty("--pixel-width", `${VIEW.width * scale}px`);
      arena.style.setProperty("--pixel-height", `${VIEW.height * scale}px`);
    };
    new ResizeObserver(resize).observe(arena);
    resize();
    // Rasterize the environment to the same pixel grid as the original sprite atlas.
    const canvas = document.createElement("canvas");
    canvas.width = VIEW.width;
    canvas.height = VIEW.height;
    const c = canvas.getContext("2d")!;
    c.drawImage(
      this.textures.get("rooftop").getSourceImage() as HTMLImageElement,
      0,
      0,
      VIEW.width,
      VIEW.height,
    );
    this.textures.addCanvas("stage-pixels", canvas);
    this.add.image(320, 180, "stage-pixels").setDisplaySize(640, 360);
    this.add.rectangle(320, 180, 640, 360, 0x050507, 0.12);
    createFighterTextures(this, this.combat.characters);
    this.animator = new PixelAnimator(this);
    this.textureRoster = this.combat.characters.join("/");
    this.effects = this.add.graphics().setDepth(8);
    this.weather = this.add.graphics().setDepth(5);
    this.boxes = this.add.graphics().setDepth(10);
    for (let i = 0; i < 2; i++) {
      this.ghosts.push(
        this.add
          .sprite(0, 0, `fighter-${i}-idle-0`)
          .setOrigin(
            SPRITE.originX / SPRITE.width,
            SPRITE.originY / SPRITE.height,
          )
          .setAlpha(0)
          .setDepth(2),
      );
      this.sprites.push(
        this.add
          .sprite(0, 0, `fighter-${i}-idle-0`)
          .setOrigin(
            SPRITE.originX / SPRITE.width,
            SPRITE.originY / SPRITE.height,
          )
          .setDepth(4),
      );
    }
    this.add.rectangle(320, 359, 640, 2, 0xdddddd, 0.35).setDepth(12);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && !this.menu && this.combat.phase !== "over")
        this.setPaused(true);
      this.clock.reset();
    });
    window.addEventListener("blur", () => {
      if (!this.menu && this.combat.phase !== "over") this.setPaused(true);
    });
    this.onFrame();
  }
  rebuildFighters() {
    createFighterTextures(this, this.combat.characters);
    this.animator = new PixelAnimator(this);
    this.textureRoster = this.combat.characters.join("/");
    if (!this.menu) {
      const round = this.combat.round;
      this.rematch(round);
      this.combat.phase = "fight";
      this.setPaused(true, true);
    }
  }
  start(mode: Mode, characters: [CharacterId, CharacterId] = ["haku", "sumi"]) {
    this.mode = mode;
    this.menu = false;
    this.paused = false;
    this.inspecting = false;
    this.ai.reset();
    this.combat.reset(false, characters);
    if (this.textureRoster !== characters.join("/")) {
      createFighterTextures(this, characters);
      this.animator = new PixelAnimator(this);
      this.textureRoster = characters.join("/");
    }
    this.combat.round = 1;
    this.presentations.forEach((p, i) => {
      p.reset(this.combat.fighters[i]);
      p.perform(
        this.combat.fighters[i],
        openingPose(this.combat.fighters[i].character, 0),
      );
    });
    this.endFrames = 0;
    this.particles = [];
    this.controls.clear();
    this.clock.reset();
    this.audio.unlock();
  }
  rematch(round = 1) {
    this.combat.reset();
    this.combat.round = round;
    this.presentations.forEach((p, i) => {
      p.reset(this.combat.fighters[i]);
      p.perform(
        this.combat.fighters[i],
        openingPose(this.combat.fighters[i].character, 0),
      );
    });
    this.paused = false;
    this.inspecting = false;
    this.ai.reset();
    this.endFrames = 0;
    this.controls.clear();
    this.clock.reset();
    this.particles = [];
  }
  setPaused(value: boolean, inspect = false) {
    const keepInput = this.paused && this.inspecting && inspect;
    this.paused = value;
    this.inspecting = value && inspect;
    if (!keepInput) this.controls.clear();
    this.clock.reset();
    if (value && this.combat.phase === "fight")
      this.presentations.forEach((p, i) => p.inspect(this.combat.fighters[i]));
    this.onFrame();
  }
  update(_time: number, delta: number) {
    this.visualFrame += delta / 16.6667;
    if (!this.menu && !this.paused) this.clock.update(delta, () => this.step());
    if (this.menu) {
      for (const f of this.combat.fighters) {
        f.x = f.id === 0 ? 165 : 475;
        f.frame = Math.floor(this.visualFrame);
        f.state = "idle";
      }
    }
    this.draw(delta);
    this.onFrame();
  }
  step() {
    const prev = this.combat.phase;
    const frozen = this.combat.phase === "fight" && this.combat.hitstop > 0;
    const p1 = this.controls.read(0);
    let p2 =
      this.mode === "local"
        ? this.controls.read(1)
        : this.mode === "cpu"
          ? this.ai.read(this.combat)
          : trainingIntent(this.dummy, this.combat.fighters[1]);
    if (this.mode === "practice") this.combat.time = RULES.seconds * 60 + 1;
    this.combat.step([p1, p2]);
    this.presentations.forEach((p, i) => {
      const f = this.combat.fighters[i];
      if (this.combat.phase === "intro")
        p.perform(
          f,
          openingPose(f.character, ROUND_FLOW.intro - this.combat.intro),
        );
      else if (prev === "intro") p.reset(f);
      else if (
        this.combat.phase === "over" &&
        this.combat.winner === i &&
        this.endFrames >= ROUND_FLOW.victoryStart
      )
        p.perform(
          f,
          victoryPose(f.character, this.endFrames - ROUND_FLOW.victoryStart),
        );
      else p.advance(f, frozen);
    });
    if (!frozen && this.smoothMotion && this.combat.phase === "fight")
      for (const trace of this.combat.traces) {
        if (
          trace.swept &&
          trace.contact &&
          (trace.result === "hit" || trace.result === "block")
        )
          this.presentations[trace.fighter].contactImpact(
            this.combat.fighters[trace.fighter],
            trace.move,
            trace.frame,
            trace.contact.time,
          );
      }
    if (prev !== "over" && this.combat.phase === "over")
      for (const trace of this.combat.traces) {
        const f = this.combat.fighters[trace.fighter];
        if (f.hp > 0 && trace.result === "hit")
          this.presentations[f.id].finishImpact(
            f,
            trace.move,
            trace.swept && trace.contact
              ? trace.frame - 1 + trace.contact.time
              : trace.frame,
            trace.comboStage ?? 0,
          );
      }
    if (this.paused && this.combat.phase === "fight")
      this.presentations.forEach((p, i) => p.inspect(this.combat.fighters[i]));
    this.simFrames++;
    for (const e of this.combat.events) {
      this.audio.play(e);
      if (e.kind === "hit" || e.kind === "block") {
        this.impact =
          e.kind === "hit"
            ? e.comboStage === 3
              ? 6
              : e.move === "upper"
                ? 8
                : 5
            : 1;
        this.cameras.main.shake(
          e.kind === "hit" ? 90 : 40,
          e.kind === "hit" ? 0.003 : 0.001,
        );
        for (let i = 0; i < (e.kind === "hit" ? 22 : 12); i++) {
          const a = Math.random() * Math.PI * 2,
            s = 1 + Math.random() * 4;
          this.particles.push({
            x: e.x,
            y: e.y,
            vx: Math.cos(a) * s,
            vy: Math.sin(a) * s - 0.8,
            life: 14 + Math.random() * 10,
            size: i < 6 ? 2 : 1,
            white: e.kind === "hit",
          });
        }
      }
      if (e.kind === "ko") this.cameras.main.shake(240, 0.004);
    }
    if (prev !== "over" && this.combat.phase === "over") {
      this.endFrames = 0;
      this.onEnd();
    }
    if (this.combat.phase === "over") this.endFrames++;
  }
  draw(delta: number) {
    if (!this.sprites.length) return;
    const dt = Math.min(delta / 16.6667, 3),
      g = this.effects;
    g.clear();
    this.weather.clear();
    this.boxes.clear();
    const snap =
      this.paused ||
      (this.combat.phase === "fight" && this.combat.hitstop > 0) ||
      !this.smoothMotion;
    const alpha = this.clock.accumulator / this.clock.stepMs;
    for (const f of this.combat.fighters) {
      const presented = this.menu
        ? { x: f.x, y: f.y, pose: statePose(f, this.visualFrame, 0) }
        : this.presentations[f.id].sample(f, alpha, snap);
      // Ground contact shadow and reflection anchor each fighter to the wet platform.
      g.fillStyle(0x000000, 0.55);
      g.fillEllipse(presented.x, FLOOR + 2, Math.max(24, 65 + f.y * 0.35), 8);
      g.lineStyle(1, 0xdddddd, 0.12);
      g.lineBetween(presented.x - 20, FLOOR + 7, presented.x + 26, FLOOR + 7);
      const s = this.sprites[f.id],
        texture = this.animator.draw(
          f.id,
          presented.pose,
          "main",
          f.character,
          f.id === 1 && f.character === this.combat.fighters[0].character,
        );
      s.setTexture(texture)
        .setPosition(presented.x, FLOOR + presented.y)
        .setFlipX(f.facing === -1);
      if (f.flash > 0) s.setTintFill(0xffffff);
      else s.clearTint();
      s.setAlpha(f.invulnerable > 0 && this.simFrames % 4 < 2 ? 0.75 : 1);
      const ghost = this.ghosts[f.id];
      if (
        f.state === "attack" &&
        f.move &&
        f.frame >= moveFor(f, f.move).startup &&
        f.frame < moveFor(f, f.move).startup + moveFor(f, f.move).active + 3
      ) {
        ghost
          .setTexture(texture)
          .setPosition(presented.x - f.facing * 7, FLOOR + presented.y)
          .setFlipX(f.facing === -1)
          .setAlpha(0.16);
        g.lineStyle(1, 0xeeeeee, 0.55);
        const y = FLOOR + f.y + strikePoint(moveFor(f, f.move), f.frame)[1];
        g.lineBetween(
          f.x - f.facing * 12,
          y + 3,
          f.x + f.facing * (moveFor(f, f.move).reach - 7),
          y,
        );
      } else ghost.setAlpha(0);
      if (this.debug) {
        this.boxes.lineStyle(1, 0xeeeeee, 0.75);
        for (const h of hurtboxes(f)) this.boxes.strokeRect(h.x, h.y, h.w, h.h);
        this.boxes.lineStyle(1, 0x888888, 0.6);
        const body = bodybox(f);
        this.boxes.strokeRect(body.x, body.y, body.w, body.h);
        this.boxes.fillStyle(0xffffff, 1);
        this.boxes.fillRect(f.x - 1, FLOOR + f.y - 1, 2, 2);
        const b = hitbox(f) ?? grabbox(f);
        if (b) {
          this.boxes.fillStyle(0xffffff, 0.18);
          this.boxes.fillRect(b.x, b.y, b.w, b.h);
          this.boxes.lineStyle(1, 0xffffff, 1);
          this.boxes.strokeRect(b.x, b.y, b.w, b.h);
        }
      }
    }
    if (this.debug)
      for (const trace of this.combat.traces) {
        this.boxes.lineStyle(1, 0xffffff, 0.25);
        this.boxes.strokeRect(
          trace.from.x,
          trace.from.y,
          trace.from.w,
          trace.from.h,
        );
        this.boxes.lineBetween(
          trace.from.x + trace.from.w / 2,
          trace.from.y + trace.from.h / 2,
          trace.to.x + trace.to.w / 2,
          trace.to.y + trace.to.h / 2,
        );
        if (trace.contact) {
          const p = trace.contact.point;
          this.boxes.lineStyle(1, 0xffffff, 1);
          this.boxes.strokeCircle(p.x, p.y, 3);
        }
      }
    this.particles = this.particles.filter((p) => p.life > 0);
    if (!this.paused)
      for (const p of this.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 0.14 * dt;
        p.vx *= 0.94;
        p.life -= dt;
      }
    for (const p of this.particles) {
      g.fillStyle(p.white ? 0xffffff : 0xb0b0b0, Math.min(1, p.life / 8));
      g.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    // Rain is cosmetic and never enters the deterministic combat simulation.
    this.weather.lineStyle(1, 0xcccccc, 0.15);
    for (let i = 0; i < 70; i++) {
      const x = (i * 137.21 - this.visualFrame * 0.5 + 1280) % 640,
        y = (i * 47.19 + this.visualFrame * (2 + (i % 3))) % 350;
      this.weather.lineBetween(
        Math.floor(x),
        Math.floor(y),
        Math.floor(x - 1),
        Math.floor(y + 5),
      );
    }
    this.game.canvas.style.filter = this.impact > 6 ? "invert(1)" : "";
    if (this.impact > 0) {
      g.lineStyle(1, 0xffffff, 0.5);
      for (const p of this.particles.slice(0, 1)) {
        const r = (9 - this.impact) * 3;
        g.strokeCircle(p.x, p.y, r);
      }
      g.fillStyle(0xffffff, this.impact * 0.008);
      g.fillRect(0, 0, 640, 360);
      if (!this.paused) this.impact -= dt;
    }
  }
}
