import type { Element, Enemy, GameState, Item, Player } from "./types";
import { ENEMIES, ITEMS } from "./data";
import { createSeraphine } from "./party";
import {
  claimUniqueReward,
  clearRoom,
  emptyExploration,
  emptyRecord,
  floorById,
  FLOORS,
  uniqueRewardAvailable,
} from "./tower";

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
    stats: { maxHp: 100, maxMp: 20, str: 10, def: 8, mag: 6, spr: 7, dex: 9, luck: 5 },
    equipment: { weapon: "rusted", head: null, body: "coat", hands: null, boots: null, accessory1: null, accessory2: null, relic: null },
    inventory: [{ ...ITEMS.rusted }, { ...ITEMS.coat }, { ...ITEMS.potion }],
    learned: [],
    active: [],
    statuses: [],
  };
  return {
    saveVersion: 3,
    character: p,
    companions: [],
    activeParty: [],
    partyAffinity: {},
    completedChallenges: [],
    screen: "opening",
    floor: 1,
    highestFloor: 1,
    checkpoint: 0,
    room: 0,
    inTower: false,
    bestiary: {},
    eventFlags: {},
    town: { level: 0, unlocks: [] },
    settings: { master: .8, music: .5, sfx: .7, reducedMotion: false, shake: true, damageNumbers: true, textSpeed: 1, uiScale: 1 },
    playtime: 0,
    bossRewardClaimed: false,
    floorRecords: Object.fromEntries(FLOORS.map(def => [def.id, emptyRecord(def.secretsTotal)])),
    floorExploration: Object.fromEntries(FLOORS.map(def => [def.id, emptyExploration()])),
    uniqueRewardsClaimed: {},
    towerMode: "ascent",
    currentAscentFloor: 1,
    selectedFloor: 1,
    currentRoomId: "entry",
    runClearedRooms: [],
    runUsedPotion: false,
    runDamageTaken: 0,
  };
}

