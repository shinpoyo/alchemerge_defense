'use strict';
// 重ね合わせの画面（詳細・図鑑・実績・統計・共有・設定）（index.html から読みこむ。読みこむ順番に意味があるので、index.html の並びを変えないこと）
/* ---------------- 重ね合わせの画面（DOM） ---------------- */
const spanify=t=>[...t].map((c,i)=>c==='\n'?'<br>':`<span style="animation-delay:${i*.09}s;--d:${i*.09}s">${c===' '?'&nbsp;':c}</span>`).join(''); // \n で改行
const UI_PATHS={
  book:'M12 6Q8 3 2 5V19Q8 17 12 20Q16 17 22 19V5Q16 3 12 6V20M5 9L9 10M15 10L19 9',
  globe:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M2 12H22M12 2C6 8 6 16 12 22C18 16 18 8 12 2Z',
  cup:'M6 3H18V8C18 18 6 18 6 8ZM6 6H2Q2 13 7 12M18 6H22Q22 13 17 12M12 16V20M7 21H17',
  chart:'M3 20H22M5 17V10H8V17M11 17V4H14V17M17 17V8H20V17',
  lock:'M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17',
  next:'M8 4L16 12L8 20'
};
const uiIcon=k=>`<svg class="uiIcon" viewBox="0 0 24 24" aria-hidden="true"><path d="${UI_PATHS[k]}"/></svg>`;
// クリア済みの星冠紋章（右上に添える。通常＝金／悪夢＝紅／深淵＝紫に CSS 変数で色づく）
const clearCrest=()=>`<span class="clearMark" role="img" aria-label="${TT('cleared').replace(/^✦\s*/,'')}"><svg viewBox="0 0 28 28" aria-hidden="true"><path class="cmFill" d="M6.2 21.5L4.5 11.8L10.1 15.2L14 9.2L17.9 15.2L23.5 11.8L21.8 21.5Z"/><path class="cmLine" d="M6.2 21.5L4.5 11.8L10.1 15.2L14 9.2L17.9 15.2L23.5 11.8L21.8 21.5ZM6.5 24.2H21.5"/><path class="cmStar" d="M14 1.6L15.1 4.4L17.9 5.5L15.1 6.6L14 9.4L12.9 6.6L10.1 5.5L12.9 4.4ZM14 15.3L15.6 17.4L14 19.5L12.4 17.4Z"/><circle class="cmStar" cx="4.5" cy="10.2" r="1.15"/><circle class="cmStar" cx="23.5" cy="10.2" r="1.15"/></svg></span>`;
// タイトルの光粒。ゲームの乱数やフレーム更新には依存させない。
$('.embers').innerHTML=Array.from({length:32},(_,i)=>
  `<i style="--x:${4+i*37%92}%;--y:${8+i*29%76}%;--delay:-${i*.71}s"></i>`).join('');
let shownAt=-1e9;
const OV_CLOSE=250,ovTimer=new WeakMap(); // 閉じるときは .closing でフェードアウトしてから .on を外す
function show(id){document.querySelectorAll('.ov').forEach(o=>{
  const t=ovTimer.get(o);
  if(o.id===id){if(t){clearTimeout(t);ovTimer.delete(o)}o.classList.remove('closing');o.classList.add('on');return}
  if(!o.classList.contains('on')||t)return; // すでに閉じている／閉じ始めている
  o.classList.add('closing');
  ovTimer.set(o,setTimeout(()=>{ovTimer.delete(o);o.classList.remove('on','closing')},OV_CLOSE))})}
