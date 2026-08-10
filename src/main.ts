import "./style.css";
import { ABILITIES, EVENTS, FLOOR_TEXT, ITEMS } from "./data";
import {
  attackOf,
  damage,
  defenseOf,
  dexterityOf,
  enemyForFloor,
  equip,
  freshGame,
  gainRewards,
  RNG,
  rewardEnemyForBattle,
  SaveManager,
} from "./core";
import type { Element, GameState, Status } from "./types";
const app = document.querySelector<HTMLDivElement>("#app")!;
let state: GameState | undefined;
let rng = new RNG();
const esc = (s: string) =>
  s.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!,
  );
const btn = (label: string, act: string, disabled = false) =>
  `<button data-act="${act}" ${disabled ? "disabled" : ""}>${label}</button>`;
function title() {
  const has = SaveManager.has();
  app.innerHTML = `<main class="title-screen"><div class="moon"></div><div class="tower"><i></i><i></i><i></i></div><div class="fog"></div><section class="title-card"><p class="eyebrow">THE TOWER IS WAITING</p><h1><span>100</span> FLOORS</h1><p class="subtitle">A GOTHIC TURN-BASED DUNGEON RPG</p><nav>${btn("CONTINUE", "continue", !has)}${btn("NEW GAME", "new")}${btn("LOAD GAME", "loadmenu")}${btn("SETTINGS", "settings")}${btn("ARCHIVES", "archives")}${btn("CREDITS", "credits")}</nav><small>v0.1 · THE FORGOTTEN CELLARS</small></section></main>`;
}
function shell(content: string) {
  const p = state!.character;
  app.innerHTML = `<main class="game" style="--scale:${state!.settings.uiScale}"><header><b>100 <i>FLOORS</i></b><span>KAEL · LV ${p.level}</span><span>HP ${p.hp}/${p.stats.maxHp}</span><span>MP ${p.mp}/${p.stats.maxMp}</span><span>JP ${p.jp}</span><span>${p.gold} G</span></header>${content}<footer>${btn("TOWN", "town")}${btn("TOWER", "tower")}${btn("INVENTORY", "inventory")}${btn("ABILITIES", "abilities")}${btn("BESTIARY", "bestiary")}${btn("SAVE", "save")}</footer></main>`;
}
function render() {
  if (!state) return title();
  if (state.screen === "opening") {
    shell(
      `<section class="opening"><p>The Tower has stood longer than the kingdom.</p><p>Many entered. None returned from the upper floors.</p><p>You arrive at <strong>BLACKSTONE VILLAGE</strong> with a rusted sword and one question.</p><h2>WHAT IS ON FLOOR 100?</h2>${btn("ENTER BLACKSTONE", "town")}</section>`,
    );
    return;
  }
  if (state.screen === "town") {
    shell(
      `<section class="scene town"><div><p class="eyebrow">THE SETTLEMENT BENEATH THE TOWER</p><h2>BLACKSTONE VILLAGE</h2><p>${state.town.level ? "More lamps burn since the Executioner fell. A strange scholar has arrived." : "A handful of roofs huddle beneath the impossible black tower."}</p></div><div class="locations">${place("THE CROOKED INN", "Rest · Restore · Save", "rest")}${place("OLD BRAM'S SMITHY", "Weapons · Armor · Upgrades", "shop")}${place("CHAPEL OF ASH", "Healing · Holy Arts", "chapel")}${place("TRAINING HALL", "Spend JP · Disciplines", "abilities")}${place("ITEM SHOP", "Potions · Supplies", "itemshop")}${state.town.level ? place("RELIC SCHOLAR", "Relic lore · Curse study", "relics") : ""}${place("THE BLACK TOWER", `Enter at Floor ${state.checkpoint || 1}`, "tower")}</div></section>`,
    );
    return;
  }
  if (state.screen === "tower") {
    renderTower();
    return;
  }
  if (state.screen === "battle") {
    renderBattle();
    return;
  }
  if (state.screen === "inventory") {
    renderInventory();
    return;
  }
  if (state.screen === "abilities") {
    renderAbilities();
    return;
  }
  if (state.screen === "bestiary") {
    renderBestiary();
    return;
  }
  if (state.screen === "shop" || state.screen === "itemshop") {
    renderShop();
    return;
  }
  if (state.screen === "save") {
    renderSave();
    return;
  }
  if (state.screen === "settings") {
    renderSettings();
    return;
  }
  shell(
    `<section class="panel"><h2>${esc(state.screen.toUpperCase())}</h2><p>Records from the Forgotten Cellars will appear here as they are uncovered.</p>${btn("BACK", "town")}</section>`,
  );
}
const place = (a: string, b: string, c: string) =>
  `<button class="place" data-act="${c}"><b>${a}</b><small>${b}</small></button>`;