export function attackOf(p: Player) {
  let n = p.stats.str;
  for (const id of Object.values(p.equipment)) if (id) n += ITEMS[id]?.atk || 0;
  if (p.equipment.relic === "bloodstone" && p.hp < p.stats.maxHp * .25) n = Math.floor(n * 1.2);
  return n;
}
export function defenseOf(p: Player) {
  let n = p.stats.def;
  for (const id of Object.values(p.equipment)) if (id) n += ITEMS[id]?.def || 0;
  return n;
}
export function dexterityOf(p: Player) {
  let n = p.stats.dex;
  for (const id of Object.values(p.equipment)) if (id) n += ITEMS[id]?.dex || 0;
  return n;
}
export function damage(power:number,def:number,rng:RNG,element:Element="physical",weak?:Element,resist?:Element,guard=false){
  let d=Math.max(1,Math.floor(power*1.55-def*.72+(rng.next()*5-2)));
  if(element===weak)d=Math.floor(d*1.5);
  if(element===resist)d=Math.floor(d*.55);
  if(guard)d=Math.floor(d*.5);
  return d;
}
export function enemyForFloor(f:number):Enemy{
  const ids=["rat","bone","slime","bat","wraith","acolyte","elite","knight","wraith","boss","thornhusk","moonmoth","vineknight","gardenwraith","dryad","stag","rootbeast","belladonna","verdantelite","gardenboss"];
  return structuredClone(ENEMIES[ids[Math.max(0,Math.min(ids.length-1,f-1))]]);
}
export function gainRewards(s:GameState,e:Enemy,rng=new RNG()){
  const p=s.character;p.xp+=e.xp;p.jp+=e.jp;p.gold+=e.gold;const found:string[]=[];
  for(const d of e.drops)if(rng.next()<d.chance){addItem(p,ITEMS[d.id]);found.push(ITEMS[d.id].name);}
  while(p.xp>=p.level*80){p.xp-=p.level*80;p.level++;p.stats.maxHp+=14;p.stats.maxMp+=3;p.stats.str+=2;p.stats.def+=2;p.stats.mag++;p.stats.spr++;p.stats.dex++;p.hp=p.stats.maxHp;p.mp=p.stats.maxMp;}
  if(p.equipment.relic==="bloodstone")p.hp=Math.min(p.stats.maxHp,p.hp+Math.ceil(p.stats.maxHp*.05));
  if(p.equipment.relic==="heartseed"&&s.selectedFloor>=11)p.hp=Math.min(p.stats.maxHp,p.hp+Math.ceil(p.stats.maxHp*.08));
  return found;
}
export function addItem(player:Player,item:Item){
  if(!item.slot){const existing=player.inventory.find(entry=>entry.id===item.id);if(existing){existing.qty=(existing.qty??1)+(item.qty??1);return;}}
  player.inventory.push({...item,qty:item.qty??1});
}
export function rewardEnemyForBattle(s:GameState,enemy:Enemy){
  const rewardEnemy=structuredClone(enemy);
  if(enemy.id==="boss"&&(s.bossRewardClaimed||s.uniqueRewardsClaimed["floor10-boss-first-clear"])) rewardEnemy.drops=[];
  if(enemy.id==="elite"&&s.uniqueRewardsClaimed["floor7-elite-nightfang-first"]) rewardEnemy.drops=rewardEnemy.drops.filter(d=>d.id!=="nightfang");
  if(enemy.id==="verdantelite"&&s.uniqueRewardsClaimed["floor19-briar-saint-first"]) rewardEnemy.drops=rewardEnemy.drops.filter(d=>d.id!=="thornblade");
  if(enemy.id==="gardenboss"&&s.uniqueRewardsClaimed["floor20-gardener-first-clear"]) rewardEnemy.drops=[];
  return rewardEnemy;
}
export function settleBattleVictory(s:GameState,enemy:Enemy,rng=new RNG()){
  s.bestiary[enemy.id]??={seen:1,kills:0};s.bestiary[enemy.id].kills++;
  const found=gainRewards(s,rewardEnemyForBattle(s,enemy),rng);
  const record=s.floorRecords[s.selectedFloor];record.enemiesDefeated++;
  if(s.combatRoomId)clearRoom(s,s.combatRoomId);
  let firstElite=false,firstBoss=false,firstGardenElite=false,firstGardenBoss=false;
  if(enemy.id==="elite"&&uniqueRewardAvailable(s,"floor7-elite-nightfang-first")){claimUniqueReward(s,"floor7-elite-nightfang-first");record.eliteDefeated=true;firstElite=true;}
  if(enemy.id==="boss"&&uniqueRewardAvailable(s,"floor10-boss-first-clear")){
    claimUniqueReward(s,"floor10-boss-first-clear");s.bossRewardClaimed=true;s.checkpoint=Math.max(s.checkpoint,10);s.town.level=Math.max(s.town.level,1);s.town.unlocks=Array.from(new Set([...s.town.unlocks,"Relic Scholar","Forbidden Arts"]));s.eventFlags.executionerDefeated=true;record.bossDefeated=true;firstBoss=true;
  }
  if(enemy.id==="verdantelite"&&uniqueRewardAvailable(s,"floor19-briar-saint-first")){claimUniqueReward(s,"floor19-briar-saint-first");record.eliteDefeated=true;firstGardenElite=true;}
  if(enemy.id==="gardenboss"&&uniqueRewardAvailable(s,"floor20-gardener-first-clear")){
    claimUniqueReward(s,"floor20-gardener-first-clear");s.checkpoint=Math.max(s.checkpoint,20);s.town.level=Math.max(s.town.level,2);s.town.unlocks=Array.from(new Set([...s.town.unlocks,"Garden Archive","Verdant Arts"]));s.eventFlags.gardenerDefeated=true;record.bossDefeated=true;firstGardenBoss=true;
  }
  return{found,firstElite,firstBoss,firstGardenElite,firstGardenBoss};
}
export function returnAfterDefeat(s:GameState){
  const lost=Math.min(s.character.gold,Math.floor(s.character.gold*.1));s.character.gold-=lost;
  for(const member of [s.character,...s.companions]){member.hp=member.stats.maxHp;member.mp=member.stats.maxMp;member.statuses=[];}
  s.inTower=false;s.screen="town";s.battle=undefined;s.combatRoomId=undefined;return lost;
}
export function escapeBattle(s:GameState){s.battle=undefined;s.screen="tower";s.combatRoomId=undefined;}
export function equip(p:Player,id:string){const item=p.inventory.find(i=>i.id===id);if(!item?.slot)return false;p.equipment[item.slot]=id;return true;}

