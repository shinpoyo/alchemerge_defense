'use strict';
// 戦闘ロジック：波・出現・攻撃・被ダメ・撃破・更新（演出は battle_fx.js、ルール倍率は mods.js）
/* ---------------- 戦闘 ---------------- */
function startWave(){
  if(S.active&&!S.over){openPause();return} // 波の最中に波のボタン／Space を押すと一時停止
  if(S.active||S.over||(S.cleared&&!S.endless))return;
  saveRun();if(FX)tipSkip();
  if(S.wave===0&&FX)stats.plays++; // 最初の波を呼んだときに 1 回と数える（途中保存からの再開は数えない）
  S.wave++;S.active=true;S.wt=0;S.started=true;S.wGain=0;S.wKill=0; // 帯の「波の進み」用
  if(S.tut<3)S.tut=3;if(S.wave>=3&&S.tut<9)tutDone();
  S.queue=buildWave(S.wave);
  {const st=STAGES[STAGE];if(S.wave===1&&st.aff&&FX)fx.push({ty:'text',x:W/2,y:130,txt:affText(st),color:st.aff.c||'#6ab8ff',size:13,t:0,dur:5})} // 属性の地：最初の波で弱点を知らせる
  S.wsum=S.queue.reduce((a,q)=>a+ENEMY[q.type].w,0);S.budget=26+9*S.wave;
  const bq=S.queue.find(q=>q.type==='boss');S.bossAt=bq?bq.at:null;S.warnFinal=!!(bq&&bq.final);S.warned=false;
  waveCall();
}
function waveCall(){ // 波の名乗り：夜相などの知らせ、角笛、「第 N 波」
  modRun('waveStart');
  sfx.wave(S.wave);if(FX)fx.push({ty:'wave',t:0,dur:1.6,n:S.wave});
}
const waveBonus=()=>Math.round((12+3*S.wave)*moonWave()*(dailyMut()==='highMana'?1.3:1)); // 波を退けたときの魔力（早呼びでは、同じ額を先に渡す）
function canEarlyCall(){
  return S.active&&!S.over&&!(S.wave===maxWave()&&!S.endless)&&S.queue.length===0&&S.enemies.length>0;
}
function earlyBonus(){
  return Math.min(35,6+S.enemies.length*2+Math.floor(S.wave*.6));
}
function earlyCall(){ // 敵が出切ったあとに次の波を前倒しで呼び、ボーナス魔力を得る
  if(!canEarlyCall())return;
  const eb=earlyBonus(),wb=waveBonus();
  S.mana+=wb+eb;S.manaBump=1;
  for(const e of S.enemies)if(!e.dead)e.prev=1; // 早呼びの代償：いま残っている敵がいなくなるまで一覧から呼び出せない
  if(S.feat)S.feat.early++;
  if(FX)stats.waves++;
  if(DAILY)dailyRecord(S.wave);
  else if(S.wave>rec().best){prog[pkey()]={best:S.wave,clear:rec().clear||S.wave>=maxWave()};save()}
  if(FX)checkAch();
  S.wave++;S.wt=0;S.queue=buildWave(S.wave);
  S.wsum=S.queue.reduce((a,q)=>a+ENEMY[q.type].w,0);S.budget=26+9*S.wave;
  const bq=S.queue.find(q=>q.type==='boss');S.bossAt=bq?bq.at:null;S.warnFinal=!!(bq&&bq.final);S.warned=false;
  if(FX){
    floatText(W/2,448,TT('earlyBonus',eb),'#ffe9a0',FS.f2);
    for(let i=0;i<4;i++)fx.push({ty:'mana',x:W-70+rnd(-20,20),y:485,cx:W-90+rnd(-30,30),cy:240,t:-i*.05,dur:.65});
  }
  if(!moonOffer(S.wave-1))waveCall(); // 退けた扱いにした波に月の恵みがあれば、先に札をえらぶ（名乗りは、えらんだあとに moonApply から）
}
function spawnEnemy(q){
  const d=ENEMY[q.type],hp=d.hp*waveHp(S.wave)*q.m*(q.type==='boss'?1:mobHp(S.wave)),final=!!q.final;
  const pi=q.path??S.spawned++%PATHS.length;let P=PATHS[pi];
  // 門ごとの系統の敵：その門から出る敵のおよそ半分（交互）が門の系統になる。夜の主と、門が 3 つのステージの夜の王は系統なし
  const gs=STAGES[STAGE].gates;let gate=null;
  if(gs&&gs[pi]&&!q.free){if(q.type==='boss'){if(final&&gs.length===2)gate=gs[pi]}else{S.gateN=S.gateN||{};const n=S.gateN[pi]=(S.gateN[pi]||0)+1;if(n%2)gate=gs[pi]}}
  if(gate&&!S.seen['gate_'+gate]){S.seen['gate_'+gate]=1;if(FX)fx.push({ty:'text',x:W/2,y:116+pi*22,txt:gateText(gate),color:ELEM[gate].c,size:13,t:0,dur:4.5})} // 初めて出た系統の敵は弱点を知らせる
  if(d.fly){ // 飛ぶ敵は、その道の入口から灯までの直線を進む
    if(!P.air){const a=P.pts[0],b=P.pts[P.pts.length-1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);P.air={pts:[a,b],seg:[{ax:a[0],ay:a[1],bx:b[0],by:b[1],l,s:0}],len:l}}
    P=P.air;
  }
  const armor=d.armor?armorFam(S.wave):null,sk=armor?'armored'+S.wave:q.type; // 鎧の影は、防ぐ系統が波ごとに変わるので、波ごとに紹介する
  if(!S.seen[sk]&&TX['e_'+q.type]){S.seen[sk]=1;if(FX)fx.push({ty:'text',x:W/2,y:96,txt:armor?TT('e_armored',TT('f_'+armor)):TT('e_'+q.type),color:armor?ELEM[armor].c:d.rim,size:13,t:0,dur:armor?4:3.2})} // 初めて出た種類は一言で紹介
  S.enemies.push({type:q.type,def:d,P,hp,max:hp,d:0,x:P.pts[0][0],y:P.pts[0][1],r:d.r*(q.m>1?1.25:1),
    slow:0,slowT:0,dot:0,dotT:0,pd:0,pdT:0,dotC:'#fff',silT:0,flash:0,ph:rnd(TAU),reward:q.call?S.budget*d.w/S.wsum*KING_CALL_MANA:q.free?0:S.budget*d.w/S.wsum,dead:false,final,armor,gate,healT:rnd(.5,HEAL_EVERY)});
  foeSeen(S.enemies[S.enemies.length-1]);
  if(q.type!=='boss'){const e=S.enemies[S.enemies.length-1];e.born=e.bornMax=SPAWN_BORN} // 通常の敵も短くふくらんで現れる（見た目だけ）
  if(q.type==='boss'){ // 主・王の登場：入口から闇が噴き出し、体がふくらんで現れる
    const e=S.enemies[S.enemies.length-1];e.phase=1;e.spdM=BOSS_PH[0].spd*(final?KING_SPD:1);e.atkEvery=siegeEvery(e)*BOSS_PH[0].atk;e.born=e.bornMax=BOSS_BORN;e.lag=1;S.bossA=0;
    if(FX){const x=clamp(e.x,24,W-24),y=e.y;shake(final?10:7);S.flash=.28;S.flashC='#ff2a4a';
      if(final){
        const k=sprKey(e),c=(SPR_DEF[k]&&SPR_DEF[k].rim)||'#ff3b6b';
        if(S.kingIntro&&S.kingIntro.t<.1){S.kingIntro.kings.push({key:k,c,e})}
        else{S.kingIntro={kings:[{key:k,c,e}],t:0,dur:KING_INTRO_T,flashed:false,parts:[]};S.warn=0;sfx.kingIntro();buzz([50,60,50,60,80,100,140])}
      }else{sfx.boom();buzz(30)}
      for(let i=0;i<3;i++)FXP({ty:'ring',x,y,color:i?'#ff3b6b':'#ffffff',r0:10,r1:90+i*40,dur:.6+i*.15,lw:5-i,t:-i*.12});
      smoke(x,y,'#1a0a14',14,30,16,1.2,.7);burst(x,y,'#ff3b6b',30,240);sparks(x,y,'#ffd0d8',20,320)}
  }
}
/* 主・王の段階：体力が半分を切ると怒り、足が速まり、入口から手下を呼ぶ。夜の王は 25% でさらに激昂し、灯への攻撃も早くなる。
   怒ると守りが甘くなり、受ける傷が同じ割合で増える（vul）。速くなったぶん早く倒れるので、倒れるまでに進む道のりはこれまでと変わらない */