function renderTower() {
  const f = state!.floor;
  const isEvent = state!.room === 1;
  const isTreasure = state!.room === 2;
  shell(
    `<section class="scene cellar"><div class="floorhead"><p>THE FORGOTTEN CELLARS</p><h2>FLOOR ${f}</h2><p>${FLOOR_TEXT[f - 1]}</p></div><div class="map"><button class="node done">ENTRY</button><i></i><button class="node ${state!.room === 0 ? "current" : "done"}">${f === 10 ? "OMEN" : "PASSAGE"}</button><i></i><button class="node ${state!.room === 1 ? "current" : ""}">${f === 7 ? "ELITE" : f === 10 ? "BOSS" : "UNKNOWN"}</button><i></i><button class="node ${state!.room === 2 ? "current" : ""}">STAIRS</button></div><article class="room-card">${state!.room === 0 ? `<h3>A fork in the wet stone</h3><p>Chains disappear into the dark. Choose what to investigate.</p>${btn(f === 7 ? "FACE THE CHAINED EXECUTIONER" : f === 10 ? "OPEN THE FINAL CELL" : "SEEK THE MONSTER", "fight")}${btn("INVESTIGATE SIDE ROOM", "event")}${btn("RETURN TO VILLAGE", "return")}` : isEvent ? eventMarkup() : isTreasure ? `<h3>FLOOR CLEARED</h3><p>The stair climbs toward a colder darkness.</p>${f < 10 ? btn(`ASCEND TO FLOOR ${f + 1}`, "ascend") : btn("RETURN TO BLACKSTONE", "return")}` : ""}</article></section>`,
  );
}
function eventMarkup() {
  const e = EVENTS[(state!.floor - 1) % EVENTS.length];
  return `<h3>${e[0]}</h3><p>Choices are remembered.</p>${btn(e[1], "choiceA")}${btn(e[2], "choiceB")}${btn("SEEK THE MAIN PATH", "fight")}`;
}
function startBattle() {
  const e =
    state!.floor === 7
      ? structuredClone(enemyForFloor(7))
      : enemyForFloor(state!.floor);
  if (state!.floor === 7) {
    Object.assign(e, {
      id: "elite",
      name: "The Chained Executioner",
      hp: 260,
      maxHp: 260,
      str: 25,
      def: 19,
      xp: 155,
      jp: 30,
      gold: 110,
      elite: true,
      drops: [{ id: "nightfang", chance: 1 }],
    });
  }
  state!.battle = {
    enemy: e,
    guarding: false,
    countering: false,
    enemyWeakTurns: 0,
    enemyBurnTurns: 0,
    turn: 1,
    log: [`${e.name} emerges from the dark.`],
  };
  state!.bestiary[e.id] ??= { seen: 0, kills: 0 };
  state!.bestiary[e.id].seen++;
  state!.screen = "battle";
  render();
}
function renderBattle() {
  const b = state!.battle!,
    p = state!.character,
    e = b.enemy;
  const skills = p.active
    .map((id) => ABILITIES.find((a) => a.id === id))
    .filter(Boolean);
  shell(
    `<section class="battle"><div class="turn-order">TURN ${b.turn} · KAEL → ${e.name}</div><div class="combatants"><div class="fighter kael"><div class="sprite hero">⚔</div><h3>KAEL</h3><meter max="${p.stats.maxHp}" value="${p.hp}"></meter><small>${p.hp} HP</small></div><div class="versus">VS</div><div class="fighter enemy ${e.boss ? "boss" : ""}"><div class="sprite monster">${e.boss ? "☠" : e.elite ? "⛓" : "◆"}</div><h3>${e.name}</h3><meter max="${e.maxHp}" value="${e.hp}"></meter><small>${e.hp} HP</small></div></div><div class="battle-ui"><div class="log">${b.log
      .slice(-4)
      .map((x) => `<p>${x}</p>`)
      .join(
        "",
      )}</div><div class="commands">${btn("ATTACK", "attack")}${btn("SKILLS", "skillmenu")}${btn("MAGIC", "magicmenu")}${btn("ITEM", "usepotion", !p.inventory.some((i) => i.id === "potion"))}${btn("GUARD", "guard")}${btn("ESCAPE", "escape", !!e.boss)}</div>${(state as any).submenu ? `<div class="submenu">${skills.map((x) => btn(`${x!.name} · ${x!.mp} MP`, `cast:${x!.id}`, p.mp < x!.mp)).join("")}${btn("BACK", "closesub")}</div>` : ""}</div></section>`,
  );
}
function playerHit(kind = "attack") {
  const b = state!.battle!,
    p = state!.character,
    e = b.enemy;
  const stun = p.statuses.find((s) => s.type === "stun");
  if (stun) {
    p.statuses = p.statuses.filter((s) => s !== stun);
    b.log.push("Kael is stunned and loses the turn.");
    enemyTurn();
    return;
  }
  let element: Element = "physical",
    power = attackOf(p),
    cost = 0,
    label = "Attack";
  if (p.statuses.some((s) => s.type === "weakness")) power *= 0.75;
  if (kind === "fire") {
    element = "fire";
    power = p.stats.mag * 2.2;
    cost = 5;
    label = "Fire";
    b.enemyBurnTurns = 3;
  }
  if (kind === "fire2") {
    element = "fire";
    power = p.stats.mag * 3.4;
    cost = 9;
    label = "Fire II";
    b.enemyBurnTurns = 4;
  }
  if (kind === "holy") {
    element = "holy";
    power = p.stats.mag * 2.5;
    cost = 10;
    label = "Holy";
  }
  if (kind === "power") {
    power *= 1.5;
    cost = 3;
    label = "Power Strike";
  }
  if (kind === "double") {
    power *= 1.65;
    cost = 5;
    label = "Double Slash";
  }
  if (kind === "burnblade") {
    element = "fire";
    power *= 1.3;
    cost = 6;
    label = "Burning Blade";
    b.enemyBurnTurns = 3;
  }
  if (kind === "armor") {
    power *= 0.8;
    cost = 6;
    label = "Armor Break";
    b.enemyWeakTurns = 3;
  }
  if (kind === "counter") {
    b.countering = true;
    b.log.push("Kael prepares to counter the next attack.");
    enemyTurn();
    return;
  }
  if (kind === "cure") {
    cost = 4;
    p.mp -= cost;
    p.statuses = [];
    b.log.push("Cure removes all harmful statuses.");
    enemyTurn();
    return;
  }
  if (kind === "heal") {
    cost = 5;
    p.mp -= cost;
    const penalty = p.equipment.relic === "bloodstone" ? 0.7 : 1;
    const h = Math.floor((p.stats.mag * 3 + 18) * penalty);
    p.hp = Math.min(p.stats.maxHp, p.hp + h);
    b.log.push(`Heal restores ${h} HP.`);
    enemyTurn();
    return;
  }
  if (kind === "drain") {
    element = "dark";
    power = p.stats.mag * 2.4;
    cost = 8;
    label = "Drain";
  }
  if (kind === "blood") {
    element = "dark";
    power = attackOf(p) * 2;
    const sacrifice = Math.max(1, Math.floor(p.stats.maxHp * 0.12));
    p.hp = Math.max(1, p.hp - sacrifice);
    label = `Blood Blade (-${sacrifice} HP)`;
  }
  p.mp -= cost;
  const crit =
    rng.next() < 0.06 + (p.stats.luck + dexterityOf(p) * 0.15) * 0.006;
  let d = damage(
    power,
    e.def + (b.enemyWeakTurns > 0 ? -Math.ceil(e.def * 0.35) : 0),
    rng,
    element,
    e.weak,
    e.resist,
  );
  if (crit) {
    d = Math.floor(d * 1.7);
    if (p.equipment.weapon === "nightfang")
      p.hp = Math.min(p.stats.maxHp, p.hp + 3);
  }
  e.hp = Math.max(0, e.hp - d);
  if (kind === "drain")
    p.hp = Math.min(p.stats.maxHp, p.hp + Math.floor(d * 0.5));
  b.log.push(
    `${label} deals ${d}${crit ? " CRITICAL" : ""}${element === e.weak ? " — WEAKNESS!" : ""}.`,
  );
  if (e.hp <= 0) {
    victory();
    return;
  }
  enemyTurn();
}
function enemyTurn() {
  const b = state!.battle!,
    p = state!.character,
    e = b.enemy;
  if (b.enemyBurnTurns > 0) {
    const burn = Math.max(3, Math.floor(e.maxHp * 0.04));
    e.hp = Math.max(0, e.hp - burn);
    b.enemyBurnTurns--;
    b.log.push(`Burn deals ${burn} to ${e.name}.`);
    if (e.hp <= 0) {
      victory();
      return;
    }
  }
  if (
    e.status &&
    rng.next() < 0.28 &&
    !p.statuses.some((x) => x.type === e.status)
  ) {
    p.statuses.push({ type: e.status, turns: 3 });
    b.log.push(`${e.name} inflicts ${e.status.toUpperCase()}!`);
  }
  for (const s of p.statuses) {
    if (["poison", "burn", "bleed"].includes(s.type)) {
      const tick = Math.max(3, Math.floor(p.stats.maxHp * 0.06));
      p.hp = Math.max(0, p.hp - tick);
      b.log.push(`${s.type} deals ${tick} damage.`);
    }
    if (s.type === "regen") {
      const heal = Math.max(3, Math.floor(p.stats.maxHp * 0.05));
      p.hp = Math.min(p.stats.maxHp, p.hp + heal);
      b.log.push(`Regen restores ${heal} HP.`);
    }
    s.turns--;
  }
  p.statuses = p.statuses.filter((s) => s.turns > 0);
  const weakened = p.statuses.some((s) => s.type === "weakness");
  const d = damage(
    e.str,
    defenseOf(p),
    rng,
    "physical",
    undefined,
    undefined,
    b.guarding,
  );
  p.hp = Math.max(0, p.hp - d);
  b.log.push(`${e.name} attacks for ${d}.`);
  if (b.countering && p.hp > 0) {
    const counter = damage(attackOf(p), e.def, rng);
    e.hp = Math.max(0, e.hp - counter);
    b.log.push(`Counter deals ${counter}.`);
    if (e.hp <= 0) {
      victory();
      return;
    }
  }
  if (weakened) b.log.push("Weakness lowers Kael’s next attack.");
  b.guarding = false;
  b.countering = false;
  b.enemyWeakTurns = Math.max(0, b.enemyWeakTurns - 1);
  b.turn++;
  if (p.hp <= 0) {
    const lost = Math.min(p.gold, Math.floor(p.gold * 0.1));
    p.gold -= lost;
    p.hp = p.stats.maxHp;
    p.mp = p.stats.maxMp;
    p.statuses = [];
    state!.inTower = false;
    state!.screen = "town";
    state!.battle = undefined;
    state!.notice = `Defeated. Lost ${lost} gold.`;
    SaveManager.save(state!);
  }
  render();
}
function victory() {
  const b = state!.battle!;
  state!.bestiary[b.enemy.id].kills++;
  const rewardEnemy = rewardEnemyForBattle(state!, b.enemy);
  const found = gainRewards(state!, rewardEnemy, rng);
  let unique = "";
  if (b.enemy.boss && !state!.bossRewardClaimed) {
    state!.bossRewardClaimed = true;
    state!.checkpoint = 10;
    state!.town.level = 1;
    state!.town.unlocks = ["Relic Scholar", "Forbidden Arts"];
    state!.eventFlags.executionerDefeated = true;
    unique = "Floor 10 checkpoint unlocked. Relic Scholar has arrived.";
  }
  state!.battle = undefined;
  state!.screen = "tower";
  state!.room = 2;
  state!.highestFloor = Math.max(state!.highestFloor, state!.floor);
  state!.notice = `VICTORY · XP +${b.enemy.xp} · JP +${b.enemy.jp} · GOLD +${b.enemy.gold}${found.length ? ` · FOUND: ${found.join(", ")}` : ""}. ${unique}`;
  SaveManager.save(state!);
  render();
}
function renderInventory() {
  const p = state!.character;
  shell(
    `<section class="panel"><p class="eyebrow">EQUIPMENT & LOOT</p><h2>INVENTORY</h2><div class="equipment">${Object.entries(
      p.equipment,
    )
      .map(
        ([s, id]) =>
          `<div><small>${s}</small><b>${id ? ITEMS[id].name : "—"}</b></div>`,
      )
      .join(
        "",
      )}</div><div class="itemlist">${p.inventory.map((i, n) => `<article class="rarity-${i.rarity.toLowerCase()}"><div><b>${i.name}</b><small>${i.rarity} ${i.slot ? "· " + i.slot : ""}</small><p>${i.description}</p></div>${i.slot ? btn(p.equipment[i.slot] === i.id ? "EQUIPPED" : "EQUIP", `equip:${i.id}`, p.equipment[i.slot] === i.id) : i.id === "potion" ? btn("USE", "potion:field") : ""}</article>`).join("")}</div></section>`,
  );
}
function renderAbilities() {
  const p = state!.character;
  shell(
    `<section class="panel"><p class="eyebrow">JP ${p.jp} · 4 ACTIVE SLOTS</p><h2>DISCIPLINES</h2><div class="abilities">${ABILITIES.filter(
      (a) => !a.hidden || state!.town.level,
    )
      .map(
        (a) =>
          `<article><div><small>${a.tree}</small><b>${a.name}</b><p>${a.text}</p></div>${p.learned.includes(a.id) ? btn(p.active.includes(a.id) ? "SLOTTED" : "SLOT", `slot:${a.id}`, p.active.includes(a.id)) : btn(`LEARN · ${a.cost} JP`, `learn:${a.id}`, p.jp < a.cost)}</article>`,
      )
      .join("")}</div></section>`,
  );
}
function renderBestiary() {
  const entries = Object.entries(state!.bestiary);
  shell(
    `<section class="panel"><p class="eyebrow">KNOWLEDGE CHANGES THE HUNT</p><h2>BESTIARY</h2><div class="itemlist">${
      entries.length
        ? entries
            .map(([id, v]) => {
              const e = enemyForFloor(
                Math.min(
                  10,
                  Math.max(
                    1,
                    [
                      "rat",
                      "bone",
                      "slime",
                      "bat",
                      "wraith",
                      "knight",
                      "acolyte",
                      "elite",
                      "boss",
                    ].indexOf(id) + 1,
                  ),
                ),
              );
              const rank =
                v.kills >= 5
                  ? "MASTERED"
                  : v.kills >= 3
                    ? "STUDIED"
                    : v.seen >= 1
                      ? "OBSERVED"
                      : "UNKNOWN";
              return `<article><div><small>${rank} · ${v.kills} KILLS</small><b>${id === "elite" ? "The Chained Executioner" : id === "boss" ? "The Executioner" : e.name}</b><p>${v.seen > 1 ? `Weak: ${e.weak || "none"} · Resist: ${e.resist || "none"}` : "Fight again to reveal affinities."}</p></div></article>`;
            })
            .join("")
        : "<p>No creatures observed.</p>"
    }</div></section>`,
  );
}
function renderShop() {
  const p = state!.character;
  const stock =
    state!.screen === "itemshop" ? ["potion"] : ["helm", "nightfang"];
  shell(
    `<section class="panel"><p class="eyebrow">GOLD ${p.gold}</p><h2>${state!.screen === "itemshop" ? "ITEM SHOP" : "OLD BRAM'S SMITHY"}</h2><div class="itemlist">${stock
      .map((id) => {
        const i = ITEMS[id];
        return `<article><div><b>${i.name}</b><small>${i.rarity} · ${i.price} G</small><p>${i.description}</p></div>${btn("BUY", `buy:${id}`, p.gold < i.price)}</article>`;
      })
      .join("")}</div></section>`,
  );
}
function renderSave() {
  shell(
    `<section class="panel"><h2>SAVE / LOAD</h2><p>Autosave updates after battles, floor progress, town return, and major unlocks.</p><div class="savegrid">${[1, 2, 3].map((n) => `<article><b>SLOT ${n}</b>${btn("SAVE", `saveslot:${n}`)}${btn("LOAD", `loadslot:${n}`, !localStorage.getItem(`100-floors-slot-${n}`))}</article>`).join("")}</div></section>`,
  );
}
function renderSettings() {
  const x = state?.settings ?? freshGame().settings;
  shell(
    `<section class="panel"><h2>SETTINGS</h2><label>MASTER VOLUME <input data-setting="master" type="range" min="0" max="1" step=".1" value="${x.master}"></label><label>UI SCALE <input data-setting="uiScale" type="range" min=".8" max="1.25" step=".05" value="${x.uiScale}"></label><label><input data-setting="reducedMotion" type="checkbox" ${x.reducedMotion ? "checked" : ""}> REDUCED MOTION</label><label><input data-setting="shake" type="checkbox" ${x.shake ? "checked" : ""}> SCREEN SHAKE</label><label><input data-setting="damageNumbers" type="checkbox" ${x.damageNumbers ? "checked" : ""}> DAMAGE NUMBERS</label></section>`,
  );
}
function notify() {
  if (!state?.notice) return;
  const n = document.createElement("div");
  n.className = "notice";
  n.textContent = state.notice;
  document.body.append(n);
  state.notice = undefined;
  setTimeout(() => n.remove(), 4500);
}
app.addEventListener("click", (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>("[data-act]");
  if (!el) return;
  const a = el.dataset.act!;
  try {
    if (a === "new") {
      state = freshGame();
      SaveManager.save(state);
    } else if (a === "continue") {
      state = SaveManager.load()!;
      state.screen = "town";
    } else if (a === "loadmenu") {
      state = SaveManager.load() || freshGame();
      state.screen = "save";
    } else if (a === "credits") {
      state = freshGame();
      state.screen = "credits";
    } else if (a === "archives") {
      state = SaveManager.load() || freshGame();
      state.screen = "bestiary";
    } else if (a === "settings") {
      state = state || freshGame();
      state.screen = "settings";
    } else if (a === "town" || a === "return") {
      state!.inTower = false;
      state!.screen = "town";
      state!.battle = undefined;
      state!.character.hp = Math.max(1, state!.character.hp);
      SaveManager.save(state!);
    } else if (a === "tower") {
      state!.inTower = true;
      state!.floor = state!.checkpoint || Math.min(state!.highestFloor, 10);
      state!.room =
        state!.checkpoint === 10 && state!.bossRewardClaimed ? 2 : 0;
      state!.screen = "tower";
    } else if (a === "fight") startBattle();
    else if (a === "event") {
      state!.room = 1;
    } else if (a.startsWith("choice")) {
      const eventKey = `floor${state!.floor}-resolved`;
      if (state!.eventFlags[eventKey]) return;
      state!.eventFlags[eventKey] = true;
      state!.eventFlags[`floor${state!.floor}-${a}`] = true;
      state!.notice =
        a === "choiceA"
          ? "Your mercy is remembered. HP restored."
          : "The Tower remembers this choice.";
      state!.character.hp = Math.min(
        state!.character.stats.maxHp,
        state!.character.hp + 18,
      );
      state!.room = 0;
      SaveManager.save(state!);
    } else if (a === "ascend") {
      state!.floor++;
      state!.room = 0;
      state!.highestFloor = Math.max(state!.highestFloor, state!.floor);
      SaveManager.save(state!);
    } else if (a === "attack") {
      playerHit();
      return;
    } else if (a === "guard") {
      state!.battle!.guarding = true;
      state!.battle!.log.push("Kael guards. Incoming damage halved.");
      enemyTurn();
      return;
    } else if (a === "escape") {
      const ok =
        rng.next() <
        0.55 +
          (dexterityOf(state!.character) - state!.battle!.enemy.dex) * 0.025;
      if (ok) {
        state!.battle = undefined;
        state!.screen = "tower";
        state!.notice = "Escaped.";
      } else {
        state!.battle!.log.push("Escape failed.");
        enemyTurn();
        return;
      }
    } else if (a === "skillmenu" || a === "magicmenu") {
      (state as any).submenu = true;
    } else if (a === "closesub") {
      delete (state as any).submenu;
    } else if (a.startsWith("cast:")) {
      delete (state as any).submenu;
      playerHit(a.split(":")[1]);
      return;
    } else if (a === "usepotion" || a === "potion:field") {
      const i = state!.character.inventory.findIndex((x) => x.id === "potion");
      if (i >= 0) {
        state!.character.inventory.splice(i, 1);
        state!.character.hp = Math.min(
          state!.character.stats.maxHp,
          state!.character.hp + 45,
        );
        if (state!.battle) enemyTurn();
        return;
      }
    } else if (a === "rest") {
      state!.character.hp = state!.character.stats.maxHp;
      state!.character.mp = state!.character.stats.maxMp;
      state!.notice = "Rested. Game saved.";
      SaveManager.save(state!);
    } else if (
      [
        "inventory",
        "abilities",
        "bestiary",
        "save",
        "shop",
        "itemshop",
        "relics",
        "chapel",
      ].includes(a)
    ) {
      state!.screen = a;
    } else if (a.startsWith("equip:")) {
      equip(state!.character, a.split(":")[1]);
      SaveManager.save(state!);
    } else if (a.startsWith("buy:")) {
      const i = ITEMS[a.split(":")[1]];
      state!.character.gold -= i.price;
      state!.character.inventory.push({ ...i });
      state!.notice = `Purchased ${i.name}.`;
    } else if (a.startsWith("learn:")) {
      const id = a.split(":")[1],
        x = ABILITIES.find((x) => x.id === id)!;
      state!.character.jp -= x.cost;
      state!.character.learned.push(id);
      if (state!.character.active.length < 4) state!.character.active.push(id);
      SaveManager.save(state!);
    } else if (a.startsWith("slot:")) {
      if (state!.character.active.length < 4)
        state!.character.active.push(a.split(":")[1]);
    } else if (a.startsWith("saveslot:")) {
      SaveManager.manual(state!, +a.split(":")[1]);
      state!.notice = "Manual save complete.";
    } else if (a.startsWith("loadslot:")) {
      state = SaveManager.loadSlot(+a.split(":")[1])!;
    }
    render();
    notify();
  } catch (err) {
    alert(
      `Save recovery: ${err instanceof Error ? err.message : "Unknown error"}. Your data was not overwritten.`,
    );
  }
});
app.addEventListener("change", (e) => {
  const x = e.target as HTMLInputElement;
  if (!x.dataset.setting || !state) return;
  (state.settings as any)[x.dataset.setting] =
    x.type === "checkbox" ? x.checked : +x.value;
  SaveManager.save(state);
  render();
});
title();
