import Phaser from "phaser";
import { Arena } from "./game/scene";
import { UI } from "./game/ui";
import { CHARACTERS } from "./combat/characters";
import { CHAIN_MOVES } from "./combat/chain-data";
import "./style.css";

document.querySelector("#app")!.innerHTML = `
<main class="shell">
  <header class="masthead">
    <a class="brand" href="./" aria-label="寸 ONE INCH 首页"><span class="brand-mark">寸<span class="brand-dot"></span></span><span class="brand-type">ONE<br>INCH<span class="brand-rule"></span></span></a>
    <div class="header-description">距离之间，胜负一寸。<span>A GAME OF DISTANCE & TIMING.</span></div>
    <div class="header-tools"><button id="settings-open" class="icon-button">键位设置</button><button id="sound" class="icon-button" aria-pressed="true"><svg viewBox="0 0 20 20"><path d="M3 8h3l4-4v12l-4-4H3zM13 7c2 1 2 5 0 6m3-9c4 3 4 9 0 12"/></svg><span id="sound-label">声音 开</span></button><button id="fullscreen" class="icon-button" aria-label="全屏"><svg viewBox="0 0 20 20"><path d="M7 3H3v4m10-4h4v4M3 13v4h4m10-4v4h-4"/></svg><span>全屏</span></button></div>
  </header>
  <section class="game-section" aria-label="寸 ONE INCH 格斗游戏">
    <div class="stage-caption"><span class="stage-name"><i></i> 天台道场 <b>/</b> <small>ROOFTOP DOJO</small></span><span class="stage-right">初始之夜 <b>01</b><span class="caption-divider">|</span><span id="mode-label">选择对战模式</span></span></div>
    <div class="arena" id="arena">
      <div id="game" aria-label="游戏画面：双方格斗家在雨夜天台对战"></div>
      <div class="vignette" aria-hidden="true"></div>
      <div id="hud" class="hud" hidden>
        <div class="player player-one"><div class="player-info"><span class="player-id">01</span><strong id="name-0">白 <small>HAKU</small></strong><span class="player-type">PLAYER 01</span></div><div class="health-track"><div id="hp-0" class="health-fill"></div></div><div class="health-details"><span id="health-0">1000</span><span id="wins-0" class="wins"></span></div><div class="guard-meter"><div class="guard-caption"><span id="guard-status-0">防守</span><span id="guard-time-0">3.0s</span></div><div id="guard-track-0" class="guard-track" role="progressbar" aria-label="P1防守剩余时间" aria-valuemin="0" aria-valuemax="180" aria-valuenow="180"><div id="guard-0" class="guard-fill"></div></div></div><div id="combo-readout-0" class="combo-readout" hidden></div></div>
        <div class="timer-block"><small>TIME</small><strong id="timer">90</strong><span>FIRST TO 2</span></div>
        <div class="player player-two"><div class="player-info"><span class="player-id">02</span><strong id="name-1">墨 <small>SUMI</small></strong><span id="p2-type" class="player-type">CPU</span></div><div class="health-track"><div id="hp-1" class="health-fill"></div></div><div class="health-details"><span id="health-1">1000</span><span id="wins-1" class="wins"></span></div><div class="guard-meter"><div class="guard-caption"><span id="guard-status-1">防守</span><span id="guard-time-1">3.0s</span></div><div id="guard-track-1" class="guard-track" role="progressbar" aria-label="P2防守剩余时间" aria-valuemin="0" aria-valuemax="180" aria-valuenow="180"><div id="guard-1" class="guard-fill"></div></div></div><div id="combo-readout-1" class="combo-readout" hidden></div></div>
      </div>
      <div id="menu" class="menu overlay">
        <div class="menu-content"><div class="title-emblem">寸<span>一</span></div><h1>ONE INCH</h1><p class="menu-tagline">不必多一招。只争这一寸。</p><label class="difficulty-picker">对练难度 <select id="difficulty"><option value="easy">EASY · 入门</option><option value="normal" selected>NORMAL · 标准</option><option value="hard">HARD · 挑战</option></select></label><div class="menu-actions"><button class="primary" data-mode="cpu"><span>单人对练</span><small>VS CPU</small><b>↗</b></button><button class="secondary" data-mode="local"><span>本地双人</span><small>1 VS 1</small><b>↗</b></button></div><button class="text-button" data-mode="practice">自由练习 <span>FREE TRAINING →</span></button><p id="menu-bindings" class="menu-hint"></p></div>
        <span class="menu-corner">壹寸 · 壹招 · 壹瞬</span><span class="menu-version">ONE INCH / V5.0 RELEASE</span>
      </div>
      <div id="round-call" class="round-call" hidden><small id="call-number">ROUND 01</small><strong id="call-word">一寸之间</strong><span id="call-english">FIND YOUR DISTANCE.</span></div>
      <div id="ko-call" class="ko-call" hidden>K.O.</div>
      <div id="victory-call" class="victory-call" hidden><small>ROUND WINNER</small><strong id="victory-name">白 · 胜</strong><span>ENTER / R 继续</span></div>
      <div id="pause-overlay" class="overlay modal-overlay" hidden><div class="modal"><small>TAKE A BREATH</small><h2>暂 停</h2><p>下一步，想清楚再出手。</p><button id="continue" class="primary">继续对战 <span>ESC</span></button><button id="return-menu" class="text-button">返回主菜单</button></div></div>
      <div id="result-overlay" class="overlay result-overlay" hidden><div class="modal"><small id="result-kicker">KNOCK OUT</small><h2 class="ko-title">K.O.</h2><h3 id="result-title">白 · 回合获胜</h3><div id="result-score" class="result-score">1 — 0</div><button id="again" class="primary">下一回合 <span>↵</span></button><button id="over-menu" class="text-button">返回主菜单</button></div></div>
      <div class="arena-floor-label left-label" aria-hidden="true">間合い / MA-AI</div><div class="arena-floor-label right-label" aria-hidden="true">READ. REACT. COMMIT.</div>
    </div>
    <div class="stage-toolbar"><div class="toolbar-left"><span class="live-dot"></span><span>60 HZ</span><span class="toolbar-slash">/</span><span>六种出招。一场博弈。</span></div><div class="toolbar-actions"><button id="pause" hidden>暂停 <kbd>ESC</kbd></button><button id="guide-toggle" aria-expanded="false">操作指南 <span>↗</span></button><button id="debug-toggle" aria-expanded="false">训练工具 <kbd>F2</kbd></button></div></div>
  </section>
  <p id="combo-tip" class="combo-tip">三击连段 · 松开方向，命中后继续点按 J／K，最多三击；被挡或落空不派生。</p>
  <p id="throw-hint" class="throw-hint" hidden></p>
  <section id="debug-panel" class="debug-panel" hidden aria-label="训练调试工具">
    <div class="debug-heading"><strong>训练工具 <small>FRAME LAB</small></strong><div><button id="motion-toggle" aria-pressed="true">平滑动画</button><button id="hitboxes" aria-pressed="false">判定框 H</button><button id="step">单帧 F3</button><button id="swap">交换位置</button><button id="reset">重置 R</button></div></div>
    <div class="debug-grid"><div><strong>01 / 白</strong><p id="state-0"></p><small id="detail-0"></small></div><div><strong>02 / 墨</strong><p id="state-1"></p><small id="detail-1"></small></div><div><strong>距离 <span id="distance"></span> · HITSTOP <span id="hitstop"></span></strong><pre id="event-log"></pre></div></div>
    <div class="tuning"><label>角色 <select id="tune-player"><option value="0">P1</option><option value="1">P2</option></select></label><label>招式 <select id="move-select"><option value="jab">刺拳</option><option value="straight">直拳</option><option value="upper">上勾拳</option><option value="sweep">低扫腿</option><option value="counter">转身后蹬</option><option value="air">空中攻击</option></select></label><label>前摇 F <input data-param="startup" type="number" min="3" max="45"></label><label>有效 F <input data-param="active" type="number" min="1" max="9"></label><label>收招 F <input data-param="recovery" type="number" min="12" max="60"></label><label>伤害 <input data-param="damage" type="number" min="1" max="200"></label><label>距离 px <input data-param="reach" type="number" min="30" max="132"></label><label>位移 / F <input data-param="drift" type="number" min="-6" max="6" step="0.1"></label><span id="practice-tools"><label>木桩 <select id="dummy"><option value="idle">待机</option><option value="stand">站立防御</option><option value="low">低姿防御</option></select></label></span><small>白框：身体与独立肢体受击范围 · 实心框：打击 / 近身投范围 · 调参后回合重置并暂停 · 刷新还原</small></div>
  </section>
  <section id="guide" class="guide" hidden><div><h2>每一个方向，都有答案。</h2><p>方向以角色朝向为准。同一输入对应不同人物的拳、脚、肘、靠或投；按住方向再按攻击，松开攻击键后才能再次出招。原地快招命中后，继续点按 J／K 可接专属第二、第三击；第三击拉开距离。被挡、落空或投技不能派生，按住攻击不会自动连打。</p><div class="bindings"><span id="p1-controls"></span><span id="p2-controls"></span></div></div><div class="move-guide"><p><kbd>·</kbd><strong>刺拳</strong><span>最快出手，近身试探</span></p><p><kbd>前</kbd><strong>直拳</strong><span>长距离，抓住破绽</span></p><p><kbd>上</kbd><strong>上勾拳</strong><span>近身对空，落空风险高</span></p><p><kbd>下</kbd><strong>低扫腿</strong><span>攻击下盘，需要蹲防</span></p><p><kbd>后</kbd><strong>转身后蹬</strong><span>反击技法随角色变化，落空需付代价</span></p><p><kbd>空</kbd><strong>空中攻击</strong><span>每跳一击，克制低防</span></p></div><p class="guard-note">血条下方显示防守时间：满条可防守约3秒，耗尽后自动解除，松开防守并休息约1秒才能再防守。短暂松键或切换站／蹲防不会重置；暂停和命中停顿冻结计时。<br>按住防御键原地站防，下＋防御键蹲防；也可后退站防、下后蹲防。站防挡中／高段，蹲防挡中／低段；各角色的招式等级见选人页。上键跳跃，上＋攻击优先角色对空招式。<br>擒的后＋攻击，结与搏的前／后＋攻击为近身投：站／蹲防均不可挡，可退开、起跳或打断。搏的抱腿先移动22px，再检查58px中心距；起身有投保护。<br>角色独立体力 · 90 秒 · 先赢两回合 · 6 帧输入缓冲 · 每跳一次空中攻击</p></section>
  <section class="principles"><div class="principle-heading"><span class="small-cross">＋</span><h2>少即是多。<br><span>一寸，足够。</span></h2></div><div class="principle"><span class="principle-no">01 /</span><h3>距离</h3><p>进一寸，出手。<br>退一寸，让对手落空。</p></div><div class="principle"><span class="principle-no">02 /</span><h3>时机</h3><p>看清前摇，等到破绽。<br>快，不如恰到好处。</p></div><div class="principle"><span class="principle-no">03 /</span><h3>克制</h3><p>每次出招，都是承诺。<br>收招之前，没有回头路。</p></div></section>
  <dialog id="character-select" class="character-select" aria-labelledby="select-title"></dialog>
  <dialog id="settings-dialog" class="settings-dialog" aria-labelledby="settings-title"><div class="settings-top"><div><small>CONTROL ROOM</small><h2 id="settings-title">找到你的节奏。</h2></div><button id="settings-close" aria-label="关闭键位设置">×</button></div><p>点击按键后，按下新的字母、数字或方向键。两位玩家不能共享同一个键。</p><div id="binding-table"></div><div class="settings-presets"><button id="bindings-default">恢复默认</button><button id="bindings-alternative">替代键位</button><span id="binding-message" role="status"></span></div><div class="pad-help"><strong>手柄 / STANDARD GAMEPAD</strong><p>左摇杆或十字键移动 · A / × 跳跃 · X / □ 或 B / ○ 攻击 · LB / L1 或 RB / R1 防御。按住上方向＋攻击可出上勾拳。</p><small id="pad-status"></small></div><p class="keyboard-note">部分键盘无法同时识别较多按键。若双人组合漏键，请尝试替代键位或连接手柄；可在此查看已识别按键：<span id="held-keys">—</span></p><p id="match-record" class="match-record"></p></dialog><footer><span>寸 <b>ONE INCH</b></span><span>黑白之间，自有分寸。</span><small>DESIGNED FOR THE SPACE BETWEEN.</small></footer>
</main>`;

const arena = new Arena();
const ui = new UI(arena);
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: 384,
  height: 216,
  backgroundColor: "#111112",
  pixelArt: true,
  roundPixels: true,
  fps: { target: 60, smoothStep: false },
  render: { antialias: false },
  scale: { mode: Phaser.Scale.NONE, autoCenter: Phaser.Scale.NO_CENTER },
  audio: { noAudio: true },
  scene: [arena],
  banner: false,
});
// Documented training API: useful for frame inspection and repeatable browser regression tests.
Object.assign(window, {
  oneInch: { arena, ui, game, characters: CHARACTERS, chainMoves: CHAIN_MOVES },
});