const KING_CALL_FIRST=2,KING_CALL_EVERY=2.5,KING_CALL_MANA=.2; // 夜の王がいる間に雑魚が湧く：最初の 1 体までの秒数／その後の間隔／落とす魔力（ふつうの雑魚の 2 割）
const BOSS_BORN=.7,SPAWN_BORN=.25,WARN_LEAD=2.4; // 出現時にふくらむ秒数／主の出現何秒前から警告するか
const BOSS_PH=[{spd:1,atk:1,vul:1},{at:.5,spd:1.15,atk:1,vul:1.15,call:4},{at:.25,spd:1.3,atk:.85,vul:1.3,call:6}]; // 3 段階目（体力 25%）は夜の王だけ
function bossPhase(e){
  const k=e.hp/e.max,np=e.final&&k<=BOSS_PH[2].at?3:k<=BOSS_PH[1].at?2:1;
  if(np<=e.phase)return;
  const ph=BOSS_PH[np-1];e.phase=np;e.vul=ph.vul;e.atkEvery=siegeEvery(e)*ph.atk;e.rageT=1;
  e.spdM=ph.spd; // 怒ったら、夜の王もゆっくり歩きをやめて元の速さで加速する
  for(let i=0;i<ph.call;i++)S.queue.push({type:'mite',at:S.wt+.5+i*.28,m:1,free:true}); // 手下は入口から出る（魔力は落とさない）。主は波の最後に出るので、列はもう空いている
  if(!FX)return;
  const nm2=TT(e.final?'bossKing':'bossLord');
  shake(9);S.flash=.3;S.flashC='#ff5a2a';sfx.rage();buzz([20,30,50]);
  ring(e.x,e.y,'#ff5a2a',120,.6,5);ring(e.x,e.y,'#ffe45c',70,.4,3);burst(e.x,e.y,'#ff5a2a',36,260);flameP(e.x,e.y,'#ff5a2a',16,e.r);
  floatText(e.x,e.y-e.r-26,TT(np>2?'bossFury':'bossRage')+'！','#ffb070',FS.f3);
  fx.push({ty:'text',x:W/2,y:96,txt:TT('rageNote',nm2),color:'#ffb070',size:13,t:0,dur:3.2});
}
/* 属性シナジー：ある系統の直撃で影に状態をかけ、その状態の影は別の系統から SYN_MUL 倍の傷を受ける。ボスは持続が半分。状態は戦闘中のみ（セーブには入れない）
   from：おもにかける系統（目安）　by：かける元素　to：よく効く系統　k：影の残り秒数　st：状態名　c：色。組は 2 系統の元素で自分にかからないように選ぶ（MULTI を見る） */
const SYN_MUL=1.5,SYN_T=2.5;
const SYN=[{to:['volt','ice'],k:'wetT',st:'stWet',c:'#6ab8ff',by:['sea','ocean','raincloud','geyser','tsunami','deluge','typhoon','uzushio','poseidon','leviathan','ryujin','swamp','mud','bottomless','awa','shabondama']}, // 濡れ：雷と氷の両方がよく効く
  {to:['earth'],k:'britT',st:'stBrit',c:'#e8f6ff',by:['blizzard','frost','iceage','absolutezero','sabi','fuka','shinshoku','iseki','permafrost']}, // ひび割れ：土で砕ける
  {to:['water'],k:'dryT',st:'stDry',c:'#f0d08a',by:['gust','tornado','sandstorm','fujin','kanbatsu','kouya']}, // 乾き：乾いた土や砂は水で崩れる
  {to:['flame'],k:'tinderT',st:'stTinder',c:'#ff9a4a',by:['leaves','kinosei','spore','swamp','bog']}, // 火種：木の葉・胞子・沼のガスなど燃えるものをまとわせる
  {to:['wind'],k:'stagT',st:'stStag',c:'#a8f0c8',by:['mud','frost','quicksand','jishin']}]; // よろめき：足を取られた影（地震で揺らされた影も）は風に倒される