// スマホでは、タップのあとにブラウザが同じ場所へ「クリック」も送る。盤面のボタンで開いた画面が、
// その遅れてきたクリックで即座に閉じられないよう、開いた直後のクリックは捨てる
document.addEventListener('click',e=>{if(performance.now()-shownAt<400&&e.target.closest&&e.target.closest('.ov')){e.stopPropagation();e.preventDefault()}},true);
cv.addEventListener('touchend',e=>e.preventDefault(),{passive:false});
$('#baseGet').onclick=baseGetTap;
addEventListener('keydown',e=>{if(BG&&(e.code==='Space'||e.code==='Enter'||e.code==='Escape')){e.preventDefault();e.stopImmediatePropagation();baseGetTap()}},true);
// 元素の詳細（盤面や一覧で長押し、または図鑑のカードをタップ）
const USES={};for(const[a,b,r]of RECIPES){(USES[a]=USES[a]||[]).push([b,r]);if(a!==b)(USES[b]=USES[b]||[]).push([a,r])}
const RANKMAX={};for(const d of Object.values(ITEMS)){const m=RANKMAX[d.t]=RANKMAX[d.t]||{dps:1,range:1};m.dps=Math.max(m.dps,dpsOf(d));m.range=Math.max(m.range,d.range)}
function dpsOf(d){return d.kind==='trap'||noAtk(d)||d.kind==='mirror'?0:d.kind==='beam'&&!d.rate?d.dmg:d.dmg*d.rate} // 1 体に対する毎秒の威力（状態異常は別）
let detailFrom=null,detailId=null;
// 図鑑から開いたときは、図鑑の並び（★順）で見つけた元素だけを前後に送れる
// 図鑑に出す並び：しぼりこみ（CFLT）を通した元素。★順なら★ごとの見出しつき、それ以外は見つけた元素を並べ替えたあとに、まだ見つけていない元素
// ★以外でしぼっている間は、まだ見つけていない元素は出さない（ゲーム画面の一覧と同じ決まり）
function codexList(){
  const F=CFLT,a=Object.values(ITEMS).filter(d=>(!F.rank.size||F.rank.has(d.t))&&fltOk(d,F)),hideQ=fltOn(F);
  const found=a.filter(d=>disc.has(d.id)),q=hideQ?[]:a.filter(d=>!disc.has(d.id));
  if(F.sort==='rank'){const o=[];for(let tr=1;tr<=6;tr++){const r=found.filter(d=>d.t===tr).sort(byOrd).concat(q.filter(d=>d.t===tr).sort(byOrd));if(r.length)o.push({tier:tr},...r)}return o}
  return fltSort(found,F).concat(q);
}
// 図鑑から開いたときは、図鑑に出ている並び（しぼりこみ・並べ替えのあと）で見つけた元素だけを前後に送れる
const codexOrder=()=>codexList().filter(d=>d.id&&disc.has(d.id)).map(d=>d.id);
function detailStep(dir){
  if(detailFrom==='foes'){const o=foeOrder(),i=o.indexOf(foeId),j=i+dir;if(i<0||j<0||j>=o.length)return;openFoe(o[j]);shownAt=0;return} // 影の図鑑から開いた詳細
  if(detailFrom!=='codex'||!detailId)return;
  const o=codexOrder(),i=o.indexOf(detailId),j=i+dir;
  if(i<0||j<0||j>=o.length)return;
  openDetail(o[j]);shownAt=0; // 続けて押せるよう、開いた直後のクリックを捨てる仕組みは使わない
}
function openDetail(id,from){
  const d=ITEMS[id],pz=POISON.has(id),R=RANKMAX[d.t],img=i=>`<img alt="" src="${orbURL(i)}">`,num=v=>+(+v).toFixed(1);
  const bar=(v,max)=>`<span class="bar"><u style="width:${Math.round(clamp(v/max,.03,1)*100)}%"></u></span>`;
  const st=[];
  const sup=d.kind==='support',ward=d.kind==='ward'||d.kind==='relic';
  if(sup)st.push([TT('dSupAtk'),TT('dSupNoAtk')]);
  else if(ward)st.push([TT('dSupAtk'),TT(d.dps?'dWardAtk':'dNoAtk2')]);
  else if(d.kind==='mirror'){
    st.push([TT('dDmg'),TT('dMirrorDmg')]);
    st.push([TT('dRate'),TT('dMirrorRate')]);
  }else if(d.kind!=='trap'&&!ward){
    st.push([TT('dDmg'),d.kind==='beam'&&!d.rate?TT('dPerSec',num(d.dmg)):num(d.dmg)]);
    if(d.rate)st.push([TT('dRate'),TT('dTimes',num(d.rate))]);
    st.push([TT('dDps'),num(dpsOf(d))+bar(dpsOf(d),R.dps)]);
  }
  if(d.kind!=='relic')st.push(d.kind==='trap'?[TT('dArea'),d.range]:sup?[TT('dSupArea'),d.range]:ward?[TT('dWardArea'),d.range]:[TT('dRange'),d.range+bar(d.range,R.range)]);
  if(d.splash&&!d.boom)st.push([TT('dSplash'),d.splash]);
  if(d.chain)st.push([TT('dChain'),TT('dBodies',d.chain)]);
  if(d.beams>1)st.push([TT('dBeams'),TT('dBodies',d.beams)]);
  if(d.rico)st.push([TT('dRico'),TT('dRicoVal',d.rico)]);
  if(d.chg)st.push([TT('dChg'),TT('dChgVal',d.chg)]);
  if(d.kind==='pulse')st.push([TT('dTarget'),TT('dAllIn')]);
  if(d.kind==='pierce')st.push([TT('dTarget'),TT('dLine')]);
  const fx2=[];
  if(d.kaleido)fx2.push([TT('dKaleido'),TT('dKaleidoFx')]);
  if(d.dot)fx2.push([TT(pz?'stPoison':'stBurn'),TT('dDot',num(d.dot),num(d.dotT))]);
  if(d.slow)fx2.push([TT('stSlow'),d.kind==='trap'?TT('dSlowTrap',Math.round(d.slow*100)):d.kind==='ward'?TT('dSlowWard',Math.round(d.slow*100)):TT('dSlow',Math.round(d.slow*100),num(d.slowT))]);
  if(d.drain)fx2.push([TT('stCurse'),TT('dDrain',num(d.drain*100),num(d.drain*100*DRAIN_BOSS))]);
  if(d.sil)fx2.push([TT('stSil'),TT('dSil',num(d.sil))]);
  if(d.ward==='sil')fx2.push([TT('stSil'),TT('dWardSil')]);
  if(d.dps)fx2.push([TT('dWardDpsK'),TT('dWardDps',num(d.dps))]);
  if(!noAtk(d))for(const y of SYN)if(y.by.includes(id))fx2.push([TT(y.st),TT('dSynV',y.to.map(f=>TT('f_'+f)).join(LANG==='ja'?'・':' / '),SYN_MUL,num(SYN_T))]); // 属性シナジー：当てた影に状態をかける
  if(d.amp)fx2.push([TT('dAmpK'),TT('dAmpV',TT('f_'+d.amp),AMP_MUL)]);
  if(d.gold)fx2.push([TT('dGoldK'),TT('dGoldV',d.gold)]);
  if(d.heal)fx2.push([TT('dHealK'),TT('dHealV',d.heal)]);
  if(d.rust)fx2.push([TT('dRustK'),TT('dRustV')]);
  if(d.boom)fx2.push([TT('dBoomK'),d.rearm?TT('dBoomRe',num(d.boom),d.splash,num(d.rearm)):TT('dBoomV',num(d.boom),d.splash)]);
  if(d.fuse)fx2.push([TT('dFuseK'),TT('dFuseV',num(d.fuse))]);
  if(d.plague)fx2.push([TT('dPlagueK'),TT('dPlagueV',d.plague)]);
  if(d.echo)fx2.push([TT('dEchoK'),TT('dEchoV',num(d.echo),Math.round(ECHO_POW*100))]);
  if(d.knock)fx2.push([TT('stKnock'),TT('dKnock')]);
  if(d.rew)fx2.push([TT('stRew'),TT('dRew',num(d.rew),REW_CD)]);
  if(d.conf)fx2.push([TT('stConf'),TT('dConf',Math.round((d.confP||1)*100),num(d.conf),CONF_RES)]);
  if(d.lure)fx2.push([TT(d.whirl?'stWhirl':'stLure'),TT(d.whirl?'dWhirl':'dLure',Math.round((d.lureP||1)*100),num(d.lure),LURE_RES)]); // 渦潮（whirl）は誘惑と同じ動きを「巻きこみ」として出す
  if(d.erase)fx2.push([TT('dEraseK'),TT('dErase',Math.round(d.erase*100))]);
  if(d.soul)fx2.push([TT('dSoulK'),TT('dSoulV',Math.round(d.soul*100),Math.round(d.soulMax*100))]);
  if(d.warp)fx2.push([TT('stKnock'),TT('dWarp',Math.round(d.warpP*100),d.warpCd)]);
  if(d.stop)fx2.push([TT('stStop'),d.stopP?TT('dStopP',Math.round(d.stopP*100),num(d.stop),STOP_RES):TT('dStop',num(d.stop),STOP_RES)]);
  if(d.stun)fx2.push([TT('stStop'),TT('dStun',Math.round(d.stunP*100),num(d.stun),d.stunCd)]);
  const mk=MADE_BY[id]||[],mkK=mk.filter(m=>madeR.has(rkey(m[0],m[1]))),us=USES[id]||[],usK=us.filter(u=>madeR.has(rkey(id,u[0]))),usU=us.length-usK.length;
  const chip=i=>`<span class="rcp" data-el="${i}">${img(i)}<span>${nm(ITEMS[i])}</span></span>`;
  const row=(a,b,r,go)=>`<div class="rc${go?' go':''}"${go?` data-id="${go}"`:''}>${chip(a)}＋${chip(b)}＝${chip(r)}</div>`;
  let h=`<div class="dh" style="--c:${d.c}">${img(id)}<div><b>${nm(d)}</b><span>${'★'.repeat(d.t)}</span><i>${TT('k_'+d.kind)}</i>${d.fam.length?`<i>${TT('dFam',d.fam.map(f=>TT('f_'+f)).join(LANG==='ja'?'・':' / '))}</i>`:''}<i>◆${itemValue(d)}</i></div></div>`;
  h+=`<div class="dd">${ds(d)}</div><div class="dn">${TT(d.kind==='trap'?'dPlaceTrap':d.kind==='relic'?'dPlaceCore':'dPlaceTower')}</div>${buyBtn(d)}`;
  h+=`<div class="dsec">${TT('dStats')}</div><div class="dst" style="--c:${d.c}">${st.map(r=>`<span>${r[0]}</span><b>${r[1]}</b>`).join('')}</div>`;
  if(fx2.length)h+=`<div class="dsec">${TT(ward?'dEffects2':'dEffects')}</div><div class="dst">${fx2.map(r=>`<span>${r[0]}</span><b>${r[1]}</b>`).join('')}</div>`;
  if(d.buffD!=null)h+=`<div class="dsec">${TT('dSupFx')}</div><div class="dst"><span>${TT('dSupDmg')}</span><b>${TT('dSupUp',Math.round(d.buffD*100))}</b><span>${TT('dSupRate')}</span><b>${TT('dSupUp',Math.round(d.buffR*100))}</b></div><div class="dn">${TT('dSupNote')}</div>`;
  h+=`<div class="dsec">${TT('dMadeBy')}</div>`;
  if(d.t===1){h+=`<div class="dn">${TT('dBase')}</div>`+mkK.map(m=>row(m[0],m[1],id)).join('');if(mk.length>mkK.length)h+=`<div class="dn">${TT('dMoreWays',mk.length-mkK.length)}</div>`} // 水・土は、崩れて戻る作り方もある
  else{h+=mkK.map(m=>row(m[0],m[1],id)).join('');if(mk.length>mkK.length)h+=`<div class="dn">${TT('dMoreWays',mk.length-mkK.length)}</div>`}
  h+=`<div class="dsec">${TT('dUses')}</div>`;
  if(!us.length)h+=`<div class="dn">${TT('dNoUse')}</div>`;
  else{h+=usK.map(u=>row(id,u[0],u[1],u[1])).join('');h+=`<div class="dn">${usU?TT('dUnknown',usU):TT('dAllKnown')}　${TT('dKnownN',usK.length,us.length)}</div>`}
  $('#dBody').innerHTML=h;$('#dBody').scrollTop=0;$('#dClose').textContent=TT('close');$('#dPrev').textContent=TT('dPrev');$('#dNext').textContent=TT('dNext');
  if(from!==undefined)detailFrom=from;
  detailId=id;
  {const o=detailFrom==='codex'?codexOrder():[],i=o.indexOf(id);$('#dPrev').hidden=$('#dNext').hidden=i<0;$('#dPrev').disabled=i<=0;$('#dNext').disabled=i<0||i>=o.length-1}
  show('detail');shownAt=performance.now();sfx.ui();
}
$('#dBody').addEventListener('click',ev=>{const bb=ev.target.closest('[data-buy]');
  if(bb){const r=undoable(()=>spawnBase(bb.dataset.buy));if(r){bb.textContent=r==='lock'?TT('earlyLockShort'):TT(r==='full'?'benchFull':'noMana');bb.classList.add('poor')}else{const y=$('#dBody').scrollTop;openDetail(bb.dataset.buy);$('#dBody').scrollTop=y}return}
  const p=ev.target.closest('[data-el]');if(p){openDetail(p.dataset.el);return}const c=ev.target.closest('.rc.go');if(c)openDetail(c.dataset.id)}); // できる元素をタップすると、その詳細へ
