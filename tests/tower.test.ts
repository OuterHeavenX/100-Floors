import { describe, expect, it } from "vitest";
import { ENEMIES } from "../src/data";
import {
  escapeBattle,
  freshGame,
  migrate,
  returnAfterDefeat,
  settleBattleVictory,
} from "../src/core";
import {
  canEnterFloor,
  completeSelectedFloor,
  discoverRoom,
  enterFloor,
  explorationPercent,
  FLOORS,
} from "../src/tower";

const legacySave = () => {
  const current = freshGame() as any;
  current.saveVersion = 1;
  current.level = undefined;
  for (const key of [
    "floorRecords",
    "floorExploration",
    "uniqueRewardsClaimed",
    "towerMode",
    "currentAscentFloor",
    "selectedFloor",
    "currentRoomId",
    "runClearedRooms",
    "companions",
    "activeParty",
    "partyAffinity",
    "completedChallenges",
    "runUsedPotion",
    "runDamageTaken",
  ]) delete current[key];
  return current;
};
const countItem = (s: ReturnType<typeof freshGame>, id: string) =>
  s.character.inventory.filter((item) => item.id === id).reduce((n, item) => n + (item.qty ?? 1), 0);

describe("save v3 migration", () => {
  it("migrates a v1 save while preserving Level, XP and JP", () => {
    const old = legacySave();
    old.character.level = 6;
    old.character.xp = 37;
    old.character.jp = 44;
    const s = migrate(old);
    expect(s.saveVersion).toBe(3);
    expect([s.character.level, s.character.xp, s.character.jp]).toEqual([6, 37, 44]);
  });
  it("infers old Floor 10 boss completion and unlocks Floor 11", () => {
    const old = legacySave();
    old.highestFloor = 10;
    old.checkpoint = 10;
    old.bossRewardClaimed = true;
    old.town.level = 1;
    const s = migrate(old);
    expect(s.floorRecords[10].cleared).toBe(true);
    expect(s.floorRecords[10].bossDefeated).toBe(true);
    expect(s.uniqueRewardsClaimed["floor10-boss-first-clear"]).toBe(true);
    expect(s.currentAscentFloor).toBeGreaterThanOrEqual(11);
    expect(s.companions.some(member => member.id === "seraphine")).toBe(true);
  });
  it("does not reset inventory, equipment or learned abilities", () => {
    const old = legacySave();
    old.character.learned = ["fire"];
    old.character.equipment.weapon = "nightfang";
    old.character.inventory.push({ id: "nightfang", name: "Nightfang", rarity: "Rare", price: 1, slot: "weapon", description: "test" });
    const s = migrate(old);
    expect(s.character.learned).toContain("fire");
    expect(s.character.equipment.weapon).toBe("nightfang");
    expect(countItem(s, "nightfang")).toBe(1);
  });
});

describe("living floor records", () => {
  it("persists room and secret discovery through save hydration", () => {
    const s = freshGame();
    enterFloor(s, 2, "ascent");
    discoverRoom(s, "guard");
    discoverRoom(s, "brick");
    const loaded = migrate(JSON.parse(JSON.stringify(s)));
    expect(loaded.floorExploration[2].discoveredRooms).toContain("brick");
    expect(loaded.floorExploration[2].discoveredSecrets).toContain("brick");
  });
  it("persists floor clear records", () => {
    const s = freshGame();
    enterFloor(s, 1, "ascent");
    completeSelectedFloor(s);
    const loaded = migrate(JSON.parse(JSON.stringify(s)));
    expect(loaded.floorRecords[1].cleared).toBe(true);
    expect(loaded.floorRecords[1].timesCleared).toBe(1);
  });
  it("calculates exploration percentage", () => {
    const s = freshGame();
    enterFloor(s, 1, "ascent");
    discoverRoom(s, "cells");
    expect(explorationPercent(s, 1)).toBe(40);
  });
  it("contains twenty handcrafted graphs with 4–10 rooms", () => {
    expect(FLOORS).toHaveLength(20);
    expect(FLOORS.every((f) => f.rooms.length >= 4 && f.rooms.length <= 10)).toBe(true);
    expect(FLOORS[10].region).toBe("The Dead Gardens");
    expect(FLOORS[19].name).toBe("The Garden Throne");
  });
  it("only unlocks reached floors", () => {
    const s = freshGame();
    expect(canEnterFloor(s, 1)).toBe(true);
    expect(canEnterFloor(s, 2)).toBe(false);
    s.highestFloor = 3;
    expect(canEnterFloor(s, 3)).toBe(true);
    expect(canEnterFloor(s, 4)).toBe(false);
  });
});