export function migrate(raw:unknown):GameState{
  if(!raw||typeof raw!=="object")throw new Error("Invalid save");
  const s=raw as GameState,p=s.character;
  if(![1,2,3].includes(s.saveVersion)||!p||typeof p.level!=="number"||typeof p.hp!=="number"||typeof p.gold!=="number"||!p.stats||!p.equipment||!Array.isArray(p.inventory)||!Array.isArray(p.learned)||!Array.isArray(p.active)||!s.eventFlags||!s.town||!s.settings)throw new Error("Missing or invalid save fields");
  const base=freshGame();
  const migrated:GameState={
    ...base,...s,saveVersion:3,
    character:{...base.character,...p,stats:{...base.character.stats,...p.stats},equipment:{...base.character.equipment,...p.equipment},statuses:Array.isArray(p.statuses)?p.statuses:[]},
    companions:Array.isArray(s.companions)?s.companions:[],
    activeParty:Array.isArray(s.activeParty)?s.activeParty:[],
    partyAffinity:s.partyAffinity??{},completedChallenges:Array.isArray(s.completedChallenges)?s.completedChallenges:[],
    settings:{...base.settings,...s.settings},town:{...base.town,...s.town},
    floorRecords:s.floorRecords??{},floorExploration:s.floorExploration??{},uniqueRewardsClaimed:s.uniqueRewardsClaimed??{},
    towerMode:s.towerMode??"ascent",currentAscentFloor:s.currentAscentFloor??Math.min(FLOORS.length,s.highestFloor),selectedFloor:s.selectedFloor??Math.min(FLOORS.length,s.floor),currentRoomId:s.currentRoomId??"entry",runClearedRooms:Array.isArray(s.runClearedRooms)?s.runClearedRooms:[],runUsedPotion:s.runUsedPotion??false,runDamageTaken:s.runDamageTaken??0,
  };
  if(s.saveVersion===1){
    const clearedThrough=s.checkpoint>=10?10:Math.max(0,s.highestFloor-1);
    for(let id=1;id<=10;id++){migrated.floorRecords[id]=emptyRecord(floorById(id).secretsTotal);migrated.floorExploration[id]=emptyExploration();if(id<=clearedThrough){migrated.floorRecords[id].cleared=true;migrated.floorRecords[id].timesCleared=1;}}
    if(s.checkpoint>=10||s.bossRewardClaimed){migrated.floorRecords[10].cleared=true;migrated.floorRecords[10].timesCleared=Math.max(1,migrated.floorRecords[10].timesCleared);migrated.floorRecords[10].bossDefeated=true;migrated.uniqueRewardsClaimed["floor10-boss-first-clear"]=true;}
    if((s.bestiary.elite?.kills??0)>0||s.character.inventory.some(item=>item.id==="nightfang")){migrated.floorRecords[7].eliteDefeated=true;migrated.uniqueRewardsClaimed["floor7-elite-nightfang-first"]=true;}
  }
  for(const def of FLOORS){migrated.floorRecords[def.id]??=emptyRecord(def.secretsTotal);migrated.floorExploration[def.id]??=emptyExploration();}
  migrated.bossRewardClaimed=Boolean(migrated.bossRewardClaimed||migrated.uniqueRewardsClaimed["floor10-boss-first-clear"]);
  const floor10Cleared=Boolean(migrated.checkpoint>=10||migrated.bossRewardClaimed||migrated.floorRecords[10]?.cleared);
  if(floor10Cleared){migrated.highestFloor=Math.max(migrated.highestFloor,11);migrated.currentAscentFloor=Math.max(migrated.currentAscentFloor,11);if(!migrated.companions.some(member=>member.id==="seraphine")){const seraphine=createSeraphine();migrated.companions.push(seraphine);migrated.activeParty=Array.from(new Set([...migrated.activeParty,"seraphine"])).slice(0,2);migrated.partyAffinity.seraphine??=0;for(const id of ["ashmace","oathmail","oathshield"]){if(!migrated.character.inventory.some(item=>item.id===id))migrated.character.inventory.push({...ITEMS[id]});}}}
  if(migrated.checkpoint>=20||migrated.uniqueRewardsClaimed["floor20-gardener-first-clear"]){migrated.floorRecords[20].cleared=true;migrated.floorRecords[20].bossDefeated=true;migrated.currentAscentFloor=Math.max(migrated.currentAscentFloor,20);migrated.highestFloor=Math.max(migrated.highestFloor,20);}
  return migrated;
}
export const SaveManager={
  key:"100-floors-autosave",
  save(s:GameState){localStorage.setItem(this.key,JSON.stringify(s));},
  load(){const x=localStorage.getItem(this.key);return x?migrate(JSON.parse(x)):null;},
  has(){return !!localStorage.getItem(this.key);},
  manual(s:GameState,n:number){localStorage.setItem(`100-floors-slot-${n}`,JSON.stringify(s));},
  loadSlot(n:number){const x=localStorage.getItem(`100-floors-slot-${n}`);return x?migrate(JSON.parse(x)):null;},
};