$('#dClose').onclick=()=>{sfx.ui();if(detailFrom==='codex'||detailFrom==='foes')openCodex();else show(null);detailFrom=null};
$('#dPrev').onclick=()=>detailStep(-1);$('#dNext').onclick=()=>detailStep(1);
addEventListener('keydown',e=>{if(!$('#detail').classList.contains('on'))return;if(e.code==='ArrowLeft')detailStep(-1);else if(e.code==='ArrowRight')detailStep(1)});
{let sx=null,sy=0; // スマホでは左右にはらっても前後へ
  $('#dBody').addEventListener('touchstart',e=>{const t=e.touches[0];sx=e.touches.length===1?t.clientX:null;sy=t.clientY},{passive:true});
  $('#dBody').addEventListener('touchend',e=>{if(sx===null)return;const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;sx=null;
    if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5)detailStep(dx<0?1:-1)},{passive:true});}
// 図鑑・詳細の呼び出しボタン。canBuy（★1／この戦いで作った・呼んだ／工房レベル以下の★）で判定し、届かないものは押せない札にする。呼ぶと一覧にも並ぶ
function buyBtn(d){
  if(!disc.has(d.id))return'';
  if(!canBuy(d.id))return`<button class="cbuy" disabled>${TT('cWs',d.t)}</button>`;
  if(buyLock())return`<button class="cbuy" disabled>${TT('earlyLockShort')}</button>`;
  const cost=itemValue(d);return`<button class="cbuy${S.mana<cost?' poor':''}" data-buy="${d.id}">◆${cost} ${TT('cBuy')}</button>`;
}
/* ---------------- 影の図鑑（図鑑の「影」タブ） ----------------
   出会った敵だけを載せる。まだ出会っていないふつうの敵は「？」で伏せる。夜の王は出会った王だけを並べ、伏せたカードも総数も出さない（ボスの数のネタバレを避ける） */