describe("replay safety", () => {
  it("replaying Floor 1 never lowers highest floor or ascent", () => {
    const s = freshGame();
    s.highestFloor = 12;
    s.currentAscentFloor = 12;
    s.floorRecords[1].cleared = true;
    enterFloor(s, 1, "replay");
    completeSelectedFloor(s);
    expect(s.highestFloor).toBe(12);
    expect(s.currentAscentFloor).toBe(12);
  });
  it("keeps current ascent after a replay", () => {
    const s = freshGame();
    s.highestFloor = 6;
    s.currentAscentFloor = 6;
    s.floorRecords[2].cleared = true;
    enterFloor(s, 2, "replay");
    completeSelectedFloor(s);
    expect(s.currentAscentFloor).toBe(6);
  });
  it("Floor 7 rematch cannot duplicate guaranteed Nightfang", () => {
    const s = freshGame();
    s.floorRecords[7].cleared = true;
    enterFloor(s, 7, "replay");
    s.combatRoomId = "arena";
    settleBattleVictory(s, structuredClone(ENEMIES.elite));
    const first = countItem(s, "nightfang");
    enterFloor(s, 7, "replay");
    s.combatRoomId = "arena";
    settleBattleVictory(s, structuredClone(ENEMIES.elite));
    expect(countItem(s, "nightfang")).toBe(first);
  });
  it("Floor 10 rematch preserves unique rewards and grants normal rewards", () => {
    const s = freshGame();
    s.selectedFloor = 10;
    s.combatRoomId = "door";
    settleBattleVictory(s, structuredClone(ENEMIES.boss));
    const checkpoint = s.checkpoint, town = s.town.level, blood = countItem(s, "bloodstone"), key = countItem(s, "key"), jp = s.character.jp, gold = s.character.gold, level = s.character.level, xp = s.character.xp;
    enterFloor(s, 10, "replay");
    s.combatRoomId = "door";
    settleBattleVictory(s, structuredClone(ENEMIES.boss));
    expect(s.checkpoint).toBe(checkpoint);
    expect(s.town.level).toBe(town);
    expect(countItem(s, "bloodstone")).toBe(blood);
    expect(countItem(s, "key")).toBe(key);
    expect(s.character.jp).toBeGreaterThan(jp);
    expect(s.character.gold).toBeGreaterThan(gold);
    expect(s.character.level > level || s.character.xp > xp).toBe(true);
  });
  it("Floor 20 rematch cannot duplicate Heartseed or Garden Key", () => {
    const s = freshGame();
    s.selectedFloor = 20;
    s.combatRoomId = "throne";
    settleBattleVictory(s, structuredClone(ENEMIES.gardenboss));
    const heart = countItem(s, "heartseed"), key = countItem(s, "gardenkey");
    enterFloor(s, 20, "replay");
    s.combatRoomId = "throne";
    settleBattleVictory(s, structuredClone(ENEMIES.gardenboss));
    expect(countItem(s, "heartseed")).toBe(heart);
    expect(countItem(s, "gardenkey")).toBe(key);
  });
  it("replay kills continue Bestiary mastery", () => {
    const s = freshGame();
    s.floorRecords[1].cleared = true;
    enterFloor(s, 1, "replay");
    s.combatRoomId = "rats";
    settleBattleVictory(s, structuredClone(ENEMIES.rat));
    const kills = s.bestiary.rat.kills;
    enterFloor(s, 1, "replay");
    s.combatRoomId = "rats";
    settleBattleVictory(s, structuredClone(ENEMIES.rat));
    expect(s.bestiary.rat.kills).toBe(kills + 1);
  });
  it("death during replay returns safely without erasing discovery", () => {
    const s = freshGame();
    s.floorRecords[1].cleared = true;
    enterFloor(s, 1, "replay");
    discoverRoom(s, "cells");
    returnAfterDefeat(s);
    expect(s.screen).toBe("town");
    expect(s.floorExploration[1].discoveredRooms).toContain("cells");
  });
  it("escape leaves the combat room uncleared", () => {
    const s = freshGame();
    enterFloor(s, 1, "ascent");
    s.combatRoomId = "rats";
    escapeBattle(s);
    expect(s.runClearedRooms).not.toContain("rats");
    expect(s.floorExploration[1].clearedRooms).not.toContain("rats");
  });
});
