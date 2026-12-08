'use strict';
// ステージ（道・魔法陣・罠）・並び順・難易度（index.html から読みこむ。読みこむ順番に意味があるので、index.html の並びを変えないこと）
/* ---------------- 盤面（道・魔法陣・作業台・ボタン） ---------------- */
// ステージ：道（複数あれば敵が交互に出る）・魔法陣・罠マスの位置と、敵の体力の倍率
const STAGES=[
  // ===== 第1幕（1〜5面・10波）：基礎と1要素ずつの習得 =====
  // 1面：宵の回廊（基礎・12陣5罠、クリアで wood 解放）
  {name:'宵の回廊',king:'king_corridor',theme:'basic',note:'長い一本道',en:'Dusk Corridor',noteEn:'One long road',hp:1,spice:.5,bg:'img/stages/yoi.webp', // 背景の絵（道の位置に合わせて描いたもの。横450に合わせて上に揃える）
   paths:[[[-30,125],[375,125],[375,265],[75,265],[75,405],[425,405]]],
   field:[[75,195],[150,195],[225,195],[300,195],[150,335],[225,335],[300,335],[375,335],[115,470],[190,470],[265,470],[340,470]],
   mods:[{i:3,m:'power'},{i:5,m:'link',to:6}],
   traps:[[225,125],[375,195],[225,265],[75,335],[240,405]]},
  // 3面：螺旋の庭（群れと分裂・9陣6罠の罠＆範囲特化、クリアで light 解放）
  {name:'螺旋の庭',king:'king_garden',theme:'swarm',note:'渦を巻いて中心へ',en:'Spiral Garden',noteEn:'Winds into the center',hp:1.15,spice:.9,
   bg:'img/stages/garden.webp',
   paths:[[[-30,100],[390,100],[390,460],[60,460],[60,220],[270,220],[270,345]]],
   field:[[130,160],[200,160],[330,160],[330,296],[330,370],[130,290],[200,290],[130,372],[270,405]],
   mods:[{i:6,m:'haste'},{i:1,m:'link',to:5}],
   traps:[[120,100],[280,100],[390,280],[225,460],[60,340],[165,220]]},
  // 7面：双つの門（炎×氷の二門・12陣5罠、クリアで sound 解放）
  {name:'双つの門',king:{flame:'king_gates_flame',ice:'king_gates_ice'},theme:'siege',note:'上下ふたつの入口',en:'Twin Gates',noteEn:'Two entrances, top and bottom',hp:.85,spice:1,gates:['flame','ice'],
   bg:'img/stages/gates.webp',
   paths:[[[-30,95],[300,95],[300,190],[110,190],[110,290],[425,290]],[[-30,485],[300,485],[300,390],[110,390],[110,290],[425,290]]],
   field:[[130,142],[200,142],[130,438],[200,438],[190,240],[260,240],[190,340],[260,340],[370,150],[370,225],[370,355],[370,430]],
   mods:[{i:4,m:'power'},{i:1,m:'link',to:3}],
   traps:[[200,95],[200,485],[110,240],[110,340],[300,290]]},
  // 12面：三叉の谷（三門総力戦・12陣5罠、クリアで soul 解放）
  {name:'三叉の谷',king:'king_valley',theme:'finale',note:'三つの入口が真ん中で合流',en:'Three Forks',noteEn:'Three entrances merge',hp:.48,spice:1,gates:['volt','ice','poison'],
   bg:'img/stages/valley.webp',
   paths:[[[-30,95],[170,95],[170,290],[425,290]],[[-30,290],[425,290]],[[-30,485],[170,485],[170,290],[425,290]]],
   field:[[60,190],[120,190],[60,390],[120,390],[240,190],[320,190],[400,190],[240,390],[320,390],[400,390],[285,110],[285,470]],
   mods:[{i:4,m:'range'},{i:5,m:'link',to:8}],
   traps:[[95,95],[95,485],[95,290],[170,240],[300,290]]},
  {name:'迷いの森',theme:'basic',note:'いちばん長く折れ曲がる道',en:'Lost Woods',noteEn:'The longest winding road',hp:1.35,
   paths:[[[-30,80],[60,80],[60,480],[160,480],[160,80],[260,80],[260,480],[360,480],[360,200],[425,200]]],
   field:[[110,150],[110,280],[110,410],[210,150],[210,280],[210,410],[310,150],[310,280],[310,410],[410,110],[410,330],[410,440]],
   traps:[[60,215],[160,345],[260,215],[110,480],[210,80]]},
  // 14面：王の間（炎×闇の親衛隊エリート戦・11陣5罠、13面解放の void が輝く）
  {name:'王の間',king:'king_throne',theme:'finale',note:'左上と右下から中央の灯へ',en:'Throne Room',noteEn:'Two roads close in on the center',hp:.62,spice:1.05,gates:['flame','dark'],
   bg:'img/stages/throne.webp',
   paths:[[[-30,90],[400,90],[400,290],[225,290]],[[480,490],[50,490],[50,290],[225,290]]],
   field:[[100,170],[180,170],[260,170],[340,170],[150,235],[300,235],[150,345],[300,345],[120,410],[200,410],[360,410]],
   mods:[{i:4,m:'power'},{i:7,m:'range'},{i:5,m:'link',to:6}],
   traps:[[200,90],[400,190],[250,490],[50,390],[100,290]]},
  // 9面：砂時計の峠（土×風の二門・11陣5罠、クリアで time 解放）
  {name:'砂時計の峠',king:{earth:'king_hg_earth',wind:'king_hg_wind'},theme:'siege',note:'左右の門が細い首でひとつに',en:'Hourglass Pass',noteEn:'Two gates pinch into one neck',hp:.75,spice:1.05,gates:['earth','wind'],
   bg:'img/stages/hourglass.webp',
   paths:[[[-30,90],[130,90],[130,230],[225,230],[225,480]],[[480,90],[320,90],[320,230],[225,230],[225,480]]],
   field:[[225,150],[55,175],[395,175],[75,310],[150,310],[300,310],[375,310],[75,390],[150,390],[300,390],[150,465]],
   mods:[{i:0,m:'power'},{i:4,m:'link',to:5}],
   traps:[[60,90],[390,90],[225,230],[225,320],[225,420]]},
  // 15面：最果ての祭壇（四隅四属性の集大成・12陣6罠）
  {name:'最果ての祭壇',king:'king_altar',theme:'finale',note:'四隅の門から中央の灯へ',en:'Altar at World\'s End',noteEn:'Four gates close in on the center',hp:.52,spice:1.15,gates:['flame','ice','volt','dark'],
   bg:'img/stages/altar.webp',
   paths:[[[-30,110],[120,110],[120,290],[225,290]],[[480,110],[330,110],[330,290],[225,290]],[[-30,470],[120,470],[120,290],[225,290]],[[480,470],[330,470],[330,290],[225,290]]],
   field:[[190,180],[260,180],[190,400],[260,400],[225,110],[225,470],[50,190],[50,290],[50,390],[400,190],[400,290],[400,390]],
   mods:[{i:0,m:'power'},{i:3,m:'haste'},{i:1,m:'link',to:2}],
   traps:[[60,110],[390,110],[60,470],[390,470],[170,290],[280,290]]},
  // 2面：凍てつく湖（重装の氷軍・10陣5罠、1面解放の wood＋炎が刺さる）
  {name:'凍てつく湖',theme:'golem',note:'凍った湖をめぐって中央の灯へ',en:'Frozen Lake',noteEn:'Circle the frozen lake to its heart',hp:1.08,spice:.8,
   aff:{weak:'flame',resist:'ice',c:'#8fe6ff'},neb:['#1d4a6e','#2a3a7e'],bg:'img/stages/ice.webp',king:'king_ice', // king：最後の波の夜の王の絵（img/enemies/）
   paths:[[[-30,300],[60,300],[60,90],[390,90],[390,460],[140,460],[140,300],[225,300]]],
   field:[[280,330],[200,380],[340,300],[200,230],[280,240],[270,400],[110,240],[190,160],[270,160],[340,160]],
   mods:[{i:0,m:'power'},{i:7,m:'range'}],
   traps:[[60,200],[225,90],[390,280],[265,460],[140,380]]},
  // 6面：沈んだ都（癒しの水路・12陣5罠、5面解放の dark＋濡れ雷氷が刺さる）
  {name:'沈んだ都',king:'king_sunken',theme:'regen',note:'いつも濡れた影が水路を進む',en:'Sunken City',noteEn:'Ever-wet shades flood the canals',hp:.69,spice:1,kingPath:0,kingHp:.62,
   aff:{resist:'water',wet:true},neb:['#12506a','#1d3a6e'],
   bg:'img/stages/sunken.webp',
   paths:[[[-30,95],[330,95],[330,195],[120,195],[120,300],[225,300],[225,480]],[[480,300],[330,300],[330,400],[225,400],[225,480]]],
   field:[[290,460],[160,370],[270,250],[400,370],[190,245],[160,455],[400,220],[55,250],[200,145],[270,145],[400,150],[60,150]],
   mods:[{i:2,m:'power'},{i:1,m:'link',to:4}],
   traps:[[100,95],[330,145],[120,250],[225,440],[400,300]]},
  // 4面：火の山（飛来する影・10陣4罠の対空特化、3面解放の light＋水が刺さる）
  {name:'火の山',theme:'air',note:'つづら折りを登って火口の灯へ',en:'Fire Mountain',noteEn:'Switchbacks up to the crater',hp:1.12,spice:1,
   aff:{weak:'water',resist:'flame',c:'#ff6a3d'},neb:['#6e2a1d','#5a1d3a'],king:'king_fire',
   bg:'img/stages/volcano.webp',
   paths:[[[-30,470],[380,470],[380,370],[70,370],[70,270],[380,270],[380,170],[225,170],[225,80]]],
   field:[[320,110],[120,130],[220,220],[310,220],[130,220],[220,320],[310,320],[130,320],[220,420],[310,420]],
   mods:[{i:2,m:'range'},{i:0,m:'link',to:1}],
   traps:[[200,470],[225,370],[300,270],[225,125]]},
  // 10面：光の届かぬ森（分裂の闇森・12陣5罠、9面解放の time＋光が刺さり、クリアで dream 解放）
  {name:'光の届かぬ森',king:'king_forest',theme:'split',note:'上下の入口が森の奥で合わさる',en:'Lightless Wood',noteEn:'Two trails meet deep in the wood',hp:.71,spice:1.05,
   aff:{weak:'light',resist:'dark',c:'#b89aff'},neb:['#2a1d4e','#1a1030'],
   bg:'img/stages/darkwoods.webp',
   paths:[[[-30,90],[200,90],[200,200],[340,200],[340,290],[425,290]],[[-30,490],[200,490],[200,380],[340,380],[340,290],[425,290]]],
   field:[[400,200],[400,380],[260,260],[260,320],[290,140],[290,440],[130,290],[100,240],[100,340],[40,290],[100,150],[100,430]],
   mods:[{i:6,m:'haste'},{i:2,m:'link',to:3}],
   traps:[[100,90],[100,490],[270,200],[270,380],[340,250]]},
  // 8面：瘴気の沼（鎧の要塞沼・10陣5罠、7面解放の sound＋風が刺さる。王HP逆転を解消）
  {name:'瘴気の沼',king:'king_swamp',theme:'armor',note:'渦を巻いて沼の真ん中へ',en:'Miasma Marsh',noteEn:'Spirals into the heart of the marsh',hp:1.14,spice:1.05,kingHp:.78,
   aff:{weak:'wind',resist:'poison',c:'#8be04a'},neb:['#2e5a1d','#3a4a1d'],
   bg:'img/stages/swamp.webp',
   paths:[[[480,100],[60,100],[60,470],[390,470],[390,200],[160,200],[160,370],[290,370]]],
   field:[[330,330],[240,270],[330,265],[220,420],[330,420],[110,290],[110,420],[120,150],[200,150],[280,150]],
   mods:[{i:1,m:'power'},{i:8,m:'range'}],
   traps:[[300,100],[60,300],[220,470],[390,330],[270,200]]},
  // 11面：白夜の聖堂（重装＋癒しの聖堂騎士団・12陣5罠、10面解放の dream＋闇が刺さる）
  {name:'白夜の聖堂',king:'king_cathedral',theme:'siege',note:'左右の扉から身廊を奥の祭壇へ',en:'Cathedral of White Night',noteEn:'Two doors, one aisle to the altar',hp:.76,spice:1.05,
   aff:{weak:'dark',resist:'light',c:'#fff2a0'},neb:['#6e5a2a','#4a3a6e'],
   bg:'img/stages/cathedral.webp',
   paths:[[[-30,440],[120,440],[120,300],[225,300],[225,110]],[[480,440],[330,440],[330,300],[225,300],[225,110]]],
   field:[[150,150],[300,150],[150,230],[300,230],[70,180],[380,180],[175,380],[275,380],[60,300],[390,300],[60,380],[390,380]],
   mods:[{i:0,m:'power'},{i:2,m:'link',to:3}],
   traps:[[60,440],[390,440],[120,370],[330,370],[225,200]]},
  // 5面：十字の辻（疾風の交差・10陣6罠の罠＆高速戦、第1幕卒業試験・クリアで dark 解放）
  {name:'十字の辻',king:'king_crossroads',theme:'rush',note:'ふたつの道が交わって下の灯へ',en:'Crossroads',noteEn:'Two roads cross on the way down',hp:.58,spice:1,
   bg:'img/stages/crossroads.webp',
   paths:[[[-30,90],[330,90],[330,380],[225,380],[225,480]],[[480,220],[120,220],[120,380],[225,380],[225,480]]],
   field:[[55,155],[130,155],[270,155],[190,300],[260,300],[400,150],[400,300],[55,300],[150,450],[300,450]],
   mods:[{i:3,m:'haste'},{i:2,m:'link',to:4}],
   traps:[[90,90],[225,90],[330,220],[420,220],[120,310],[225,440]]},
  // 13面：星降りの道（星雨の超高速群・10陣5罠＆12面解放の soul 魂集め特化、クリアで void 解放）
  {name:'星降りの道',king:'king_starfall',theme:'meteor',note:'上からまっすぐ下の灯へ',en:'Starfall Road',noteEn:'Straight down to the light',hp:.74,spice:1.15,
   aff:{weak:'volt',resist:'earth',c:'#ffe45c'},neb:['#3a3560','#1a2448'],
   bg:'img/stages/starfall.webp',
   paths:[[[225,-30],[225,480]]],
   field:[[150,110],[300,110],[150,200],[300,200],[150,290],[300,290],[150,380],[300,380],[70,155],[380,155]],
   mods:[{i:2,m:'power'},{i:5,m:'haste'},{i:3,m:'link',to:4}],
   traps:[[225,110],[225,200],[225,290],[225,380],[225,440]]},
];
// ステージの並ぶ順（STAGES の番号）。前のステージをクリアすると次が開く。迷いの森（4）は外した（並ばない）
const ORDER=[0,8,1,10,14,9,2,12,6,11,13,3,15,5,7];
const AFF_WEAK=1.5,AFF_RES=.5; // 属性の地：弱い系統・効きにくい系統の倍率
const KING2_M=.6; // 夜の王が 2 体出るときの、1 体あたりの体力の倍率（2 体あわせて 1.2 倍）
// 門ごとの系統の敵（双つの門・砂時計の峠・三叉の谷・王の間・最果ての祭壇）：gates[i] は道 i から出る系統の敵。弱い系統 ×AFF_WEAK、その系統は効きにくい ×AFF_RES
const GATE_FAM={flame:'water',ice:'flame',earth:'wind',wind:'earth',volt:'earth',poison:'wind',dark:'light',light:'dark'}; // 系統 → 弱い系統
const gateText=f=>TT('gateLine',TT('f_'+f),TT('f_'+GATE_FAM[f]),TT('f_'+f));
const affText=st=>TT('affLine',st.aff.wet?TT('affWet'):TT('f_'+st.aff.weak),TT('f_'+st.aff.resist));
const NIGHT_HP=1.5,NIGHT_LIVES=12; // 「悪夢」：敵の体力 1.5 倍・灯 12
const ABYSS_HP=2.2,ABYSS_LIVES=8,ABYSS_SPICE=1.5; // 「深淵」：悪夢のさらに上。敵の体力 2.2 倍・灯 8・くせのある敵 1.5 倍
// 難易度：NIGHT は 0（通常）・1（悪夢）・2（深淵）。保存にある true/false（これまでの悪夢）は 1/0 として読む
const DIFF=[{hp:1,lives:20,spice:1},{hp:NIGHT_HP,lives:NIGHT_LIVES,spice:1},{hp:ABYSS_HP,lives:ABYSS_LIVES,spice:ABYSS_SPICE}];
const toDiff=n=>n===2?2:n?1:0;
const dParen=n=>n===2?TT('abyssParen'):n?TT('nightParen'):'';
let STAGE=0,NIGHT=0;
// ステージの波数（2026-11-25）：並び順で 1〜5 面は 10 波、6〜10 面は 15 波、11〜15 面は 20 波。夜の王は最後の波に出る。難易度（悪夢・深淵）でも同じ
const WAVES_BY_TIER=[10,15,20];
const maxWave=(i=STAGE)=>{const k=ORDER.indexOf(i);return k<0?20:WAVES_BY_TIER[Math.min(WAVES_BY_TIER.length-1,Math.floor(k/5))]};
const isKingWave=w=>w%maxWave()===0; // エンドレスでも、波数の倍数ごとに夜の王
const PATHS=[],CORE={x:0,y:0},slots=[];
const MOD_COL={power:'#ff9a4a',range:'#6ad8ff',haste:'#7df0c0',link:'#ffe9a0'};
function slotMod(sl){ // 特殊な魔法陣の補正（威力・攻撃速度・射程）
  const o={dmg:1,rate:1,range:1,on:false};
  if(!sl||!sl.field||!sl.mod)return o;
  if(sl.mod==='power'){o.dmg=1.2;o.on=true}
  else if(sl.mod==='range'){o.range=1.2;o.on=true}
  else if(sl.mod==='haste'){o.rate=1.25;o.on=true}
  else if(sl.mod==='link'&&sl.linkTo&&sl.linkTo.item&&!sl.linkTo.item.held&&!(sl.linkTo.item.hide>0)){o.dmg=1.15;o.rate=1.15;o.on=true}
  return o;
}
addLang({
  mod_power:['焔脈','PWR'],mod_range:['増幅','RNG'],mod_haste:['疾風','SPD'],mod_link:['共鳴','LNK'],
  modD_power:['焔脈の陣：威力 +20%','Power Circle: +20% DMG'],
  modD_range:['増幅の陣：射程 +20%','Range Circle: +20% Range'],
  modD_haste:['疾風の陣：攻撃速度 +25%','Haste Circle: +25% Rate'],
  modD_link:['共鳴の陣：対の陣と揃うと威力・速度 +15%','Resonance: +15% DMG & Rate when paired'],
});
MODS.towerDmg.push(sl=>slotMod(sl).dmg);
MODS.towerRate.push(sl=>slotMod(sl).rate);
MODS.towerRange.push(sl=>slotMod(sl).range);
function loadStage(i){
  STAGE=i;const st=STAGES[i];PATHS.length=0;
  for(const pts of st.paths){const seg=[];let len=0;
    for(let k=0;k<pts.length-1;k++){const[ax,ay]=pts[k],[bx,by]=pts[k+1],l=Math.hypot(bx-ax,by-ay);seg.push({ax,ay,bx,by,l,s:len});len+=l}
    PATHS.push({pts,seg,len})}
  const end=st.paths[0][st.paths[0].length-1];CORE.x=end[0];CORE.y=end[1];
  slots.length=0;
  for(const[x,y]of st.field)slots.push({x,y,field:true,item:null});
  // ステージごとの意図的な特殊魔法陣（mods）を配置（未指定ステージのみフォールバック）
  const nf=st.field.length;
  if(Array.isArray(st.mods)){
    for(const md of st.mods){
      if(!slots[md.i])continue;
      if(md.m==='link'&&slots[md.to]){slots[md.i].mod='link';slots[md.to].mod='link';slots[md.i].linkTo=slots[md.to];slots[md.to].linkTo=slots[md.i]}
      else slots[md.i].mod=md.m;
    }
  }else if(nf>=6){
    const kinds=['power','range','haste'],k=kinds[i%3],p1=(i*3+1)%nf;slots[p1].mod=k;
    let a=(p1+2)%nf,b=(p1+3)%nf;if(a===p1)a=(a+1)%nf;if(b===p1||b===a)b=(b+1)%nf;
    slots[a].mod='link';slots[b].mod='link';slots[a].linkTo=slots[b];slots[b].linkTo=slots[a];
  }
  for(const[x,y]of st.traps)slots.push({x,y,path:true,item:null});
  for(let k=0;k<BENCH_N;k++)slots.push({x:45+k*72,y:LY.benchY(0),bench:true,row:0,item:null}); // 作業台は1列6マス（2026-11-29、12マスから減らした）
  bgCanvas=null;
}
function pathPoint(P,d){
  for(const s of P.seg){if(d<=s.s+s.l){const k=(d-s.s)/s.l;return[s.ax+(s.bx-s.ax)*k,s.ay+(s.by-s.ay)*k]}}
  return P.pts[P.pts.length-1];
}