let CX='el',foeId=null; // CX：図鑑のタブ（el 元素／foe 影）
const kingKeys=()=>{const o=[];for(const i of ORDER){const k=STAGES[i].king;if(k)for(const q of typeof k==='string'?[k]:Object.values(k))if(!o.includes(q))o.push(q)}return o};
const foeOrder=()=>FOE_ORDER.concat(kingKeys()).filter(k=>foes.seen[k]!==undefined);
const isKing=k=>!ENEMY[k];
const foeName=k=>isKing(k)?kingName(k):TT('fN_'+k),foeTitle=k=>isKing(k)?kingSub(k):TT('fT_'+k);
const foeRim=k=>isKing(k)?SPR_DEF[k].rim:k==='armored'&&foes.arm.length?ELEM[foes.arm[0]].c:ENEMY[k].rim;
const FOE_IMG={};
function foeImg(k){ // 敵の絵（縁どり＋体＋光る所）。鎧の影は、はじめて出会った鎧の系統の色で
  const fam=k==='armored'?foes.arm[0]:null,ck=k+(fam||'');if(FOE_IMG[ck])return FOE_IMG[ck];
  const S0=SPR[k];if(!S0)return'';
  const pd=6,c=document.createElement('canvas');c.width=S0.w+pd*2;c.height=S0.h+pd*2;const g=c.getContext('2d'),B=fam?sprFam(S0,fam):S0,R=sprTint(S0,foeRim(k));
  for(const[dx,dy]of[[3,0],[-3,0],[0,3],[0,-3]])g.drawImage(R,pd+dx,pd+dy);
  g.drawImage(B.body,pd,pd);g.globalCompositeOperation='lighter';g.drawImage(B.glow,pd,pd);
  return FOE_IMG[ck]=c.toDataURL();
}
const lvOf=(v,a)=>v<a[0]?0:v<a[1]?1:v<a[2]?2:3;
function openFoes(){
  const n=FOE_ORDER.filter(k=>foes.seen[k]!==undefined).length;
  $('#cnt').innerHTML=TT('foeFound',n,FOE_ORDER.length)+'<br><small>'+TT('foeRule')+'</small>';
  let h=`<div class="tier">${TT('foeTitle')}</div>`;
  for(const k of FOE_ORDER)h+=foes.seen[k]!==undefined
    ?`<div class="card tap foe" data-foe="${k}" style="--c:${foeRim(k)}"><img class="fo" alt="" src="${foeImg(k)}"><b>${foeName(k)}</b><small>${foeTitle(k)}</small></div>`
    :`<div class="card q"><div class="o">？</div><b>？？？</b><em>${TT('foeNotYet')}</em></div>`;
  const ks=kingKeys().filter(k=>foes.seen[k]!==undefined);
  if(ks.length){h+=`<div class="tier">${TT('kingsTitle')}</div>`;
    for(const k of ks){const won=(foes.kw[k]||[]).some(Boolean);
      h+=`<div class="card tap foe king" data-foe="${k}" style="--c:${foeRim(k)}"><img alt="" src="${foeImg(k)}"><div><b>${foeName(k)}</b><small>${foeTitle(k)}</small><span class="${won?'won':''}">${TT(won?'kingWon':'kingNotWon')}</span></div></div>`}}
  const g=$('#grid'),keep=$('#codex').classList.contains('on')?g.scrollTop:0;
  g.innerHTML=h;g.scrollTop=keep;show('codex');
}
function openFoe(k){
  const c=foeRim(k),kg=isKing(k),d=ENEMY[k],num=v=>(+v).toLocaleString(),st=STAGES[foes.seen[k]];
  const bar=v=>`<span class="bar"><u style="width:${Math.round(clamp(v,.06,1)*100)}%"></u></span>`;
  const tags=kg?[foeTitle(k)]:[foeTitle(k)].concat(d.big?[TT('fBig')]:[],d.fly?[TT('fFly')]:[]);
  let h=`<img class="ebig${kg?' king':''}" alt="" src="${foeImg(k)}" style="--c:${c}"><div class="dh" style="--c:${c}"><div><b>${foeName(k)}</b>${tags.map(t=>`<i>${t}</i>`).join('')}</div></div>`;
  h+=`<div class="dd">${kg?TT('fKingD',st?sn(st):'？'):TT('fD_'+k)}${kg||k==='boss'?'<br>'+TT('fBossT'):''}</div>`;
  if(!kg){const hl=lvOf(d.hp,[.6,1.3,3]),sl=lvOf(d.spd,[32,50,75]);
    h+=`<div class="dsec">${TT('fHabit')}</div><div class="dst" style="--c:${c}"><span>${TT('fHp')}</span><b>${TT('fLv'+hl)}${bar(Math.min(d.hp,4)/4)}</b><span>${TT('fSpd')}</span><b>${TT('fSp'+sl)}${bar(d.spd/85)}</b></div>`}
  if(k==='armored')h+=`<div class="dsec">${TT('fArmSeen')}</div><div class="fchips">${ARMOR_FAMS.map(f=>foes.arm.includes(f)?`<span class="fchip" style="--c:${ELEM[f].c}">${TT('f_'+f)}</span>`:'<span class="fchip no">？</span>').join('')}</div>`;
  h+=`<div class="dsec">${TT('fRec')}</div><div class="dst">`;
  if(kg){const w=foes.kw[k]||[];h+=`<span>${TT('fWon')}</span><b>${['normal','night','abyss'].map((x,i)=>TT(x)+(w[i]?' ✦':' ―')).join('　')}</b>`}
  h+=`<span>${TT('fKills')}</span><b>${TT(kg?'fKingKillsV':'fKillsV',num(foes.kills[k]||0))}</b>`;
  if(st)h+=`<span>${TT('fFirst')}</span><b>${sn(st)}</b>`;
  h+='</div>';
  $('#dBody').innerHTML=h;$('#dBody').scrollTop=0;$('#dClose').textContent=TT('close');$('#dPrev').textContent=TT('dPrev');$('#dNext').textContent=TT('dNext');
  detailFrom='foes';foeId=k;detailId=null;
  {const o=foeOrder(),i=o.indexOf(k);$('#dPrev').hidden=$('#dNext').hidden=false;$('#dPrev').disabled=i<=0;$('#dNext').disabled=i<0||i>=o.length-1}
  show('detail');shownAt=performance.now();sfx.ui();
}
$('#ctEl').onclick=()=>{if(CX==='el')return;CX='el';sfx.ui();$('#grid').scrollTop=0;openCodex()};
$('#ctFoe').onclick=()=>{if(CX==='foe')return;CX='foe';sfx.ui();$('#grid').scrollTop=0;openCodex()};
function openCodex(){
  $('#ctEl').classList.toggle('on',CX==='el');$('#ctFoe').classList.toggle('on',CX==='foe');
  $('#cfb').hidden=$('#bShare3').hidden=CX==='foe';
  if(CX==='foe')return openFoes();
  renderCodexItems();
  show('codex');
}
// 絞り込み中は一覧だけを更新する。画面を切り替えると、手前の窓まで閉じてしまう。
function renderCodexItems(){
  const all=Object.values(ITEMS);
  $('#cnt').innerHTML=TT('found',disc.size,all.length)+'<br><small>'+TT('codexRule')+'</small>';
  $('#cfb').textContent=TT('cFlt');$('#cfb').classList.toggle('on',fltOn(CFLT)||CFLT.rank.size>0||CFLT.sort!=='rank');
  let h='';
  const list=codexList();
  if(!list.length)h=`<div class="cnone">${TT('cNone')}</div>`;
  for(const d of list){
      if(d.tier){h+=`<div class="tier">${'★'.repeat(d.tier)}</div>`;continue}
      const tr=d.t,mk=MADE_BY[d.id];
      if(disc.has(d.id)){
        // 作り方は、実際にその組み合わせで錬成したことがあるものだけ、最大 3 通り（材料を持っているだけでは出さない。詳細画面と同じ決まり）
        const rs=mk?mk.filter(m=>madeR.has(rkey(m[0],m[1]))).slice(0,3):[];
        h+=`<div class="card tap" data-id="${d.id}" style="--c:${d.c}"><img class="o" alt="" src="${orbURL(d.id)}"><b>${nm(d)}</b>${rs.map(m=>`<em>${nm(ITEMS[m[0]])} ＋ ${nm(ITEMS[m[1]])}</em>`).join('')}${ds(d)}</div>`;
      }else{ // 材料が両方とも図鑑にあれば、片方だけ教える（作った組み合わせ基準だと、作った時点で発見済みになりヒントが出る場面がなくなるため）
        const kn=mk&&mk.find(m=>disc.has(m[0])&&disc.has(m[1]));
        const hint=UNLOCK[d.id]!==undefined?TT('unlockAt',sn(STAGES[UNLOCK[d.id]])):kn?`${nm(ITEMS[kn[0]])} ＋ ？`:'？ ＋ ？';
        h+=`<div class="card q"><div class="o">？</div><b>？？？</b><em>${hint}</em>${TT(tr<6?'notYet':'theEnd')}</div>`;
      }
  }
  const g=$('#grid'),keep=$('#codex').classList.contains('on')?g.scrollTop:0;
  g.innerHTML=h;g.scrollTop=keep;
}
$('#bClose').onclick=()=>{sfx.ui();show(null)};
function stagePreview(b,st){
  if(st.bg)b.style.setProperty('--scene',`url("${new URL(st.bg,document.baseURI).href}")`);
  if(b.classList.contains('cleared'))b.insertAdjacentHTML('beforeend',clearCrest());
  b.insertAdjacentHTML('beforeend',uiIcon(b.disabled?'lock':'next'));
  const c=b.querySelector('canvas');
  const g=c.getContext('2d'),k=c.width/450;g.setTransform(k,0,0,k,0,-42*k);g.lineJoin=g.lineCap='round';
  g.beginPath();for(const p of st.paths)p.forEach((q,i)=>g[i?'lineTo':'moveTo'](q[0],q[1]));
  for(const[w,col]of[[38,'#09071bb3'],[15,'#a989ffd9'],[5,'#ece0ff']]){g.strokeStyle=col;g.lineWidth=w;g.stroke()}
  g.strokeStyle='#130d26';g.lineWidth=6;
  g.fillStyle='#cebaff';for(const[x,y]of st.field){g.beginPath();g.arc(x,y,12,0,TAU);g.stroke();g.fill()}
  g.fillStyle='#ffc972';for(const[x,y]of st.traps){g.beginPath();g.arc(x,y,10,0,TAU);g.stroke();g.fill()}
  const e=st.paths[0][st.paths[0].length-1];g.fillStyle='#fff3cf';g.beginPath();g.moveTo(e[0],e[1]-30);g.lineTo(e[0]+20,e[1]);g.lineTo(e[0],e[1]+30);g.lineTo(e[0]-20,e[1]);g.closePath();g.stroke();g.fill();
}
$('#grid').addEventListener('click',ev=>{
  const f=ev.target.closest('.card.foe');if(f){openFoe(f.dataset.foe);return}
  const c=ev.target.closest('.card.tap');if(c)openDetail(c.dataset.id,'codex')});
