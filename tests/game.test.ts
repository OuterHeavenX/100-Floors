import { describe, expect, it } from "vitest";
import {
  RNG,
  attackOf,
  addItem,
  damage,
  defenseOf,
  dexterityOf,
  equip,
  freshGame,
  gainRewards,
  migrate,
  rewardEnemyForBattle,
} from "../src/core";
import { ENEMIES, ITEMS } from "../src/data";
import {
  FLOORS,
  completeSelectedFloor,
  enterFloor,
  explorationPercent,
} from "../src/tower";
import {
  crossOfAshAvailable,
  evaluateFloorChallenges,
  recruitMirelle,
  recruitSeraphine,
} from "../src/party";

describe("combat", () => {
  it("calculates deterministic physical damage", () =>
    expect(damage(14, 5, new RNG(7))).toBe(17));
  it("applies weakness and resistance", () => {
    const base = damage(20, 5, new RNG(3));
    expect(damage(20, 5, new RNG(3), "fire", "fire")).toBe(Math.floor(base * 1.5));
    expect(damage(20, 5, new RNG(3), "physical", undefined, "physical")).toBe(Math.floor(base * .55));
  });
  it("guard halves damage", () => {
    const a = damage(20, 5, new RNG(1));
    expect(damage(20, 5, new RNG(1), "physical", undefined, undefined, true)).toBe(Math.floor(a * .5));
  });
  it("seeded RNG repeats", () => expect(new RNG(42).next()).toBe(new RNG(42).next()));
});

describe("progression", () => {
  it("grants XP JP gold and guaranteed boss loot", () => {
    const s = freshGame();
    gainRewards(s, structuredClone(ENEMIES.boss), new RNG(1));
    expect(s.character.jp).toBe(75);
    expect(s.character.gold).toBe(310);
    expect(s.character.inventory.some(i => i.id === "bloodstone")).toBe(true);
  });
  it("levels and grows stats", () => {
    const s = freshGame();
    gainRewards(s, { ...structuredClone(ENEMIES.boss), xp: 100 });
    expect(s.character.level).toBe(2);
    expect(s.character.stats.maxHp).toBe(114);
  });
  it("equipment changes stats", () => {
    const s = freshGame();
    s.character.inventory.push({ ...ITEMS.nightfang });
    expect(equip(s.character, "nightfang")).toBe(true);
    expect(attackOf(s.character)).toBe(27);
    expect(defenseOf(s.character)).toBe(10);
    expect(dexterityOf(s.character)).toBe(13);
  });
  it("Bloodstone heals after battle", () => {
    const s = freshGame();
    s.character.inventory.push({ ...ITEMS.bloodstone });
    equip(s.character, "bloodstone");
    s.character.hp = 50;
    gainRewards(s, structuredClone(ENEMIES.rat), new RNG(2));
    expect(s.character.hp).toBe(55);
  });
  it("does not grant unique boss drops twice", () => {
    const s = freshGame();
    expect(rewardEnemyForBattle(s, ENEMIES.boss).drops).toHaveLength(2);
    s.uniqueRewardsClaimed["floor10-boss-first-clear"] = true;
    expect(rewardEnemyForBattle(s, ENEMIES.boss).drops).toHaveLength(0);
  });
  it("protects the Floor 20 unique boss reward", () => {
    const s = freshGame();
    expect(rewardEnemyForBattle(s, ENEMIES.gardenboss).drops).toHaveLength(2);
    s.uniqueRewardsClaimed["floor20-gardener-first-clear"] = true;
    expect(rewardEnemyForBattle(s, ENEMIES.gardenboss).drops).toHaveLength(0);
  });
  it("stacks consumables", () => {
    const s = freshGame();
    addItem(s.character, ITEMS.potion);
    expect(s.character.inventory.filter(i => i.id === "potion")).toHaveLength(1);
    expect(s.character.inventory.find(i => i.id === "potion")?.qty).toBe(2);
  });
});

describe("party", () => {
  it("recruits Seraphine without duplication", () => {
    const s = freshGame();
    expect(recruitSeraphine(s)).toBe(true);
    expect(recruitSeraphine(s)).toBe(false);
    expect(s.companions).toHaveLength(1);
    expect(s.activeParty).toContain("seraphine");
  });
  it("unlocks Cross of Ash through affinity", () => {
    const s = freshGame();
    recruitSeraphine(s);
    s.partyAffinity.seraphine = 3;
    expect(crossOfAshAvailable(s)).toBe(true);
  });
  it("recruits Mirelle as the third party member hook", () => {
    const s = freshGame();
    recruitSeraphine(s);
    expect(recruitMirelle(s)).toBe(true);
    expect(s.companions.map(m => m.id)).toEqual(["seraphine", "mirelle"]);
  });
});

describe("tower exploration and challenges", () => {
  it("contains twenty handcrafted floors", () => {
    expect(FLOORS).toHaveLength(20);
    expect(FLOORS[10].region).toBe("The Dead Gardens");
    expect(FLOORS[19].name).toBe("The Garden Throne");
  });
  it("replay cannot lower ascent progress", () => {
    const s = freshGame();
    s.highestFloor = 12;
    s.currentAscentFloor = 12;
    s.floorRecords[1].cleared = true;
    enterFloor(s, 1, "replay");
    completeSelectedFloor(s);
    expect(s.highestFloor).toBe(12);
    expect(s.currentAscentFloor).toBe(12);
  });
  it("awards challenges once", () => {
    const s = freshGame();
    enterFloor(s, 1, "ascent");
    s.floorExploration[1].discoveredRooms = FLOORS[0].rooms.map(r => r.id);
    s.runClearedRooms = FLOORS[0].rooms.filter(r => ["combat", "elite", "boss"].includes(r.type)).map(r => r.id);
    s.runUsedPotion = false;
    const first = evaluateFloorChallenges(s, 1);
    const second = evaluateFloorChallenges(s, 1);
    expect(first).toHaveLength(3);
    expect(second).toHaveLength(0);
    expect(explorationPercent(s, 1)).toBe(100);
  });
});

describe("save schema", () => {
  it("migrates v3 and validates saves", () => {
    expect(migrate(freshGame()).saveVersion).toBe(3);
    expect(() => migrate({})).toThrow();
  });
  it("migrates an existing v2 save without losing progression", () => {
    const v2 = freshGame() as any;
    v2.saveVersion = 2;
    delete v2.companions;
    delete v2.activeParty;
    delete v2.partyAffinity;
    delete v2.completedChallenges;
    delete v2.runUsedPotion;
    delete v2.runDamageTaken;
    v2.character.level = 9;
    v2.character.jp = 77;
    v2.highestFloor = 10;
    const migrated = migrate(JSON.parse(JSON.stringify(v2)));
    expect(migrated.saveVersion).toBe(3);
    expect(migrated.character.level).toBe(9);
    expect(migrated.character.jp).toBe(77);
    expect(migrated.floorRecords[20]).toBeDefined();
    expect(migrated.companions).toEqual([]);
  });
  it("retains flags and checkpoint through JSON", () => {
    const s = freshGame();
    s.eventFlags.helpedKnight = true;
    s.checkpoint = 10;
    const x = migrate(JSON.parse(JSON.stringify(s)));
    expect(x.eventFlags.helpedKnight).toBe(true);
    expect(x.checkpoint).toBe(10);
  });
});
