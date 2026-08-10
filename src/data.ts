import type {Enemy,Item} from './types';
export const ITEMS:Record<string,Item>={
 rusted:{id:'rusted',name:'Rusted Sword',slot:'weapon',rarity:'Common',atk:4,price:8,description:'A tired blade. It still remembers war.'},
 coat:{id:'coat',name:'Worn Coat',slot:'body',rarity:'Common',def:2,price:5,description:'Thin wool against a deepening cold.'},
 potion:{id:'potion',name:'Red Potion',rarity:'Common',price:15,qty:1,description:'Restores 45 HP.'},
 fang:{id:'fang',name:'Rat Fang',rarity:'Common',price:4,description:'A stained cellar trophy.'},
 iron:{id:'iron',name:'Cellar Iron',rarity:'Fine',price:12,description:'Smithing material scavenged below.'},
 nightfang:{id:'nightfang',name:'Nightfang',slot:'weapon',rarity:'Rare',atk:17,dex:4,price:120,description:'Critical hits restore 3 HP.',effect:'critHeal'},
 bloodstone:{id:'bloodstone',name:'Bloodstone',slot:'relic',rarity:'Epic',price:300,description:'Recover 5% HP after battle. Below 25% HP: STR +20%. Healing magic -30%.',effect:'bloodstone'},
 helm:{id:'helm',name:'Gaoler Helm',slot:'head',rarity:'Fine',def:4,price:45,description:'Its visor will not open.'},
 key:{id:'key',name:'Executioner Key',rarity:'Relic',price:0,description:'Cold enough to numb the hand.'}
};
const E=(id:string,name:string,level:number,hp:number,str:number,def:number,dex:number,xp:number,jp:number,gold:number,extra:Partial<Enemy>={}):Enemy=>({id,name,level,hp,maxHp:hp,str,def,mag:6,spr:6,dex,xp,jp,gold,drops:[{id:'fang',chance:.35},{id:'iron',chance:.12}],...extra});
export const ENEMIES:Record<string,Enemy>={
 rat:E('rat','Grave Rat',1,34,8,3,13,18,4,12,{status:'bleed'}),
 bone:E('bone','Bone Walker',2,55,11,7,7,25,5,16,{weak:'holy'}),
 slime:E('slime','Cellar Slime',3,72,10,13,4,31,6,18,{weak:'fire',resist:'physical'}),
 bat:E('bat','Hollow Bat',4,48,13,5,18,38,7,21),
 wraith:E('wraith','Chain Wraith',5,86,15,8,11,48,9,28,{status:'weakness',resist:'dark'}),
 knight:E('knight','Grave Knight',6,125,20,17,5,65,11,38,{weak:'holy'}),
 acolyte:E('acolyte','Cursed Acolyte',7,110,18,10,12,72,13,44,{status:'poison',weak:'physical'}),
 elite:E('elite','The Chained Executioner',8,260,25,19,8,155,30,110,{elite:true,drops:[{id:'nightfang',chance:1}]}),
 boss:E('boss','The Executioner',10,480,31,22,10,350,75,260,{boss:true,weak:'holy',drops:[{id:'bloodstone',chance:1},{id:'key',chance:1}]})
};
export const ABILITIES=[
 {id:'power',name:'Power Strike',tree:'Swordsmanship',cost:5,mp:3,text:'150% physical damage.'},{id:'double',name:'Double Slash',tree:'Swordsmanship',cost:9,mp:5,text:'Two quick strikes.'},{id:'counter',name:'Counter',tree:'Swordsmanship',cost:12,mp:0,text:'Reaction: retaliate when struck.'},{id:'armor',name:'Armor Break',tree:'Swordsmanship',cost:14,mp:6,text:'Damage and Weakness.'},
 {id:'fire',name:'Fire',tree:'Pyromancy',cost:6,mp:5,text:'Fire magic; burns.'},{id:'fire2',name:'Fire II',tree:'Pyromancy',cost:15,mp:9,text:'Strong fire magic.'},{id:'burnblade',name:'Burning Blade',tree:'Pyromancy',cost:12,mp:6,text:'Fire-coated physical strike.'},
 {id:'heal',name:'Heal',tree:'Holy Arts',cost:6,mp:5,text:'Restore HP.'},{id:'cure',name:'Cure',tree:'Holy Arts',cost:8,mp:4,text:'Remove harmful status.'},{id:'holy',name:'Holy',tree:'Holy Arts',cost:16,mp:10,text:'Holy magic.'},
 {id:'drain',name:'Drain',tree:'Forbidden Arts',cost:18,mp:8,text:'Dark damage; restore HP.',hidden:true},{id:'blood',name:'Blood Blade',tree:'Forbidden Arts',cost:22,mp:0,text:'Spend HP for dark damage.',hidden:true}
];
export const FLOOR_TEXT=['The sealed gate groans open.','Bone dust coats the old cells.','Sewer runoff glows below.','A shrine survives in the dark.','A blind merchant rings a bell.','The chains begin to whisper.','A chopping block bars the path.','Three passages descend at once.','The tower drinks every sound.','The final cell has no door.'];
export const EVENTS=[
 ['A wounded knight leans against the wall.','Help him','Rob him'],['A child-sized coffin rattles softly.','Open it','Walk away'],['Ash forms a crown around a dead candle.','Light it','Scatter it'],['A prisoner offers a silver tooth for water.','Give potion','Refuse'],['Names cover the wall. One is yours.','Touch it','Erase it'],['A chained book breathes through its pages.','Read','Burn'],['A dry fountain smells of roses.','Drink','Drop a coin'],['A headless statue points downward.','Search base','Pray'],['A bell rings somewhere behind the stone.','Answer','Stay silent'],['A knight kneels before an empty suit of armor.','Speak','Take armor']
];
