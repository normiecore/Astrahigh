"use strict";
const $ = (id) => document.getElementById(id),
  tau = Math.PI * 2,
  saveKey = "riftmine-1";
const defaults = {
  coins: 120,
  gems: 10,
  stage: 1,
  hp: 100,
  rank: 0,
  power: 0,
  drone: 0,
  strike: 0,
  yield: 0,
  master: 0,
  rig: 0,
  perks: [0, 0, 0],
  pending: false,
  totals: [0, 0, 0],
  claims: [0, 0, 0],
  trails: [0],
  trail: 0,
  sound: true,
  haptics: true,
  reduce: false,
};
let s = defaults;
try {
  s = { ...defaults, ...JSON.parse(localStorage.getItem(saveKey)) };
} catch {}
let view = "mine",
  holding = false,
  charge = 0,
  pointer = null,
  phase = 2.25,
  clock = 0,
  chain = 0,
  droneTime = 0,
  lastAction = -1,
  transition = 0,
  dirty = false,
  saving = true,
  ac,
  toastId;
const canvas = $("orbit"),
  ctx = canvas.getContext("2d"),
  rock = $("rock"),
  field = $("field");
const fmt = (n) =>
  n < 10000
    ? Math.floor(n).toLocaleString("en-US")
    : Intl.NumberFormat("en", {
        notation: "compact",
        maximumFractionDigits: 1,
      }).format(n);
const art = (n) => '<img src="art/' + n + '.webp" alt="">';
const tabs = ["mine", "upgrades", "missions", "vault", "shop"];
const title = (v) => v[0].toUpperCase() + v.slice(1);
$("nav").innerHTML = tabs
  .map(
    (t) =>
      '<button id="tab-' +
      t +
      '" data-view="' +
      t +
      '">' +
      art(t) +
      title(t) +
      "</button>",
  )
  .join("");
const skins = [
  ["Starlight", "#fff"],
  ["Ion blue", "#4deaff"],
  ["Nova pink", "#ff67f7"],
  ["Aurora", "#54ffab"],
];
const ores = ["Ember", "Glacier", "Prism", "Verdant"];
const icons = ["mine", "bolt", "drone", "coin"];
const type = () => Math.floor((s.stage - 1) / 3) % 4;
const boss = () => s.stage % 5 === 0;
const maxHP = () =>
  Math.round(100 * 1.087 ** (s.stage - 1) * (boss() ? 1.8 : 1));
const power = () =>
  Math.round(5 * 1.23 ** s.power * (1 + 0.4 * s.rank + 0.15 * s.master));
const rigs = [
  ["Standard", 0, "Original timing and damage"],
  ["Stabilizer", 1, "35% wider gold zones"],
  ["Accelerator", 2, "Mine 6 times per second while holding"],
  ["Sharpshooter", 4, "Double strike damage in 35% narrower zones"],
  ["Overclock", 7, "Double drone damage and 20% faster orbit"],
  ["Supernova", 10, "Triple strike damage and 35% faster orbit"],
];
const horizon = () => 25 + Math.min(10, s.rank) * 5;
const multiplier = () =>
  (6 + 2 * s.strike) * (s.rig === 3 ? 2 : s.rig === 5 ? 3 : 1);
const drone = () =>
  Math.round(
    power() * 0.85 * s.drone * (s.rig === 4 ? 2 : 1) * (1 + 0.5 * s.perks[2]),
  );
const reward = () =>
  Math.round(
    48 *
      1.06 ** (s.stage - 1) *
      (1 + 0.25 * s.yield + 0.2 * s.perks[1]) *
      (boss() ? 2 : 1),
  );
const keys = ["power", "strike", "drone", "yield"];
const costs = (i) =>
  Math.round([100, 180, 210, 300][i] * [1.32, 1.65, 1.7, 1.6][i] ** s[keys[i]]);
const cap = [125, 25, 20, 25];
const unlock = [1, 1, 3, 5];
const available = (i) =>
  s[keys[i]] < cap[i] && (s.rank || s.stage >= unlock[i]);
