import "./style.css";
import { audio } from "./audio";
import { ABILITIES, ENEMIES, EVENTS, ITEMS } from "./data";
import {
  attackOf,
  addItem,
  damage,
  defenseOf,
  dexterityOf,
  enemyForFloor,
  equip,
  escapeBattle,
  freshGame,
  RNG,
  SaveManager,
  settleBattleVictory,
  returnAfterDefeat,
} from "./core";
import type { Element, GameState } from "./types";
import {
  canEnterFloor,
  clearRoom,
  completeSelectedFloor,
  discoverRoom,
  ensureFloorState,
  enterFloor,
  explorationPercent,
  floorById,
  FLOORS,
} from "./tower";
const app = document.querySelector<HTMLDivElement>("#app")!;
let state: GameState | undefined;
let rng = new RNG();
const esc = (s: string) =>
  s.replace(
    /[&<>\"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!,
  );
const btn = (label: string, act: string, disabled = false) =>
  `<button data-act="${act}" ${disabled ? "disabled" : ""}>${label}</button>`;
function title() {
  const has = SaveManager.has();
  app.innerHTML = `<main class="title-screen"><div class="moon"></div><div class="tower"><i></i><i></i><i></i></div><div class="fog"></div><section class="title-card"><p class="eyebrow">THE TOWER IS WAITING</p><h1><span>100</span> FLOORS</h1><p class="subtitle">A GOTHIC TURN-BASED DUNGEON RPG</p><nav>${btn("CONTINUE", "continue", !has)}${btn("NEW GAME", "new")}${btn("LOAD GAME", "loadmenu")}${btn("SETTINGS", "settings")}${btn("ARCHIVES", "archives")}${btn("CREDITS", "credits")}</nav><small>v0.2 · THE LIVING TOWER</small></section></main>`;
}
function shell(content: string) {
  const p = state!.character;
  const footer =
    state!.screen === "battle"
      ? ""
      : `<footer>${btn("TOWN", "town")}${btn("TOWER", "tower-record")}${btn("INVENTORY", "inventory")}${btn("ABILITIES", "abilities")}${btn("BESTIARY", "bestiary")}${btn("SAVE", "save")}</footer>`;
  app.innerHTML = `<main class="game" style="--scale:${state!.settings.uiScale}"><header><b>100 <i>FLOORS</i></b><span>KAEL · LV ${p.level}</span><span>HP ${p.hp}/${p.stats.maxHp}</span><span>MP ${p.mp}/${p.stats.maxMp}</span><span>JP ${p.jp}</span><span>${p.gold} G</span></header>${content}${footer}</main>`;
}
function render() {
  if (!state) return title();
  const scene =
    state.screen === "battle"
      ? state.battle?.enemy.boss
        ? "boss"
        : "battle"
      : state.screen === "town"
        ? "town"
        : state.screen === "tower"
          ? "tower"
          : "title";
  audio.setScene(scene, state.settings.music, state.settings.master);
  if (state.screen === "opening") {
    shell(
      `<section class="opening"><p>The Tower has stood longer than the kingdom.</p><p>Many entered. None returned from the upper floors.</p><p>You arrive at <strong>BLACKSTONE VILLAGE</strong> with a rusted sword and one question.</p><h2>WHAT IS ON FLOOR 100?</h2>${btn("ENTER BLACKSTONE", "town")}</section>`,
    );
    return;
  }
  if (state.screen === "town") {
    shell(
      `<section class="scene town"><div><p class="eyebrow">THE SETTLEMENT BENEATH THE TOWER</p><h2>BLACKSTONE VILLAGE</h2><p>${state.town.level ? "More lamps burn since the Executioner fell. A strange scholar has arrived." : "A handful of roofs huddle beneath the impossible black tower."}</p></div><div class="locations">${place("THE CROOKED INN", "Rest · Restore · Save", "rest")}${place("OLD BRAM'S SMITHY", "Weapons · Armor · Upgrades", "shop")}${place("CHAPEL OF ASH", "Healing · Holy Arts", "chapel")}${place("TRAINING HALL", "Spend JP · Disciplines", "abilities")}${place("ITEM SHOP", "Potions · Supplies", "itemshop")}${place("THE WATCHFIRE", "Rumors · Changing conversations", "story")}${state.town.level ? place("RELIC SCHOLAR", "Relic lore · Curse study", "relics") : ""}${place("TOWER RECORD", `Continue Floor ${state.currentAscentFloor} · Replay cleared floors`, "tower-record")}</div></section>`,
    );
    return;
  }
  if (state.screen === "tower") {
    renderTower();
    return;
  }
  if (state.screen === "tower-record") {
    renderTowerRecord();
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
  if (state.screen === "story") {
    shell(
      `<section class="panel"><p class="eyebrow">THE WATCHFIRE</p><h2>${state.town.level ? "THE EMPTY STAIR" : "RUMORS OF THE TOWER"}</h2><p>${state.town.level ? "Old Bram stares toward the summit. “My grandfather swore the hundredth floor was built before the first. If that is true, we are not climbing toward something. We are climbing back to it.”" : "A widow warms her hands. “They say God waits above.” The innkeeper spits into the fire. “Then why does Heaven need chains?”"}</p><p>${state.eventFlags["floor1-choiceA"] ? "The wounded knight you aided sits silently nearby. He has followed you home." : ""}</p>${btn("BACK TO VILLAGE", "town")}</section>`,
    );
    return;
  }
  if (state.screen === "chapel") {
    shell(
      `<section class="panel"><p class="eyebrow">CHAPEL OF ASH</p><h2>SISTER ELARA</h2><p>“Holy light does not banish the Tower’s dark. It reveals what the dark was hiding.”</p>${btn("RESTORE HP / REMOVE STATUS", "chapelheal")}${btn("STUDY HOLY ARTS", "abilities")}</section>`,
    );
    return;
  }
  if (state.screen === "relics") {
    shell(
      `<section class="panel"><p class="eyebrow">RELIC SCHOLAR</p><h2>THE BLOODSTONE</h2><p>“A relic is not an object. It is an agreement. Read every curse before you accept its gift.”</p>${btn("VIEW RELICS", "inventory")}${btn("BACK", "town")}</section>`,
    );
    return;
  }
  shell(
    `<section class="panel"><h2>${esc(state.screen.toUpperCase())}</h2><p>Records from the Forgotten Cellars will appear here as they are uncovered.</p>${btn("BACK", "town")}</section>`,
  );
}
const place = (a: string, b: string, c: string) =>
  `<button class="place" data-act="${c}"><b>${a}</b><small>${b}</small></button>`;
function renderTower() {
  const def = floorById(state!.selectedFloor),
    ex = ensureFloorState(state!, def.id);
  const room =
    def.rooms.find((candidate) => candidate.id === state!.currentRoomId) ??
    def.rooms[0];
  const visible = new Set([
    ...ex.discoveredRooms,
    ...def.rooms
      .filter(
        (candidate) =>
          candidate.connections.some((id) => ex.discoveredRooms.includes(id)) &&
          !candidate.secret,
      )
      .map((candidate) => candidate.id),
  ]);
  const map = def.rooms
    .map((candidate) => {
      const known =
          visible.has(candidate.id) ||
          ex.discoveredSecrets.includes(candidate.id),
        discovered = ex.discoveredRooms.includes(candidate.id),
        cleared = state!.runClearedRooms.includes(candidate.id);
      return `<button data-act="${known ? `move:${candidate.id}` : ""}" class="dungeon-node ${candidate.id === room.id ? "current" : ""} ${cleared ? "cleared" : ""} ${discovered ? "discovered" : ""}" style="--x:${candidate.x};--y:${candidate.y}" ${known ? "" : "disabled"} aria-label="${known ? candidate.name : "Undiscovered room"}"><b>${known ? roomIcon(candidate.type) : "?"}</b><small>${known ? candidate.name : "UNKNOWN"}</small></button>`;
    })
    .join("");
  const exits = room.connections
    .map((id) => {
      const target = def.rooms.find((candidate) => candidate.id === id)!;
      const known = ex.discoveredRooms.includes(id) || !target.secret;
      return btn(
        known ? `GO: ${target.name}` : "INSPECT SUSPICIOUS WALL",
        `move:${id}`,
      );
    })
    .join("");
  const region = def.region.toLowerCase().replace(/[^a-z]+/g, "-");
  shell(
    `<section class="dungeon scene-${region} ${state!.transitioningTo ? "traveling" : ""}"><header class="floorhead"><p>${def.region} · ${state!.towerMode.toUpperCase()}</p><h2>FLOOR ${def.id}: ${def.name}</h2><p>${explorationPercent(state!, def.id)}% EXPLORED · ${ex.discoveredSecrets.length}/${def.secretsTotal} SECRETS · ${ex.discoveredRooms.length}/${def.rooms.length} ROOMS</p></header><div class="dungeon-layout"><aside class="dungeon-map" aria-label="Floor ${def.id} map">${map}</aside><section class="room-scene room-${room.type}"><div class="scene-layer arches"></div><div class="scene-layer ambient"></div><div class="explorer atlas row-0 ${room.type === "treasure" ? "pose-chest" : ["lore", "shrine", "trap"].includes(room.type) ? "pose-inspect" : room.type === "stairs" ? "pose-door" : ""}" role="img" aria-label="Kael exploring ${room.name}"></div><div class="room-copy"><small>${roomIcon(room.type)} ${room.type.toUpperCase()}</small><h3>${room.name}</h3>${roomContent(room, ex)}<nav class="door-list">${exits}</nav>${btn("RETREAT TO BLACKSTONE", "return")}</div></section></div></section>`,
  );
}
function renderTowerRecord() {
  const quick = Math.min(10, state!.currentAscentFloor);
  shell(
    `<section class="panel tower-record"><p class="eyebrow">BLACKSTONE ARCHIVE</p><h2>TOWER RECORD</h2>${btn(`CONTINUE ASCENT · FLOOR ${quick}`, "enter-ascent")}<div class="floor-cards">${FLOORS.map(
      (def) => {
        const record = state!.floorRecords[def.id],
          available = canEnterFloor(state!, def.id),
          pct = explorationPercent(state!, def.id);
        return `<article class="${available ? "available" : "locked"}"><small>FLOOR ${def.id} · ${def.region}</small><b>${def.name}</b><p>${record.cleared ? `CLEARED ×${record.timesCleared} · ${pct}% · ${record.secretsFound}/${record.totalSecrets} SECRETS` : available ? "CURRENT ASCENT" : "LOCKED"}</p>${record.cleared ? btn(def.id === 10 ? "BOSS REMATCH" : "REPLAY", `replay:${def.id}`) : available && def.id === quick ? btn("ENTER", `ascent:${def.id}`) : ""}</article>`;
      },
    ).join("")}</div>${btn("BACK TO VILLAGE", "town")}</section>`,
  );
}
function roomIcon(type: string) {
  return (
    (
      {
        entry: "◆",
        combat: "⚔",
        treasure: "▣",
        event: "!",
        shrine: "✦",
        campfire: "♨",
        lore: "▤",
        trap: "▲",
        npc: "●",
        locked: "⌑",
        elite: "♜",
        boss: "☠",
        stairs: "↑",
      } as Record<string, string>
    )[type] ?? "?"
  );
}
function roomContent(
  room: ReturnType<typeof floorById>["rooms"][number],
  ex: GameState["floorExploration"][number],
) {
  const cleared = state!.runClearedRooms.includes(room.id),
    opened = ex.openedTreasures.includes(room.id);
  if (["combat", "elite", "boss"].includes(room.type))
    return cleared
      ? "<p>The enemy is defeated. Only old blood remains.</p>"
      : `<p>${room.type === "boss" ? "The Executioner waits beneath the impossible stair." : "Something moves beyond the torchlight."}</p>${btn(room.type === "boss" && state!.floorRecords[10].cleared ? "BEGIN BOSS REMATCH" : "ENTER COMBAT", "room-fight")}`;
  if (room.type === "treasure")
    return opened
      ? "<p>The chest stands open and empty.</p>"
      : `<p>Iron bands hold a dust-covered chest shut.</p>${btn("OPEN CHEST", "open-chest")}`;
  if (room.type === "event") {
    const event = EVENTS[(state!.selectedFloor - 1) % EVENTS.length],
      resolved =
        state!.eventFlags[`floor${state!.selectedFloor}-${room.id}-resolved`];
    return resolved
      ? "<p>The consequences of your choice linger here.</p>"
      : `<p>${event[0]}</p>${btn(event[1], "room-choiceA")}${btn(event[2], "room-choiceB")}`;
  }
  if (room.type === "shrine")
    return cleared
      ? "<p>The shrine is quiet.</p>"
      : `<p>A weak light survives in the stone.</p>${btn("PRAY · RESTORE 20% HP/MP", "use-shrine")}`;
  if (room.type === "campfire")
    return cleared
      ? "<p>Only warm ash remains.</p>"
      : `<p>A sheltered ember waits for a traveler.</p>${btn("REST · RESTORE 35% HP/MP", "use-campfire")}`;
  if (room.type === "lore")
    return cleared
      ? "<p>The inscription has been copied into the Tower Record.</p>"
      : `<p>${state!.selectedFloor === 10 ? "THE HUNDREDTH FLOOR WAS BUILT FIRST." : "Names, dates, and warnings have been carved into the wall."}</p>${btn("INSPECT", "inspect-lore")}`;
  if (room.type === "trap")
    return cleared
      ? "<p>The trap has been made safe.</p>"
      : `<p>The floor stones do not sit level.</p>${btn("DISARM CAREFULLY", "disarm-trap")}`;
  if (room.type === "npc")
    return "<p>A blind merchant whispers: “The Tower rearranges memory, not stone.”</p>";
  if (room.type === "stairs") {
    const sealed =
      room.requiresRoomClear &&
      !state!.runClearedRooms.includes(room.requiresRoomClear);
    return `<p>${sealed ? "The way is sealed until the guardian falls." : "The stair is open. You may leave without finding every secret."}</p>${sealed ? "" : btn(state!.towerMode === "replay" ? "COMPLETE REPLAY" : "CLEAR FLOOR", "complete-floor")}`;
  }
  return "<p>Wet stone, old chains, and a path deeper into the Tower.</p>";
}
function startBattle(enemyId?: string) {
  const room = floorById(state!.selectedFloor).rooms.find(
    (candidate) => candidate.id === state!.currentRoomId,
  );
  const id = enemyId ?? room?.enemyId ?? enemyForFloor(state!.selectedFloor).id;
  const e = structuredClone(ENEMIES[id]);
  state!.combatRoomId = state!.currentRoomId;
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
  delete (state as any).submenu;
  render();
}
function renderBattle() {
  const b = state!.battle!,
    p = state!.character,
    e = b.enemy;
  const learned = p.active
    .map((id) => ABILITIES.find((a) => a.id === id))
    .filter((x): x is (typeof ABILITIES)[number] => !!x);
  const submenu = (state as any).submenu as "skills" | "magic" | undefined;
  const shown =
    submenu === "magic"
      ? learned.filter((x) => x.tree !== "Swordsmanship")
      : learned.filter((x) => x.tree === "Swordsmanship");
  const rows: Record<string, number> = {
    rat: 1,
    bone: 2,
    slime: 3,
    bat: 4,
    wraith: 5,
    knight: 6,
    acolyte: 7,
    elite: 8,
    boss: 9,
  };
  const enemyRow = rows[e.id] ?? 1;
  shell(
    `<section class="battle" aria-label="Turn-based battle"><div class="turn-order">TURN ${b.turn} · KAEL → ${e.name}</div><div class="combatants"><div class="fighter kael"><div class="sprite atlas row-0 ${b.turn > 1 ? "animate-attack" : ""}" role="img" aria-label="Kael"></div><h3>KAEL</h3><meter max="${p.stats.maxHp}" value="${p.hp}"></meter><small>${p.hp} HP · ${p.statuses.map((s) => s.type.toUpperCase()).join(" · ")}</small></div><div class="versus">VS</div><div class="fighter enemy ${e.boss ? "boss" : ""}"><div class="sprite atlas row-${enemyRow} ${b.turn > 1 ? "animate-hurt" : ""}" role="img" aria-label="${e.name}"></div><h3>${e.name}</h3><meter max="${e.maxHp}" value="${e.hp}"></meter><small>${e.hp} HP ${b.enemyBurnTurns ? "· BURN" : ""} ${b.enemyWeakTurns ? "· ARMOR BROKEN" : ""}</small></div></div><div class="battle-ui"><div class="log" aria-live="polite">${b.log
      .slice(-4)
      .map((x) => `<p>${x}</p>`)
      .join(
        "",
      )}</div><div class="commands">${btn("ATTACK", "attack")}${btn("SKILLS", "skillmenu")}${btn("MAGIC", "magicmenu")}${btn("ITEM", "usepotion", !p.inventory.some((i) => i.id === "potion"))}${btn("GUARD", "guard")}${btn("ESCAPE", "escape", !!e.boss)}</div>${submenu ? `<div class="submenu">${shown.length ? shown.map((x) => btn(`${x.name} · ${x.mp} MP`, `cast:${x.id}`, p.mp < x.mp)).join("") : "<p>No abilities slotted in this category.</p>"}${btn("BACK", "closesub")}</div>` : ""}</div></section>`,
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
    const lost = returnAfterDefeat(state!);
    state!.notice = `Defeated. Lost ${lost} gold.`;
    SaveManager.save(state!);
  }
  render();
}
function victory() {
  const b = state!.battle!;
  audio.sfx("treasure", state!.settings.sfx, state!.settings.master);
  const { found, firstElite, firstBoss } = settleBattleVictory(
    state!,
    b.enemy,
    rng,
  );
  let unique = "";
  if (firstElite) {
    unique = "Nightfang claimed. Future rematches cannot duplicate it.";
  }
  if (firstBoss) {
    unique = "Floor 10 checkpoint unlocked. Relic Scholar has arrived.";
  }
  state!.battle = undefined;
  state!.screen = "tower";
  state!.combatRoomId = undefined;
  state!.notice = `VICTORY · XP +${b.enemy.xp} · JP +${b.enemy.jp} · GOLD +${b.enemy.gold}${found.length ? ` · FOUND: ${found.join(", ")}` : ""}. ${unique}`;
  SaveManager.save(state!);
  render();
}
function renderInventory() {
  const p = state!.character;
  const equipped = new Set(Object.values(p.equipment).filter(Boolean));
  const score = (id: string | null) =>
    id ? (ITEMS[id].atk ?? 0) + (ITEMS[id].def ?? 0) + (ITEMS[id].dex ?? 0) : 0;
  shell(
    `<section class="panel"><p class="eyebrow">EQUIPMENT & LOOT</p><h2>INVENTORY</h2><div class="inventory-tools">${btn("SORT RARITY", "sort:rarity")}${btn("SORT NAME", "sort:name")}</div><div class="equipment">${Object.entries(
      p.equipment,
    )
      .map(
        ([s, id]) =>
          `<div><small>${s}</small><b>${id ? ITEMS[id].name : "—"}</b>${id ? btn("UNEQUIP", `unequip:${s}`) : ""}</div>`,
      )
      .join(
        "",
      )}</div><div class="itemlist">${p.inventory.map((i) => `<article class="rarity-${i.rarity.toLowerCase()}"><div><small>${i.favorite ? "★ " : ""}${i.locked ? "🔒 " : ""}${i.rarity} ${i.slot ? "· " + i.slot : ""}</small><b>${i.name}${(i.qty ?? 1) > 1 ? ` ×${i.qty}` : ""}</b><p>${i.description}</p>${i.slot ? `<small>POWER ${score(i.id)} · EQUIPPED ${score(p.equipment[i.slot])} · ${score(i.id) - score(p.equipment[i.slot]) >= 0 ? "+" : ""}${score(i.id) - score(p.equipment[i.slot])}</small>` : ""}</div><div class="item-actions">${btn(i.favorite ? "★" : "☆", `favorite:${i.id}`)}${btn(i.locked ? "UNLOCK" : "LOCK", `lock:${i.id}`)}${i.slot ? btn(equipped.has(i.id) ? "EQUIPPED" : "EQUIP", `equip:${i.id}`, equipped.has(i.id)) : i.id === "potion" ? btn("USE", "potion:field") : ""}${i.price && !i.locked && !equipped.has(i.id) ? btn(`SELL ${Math.max(1, Math.floor(i.price / 2))}G`, `sell:${i.id}`) : ""}</div></article>`).join("")}</div></section>`,
  );
}
function renderAbilities() {
  const p = state!.character;
  shell(
    `<section class="panel"><p class="eyebrow">JP ${p.jp} · ${p.active.length}/4 ACTIVE SLOTS</p><h2>DISCIPLINES</h2><div class="abilities">${ABILITIES.filter(
      (a) => !a.hidden || state!.town.level,
    )
      .map(
        (a) =>
          `<article><div><small>${a.tree}</small><b>${a.name}</b><p>${a.text}</p></div>${p.learned.includes(a.id) ? btn(p.active.includes(a.id) ? "UNSLOT" : "SLOT", `slot:${a.id}`, !p.active.includes(a.id) && p.active.length >= 4) : btn(`LEARN · ${a.cost} JP`, `learn:${a.id}`, p.jp < a.cost)}</article>`,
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
              const e = ENEMIES[id] ?? enemyForFloor(1);
              const rank =
                v.kills >= 5
                  ? "MASTERED"
                  : v.kills >= 3
                    ? "STUDIED"
                    : v.seen >= 1
                      ? "OBSERVED"
                      : "UNKNOWN";
              return `<article><div><small>${rank} · ${v.kills} KILLS</small><b>${e.name}</b><p>${v.seen > 1 ? `Weak: ${e.weak || "none"} · Resist: ${e.resist || "none"}` : "Fight again to reveal affinities."}</p></div></article>`;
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
    `<section class="panel"><h2>SETTINGS</h2><label>MASTER VOLUME <input aria-label="Master volume" data-setting="master" type="range" min="0" max="1" step=".1" value="${x.master}"></label><label>MUSIC <input aria-label="Music volume" data-setting="music" type="range" min="0" max="1" step=".1" value="${x.music}"></label><label>SFX <input aria-label="Sound effects volume" data-setting="sfx" type="range" min="0" max="1" step=".1" value="${x.sfx}"></label><label>TEXT SPEED <input aria-label="Text speed" data-setting="textSpeed" type="range" min=".5" max="2" step=".25" value="${x.textSpeed}"></label><label>UI SCALE <input aria-label="UI scale" data-setting="uiScale" type="range" min=".8" max="1.25" step=".05" value="${x.uiScale}"></label><label><input data-setting="reducedMotion" type="checkbox" ${x.reducedMotion ? "checked" : ""}> REDUCED MOTION</label><label><input data-setting="shake" type="checkbox" ${x.shake ? "checked" : ""}> SCREEN SHAKE</label><label><input data-setting="damageNumbers" type="checkbox" ${x.damageNumbers ? "checked" : ""}> DAMAGE NUMBERS</label><p>AUTOSAVE INDICATOR: ON · Saves after battles, floors, town returns, and major unlocks.</p></section>`,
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
    audio.unlock();
    const soundSettings = state?.settings ?? freshGame().settings;
    audio.sfx("menu", soundSettings.sfx, soundSettings.master);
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
      state = SaveManager.load() || freshGame();
      state.screen = "credits";
    } else if (a === "archives") {
      state = SaveManager.load() || freshGame();
      state.screen = "bestiary";
    } else if (a === "settings") {
      state = state || SaveManager.load() || freshGame();
      state.screen = "settings";
    } else if (a === "town" || a === "return") {
      state!.inTower = false;
      state!.screen = "town";
      state!.battle = undefined;
      state!.character.hp = Math.max(1, state!.character.hp);
      SaveManager.save(state!);
    } else if (a === "tower-record") {
      state!.screen = "tower-record";
    } else if (a === "enter-ascent") {
      enterFloor(state!, Math.min(10, state!.currentAscentFloor), "ascent");
      SaveManager.save(state!);
    } else if (a.startsWith("ascent:") || a.startsWith("replay:")) {
      const [mode, rawFloor] = a.split(":");
      const selected = Number(rawFloor);
      if (mode === "replay" && !state!.floorRecords[selected].cleared) return;
      if (!canEnterFloor(state!, selected)) return;
      enterFloor(state!, selected, mode === "replay" ? "replay" : "ascent");
      SaveManager.save(state!);
    } else if (a.startsWith("move:")) {
      const targetId = a.split(":")[1];
      const def = floorById(state!.selectedFloor);
      const current = def.rooms.find(
        (room) => room.id === state!.currentRoomId,
      )!;
      const target = def.rooms.find((room) => room.id === targetId);
      if (
        !target ||
        (target.id !== current.id && !current.connections.includes(target.id))
      ) {
        state!.notice = "That room is not connected to your current position.";
      } else if (
        target.requiresRoomClear &&
        !state!.runClearedRooms.includes(target.requiresRoomClear)
      ) {
        state!.notice = "The door remains sealed. Its guardian still lives.";
      } else if (
        target.requiresKey &&
        !state!.character.inventory.some(
          (item) => item.id === target.requiresKey,
        )
      ) {
        state!.notice = "The sealed crypt requires the Executioner Key.";
      } else if (target.id !== current.id) {
        state!.transitioningTo = target.id;
        render();
        const delay = state!.settings.reducedMotion ? 0 : 420;
        setTimeout(() => {
          if (!state) return;
          discoverRoom(state, target.id);
          state.transitioningTo = undefined;
          SaveManager.save(state);
          render();
        }, delay);
        return;
      }
    } else if (a === "room-fight") {
      startBattle();
      return;
    } else if (a === "open-chest") {
      const exploration = ensureFloorState(state!, state!.selectedFloor);
      if (!exploration.openedTreasures.includes(state!.currentRoomId)) {
        exploration.openedTreasures.push(state!.currentRoomId);
        clearRoom(state!, state!.currentRoomId);
        const reward = 18 + state!.selectedFloor * 6;
        state!.character.gold += reward;
        if (
          floorById(state!.selectedFloor).rooms.find(
            (room) => room.id === state!.currentRoomId,
          )?.secret
        )
          state!.character.jp += 5;
        state!.notice = `Treasure claimed: ${reward} Gold${state!.character.jp ? " and secret JP" : ""}.`;
        SaveManager.save(state!);
      }
    } else if (a === "room-choiceA" || a === "room-choiceB") {
      const key = `floor${state!.selectedFloor}-${state!.currentRoomId}-resolved`;
      if (!state!.eventFlags[key]) {
        state!.eventFlags[key] = true;
        state!.eventFlags[`${key}-${a}`] = true;
        if (a === "room-choiceA")
          state!.character.hp = Math.min(
            state!.character.stats.maxHp,
            state!.character.hp + 18,
          );
        clearRoom(state!, state!.currentRoomId);
        state!.notice = "The Tower remembers your choice.";
        SaveManager.save(state!);
      }
    } else if (["use-shrine", "use-campfire"].includes(a)) {
      const ratio = a === "use-shrine" ? 0.2 : 0.35;
      state!.character.hp = Math.min(
        state!.character.stats.maxHp,
        state!.character.hp + Math.ceil(state!.character.stats.maxHp * ratio),
      );
      state!.character.mp = Math.min(
        state!.character.stats.maxMp,
        state!.character.mp + Math.ceil(state!.character.stats.maxMp * ratio),
      );
      clearRoom(state!, state!.currentRoomId);
      SaveManager.save(state!);
    } else if (a === "inspect-lore") {
      clearRoom(state!, state!.currentRoomId);
      state!.eventFlags[
        `lore-floor${state!.selectedFloor}-${state!.currentRoomId}`
      ] = true;
      SaveManager.save(state!);
    } else if (a === "disarm-trap") {
      const trapDamage = Math.max(
        4,
        Math.floor(state!.character.stats.maxHp * 0.08),
      );
      state!.character.hp = Math.max(1, state!.character.hp - trapDamage);
      clearRoom(state!, state!.currentRoomId);
      state!.notice = `The trap is disabled, but Kael loses ${trapDamage} HP.`;
      SaveManager.save(state!);
    } else if (a === "complete-floor") {
      completeSelectedFloor(state!);
      state!.notice =
        state!.towerMode === "replay"
          ? `Floor ${state!.selectedFloor} replay complete. Higher progress preserved.`
          : `Floor ${state!.selectedFloor} cleared.`;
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
      const rawChance =
        0.55 +
        (dexterityOf(state!.character) - state!.battle!.enemy.dex) * 0.025;
      const ok = rng.next() < Math.max(0.05, Math.min(0.95, rawChance));
      if (ok) {
        escapeBattle(state!);
        state!.notice = "Escaped.";
      } else {
        state!.battle!.log.push("Escape failed.");
        enemyTurn();
        return;
      }
    } else if (a === "skillmenu") {
      (state as any).submenu = "skills";
    } else if (a === "magicmenu") {
      (state as any).submenu = "magic";
    } else if (a === "closesub") {
      delete (state as any).submenu;
    } else if (a.startsWith("cast:")) {
      delete (state as any).submenu;
      playerHit(a.split(":")[1]);
      return;
    } else if (a === "usepotion" || a === "potion:field") {
      const i = state!.character.inventory.findIndex((x) => x.id === "potion");
      if (i >= 0) {
        const potion = state!.character.inventory[i];
        if ((potion.qty ?? 1) > 1) potion.qty = (potion.qty ?? 1) - 1;
        else state!.character.inventory.splice(i, 1);
        state!.character.hp = Math.min(
          state!.character.stats.maxHp,
          state!.character.hp + 45,
        );
        if (state!.battle) {
          enemyTurn();
          return;
        }
        state!.notice = "Red Potion restores 45 HP.";
        SaveManager.save(state!);
      }
    } else if (a === "rest") {
      state!.character.hp = state!.character.stats.maxHp;
      state!.character.mp = state!.character.stats.maxMp;
      state!.notice = "Rested. Game saved.";
      SaveManager.save(state!);
    } else if (a === "chapelheal") {
      state!.character.hp = state!.character.stats.maxHp;
      state!.character.statuses = [];
      state!.notice = "Sister Elara removes every affliction.";
      audio.sfx("heal", state!.settings.sfx, state!.settings.master);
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
        "story",
      ].includes(a)
    ) {
      state!.screen = a;
    } else if (a.startsWith("equip:")) {
      equip(state!.character, a.split(":")[1]);
      SaveManager.save(state!);
    } else if (a.startsWith("unequip:")) {
      state!.character.equipment[a.split(":")[1]] = null;
      SaveManager.save(state!);
    } else if (a.startsWith("favorite:") || a.startsWith("lock:")) {
      const [kind, id] = a.split(":");
      const item = state!.character.inventory.find((entry) => entry.id === id);
      if (item) {
        kind === "favorite"
          ? (item.favorite = !item.favorite)
          : (item.locked = !item.locked);
        SaveManager.save(state!);
      }
    } else if (a.startsWith("sort:")) {
      const mode = a.split(":")[1];
      const rarity = [
        "Common",
        "Fine",
        "Rare",
        "Epic",
        "Legendary",
        "Relic",
        "Cursed",
      ];
      state!.character.inventory.sort((x, y) =>
        mode === "name"
          ? x.name.localeCompare(y.name)
          : rarity.indexOf(y.rarity) - rarity.indexOf(x.rarity),
      );
      SaveManager.save(state!);
    } else if (a.startsWith("sell:")) {
      const id = a.split(":")[1];
      const index = state!.character.inventory.findIndex(
        (entry) => entry.id === id && !entry.locked,
      );
      if (index >= 0) {
        const item = state!.character.inventory[index];
        state!.character.gold += Math.max(1, Math.floor(item.price / 2));
        if ((item.qty ?? 1) > 1) item.qty = (item.qty ?? 1) - 1;
        else state!.character.inventory.splice(index, 1);
        SaveManager.save(state!);
      }
    } else if (a.startsWith("buy:")) {
      const i = ITEMS[a.split(":")[1]];
      if (i && state!.character.gold >= i.price) {
        state!.character.gold -= i.price;
        addItem(state!.character, i);
        state!.notice = `Purchased ${i.name}.`;
        SaveManager.save(state!);
      }
    } else if (a.startsWith("learn:")) {
      const id = a.split(":")[1],
        x = ABILITIES.find((x) => x.id === id);
      if (
        x &&
        !state!.character.learned.includes(id) &&
        state!.character.jp >= x.cost
      ) {
        state!.character.jp -= x.cost;
        state!.character.learned.push(id);
        if (state!.character.active.length < 4)
          state!.character.active.push(id);
        SaveManager.save(state!);
      }
    } else if (a.startsWith("slot:")) {
      const id = a.split(":")[1];
      const active = state!.character.active;
      if (active.includes(id)) {
        state!.character.active = active.filter((x) => x !== id);
      } else if (state!.character.learned.includes(id) && active.length < 4) {
        active.push(id);
      }
      SaveManager.save(state!);
    } else if (a.startsWith("saveslot:")) {
      SaveManager.manual(state!, +a.split(":")[1]);
      state!.notice = "Manual save complete.";
    } else if (a.startsWith("loadslot:")) {
      state = SaveManager.loadSlot(+a.split(":")[1])!;
      state.screen = "town";
      state.battle = undefined;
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
