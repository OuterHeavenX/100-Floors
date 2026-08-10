import { ABILITIES, ITEMS } from "./data";
import type { Enemy, FloorChallenge, GameState, PartyMember, Player } from "./types";
import { explorationPercent, floorById } from "./tower";

const emptyEquipment = () => ({
  weapon: null,
  head: null,
  body: null,
  hands: null,
  boots: null,
  accessory1: null,
  accessory2: null,
  relic: null,
});

export function createSeraphine(): PartyMember {
  return {
    id: "seraphine",
    name: "SERAPHINE VALE",
    role: "Oathbreaker",
    biography:
      "A former holy knight found chained beneath the Prison of Ash. She refuses to say which oath she broke.",
    joinedFloor: 7,
    history: ["Found imprisoned beneath Gravenhold's old execution cells."],
    level: 6,
    xp: 0,
    jp: 18,
    gold: 0,
    hp: 158,
    mp: 34,
    stats: {
      maxHp: 158,
      maxMp: 34,
      str: 19,
      def: 22,
      mag: 11,
      spr: 18,
      dex: 10,
      luck: 8,
    },
    equipment: {
      ...emptyEquipment(),
      weapon: "ashmace",
      body: "oathmail",
      accessory1: "oathshield",
    },
    inventory: [],
    learned: ["holystrike", "guardally", "taunt", "firstaid"],
    active: ["holystrike", "guardally", "taunt", "firstaid"],
    statuses: [],
  };
}

export function createMirelle(): PartyMember {
  return {
    id: "mirelle",
    name: "MIRELLE THORN",
    role: "Verdant Witch",
    biography:
      "A witch who has lived inside the Dead Gardens long enough to remember seasons the outside world forgot.",
    joinedFloor: 20,
    history: ["Walked out of the roots beneath the Garden Throne after its keeper fell."],
    level: 14,
    xp: 0,
    jp: 26,
    gold: 0,
    hp: 126,
    mp: 92,
    stats: {
      maxHp: 126,
      maxMp: 92,
      str: 10,
      def: 13,
      mag: 31,
      spr: 25,
      dex: 18,
      luck: 17,
    },
    equipment: {
      ...emptyEquipment(),
      weapon: "verdantstaff",
      body: "thornrobe",
      accessory1: "moonleaf",
    },
    inventory: [],
    learned: ["vinelash", "moonbloom", "mend", "rootbind"],
    active: ["vinelash", "moonbloom", "mend", "rootbind"],
    statuses: [],
  };
}

export function recruitSeraphine(s: GameState) {
  if (s.companions.some((member) => member.id === "seraphine")) return false;
  s.companions.push(createSeraphine());
  s.activeParty = Array.from(new Set([...s.activeParty, "seraphine"])).slice(0, 3);
  s.partyAffinity.seraphine ??= 0;
  for (const id of ["ashmace", "oathmail", "oathshield"])
    if (!s.character.inventory.some((item) => item.id === id))
      s.character.inventory.push({ ...ITEMS[id] });
  return true;
}

export function recruitMirelle(s: GameState) {
  if (s.companions.some((member) => member.id === "mirelle")) return false;
  s.companions.push(createMirelle());
  s.activeParty = Array.from(new Set([...s.activeParty, "mirelle"])).slice(0, 3);
  s.partyAffinity.mirelle ??= 0;
  for (const id of ["verdantstaff", "thornrobe", "moonleaf"])
    if (!s.character.inventory.some((item) => item.id === id))
      s.character.inventory.push({ ...ITEMS[id] });
  return true;
}

export function memberId(member: Player | PartyMember) {
  return "id" in member ? member.id : "kael";
}

export function getMember(s: GameState, id: string): Player | PartyMember | undefined {
  return id === "kael" ? s.character : s.companions.find((member) => member.id === id);
}

export function activeMembers(s: GameState): (Player | PartyMember)[] {
  const ids = ["kael", ...s.activeParty.filter((id) => id !== "kael")].slice(0, 3);
  return ids.map((id) => getMember(s, id)).filter((x): x is Player | PartyMember => !!x);
}