const goals = (i) => [3, 5, 50][i] * (s.claims[i] + 1);
const ready = (i) => s.totals[i] >= goals(i);
function toast(msg) {
  $("toast").textContent = msg;
  $("toast").style.opacity = 1;
  clearTimeout(toastId);
  toastId = setTimeout(() => ($("toast").style.opacity = 0), 2200);
}
function save() {
  if (!dirty) return;
  try {
    localStorage.setItem(saveKey, JSON.stringify(s));
    dirty = false;
  } catch {
    if (saving) toast("Local saving unavailable");
    saving = false;
  }
}
setInterval(save, 1000);
function sound(hz = 160, duration = 0.09, peak = 0.055, end = hz * 0.45) {
  if (!s.sound || !ac || ac.state !== "running") return;
  const o = ac.createOscillator(),
    g = ac.createGain(),
    t = ac.currentTime;
  o.type = "triangle";
  o.frequency.value = hz;
  o.frequency.exponentialRampToValueAtTime(end, t + duration);
  g.gain.value = peak;
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  o.connect(g);
  g.connect(ac.destination);
  o.start();
  o.stop(t + duration);
}
function audioStart() {
  if (!s.sound) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (Audio) {
    ac ??= new Audio();
    if (ac.state === "suspended") ac.resume().catch(() => {});
  }
}
function buzz(heavy = false) {
  if (!s.haptics) return;
  if (window.Capacitor?.isNativePlatform())
    window.Capacitor.Plugins.Haptics.impact({
      style: heavy ? "HEAVY" : "LIGHT",
    }).catch(() => {});
  else navigator.vibrate?.(heavy ? 25 : 8);
}
function update() {
  dirty = true;
  $("game").classList.toggle("reduce", s.reduce);
  $("coins").textContent = fmt(s.coins);
  $("gems").textContent = fmt(s.gems);
  $("stage").textContent =
    (s.rank ? "RIFT " + s.rank + "  ·  " : "") +
    "STAGE " +
    String(s.stage).padStart(2, "0");
  $("name").textContent = ores[type()] + (boss() ? " Titan" : " Core");
  const src = "art/rock" + type() + ".webp";
  if (rock.getAttribute("src") !== src) rock.src = src;
  $("tab-upgrades").classList.toggle(
    "dot",
    keys.some((k, i) => available(i) && s.coins >= costs(i)),
  );
  $("tab-missions").classList.toggle("dot", [0, 1, 2].some(ready));
  $("tab-vault").classList.toggle("dot", s.stage > horizon());
  $("prompt").textContent = holding
    ? (chain ? "Combo ×" + chain + "  •  " : "") + "Mining…"
    : "Hold to mine";
  $("tip").innerHTML =
    "Release in the <strong>gold zone</strong> for a <strong>" +
    multiplier() +
    "× strike</strong>";
  hp();
}
function hp() {
  $("life").style.width = (100 * s.hp) / maxHP() + "%";
  $("hp").textContent = fmt(s.hp) + " / " + fmt(maxHP());
  dirty = true;
}
const particles = [];
function show(msg, x, y, color = "#fff", size = 1) {
  const e = document.createElement("div");
  e.className = "pop";
  e.textContent = msg;
  e.style.cssText =
    "left:" + x + "%;top:" + y + "%;color:" + color + ";scale:" + size;
  $("effects").append(e);
  e.animate(
    [
      { opacity: 1, transform: "scale(.7)" },
      { opacity: 1, transform: "translateY(-14px) scale(1.1)", offset: 0.18 },
      { opacity: 0, transform: "translateY(-" + (s.reduce ? 18 : 76) + "px)" },
    ],
    { duration: size >= 1 ? 1050 : 680, fill: "forwards" },
  ).onfinish = () => e.remove();
}
function burst(count, color) {
  if (s.reduce) return;
  for (let i = 0; i < count; i++) {
    let a = Math.random() * tau,
      d = 100 + Math.random() * 170;
    particles.push({
      a,
      d,
      t: 0,
      r: 2 + Math.random() * 6,
      color: i % 3 ? color : "#fff5ba",
    });
  }
}
function hit(dmg, kind) {
  if (transition || s.pending) return;
  const strike = kind === "strike",
    bot = kind === "bot";
  s.hp = Math.max(0, s.hp - dmg);
  hp();
  const hue = ["#ffb438", "#64eaff", "#ff62ff", "#61ff99"][type()];
  if (!bot) {
    s.totals[2]++;
    sound(strike ? 460 : 170 + Math.random() * 45, strike ? 0.23 : 0.1, 0.075);
    if (strike) buzz(true);
  }
  if (!s.reduce) {
    $("target")
      .getAnimations()
      .forEach((a) => a.cancel());
    $("target").animate(
      [
        {
          transform: "scale(" + (strike ? 0.87 : bot ? 0.98 : 0.94) + ")",
          filter: "brightness(1.7)",
        },
        { transform: "scale(1)" },
      ],
      { duration: strike ? 230 : 135 },
    );
  }
  burst(strike ? 36 : bot ? 3 : 8, hue);
  if (s.hp) {
    show(
      (strike ? "STRIKE  " : "") + fmt(dmg),
      strike ? 50 : bot ? 65 : 36 + Math.random() * 22,
      bot ? 56 : strike ? 39 : 44 + Math.random() * 10,
      strike ? "#ffda54" : bot ? "#8cf0ff" : "white",
      strike ? 1 : 0.78,
    );
    if (!bot && [1, 2].some(ready)) $("tab-missions").classList.add("dot");
    return;
  }
  const loot = reward(),
    gems = boss() ? 5 : 1;
  s.coins += loot;
  s.gems += gems;
  s.totals[0]++;
  burst(70, hue);
  buzz(true);
  sound(820, 0.42, 0.12, 1400);
  show("+" + fmt(loot) + " coins", 50, 50, "#ffda52", 1.05);
  show("+" + gems + (gems === 1 ? " gem" : " gems"), 50, 62, "#efb6ff", 0.76);
  $("target").animate(
    [
      { opacity: 1 },
      { opacity: 0, transform: "scale(" + (s.reduce ? 1 : 1.22) + ")" },
    ],
    { duration: 210, fill: "forwards" },
  );
  transition = 0.67;
  s.pending = boss();
  s.stage++;
  s.hp = maxHP();
  if (s.stage === 3) toast("Mining drone unlocked in Upgrades");
  if (s.stage === 5) toast("Titan ahead! Refinery unlocked");
  if (s.stage === 4) toast("Glacier • Two zones, faster orbit");
  if (s.stage === 7) toast("Prism • Reverse orbit");
  if (s.stage === 10) toast("Verdant • Moving gold zone");
  if (s.stage === horizon() + 1) toast("Rift travel unlocked in Vault");
  dirty = true;
  save();
}
function down(id) {
  if (
    s.pending ||
    holding ||
    view !== "mine" ||
    transition ||
    clock - lastAction < 0.09
  )
    return;
  audioStart();
  pointer = id;
  holding = true;
  charge = 0;
  lastAction = clock;
  hit(power(), "tap");
  if (!transition) update();
}
function release(id) {
  if (!holding || id !== pointer) return;
  holding = false;
  pointer = null;
  if (!transition && charge >= 0.12) {
    if (inside()) {
      chain++;
      s.totals[1]++;
      hit(
        Math.round(power() * multiplier() * (1 + 0.1 * Math.min(5, chain - 1))),
        "strike",
      );
    } else {
      chain = 0;
      show("Miss", 50, 35, "#c2d2ea", 0.72);
    }
  }
  if (!transition) update();
}
function cancel() {
  holding = false;
  pointer = null;
  charge = 0;
  $("prompt").textContent = "Hold to mine";
}
field.onpointerdown = (e) => {
  if (e.button !== 0) return;
  e.preventDefault();
  field.setPointerCapture(e.pointerId);
  down(e.pointerId);
};
field.onpointerup = (e) => release(e.pointerId);
field.onpointercancel = (e) => {
  if (pointer === e.pointerId) cancel();
};
window.onkeydown = (e) => {
  if (e.code === "Escape") openView("mine");
  if (e.code === "Space" && view === "mine") {
    e.preventDefault();
    if (!e.repeat) down("key");
  }
};
window.onkeyup = (e) => {
  if (e.code === "Space") release("key");
};
window.onblur = cancel;
window.onpagehide = save;
document.onvisibilitychange = () => {
  cancel();
  save();
  last = performance.now();
};
const zone = () =>
  -0.45 +
  (s.stage - 1) * 2.4 +
  (type() === 3 ? 0.85 * Math.sin(clock * 0.9) : 0);