function openStages(){
  if(nightSel!==null){NIGHT=nightSel;nightSel=null} // 今日の挑戦から戻ったら、難易度の選択を挑戦の前に戻す
  NIGHT=toDiff(NIGHT);
  while(NIGHT&&!ORDER.some(i=>diffOpen(i,NIGHT)))NIGHT--; // 開いていない難易度が選ばれていたら、1 段ずつ下げる
  $('#stages').dataset.diff=String(NIGHT);
  $('#dNorm').classList.toggle('on',!NIGHT);$('#dNight').classList.toggle('on',NIGHT===1);$('#dAbyss').classList.toggle('on',NIGHT===2);
  $('#dNight').disabled=!ORDER.some(i=>nightOpen(i));
  $('#dAbyss').disabled=!ORDER.some(i=>abyssOpen(i));
  $('#dNote').textContent=NIGHT===2?TT('abyssNote',ABYSS_HP,ABYSS_LIVES,ABYSS_SPICE):NIGHT?TT('nightNote',NIGHT_HP,NIGHT_LIVES)+($('#dAbyss').disabled?TT('abyssHint'):''):$('#dNight').disabled?TT('nightLocked'):TT('carry');
  const box=$('#slist');box.innerHTML='';
  if(RUN){ // 途中保存があれば、先頭に「つづきから」
    const st=STAGES[RUN.stage],b=document.createElement('button');b.className='stg res';
    b.innerHTML=`<canvas width="192" height="200"></canvas><div><b>${TT('resume')}</b><span>${sn(st)}${dParen(toDiff(RUN.night))}${RUN.daily?TT('dailyParen'):''}</span><span><em>${TT('resumeNote',RUN.wave+1,RUN.lives,RUN.mana)}</em></span></div>`;
    stagePreview(b,st);
    b.onclick=()=>{audio();resumeRun();show(null);sfx.enter(true);if(S.moon&&S.moon.pend)openMoon()};
    box.appendChild(b);
  }
  // 今日の挑戦：日付で決まるステージと難易度。開放の順に関係なく遊べる（ふつうの進行度には数えない）
  // 初めての人がいきなり難しいステージに入らないよう、宵の回廊をクリアするまでは一覧の最後に鍵つきで出す
  const dayOpen=rec(0,false).clear;
  const dayBtn=()=>{
    const k=dayKey(),c=dailyNow(k),st=STAGES[c.stage],r=daily[k],clr=dayOpen&&!!(r&&r.clear),b=document.createElement('button');
    b.className='stg day'+(clr?' cleared':'');b.disabled=!dayOpen;
    const date=new Date().toLocaleDateString(LANG==='ja'?'ja-JP':'en-US',{month:'short',day:'numeric'});
    const prog=!dayOpen?`<span>${TT('dailyLocked')}</span>`:r?`<span><em>${TT('dailyBest',r.best)}</em></span>`:'';
    b.innerHTML=`<canvas width="192" height="200"></canvas><div><b>${TT('daily')}</b><span>${date}　${sn(st)}${dParen(+c.night)}</span>${prog}<span class="gift" style="color:#ffe9a0">✦ ${TT('mut_'+c.mut)}：${TT('mutD_'+c.mut)}</span></div>`;
    stagePreview(b,st);
    b.onclick=()=>{audio();startDaily();show(null);sfx.enter()};
    box.appendChild(b);
  };
  if(dayOpen)dayBtn();
  ORDER.forEach((i,index)=>{const st=STAGES[i];
    const open=diffOpen(i,NIGHT),r=rec(i,NIGHT),clr=open&&!!r.clear,b=document.createElement('button');
    b.className='stg'+(clr?' cleared':'');b.disabled=!open;
    const state=!open||clr?'':r.best?TT('bestWave',r.best):'';
    const gift=!NIGHT&&Object.keys(UNLOCK).find(id=>UNLOCK[id]===i&&!disc.has(id)); // このステージのクリアで届く基本元素（まだ持っていないもの）
    const th=st.theme&&WAVE_THEMES[st.theme]?`<span class="gift" style="color:${WAVE_THEMES[st.theme].c}">◆ ${TT('th_'+st.theme)}</span>`:'';
    b.innerHTML=`<canvas width="192" height="200"></canvas><div><b>${sn(st)}</b><span>${snote(st)}${TT('stLen',maxWave(i))}</span>${state?`<span class="stProg">${state}</span>`:''}${th}${gift?`<span class="gift" style="color:${ITEMS[gift].c}">${TT('stageReward',nm(ITEMS[gift]))}</span>`:''}${st.aff?`<span class="gift" style="color:${st.aff.c||'#6ab8ff'}">${affText(st)}</span>`:''}${st.gates?st.gates.map(f=>`<span class="gift" style="color:${ELEM[f].c}">${gateText(f)}</span>`).join(''):''}</div>`;
    b.querySelector('b').insertAdjacentHTML('afterbegin',`<i>${String(index+1).padStart(2,'0')}</i>`);
    stagePreview(b,st);
    b.onclick=()=>{audio();DAILY=null;STAGE=i;reset();show(null);sfx.enter()};
    box.appendChild(b);
  });
  if(!dayOpen)dayBtn();
  $('#sStats').innerHTML=uiIcon('chart')+TT('statsTitle');$('#sAch').innerHTML=uiIcon('cup')+TT('achTitle');$('#sHelp').innerHTML=uiIcon('book')+TT('helpBtn');
  show('stages');
}
/* ---------------- 実績 ----------------
   見出しごとに並べる（ACH_G）。画面にもこの順で出る。項目の意味：
   ok：解除の条件（いまの記録から判定できるもの）。pg：進み具合 [いま, 目標]。arg：条件の文に入れる値。d：条件の文を分け合うときの文言の名前（ないときは id）
   win：腕前の実績。クリアした瞬間に、その戦いの記録 S.feat を見て判定する（checkFeats）。keep：戦いの間ずっと守る条件（一度外れると、その戦いではもう取れない）
   今日の挑戦の扱い：ステージの進行にかかわる実績（夜明け・主・腕前・エンドレス）は、今日の挑戦では解除しない。
   通算の数（撃破・錬成）と 2 つの図鑑は、挑戦のぶんも統計・図鑑に入るので、そのまま数える。
   id は保存に残るので、条件をきびしく変えるときは新しい id にする（2026-12-21：王を討つ king は clear1 と同時に取れるので外し、第 30 波 endless30 は beyond10 に替えた） */
