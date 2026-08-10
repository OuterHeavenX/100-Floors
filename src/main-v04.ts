import "./style.css";
import { audio } from "./audio";
import { ABILITIES, ENEMIES, EVENTS, ITEMS } from "./data";
import {
  addItem,
  attackOf,
  damage,
  defenseOf,
  dexterityOf,
  enemyForFloor,
  escapeBattle,
  freshGame,
  RNG,
  SaveManager,
  settleBattleVictory,
  returnAfterDefeat,
} from "./core";
import type { Element, GameState, PartyMember, Player } from "./types";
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
import {
  activeMembers,
  abilityById,
  challengesForFloor,
  crossOfAshAvailable,
  evaluateFloorChallenges,
  getMember,
  grantCompanionBattleRewards,
  memberId,
  recruitMirelle,
  recruitSeraphine,
} from "./party";

const app = document.querySelector<HTMLDivElement>("#app")!;
let state: GameState | undefined;
let rng = new RNG();
let submenu: "skills" | "magic" | undefined;

const esc = (s: string) =>
  s.replace(/[&<>\"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const btn = (label: string, act: string, disabled = false) =>
  `<button data-act="${act}" ${disabled ? "disabled" : ""}>${label}</button>`;
const isCompanion = (p: Player | PartyMember): p is PartyMember => "id" in p;

function title() {
  const has = SaveManager.has();
  app.innerHTML = `<main class="title-screen"><div class="moon"></div><div class="tower"><i></i><i></i><i></i></div><div class="fog"></div><section class="title-card"><p class="eyebrow">THE TOWER IS WAITING</p><h1><span>100</span> FLOORS</h1><p class="subtitle">A GOTHIC TURN-BASED DUNGEON RPG</p><nav>${btn("CONTINUE", "continue", !has)}${btn("NEW GAME", "new")}${btn("LOAD GAME", "loadmenu")}${btn("SETTINGS", "settings")}${btn("ARCHIVES", "archives")}${btn("CREDITS", "credits")}</nav><small>v0.4 · THE DEAD GARDENS</small></section></main>`;
}

function shell(content: string) {
  const p = state!.character;
  const footer = state!.screen === "battle" ? "" : `<footer>${btn("TOWN", "town")}${btn("TOWER", "tower-record")}${btn("PARTY", "party")}${btn("INVENTORY", "inventory")}${btn("ABILITIES", "abilities")}${btn("BESTIARY", "bestiary")}${btn("SAVE", "save")}</footer>`;
  app.innerHTML = `<main class="game" style="--scale:${state!.settings.uiScale}"><header><b>100 <i>FLOORS</i></b><span>KAEL · LV ${p.level}</span><span>HP ${p.hp}/${p.stats.maxHp}</span><span>MP ${p.mp}/${p.stats.maxMp}</span><span>JP ${p.jp}</span><span>${p.gold} G</span></header>${content}${footer}</main>`;
}

function place(a: string, b: string, c: string) {
  return `<button class="place" data-act="${c}"><b>${a}</b><small>${b}</small></button>`;
}

function render() {
  if (!state) return title();
  const scene = state.screen === "battle" ? (state.battle?.enemy.boss ? "boss" : "battle") : state.screen === "town" ? "town" : state.screen === "tower" ? "tower" : "title";
  audio.setScene(scene, state.settings.music, state.settings.master);
  if (state.screen === "opening") return renderOpening();
  if (state.screen === "town") return renderTown();
  if (state.screen === "tower-record") return renderTowerRecord();
  if (state.screen === "tower") return renderTower();
  if (state.screen === "battle") return renderBattle();
  if (state.screen === "party") return renderParty();
  if (state.screen === "challenges") return renderChallenges();
  if (state.screen === "inventory") return renderInventory();
  if (state.screen === "abilities") return renderAbilities();
  if (state.screen === "bestiary") return renderBestiary();
  if (state.screen === "shop" || state.screen === "itemshop") return renderShop();
  if (state.screen === "save") return renderSave();
  if (state.screen === "settings") return renderSettings();
  if (state.screen === "story") return renderStory();
  if (state.screen === "chapel") return renderChapel();
  if (state.screen === "relics") return renderRelics();
  shell(`<section class="panel"><h2>${esc(state.screen.toUpperCase())}</h2><p>The archive is still being written.</p>${btn("BACK", "town")}</section>`);
}

function renderOpening() {
  shell(`<section class="opening"><p>The Tower has stood longer than the kingdom.</p><p>Many entered. None returned from the upper floors.</p><p>You arrive at <strong>BLACKSTONE VILLAGE</strong> with a rusted sword and one question.</p><h2>WHAT IS ON FLOOR 100?</h2>${btn("ENTER BLACKSTONE", "town")}</section>`);
}

function renderTown() {
  const phase = state!.town.level >= 2 ? "Green lanterns now burn beside the old road. Leaves from an impossible garden drift through Blackstone." : state!.town.level >= 1 ? "More lamps burn since the Executioner fell. Travelers whisper about a garden growing above the prison." : "A handful of roofs huddle beneath the impossible black tower.";
  shell(`<section class="scene town"><div><p class="eyebrow">THE SETTLEMENT BENEATH THE TOWER</p><h2>BLACKSTONE VILLAGE</h2><p>${phase}</p></div><div class="locations">${place("THE CROOKED INN", "Rest · Restore party · Save", "rest")}${place("OLD BRAM'S SMITHY", "Weapons · Armor · Dead Gardens gear", "shop")}${place("CHAPEL OF ASH", "Healing · Holy Arts", "chapel")}${place("TRAINING HALL", "Spend Kael's JP · Disciplines", "abilities")}${place("PARTY QUARTERS", `${1 + state!.companions.length} members · Equipment · History`, "party")}${place("CHALLENGE BOARD", `${state!.completedChallenges.length}/60 completed`, "challenges")}${place("ITEM SHOP", "Potions · Supplies", "itemshop")}${place("THE WATCHFIRE", "Rumors · Companion conversations", "story")}${state!.town.level ? place("RELIC SCHOLAR", "Relic lore · Curse study", "relics") : ""}${place("TOWER RECORD", `Continue Floor ${state!.currentAscentFloor} · Replay cleared floors`, "tower-record")}</div></section>`);
}

function renderStory() {
  const seraphine = state!.companions.find((m) => m.id === "seraphine");
  const mirelle = state!.companions.find((m) => m.id === "mirelle");
  let text = "A widow warms her hands. “They say God waits above.” The innkeeper spits into the fire. “Then why does Heaven need chains?”";
  if (seraphine) text += `<p><strong>Seraphine:</strong> “The prison was built to keep people from reaching the garden. I know that now.”</p>`;
  if (mirelle) text += `<p><strong>Mirelle:</strong> “You keep calling it a tower. The roots disagree.”</p>`;
  shell(`<section class="panel"><p class="eyebrow">THE WATCHFIRE</p><h2>RUMORS & COMPANIONS</h2><p>${text}</p>${btn("BACK TO VILLAGE", "town")}</section>`);
}

function renderChapel() {
  shell(`<section class="panel"><p class="eyebrow">CHAPEL OF ASH</p><h2>SISTER ELARA</h2><p>“Holy light does not banish the Tower’s dark. It reveals what the dark was hiding.”</p>${btn("RESTORE PARTY / REMOVE STATUS", "chapelheal")}${btn("STUDY HOLY ARTS", "abilities")}</section>`);
}
function renderRelics() {
  shell(`<section class="panel"><p class="eyebrow">RELIC SCHOLAR</p><h2>RELIC ARCHIVE</h2><p>${state!.town.level >= 2 ? "The Heartseed beats once whenever moonlight touches it." : "A relic is not an object. It is an agreement. Read every curse before you accept its gift."}</p>${btn("VIEW INVENTORY", "inventory")}${btn("BACK", "town")}</section>`);
}

function renderTowerRecord() {
  const quick = Math.min(FLOORS.length, state!.currentAscentFloor);
  shell(`<section class="panel tower-record"><p class="eyebrow">BLACKSTONE ARCHIVE</p><h2>TOWER RECORD</h2>${btn(`CONTINUE ASCENT · FLOOR ${quick}`, "enter-ascent")} ${btn("FLOOR CHALLENGES", "challenges")}<div class="floor-cards">${FLOORS.map(def => {
    const record = state!.floorRecords[def.id];
    const available = canEnterFloor(state!, def.id);
    const pct = explorationPercent(state!, def.id);
    const challenges = challengesForFloor(def.id);
    const done = challenges.filter(c => state!.completedChallenges.includes(c.id)).length;
    const rematch = def.id === 10 || def.id === 20 ? "BOSS REMATCH" : def.id === 7 || def.id === 19 ? "ELITE REMATCH" : "REPLAY";
    return `<article class="${available ? "available" : "locked"}"><small>FLOOR ${def.id} · ${def.region}</small><b>${def.name}</b><p>${record.cleared ? `CLEARED ×${record.timesCleared} · ${pct}% · ${record.secretsFound}/${record.totalSecrets} SECRETS · CHALLENGES ${done}/3` : available ? "CURRENT ASCENT" : "LOCKED"}</p>${record.cleared ? btn(rematch, `replay:${def.id}`) : available && def.id === quick ? btn("ENTER", `ascent:${def.id}`) : ""}</article>`;
  }).join("")}</div>${btn("BACK TO VILLAGE", "town")}</section>`);
}

function roomIcon(type: string) {
  return ({ entry:"◆", combat:"⚔", treasure:"▣", event:"!", shrine:"✦", campfire:"♨", lore:"▤", trap:"▲", npc:"●", locked:"⌑", elite:"♜", boss:"☠", stairs:"↑" } as Record<string,string>)[type] ?? "?";
}

function renderTower() {
  const def = floorById(state!.selectedFloor);
  const ex = ensureFloorState(state!, def.id);
  const room = def.rooms.find(x => x.id === state!.currentRoomId) ?? def.rooms[0];
  const visible = new Set([...ex.discoveredRooms, ...def.rooms.filter(candidate => candidate.connections.some(id => ex.discoveredRooms.includes(id)) && !candidate.secret).map(candidate => candidate.id)]);
  const map = def.rooms.map(candidate => {
    const known = visible.has(candidate.id) || ex.discoveredSecrets.includes(candidate.id);
    const discovered = ex.discoveredRooms.includes(candidate.id);
    const cleared = state!.runClearedRooms.includes(candidate.id);
    return `<button data-act="${known ? `move:${candidate.id}` : ""}" class="dungeon-node ${candidate.id === room.id ? "current" : ""} ${cleared ? "cleared" : ""} ${discovered ? "discovered" : ""}" style="--x:${candidate.x};--y:${candidate.y}" ${known ? "" : "disabled"}><b>${known ? roomIcon(candidate.type) : "?"}</b><small>${known ? candidate.name : "UNKNOWN"}</small></button>`;
  }).join("");
  const exits = room.connections.map(id => {
    const target = def.rooms.find(candidate => candidate.id === id)!;
    const known = ex.discoveredRooms.includes(id) || !target.secret;
    return btn(known ? `GO: ${target.name}` : "INSPECT SUSPICIOUS WALL", `move:${id}`);
  }).join("");
  const region = def.region.toLowerCase().replace(/[^a-z]+/g,"-");
  const companionLine = state!.companions.length ? `<p class="party-whisper">${towerDialogue(def.id, room.id)}</p>` : "";
  shell(`<section class="dungeon scene-${region} ${state!.transitioningTo ? "traveling" : ""}"><header class="floorhead"><p>${def.region} · ${state!.towerMode.toUpperCase()}</p><h2>FLOOR ${def.id}: ${def.name}</h2><p>${explorationPercent(state!,def.id)}% EXPLORED · ${ex.discoveredSecrets.length}/${def.secretsTotal} SECRETS · ${ex.discoveredRooms.length}/${def.rooms.length} ROOMS</p></header><div class="dungeon-layout"><aside class="dungeon-map">${map}</aside><section class="room-scene room-${room.type}"><div class="scene-layer arches"></div><div class="scene-layer ambient"></div><div class="explorer atlas row-0" role="img" aria-label="Kael"></div><div class="room-copy"><small>${roomIcon(room.type)} ${room.type.toUpperCase()}</small><h3>${room.name}</h3>${companionLine}${roomContent(room,ex)}<nav class="door-list">${exits}</nav>${btn("RETREAT TO BLACKSTONE", "return")}</div></section></div></section>`);
}

function towerDialogue(floor: number, roomId: string) {
  if (floor === 7 && roomId === "prison" && !state!.companions.some(m => m.id === "seraphine")) return "A woman in broken plate lifts her head from behind the bars.";
  if (floor >= 11 && state!.companions.some(m => m.id === "seraphine")) return `<strong>Seraphine:</strong> “There should not be moonlight this far inside.”`;
  if (floor === 20 && roomId === "witch" && !state!.companions.some(m => m.id === "mirelle")) return "The rootbound woman opens her eyes. “Kill the Gardener. Then we can speak.”";
  return "The party listens to the Tower breathe.";
}

function roomContent(room: ReturnType<typeof floorById>["rooms"][number], ex: GameState["floorExploration"][number]) {
  const cleared = state!.runClearedRooms.includes(room.id);
  const opened = ex.openedTreasures.includes(room.id);
  if (["combat","elite","boss"].includes(room.type)) {
    const enemy = room.enemyId ? ENEMIES[room.enemyId] : enemyForFloor(state!.selectedFloor);
    return cleared ? "<p>The enemy is defeated. The path is open.</p>" : `<p><strong>${enemy.name}</strong> waits here.</p>${btn(room.type === "boss" && state!.floorRecords[state!.selectedFloor].cleared ? "BEGIN BOSS REMATCH" : "ENTER COMBAT", "room-fight")}`;
  }
  if (room.type === "treasure") return opened ? "<p>The chest stands open and empty.</p>" : `<p>A dust-covered chest waits in the dark.</p>${btn("OPEN CHEST","open-chest")}`;
  if (room.type === "event") {
    const event = EVENTS[(state!.selectedFloor - 1) % EVENTS.length];
    const key = `floor${state!.selectedFloor}-${room.id}-resolved`;
    return state!.eventFlags[key] ? "<p>The consequences of your choice linger here.</p>" : `<p>${event[0]}</p>${btn(event[1],"room-choiceA")}${btn(event[2],"room-choiceB")}`;
  }
  if (room.type === "shrine") return cleared ? "<p>The shrine is quiet.</p>" : `<p>A weak light survives in the stone.</p>${btn("PRAY · RESTORE PARTY","use-shrine")}`;
  if (room.type === "campfire") return cleared ? "<p>Only warm ash remains.</p>" : `<p>A sheltered ember waits for travelers.</p>${btn("REST PARTY","use-campfire")}`;
  if (room.type === "lore") return cleared ? "<p>The inscription has been copied into the Tower Record.</p>" : `<p>${state!.selectedFloor === 10 ? "THE HUNDREDTH FLOOR WAS BUILT FIRST." : state!.selectedFloor >= 11 ? "The roots are older than the stones around them." : "Names, dates, and warnings have been carved into the wall."}</p>${btn("INSPECT","inspect-lore")}`;
  if (room.type === "trap") return cleared ? "<p>The trap has been made safe.</p>" : `<p>The floor stones do not sit level.</p>${btn("DISARM CAREFULLY","disarm-trap")}`;
  if (room.type === "npc") {
    if (state!.selectedFloor === 7 && room.id === "prison") return state!.companions.some(m => m.id === "seraphine") ? "<p>Seraphine's broken chains remain on the floor.</p>" : `<p>“Name's Seraphine Vale. Open this cell and I will help you kill whatever owns this place.”</p>${btn("FREE SERAPHINE","free-seraphine")}`;
    if (state!.selectedFloor === 20 && room.id === "witch") return state!.companions.some(m => m.id === "mirelle") ? "<p>Mirelle's roots have withdrawn from the stone.</p>" : "<p>“The Gardener owns my name. Bring it back to me.”</p>";
    return "<p>A traveler whispers that the Tower rearranges memory, not stone.</p>";
  }
  if (room.type === "stairs") {
    const sealed = room.requiresRoomClear && !state!.runClearedRooms.includes(room.requiresRoomClear);
    return `<p>${sealed ? "The way is sealed until the guardian falls." : "The stair is open. You may leave without finding every secret."}</p>${sealed ? "" : btn(state!.towerMode === "replay" ? "COMPLETE REPLAY" : "CLEAR FLOOR","complete-floor")}`;
  }
  return "<p>Old stone gives way to another path deeper into the Tower.</p>";
}

function startBattle() {
  const room = floorById(state!.selectedFloor).rooms.find(x => x.id === state!.currentRoomId);
  const id = room?.enemyId ?? enemyForFloor(state!.selectedFloor).id;
  const enemy = structuredClone(ENEMIES[id]);
  state!.combatRoomId = state!.currentRoomId;
  state!.battle = { enemy, guarding:false, countering:false, enemyWeakTurns:0, enemyBurnTurns:0, turn:1, log:[`${enemy.name} emerges from the dark.`], actorIndex:0, partyGuards:{} };
  state!.bestiary[enemy.id] ??= {seen:0,kills:0};
  state!.bestiary[enemy.id].seen++;
  state!.screen = "battle";
  submenu = undefined;
  normalizeActorIndex();
  render();
}

function livingMembers() { return activeMembers(state!).filter(member => member.hp > 0); }
function currentActor() {
  const living = livingMembers();
  if (!living.length) return state!.character;
  const idx = Math.min(state!.battle?.actorIndex ?? 0, living.length - 1);
  return living[idx];
}
function normalizeActorIndex() {
  if (!state?.battle) return;
  const living = livingMembers();
  if (!living.length) state.battle.actorIndex = 0;
  else state.battle.actorIndex = Math.min(state.battle.actorIndex ?? 0, living.length - 1);
}

function enemyRow(id: string) {
  const ids = Object.keys(ENEMIES);
  return Math.min(9, Math.max(1, ids.indexOf(id) % 9 + 1));
}

function renderBattle() {
  const b = state!.battle!;
  const enemy = b.enemy;
  const actor = currentActor();
  const actorId = memberId(actor);
  const members = activeMembers(state!);
  const learned = actor.active.map(id => abilityById(id)).filter((x): x is NonNullable<typeof x> => !!x);
  const shown = submenu === "magic" ? learned.filter(x => !["Swordsmanship","Oathbreaker"].includes(x.tree)) : learned.filter(x => ["Swordsmanship","Oathbreaker","Verdant Witch"].includes(x.tree));
  const order = livingMembers().map(m => m.name.split(" ")[0]).join(" → ");
  const partyMarkup = members.map((m,idx) => `<div class="fighter kael ${m.hp <= 0 ? "downed" : ""}"><div class="sprite atlas row-${idx === 0 ? 0 : (idx + 1) % 9}" role="img" aria-label="${m.name}"></div><h3>${m.name}</h3><meter max="${m.stats.maxHp}" value="${m.hp}"></meter><small>${m.hp}/${m.stats.maxHp} HP · ${m.mp}/${m.stats.maxMp} MP${isCompanion(m) ? ` · ${m.role}` : ""}</small></div>`).join("");
  const combo = crossOfAshAvailable(state!);
  shell(`<section class="battle party-battle"><div class="turn-order">ROUND ${b.turn} · ${order} → ${enemy.name} · ACTING: ${actor.name}</div><div class="combatants party-combatants"><div class="party-side">${partyMarkup}</div><div class="versus">VS</div><div class="fighter enemy ${enemy.boss ? "boss" : ""}"><div class="sprite atlas row-${enemyRow(enemy.id)}" role="img" aria-label="${enemy.name}"></div><h3>${enemy.name}</h3><meter max="${enemy.maxHp}" value="${enemy.hp}"></meter><small>${enemy.hp}/${enemy.maxHp} HP ${b.enemyBurnTurns ? "· BURN" : ""} ${b.enemyWeakTurns ? "· ARMOR BROKEN" : ""}</small></div></div><div class="battle-ui"><div class="log">${b.log.slice(-6).map(x => `<p>${x}</p>`).join("")}</div><div class="commands">${btn("ATTACK","attack")}${btn("SKILLS","skillmenu")}${btn("MAGIC","magicmenu")}${btn("ITEM","usepotion",!state!.character.inventory.some(i=>i.id==="potion"))}${btn("GUARD","guard")}${btn("CROSS OF ASH","combo",actorId!=="kael"||!combo)}${btn("ESCAPE","escape",!!enemy.boss)}</div>${submenu ? `<div class="submenu">${shown.length ? shown.map(x=>btn(`${x.name} · ${x.mp} MP`,`cast:${x.id}`,actor.mp<x.mp)).join("") : "<p>No abilities available here.</p>"}${btn("BACK","closesub")}</div>` : ""}</div></section>`);
}

function advancePartyTurn() {
  const b = state!.battle!;
  const living = livingMembers();
  const next = (b.actorIndex ?? 0) + 1;
  if (next < living.length) { b.actorIndex = next; submenu = undefined; render(); return; }
  enemyTurn();
}

function memberAttack(actor: Player | PartyMember, kind = "attack") {
  const b = state!.battle!, enemy = b.enemy;
  const id = memberId(actor);
  if (actor.hp <= 0) return advancePartyTurn();
  const stun = actor.statuses.find(s => s.type === "stun");
  if (stun) { actor.statuses = actor.statuses.filter(s => s !== stun); b.log.push(`${actor.name} is stunned.`); return advancePartyTurn(); }
  let element: Element = "physical", power = attackOf(actor), cost = 0, label = "Attack";
  if (actor.statuses.some(s => s.type === "weakness")) power *= .75;
  if (kind === "power") { power *= 1.5; cost=3; label="Power Strike"; }
  if (kind === "double") { power *= 1.65; cost=5; label="Double Slash"; }
  if (kind === "armor") { power *= .8; cost=6; label="Armor Break"; b.enemyWeakTurns=3; }
  if (kind === "burnblade") { element="fire";power*=1.3;cost=6;label="Burning Blade";b.enemyBurnTurns=3; }
  if (kind === "fire" || kind === "fire2") { element="fire";cost=kind==="fire"?5:9;power=actor.stats.mag*(kind==="fire"?2.2:3.4);label=kind==="fire"?"Fire":"Fire II";b.enemyBurnTurns=kind==="fire"?3:4; }
  if (kind === "holy") { element="holy";cost=10;power=actor.stats.mag*2.5;label="Holy"; }
  if (kind === "drain") { element="dark";cost=8;power=actor.stats.mag*2.4;label="Drain"; }
  if (kind === "blood") { element="dark";power=attackOf(actor)*2;const sacrifice=Math.max(1,Math.floor(actor.stats.maxHp*.12));actor.hp=Math.max(1,actor.hp-sacrifice);label=`Blood Blade (-${sacrifice} HP)`; }
  if (kind === "holystrike") { element="holy";cost=6;power=attackOf(actor)*1.45;label="Holy Strike"; }
  if (kind === "vinelash") { element="physical";cost=6;power=actor.stats.mag*2.3;label="Vine Lash"; }
  if (kind === "moonbloom") { element="holy";cost=10;power=actor.stats.mag*3;label="Moon Bloom"; }
  if (kind === "rootbind") { element="physical";cost=8;power=actor.stats.mag*2;b.enemyWeakTurns=2;label="Root Bind"; }
  if (kind === "counter") { b.countering = true; b.log.push("Kael prepares a counter."); return advancePartyTurn(); }
  if (kind === "cure") { actor.mp-=4;actor.statuses=[];b.log.push(`${actor.name} removes all harmful statuses.`);return advancePartyTurn(); }
  if (kind === "heal" || kind === "firstaid") { const target = lowestPartyMember(); const c=kind==="heal"?5:5; actor.mp-=c; const h=Math.floor(actor.stats.mag*(kind==="heal"?3:2)+22);target.hp=Math.min(target.stats.maxHp,target.hp+h);b.log.push(`${label === "Attack" ? (kind==="heal"?"Heal":"First Aid") : label} restores ${h} HP to ${target.name}.`);return advancePartyTurn(); }
  if (kind === "mend") { actor.mp-=7;for(const member of livingMembers()){const h=Math.floor(actor.stats.mag*1.35+12);member.hp=Math.min(member.stats.maxHp,member.hp+h);}b.log.push("Mend restores the party.");return advancePartyTurn(); }
  if (kind === "guardally") { actor.mp-=4;const target=state!.character; b.partyGuards ??={};b.partyGuards.kael=true;b.log.push(`${actor.name} guards Kael.`);return advancePartyTurn(); }
  if (kind === "taunt") { actor.mp-=3;b.tauntId=id;b.log.push(`${actor.name} draws the enemy's attention.`);return advancePartyTurn(); }
  actor.mp = Math.max(0, actor.mp - cost);
  const crit = rng.next() < .06 + (actor.stats.luck + dexterityOf(actor)*.15)*.006;
  let dealt = damage(power, enemy.def + (b.enemyWeakTurns > 0 ? -Math.ceil(enemy.def*.35) : 0), rng, element, enemy.weak, enemy.resist);
  if (crit) dealt = Math.floor(dealt*1.7);
  enemy.hp = Math.max(0,enemy.hp-dealt);
  if (kind === "drain") actor.hp=Math.min(actor.stats.maxHp,actor.hp+Math.floor(dealt*.5));
  if (crit && actor.equipment.weapon === "nightfang") actor.hp=Math.min(actor.stats.maxHp,actor.hp+3);
  b.log.push(`${actor.name}: ${label} deals ${dealt}${crit?" CRITICAL":""}${element===enemy.weak?" — WEAKNESS!":""}.`);
  if (enemy.hp <= 0) return victory();
  advancePartyTurn();
}

function lowestPartyMember() {
  return livingMembers().sort((a,b)=>a.hp/a.stats.maxHp-b.hp/b.stats.maxHp)[0] ?? state!.character;
}

function comboAttack() {
  if (!crossOfAshAvailable(state!)) return;
  const b=state!.battle!, seraphine=getMember(state!,"seraphine")!;
  state!.character.mp-=6;seraphine.mp-=8;
  const power=attackOf(state!.character)*.9+attackOf(seraphine)*.8+seraphine.stats.spr*1.4;
  const dealt=damage(power,b.enemy.def,rng,"holy",b.enemy.weak,b.enemy.resist);
  b.enemy.hp=Math.max(0,b.enemy.hp-dealt);
  b.log.push(`CROSS OF ASH erupts for ${dealt} HOLY damage.`);
  if(b.enemy.hp<=0)return victory();
  advancePartyTurn();
}

function enemyTurn() {
  const b=state!.battle!, enemy=b.enemy;
  if (b.enemyBurnTurns > 0) { const burn=Math.max(3,Math.floor(enemy.maxHp*.04));enemy.hp=Math.max(0,enemy.hp-burn);b.enemyBurnTurns--;b.log.push(`Burn deals ${burn} to ${enemy.name}.`);if(enemy.hp<=0)return victory(); }
  const living=livingMembers();
  if(!living.length){const lost=returnAfterDefeat(state!);state!.notice=`Defeated. Lost ${lost} gold.`;SaveManager.save(state!);return render();}
  let target = b.tauntId ? getMember(state!,b.tauntId) : undefined;
  if(!target || target.hp<=0) target=living[Math.floor(rng.next()*living.length)];
  if(enemy.status&&enemy.status!=="regen"&&rng.next()<.28&&!target.statuses.some(s=>s.type===enemy.status)){target.statuses.push({type:enemy.status,turns:3});b.log.push(`${enemy.name} inflicts ${enemy.status.toUpperCase()} on ${target.name}.`);}
  for(const s of target.statuses){if(["poison","burn","bleed"].includes(s.type)){const tick=Math.max(3,Math.floor(target.stats.maxHp*.06));target.hp=Math.max(0,target.hp-tick);state!.runDamageTaken+=tick;b.log.push(`${target.name}'s ${s.type} deals ${tick}.`);}if(s.type==="regen"){const heal=Math.max(3,Math.floor(target.stats.maxHp*.05));target.hp=Math.min(target.stats.maxHp,target.hp+heal);}s.turns--;}
  target.statuses=target.statuses.filter(s=>s.turns>0);
  const id=memberId(target);const guarding=Boolean(b.partyGuards?.[id]);
  const dealt=damage(enemy.str,defenseOf(target),rng,"physical",undefined,undefined,guarding);
  target.hp=Math.max(0,target.hp-dealt);state!.runDamageTaken+=dealt;b.log.push(`${enemy.name} attacks ${target.name} for ${dealt}.`);
  if(target.hp<=0)b.log.push(`${target.name} is DOWNED.`);
  if(b.countering&&id==="kael"&&target.hp>0){const counter=damage(attackOf(state!.character),enemy.def,rng);enemy.hp=Math.max(0,enemy.hp-counter);b.log.push(`Kael counters for ${counter}.`);if(enemy.hp<=0)return victory();}
  b.partyGuards={};b.guarding=false;b.countering=false;b.tauntId=undefined;b.enemyWeakTurns=Math.max(0,b.enemyWeakTurns-1);b.turn++;b.actorIndex=0;
  if(!livingMembers().length){const lost=returnAfterDefeat(state!);state!.notice=`Defeated. Lost ${lost} gold.`;SaveManager.save(state!);}render();
}

function victory() {
  const b=state!.battle!;
  audio.sfx("treasure",state!.settings.sfx,state!.settings.master);
  const result=settleBattleVictory(state!,b.enemy,rng);
  grantCompanionBattleRewards(state!,b.enemy);
  let unique="";
  if(result.firstElite){unique="Nightfang claimed.";if(!state!.companions.some(m=>m.id==="seraphine")){recruitSeraphine(state!);unique+=" Seraphine Vale joins the party.";}}
  if(result.firstBoss)unique="Floor 10 checkpoint unlocked. The Dead Gardens are now reachable.";
  if(result.firstGardenElite)unique="Thornwake claimed from the Briar Saint.";
  if(result.firstGardenBoss){if(recruitMirelle(state!))unique="The Gardener Below falls. Mirelle Thorn joins the party.";else unique="The Gardener Below falls.";}
  state!.battle=undefined;state!.screen="tower";state!.combatRoomId=undefined;state!.notice=`VICTORY · XP +${b.enemy.xp} · JP +${b.enemy.jp} · GOLD +${b.enemy.gold}${result.found.length?` · FOUND: ${result.found.join(", ")}`:""}. ${unique}`;SaveManager.save(state!);render();
}

function renderParty() {
  const roster=[state!.character,...state!.companions];
  shell(`<section class="panel party-panel"><p class="eyebrow">THE PEOPLE CLIMBING TOGETHER</p><h2>PARTY</h2><p>Active: KAEL${state!.activeParty.length?` · ${state!.activeParty.map(id=>getMember(state!,id)?.name).filter(Boolean).join(" · ")}`:""}</p><div class="party-grid">${roster.map(member=>{
    const id=memberId(member);const active=id==="kael"||state!.activeParty.includes(id);const affinity=id==="kael"?"—":state!.partyAffinity[id]??0;
    return `<article class="party-card"><small>${isCompanion(member)?member.role:"Tower Climber"} · LV ${member.level}</small><h3>${member.name}</h3><p>HP ${member.hp}/${member.stats.maxHp} · MP ${member.mp}/${member.stats.maxMp} · JP ${member.jp}</p><p>STR ${member.stats.str} · DEF ${member.stats.def} · MAG ${member.stats.mag} · DEX ${member.stats.dex}</p>${isCompanion(member)?`<p>${member.biography}</p><p>AFFINITY ${affinity}/10 · ${id==="seraphine"&&affinity>=3?"COMBO: CROSS OF ASH UNLOCKED":""}</p>`:""}<div class="equipment">${Object.entries(member.equipment).map(([slot,item])=>`<div><small>${slot}</small><b>${item?ITEMS[item]?.name??item:"—"}</b></div>`).join("")}</div>${id!=="kael"?btn(active?"ACTIVE":"ADD TO PARTY",`toggle-party:${id}`):""}${renderPartyEquip(member)}</article>`;
  }).join("")}</div>${btn("BACK TO VILLAGE","town")}</section>`);
}

function renderPartyEquip(member: Player | PartyMember) {
  const id=memberId(member);
  const options=state!.character.inventory.filter(item=>item.slot).slice(0,12);
  return `<details><summary>EQUIP SHARED GEAR</summary><div class="itemlist">${options.map(item=>`<article><div><small>${item.rarity} · ${item.slot}</small><b>${item.name}</b></div>${btn("EQUIP",`party-equip:${id}:${item.id}`)}</article>`).join("")}</div></details>`;
}

function renderChallenges() {
  shell(`<section class="panel"><p class="eyebrow">PERMANENT FLOOR OBJECTIVES</p><h2>CHALLENGE BOARD</h2><div class="itemlist">${FLOORS.map(def=>{const challenges=challengesForFloor(def.id);return `<article><div><small>FLOOR ${def.id} · ${def.name}</small><b>${challenges.filter(c=>state!.completedChallenges.includes(c.id)).length}/3 COMPLETE</b>${challenges.map(c=>`<p>${state!.completedChallenges.includes(c.id)?"✓":"○"} ${c.name} — ${c.description} · ${c.rewardJp} JP</p>`).join("")}</div></article>`;}).join("")}</div></section>`);
}

function renderInventory() {
  const p=state!.character;const equipped=new Set([p,...state!.companions].flatMap(m=>Object.values(m.equipment).filter(Boolean)));
  const score=(id:string|null)=>id?(ITEMS[id]?.atk??0)+(ITEMS[id]?.def??0)+(ITEMS[id]?.dex??0):0;
  shell(`<section class="panel"><p class="eyebrow">SHARED PARTY INVENTORY</p><h2>INVENTORY</h2><div class="inventory-tools">${btn("SORT RARITY","sort:rarity")}${btn("SORT NAME","sort:name")}</div><div class="itemlist">${p.inventory.map(i=>`<article class="rarity-${i.rarity.toLowerCase()}"><div><small>${i.favorite?"★ ":""}${i.locked?"🔒 ":""}${i.rarity}${i.slot?` · ${i.slot}`:""}</small><b>${i.name}${(i.qty??1)>1?` ×${i.qty}`:""}</b><p>${i.description}</p>${i.slot?`<small>POWER ${score(i.id)}</small>`:""}</div><div class="item-actions">${btn(i.favorite?"★":"☆",`favorite:${i.id}`)}${btn(i.locked?"UNLOCK":"LOCK",`lock:${i.id}`)}${i.price&&!i.locked&&!equipped.has(i.id)?btn(`SELL ${Math.max(1,Math.floor(i.price/2))}G`,`sell:${i.id}`):""}</div></article>`).join("")}</div></section>`);
}

function renderAbilities() {
  const p=state!.character;
  shell(`<section class="panel"><p class="eyebrow">KAEL · JP ${p.jp} · ${p.active.length}/4 ACTIVE</p><h2>DISCIPLINES</h2><div class="abilities">${ABILITIES.filter(a=>!["Oathbreaker","Verdant Witch"].includes(a.tree)&&(!a.hidden||state!.town.level)).map(a=>`<article><div><small>${a.tree}</small><b>${a.name}</b><p>${a.text}</p></div>${p.learned.includes(a.id)?btn(p.active.includes(a.id)?"UNSLOT":"SLOT",`slot:${a.id}`,!p.active.includes(a.id)&&p.active.length>=4):btn(`LEARN · ${a.cost} JP`,`learn:${a.id}`,p.jp<a.cost)}</article>`).join("")}</div></section>`);
}

function renderBestiary() {
  const entries=Object.entries(state!.bestiary);
  shell(`<section class="panel"><p class="eyebrow">KNOWLEDGE CHANGES THE HUNT</p><h2>BESTIARY</h2><div class="itemlist">${entries.length?entries.map(([id,v])=>{const e=ENEMIES[id]??enemyForFloor(1);const rank=v.kills>=5?"MASTERED":v.kills>=3?"STUDIED":"OBSERVED";return `<article><div><small>${rank} · ${v.kills} KILLS</small><b>${e.name}</b><p>${v.seen>1?`Weak: ${e.weak||"none"} · Resist: ${e.resist||"none"}`:"Fight again to reveal affinities."}</p></div></article>`;}).join(""):"<p>No creatures observed.</p>"}</div></section>`);
}

function renderShop() {
  const p=state!.character;
  const stock=state!.screen==="itemshop"?["potion"]:state!.currentAscentFloor>=11?["helm","nightfang","thornblade","gardenmail","moonleaf"]:["helm","nightfang"];
  shell(`<section class="panel"><p class="eyebrow">GOLD ${p.gold}</p><h2>${state!.screen==="itemshop"?"ITEM SHOP":"OLD BRAM'S SMITHY"}</h2><div class="itemlist">${stock.map(id=>{const i=ITEMS[id];return `<article><div><b>${i.name}</b><small>${i.rarity} · ${i.price} G</small><p>${i.description}</p></div>${btn("BUY",`buy:${id}`,p.gold<i.price)}</article>`;}).join("")}</div></section>`);
}
function renderSave(){shell(`<section class="panel"><h2>SAVE / LOAD</h2><div class="savegrid">${[1,2,3].map(n=>`<article><b>SLOT ${n}</b>${btn("SAVE",`saveslot:${n}`)}${btn("LOAD",`loadslot:${n}`,!localStorage.getItem(`100-floors-slot-${n}`))}</article>`).join("")}</div></section>`);}
function renderSettings(){const x=state!.settings;shell(`<section class="panel"><h2>SETTINGS</h2><label>MASTER VOLUME <input data-setting="master" type="range" min="0" max="1" step=".1" value="${x.master}"></label><label>MUSIC <input data-setting="music" type="range" min="0" max="1" step=".1" value="${x.music}"></label><label>SFX <input data-setting="sfx" type="range" min="0" max="1" step=".1" value="${x.sfx}"></label><label>UI SCALE <input data-setting="uiScale" type="range" min=".8" max="1.25" step=".05" value="${x.uiScale}"></label><label><input data-setting="reducedMotion" type="checkbox" ${x.reducedMotion?"checked":""}> REDUCED MOTION</label><label><input data-setting="shake" type="checkbox" ${x.shake?"checked":""}> SCREEN SHAKE</label></section>`);}

function healParty(ratio=1){for(const m of [state!.character,...state!.companions]){m.hp=Math.min(m.stats.maxHp,m.hp+Math.ceil(m.stats.maxHp*ratio));m.mp=Math.min(m.stats.maxMp,m.mp+Math.ceil(m.stats.maxMp*ratio));if(ratio>=1)m.statuses=[];}}

function notify(){if(!state?.notice)return;const n=document.createElement("div");n.className="notice";n.textContent=state.notice;document.body.append(n);state.notice=undefined;setTimeout(()=>n.remove(),4500);}

app.addEventListener("click",e=>{
  const el=(e.target as HTMLElement).closest<HTMLElement>("[data-act]");if(!el)return;const a=el.dataset.act!;
  try{
    audio.unlock();const sfx=state?.settings??freshGame().settings;audio.sfx("menu",sfx.sfx,sfx.master);
    if(a==="new"){state=freshGame();SaveManager.save(state);}
    else if(a==="continue"){state=SaveManager.load()!;state.screen="town";}
    else if(a==="loadmenu"){state=SaveManager.load()||freshGame();state.screen="save";}
    else if(a==="settings"){state=state||SaveManager.load()||freshGame();state.screen="settings";}
    else if(a==="archives"){state=SaveManager.load()||freshGame();state.screen="bestiary";}
    else if(a==="credits"){state=SaveManager.load()||freshGame();state.screen="credits";}
    else if(["town","party","challenges","inventory","abilities","bestiary","save","shop","itemshop","story","chapel","relics","tower-record"].includes(a)){state!.screen=a;if(a==="town"){state!.inTower=false;state!.battle=undefined;SaveManager.save(state!);}}
    else if(a==="rest"){healParty(1);state!.notice="The party rests. Game saved.";SaveManager.save(state!);}
    else if(a==="chapelheal"){healParty(1);state!.notice="Sister Elara restores the party.";SaveManager.save(state!);}
    else if(a==="return"){state!.inTower=false;state!.screen="town";state!.battle=undefined;SaveManager.save(state!);}
    else if(a==="enter-ascent"){enterFloor(state!,Math.min(FLOORS.length,state!.currentAscentFloor),"ascent");SaveManager.save(state!);}
    else if(a.startsWith("ascent:")||a.startsWith("replay:")){const[mode,raw]=a.split(":");const f=Number(raw);if(mode==="replay"&&!state!.floorRecords[f].cleared)return;if(!canEnterFloor(state!,f))return;enterFloor(state!,f,mode==="replay"?"replay":"ascent");SaveManager.save(state!);}
    else if(a.startsWith("move:")){moveRoom(a.split(":")[1]);return;}
    else if(a==="room-fight"){startBattle();return;}
    else if(a==="free-seraphine"){if(recruitSeraphine(state!)){clearRoom(state!,state!.currentRoomId);state!.notice="SERAPHINE VALE JOINED THE PARTY.";SaveManager.save(state!);}}
    else if(a==="open-chest"){openChest();}
    else if(a==="room-choiceA"||a==="room-choiceB"){resolveRoomChoice(a);}
    else if(a==="use-shrine"){healParty(.2);clearRoom(state!,state!.currentRoomId);SaveManager.save(state!);}
    else if(a==="use-campfire"){healParty(.35);clearRoom(state!,state!.currentRoomId);SaveManager.save(state!);}
    else if(a==="inspect-lore"){clearRoom(state!,state!.currentRoomId);state!.eventFlags[`lore-floor${state!.selectedFloor}-${state!.currentRoomId}`]=true;SaveManager.save(state!);}
    else if(a==="disarm-trap"){const d=Math.max(4,Math.floor(state!.character.stats.maxHp*.08));state!.character.hp=Math.max(1,state!.character.hp-d);state!.runDamageTaken+=d;clearRoom(state!,state!.currentRoomId);state!.notice=`The trap is disabled. Kael loses ${d} HP.`;SaveManager.save(state!);}
    else if(a==="complete-floor"){const floor=state!.selectedFloor;const mode=state!.towerMode;const completed=evaluateFloorChallenges(state!,floor);completeSelectedFloor(state!);state!.notice=`Floor ${floor} ${mode==="replay"?"replay ":""}complete.${completed.length?` Challenges: ${completed.map(c=>c.name).join(", ")} — JP awarded to active party.`:""}`;SaveManager.save(state!);}
    else if(a==="attack"){memberAttack(currentActor());return;}
    else if(a==="guard"){const actor=currentActor();state!.battle!.partyGuards??={};state!.battle!.partyGuards![memberId(actor)]=true;state!.battle!.log.push(`${actor.name} guards.`);advancePartyTurn();return;}
    else if(a==="combo"){comboAttack();return;}
    else if(a==="escape"){const raw=.55+(dexterityOf(currentActor())-state!.battle!.enemy.dex)*.025;if(rng.next()<Math.max(.05,Math.min(.95,raw))){escapeBattle(state!);state!.notice="Escaped.";}else{state!.battle!.log.push("Escape failed.");enemyTurn();return;}}
    else if(a==="skillmenu"){submenu="skills";}
    else if(a==="magicmenu"){submenu="magic";}
    else if(a==="closesub"){submenu=undefined;}
    else if(a.startsWith("cast:")){submenu=undefined;memberAttack(currentActor(),a.split(":")[1]);return;}
    else if(a==="usepotion"||a==="potion:field"){usePotion();if(state!.battle){advancePartyTurn();return;}}
    else if(a.startsWith("toggle-party:")){const id=a.split(":")[1];const i=state!.activeParty.indexOf(id);if(i>=0)state!.activeParty.splice(i,1);else if(state!.activeParty.length<2)state!.activeParty.push(id);SaveManager.save(state!);}
    else if(a.startsWith("party-equip:")){const[,id,itemId]=a.split(":");const member=getMember(state!,id),item=ITEMS[itemId];if(member&&item?.slot&&state!.character.inventory.some(i=>i.id===itemId)){member.equipment[item.slot]=itemId;SaveManager.save(state!);}}
    else if(a.startsWith("favorite:")||a.startsWith("lock:")){const[kind,id]=a.split(":");const item=state!.character.inventory.find(x=>x.id===id);if(item){if(kind==="favorite")item.favorite=!item.favorite;else item.locked=!item.locked;SaveManager.save(state!);}}
    else if(a.startsWith("sort:")){const mode=a.split(":")[1];const rarity=["Common","Fine","Rare","Epic","Legendary","Relic","Cursed"];state!.character.inventory.sort((x,y)=>mode==="name"?x.name.localeCompare(y.name):rarity.indexOf(y.rarity)-rarity.indexOf(x.rarity));SaveManager.save(state!);}
    else if(a.startsWith("sell:")){const id=a.split(":")[1];const index=state!.character.inventory.findIndex(i=>i.id===id&&!i.locked);if(index>=0){const item=state!.character.inventory[index];const equipped=[state!.character,...state!.companions].some(m=>Object.values(m.equipment).includes(id));if(!equipped){state!.character.gold+=Math.max(1,Math.floor(item.price/2));if((item.qty??1)>1)item.qty=(item.qty??1)-1;else state!.character.inventory.splice(index,1);SaveManager.save(state!);}}}
    else if(a.startsWith("buy:")){const item=ITEMS[a.split(":")[1]];if(item&&state!.character.gold>=item.price){state!.character.gold-=item.price;addItem(state!.character,item);SaveManager.save(state!);}}
    else if(a.startsWith("learn:")){const id=a.split(":")[1];const x=ABILITY(id);if(x&&state!.character.jp>=x.cost&&!state!.character.learned.includes(id)){state!.character.jp-=x.cost;state!.character.learned.push(id);if(state!.character.active.length<4)state!.character.active.push(id);SaveManager.save(state!);}}
    else if(a.startsWith("slot:")){const id=a.split(":")[1];const p=state!.character;const idx=p.active.indexOf(id);if(idx>=0)p.active.splice(idx,1);else if(p.active.length<4)p.active.push(id);SaveManager.save(state!);}
    else if(a.startsWith("saveslot:")){SaveManager.manual(state!,Number(a.split(":")[1]));state!.notice="Manual save complete.";}
    else if(a.startsWith("loadslot:")){state=SaveManager.loadSlot(Number(a.split(":")[1]))!;state.screen="town";}
    render();notify();
  }catch(err){alert(`Save recovery: ${err instanceof Error?err.message:"Unknown error"}. Your data was not overwritten.`);}
});

function ABILITY(id:string){return ABILITIES.find(a=>a.id===id);}
function moveRoom(targetId:string){const def=floorById(state!.selectedFloor);const current=def.rooms.find(r=>r.id===state!.currentRoomId)!;const target=def.rooms.find(r=>r.id===targetId);if(!target|| (target.id!==current.id&&!current.connections.includes(target.id))){state!.notice="That room is not connected.";render();notify();return;}if(target.requiresRoomClear&&!state!.runClearedRooms.includes(target.requiresRoomClear)){state!.notice="The door remains sealed.";render();notify();return;}if(target.requiresKey&&!state!.character.inventory.some(i=>i.id===target.requiresKey)){state!.notice="A key is required.";render();notify();return;}if(target.id===current.id)return;state!.transitioningTo=target.id;render();setTimeout(()=>{if(!state)return;discoverRoom(state,target.id);state.transitioningTo=undefined;SaveManager.save(state);render();},state!.settings.reducedMotion?0:320);}
function openChest(){const ex=ensureFloorState(state!,state!.selectedFloor);if(ex.openedTreasures.includes(state!.currentRoomId))return;ex.openedTreasures.push(state!.currentRoomId);clearRoom(state!,state!.currentRoomId);const special:Record<number,string>={11:"thornblade",13:"gardenmail",16:"moonleaf"};const id=special[state!.selectedFloor];if(id&&!state!.character.inventory.some(i=>i.id===id)){addItem(state!.character,ITEMS[id]);state!.notice=`FOUND: ${ITEMS[id].name}.`;}else{const gold=18+state!.selectedFloor*7;state!.character.gold+=gold;state!.notice=`Treasure claimed: ${gold} Gold.`;}SaveManager.save(state!);}
function resolveRoomChoice(action:string){const key=`floor${state!.selectedFloor}-${state!.currentRoomId}-resolved`;if(state!.eventFlags[key])return;state!.eventFlags[key]=true;state!.eventFlags[`${key}-${action}`]=true;if(action==="room-choiceA")healParty(.12);clearRoom(state!,state!.currentRoomId);state!.notice="The Tower remembers your choice.";SaveManager.save(state!);}
function usePotion(){const idx=state!.character.inventory.findIndex(i=>i.id==="potion");if(idx<0)return;const potion=state!.character.inventory[idx];if((potion.qty??1)>1)potion.qty=(potion.qty??1)-1;else state!.character.inventory.splice(idx,1);const target=state!.battle?lowestPartyMember():state!.character;target.hp=Math.min(target.stats.maxHp,target.hp+45);if(state!.inTower)state!.runUsedPotion=true;SaveManager.save(state!);}

app.addEventListener("change",e=>{const x=e.target as HTMLInputElement;if(!x.dataset.setting||!state)return;(state.settings as unknown as Record<string,unknown>)[x.dataset.setting]=x.type==="checkbox"?x.checked:+x.value;SaveManager.save(state);render();});

title();