// by：その状態をかける元素（系統にこだわらず、名前や効果に合うものだけ。よく効く系統を持つ元素は入れない）。毒・光・闇によく効く状態はない（ユーザー決定 2026-11-23）
const AMP_MUL=1.2; // 系統の結界：輪の中の影が、その系統から受ける傷の倍率
function ampAt(e,fs){ // 影がいる場所の系統の結界の倍率（同じ系統の結界は重ならない）
  if(!S.amps||!S.amps.length)return 1;
  for(const a of S.amps)if(fs.includes(a.f)&&(e.x-a.x)**2+(e.y-a.y)**2<=a.r2)return AMP_MUL;
  return 1;
}
function mvpOf(){ // この戦いで最も与ダメージが大きかった元素を返す
  let best=null;
  for(const id in S.elDmg)if(ITEMS[id]&&S.elDmg[id]>0&&(!best||S.elDmg[id]>best.dmg))best={id,dmg:S.elDmg[id]};
  return best;
}
function hurt(e,dmg,fam,srcId,srcIt){ // fam：攻撃した元素の系統（配列。どれか 1 つが当てはまれば鎧・結界・シナジーが働く）
  if(e.dead)return;
  const fs=famL(fam);
  const weak=!!e.armor&&!(e.silT>0)&&fs.includes(e.armor);
  if(weak){dmg*=moonArmor(e.def.armor);e.block=.3;tag(e,'stResist','#c4d2e6')} // 鎧の影：防ぐ系統の攻撃は 4 分の 1（沈黙中は軽減が働かない）
  const hitSyn=SYN.find(y=>e[y.k]>0&&y.to.some(f=>fs.includes(f)));
  const syn=hitSyn?(endlessPhase()==='eclipse'?2:SYN_MUL):1; // 属性シナジー：濡れ×雷・氷／ひび割れ×土／乾き×水／火種×炎／よろめき×風（いくつ重なっても 1 回だけ。呪い・vul とは別枠）
  if(hitSyn)synFx(e,hitSyn);
  const amp=fs.length?ampAt(e,fs):1; // 系統の結界（シナジー・呪いとは掛け算）
  const sa=STAGES[STAGE].aff,af=(sa&&fs.length?(sa.weak&&fs.includes(sa.weak)?AFF_WEAK:1)*(fs.includes(sa.resist)?AFF_RES:1):1) // 属性の地
    *(e.gate&&fs.length?(fs.includes(GATE_FAM[e.gate])?AFF_WEAK:1)*(fs.includes(e.gate)?AFF_RES:1):1); // 門ごとの系統の敵
  dmg*=(e.vul||1)*syn*amp*af*moonM(fs); // 月の恵み（加護・赤い月）
  const dealt=Math.min(Math.max(0,e.hp),dmg),it=HIT?HIT.it:srcIt||null,sid=it?it.id:srcId||null;
  if(dealt>0){if(it)it.dmg=(it.dmg||0)+dealt;if(sid)S.elDmg[sid]=(S.elDmg[sid]||0)+dealt}
  e.hp-=dmg;
  // 宇宙と聖域は毎フレーム命中する。ほかの攻撃の点滅を残し、照射中の敵の姿も見せる。
  if(sid!=='cosmos'&&sid!=='seiiki')e.flash=.08;
  if(FX&&!dmgOff){e.dn=(e.dn||0)+dmg;if(weak)e.dnW=1;else if(syn>1||amp>1||af>1)e.dnS=1;else if(af<1)e.dnW=1}
  if(e.hp<=0){if(it)it.kills=(it.kills||0)+1;kill(e)}else if(e.phase)bossPhase(e);
}
const ECHO_POW=.7; // 山彦のこだまの威力（1 回目に対する割合）
const STOP_RES=6,STOP_BOSS=.6;
// 罠の底上げ（2026-11-29）：罠を出たあとも遅さが TRAP_LINGER 秒残る。速い敵（spd≥60）は残りが TRAP_FAST 倍、重い敵（big）は残りと焼く・毒が TRAP_HEAVY 倍。罠の焼く・毒はみな TRAP_DOT 倍。罠で止めたあとは TRAP_STOP_RES 秒で、また止められる。罠の遅さは駆ける影の「効きにくさ」を受けない
let TRAP_LINGER=1.5,TRAP_FAST=2,TRAP_HEAVY=1.5,TRAP_DOT=2.5,TRAP_NORES=true,TRAP_STOP_RES=2; // TRAP_STOP_RES：罠で止めたあと、次に止められるまでの秒数（塔は STOP_RES）
const trapK=e=>{const f=e.def.spd>=60,h=!!e.def.big;return{lin:(f?TRAP_FAST:1)*(h?TRAP_HEAVY:1),dot:TRAP_DOT*(h?TRAP_HEAVY:1)}};
const LURE_RES=4; // 誘惑：解けたあとの耐性秒数
let HIT=null; // いま当てている塔 {it,x,y}（魂集め・誘惑で使う。毒・燃焼・罠・結界のときは null）
const soulM=it=>{const d=ITEMS[it.id];return d.soul?1+Math.min(d.soulMax,(it.souls||0)*d.soul):1}; // 魂集め：倒した数ぶん威力が上がる（上限あり）
function pathNear(P,x,y){ // 道のうち (x,y) にいちばん近い所までの道のり
  let best=0,bd=Infinity;
  for(const g of P.seg){const vx=g.bx-g.ax,vy=g.by-g.ay,k=clamp(((x-g.ax)*vx+(y-g.ay)*vy)/(g.l*g.l||1),0,1),q=(g.ax+vx*k-x)**2+(g.ay+vy*k-y)**2;if(q<bd){bd=q;best=g.s+g.l*k}}
  return best;
}
const REW_CD=3,CONF_RES=4,CONF_SPD=.6; // 巻き戻し：同じ敵には REW_CD 秒に 1 回／惑わし：解けたあとの耐性秒数・逆に歩く速さ（ふだんの速さに対する割合） // 停止が解けたあとの耐性秒数／ボスに停止の代わりにかかる減速
function applyHit(e,d,m,color,sl){
  if(e.dead)return;
  d=moonLong(d); // 月の恵み：長い夜
  const dmDur=modMul('statusDur');
  {const id=d.id; // 属性シナジーの状態：決まった元素の直接攻撃の命中で付与（毒・燃焼の tick では付けない）。延長のみ
    for(const y of SYN)if(y.by.includes(id)){const bs=e.type==='boss'||/[主王]$/.test(e.name||''),T=moonSyn(bs?SYN_T/2:SYN_T)*dmDur;if(!(e[y.k]>0))tag(e,y.st,y.c);if(T>(e[y.k]||0))e[y.k]=T}}
  if(d.sil){if(!(e.silT>0))tag(e,'stSil','#c4b0ff');e.silT=Math.max(e.silT||0,d.sil*dmDur)}
  if(d.rust&&e.armor){e.armor=null;tag(e,'stRust',d.c)} // 錆：鎧の影の鎧がなくなる（この戦いの間ずっと）
  const isBoss=e.type==='boss'||/[主王]$/.test(e.name||'');
  if(d.erase&&!isBoss&&e.hp<=e.max*d.erase){ // 無：体力の少ない敵を消し去る
    tag(e,'stErase',color);if(FX){ring(e.x,e.y,color,26,.4,2.4);burst(e.x,e.y,'#ffffff',10,120)}
    e.hp=0;kill(e);return;
  }
  if(d.warp&&!isBoss&&!(e.mirT>0)&&(!sl||e._mirSl!==sl)){
    if(sl)e._mirSl=sl;
    if(Math.random()<d.warpP){
      if(FX){ring(e.x,e.y,color,24,.35,2);burst(e.x,e.y,color,8,90)}
      e.d=Math.max(0,e.d-d.warp);const p=pathPoint(e.P,e.d);e.x=p[0];e.y=p[1];
      e.mirT=d.warpCd;e.kb=.35;e._mirSl=null;tag(e,'stKnock',color);
      if(FX)ring(e.x,e.y,color,24,.35,2);
    }
  }
  if(d.stop){
    if(isBoss){
      if(d.bossStop&&!(e.stopT>0)&&!(e.stopRes>0)&&(!d.stopP||Math.random()<d.stopP)){e.stopT=d.stop*d.bossStop;e.stopRes=e.stopT+TRAP_STOP_RES;tag(e,'stStop',color)} // セメント：主・王も短く固まる
      else if(d.kind!=='trap'&&(!d.stopP||Math.random()<d.stopP)){
        if(STOP_BOSS>=e.slow||e.slowT<=0){if(e.slowT<=0)tag(e,'stSlow','#8fe6ff');e.slow=STOP_BOSS;e.slowT=Math.max(e.slowT||0,d.stop*dmDur)}
      }
    }else if(!(e.stopT>0)&&!(e.stopRes>0)&&!(e.hazT>0)){
      if(!d.stopP||Math.random()<d.stopP){
        const sr=d.kind==='trap'?TRAP_STOP_RES:STOP_RES;e.stopT=d.stop;e.stopRes=d.stop+sr;e.hazT=Math.max(e.hazT||0,d.stop+sr);
        tag(e,'stStop',color);
        if(FX){ring(e.x,e.y,color,24,.35,2.2);flakes(e.x,e.y,5,80)}
      }
    }
  }
  if(d.stun&&!isBoss&&!(e.hazT>0)&&!(e.stopT>0)&&!(e.stopRes>0)){
    e.hazT=d.stunCd;
    if(Math.random()<d.stunP){
      e.slow=1;e.slowT=d.stun;tag(e,'stStop',color);
      if(FX)ring(e.x,e.y,color,22,.35,2);
    }
  }
  if(d.rew&&!isBoss&&!(e.rwT>0)){ // 巻き戻し：rew 秒ぶん歩いた道のりだけ戻す
    e.d=Math.max(0,e.d-e.def.spd*(e.spdM||1)*d.rew);e.rwT=REW_CD;e.kb=.3;tag(e,'stRew',color);
    if(FX){const p=pathPoint(e.P,e.d);ring(p[0],p[1],color,20,.35,2)}
  }
  if(d.conf&&!isBoss&&!(e.cfT>0)&&!(e.cfRes>0)&&(!d.confP||Math.random()<d.confP)){ // 惑わし：少しの間、来た道を逆に歩く
    e.cfT=d.conf;e.cfRes=d.conf+CONF_RES;tag(e,'stConf',color);
    if(FX)ring(e.x,e.y,color,22,.35,2);
  }
  if(d.lure&&!isBoss&&HIT&&!(e.lrT>0)&&!(e.lrRes>0)&&(!d.lureP||Math.random()<d.lureP)){ // 誘惑：その塔のいちばん近くの道まで引き返して立ち止まる（渦潮の whirl は同じ動きで、見た目と名前だけ「巻きこみ」）
    e.lrD=pathNear(e.P,HIT.x,HIT.y);e.lrT=d.lure;e.lrRes=d.lure+LURE_RES;e.lrW=!!d.whirl;e.cfT=0;tag(e,d.whirl?'stWhirl':'stLure',color);
    if(FX)ring(e.x,e.y,color,22,.35,2);
  }
  if(d.knock&&!isBoss&&!(e.knT>0)){e.d=Math.max(0,e.d-d.knock);e.knT=.8;e.kb=.3;tag(e,'stKnock','#ffffff')}
  if(d.drain&&d.drain>=(e.drainT>0?e.drain:0)-1e-6){if(!(e.drainT>0))tag(e,'stCurse','#d98aff');e.drain=d.drain;e.drainT=DRAIN_T*dmDur;e.drainSrc=d.id;e.drainIt=HIT?HIT.it:(sl&&sl.item||null)} // 呪い：命を削る
  const isTr=d.kind==='trap'&&!!sl,tk=isTr?trapK(e):null; // 罠：出たあとも遅さが残り、速い敵・重い敵によく効く
  if(isTr&&tk.dot!==1)m*=tk.dot;
  const slw=((d.stun||0)>=1||(d.stop||0)>=1)&&d.kind==='trap'&&!d.bossStop&&isBoss?d.slow*.5:d.slow,sT=(isTr?TRAP_LINGER*tk.lin:d.slowT)*dmDur;
  if(slw&&(slw>=e.slow||e.slowT<=0)){if(e.slowT<=0)tag(e,'stSlow','#8fe6ff');e.slowNR=isTr;e.slow=slw;e.slowT=e.slow===slw?Math.max(e.slowT||0,sT):sT}
  // 燃焼（e.dot）と毒（e.pd）は別々の枠：同じ敵が燃えながら毒にもかかる（2026-12-07。それまでは 1 つの枠を取り合い、燃やす塔の隣で毒がかからなかった）
  // それぞれの枠の中では、強いほうが残る（重ねがけはしない）
  if(d.dot){const it0=HIT?HIT.it:(sl&&sl.item||null);
    if(POISON.has(d.id)){if(d.dot*m>=e.pd||e.pdT<=0){if(e.pdT<=0)tag(e,'stPoison','#a8f06a');e.pd=d.dot*m;e.pdT=d.dotT*dmDur;e.pdF=d.fam;e.pdSrc=d.id;e.pdIt=it0}}
    else if(d.dot*m>=e.dot||e.dotT<=0){if(e.dotT<=0)tag(e,'stBurn','#ffa060');e.dot=d.dot*m;e.dotT=d.dotT*dmDur;e.dotC=color;e.dotF=d.fam;e.dotSrc=d.id;e.dotIt=it0}}
  if(d.plague&&e.pdT>0){if(!e.plague)tag(e,'stPlague','#c8f070');e.plague=d.plague} // 疫病：この影が毒のまま倒れると、まわりへうつる
}
// 影の図鑑の記録（演出を出さない自動プレイ FX=false では数えない）
const foeKey=e=>e.final?sprKey(e):e.type;
function foeSeen(e){
  if(!FX)return;const k=foeKey(e);if(foes.seen[k]===undefined)foes.seen[k]=STAGE;
  if(e.armor&&!foes.arm.includes(e.armor))foes.arm.push(e.armor)}