const anyClear=n=>ORDER.some(i=>rec(i,n).clear),clearN=n=>ORDER.filter(i=>rec(i,n).clear).length;
const beyondTop=()=>Math.max(0,...ORDER.flatMap(i=>[0,1,2].map(n=>rec(i,n).best-maxWave(i)))); // 最後の波を何波こえたか（いちばん遠い記録）。ステージの長さがちがっても同じものさしになる
const dailyTop=()=>Object.values(daily).reduce((m,r)=>Math.max(m,r.best),0),dailyWins=()=>Object.values(daily).filter(r=>r.clear).length;
const foesMet=()=>FOE_ORDER.filter(k=>foes.seen[k]!==undefined).length;
const T6=Object.values(ITEMS).filter(d=>d.t>=6).map(d=>d.id);
const DAILY_DAYS=7,BRINK_LIVES=3,EARLY_GOAL=5,FEW_TOWERS=3,LOW_RANK=3;
const achGoal=(id,get,n,d)=>({id,d,arg:()=>[fmtN(n)],ok:()=>get()>=n,pg:()=>[get(),n]});
const achCodex=(id,q)=>{const n=Math.ceil(TOTAL*q);return{id,d:q<1?'codexQ':id,arg:()=>[n,q*100],ok:()=>disc.size>=n,pg:()=>[disc.size,n]}};
const ACH_G=[
  ['dawn',[
    {id:'clear1',ok:()=>anyClear(0)||anyClear(1)},
    achGoal('clear5',()=>clearN(0),5,'clearN'),achGoal('clear10',()=>clearN(0),10,'clearN'),achGoal('clearAll',()=>clearN(0),ORDER.length),
    {id:'night1',ok:()=>anyClear(1)},achGoal('nightAll',()=>clearN(1),ORDER.length),
    {id:'abyss1',ok:()=>anyClear(2)},achGoal('abyssAll',()=>clearN(2),ORDER.length),
  ]],
  ['alch',[
    achGoal('merges50',()=>stats.merges,50,'merges'),achGoal('merges300',()=>stats.merges,300,'merges'),achGoal('merges1000',()=>stats.merges,1000,'merges'),
    achCodex('codex25',.25),achCodex('codex50',.5),achCodex('codex75',.75),achCodex('codex100',1),
    {id:'star6',ok:()=>T6.some(i=>disc.has(i))},
  ]],
  ['hunt',[
    {id:'firstBoss',ok:()=>anyClear(0)||anyClear(1)}, // クリアしていれば、主も倒している。倒したその場での解除は、敵を倒す処理の中（stats.bosses は挑戦のぶんも入るので、ここでは見ない）
    achGoal('kills100',()=>stats.kills,100,'kills'),achGoal('kills1000',()=>stats.kills,1000,'kills'),achGoal('kills5000',()=>stats.kills,5000,'kills'),achGoal('kills30000',()=>stats.kills,30000,'kills'),
    achGoal('foesAll',foesMet,FOE_ORDER.length),
  ]],
  ['feat',[
    {id:'flawless',win:f=>!f.lost,keep:1},
    {id:'brink',arg:()=>[BRINK_LIVES],win:()=>S.lives<=BRINK_LIVES},
    {id:'early5',arg:()=>[EARLY_GOAL],win:f=>f.early>=EARLY_GOAL,pg:()=>[S.feat.early,EARLY_GOAL]},
    {id:'few3',arg:()=>[FEW_TOWERS],win:f=>f.towers<=FEW_TOWERS,keep:1},
    {id:'star3',arg:()=>[LOW_RANK],win:f=>f.top<=LOW_RANK,keep:1},
    {id:'flawlessA',win:f=>NIGHT===2&&!f.lost,keep:1},
  ]],
  ['far',[
    achGoal('beyond5',beyondTop,5,'beyond'),achGoal('beyond10',beyondTop,10,'beyond'),achGoal('beyond20',beyondTop,20,'beyond'),
    achGoal('daily10',dailyTop,DAILY_GOAL),achGoal('daily7',dailyWins,DAILY_DAYS),
  ]],
];
const ACH=ACH_G.flatMap(g=>g[1]);
const achName=a=>TT('a_'+a.id),achDesc=a=>TT('ad_'+(a.d||a.id),...(a.arg?a.arg():[]));
// 画面の上に小さく出す知らせ（実績の解除）。重なったら順に出す
const toastQ=[];let toastOn=false;
function toast(head,body){toastQ.push([head,body]);if(!toastOn)toastNext()}
function toastNext(){
  const t=toastQ.shift(),el=$('#toast');if(!t){toastOn=false;return}
  toastOn=true;$('#toH').textContent=t[0];$('#toB').textContent=t[1];el.classList.add('on');
  // 撃破時の実績判定は victory より先。最後の王を倒した時点から通知は表示だけにする。
  const finishing=!S.endless&&S.wave>=maxWave()&&!S.queue.length&&!S.enemies.some(e=>!e.dead);
  if(!finishing)sfx.ach();
  setTimeout(()=>{el.classList.remove('on');setTimeout(toastNext,380)},2600);
}
function grantAch(id,silent){ // silent：知らせを出さずに解除する（これまでの記録ですでに満たしていた分）
  if(ach[id]||!ACH.some(a=>a.id===id))return;
  ach[id]=Math.floor(Date.now()/1000);save();
  if(!silent&&FX)toast(TT('achGot'),TT('a_'+id));
}
function checkAch(silent){for(const a of ACH)if(!ach[a.id]&&a.ok&&a.ok())grantAch(a.id,silent)}
function checkFeats(){if(!DAILY&&S.feat)for(const a of ACH)if(a.win&&a.win(S.feat))grantAch(a.id)} // ステージをクリアした瞬間に呼ぶ（腕前の実績）
function openAch(from){
  if(from)subFrom=from;
  const got=l=>l.filter(a=>ach[a.id]).length,day=t=>new Date(t*1000).toLocaleDateString(LANG==='ja'?'ja-JP':'en-US');
  const fight=subFrom==='menu'&&S.started&&!S.over&&!S.cleared; // 戦いの途中で開いたときは、腕前の実績をこの戦いでまだ取れるかも出す
  const side=a=>{ // 右端：解除した日／この戦いで取れるか／進み具合
    if(ach[a.id])return day(ach[a.id]);
    if(a.win){if(!fight)return'';if(DAILY||!S.feat||a.keep&&!a.win(S.feat))return TT('achMiss');if(a.keep)return`<u>${TT('achLive')}</u>`}
    const p=a.pg&&a.pg();return p?fmtN(Math.min(p[0],p[1]))+' / '+fmtN(p[1]):''};
  $('#hAch').textContent=TT('achTitle');$('#aClose').textContent=TT('close');$('#aCnt').textContent=TT('achCount',got(ACH),ACH.length);
  $('#aBody').innerHTML=ACH_G.map(([g,l])=>`<div class="dsec ah">${TT('achG_'+g)}<em>${got(l)} / ${l.length}</em></div>`+l.map(a=>{const on=!!ach[a.id];
    return`<div class="ar${on?' on':''}"><i>${on?'✦':'◇'}</i><div><b>${achName(a)}</b><span>${achDesc(a)}</span></div><em>${side(a)}</em></div>`}).join('')).join('');
  $('#aBody').scrollTop=0;show('ach');shownAt=performance.now();
}
$('#aClose').onclick=()=>{sfx.ui();subBack()};
function fltClose(){if($('#flt').classList.contains('cx'))$('#flt').classList.remove('on','cx');else show(null)}
function openFilter(cx=false){
  renderFilter(cx);
  if(cx){$('#flt').classList.add('on','cx')}else{$('#flt').classList.remove('cx');show('flt')}
}
function renderFilter(cx){
  const F=cx?CFLT:FLT;
  function changed(){
    if(cx){renderCodexItems();$('#grid').scrollTop=0}
    else SHOP.scroll[SHOP.tab]=0;
    renderFilter(cx);
  }
  // 複数選べる項目（Set）は押すたびに入れたり外したり、並べ替えは 1 つだけ
  const grp=(el,key,opts)=>{const multi=F[key] instanceof Set,has=v=>multi?F[key].has(v):F[key]===v;
    $(el).innerHTML=opts.map(([v,l])=>`<button data-v="${v}" class="${has(v)?'on':''}">${l.startsWith('★')?l:TT(l)}</button>`).join('');
    $(el).onclick=e=>{const b=e.target.closest('button');if(!b)return;let v=b.dataset.v;sfx.ui();
      if(key==='rank'){v=+v;const r=new Set(F.rank);r.has(v)?r.delete(v):r.add(v);if(cx)F.rank=r;else setRank(r)}
      else if(multi)F[key].has(v)?F[key].delete(v):F[key].add(v);else F[key]=v;
      changed()}};
  $('#fhRank').textContent=TT('fRank');grp('#fRank','rank',[1,2,3,4,5,6].map(n=>[n,'★'+n]));
  $('#fhFam').textContent=TT('fFam');grp('#fFam','fam',FAMS.map(f=>[f,'f_'+f]).concat([['none','fNoFam']]));
  $('#fhPlace').textContent=TT('fPlace');$('#fhRole').textContent=TT('fRole');$('#fhSort').textContent=TT('fSort');
  grp('#fPlace','place',[['tower','fTower'],['trap','fTrap']]);
  grp('#fRole','role',[['burn','fBurn'],['slow','fSlow'],['area','fArea'],['chain','fChain'],['pierce','fPierce'],['buff','fBuff']]);
  grp('#fSort','sort',[['rank','sRank'],['cost','sCost'],['pow','sPow']].concat(cx?[]:[['new','sNew']])); // 最近作った順はその戦いの記録なので、図鑑には出さない
  const only=$('#fOnly');
  $('#fOnlyL').textContent=TT('cOnly');
  only.hidden=!cx;
  only.classList.toggle('on',F.only);
  only.setAttribute('aria-pressed',String(F.only));
  only.onclick=cx?()=>{F.only=!F.only;sfx.ui();changed()}:null;
  $('#fReset').textContent=TT('fReset');$('#fClose').textContent=TT('close');
  $('#fReset').onclick=()=>{
    Object.assign(F,{fam:new Set(),place:new Set(),role:new Set(),sort:'rank',only:false});
    if(cx)F.rank.clear();else setRank([]);
    sfx.ui();changed();
  };
  $('#fltPs').textContent=TT('fPaused');$('#fltPs').hidden=cx||!S.active; // 波の最中は止めていることを知らせる
}
$('#fClose').onclick=()=>{sfx.ui();fltClose()};
$('#flt').onclick=e=>{if(e.target.id==='flt'){sfx.ui();fltClose()}}; // 窓の外を押しても閉じる
$('#cfb').onclick=()=>{sfx.ui();openFilter(true)};
$('#mCodex').onclick=()=>{sfx.ui();openCodex();shownAt=performance.now()};
$('#mAch').onclick=()=>{sfx.ui();openAch('menu')};
$('#sAch').onclick=()=>{audio();sfx.ui();openAch('stages')};
/* ---------------- 統計 ---------------- */
let subFrom=null; // 統計などの画面をどこから開いたか（'menu'／'stages'）。閉じたらそこへ戻る
const fmtN=n=>Math.floor(n).toLocaleString(LANG==='ja'?'ja-JP':'en-US');
function fmtTime(sec){const s=Math.floor(sec),h=s/3600|0,m=(s%3600)/60|0;return h?TT('tHM',h,m):m?TT('tMS',m,s%60):TT('tS',s)}
function subBack(){if(subFrom==='stages')openStages();else if(subFrom==='menu')openMenu();else show(null)}
function openStats(from){
  if(from)subFrom=from;
  const row=(k,v)=>`<span>${k}</span><b>${v}</b>`;
  const best=(i,n)=>{const r=rec(i,n);return r.clear?`<em>${r.best>maxWave(i)?TT('stClearBest',r.best):TT('cleared')}</em>`:r.best?TT('bestWave',r.best):diffOpen(i,n)?TT('untried'):TT('stNone')};
  let h=`<div class="dsec">${TT('stTotal')}</div><div class="dst">`
    +row(TT('stKills'),fmtN(stats.kills))+row(TT('stBosses'),fmtN(stats.bosses))+row(TT('stMerges'),fmtN(stats.merges))
    +row(TT('stPlays'),fmtN(stats.plays))+row(TT('stTime'),fmtTime(stats.time))+row(TT('stWaves'),fmtN(stats.waves))
    +row(TT('stFound'),`${disc.size} / ${TOTAL}`)+'</div>';
  h+=`<div class="dsec">${TT('stStage')}</div><div class="sbt"><span></span><i>${TT('normal')}</i><i>${TT('night')}</i><i>${TT('abyss')}</i>`
    +ORDER.map(i=>{const st=STAGES[i];return`<b>${sn(st)}</b><span>${best(i,0)}</span><span>${best(i,1)}</span><span>${best(i,2)}</span>`}).join('')+'</div>';
  const dk=Object.keys(daily).sort().reverse(),dl=k=>{const[y,m,d]=k.split('-');return new Date(+y,m-1,+d).toLocaleDateString(LANG==='ja'?'ja-JP':'en-US',{month:'short',day:'numeric'})};
  h+=`<div class="dsec">${TT('stDaily')}</div><div class="dst">`+row(TT('stDays'),fmtN(dk.length))
    +dk.slice(0,7).map(k=>row(`${dl(k)}　${sn(STAGES[daily[k].stage])}${dParen(+daily[k].night)}`,TT(daily[k].clear?'stDayClear':'stDayWave',daily[k].best))).join('')+'</div>';
  $('#hStats').textContent=TT('statsTitle');$('#stClose').textContent=TT('close');
  $('#stBody').innerHTML=h;$('#stBody').scrollTop=0;show('stats');shownAt=performance.now();
}
$('#stClose').onclick=()=>{sfx.ui();subBack()};
$('#mStats').onclick=()=>{sfx.ui();openStats('menu')};
$('#sStats').onclick=()=>{audio();sfx.ui();openStats('stages')};
/* ---------------- 共有 ---------------- */
const SITE='https://shinpoyo.com/alchemerge_defense/';
function shareLines(kind){
  const st=sn(STAGES[STAGE])+dParen(NIGHT)+(DAILY?TT('dailyParen'):'');
  const res=kind==='codex'?'':S.cleared?TT('shareClear',maxWave()):TT('shareOver',S.wave);
  return{title:TT('title'),st:kind==='codex'?TT('codexTitle'):st,res,found:TT('found',disc.size,TOTAL)};
}
function shareCard(kind){ // いまの盤面に結果を重ねた画像（800×800）
  const L=shareLines(kind),c=document.createElement('canvas');c.width=c.height=800;const g=c.getContext('2d');
  const k=ctx.canvas.width/W;g.drawImage(ctx.canvas,0,46*k,ctx.canvas.width,474*k,0,0,800,800*474/450);
  g.fillStyle='#07060d';g.fillRect(0,800*474/450-2,800,800);
  let gr=g.createLinearGradient(0,380,0,800);gr.addColorStop(0,'rgba(5,4,9,0)');gr.addColorStop(.55,'rgba(5,4,9,.93)');gr.addColorStop(1,'#050409');g.fillStyle=gr;g.fillRect(0,380,800,420);
  g.textAlign='center';g.textBaseline='middle';
  gr=g.createLinearGradient(0,560,0,640);gr.addColorStop(0,'#fff6d8');gr.addColorStop(.6,'#e8c36a');gr.addColorStop(1,'#8a6a2a');
  g.font=FONT(78,800);g.shadowColor='#8b5cf6';g.shadowBlur=30;g.fillStyle=gr;g.fillText(L.res||L.st,400,600);g.shadowBlur=0;
  g.font=FONT(FS.f5,800);g.fillStyle='#e9e4f5';g.fillText(L.res?`${L.st}　${L.found}`:L.found,400,668);
  const mv=kind!=='codex'&&mvpOf();
  if(mv){g.font=FONT(FS.f3,800);g.fillStyle=ITEMS[mv.id].c;g.fillText(TT('mvpLine',nm(ITEMS[mv.id]),fmtD(mv.dmg)),400,702)}
  g.font=FONT(FS.f4,800);g.fillStyle='#e8c36a';g.fillText(`${L.title} ― ${TT('genre')}`,400,738);
  g.font=FONT(FS.f3);g.fillStyle='#8d86a3';g.fillText(SITE.replace('https://',''),400,772);
  return c;
}
async function share(btn,kind){
  const L=shareLines(kind),text=LANG==='ja'?`${L.title}｜${L.st}${L.res?' '+L.res:''}・${L.found}`:`${L.title} | ${L.st}${L.res?' — '+L.res:''} · ${L.found}`;
  const done=msg=>{const o=btn.textContent;btn.textContent=msg;btn.classList.add('done');setTimeout(()=>{btn.textContent=o;btn.classList.remove('done')},1800)};
  sfx.ui();
  let file=null;
  try{const blob=await new Promise(r=>shareCard(kind).toBlob(r,'image/png'));if(blob)file=new File([blob],'yoiyami.png',{type:'image/png'})}catch(e){}
  try{
    if(file&&navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],text:text+'\n'+SITE});return}
    if(navigator.share){await navigator.share({text,url:SITE});return}
  }catch(e){if(e&&e.name==='AbortError')return}
  // 共有の画面が出せない環境（PC など）は、文章をコピーして画像を保存する
  try{await navigator.clipboard.writeText(text+'\n'+SITE);done(TT('copied'))}catch(e){window.prompt(TT('copyThis'),text+' '+SITE)}
  if(file){const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download='yoiyami.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
}
$('#bShare1').onclick=e=>share(e.currentTarget,'result');
$('#bShare2').onclick=e=>share(e.currentTarget,'result');
$('#bShare3').onclick=e=>share(e.currentTarget,'codex');
$('#dNorm').onclick=()=>{NIGHT=0;sfx.ui();openStages()};
$('#dNight').onclick=()=>{NIGHT=1;sfx.ui();openStages()};
$('#dAbyss').onclick=()=>{NIGHT=2;sfx.ui();openStages()};
$('#bStart').onclick=()=>{audio();sfx.ui();openStages()};
$('#bRetry').onclick=()=>{audio();reset();show(null);sfx.enter()};
$('#bAgain').onclick=$('#bStages1').onclick=()=>{audio();sfx.ui();S.cleared=false;S.over=true;openStages()};
$('#bEndless').onclick=()=>{S.endless=true;finishCelebration();show(null);sfx.ui();saveRun();if(moonOffer())saveRun()}; // 最後の波の月の恵みは、ここで渡す
function applyLang(){ // 画面の文言を、いまの言語に入れかえる
  const ja=LANG==='ja',set=(id,k,...a)=>{$(id).innerHTML=TT(k,...a)};
  document.documentElement.lang=LANG;document.title=TT('docTitle');$('#stage').classList.toggle('en',!ja);
  $('#t1').innerHTML=spanify(ja?'アルケマージ':'ALCHEMERGE')+'<small>'+spanify(ja?'ディフェンス':'DEFENSE')+'</small>';
  $('#t1').setAttribute('aria-label',TT('title'));
  $('#bLang').innerHTML=uiIcon('globe')+TT('langBtn');$('#bHelp0').innerHTML=uiIcon('book')+TT('helpBtn');
  set('#tSub','genre');set('#bStart','start');set('#hStages','stages');set('#dNorm','normal');set('#dNight','night');set('#dAbyss','abyss');
  set('#hCodex','codexTitle');set('#ctEl','cTabEl');set('#ctFoe','cTabFoe');set('#bClose','close');set('#bShare3','shareCodex');set('#bShare1','shareResult');set('#bShare2','shareResult');
  set('#hOver','fallen');set('#bRetry','retry');set('#bStages1','toStages');set('#bAgain','toStages');set('#bEndless','endless');
  orbCache=new Map();bgCanvas=null;warmOrbURLs();
}
const SPK='<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
      SPK0='<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/></svg>';
