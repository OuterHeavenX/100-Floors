import type {
  FloorDefinition,
  FloorExploration,
  FloorRecord,
  GameState,
  RoomDefinition,
} from "./types";

const r = (
  id: string,
  name: string,
  type: RoomDefinition["type"],
  connections: string[],
  x: number,
  y: number,
  extra: Partial<RoomDefinition> = {},
): RoomDefinition => ({ id, name, type, connections, x, y, ...extra });
const floor = (
  id: number,
  name: string,
  region: string,
  rooms: RoomDefinition[],
  secretsTotal: number,
): FloorDefinition => ({
  id,
  name,
  region,
  rooms,
  entryRoomId: "entry",
  exitRoomId: "stairs",
  secretsTotal,
});

export const FLOORS: FloorDefinition[] = [
  floor(
    1,
    "The Rat Warrens",
    "The Forgotten Cellars",
    [
      r("entry", "Tower Gate", "entry", ["cells"], 0, 1),
      r(
        "cells",
        "Cell Block",
        "lore",
        ["entry", "rats", "chest", "stairs"],
        1,
        1,
      ),
      r("rats", "Rat Nest", "combat", ["cells"], 1, 0, { enemyId: "rat" }),
      r("chest", "Old Chest", "treasure", ["cells"], 2, 0, {
        treasureId: "floor1-chest",
      }),
      r("stairs", "Stairwell", "stairs", ["cells"], 2, 1, {
        requiresRoomClear: "rats",
      }),
    ],
    0,
  ),
  floor(
    2,
    "The Rusted Gaol",
    "The Forgotten Cellars",
    [
      r("entry", "Rusted Gate", "entry", ["guard"], 0, 1),
      r("guard", "Guard Post", "combat", ["entry", "cells", "brick"], 1, 1, {
        enemyId: "bone",
      }),
      r(
        "cells",
        "Condemned Cells",
        "event",
        ["guard", "camp", "stairs"],
        2,
        1,
        { eventId: "wounded-knight" },
      ),
      r("camp", "Cold Brazier", "campfire", ["cells"], 2, 0),
      r("brick", "Loose Brick", "treasure", ["guard"], 1, 2, {
        secret: true,
        treasureId: "floor2-secret",
      }),
      r("stairs", "Chain Stair", "stairs", ["cells"], 3, 1, {
        requiresRoomClear: "guard",
      }),
    ],
    1,
  ),
  floor(
    3,
    "The Drowned Dead",
    "The Flooded Catacombs",
    [
      r("entry", "Floodgate", "entry", ["passage"], 0, 1),
      r(
        "passage",
        "Flooded Passage",
        "trap",
        ["entry", "slime", "crypt"],
        1,
        1,
      ),
      r("slime", "Sunken Cistern", "combat", ["passage"], 1, 0, {
        enemyId: "slime",
      }),
      r(
        "crypt",
        "Broken Crypt",
        "lore",
        ["passage", "fountain", "stairs"],
        2,
        1,
      ),
      r("fountain", "Black Fountain", "shrine", ["crypt"], 2, 2),
      r("stairs", "Dripping Stair", "stairs", ["crypt"], 3, 1, {
        requiresRoomClear: "slime",
      }),
    ],
    0,
  ),
  floor(
    4,
    "The Saint Below",
    "The Flooded Catacombs",
    [
      r("entry", "Moss Arch", "entry", ["tombs"], 0, 1),
      r("tombs", "Fungal Tombs", "combat", ["entry", "shrine", "grave"], 1, 1, {
        enemyId: "bat",
      }),
      r(
        "shrine",
        "Drowned Shrine",
        "shrine",
        ["tombs", "stairs", "chapel"],
        2,
        1,
      ),
      r("grave", "Open Grave", "event", ["tombs"], 1, 2, { eventId: "coffin" }),
      r("chapel", "Secret Chapel", "lore", ["shrine"], 2, 0, { secret: true }),
      r("stairs", "Saint's Stair", "stairs", ["shrine"], 3, 1, {
        requiresRoomClear: "tombs",
      }),
    ],
    1,
  ),
  floor(
    5,
    "The Ash Market",
    "The Prison of Ash",
    [
      r("entry", "Scorched Door", "entry", ["yard"], 0, 1),
      r("yard", "Ash Yard", "combat", ["entry", "merchant", "cells"], 1, 1, {
        enemyId: "wraith",
      }),
      r("merchant", "Merchant Alcove", "npc", ["yard"], 1, 0),
      r("cells", "Burned Cells", "event", ["yard", "cache", "stairs"], 2, 1, {
        eventId: "silver-tooth",
      }),
      r("cache", "Gaoler Cache", "treasure", ["cells"], 2, 2, {
        treasureId: "floor5-cache",
      }),
      r("stairs", "Ember Stair", "stairs", ["cells"], 3, 1, {
        requiresRoomClear: "yard",
      }),
    ],
    0,
  ),
  floor(
    6,
    "The Cinder Choir",
    "The Prison of Ash",
    [
      r("entry", "Ash Gate", "entry", ["choir"], 0, 1),
      r(
        "choir",
        "Chained Choir",
        "combat",
        ["entry", "font", "records"],
        1,
        1,
        { enemyId: "acolyte" },
      ),
      r("font", "Cinder Font", "shrine", ["choir"], 1, 0),
      r(
        "records",
        "Execution Records",
        "lore",
        ["choir", "trap", "stairs"],
        2,
        1,
      ),
      r("trap", "Falling Censer", "trap", ["records"], 2, 2),
      r("stairs", "Smoke Stair", "stairs", ["records"], 3, 1, {
        requiresRoomClear: "choir",
      }),
    ],
    0,
  ),
  floor(
    7,
    "The Chained Block",
    "The Executioner's Hall",
    [
      r("entry", "Gallows Gate", "entry", ["blocks"], 0, 1),
      r("blocks", "Chopping Blocks", "lore", ["entry", "hooks", "arena"], 1, 1),
      r("hooks", "Iron Hooks", "treasure", ["blocks"], 1, 0, {
        treasureId: "floor7-cache",
      }),
      r("arena", "Execution Arena", "elite", ["blocks", "stairs"], 2, 1, {
        enemyId: "elite",
      }),
      r("stairs", "Executioner's Stair", "stairs", ["arena"], 3, 1, {
        requiresRoomClear: "arena",
      }),
    ],
    0,
  ),
  floor(
    8,
    "The Sealed Names",
    "The Old Crypt",
    [
      r("entry", "Crypt Mouth", "entry", ["ossuary"], 0, 1),
      r("ossuary", "Ossuary", "combat", ["entry", "library", "chapel"], 1, 1, {
        enemyId: "knight",
      }),
      r("library", "Mortuary Library", "lore", ["ossuary", "secret"], 1, 2),
      r("secret", "Sealed Crypt", "treasure", ["library"], 2, 2, {
        secret: true,
        requiresKey: "key",
        treasureId: "floor8-secret",
      }),
      r("chapel", "Old Chapel", "shrine", ["ossuary", "stairs"], 2, 1),
      r("stairs", "Bone Stair", "stairs", ["chapel"], 3, 1, {
        requiresRoomClear: "ossuary",
      }),
    ],
    1,
  ),
  floor(
    9,
    "The Breathless Vault",
    "The Old Crypt",
    [
      r("entry", "Statue Hall", "entry", ["vault"], 0, 1),
      r(
        "vault",
        "Breathless Vault",
        "combat",
        ["entry", "grave", "camp"],
        1,
        1,
        { enemyId: "wraith" },
      ),
      r("grave", "Kingless Grave", "event", ["vault", "secret"], 1, 0, {
        eventId: "empty-crown",
      }),
      r("secret", "Hidden Ossuary", "lore", ["grave"], 2, 0, { secret: true }),
      r("camp", "Last Campfire", "campfire", ["vault", "stairs"], 2, 1),
      r("stairs", "Void Stair", "stairs", ["camp"], 3, 1, {
        requiresRoomClear: "vault",
      }),
    ],
    1,
  ),
  floor(
    10,
    "The Empty Stair",
    "The Empty Stair",
    [
      r("entry", "Sealed Chamber", "entry", ["inscription"], 0, 1),
      r(
        "inscription",
        "First Inscription",
        "lore",
        ["entry", "chains", "altar"],
        1,
        1,
      ),
      r("altar", "Execution Altar", "shrine", ["inscription"], 1, 0),
      r("chains", "Giant Chains", "combat", ["inscription", "door"], 2, 1, {
        enemyId: "knight",
      }),
      r("door", "The Final Cell", "boss", ["chains", "stairs"], 3, 1, {
        enemyId: "boss",
        requiresRoomClear: "chains",
      }),
      r("stairs", "The Empty Stair", "stairs", ["door"], 4, 1, {
        requiresRoomClear: "door",
      }),
    ],
    0,
  ),
];