function foeKill(e){
  const k=foeKey(e);foes.kills[k]=(foes.kills[k]||0)+1;
  if(e.final){const w=foes.kw[k]=Array.isArray(foes.kw[k])?foes.kw[k]:[0,0,0];w[NIGHT]=1}}
function kill(e){
  if(e.def.split&&!e.dead){ // 分かれる影：倒れた場所から小さい影が出る（魔力は親のぶんだけ）
    for(let i=0;i<e.def.split;i++){const hp=e.max*.3;
      S.enemies.push({type:'mite',def:ENEMY.mite,P:e.P,hp,max:hp,d:Math.max(0,e.d-i*9),x:e.x,y:e.y,r:ENEMY.mite.r*1.15,
        slow:0,slowT:0,dot:0,dotT:0,pd:0,pdT:0,dotC:'#fff',silT:0,flash:0,ph:rnd(TAU),reward:0,dead:false,final:false,gate:e.gate,prev:e.prev});foeSeen(S.enemies[S.enemies.length-1])}
    if(FX){ring(e.x,e.y,e.def.rim,34,.35,3);burst(e.x,e.y,e.def.rim,12,150)}
  }
  if(e.plague&&e.pdT>0&&!e.dead){const r=e.plague,pd={id:'ekibyo',dot:e.pd,dotT:4,fam:e.pdF,plague:r}; // 疫病：毒で倒れた影から、まわりの影へ同じ毒がうつる
    for(const o of S.enemies)if(!o.dead&&o!==e&&(o.x-e.x)**2+(o.y-e.y)**2<r*r)applyHit(o,pd,1,'#a0d040');
    if(FX){ring(e.x,e.y,'#a0d040',r,.5,2.5);burst(e.x,e.y,'#bff070',14,120)}}
  const gm=e.reward>0?goldAt(e.x,e.y):1;
  if(gm>1&&FX){
    floatText(e.x,e.y-e.r-14,'◆×'+gm,'#ffd24a',FS.f1);
    if(gm===ITEMS.hougyoku.gold)RankSix.cast(ITEMS.hougyoku,e.x,e.y,32);
  }
  if(HIT&&!e.dead){const sd=ITEMS[HIT.it.id];if(sd&&sd.soul&&(HIT.it.souls||0)*sd.soul<sd.soulMax){HIT.it.souls=(HIT.it.souls||0)+1; // 魂集め：倒した塔へ魂が飛んでいく
    if(FX)P(e.x,e.y,(HIT.x-e.x)/.5,(HIT.y-e.y)/.5,.5,3.2,sd.c,{drag:0})}}
  e.dead=true;S.manaFrac=(S.manaFrac||0)+e.reward*gm*moonGold()*modMul('killMana',e);const gain=Math.floor(S.manaFrac+1e-9);S.manaFrac-=gain;S.mana+=gain;S.wGain=(S.wGain||0)+gain;S.wKill=(S.wKill||0)+1;
  if(e.final&&!S.enemies.some(o=>o.final&&!o.dead)){S.queue=[]; // 夜の王（2 体なら 2 体とも）を倒すと、残りの敵は消えて、その波は終わり（最後の波ならクリア）
    for(const o of S.enemies)if(!o.dead){o.dead=true;if(FX){smoke(o.x,o.y,'#1a1230',6,o.r,9,.7,.7);burst(o.x,o.y,o.def.rim,8,90)}}}
  if(!FX)return;
  const boss=e.type==='boss';
  if(e.dn>=1)dnumPop(e); // とどめの数字は、ためずにすぐ出す
  foeKill(e);
  stats.kills++;if(boss){const pair=e.final&&S.enemies.some(q=>q!==e&&q.final&&!q.dead); // 夜の王が2体のときは、2体目を倒したときに1回と数える
    if(!pair){stats.bosses++;if(e.final)stats.kings++}
    if(!DAILY)grantAch('firstBoss')} // 主の実績は、ふつうのステージで倒したときだけ（今日の挑戦は進行に数えない）。合計の数（stats）には挑戦のぶんも入る
  checkAch();
  burst(e.x,e.y,e.def.rim,boss?50:10,boss?260:110);burst(e.x,e.y,'#1a1230',6,60,{ty:'d'});
  if(boss){ring(e.x,e.y,'#ff3b6b',140,.7,5);ring(e.x,e.y,'#ffffff',90,.4,2);sparks(e.x,e.y,'#ffd0d8',40,380);shake(12);sfx.bossDown(e.x);S.flash=.3;S.flashC='#ff3b6b';
    P(e.x,e.y,0,0,.22,e.r*5,'#ffffff');hitStop(e.final?HS_KING:HS_BOSS);buzz(e.final?[30,30,80]:40)}
  else if(e.def.big){ // 大型：白い閃きと輪、軽い揺れ、重い音
    P(e.x,e.y,0,0,.14,e.r*3.4,'#ffffff');ring(e.x,e.y,'#ffffff',e.r*2.8,.22,3,e.r*.6);sparks(e.x,e.y,'#ffffff',8,240);shake(3.5);sfx.thud(e.x);hitStop(HS_BIG);buzz(12)}
  else sfx.kill(e.x);
  const n=boss?12:Math.min(3,1+(e.reward/6|0));
  for(let i=0;i<n;i++)fx.push({ty:'mana',x:e.x,y:e.y,cx:e.x+rnd(-60,60),cy:e.y+rnd(-70,-20),t:-i*.05,dur:rnd(.5,.75)});
}
// 灯への攻撃：主は 1.1 秒ごとに 1。主は 8 回攻撃すると去る（これまでの「通すと 8 減る」と同じ上限）。
// 夜の王はためが長く、3.5 秒ごとに 5 の重い一撃（2026-11-25。それまでは 1.1 秒ごとに 2）。王は倒すまで去らない
const SIEGE_FIRST=1.4,SIEGE_EVERY=1.1,SIEGE_MAX=8,KING_SIEGE_FIRST=2.6,KING_SIEGE_EVERY=3.5,KING_SIEGE_DMG=5;
const siegeEvery=e=>e.final?KING_SIEGE_EVERY:SIEGE_EVERY;
function loseLives(n){S.lives-=n;if(S.feat)S.feat.lost+=n} // 灯を失う。あとで回復しても「失った」ことは残る（実績「消えない灯」）
function siegeHit(e){
  const dmg=e.final?KING_SIEGE_DMG:1;loseLives(dmg);S.coreHit=1;e.lunge=1;e.hits++;
  if(e.final){shake(16);S.flash=.45;S.flashC='#ff2a4a';sfx.leak();sfx.boom();buzz([60,40,120]);hitStop(HS_BOSS);
    burst(CORE.x,CORE.y,'#ff2a4a',40,280);ring(CORE.x,CORE.y,'#ff2a4a',130,.6,6);ring(CORE.x,CORE.y,'#ffe45c',70,.4,3);floatText(CORE.x-6,CORE.y-40,'−'+dmg,'#ff8a9a',FS.f5)}
  else{shake(6);S.flash=.22;S.flashC='#ff2a4a';sfx.leak();buzz(40);
  burst(CORE.x,CORE.y,'#ff2a4a',16,170);ring(CORE.x,CORE.y,'#ff2a4a',60,.4,4);floatText(CORE.x-6,CORE.y-34,'−'+dmg,'#ff8a9a',FS.f3)}
  if(S.lives<=0){S.lives=0;if(!S.over)gameOver();return} // 陥落したあとに重ねて攻撃されても、灯は 0 より下げない
  if(!e.final&&e.hits>=SIEGE_MAX){e.dead=true;if(FX){burst(e.x,e.y,e.def.rim,20,160);smoke(e.x,e.y,'#1a1230',8,20,10,.8,.7)}}
}
function leak(e){
  S.leaks[e.type]=(S.leaks[e.type]||0)+1; // 種類ごとに、抜けた数を数える（調整用）
  e.dead=true;loseLives(e.def.life);S.coreHit=1;
  shake(8);S.flash=.3;S.flashC='#ff2a4a';sfx.leak();buzz(60);
  burst(CORE.x,CORE.y,'#ff2a4a',24,180);ring(CORE.x,CORE.y,'#ff2a4a',80,.5,4);
  if(S.lives<=0){S.lives=0;if(!S.over)gameOver()} // 陥落と同じ瞬間にほかの影が抜けても、灯は 0 より下げない
}
function inRange(x,y,R,max){ // 射程内の敵を、ゴールに近い順に
  const a=[];
  for(const e of S.enemies){if(e.dead)continue;const dx=e.x-x,dy=e.y-y;if(dx*dx+dy*dy<=(R+e.r)*(R+e.r))a.push(e)}
  a.sort((p,q)=>(p.P.len-p.d)-(q.P.len-q.d));return max?a.slice(0,max):a;
}
// 支援：魔法陣の上の支援の塔が、広さの中にいる味方の塔を強める。重ならない（いちばん強い 1 つだけ）。支援の塔どうしと罠には効かない
function wardTick(dt=1/30){ // 浄めの霧：広さの中にいる影は、ずっと沈黙（回復と鎧が働かない）。系統の結界の輪もここで集める
  S.amps=[];
  for(const sl of slots){const it=sl.item;if(!it||!sl.field||it.hide>0||it.held)continue;const d=ITEMS[it.id];
    if(d.amp){S.amps.push({f:d.amp,x:sl.x,y:sl.y,r2:d.range*d.range});continue}
    if(d.ward!=='sil'&&!(d.kind==='ward'&&d.slow))continue;
    for(const e of S.enemies){if(e.dead||(e.x-sl.x)**2+(e.y-sl.y)**2>d.range*d.range)continue;
      if(d.slow)applyHit(e,d,1,d.c); // 廃墟：広さの中の影はずっと遅くなる
      if(d.ward!=='sil')continue;
      if(!(e.silT>0)){
        tag(e,'stSil',d.c);sfx.ward(d,sl.x);
        if(FX&&d.t===6)RankSix.cast(d,e.x,e.y,26);
      }
      e.silT=Math.max(e.silT||0,.3);if(d.dps)hurt(e,d.dps*enhM(it)*dt,d.fam,d.id,it)}}
}
function goldAt(x,y){ // 竜の宝玉：その場所で倒した影の魔力の倍率
  let g=1;for(const sl of slots){const it=sl.item;if(!it||!sl.field||it.hide>0||it.held)continue;const d=ITEMS[it.id];
    if(d.gold&&(x-sl.x)**2+(y-sl.y)**2<=d.range*d.range)g=Math.max(g,d.gold)}
  return g;
}
function calcBuffs(){
  const sup=[];for(const sl of slots){const it=sl.item;if(!it)continue;it.buff=null;if(sl.field&&isBuffer(it.id)&&!(it.hide>0)&&!it.held)sup.push(sl)}
  if(!sup.length||dailyMut()==='noSupport')return;
  for(const sl of slots){const it=sl.item;if(!it||!sl.field||isSupport(it.id))continue;
    for(const sp of sup){if(sp===sl)continue;const b=ITEMS[sp.item.id];if((sl.x-sp.x)**2+(sl.y-sp.y)**2<=b.range*b.range&&(!it.buff||b.buffD>it.buff.buffD))it.buff=b}}
}
// 万華鏡：1 発ごとに 5 属性（炎・氷・雷・光・闇）から 1 つを選ぶ
const KALEIDO=[
  {fam:'flame',c:'#ff6a3d',dmg:260,dot:75,dotT:3,splash:38},
  {fam:'ice',  c:'#8fe6ff',dmg:240,slow:.5,slowT:1.8,splash:38},
  {fam:'volt', c:'#ffe45c',dmg:480,splash:38},
  {fam:'light',c:'#fff2a0',dmg:310,splash:52},
  {fam:'dark', c:'#c070ff',dmg:250,drain:.0225,splash:38},
];
for(const k of KALEIDO){k.dmg*=TIER_HP[5];if(k.dot)k.dot*=TIER_HP[5]} // ★5 の威力の見直し（2026-12-21、js/data/elements.js の TIER_POW）に合わせる
const MIRROR_T=4,MIRROR_HI=.5; // 鏡は自分（★4）より★の高い塔を、威力を半分にして映す
// 鏡：射程内にいる攻撃系タワー（support / trap / mirror 以外）から最もティアが高いものを選ぶ
function findMirrorSrc(sl,R){
  let best=null;
  for(const s of slots){
    const it=s.item;if(!it||s===sl||!s.field||it.hide>0||it.held)continue;
    const d=ITEMS[it.id];if(noAtk(d)||d.kind==='trap'||d.kind==='mirror')continue;
    if((s.x-sl.x)**2+(s.y-sl.y)**2<=R*R&&(!best||d.t>best.t||(d.t===best.t&&dpsOf(d)>dpsOf(best))))best=d;
  }
  return best;
}
// 跳弾：命中した敵の位置から 150px 以内の最も近い「まだこの弾が当たっていない」敵へ新しい弾を飛ばす（威力は跳ねるごとに 0.75 倍）
const RICO_R=150,RICO_M=.75,CHG_EVERY=1.5,CHG_GAP=.12;
function spawnRico(x,y,d,m,rem,hit){
  if(!(rem>0))return;
  let best=null,bd=RICO_R*RICO_R;
  for(const e of S.enemies){if(e.dead||hit.has(e))continue;const q=(e.x-x)**2+(e.y-y)**2;if(q<=bd){bd=q;best=e}}
  if(!best)return;
  const vis=VIS[d.id]||'orb',sh={x,y,tx:best.x,ty:best.y,tg:best,d,m:m*RICO_M,vis,h:0,a:Math.atan2(best.y-y,best.x-x),rot:rnd(TAU),seed:rnd(99),
    spd:d.fast?900:vis==='bullet'?720:vis==='blade'?560:LOB[vis]?310:d.splash?350:560,rico:rem-1,hit,src:HIT};
  if(vis==='snipe'&&FX)fx.push({ty:'line',x,y,ex:best.x,ey:best.y,color:d.c,t:0,dur:.14});
  sh.d0=Math.max(30,Math.hypot(best.x-x,best.y-y));S.shots.push(sh);
}
function idleChg(it,d,dt){ // 波の最中、射程内に敵がいない間、1.5 秒ごとにチャージが 1 溜まる（最大 d.chg）
  it.chgB=0;if(!d.chg||(it.chg||0)>=d.chg){it.chgT=0;return}
  if(!S.active)return; // 波が止まっている間は溜めない（溜まりかけの時間もそのまま止める）
  it.chgT=(it.chgT||0)+dt;while(it.chgT>=CHG_EVERY&&it.chg<d.chg){it.chgT-=CHG_EVERY;it.chg=(it.chg||0)+1;if(FX)ring(it.rx,it.ry,d.c,28,.3,1.8,8)}
}
function useChg(it,d,rate){ // 攻撃を始める際、溜まったチャージを全て消費し、その数だけ追加の高速連射（間隔 0.12 秒）を行う
  if((it.chg||0)>0){it.chgB=(it.chgB||0)+it.chg;it.chg=0;it.chgT=0}
  if((it.chgB||0)>0){it.chgB--;it.cd+=CHG_GAP}else it.cd+=1/rate;
  if(it.cd<0)it.cd=0;
}
function towerFire(sl,it,dt){
  HIT={it,x:sl.x,y:sl.y};
  const d=ITEMS[it.id],b=it.buff,m=(b?1+b.buffD*moonBuff():1)*enhM(it)*soulM(it)*moonTower()*modMul('towerDmg',sl,it),rm=(b?1+b.buffR*moonBuff():1)*modMul('towerRate',sl,it),R=d.range*modMul('towerRange',sl,it),x=sl.x,y=sl.y; // m：ダメージの倍率、rm：攻撃速度の倍率（支援・月の恵み・MODS を含む）
  if(noAtk(d)){it.beamT.length=0;return}
  if(d.kind==='beam'&&!d.rate){
    const opening=!it.beamT.length,ts=inRange(x,y,R,d.beams);it.beamT=ts;it.beamC=null;
    if(!ts.length){idleChg(it,d,dt);it.cd=0;return}
    for(const e of ts){applyHit(e,d,m,d.c);hurt(e,d.dmg*m*rm*dt,d.fam);if(FX&&Math.random()<dt*14)sparks(e.x,e.y,d.c,1,90)}
    if((it.chg||0)>0){it.chgB=(it.chgB||0)+it.chg;it.chg=0;it.chgT=0;it.cd=0}
    if((it.chgB||0)>0){it.cd-=dt;if(it.cd<=0){it.chgB--;it.cd+=CHG_GAP;it.kick=1;
      for(const e of ts){applyHit(e,d,m,d.c);hurt(e,d.dmg*.5*m,d.fam);if(FX){fx.push({ty:'line',x,y,ex:e.x,ey:e.y,color:d.c,t:0,dur:.16});sparks(e.x,e.y,d.c,4,130)}}}}
    if(ts.length){it.kick=Math.max(it.kick,opening&&d.t===6?1:.35);sfx.shoot(d,x,opening)}
    return;
  }
  if(it.beamDur>0){it.beamDur-=dt;it.beamT=it.beamT.filter(e=>!e.dead);if(it.beamDur<=0)it.beamT.length=0}else it.beamT.length=0;
  let ts=inRange(x,y,R);
  if(!ts.length){idleChg(it,d,dt);it.cd=Math.max(0,it.cd-dt);return}
  it.cd-=dt;if(it.cd>0)return;
  let ad=d;
  if(d.kind==='mirror'){
    ad=findMirrorSrc(sl,R);
    if(!ad){it.cd=0;return}
    if(ad.t>MIRROR_T)ad=Object.assign({},ad,{dmg:ad.dmg*MIRROR_HI,dot:ad.dot&&ad.dot*MIRROR_HI}); // ★5以上は半分の威力で映す
  }
  useChg(it,d,(d.kind==='mirror'&&ad.rate?ad.rate:d.rate)*rm);it.kick=1; // 鏡の攻撃速度は映した塔に合わせる（照射し続ける塔は 1 秒に 1 回）
  if(ad.kaleido)ad=Object.assign({},ad,pick(KALEIDO));
  if(ad.kind==='beam'){
    const bts=ts.slice(0,ad.beams||1);it.beamT=bts;it.beamC=ad.c;it.beamDur=.24;
    for(const e of bts){
      if(ad.splash){for(const o of S.enemies){if(!o.dead&&(o.x-e.x)**2+(o.y-e.y)**2<(ad.splash+o.r)**2){applyHit(o,ad,m,ad.c);hurt(o,ad.dmg*m,ad.fam)}}}
      else{applyHit(e,ad,m,ad.c);hurt(e,ad.dmg*m,ad.fam)}
      if(FX){fx.push({ty:'line',x,y,ex:e.x,ey:e.y,color:ad.c,t:0,dur:.22});sparks(e.x,e.y,ad.c,5,130);
        if(ad.splash){ring(e.x,e.y,ad.c,ad.splash,.3,2.5);burst(e.x,e.y,ad.c,8,110)}}
    }
    sfx.shoot(ad,x);return;
  }
  if(ad.kind==='pulse'){
    for(const e of ts){applyHit(e,ad,m,ad.c);hurt(e,ad.dmg*m,ad.fam)}
    if(ad.echo)(S.echoes=S.echoes||[]).push({t:ad.echo,x,y,R,ad,m,src:HIT}); // 山彦：少し遅れて、もう一度当たる
    if(FX)pulseFx(VIS[ad.id],x,y,R,ad);sfx.shoot(ad,x);return;
  }
  // 毒・氷・呪いは、まだ効いていない敵を先に狙う
  let tg=ts[0];
  if(ad.kind==='bolt'&&(ad.dot||ad.slow||ad.drain)){
    tg=ts.find(e=>ad.drain?!(e.drainT>0):ad.slow?e.slowT<=0:POISON.has(ad.id)?e.pdT<=0:e.dotT<=0)||ts[0];
  }
  if(ad.kind==='chain'){
    const hit=[tg];let cur=tg,dm=ad.dmg*m;const pts=[[x,y],[tg.x,tg.y]];
    applyHit(tg,ad,m,ad.c);hurt(tg,dm,ad.fam);
    for(let i=1;i<ad.chain;i++){
      let bestE=null,bd=95*95;
      for(const e of S.enemies){if(e.dead||hit.includes(e))continue;const q=(e.x-cur.x)**2+(e.y-cur.y)**2;if(q<bd){bd=q;bestE=e}}
      if(!bestE)break;dm*=.85;hit.push(bestE);pts.push([bestE.x,bestE.y]);applyHit(bestE,ad,m,ad.c);hurt(bestE,dm,ad.fam);cur=bestE;
    }
    if(FX&&ad.t===6)RankSix.cast(ad,x,y,R,pts);
    else if(FX){fx.push({ty:'zap',pts,color:ad.c,t:0,dur:.18,seed:rnd(99)});
      for(const p of pts.slice(1)){sparks(p[0],p[1],ad.c,3,120);
        if(ad.knock)ring(p[0],p[1],ad.c,3,.3,3,26);        // 磁石：輪がすぼまって引き寄せる
        if(ad.slow){flakes(p[0],p[1],2,70);ring(p[0],p[1],'#bfeaff',18,.3,2)}}}
    sfx.shoot(ad,x);return;
  }
  if(ad.kind==='pierce'){
    const a=Math.atan2(tg.y-y,tg.x-x),L=R*1.25,ex=x+Math.cos(a)*L,ey=y+Math.sin(a)*L,pHit=[];
    for(const e of S.enemies){if(e.dead)continue;
      const k=clamp(((e.x-x)*(ex-x)+(e.y-y)*(ey-y))/(L*L),0,1),px=x+(ex-x)*k,py=y+(ey-y)*k;
      if((e.x-px)**2+(e.y-py)**2<(e.r+9)**2){pHit.push(e);applyHit(e,ad,m,ad.c);hurt(e,ad.dmg*m,ad.fam);if(FX)sparks(e.x,e.y,ad.c,3,140)}}
    if(ad.rico&&pHit.length){const hs=new Set(pHit),src=pHit[0];spawnRico(src.x,src.y,ad,m,ad.rico,hs)}
    if(FX)pierceFx(VIS[ad.id],x,y,ex,ey,ad,a);sfx.shoot(ad,x);return;
  }
  const vis=VIS[ad.id]||'orb',sh={x,y,tx:tg.x,ty:tg.y,tg,d:ad,m,vis,h:0,a:Math.atan2(tg.y-y,tg.x-x),rot:rnd(TAU),seed:rnd(99),
    spd:ad.fast?900:vis==='bullet'?720:vis==='blade'?560:LOB[vis]?310:ad.splash?350:480,rico:ad.rico||0,hit:ad.rico?new Set():null,src:HIT};
  if(vis==='meteor'){sh.x=tg.x-100;sh.y=tg.y-330;sh.spd=640}                 // 終焉：空から落ちてくる
  if(vis==='snipe'&&FX)fx.push({ty:'line',x,y,ex:tg.x,ey:tg.y,color:ad.c,t:0,dur:.14});
  sh.d0=Math.max(30,Math.hypot(tg.x-sh.x,tg.y-sh.y));S.shots.push(sh);
  sfx.shoot(ad,x);
}
function shotHit(s){HIT=s.src||null;shotHit0(s);HIT=null}
function shotHit0(s){
  const d=s.d,dm=d.dmg*s.m;
  if(d.fuse){(S.fuses=S.fuses||[]).push({t:d.fuse,T:d.fuse,x:s.x,y:s.y,d,m:s.m,dm,src:HIT});return} // 爆弾：落ちた場所で少し遅れて爆ぜる
  if(d.splash){sfx.hit(d,s.x);
    for(const e of S.enemies){if(e.dead)continue;if((e.x-s.x)**2+(e.y-s.y)**2<(d.splash+e.r)**2){if(s.hit)s.hit.add(e);applyHit(e,d,s.m,d.c);hurt(e,dm,d.fam)}}
    if(s.rico>0){if(!s.hit)s.hit=new Set();if(s.tg)s.hit.add(s.tg);spawnRico(s.x,s.y,d,s.m,s.rico,s.hit)}
  }else if(s.tg&&!s.tg.dead){
    const e=s.tg,hx=e.x,hy=e.y;if(s.hit)s.hit.add(e);
    applyHit(e,d,s.m,d.c);hurt(e,dm,d.fam);
    if(!e.dead)sfx.hit(d,hx); // とどめでは破砕音を優先
    if(s.rico>0){if(!s.hit)s.hit=new Set([e]);spawnRico(hx,hy,d,s.m,s.rico,s.hit)}
  }else return;
  if(FX)impact(s);
}
function noteFeat(){ // この戦いの記録：波の最中に盤面へ置いてあるもの。波の前に置いて片づけただけのものは数えない
  const f=S.feat;if(!f)return;let n=0;
  for(const sl of slots)if(sl.item&&!sl.bench){if(sl.field)n++;const t=ITEMS[sl.item.id].t;if(t>f.top)f.top=t}
  if(n>f.towers)f.towers=n;
}
function update(dt){
  S.time+=dt;
  if(S.fuses&&S.fuses.length){for(const o of S.fuses){o.t-=dt;if(o.t>0)continue;o.done=true;HIT=o.src||null;for(const e of S.enemies)if(!e.dead&&(e.x-o.x)**2+(e.y-o.y)**2<(o.d.splash+e.r)**2)applyHit(e,o.d,o.m,o.d.c);blast(o.x,o.y,o.d.splash,o.dm,o.d,false);HIT=null}S.fuses=S.fuses.filter(o=>!o.done)}
  if(S.echoes&&S.echoes.length){for(const o of S.echoes){o.t-=dt;if(o.t>0)continue;o.done=true;HIT=o.src||null;for(const e of inRange(o.x,o.y,o.R)){applyHit(e,o.ad,o.m,o.ad.c);hurt(e,o.ad.dmg*o.m*ECHO_POW,o.ad.fam)}HIT=null;if(FX){pulseFx(VIS[o.ad.id],o.x,o.y,o.R*.85,o.ad);sfx.shoot(o.ad,o.x)}}S.echoes=S.echoes.filter(o=>!o.done)}
  if(S.active){
    S.wt+=dt;if(FX)noteFeat();
    // 主の出現予定と同じ時計を使う。途中で速度変更・一時停止しても表示がずれない。
    if(S.bossAt!==null&&!S.warnFinal&&(!S.warned||S.warn>0)){
      const left=S.bossAt-S.wt;
      if(left<=WARN_LEAD){
        if(!S.warned&&FX&&left>0){sfx.warn();buzz([60,80,60,80,60])}
        S.warned=true;S.warn=FX?Math.max(0,left):0;
        if(left<=.06*S.speed)stopBossCue();
      }
    }
    while(S.queue.length&&S.queue[0].at<=S.wt)spawnEnemy(S.queue.shift());
    // 夜の王がいる間は、入口から雑魚が少しずつ湧きつづける（魔力は少しだけ）。王を倒すと、残りの敵は消えて波が終わる
    if(S.enemies.some(e=>e.final&&!e.dead)){S.kingCallT=(S.kingCallT??KING_CALL_FIRST)-dt;
      if(S.kingCallT<=0){S.kingCallT+=KING_CALL_EVERY;S.kingCallN=(S.kingCallN||0)+1;S.queue.push({type:S.kingCallN%3?'shade':'wisp',at:S.wt,m:1,free:true,call:true})}}
    else S.kingCallT=null;
  }
  for(const e of S.enemies){
    if(e.dead)continue;
    if(e.knT>0)e.knT-=dt;if(e.kb>0)e.kb-=dt;if(e.rwT>0)e.rwT-=dt;if(e.cfT>0)e.cfT-=dt;if(e.cfRes>0)e.cfRes-=dt;if(e.lrT>0)e.lrT-=dt;if(e.lrRes>0)e.lrRes-=dt;if(e.mirT>0)e.mirT-=dt;if(e.hazT>0)e.hazT-=dt;
    if(e.stopT>0)e.stopT-=dt;if(e.stopRes>0)e.stopRes-=dt;if(e.silT>0)e.silT-=dt;
    if(e.slowT>0&&!(e.stopT>0))e.slowT-=dt; // 停止中は減速タイマーを進めない（停止明けに効く）
    if(e.drainT>0){e.drainT-=dt;const bs=e.type==='boss'||/[主王]$/.test(e.name||'');hurt(e,e.max*e.drain*(bs?DRAIN_BOSS:1)*dt,null,e.drainSrc,e.drainIt);if(e.dead)continue;e.flash=0} // 呪い：最大体力の割合で削る
    if(STAGES[STAGE].aff&&STAGES[STAGE].aff.wet)e.wetT=9;else if(e.wetT>0)e.wetT-=dt;for(const y of SYN)if(y.k!=='wetT'&&e[y.k]>0)e[y.k]-=dt; // 沈んだ都：影はいつも濡れている
    if(e.dotT>0){e.dotT-=dt;hurt(e,e.dot*dt,e.dotF,e.dotSrc,e.dotIt);if(e.dead)continue;e.flash=0;
      if(FX&&Math.random()<dt*10)flameP(e.x,e.y-e.r*.3,'#ff7a3a',1,e.r*.7)}
    if(e.pdT>0){e.pdT-=dt;hurt(e,e.pd*dt,e.pdF,e.pdSrc,e.pdIt);if(e.dead)continue;e.flash=0; // 毒（燃焼とは別の枠）
      if(FX&&Math.random()<dt*10)P(e.x+rnd(-e.r,e.r),e.y+rnd(-e.r,e.r)*.5,rnd(-6,6),rnd(-40,-20),.6,rnd(1.8,3),'#a8f06a',{ty:'w',g:-20,drag:.5})}
    if(e.flash>0)e.flash-=dt;
    if(e.dn>0){e.dnT=(e.dnT||0)-dt;if(e.dnT<=0)dnumPop(e)}
    if(e.block>0)e.block-=dt;if(e.healed>0)e.healed-=dt;if(e.pulse>0)e.pulse-=dt*1.6;
    if(e.def.heal&&!(e.silT>0)){e.healT-=dt; // 癒す影：まわりの傷ついた影を治す（沈黙中は回復しない）
      if(e.healT<=0){e.healT=HEAL_EVERY;let n=0;const hm=endlessPhase()==='eclipse'?1.4:1;
        for(const o of S.enemies){if(o===e||o.dead||o.def.heal||o.type==='boss'||o.hp>=o.max||(o.x-e.x)**2+(o.y-e.y)**2>HEAL_R*HEAL_R)continue;
          o.hp=Math.min(o.max,o.hp+o.max*e.def.heal*hm);o.healed=.6;n++}
        e.pulse=n?1:.35;if(n&&FX)ring(e.x,e.y,'#9affc8',HEAL_R,.5,2,10)}}
    if(e.born>0)e.born-=dt;if(e.rageT>0)e.rageT-=dt;
    if(e.phase>1&&FX&&Math.random()<dt*(e.phase>2?22:12))flameP(e.x+rnd(-e.r,e.r)*.8,e.y-e.r*.4,e.phase>2?'#ffb040':'#ff5a2a',1,5); // 怒った主は炎をまとう
    const stopped=e.stopT>0||(e.slowT>0&&e.slow>=1),epS=modMul('enemySpd',e);
    if(e.lrT>0){if(!stopped){const dd=e.lrD-e.d,st=e.def.spd*(e.spdM||1)*moonSpd()*epS*dt;e.d+=Math.abs(dd)<=st?dd:Math.sign(dd)*st}} // 誘惑中は塔のそばまで引き返して待つ
    else e.d+=e.def.spd*(e.spdM||1)*moonSpd()*epS*(stopped?0:e.slowT>0?1-e.slow*(1-(e.slowNR&&TRAP_NORES?0:e.def.res||0)):1)*(e.cfT>0?-CONF_SPD:1)*dt;if(e.d<0)e.d=0; // 惑わし中は来た道を逆に歩く
    if(e.d>=e.P.len){
      if(e.type!=='boss'){leak(e);continue}
      // 主・王は通り抜けず、灯の前に居すわって攻撃する。その間に倒せば被害はそこまで
      e.d=e.P.len;if(!e.siege){e.siege=true;e.atk=e.final?KING_SIEGE_FIRST:SIEGE_FIRST;e.hits=0;if(FX){floatText(CORE.x-60,CORE.y-46,TT('siege'),'#ff8a9a',FS.f2);sfx.siege()}}
      if(!stopped)e.atk-=dt;if(e.lunge>0)e.lunge-=dt*4;
      if(!stopped&&e.atk<=0){e.atk+=e.atkEvery||siegeEvery(e);siegeHit(e);if(e.dead)continue}
    }else e.siege=false;
    const p=pathPoint(e.P,e.d);e.x=p[0];e.y=p[1];
  }
  calcBuffs();wardTick(dt);
  for(const sl of slots){
    const it=sl.item;if(!it)continue;
    if(it.hide>0||it.held||sl.bench){it.beamT.length=0;continue}
    if(sl.path){ // 罠：上を通る敵にかかり続ける
      const d=ITEMS[it.id],tr=d.range*moonTrap(); // 月の恵み：深い罠
      if(d.boom){if(it.cd>0){it.cd-=dt;continue}if(S.enemies.some(e=>!e.dead&&!e.def.fly&&(e.x-sl.x)**2+(e.y-sl.y)**2<(d.range+e.r*.5)**2))explode(sl,d);continue} // 火薬：踏まれたら爆ぜて消える（地雷・地雷原は消えずに、しばらくするとまた爆ぜる）
      let occupied=false;
      for(const e of S.enemies){
        if(e.dead||e.def.fly)continue;
        if((e.x-sl.x)**2+(e.y-sl.y)**2<(tr+e.r*.5)**2){
          occupied=true;applyHit(e,d,enhM(it)*moonTrap(),d.c,sl);
        }else if(e._mirSl===sl)e._mirSl=null;
      }
      if(FX)sfx.trap(it,sl.x,occupied);
      continue;
    }
    towerFire(sl,it,dt);HIT=null;
  }
  for(const s of S.shots){
    if(s.tg&&!s.tg.dead){s.tx=s.tg.x;s.ty=s.tg.y}
    const dx=s.tx-s.x,dy=s.ty-s.y,l=Math.hypot(dx,dy),st=s.spd*dt;
    if(l<=st+4){s.x=s.tx;s.y=s.ty;shotHit(s);s.done=true}
    else{s.x+=dx/l*st;s.y+=dy/l*st;s.a=Math.atan2(dy,dx);s.rot+=dt*9;
      s.h=LOB[s.vis]?Math.sin(Math.PI*clamp(1-l/s.d0,0,1))*Math.min(70,s.d0*.42):0;if(FX)shotTrail(s)}
  }
  S.shots=S.shots.filter(s=>!s.done);
  S.enemies=S.enemies.filter(e=>!e.dead);
  if(S.active&&!S.queue.length&&!S.enemies.length&&!S.over)endWave();
}
function endWave(){
  S.active=false;S.warn=0;const bonus=waveBonus();S.mana+=bonus;
  if(FX)stats.waves++;
  if(DAILY)dailyRecord(S.wave);
  else if(S.wave>rec().best){const prev=rec();prog[pkey()]=Object.assign({},prev,{best:S.wave,clear:prev.clear||S.wave>=maxWave()});save()}
  if(FX)checkAch();
  floatText(W/2,300,TT('waveDone',S.wave),'#ffe9a0',FS.f4);floatText(W/2,328,TT('manaPlus',bonus),'#e8c36a',FS.f2);
  if(FX)for(let i=0;i<5;i++)fx.push({ty:'mana',x:W/2+rnd(-40,40),y:330,cx:W/2+rnd(-80,80),cy:200,t:-i*.06,dur:.7});
  if(S.wave>=maxWave()&&!S.endless){
    clearRun();S.newBase=DAILY?null:checkUnlock();if(FX)save();victory();
  }else{
    saveRun();
    if(moonOffer())saveRun();
    else sfx.waveEnd();
  }
}
