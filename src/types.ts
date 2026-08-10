export type Element =
  | "physical"
  | "fire"
  | "ice"
  | "lightning"
  | "holy"
  | "dark";
export type Status =
  | "poison"
  | "burn"
  | "bleed"
  | "stun"
  | "weakness"
  | "regen";
export interface Stats {
  maxHp: number;
  maxMp: number;
  str: number;
  def: number;
  mag: number;
  spr: number;
  dex: number;
  luck: number;
}
export interface Item {
  id: string;
  name: string;
  slot?: string;
  rarity: string;
  atk?: number;
  def?: number;
  dex?: number;
  price: number;
  description: string;
  effect?: string;
  qty?: number;
  favorite?: boolean;
  locked?: boolean;
}
export interface Enemy {
  id: string;
  name: string;
  level: number;
  hp: number;
  maxHp: number;
  str: number;
  def: number;
  mag: number;
  spr: number;
  dex: number;
  xp: number;
  jp: number;
  gold: number;
  weak?: Element;
  resist?: Element;
  status?: Status;
  boss?: boolean;
  elite?: boolean;
  drops: { id: string; chance: number }[];
}
export interface Player {
  name: string;
  level: number;
  xp: number;
  jp: number;
  gold: number;
  hp: number;
  mp: number;
  stats: Stats;
  equipment: Record<string, string | null>;
  inventory: Item[];
  learned: string[];
  active: string[];
  statuses: { type: Status; turns: number }[];
}
export interface PartyMember extends Player {
  id: string;
  role: string;
  biography: string;
  joinedFloor: number;
  history: string[];
}
export type RoomType =
  | "entry"
  | "combat"
  | "treasure"
  | "event"
  | "shrine"
  | "campfire"
  | "lore"
  | "trap"
  | "npc"
  | "locked"
  | "elite"
  | "boss"
  | "stairs";
export interface RoomDefinition {
  id: string;
  name: string;
  type: RoomType;
  connections: string[];
  enemyId?: string;
  eventId?: string;
  treasureId?: string;
  secret?: boolean;
  requiresRoomClear?: string;
  requiresKey?: string;
  x: number;
  y: number;
}
export interface FloorDefinition {
  id: number;
  name: string;
  region: string;
  rooms: RoomDefinition[];
  entryRoomId: string;
  exitRoomId: string;
  secretsTotal: number;
}
export interface FloorRecord {
  cleared: boolean;
  timesCleared: number;
  bestRoomsExplored: number;
  secretsFound: number;
  totalSecrets: number;
  bossDefeated: boolean;
  enemiesDefeated: number;
  eliteDefeated: boolean;
}
export interface FloorExploration {
  discoveredRooms: string[];
  clearedRooms: string[];
  openedTreasures: string[];
  discoveredSecrets: string[];
}
export interface FloorChallenge {
  id: string;
  floor: number;
  name: string;
  description: string;
  rewardJp: number;
}
export interface GameState {
  saveVersion: number;
  character: Player;
  companions: PartyMember[];
  activeParty: string[];
  partyAffinity: Record<string, number>;
  completedChallenges: string[];
  screen: string;
  floor: number;
  highestFloor: number;
  checkpoint: number;
  room: number;
  inTower: boolean;
  battle?: {
    enemy: Enemy;
    guarding: boolean;
    countering: boolean;
    enemyWeakTurns: number;
    enemyBurnTurns: number;
    turn: number;
    log: string[];
    actorIndex?: number;
    partyGuards?: Record<string, boolean>;
    tauntId?: string;
  };
  bestiary: Record<string, { seen: number; kills: number }>;
  eventFlags: Record<string, boolean>;
  town: { level: number; unlocks: string[] };
  settings: {
    master: number;
    music: number;
    sfx: number;
    reducedMotion: boolean;
    shake: boolean;
    damageNumbers: boolean;
    textSpeed: number;
    uiScale: number;
  };
  playtime: number;
  bossRewardClaimed: boolean;
  floorRecords: Record<number, FloorRecord>;
  floorExploration: Record<number, FloorExploration>;
  uniqueRewardsClaimed: Record<string, boolean>;
  towerMode: "ascent" | "replay";
  currentAscentFloor: number;
  selectedFloor: number;
  currentRoomId: string;
  runClearedRooms: string[];
  runUsedPotion: boolean;
  runDamageTaken: number;
  combatRoomId?: string;
  transitioningTo?: string;
  notice?: string;
}
