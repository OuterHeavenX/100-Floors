import type { Element, Enemy, GameState, Item, Player } from "./types";
import { ENEMIES, ITEMS } from "./data";
export class RNG {
  constructor(public seed = Date.now() >>> 0) {}
  next() {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }
}
export function freshGame(): GameState {
  const p: Player = {
    name: "KAEL",
    level: 1,
    xp: 0,
    jp: 0,
    gold: 50,
    hp: 100,
    mp: 20,
    stats: {
      maxHp: 100,
      maxMp: 20,
      str: 10,
      def: 8,
      mag: 6,
      spr: 7,
      dex: 9,
      luck: 5,
    },
    equipment: {
      weapon: "rusted",
      head: null,
      body: "coat",
      hands: null,
      boots: null,
      accessory1: null,
      accessory2: null,
      relic: null,
    },
    inventory: [{ ...ITEMS.rusted }, { ...ITEMS.coat }, { ...ITEMS.potion }],
    learned: [],
    active: [],
    statuses: [],
  };
  return {
    saveVersion: 1,
    character: p,
    screen: "opening",
    floor: 1,
    highestFloor: 1,
    checkpoint: 0,
    room: 0,
    inTower: false,
    bestiary: {},
    eventFlags: {},
    town: { level: 0, unlocks: [] },
    settings: {
      master: 0.8,
      music: 0.5,
      sfx: 0.7,
      reducedMotion: false,
      shake: true,
      damageNumbers: true,
      textSpeed: 1,
      uiScale: 1,
    },
    playtime: 0,
    bossRewardClaimed: false,
  };
}
export function attackOf(p: Player) {
  let n = p.stats.str;
  for (const id of Object.values(p.equipment)) {
    if (id) n += ITEMS[id]?.atk || 0;
  }
  if (p.equipment.relic === "bloodstone" && p.hp < p.stats.maxHp * 0.25)
    n = Math.floor(n * 1.2);
  return n;
}
export function defenseOf(p: Player) {
  let n = p.stats.def;
  for (const id of Object.values(p.equipment)) {
    if (id) n += ITEMS[id]?.def || 0;
  }
  return n;
}
export function dexterityOf(p: Player) {
  let n = p.stats.dex;
  for (const id of Object.values(p.equipment)) {
    if (id) n += ITEMS[id]?.dex || 0;
  }
  return n;
}
export function damage(
  power: number,
  def: number,
  rng: RNG,
  element: Element = "physical",
  weak?: Element,
  resist?: Element,
  guard = false,
) {
  let d = Math.max(
    1,
    Math.floor(power * 1.55 - def * 0.72 + (rng.next() * 5 - 2)),
  );
  if (element === weak) d = Math.floor(d * 1.5);
  if (element === resist) d = Math.floor(d * 0.55);
  if (guard) d = Math.floor(d * 0.5);
  return d;
}
export function enemyForFloor(f: number): Enemy {
  const ids = [
    "rat",
    "bone",
    "slime",
    "bat",
    "wraith",
    "acolyte",
    "acolyte",
    "knight",
    "wraith",
    "boss",
  ];
  return structuredClone(ENEMIES[ids[f - 1]]);
}
export function gainRewards(s: GameState, e: Enemy, rng = new RNG()) {
  const p = s.character;
  p.xp += e.xp;
  p.jp += e.jp;
  p.gold += e.gold;
  const found: string[] = [];
  for (const d of e.drops)
    if (rng.next() < d.chance) {
      addItem(p, ITEMS[d.id]);
      found.push(ITEMS[d.id].name);
    }
  while (p.xp >= p.level * 80) {
    p.xp -= p.level * 80;
    p.level++;
    p.stats.maxHp += 14;
    p.stats.maxMp += 3;
    p.stats.str += 2;
    p.stats.def += 2;
    p.stats.mag++;
    p.stats.spr++;
    p.stats.dex++;
    p.hp = p.stats.maxHp;
    p.mp = p.stats.maxMp;
  }
  if (p.equipment.relic === "bloodstone")
    p.hp = Math.min(p.stats.maxHp, p.hp + Math.ceil(p.stats.maxHp * 0.05));
  return found;
}
export function addItem(player: Player, item: Item) {
  if (!item.slot) {
    const existing = player.inventory.find((entry) => entry.id === item.id);
    if (existing) {
      existing.qty = (existing.qty ?? 1) + (item.qty ?? 1);
      return;
    }
  }
  player.inventory.push({ ...item, qty: item.qty ?? 1 });
}
export function rewardEnemyForBattle(s: GameState, enemy: Enemy) {
  const rewardEnemy = structuredClone(enemy);
  if (enemy.boss && s.bossRewardClaimed) rewardEnemy.drops = [];
  return rewardEnemy;
}
export function equip(p: Player, id: string) {
  const item = p.inventory.find((i) => i.id === id);
  if (!item?.slot) return false;
  p.equipment[item.slot] = id;
  return true;
}
export function migrate(raw: unknown): GameState {
  if (!raw || typeof raw !== "object") throw new Error("Invalid save");
  const s = raw as GameState;
  const p = s.character;
  if (
    s.saveVersion !== 1 ||
    !p ||
    typeof p.level !== "number" ||
    typeof p.hp !== "number" ||
    typeof p.gold !== "number" ||
    !p.stats ||
    !p.equipment ||
    !Array.isArray(p.inventory) ||
    !Array.isArray(p.learned) ||
    !Array.isArray(p.active) ||
    !s.eventFlags ||
    !s.town ||
    !s.settings
  )
    throw new Error("Missing or invalid save fields");
  const base = freshGame();
  return {
    ...base,
    ...s,
    character: {
      ...base.character,
      ...p,
      stats: { ...base.character.stats, ...p.stats },
      equipment: { ...base.character.equipment, ...p.equipment },
      statuses: Array.isArray(p.statuses) ? p.statuses : [],
    },
    settings: { ...base.settings, ...s.settings },
    town: { ...base.town, ...s.town },
  };
}
export const SaveManager = {
  key: "100-floors-autosave",
  save(s: GameState) {
    localStorage.setItem(this.key, JSON.stringify(s));
  },
  load() {
    const x = localStorage.getItem(this.key);
    return x ? migrate(JSON.parse(x)) : null;
  },
  has() {
    return !!localStorage.getItem(this.key);
  },
  manual(s: GameState, n: number) {
    localStorage.setItem(`100-floors-slot-${n}`, JSON.stringify(s));
  },
  loadSlot(n: number) {
    const x = localStorage.getItem(`100-floors-slot-${n}`);
    return x ? migrate(JSON.parse(x)) : null;
  },
};