function levelMember(member: Player, gainedXp: number) {
  member.xp += gainedXp;
  while (member.xp >= member.level * 80) {
    member.xp -= member.level * 80;
    member.level++;
    member.stats.maxHp += 12;
    member.stats.maxMp += 3;
    member.stats.str += 2;
    member.stats.def += 2;
    member.stats.mag += 1;
    member.stats.spr += 1;
    member.stats.dex += 1;
    member.hp = member.stats.maxHp;
    member.mp = member.stats.maxMp;
  }
}

export function grantCompanionBattleRewards(s: GameState, enemy: Enemy) {
  const companions = activeMembers(s).filter(
    (member): member is PartyMember => "id" in member,
  );
  for (const member of companions) {
    levelMember(member, Math.max(1, Math.floor(enemy.xp * 0.85)));
    member.jp += Math.max(1, Math.floor(enemy.jp * 0.85));
    member.history.push(`Defeated ${enemy.name} on Floor ${s.selectedFloor}.`);
  }
  if (s.companions.some((x) => x.id === "seraphine") && s.activeParty.includes("seraphine"))
    s.partyAffinity.seraphine = Math.min(10, (s.partyAffinity.seraphine ?? 0) + 1);
  if (s.companions.some((x) => x.id === "mirelle") && s.activeParty.includes("mirelle"))
    s.partyAffinity.mirelle = Math.min(10, (s.partyAffinity.mirelle ?? 0) + 1);
}

export function crossOfAshAvailable(s: GameState) {
  const seraphine = getMember(s, "seraphine");
  return Boolean(
    seraphine &&
      s.activeParty.includes("seraphine") &&
      (s.partyAffinity.seraphine ?? 0) >= 3 &&
      s.character.hp > 0 &&
      seraphine.hp > 0 &&
      s.character.mp >= 6 &&
      seraphine.mp >= 8,
  );
}

export const FLOOR_CHALLENGES: FloorChallenge[] = Array.from({ length: 20 }, (_, i) => {
  const floor = i + 1;
  return [
    {
      id: `floor${floor}-explorer`,
      floor,
      name: "Cartographer",
      description: "Discover every room on the floor.",
      rewardJp: 5 + Math.floor(floor / 5),
    },
    {
      id: `floor${floor}-no-potion`,
      floor,
      name: "Unbroken",
      description: "Clear the floor without using a Red Potion.",
      rewardJp: 6 + Math.floor(floor / 5),
    },
    {
      id: `floor${floor}-clean-sweep`,
      floor,
      name: "Clean Sweep",
      description: "Defeat every mandatory combat room before leaving.",
      rewardJp: 7 + Math.floor(floor / 4),
    },
  ];
}).flat();

export function challengesForFloor(floor: number) {
  return FLOOR_CHALLENGES.filter((challenge) => challenge.floor === floor);
}

export function evaluateFloorChallenges(s: GameState, floor: number) {
  const completed: FloorChallenge[] = [];
  const def = floorById(floor);
  const combatRooms = def.rooms.filter((room) => ["combat", "elite", "boss"].includes(room.type));
  const conditions: Record<string, boolean> = {
    [`floor${floor}-explorer`]: explorationPercent(s, floor) === 100,
    [`floor${floor}-no-potion`]: !s.runUsedPotion,
    [`floor${floor}-clean-sweep`]: combatRooms.every((room) => s.runClearedRooms.includes(room.id)),
  };
  for (const challenge of challengesForFloor(floor)) {
    if (!conditions[challenge.id] || s.completedChallenges.includes(challenge.id)) continue;
    s.completedChallenges.push(challenge.id);
    completed.push(challenge);
    for (const member of activeMembers(s)) member.jp += challenge.rewardJp;
  }
  return completed;
}

export function abilityById(id: string) {
  return ABILITIES.find((ability) => ability.id === id);
}