function openMenu(){
  $('#hMenu').textContent=TT('menuTitle');$('#mClose').textContent=TT('mBack');$('#mHelp').textContent=TT('helpBtn');
  $('#mStats').textContent=TT('statsTitle');$('#mAch').textContent=TT('achTitle');$('#mCodex').textContent=`${TT('bCodex')}　${disc.size}/${TOTAL}`;
  $('#mSec1').textContent=TT('mSec1');$('#mSec2').textContent=TT('mSec2');
  $('#lSe').textContent=TT('mSeVol');$('#lBgm').textContent=TT('mBgmVol');$('#rSe').setAttribute('aria-label',TT('mSeVolFull'));$('#rBgm').setAttribute('aria-label',TT('mBgmVolFull'));
  // スピーカーの絵：効果音の行は効果音だけ、音楽の行は音楽だけを消す
  $('#mSound').innerHTML=sfxOff?SPK0:SPK;$('#mSound').setAttribute('aria-label',TT(sfxOff?'mUnmuteBtn':'mMuteBtn')+': '+TT('mSeVol'));
  $('#mMusic').innerHTML=musicOff?SPK0:SPK;$('#mMusic').setAttribute('aria-label',TT(musicOff?'mUnmuteBtn':'mMuteBtn')+': '+TT('mBgmVol'));
  $('#lDmg').textContent=TT('mDmg');$('#mDmg').classList.toggle('on',!dmgOff);$('#mDmg').setAttribute('aria-pressed',!dmgOff);
  $('#lVib').textContent=TT('mVib');$('#mVib').classList.toggle('on',!vibOff);$('#mVib').setAttribute('aria-pressed',!vibOff);
  $('#lSpark').textContent=TT('mSpark');$('#mSpark').classList.toggle('on',!sparkOff);$('#mSpark').setAttribute('aria-pressed',!sparkOff);
  $('#lLang').textContent=TT('mLangL');$('#mJa').classList.toggle('on',LANG==='ja');$('#mEn').classList.toggle('on',LANG==='en');
  $('#mStages').textContent=TT('mStages');$('#mReset').textContent=TT('mReset');
  $('#rSe').value=seVol;$('#rBgm').value=bgmVol;volShow();show('menu');
}
$('#mSound').onclick=()=>{sfxOff=!sfxOff;save();audio();applyVol();if(!sfxOff)sfx.ui();openMenu()};
$('#mMusic').onclick=()=>{musicOff=!musicOff;save();audio();audioState();sfx.ui();openMenu()};
// 音量のつまみ：動かしている間もその場で音量を変え、効果音は試しに鳴らす。離したときに保存する
function volShow(){$('#nSe').textContent=seVol+'%';$('#nBgm').textContent=bgmVol+'%';$('#vSe').classList.toggle('off',sfxOff);$('#vBgm').classList.toggle('off',musicOff)}
let volT=0;
function volTest(gap){const n=performance.now();if(n-volT>gap){volT=n;sfx.ui()}}
$('#rSe').oninput=e=>{seVol=volOf(+e.target.value);audio();applyVol();volShow();volTest(140)};
$('#rBgm').oninput=e=>{bgmVol=volOf(+e.target.value);audio();applyVol();volShow()};
$('#rSe').onchange=()=>{save();volTest(60)};$('#rBgm').onchange=()=>save();
$('#mDmg').onclick=()=>{dmgOff=!dmgOff;if(dmgOff)dnums.length=0;save();sfx.ui();openMenu()};
$('#mVib').onclick=()=>{vibOff=!vibOff;save();sfx.ui();buzz(30);openMenu()}; // オンにしたときは試しに一度ふるわせる
$('#mSpark').onclick=()=>{sparkOff=!sparkOff;save();sfx.ui();openMenu()};
function setLang(l){if(LANG===l)return;LANG=l;save();applyLang();sfx.ui();openMenu()}
$('#mJa').onclick=()=>setLang('ja');$('#mEn').onclick=()=>setLang('en');
$('#mStages').onclick=()=>{sfx.ui();S.cleared=false;S.over=true;openStages()};
$('#mClose').onclick=()=>{sfx.ui();show(null)};
/* ---------------- 遊び方 ---------------- */
// 章は 8 つ。ルールと操作だけを書く（敵や札の中身など、遊んで知る楽しみは書かない）
let helpCh=0,helpFrom=null;
const slotURL=o=>{const c=document.createElement('canvas'),g=c.getContext('2d');c.width=c.height=144;g.scale(2,2);drawSlotBase(g,{x:36,y:36,...o});return c.toDataURL()}; // 盤面と同じマスの絵
const helpFig=i=>i===1?`<div class="hfig">${['fire','water','steam'].map((id,k)=>`${k?`<em>${k>1?'→':'＋'}</em>`:''}<span><img alt="" src="${orbURL(id)}">${nm(ITEMS[id])} ${'★'.repeat(ITEMS[id].t)}</span>`).join('')}</div>`
  :i===2?`<div class="hfig two"><span><img alt="" src="${slotURL({field:true})}">${TT('hfCircle')}</span><span><img alt="" src="${slotURL({path:true})}">${TT('hfTrap')}</span></div>`:'';