const span = () =>
  Math.min(
    0.94,
    ((boss() ? 0.38 : type() === 1 ? 0.42 : 0.54) + 0.055 * s.perks[0]) *
      (s.rig === 1 ? 1.35 : s.rig === 3 ? 0.65 : 1),
  );
const inside = () => {
  const delta = Math.cos(phase - zone());
  return (type() === 1 ? Math.abs(delta) : delta) >= Math.cos(span());
};
let scale = 1,
  compact = false;
function resize() {
  const box = canvas.getBoundingClientRect();
  compact = innerWidth <= 720 || innerWidth < innerHeight * 0.86;
  scale = (Math.min(devicePixelRatio, 2) * box.width) / 750;
  canvas.width = Math.round(750 * scale);
  canvas.height = Math.round(550 * scale);
}
new ResizeObserver(resize).observe(canvas);
resize();
const droneImg = new Image();
droneImg.src = "art/drone.webp";
function draw(dt) {
  const c = ctx;
  c.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
  c.clearRect(-380, -280, 760, 560);
  c.save();
  c.rotate(-0.29);
  const x = compact ? 292 : 329,
    y = 214,
    a = span(),
    lit = inside();
  function arc(from, to, color, w, glow = 0) {
    c.beginPath();
    c.ellipse(0, 0, x, y, 0, from, to);
    c.lineWidth = w;
    c.strokeStyle = color;
    c.shadowColor = color;
    c.shadowBlur = glow * scale;
    c.stroke();
    c.shadowBlur = 0;
  }
  function dot(angle, r, color, glow = 0) {
    c.beginPath();
    c.arc(x * Math.cos(angle), y * Math.sin(angle), r, 0, tau);
    c.fillStyle = color;
    c.shadowColor = color;
    c.shadowBlur = glow * scale;
    c.fill();
    c.shadowBlur = 0;
  }
  c.lineCap = "round";
  arc(0, tau, "#91adff38", 8);
  arc(0, tau, holding ? "#f4fbff" : "#bbcfffad", 2);
  for (let i = 0; i < 48; i++)
    dot((tau * i) / 48, i % 4 ? 1.7 : 3, "#e4ecffcd");
  for (const z of type() === 1 ? [zone(), zone() + Math.PI] : [zone()]) {
    arc(z - a, z + a, "#ff9419", lit ? 21 : 16, 25);
    arc(z - a, z + a, "#ffd22e", lit ? 15 : 11, 10);
    arc(z - a, z + a, "#fffcaa", 4, 6);
    for (let b of [z - a, z + a]) {
      c.save();
      c.translate(x * Math.cos(b), y * Math.sin(b));
      c.rotate(Math.atan2(x * Math.sin(b), y * Math.cos(b)));
      c.fillStyle = "#fff9bb";
      c.fillRect(-16, -3, 32, 6);
      c.restore();
    }
  }
  const color = skins[s.trail][1];
  for (let i = 25; i > 0; i--) {
    c.globalAlpha = (1 - i / 26) ** 2;
    const tail = type() === 2 ? phase + (i - 1) * 0.031 : phase - i * 0.031;
    arc(tail, tail + 0.031, color, 15 - i * 0.55);
  }
  c.globalAlpha = 1;
  dot(phase, 17, lit ? "#ffb400" : "#639fff", 28);
  dot(phase, 13, color, 15);
  dot(phase, 8, "white", 8);
  c.restore();
  if (s.drone && droneImg.naturalWidth) {
    const t = s.reduce ? 0 : Math.sin(clock * 2) * 7;
    c.drawImage(droneImg, -255, 115 + t, 76, 63);
  }
  if (!s.reduce)
    for (let i = 0; i < 24; i++) {
      let b = i * 7.8 + clock * 0.04,
        r = 200 + 57 * Math.sin(i * 5) ** 2;
      c.fillStyle = i % 3 ? "#ffcc71" : "#fff";
      c.globalAlpha = 0.45 + 0.43 * Math.sin(clock * 2 + i);
      c.beginPath();
      c.arc(
        r * Math.cos(b),
        r * 0.89 * Math.sin(b),
        1.2 + (i % 4) * 0.5,
        0,
        tau,
      );
      c.fill();
    }
  c.globalAlpha = 1;
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.t += dt * 1.7;
    if (p.t >= 1) {
      particles.splice(i, 1);
      continue;
    }
    const r = 100 + p.d * Math.sqrt(p.t);
    c.save();
    c.rotate(p.a);
    c.globalAlpha = 1 - p.t;
    c.fillStyle = p.color;
    c.fillRect(r, 0, p.r * 2, p.r * 0.67);
    c.restore();
  }
}
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.max(0, Math.min((now - last) / 1000, 0.08));
  last = now;
  if (view !== "mine" || document.hidden) return;
  clock += dt;
  const speed =
    [1.95, 2.65, -2.05, 1.96][type()] *
    (s.rig === 4 ? 1.2 : s.rig === 5 ? 1.35 : 1) *
    (boss() ? 1.22 : 1) *
    (1 + Math.min(0.23, s.stage * 0.004));
  phase = (phase + dt * speed) % tau;
  if (transition) {
    transition = Math.max(0, transition - dt);
    if (!transition) {
      $("target")
        .getAnimations()
        .forEach((a) => a.cancel());
      if (s.pending) {
        openView("bonus");
        return;
      }
      update();
      $("target").animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
    }
  } else {
    if (holding) {
      const before = charge,
        rate = s.rig === 2 ? 6 : 4;
      charge += dt;
      if (Math.floor(charge * rate) > Math.floor(before * rate))
        hit(power(), "hold");
    }
    if (s.drone && (droneTime += dt) >= 1) {
      droneTime = 0;
      hit(drone(), "bot");
    }
  }
  draw(dt);
}
const actions = [];
function row(icon, label, desc, text = "", fn, unit = "") {
  let btn = "";
  if (text) {
    const index = actions.push(fn) - 1;
    btn =
      '<button class="cost" data-do="' +
      index +
      '" ' +
      (!fn ? "disabled" : "") +
      ">" +
      (unit ? art(unit) : "") +
      text +
      "</button>";
  }
  return (
    '<div class="row">' +
    (icon ? art(icon) : "") +
    "<div>" +
    label +
    "<small>" +
    desc +
    "</small></div>" +
    btn +
    "</div>"
  );
}
function spend(unit, amount, fn) {
  if (s[unit] < amount) return;
  s[unit] -= amount;
  fn();
  buzz();
  sound(520, 0.16, 0.065, 750);
}
const packs = [
  [50, "$0.99"],
  [300, "$4.99"],
  [700, "$9.99"],
];
let selected = 0;
function render() {
  actions.length = 0;
  $("heading").textContent =
    view === "checkout" ? "Simulate purchase" : title(view);
  let html = "";
  if (view === "bonus") {
    $("heading").textContent = "Titan defeated";
    html =
      "<p>Choose one bonus. It stacks with earlier picks until you travel to a new rift.</p>";
    ["Gravity lens", "Gold rush", "Drone swarm"].forEach((name, i) => {
      html += row(
        ["bolt", "coin", "drone"][i],
        name + " · Lv " + s.perks[i],
        ["Wider gold zones", "+20% base coin payout", "+50% base drone damage"][
          i
        ],
        "Choose",
        () => {
          s.perks[i]++;
          s.pending = false;
          openView("mine");
          toast(name + " activated");
          buzz(true);
        },
      );
    });
  }
  if (view === "upgrades") {
    html = "<p>Mine cores for coins. Your tools improve every hit.</p>";
    const desc = [
      fmt(power()) + " damage per hit",
      multiplier() + "× on a timed release",
      fmt(drone()) + " damage per second",
      Math.round(100 + s.yield * 25 + s.perks[1] * 20) + "% coin payout",
    ];
    keys.forEach((key, i) => {
      const name = ["Pickaxe", "Orbit Strike", "Mining drone", "Refinery"][i];
      const cost = costs(i),
        max = s[key] === cap[i],
        locked = !available(i) && !max;
      html += row(
        icons[i],
        name + " · Lv " + (s[key] + (i < 2 ? 1 : 0)),
        locked ? "Unlocks at stage " + unlock[i] : desc[i],
        locked ? "Locked" : max ? "Max" : fmt(cost),
        available(i) && s.coins >= cost
          ? () => spend("coins", cost, () => s[key]++)
          : null,
        locked || max ? "" : "coin",
      );
    });
    html +=
      "<h3>Prismatic drill</h3>" +
      row(
        "gem",
        "Permanent · Lv " + s.master,
        "+15% base power per level across all rifts",
        s.master === 10 ? "Max" : "30",
        s.master < 10 && s.gems >= 30
          ? () => spend("gems", 30, () => s.master++)
          : null,
        s.master === 10 ? "" : "gem",
      );
  }
  if (view === "missions") {
    html =
      "<p>Claim a reward to reveal the next goal. Progress carries over between rifts.</p>";
    ["Cores shattered", "Orbit Strikes", "Mining hits"].forEach((name, i) => {
      html += row(
        ["rock0", "bolt", "mine"][i],
        name + " · " + (s.claims[i] + 1),
        fmt(s.totals[i]) + " / " + fmt(goals(i)) + " · 5 gems",
        ready(i) ? "Claim" : "5",
        ready(i)
          ? () => {
              s.gems += 5;
              s.claims[i]++;
              toast("+5 gems");
              buzz(true);
            }
          : null,
        ready(i) ? "" : "gem",
      );
    });
  }
  if (view === "vault" || view === "rift") {
    if (view === "vault") {
      html =
        "<p>" +
        fmt(s.totals[0]) +
        " cores shattered · " +
        fmt(s.totals[1]) +
        " Orbit Strikes</p><h3>Core collection</h3>";
      ores.forEach((name, i) => {
        const found = s.rank || s.stage > 1 + 3 * i;
        html += row(
          found ? "rock" + i : "vault",
          found ? name + " Core" : "Undiscovered",
          found ? "Collected" : "Break the core at stage " + (1 + 3 * i),
        );
      });
      html +=
        "<h3>Mining rigs</h3><p>Equip one permanent rig at a time. Travel through rifts to unlock more.</p>";
      rigs.forEach(([name, rank, desc], i) => {
        const locked = rank > s.rank;
        html += row(
          "",
          name,
          desc,
          locked ? "Rank " + rank : s.rig === i ? "Equipped" : "Equip",
          locked || s.rig === i
            ? null
            : () => {
                s.rig = i;
                toast(name + " equipped");
              },
        );
      });
      html +=
        "<h3>Titan bonuses</h3><p>Gravity lens ×" +
        s.perks[0] +
        " · Gold rush ×" +
        s.perks[1] +
        " · Drone swarm ×" +
        s.perks[2] +
        "</p>";
      html +=
        "<h3>Rift travel · Rank " +
        s.rank +
        "</h3>" +
        row(
          "vault",
          "Permanent power +" + 40 * s.rank + "%",
          "Clear stage " + horizon() + " to restart with +40% base power.",
          s.stage > horizon() ? "Travel" : "Locked",
          s.stage > horizon() ? () => openView("rift") : null,
        );
    } else {
      html =
        "<p>Return to stage 1 with 120 coins and reset your four coin upgrades and Titan bonuses. Keep your gems, drill, mission progress, collection and trails.</p>" +
        row(
          "vault",
          "Rift rank " + (s.rank + 1),
          "Gain +40% base power and keep tool access.",
          "Restart",
          () => {
            s.rank++;
            Object.assign(s, {
              stage: 1,
              hp: 100,
              coins: 120,
              power: 0,
              strike: 0,
              drone: 0,
              yield: 0,
              perks: [0, 0, 0],
            });
            chain = 0;
            openView("mine");
            toast("Rift rank " + s.rank);
          },
        );
      html += row("", "Keep mining", "", "Cancel", () => openView("vault"));
    }
  }
  if (view === "shop") {
    html =
      "<p>Earn gems from cores and missions. Prices below are for a demo store. No real payments.</p><h3>Spark trails</h3>";
    skins.forEach(([label, color], i) => {
      const owned = s.trails.includes(i),
        active = s.trail === i;
      html += row(
        "",
        '<span style="color:' + color + '">✦ ' + label + "</span>",
        "Orbit spark color",
        active ? "Equipped" : owned ? "Equip" : "15",
        active
          ? null
          : owned
            ? () => (s.trail = i)
            : s.gems >= 15
              ? () =>
                  spend("gems", 15, () => {
                    s.trails.push(i);
                    s.trail = i;
                  })
              : null,
        owned ? "" : "gem",
      );
    });
    html += "<h3>Gem packs · Demo</h3>";
    packs.forEach(
      ([n, p], i) =>
        (html += row("gem", n + " gems", "Simulated purchase", p, () => {
          selected = i;
          openView("checkout");
        })),
    );
  }
  if (view === "checkout") {
    const [n, p] = packs[selected];
    html =
      "<p>This adds test currency to this device. You won’t be charged.</p>" +
      row("gem", n + " gems", p + " · Demo only", "Simulate", () => {
        s.gems += n;
        openView("shop");
        toast("+" + n + " test gems");
      }) +
      row("", "Back to shop", "", "Cancel", () => openView("shop"));
  }
  if (view === "settings") {
    html =
      "<p>Hold anywhere in the mining area to dig. Release when the moving spark enters the gold arc. On a keyboard, hold and release Space.</p><p>Chain strikes for up to 50% extra strike damage. Titans appear every fifth stage. Drones mine while the playfield is open.</p>";
    ["sound", "haptics", "reduce"].forEach(
      (k, i) =>
        (html += row(
          "",
          ["Sound effects", "Haptics", "Reduce motion"][i],
          "",
          s[k] ? "On" : "Off",
          () => {
            s[k] = !s[k];
            if (k === "haptics") buzz();
          },
        )),
    );
    html +=
      "<h3>Riftmine 1.0</h3><p>" +
      (saving
        ? "Progress saves on this device."
        : "Storage unavailable. This session will not be saved.") +
      "</p>";
  }
  $("page").innerHTML = html;
}
function openView(v) {
  cancel();
  if (transition) {
    transition = 0;
    $("target")
      .getAnimations()
      .forEach((a) => a.cancel());
  }
  if (s.pending) v = "bonus";
  if (view !== v && v !== "bonus") $("toast").style.opacity = 0;
  $("game").classList.toggle("bonus", v === "bonus");
  view = v;
  update();
  save();
  tabs.forEach((t) =>
    $("tab-" + t).classList.toggle(
      "active",
      v === t ||
        (t === "shop" && v === "checkout") ||
        (t === "vault" && v === "rift"),
    ),
  );
  $("shade").hidden = v === "mine";
  if (v !== "mine") {
    render();
    $("page").scrollTop = 0;
  }
}
document.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (e.target === $("shade") || btn === $("close")) {
    openView("mine");
    return;
  }
  if (!btn) return;
  audioStart();
  sound(360, 0.07, 0.035);
  if (btn.dataset.view) openView(btn.dataset.view);
  else if (btn.dataset.do !== undefined) {
    const previous = view;
    actions[+btn.dataset.do]?.();
    update();
    save();
    if (previous === view) render();
  }
});
openView("mine");
requestAnimationFrame(frame);
