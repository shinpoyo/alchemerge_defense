'use strict';
// 遊び方の案内：はじめの手引き（hud.js の tutorialStep）のあとに出す一言、置けない場所で離したときの知らせ、陥落したときの一言
// （index.html から読みこむ。読みこむ順番に意味があるので、index.html の並びを変えないこと）
addLang({
  tipT_king:['夜の王','Night King'],tip_king:['次は夜の王。残った魔力で、★を上げておこう','The Night King is next. Spend your mana on higher ★'],
  tipT_trap:['罠','Trap'],tip_trap:['罠は、道の上の罠マスに運んで置こう','Drag the trap onto a trap tile on the road'],
  tipT_ws:['工房','Workshop'],tip_ws:['工房を上げると、★3 を錬成できるようになる','Upgrade the Workshop to merge up to ★3'],
  tipT_grow:['育てる','Grow'],tip_grow:['置いた塔に重ねると、★が上がって強くなる','Merge onto a placed tower to raise its ★'],
  tipT_mix:['組み合わせ','Pairs'],tip_mix:['「錬成」を押すと、いま重ねられる組が分かる','Tap Mix to see what can merge right now'],
  towerOnCircle:['塔は魔法陣に置く','Towers go on magic circles'],trapFull:['罠マスが空いていない','No free trap tile'],
  dfLeft:['のこり {0}%','{0}% left'],
  dfMana:['魔力 ◆{0} が残っていた。使い切って、★を上げておこう','◆{0} was left unspent. Put it into higher ★ elements'],
  dfSlow:['王の足は遅くできる。遅くする塔や罠で、長く攻撃しよう','Kings can be slowed. Use slowing towers and traps to hit them longer'],
  fBossT:['押し戻しや停止はほとんど効かない。減速・燃焼・毒は効く','Knockback and Stop barely work. Slow, Burn and Poison do'],
});
/* ---------------- 手引きの続き ----------------
   はじめの 4 つを終えたあと、その場面になったときに、準備中の帯へ 1 つずつ出す。まだどのステージもクリアしていない人だけ。
   やってみるか、出したまま TIP_SKIP 回波を呼ぶと、もう出さない（TIPS に入れて保存）。king だけは、クリアするまで王の前の準備で毎回出す */
