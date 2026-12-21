'use strict';
// 敵の定義・波の組み立て（index.html から読みこむ。読みこむ順番に意味があるので、index.html の並びを変えないこと）
/* ---------------- 敵 ---------------- */
const ENEMY={
  shade:{hp:1,   spd:44,r:11,w:1,  life:1,rim:'#7d5cf0'},
  wisp: {hp:.55, spd:82,r:8, w:.8, life:1,rim:'#e05ad8'},
  golem:{hp:3.6, spd:27,r:15,w:2.5,life:2,rim:'#e0913a',big:true}, // big：大型。倒したときに短いヒットストップと軽い揺れが入る
  mite: {hp:.28, spd:62,r:6, w:.35,life:1,rim:'#3ad6a0'},
  boss: {hp:14.4, spd:24,r:24,w:12, life:8,rim:'#ff3b6b'},
  // 通常の波に混ざる、くせのある敵
  runner:  {hp:1.1,spd:80,r:9, w:1.1,life:1,rim:'#ffd84a',res:.7},   // 駆ける影：減速が効きにくい（効き目が 3 割になる）
  flyer:   {hp:1.15,spd:53,r:10,w:1.2,life:1,rim:'#6ad8ff',fly:true}, // 飛ぶ影：道を無視して入口から灯へ一直線。罠にかからない
  splitter:{hp:2.2,spd:36,r:14,w:2,  life:2,rim:'#7ae08a',split:3,big:true},  // 分かれる影：倒すと小さい 3 体に分かれる
  healer:  {hp:1.5,spd:30,r:11,w:1.6,life:1,rim:'#f4eeff',heal:.05},  // 癒す影：まわりの影の傷を治す（主・王と、癒す影どうしは治さない）。硬い影と同じ足どりで寄りそう
  armored: {hp:2.6,spd:33,r:13,w:2.3,life:2,rim:'#8fa6c4',armor:.25,big:true}, // 鎧の影：ある 1 つの系統の攻撃を 4 分の 1 にする。どの系統かは波ごとに決まり、鎧の色と紋で分かる
};
const HEAL_R=64,HEAL_EVERY=1.2; // 癒す影：この広さの影を、この秒数ごとに最大体力の 5% 治す
// 鎧の影が防ぐ系統（元素の系統 FAMOF のうち、基本の 10 系統）。色と、紋に使う元素の絵
const ELEM={flame:{c:'#ff6a3d',icon:'fire'},water:{c:'#4aa8ff',icon:'water'},earth:{c:'#c08a4a',icon:'earth'},wind:{c:'#7df0c0',icon:'wind'},volt:{c:'#ffe45c',icon:'bolt'},
  ice:{c:'#8fe6ff',icon:'ice'},poison:{c:'#8be04a',icon:'venom'},dark:{c:'#9a7ad8',icon:'dark'},light:{c:'#fff2a0',icon:'light'},wood:{c:'#7ac85a',icon:'wood'}};