function openHelp(from,ch){
  if(from!==undefined)helpFrom=from;if(ch!==undefined)helpCh=ch;
  $('#hHelp').textContent=TT('helpT');$('#hPrev').textContent=TT('hPrev');$('#hNext').textContent=TT('hNext');$('#hClose').textContent=TT('close');
  let t='';for(let i=0;i<8;i++)t+=`<button class="${i===helpCh?'on':''}" data-i="${i}">${TT('hc'+(i+1))}</button>`;
  $('#hTabs').innerHTML=t;$('#hTabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{sfx.ui();openHelp(undefined,+b.dataset.i)});
  $('#hBody').innerHTML=`<h3>${TT('hc'+(helpCh+1))}</h3>${helpFig(helpCh)}<ul>${TT('hb'+(helpCh+1))}</ul>`;$('#hBody').scrollTop=0;
  $('#hPrev').disabled=helpCh===0;$('#hNext').disabled=helpCh===7;
  if(!$('#help').classList.contains('on')){show('help');shownAt=performance.now()}
}
$('#hPrev').onclick=()=>{if(helpCh>0){sfx.ui();openHelp(undefined,helpCh-1)}};
$('#hNext').onclick=()=>{if(helpCh<7){sfx.ui();openHelp(undefined,helpCh+1)}};
$('#hClose').onclick=()=>{sfx.ui();if(helpFrom==='menu')openMenu();else if(helpFrom==='stages')openStages();else if(helpFrom==='title')show('title');else show(null)};
$('#mHelp').onclick=()=>{sfx.ui();openHelp('menu',helpCh)};
$('#sHelp').onclick=()=>{audio();sfx.ui();openHelp('stages',helpCh)};
$('#bHelp0').onclick=()=>{audio();sfx.ui();openHelp('title',0)};
// 一時停止：止まるだけ。開いている間は盤面にも一覧にも触れない。どこを押しても再開
function openPause(){sfx.ui();$('#hPause').textContent=TT('pauseT');$('#pMoon').textContent=moonGot().length?TT('moonNow',moonList()):'';$('#pResume').textContent=TT('pResume');show('pause');shownAt=performance.now()}
$('#pause').onclick=()=>{sfx.ui();show(null)};
addEventListener('keydown',e=>{if(e.code!=='Space'&&e.code!=='KeyP')return; // Space／P でも止める・再開する（Space で止めるのは startWave 側）
  if($('#pause').classList.contains('on')){e.preventDefault();e.stopImmediatePropagation();sfx.ui();show(null)}else if(e.code==='KeyP'&&!$('.ov.on')&&S.active&&!S.over){e.preventDefault();openPause()}},true);
// 進捗の初期化：設定（音・言語・ダメージ数字・振動）だけを残して保存を書きかえ、ページを読みこみ直す。
// 状態をその場で 1 つずつ戻すより、読みこみ直すほうが取りこぼしがない
$('#mReset').onclick=()=>{sfx.ui();$('#hWipe').textContent=TT('wipeTitle');$('#wipeTxt').innerHTML=TT('wipeTxt');
  $('#wYes').textContent=TT('wipeYes');$('#wNo').textContent=TT('wipeNo');show('wipe');$('#wNo').focus()};
$('#wNo').onclick=()=>{sfx.ui();openMenu()};
$('#wYes').onclick=()=>{
  try{localStorage.setItem(SAVE,JSON.stringify({musicOff,sfxOff,lang:LANG,dmgOff,vibOff,sparkOff,seVol,bgmVol}))}catch(e){}
  wiped=true;location.reload()};
$('#bLang').onclick=()=>{LANG=LANG==='ja'?'en':'ja';save();applyLang();sfx.ui()};
applyLang();