const TIP_SKIP=2,SPARE=100; // SPARE：これだけ魔力が残っていれば「余っている」とみる（★3 を 2 つ作れる）
const newcomer=()=>!DAILY&&!Object.values(prog).some(v=>v.clear);
const ready1=s=>s.item&&s.item.hide<=0&&!s.item.held;
const freeTraps=()=>slots.filter(s=>s.path&&!s.item);
const TIP={ // 出す場面なら {from,to}（ここからここへ運ぶ）か {box}（ここを押す）、king は {}
  king:()=>isKingWave(S.wave+1)&&S.mana>=SPARE?{}:null,
  trap(){const from=slots.find(s=>s.bench&&ready1(s)&&isTrap(s.item.id)),to=freeTraps();return from&&to.length?{from,to:to[to.length>>1]}:null},
  ws(){if(S.ws!==1||S.mana<wsCost(2)||!slots.some(s=>s.item&&ITEMS[s.item.id].t>1))return null;
    const i=shopList(SHOP.tab).findIndex(d=>d.ws===2),x=shopBtnX(i);return i>=0&&x>=SHOP.x-1?{box:{x,y:SHOP.y,w:SHOP.bw,h:SHOP.h}}:null},
  grow(){let q=null;for(const to of slots)if(to.field&&ready1(to))for(const from of slots)if(from!==to&&(from.bench||from.field)&&ready1(from)){
      const r=tryCombine(from.item,to.item);if(r.fail||!fits(r.id,to))continue;
      const sc=(from.bench?10:0)+ITEMS[r.id].t;if(!q||sc>q.sc)q={from,to,sc}}
    return q},
  mix:()=>BAND_HIT.length&&bandPairs().length>1?{box:BAND_HIT[0]}:null, // 帯の右端の「錬成」
};
let tipNow=null; // いま帯に出している案内
function tipStep(){
  if(S.active||S.tut<9||!newcomer())return null;
  for(const k in TIP){if(TIPS.has(k))continue;const q=TIP[k]();if(q)return{tip:k,...q}}
  return null;
}
function tipDone(k){if(FX&&!TIPS.has(k)){TIPS.add(k);save()}}
function tipSkip(){ // 波を呼んだとき
  if(tipNow&&tipNow!=='king'){const n=S.tipN=S.tipN||{};if((n[tipNow]=(n[tipNow]||0)+1)>=TIP_SKIP)tipDone(tipNow)}
  tipNow=null;
}
/* ---------------- 目印 ---------------- */
let HAND=null; // 横持ちで左右をまたぐ指。左右を合成したあとに描く（render.js の presentLandscape）
function handGuide(from,to,T){ // 指でつまんで from から to へ運ぶ動き
  if(view.split&&(from.y>=FIELD_H)!==(to.y>=FIELD_H))HAND={from,to};
  else tutFinger(from.x,from.y,to.x,to.y,reducedMotion.matches?1.32:T,ctx);
}
function boxGuide(b,T){ // ここを押す
  const pu=reducedMotion.matches?1:.5+.5*Math.sin(T*5);
  ctx.strokeStyle=rgba('#ffe9a0',.55+pu*.45);ctx.lineWidth=2.4;rr(ctx,b.x-1-pu*2,b.y-1-pu*2,b.w+2+pu*4,b.h+2+pu*4,9);ctx.stroke();
}
function trapGlow(s,T){ // 罠を置けるひし形
  const pu=.5+.5*Math.sin(T*5),k=22+pu*4;
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.55+pu*.25;ctx.drawImage(glow('#e8a83c'),s.x-42,s.y-42,84,84);
  ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;ctx.lineJoin='round';ctx.lineWidth=2.6;ctx.strokeStyle='#ffe9a0';
  ctx.beginPath();ctx.moveTo(s.x,s.y-k);ctx.lineTo(s.x+k,s.y);ctx.lineTo(s.x,s.y+k);ctx.lineTo(s.x-k,s.y);ctx.closePath();ctx.stroke();ctx.restore();
}
/* 道の上で離したとき：そこには何も置けないので、どこに置けるかを知らせる。道の外で離したときは、やめただけとみて何も出さない */
const ROAD_R=26,TRAP_HINT=1.8;
function dropMiss(id,x,y){
  if(y>=FIELD_H||!PATHS.some(P=>{const[a,b]=pathPoint(P,pathNear(P,x,y));return(a-x)**2+(b-y)**2<ROAD_R*ROAD_R}))return false;
  const trap=isTrap(id),free=freeTraps().length>0;
  sfx.fail();floatText(x,y-20,TT(ITEMS[id].kind==='relic'?'useOnCore':!trap?'towerOnCircle':free?'trapOnPath':'trapFull'),'#ffe9a0',FS.f2);
  if(trap&&free)S.trapHint=TRAP_HINT;
  return true;
}
/* ---------------- 陥落したときの一言 ----------------
   王に敗れたら、王の残りの体力と、負け方に合った一言。王の前に敗れたときは、魔力が余っていたときだけ一言。
   効くもの・効かないものは、同じ盤面で 1 か所だけ変えた自動プレイで確かめた（docs/worklog/2026-12-22-clarity.md） */
function defeatNote(){
  const kings=S.enemies.filter(e=>e.final&&!e.dead),put=slots.filter(s=>s.item&&!s.bench).map(s=>ITEMS[s.item.id]);
  const worth=put.reduce((a,d)=>a+itemValue(d),0);
  const tip=S.mana>=SPARE&&S.mana>=worth*.25?TT('dfMana',Math.floor(S.mana)):!kings.length?'':put.some(d=>d.slow)?TT('fBossT'):TT('dfSlow');
  return kings.map(e=>{const k=sprKey(e),p=Math.max(1,Math.ceil(e.hp/e.max*100));
    return`<div class="dfK" style="--c:${foeRim(k)}"><b>${kingName(k)}</b><span class="bar"><u style="width:${p}%"></u></span><i>${TT('dfLeft',p)}</i></div>`}).join('')+(tip?`<p>${tip}</p>`:'');
}
