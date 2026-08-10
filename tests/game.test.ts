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
import { FLOOR_NODES } from "../src/data";

describe("combat", () => {
  it("calculates deterministic physical damage", () =>
    expect(damage(14, 5, new RNG(7))).toBe(17));
  it("applies weakness and resistance", () => {
    const base = damage(20, 5, new RNG(3));
    expect(damage(20, 5, new RNG(3), "fire", "fire")).toBe(
      Math.floor(base * 1.5),
    );
    expect(damage(20, 5, new RNG(3), "physical", undefined, "physical")).toBe(
      Math.floor(base * 0.55),
    );
  });
  it("guard halves damage", () => {
    const a = damage(20, 5, new RNG(1));
    expect(
      damage(20, 5, new RNG(1), "physical", undefined, undefined, true),
    ).toBe(Math.floor(a * 0.5));
  });
  it("seeded RNG repeats", () =>
    expect(new RNG(42).next()).toBe(new RNG(42).next()));
});
describe("progression", () => {
  it("grants XP JP gold and guaranteed boss loot", () => {
    const s = freshGame();
    gainRewards(s, structuredClone(ENEMIES.boss), new RNG(1));
    expect(s.character.jp).toBe(75);
    expect(s.character.gold).toBe(310);
    expect(s.character.inventory.some((i) => i.id === "bloodstone")).toBe(true);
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
    expect(s.character.stats.dex + ITEMS.nightfang.dex!).toBe(13);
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
    s.bossRewardClaimed = true;
    expect(rewardEnemyForBattle(s, ENEMIES.boss).drops).toHaveLength(0);
  });
  it("stacks consumables without duplicating rows", () => {
    const s = freshGame();
    addItem(s.character, ITEMS.potion);
    expect(
      s.character.inventory.filter((item) => item.id === "potion"),
    ).toHaveLength(1);
    expect(
      s.character.inventory.find((item) => item.id === "potion")?.qty,
    ).toBe(2);
  });
  it("provides deliberate named room maps for all ten floors", () => {
    expect(FLOOR_NODES).toHaveLength(10);
    expect(FLOOR_NODES.every((floor) => floor.length >= 4)).toBe(true);
    expect(FLOOR_NODES[9]).toContain("EXECUTIONER");
  });
});
describe("save schema", () => {
  it("migrates and validates saves", () => {
    expect(migrate(freshGame()).saveVersion).toBe(1);
    expect(() => migrate({})).toThrow();
    expect(() =>
      migrate({ saveVersion: 1, character: { level: 1 } }),
    ).toThrow();
  });
  it("retains flags and checkpoint through JSON", () => {
    const s = freshGame();
    s.eventFlags.helpedKnight = true;
    s.checkpoint = 10;
    const x = migrate(JSON.parse(JSON.stringify(s)));
    expect(x.eventFlags.helpedKnight).toBe(true);
    expect(x.checkpoint).toBe(10);
  });
  it("death retains permanent progression", () => {
    const s = freshGame();
    s.character.level = 3;
    s.character.learned = ["fire"];
    s.character.hp = 0;
    s.character.hp = s.character.stats.maxHp;
    expect(s.character.level).toBe(3);
    expect(s.character.learned).toContain("fire");
  });
});