export const floorById = (id: number) => FLOORS[id - 1];
export const emptyRecord = (totalSecrets = 0): FloorRecord => ({
  cleared: false,
  timesCleared: 0,
  bestRoomsExplored: 0,
  secretsFound: 0,
  totalSecrets,
  bossDefeated: false,
  enemiesDefeated: 0,
  eliteDefeated: false,
});
export const emptyExploration = (): FloorExploration => ({
  discoveredRooms: [],
  clearedRooms: [],
  openedTreasures: [],
  discoveredSecrets: [],
});
export function ensureFloorState(s: GameState, id: number) {
  s.floorRecords[id] ??= emptyRecord(floorById(id).secretsTotal);
  s.floorExploration[id] ??= emptyExploration();
  return s.floorExploration[id];
}
export function enterFloor(
  s: GameState,
  id: number,
  mode: "ascent" | "replay",
) {
  const def = floorById(id);
  s.towerMode = mode;
  s.selectedFloor = id;
  s.floor = id;
  s.currentRoomId = def.entryRoomId;
  s.runClearedRooms = [];
  s.room = 0;
  s.inTower = true;
  s.screen = "tower";
  const ex = ensureFloorState(s, id);
  if (!ex.discoveredRooms.includes(def.entryRoomId))
    ex.discoveredRooms.push(def.entryRoomId);
}
export function discoverRoom(s: GameState, roomId: string) {
  const ex = ensureFloorState(s, s.selectedFloor);
  if (!ex.discoveredRooms.includes(roomId)) ex.discoveredRooms.push(roomId);
  const room = floorById(s.selectedFloor).rooms.find((x) => x.id === roomId)!;
  if (room.secret && !ex.discoveredSecrets.includes(roomId))
    ex.discoveredSecrets.push(roomId);
  const rec = s.floorRecords[s.selectedFloor];
  rec.bestRoomsExplored = Math.max(
    rec.bestRoomsExplored,
    ex.discoveredRooms.length,
  );
  rec.secretsFound = ex.discoveredSecrets.length;
  s.currentRoomId = roomId;
}
export function clearRoom(s: GameState, roomId: string) {
  const ex = ensureFloorState(s, s.selectedFloor);
  if (!ex.clearedRooms.includes(roomId)) ex.clearedRooms.push(roomId);
  if (!s.runClearedRooms.includes(roomId)) s.runClearedRooms.push(roomId);
}
export function explorationPercent(s: GameState, id: number) {
  const def = floorById(id),
    ex = ensureFloorState(s, id);
  return Math.round((ex.discoveredRooms.length / def.rooms.length) * 100);
}
export function canEnterFloor(s: GameState, id: number) {
  return id <= Math.min(10, Math.max(s.highestFloor, s.currentAscentFloor));
}
export function completeSelectedFloor(s: GameState) {
  const id = s.selectedFloor,
    rec = s.floorRecords[id];
  rec.cleared = true;
  rec.timesCleared++;
  rec.bestRoomsExplored = Math.max(
    rec.bestRoomsExplored,
    s.floorExploration[id].discoveredRooms.length,
  );
  if (s.towerMode === "ascent") {
    s.highestFloor = Math.max(s.highestFloor, Math.min(10, id + 1));
    s.currentAscentFloor = Math.max(s.currentAscentFloor, Math.min(10, id + 1));
  }
  s.inTower = false;
  s.screen = "tower-record";
}
export function uniqueRewardAvailable(s: GameState, key: string) {
  return !s.uniqueRewardsClaimed[key];
}
export function claimUniqueReward(s: GameState, key: string) {
  s.uniqueRewardsClaimed[key] = true;
}