const ARMOR_FAMS=Object.keys(ELEM);
const armorFam=w=>STAGES[STAGE].aff?STAGES[STAGE].aff.resist:ARMOR_FAMS[mixH(w*31+STAGE*7+5)%ARMOR_FAMS.length]; // ステージと波で決まる（同じ波をやり直せば同じ系統）
let HP0=80;
// 1 波ごとの敵の体力の伸び（GROW_BY）と夜の王の体力の倍率（FINAL_BY）。並びは WAVES_BY_TIER（10・15・20 波）と同じ。
// 短いステージほど伸びを大きくして、後半にしっかり苦戦するようにする（2026-11-25。それまでは全ステージ 1.28・王 2 倍）
// 夜の王が硬すぎて宵の回廊でも王の体力が 8 割以上残ったまま陥落したので、10 波・15 波の面の王を軽くした（2026-11-26。それまでは 4・5.5 倍。10 波の面は遊んでみて 2.5 → 3 倍）
// ★ごとの威力をなだらかにして高い★が弱くなったので、主の体力を 18 → 14.4、王の倍率を 3・3.5・3.5 → 2.2・2.5・2.5 に下げた（2026-11-26。王は合わせて今の約 6 割）
// 20 波の面が自動プレイでどれもクリアできず第 17〜20 波で崩れていたので、20 波の伸びを 1.30 → 1.25 にした（2026-12-02）。遊んでみて簡単すぎたので 1.26 に（同日）
let GROW_BY=[1.42,1.34,1.26],FINAL_BY=[2.2,2.5,2.5];
let MOB_HP=.25;const KING_SPD=.75; // 雑魚（主・王以外）の体力の上乗せ（第 4 波から少しずつ、第 8 波で +25%）／夜の王の歩く速さの倍率（2026-11-25）
const mobHp=w=>1+MOB_HP*clamp((w-3)/5,0,1);
const waveTier=(i=STAGE)=>WAVES_BY_TIER.indexOf(maxWave(i));
const ARMOR_FROM=13,ARMOR_AFF_FROM=7;
// ステージごとの波テーマ：各面の「お題（敵の偏りと登場タイミング）」を決める
const WAVE_THEMES={
  basic: {c:'#a9a2c0',miteFrom:3,miteMul:1,   wispMul:1,   golemMul:1,   runnerFrom:6,runnerMul:.8, flyerFrom:99,flyerMul:0,  healerFrom:99,healerMul:0,  splitterFrom:99,splitterMul:0,  armorFrom:99,armorMul:0},
  golem: {c:'#e0913a',miteFrom:6,miteMul:.65, wispMul:.75, golemMul:1.45,runnerFrom:7,runnerMul:.65,flyerFrom:99,flyerMul:0,  healerFrom:9, healerMul:1,  splitterFrom:99,splitterMul:0,  armorFrom:7, armorMul:1},
  swarm: {c:'#7ae08a',miteFrom:2,miteMul:1.5, wispMul:1.25,golemMul:.7,  runnerFrom:6,runnerMul:.85,flyerFrom:99,flyerMul:0,  healerFrom:99,healerMul:0,  splitterFrom:6, splitterMul:1.3,armorFrom:99,armorMul:0},
  air:   {c:'#6ad8ff',miteFrom:4,miteMul:.75, wispMul:.95, golemMul:.75, runnerFrom:6,runnerMul:.8, flyerFrom:5, flyerMul:1.25,healerFrom:9,healerMul:.9, splitterFrom:99,splitterMul:0,  armorFrom:7, armorMul:.9},
  rush:  {c:'#ffd84a',miteFrom:3,miteMul:1.2, wispMul:1.35,golemMul:.65, runnerFrom:4,runnerMul:1.4,flyerFrom:7, flyerMul:.9,healerFrom:99,healerMul:0,  splitterFrom:99,splitterMul:0,  armorFrom:99,armorMul:0},
  regen: {c:'#9affc8',miteFrom:4,miteMul:.8,  wispMul:.9,  golemMul:1.2, runnerFrom:7,runnerMul:.75,flyerFrom:9, flyerMul:.8,healerFrom:6, healerMul:1.4,splitterFrom:11,splitterMul:.85,armorFrom:7, armorMul:.95},
  armor: {c:'#8fa6c4',miteFrom:6,miteMul:.75, wispMul:.85, golemMul:1.2, runnerFrom:7,runnerMul:.75,flyerFrom:10,flyerMul:.7,healerFrom:8, healerMul:1.1,splitterFrom:12,splitterMul:.85,armorFrom:5, armorMul:1.5},
  split: {c:'#b89aff',miteFrom:3,miteMul:1.1, wispMul:1,   golemMul:.8,  runnerFrom:6,runnerMul:.8, flyerFrom:9, flyerMul:.75,healerFrom:10,healerMul:.9,splitterFrom:8, splitterMul:1.35,armorFrom:9, armorMul:.85},
  siege: {c:'#ffb070',miteFrom:4,miteMul:.85, wispMul:.85, golemMul:1.25,runnerFrom:7,runnerMul:.8, flyerFrom:8, flyerMul:.95,healerFrom:7, healerMul:1.2,splitterFrom:11,splitterMul:.8, armorFrom:8, armorMul:1.15},
  meteor:{c:'#ffe45c',miteFrom:2,miteMul:1.45,wispMul:1.45,golemMul:.6,  runnerFrom:4,runnerMul:1.25,flyerFrom:6,flyerMul:1.15,healerFrom:13,healerMul:.75,splitterFrom:12,splitterMul:.75,armorFrom:11,armorMul:.7},
  finale:{c:'#ff6a88',miteFrom:3,miteMul:1.05,wispMul:1.05,golemMul:1.05,runnerFrom:5,runnerMul:1.05,flyerFrom:6,flyerMul:1.1,healerFrom:7, healerMul:1.1,splitterFrom:8, splitterMul:1.05,armorFrom:7, armorMul:1.1},
};
addLang({
  th_basic:['基礎の行軍','Balanced March'],
  th_golem:['重装の氷軍（毒・炎が有効）','Armored Giants (Poison & Fire)'],
  th_swarm:['群れと分裂（範囲・罠が有効）','Swarm & Splitters (AoE & Traps)'],
  th_air:  ['飛来する影（光・対空が有効）','Aerial Raid (Light & Anti-Air)'],
  th_rush: ['疾風の交差（罠・足止めが有効）','High-Speed Cross (Traps & Slow)'],
  th_regen:['癒しの水路（闇・沈黙・雷が有効）','Mender Canals (Dark, Silence & Volt)'],
  th_armor:['鎧の要塞（音・風が有効）','Armored Marsh (Sound & Wind)'],
  th_split:['分裂の闇森（時・光が有効）','Splitting Woods (Time & Light)'],
  th_siege:['重装と飛空の複合戦（属性使い分けが有効）','Combined Siege (Elemental Matchups)'],
  th_meteor:['星雨の高速群（魂集めが有効）','Meteor Rush (Soul Scaling)'],
  th_finale:['全軍総力戦（全系統の集大成）','All-Out Finale (All Families Combined)'],
});
// ★ごとの威力の見直し（2026-12-21、TIER_POW）で、序盤の★1〜2 は強く、終盤の★4〜6 は弱くなったので、敵の体力もその波でおもに使う★に合わせる
// その波までに入る魔力（初め約 60、1 波ごとに 38+12×波）から、塔 1 本あたりの★をおおまかに見積もる（1 波目 ★1・5 波目 ★3・10 波目 ★4.5・15 波目 ★5.5・20 波目 ★6）
const tierHp=w=>{const m=60+38*(w-1)+6*w*(w-1),T=clamp(1+Math.log2(m/80),1,MAX_T),i=Math.floor(T),f=T-i;return TIER_HP[i]**(1-f)*TIER_HP[Math.min(MAX_T,i+1)]**f};
const waveHp=w=>HP0*GROW_BY[waveTier()]**(w-1)*tierHp(w)*STAGES[STAGE].hp*DIFF[NIGHT].hp*modMul('enemyHp',w);
function buildWave(w){
  const q=[];let t=0;
  const st=STAGES[STAGE],th=WAVE_THEMES[st.theme]||WAVE_THEMES.basic;
  const add=(type,n,gap,m=1)=>{for(let i=0;i<n;i++){q.push({type,at:t,m});t+=gap}};
  const gap=Math.max(.38,.95-w*.028);
  if(w>=th.miteFrom&&((w-th.miteFrom)%3===0||th.miteMul>=1.5&&w%2===0)){add('mite',Math.max(4,Math.round((8+w)*th.miteMul)),gap*.38);t+=1}
  const sp=(st.spice??1)*DIFF[NIGHT].spice; // くせのある敵の多さ（最初のステージは半分）
  // 癒す影・鎧の影はテーマごとの登場波から出現し、影・硬い影と入れかわる（魔力総量は S.budget で一定）
  const a0=Math.min(th.armorFrom,st.aff?ARMOR_AFF_FROM:ARMOR_FROM);
  const nHeal=w>=th.healerFrom&&th.healerMul>0?Math.max(1,Math.ceil((1+Math.floor((w-th.healerFrom)/4))*sp*th.healerMul)):0;
  const nArm=w>=a0&&th.armorMul>0?Math.max(1,Math.ceil((1+Math.floor((w-a0)/3))*sp*th.armorMul)):0;
  add('shade',Math.max(2,5+Math.floor(w*1.25)-nHeal),gap);
  if(w>=2)add('wisp',Math.max(1,Math.round((1+(w>>1))*th.wispMul)),gap*.7);
  if(w>=4){const ng=Math.max(1,Math.round(Math.floor(w/2.5)*th.golemMul)-nArm);
    for(let i=0;i<ng;i++){q.push({type:'golem',at:t,m:1});if(i<nHeal)q.push({type:'healer',at:t+gap*.8,m:1});t+=gap*1.6}} // 癒す影は、硬い影のあいだに混ざって出る
  if(nArm)add('armored',nArm,gap*1.6);
  if(w>=th.runnerFrom&&th.runnerMul>0)add('runner',Math.max(1,Math.ceil((2+Math.floor((w-th.runnerFrom)*.5))*sp*th.runnerMul)),gap*.8);
  if(w>=th.flyerFrom&&th.flyerMul>0)add('flyer',Math.max(1,Math.ceil((2+Math.floor((w-th.flyerFrom)*.5))*sp*th.flyerMul)),gap);
  if(w>=th.splitterFrom&&th.splitterMul>0)add('splitter',Math.max(1,Math.ceil((1+Math.floor((w-th.splitterFrom)/2))*sp*th.splitterMul)),gap*1.7);
  if(w%5===0||isKingWave(w)){t+=1;add('boss',1,1,isKingWave(w)?FINAL_BY[waveTier()]:w===5?.75:1);if(isKingWave(w)){const k=q[q.length-1];k.final=true;if(st.kingPath!=null)k.path=st.kingPath;if(st.kingHp)k.m*=st.kingHp}} // 最後の波（エンドレスでは波数の倍数ごと）に「夜の王」、ほかの 5 の倍数に「夜の主」
  {const g=st.gates,k=q[q.length-1]; // 門が 2 つで双王（king がオブジェクト）のステージ（双つの門・砂時計の峠）：夜の王は門ごとに 1 体ずつ、その門の系統で出る
    if(g&&g.length===2&&k.final&&typeof st.king==='object'){k.path=0;k.m*=KING2_M;q.push({...k,path:1})}}
  return q;
}
function wavePreview(w){ // 次の波の予告情報（特徴的な敵のバッジ一覧と総数）
  const q=buildWave(w),cnt={};
  for(const e of q)cnt[e.type]=(cnt[e.type]||0)+1;
  const tags=[];
  if(cnt.boss)tags.push({t:TT(isKingWave(w)?'bossKing':'bossLord'),c:'#ff6a88'});
  if(cnt.armored){const f=armorFam(w);tags.push({t:TT('pvArm',TT('f_'+f)),c:ELEM[f].c})}
  if(cnt.flyer)tags.push({t:TT('pvFly'),c:'#6ad8ff'});
  if(cnt.healer)tags.push({t:TT('pvHeal'),c:'#9affc8'});
  if(cnt.splitter)tags.push({t:TT('pvSplit'),c:'#7ae08a'});
  if(cnt.runner)tags.push({t:TT('pvRun'),c:'#ffd84a'});
  return{total:q.length,tags};
}
// 影の図鑑：並び（ふつうの敵）と名前・二つ名・説明（2026-11-29。名前は絵から付けた。二つ名はこれまでの呼び名）
const FOE_ORDER=['shade','wisp','mite','golem','runner','flyer','splitter','healer','armored','boss'];
addLang({
  fN_shade:['小鬼','Imp'],fT_shade:['影','Shade'],fD_shade:['夜にまぎれて灯をめざす、いちばん数の多い影','The most common shade, slipping through the night toward the light'],
  fN_wisp:['火とかげ','Fire Lizard'],fT_wisp:['すばしこい影','Swift Shade'],fD_wisp:['足が速いが、体は弱い','Fast on its feet, but frail'],
  fN_mite:['角虫','Hornbug'],fT_mite:['群れる影','Swarming Shade'],fD_mite:['小さく弱いが、群れになって押し寄せる','Small and weak, but comes in swarms'],
  fN_golem:['溶岩ゴーレム','Magma Golem'],fT_golem:['硬い影','Hard Shade'],fD_golem:['体力が多く、足が遅い','Tough and slow'],
  fN_runner:['駆け竜','Raptor'],fT_runner:['駆ける影','Runner'],fD_runner:['減速が効きにくい（効き目が 3 割になる）','Resists slow (only 30% as effective)'],
  fN_flyer:['こうもり','Bat'],fT_flyer:['飛ぶ影','Flyer'],fD_flyer:['道を無視して、入口から灯へまっすぐ飛ぶ。罠にかからない','Ignores the road and flies straight to the light. Traps can’t catch it'],
  fN_splitter:['スライム','Slime'],fT_splitter:['分かれる影','Splitter'],fD_splitter:['倒すと、小さい影 3 体に分かれる','Splits into 3 small shades when defeated'],
  fN_healer:['妖精','Fairy'],fT_healer:['癒す影','Mender'],fD_healer:['まわりの影の傷を少しずつ治す。主・王と、癒す影どうしは治さない','Slowly heals the shades around it. Won’t heal lords, kings or other menders'],
  fN_armored:['鬼火','Will-o’-wisp'],fT_armored:['鎧の影','Armored'],fD_armored:['ある系統の攻撃を 4 分の 1 にする。どの系統を防ぐかは波ごとに変わり、鎧の色と紋でわかる','Takes only a quarter from one family. Which family changes each wave; the armor’s color and crest tell you'],
  fN_boss:['紅竜','Crimson Drake'],fT_boss:['夜の主','Night Lord'],fD_boss:['大きく、とても硬い。灯にたどり着くと居座って攻撃を続け、やがて去っていく','Huge and very tough. If it reaches the light it stays and keeps striking before it leaves'],
  fKingD:['{0}の最後の波に現れる。灯にたどり着くと、くり返し重い一撃を加える。倒すまで去らない','Appears in the final wave of {0}. At the light it strikes hard again and again, and never leaves until defeated'],
  cTabEl:['元素','Elements'],cTabFoe:['影','Shades'],foeTitle:['影','Shades'],kingsTitle:['夜の王','Night Kings'],
  foeFound:['出会った影 {0} / {1}','Shades met {0} / {1}'],foeRule:['出会った影だけが載る。カードをタップで詳細','Only shades you have met appear. Tap a card for details'],
  foeNotYet:['まだ出会っていない','Not met yet'],kingWon:['✦ 撃退した','✦ Defeated'],kingNotWon:['まだ倒していない','Not defeated yet'],
  fHabit:['くせ','Traits'],fHp:['体力','HP'],fSpd:['足の速さ','Speed'],fArmSeen:['出会った鎧','Armor met'],fRec:['記録','Records'],
  fKills:['倒した数','Defeated'],fKillsV:['{0} 体','{0}'],fKingKillsV:['{0} 回','{0} times'],fFirst:['はじめて出会った所','First met at'],fWon:['撃退','Defeated on'],
  fBig:['大型','Large'],fFly:['飛ぶ','Flying'],
  fLv0:['少ない','Low'],fLv1:['ふつう','Normal'],fLv2:['多い','High'],fLv3:['とても多い','Very high'],
  fSp0:['遅い','Slow'],fSp1:['ふつう','Normal'],fSp2:['速い','Fast'],fSp3:['とても速い','Very fast'],
});
