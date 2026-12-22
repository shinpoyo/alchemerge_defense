'use strict';
// HUD・ボタン・ショップ・手引き・ボス帯・予告帯（render.js から分離）
function drawBtn(b,dt){
  b.p+=(((pressed===b)?1:0)-b.p)*Math.min(1,dt*22);
  const s=1-b.p*.09,cx=b.x+b.w/2,cy=b.y+b.h/2;
  ctx.save();ctx.translate(cx,cy);ctx.scale(s,s);ctx.translate(-cx,-cy);
  let on=true,col='#9784c2';
  if(BASES.includes(b.id)){on=S.mana>=BASE_COST;col=ITEMS[b.id].c}
  const wave=b.id==='wave',call=wave&&canEarlyCall(),readyWave=wave&&!S.active&&S.tut>=2&&!S.over;
  if(wave)col=call?'#ffb479':S.active?'#bc96ed':'#e8c36a';
  if(b.id==='undo')on=canUndo();
  const hot=b.id==='trash'&&drag&&drag.moved&&!drag.shop&&inBtn(b,ptr.x,ptr.y);
  const gr=ctx.createLinearGradient(0,b.y,0,b.y+b.h);
  if(readyWave){
    gr.addColorStop(0,'#fff0b8');gr.addColorStop(.5,'#ffd787');gr.addColorStop(1,'#d99548');
  }else{
    gr.addColorStop(0,hot||call?'#582037':wave?'#3b3054':'#2c2644');gr.addColorStop(1,'#100e20');
  }
  ctx.fillStyle=gr;rr(ctx,b.x,b.y,b.w,b.h,b.top?b.h/2:7);ctx.fill();
  ctx.strokeStyle=rgba(hot?'#ff3b6b':col,on?(.7+b.p*.3):.25);ctx.lineWidth=1.1;ctx.stroke();
  ctx.textAlign='center';ctx.textBaseline='middle';
  if(BASES.includes(b.id)){
    ctx.globalAlpha=on?1:.35;ctx.drawImage(orb(b.id),cx-26,b.y-8,52,52);
    ctx.font=FONT(FS.f1,800);ctx.textAlign='right';ctx.fillStyle='#ece7f7';ctx.fillText(nm(ITEMS[b.id]),cx-3,b.y+b.h-9);
    ctx.textAlign='left';ctx.fillStyle='#e8c36a';ctx.fillText('◆'+BASE_COST,cx,b.y+b.h-9);ctx.textAlign='center';
  }else if(b.id==='wave'){
    if(readyWave){
      ctx.strokeStyle='#8e5928';rr(ctx,b.x+3,b.y+3,b.w-6,b.h-6,5);ctx.stroke();
      const pulse=reducedMotion.matches?0:Math.sin(S.time*4)*1.6;
      for(const sign of [-1,1])facet(ctx,cx+sign*(b.w/2-17+pulse),cy,3,6,'#8b5327');
    }
    ctx.font=FONT(FS.f3*LY.k,800);ctx.fillStyle=readyWave?'#391f1d':S.active?'#f1e6ff':'#dbd2eb';
    if(call){
      ctx.fillStyle='#fff3cf';ctx.fillText(TT('earlyBtn',earlyBonus()),cx,cy-7,b.w-10);
      ctx.font=FONT(FS.f1*.85*LY.k,700);ctx.fillStyle='#ffbbcb';ctx.fillText(TT('earlyCostS'),cx,cy+14,b.w-12);
    }else{
      // 再生と一時停止の形を端末の絵文字フォントに依存させない。
      const text=S.active?TT('fighting'):TT('nextWave',S.wave+1);
      const w=Math.min(ctx.measureText(text).width,b.w-(readyWave?70:36)),x=cx-w/2-11;
      if(S.active){ctx.fillRect(x,cy-7,4,14);ctx.fillRect(x+7,cy-7,4,14)}
      else{ctx.beginPath();ctx.moveTo(x,cy-8);ctx.lineTo(x+13,cy);ctx.lineTo(x,cy+8);ctx.fill()}
      ctx.fillText(text,cx+11,cy+1,w);
    }
  }else{
    const fg=hot?'#ff8a9a':'#eee9fa';
    if(b.id==='speed'){ // 右上の丸ボタン：早送りの印と倍率
      ctx.fillStyle=fg;for(const ox of[-7,1]){ctx.beginPath();ctx.moveTo(cx+ox-1,cy-13);ctx.lineTo(cx+ox+7,cy-8);ctx.lineTo(cx+ox-1,cy-3);ctx.fill()}
      ctx.font=FONT(FS.f2,800);ctx.fillText('×'+S.speed,cx,cy+9);
    }else{ // 上に絵、下に名前
      if(b.id==='undo')ctx.globalAlpha=on?1:.46;
      const k=LY.k,iy=cy-8*k;ctx.save();ctx.translate(cx,iy);ctx.scale(k,k);ctx.lineWidth=1.9;ctx.lineCap='round';ctx.lineJoin='round';
      if(b.id==='undo'){ctx.strokeStyle='#e8c36a';ctx.beginPath();ctx.moveTo(-4,-6);ctx.lineTo(-9,-1);ctx.lineTo(-4,4);ctx.moveTo(-9,-1);ctx.lineTo(3,-1);ctx.arc(3,4,5,-Math.PI/2,Math.PI/2);ctx.lineTo(0,9);ctx.stroke()}
      if(b.id==='trash'){ctx.strokeStyle=hot?'#ff8a9a':'#e8c36a';ctx.beginPath();ctx.moveTo(-9,-5);ctx.lineTo(9,-5);ctx.moveTo(-3,-5);ctx.lineTo(-3,-8.5);ctx.lineTo(3,-8.5);ctx.lineTo(3,-5);
        ctx.moveTo(-6.5,-5);ctx.lineTo(-5.5,9);ctx.lineTo(5.5,9);ctx.lineTo(6.5,-5);ctx.moveTo(-2,-1);ctx.lineTo(-2,5);ctx.moveTo(2,-1);ctx.lineTo(2,5);ctx.stroke()}
      if(b.id==='menu'){ctx.strokeStyle=fg;ctx.lineWidth=2.1;ctx.beginPath();for(const oy of[-6,0,6]){ctx.moveTo(-8,oy);ctx.lineTo(8,oy)}ctx.stroke()}
      ctx.restore();
      ctx.font=FONT(FS.f1*LY.k,800);ctx.fillStyle=fg;
      ctx.fillText(b.id==='trash'&&hot?TT('bTrashHot'):{trash:TT('bTrash'),menu:TT('bMenu'),undo:TT('bUndo')}[b.id],cx,cy+13*k,b.w-6);ctx.globalAlpha=1;
    }
  }
  ctx.restore();
}
function drawShop(dt){
  const T=performance.now()/1000;
  ctx.textAlign='center';ctx.textBaseline='middle';
  const first=TABS[0],last=TABS[TABS.length-2];
  rr(ctx,first.x,first.y,last.x+last.w-first.x,first.h,7);
  ctx.fillStyle='#0e0c1d';ctx.fill();ctx.lineWidth=1;ctx.strokeStyle='#43375a';ctx.stroke();
  for(const t of TABS){
    if(t.t==='f'){const act=fltOn()||FLT.sort!=='rank',cx=t.x+t.w/2,cy=t.y+t.h/2; // ⇅：しぼっている間は金色と点
      ctx.fillStyle=act?'#3a2f15':'#0d0b18';rr(ctx,t.x,t.y,t.w,t.h,11);ctx.fill();ctx.strokeStyle=act?'#e8c36a':rgba('#8b5cf6',.5);ctx.lineWidth=1.2;ctx.stroke();
      ctx.save();ctx.translate(cx,cy);ctx.scale(LY.k,LY.k);ctx.strokeStyle=act?'#ffe9a0':'#cfc8e6';ctx.lineWidth=1.9;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();
      ctx.moveTo(-4,7);ctx.lineTo(-4,-7);ctx.moveTo(-8,-3);ctx.lineTo(-4,-7);ctx.lineTo(0,-3);ctx.moveTo(4,-7);ctx.lineTo(4,7);ctx.moveTo(0,3);ctx.lineTo(4,7);ctx.lineTo(8,3);ctx.stroke();ctx.restore();
      if(act){ctx.fillStyle='#ffe9a0';ctx.beginPath();ctx.arc(t.x+t.w-6,t.y+6,3,0,TAU);ctx.fill()}
      continue}
    const on=FLT.rank.has(t.t),has=shopList(t.t).some(d=>disc.has(d.id));
    if(on){ctx.fillStyle='#393051';rr(ctx,t.x,t.y,t.w,t.h,7);ctx.fill();ctx.strokeStyle='#e8c36a';ctx.lineWidth=1.2;ctx.stroke()}
    else if(t!==first){ctx.fillStyle='#393051';ctx.fillRect(t.x-3,t.y+t.h*.22,1,t.h*.56)}
    ctx.font=FONT(16*LY.k,800);ctx.fillStyle=on?'#ffe9a0':has?'#f0d59e':'#9087ab';ctx.fillText('★ '+t.t,t.x+t.w/2,t.y+t.h/2+.5);
    if(t.t>1&&t.t<=S.ws){ctx.fillStyle=rgba('#e8c36a',.8);ctx.fillRect(t.x+10,t.y+t.h-3,t.w-20,1.6)}
    if(SHOP.dotT[t.t]>0){SHOP.dotT[t.t]-=dt;if(on)SHOP.dotT[t.t]=Math.min(SHOP.dotT[t.t],1.2);
      ctx.fillStyle=rgba('#ffe9a0',.6+.4*Math.sin(T*9));ctx.beginPath();ctx.arc(t.x+t.w-5,t.y+3,3.2,0,TAU);ctx.fill()}}
  const tab=SHOP.tab,list=shopList(tab);
  sizeShop(list.length);
  const max=shopMax(tab);SHOP.scroll[tab]=clamp(SHOP.scroll[tab],0,max);
  if(SHOP.newT>0)SHOP.newT-=dt;SHOP.pressT+=((SHOP.press!==null?1:0)-SHOP.pressT)*Math.min(1,dt*22);
  const lock=buyLock();
  ctx.save();ctx.beginPath();ctx.rect(SHOP.x-2,SHOP.y-10,SHOP.w+4,SHOP.h+14);ctx.clip();
  list.forEach((d,i)=>{
    const x=shopBtnX(i);if(x>SHOP.x+SHOP.w||x+SHOP.bw<SHOP.x)return;
    const cx=x+SHOP.bw/2,cy=SHOP.y+SHOP.h/2;
    if(d.ws){ // 工房レベルを上げる札
      const next=d.ws===S.ws+1,cost=wsCost(d.ws),can=next&&S.mana>=cost&&!lock,sc=1-(SHOP.press===i?SHOP.pressT*.1:0),fz=FS.f1*LY.k;
      ctx.save();ctx.translate(cx,cy);ctx.scale(sc,sc);ctx.translate(-cx,-cy);
      const g2=ctx.createLinearGradient(0,SHOP.y,0,SHOP.y+SHOP.h);g2.addColorStop(0,next?'#3a2a14':'#16120e');g2.addColorStop(1,'#0a0814');
      ctx.fillStyle=g2;rr(ctx,x,SHOP.y,SHOP.bw,SHOP.h,4);ctx.fill(); // 元素の札（角の丸い札）と見分けがつくよう、角を立てて二重の枠にする
      const pu=can?.5+.5*Math.sin(T*4):0;ctx.strokeStyle=rgba('#e8c36a',next?.55+pu*.45:.25);ctx.lineWidth=next?1.8:1.2;ctx.stroke();
      ctx.lineWidth=.8;rr(ctx,x+3,SHOP.y+3,SHOP.bw-6,SHOP.h-6,2);ctx.stroke();
      ctx.strokeStyle=rgba('#e8c36a',.35);ctx.setLineDash([2,3]);ctx.beginPath();ctx.moveTo(x+SHOP.pitch-2.5,SHOP.y+6);ctx.lineTo(x+SHOP.pitch-2.5,SHOP.y+SHOP.h-6);ctx.stroke();ctx.setLineDash([]); // 元素の列との区切り
      ctx.globalAlpha=next?1:.45;
      ctx.font=FONT(fz*.95,800);ctx.fillStyle='#e8c36a';ctx.fillText(TT('wsName'),cx,SHOP.y+SHOP.h*.22,SHOP.bw-10);
      ctx.font=FONT(fz*1.45,800);ctx.fillStyle='#fff3cf';ctx.fillText('▲Lv'+d.ws,cx,SHOP.y+SHOP.h*.5,SHOP.bw-8);
      ctx.font=FONT(fz,800);ctx.fillStyle=next?(S.mana>=cost?'#e8c36a':'#a08a6a'):'#8d86a3';ctx.fillText(next?'◆'+cost:TT('wsFirstShort',d.ws-1),cx,SHOP.y+SHOP.h-fz*.7);
      ctx.globalAlpha=1;ctx.restore();return;
    }
    const ok=disc.has(d.id),buy=ok&&canBuy(d.id),cost=itemValue(d),can=buy&&S.mana>=cost&&!lock;
    const sc=1-(SHOP.press===i?SHOP.pressT*.1:0);
    ctx.save();ctx.translate(cx,cy);ctx.scale(sc,sc);ctx.translate(-cx,-cy);
    const gr=ctx.createLinearGradient(0,SHOP.y,0,SHOP.y+SHOP.h);gr.addColorStop(0,ok?rgba(d.c,.24):'#0e0c19');gr.addColorStop(.9,'#0a0814');
    ctx.fillStyle=gr;rr(ctx,x,SHOP.y,SHOP.bw,SHOP.h,7);ctx.fill();
    ctx.strokeStyle=rgba(ok?d.c:'#3a3355',can?.6:.28);ctx.lineWidth=1.3;ctx.stroke();
    if(ok){
      const fz=FS.f1*LY.k,iz=Math.min(64,SHOP.h-8,(SHOP.h-fz*2.3)/.73);
      ctx.globalAlpha=can?1:.38;ctx.drawImage(orb(d.id),cx-iz/2,SHOP.y-iz*.12,iz,iz);
      ctx.font=FONT(LANG==='ja'?fz:fz*.9,800);ctx.fillStyle='#ece7f7';ctx.fillText(nm(d),cx,SHOP.y+SHOP.h-fz*1.75,SHOP.bw-5);
      ctx.font=FONT(fz,800);ctx.fillStyle=buy?'#e8c36a':'#a890ff';ctx.fillText(buy?'◆'+cost:'Lv'+d.t,cx,SHOP.y+SHOP.h-fz*.7,SHOP.bw-6);ctx.globalAlpha=1;
      if(tab===0){ctx.font=FONT(FS.f1*.9,800);ctx.textAlign='left';ctx.fillStyle='#e8c36a';ctx.fillText('★'+d.t,x+4,SHOP.y+8);ctx.textAlign='center'} // 全タブでは★が混ざるので小さく出す
      if(SHOP.newId===d.id&&SHOP.newT>0){const pu=.5+.5*Math.sin(T*8);ctx.strokeStyle=rgba('#ffe9a0',Math.min(1,SHOP.newT)*(.5+pu*.5));ctx.lineWidth=2.5;
        rr(ctx,x-1-pu*2,SHOP.y-1-pu*2,SHOP.bw+2+pu*4,SHOP.h+2+pu*4,12);ctx.stroke();
        ctx.globalAlpha=Math.min(1,SHOP.newT);
        const tx=x+SHOP.bw-10,ty=SHOP.y+10;
        ctx.drawImage(glow('#f7ac41'),tx-9,ty-9,18,18);
        facet(ctx,tx,ty,2.2,8,'#fff2ac');facet(ctx,tx,ty,6,1.6,'#fff2ac')}
    }else{
      ctx.strokeStyle='#3a3355';ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(cx,SHOP.y+19,14,0,TAU);ctx.stroke();
      ctx.font=FONT(FS.f2,800);ctx.fillStyle='#4f4870';ctx.fillText('？',cx,SHOP.y+20);ctx.font=FONT(FS.f1*LY.k);(UNLOCK[d.id]!==undefined?TT('lockN',sn(STAGES[UNLOCK[d.id]])).split('\n'):[TT('unknown')]).forEach((ln,k,a)=>ctx.fillText(ln,cx,SHOP.y+SHOP.h-13-(a.length-1-k)*FS.f1*LY.k*1.1,SHOP.bw-6));
    }
    ctx.restore();
  });
  ctx.restore();
  if(!list.some(d=>!d.ws)){ // 作った元素・図鑑から呼んだ元素だけが並ぶので、空のタブには何をすれば並ぶかを出す
    const x0=list.length?SHOP.x+SHOP.pitch:SHOP.x,w=SHOP.x+SHOP.w-x0;
    ctx.font=FONT(FS.f1*LY.k,700);ctx.fillStyle='#8d86a3';ctx.fillText(TT('shopEmpty'),x0+w/2,SHOP.y+SHOP.h/2,w-12)}
  if(lock){ // 早呼びの代償：呼び出せない間は、一覧に帯をかけて残りの敵の数を出す
    const by=SHOP.y+SHOP.h/2,bh=Math.min(SHOP.h-10,30*LY.k),pu=.5+.5*Math.sin(T*4);
    ctx.fillStyle='rgba(8,5,14,.55)';rr(ctx,SHOP.x,SHOP.y,SHOP.w,SHOP.h,11);ctx.fill();
    ctx.fillStyle='rgba(30,10,22,.92)';rr(ctx,SHOP.x+18,by-bh/2,SHOP.w-36,bh,bh/2);ctx.fill();
    ctx.strokeStyle=rgba('#ff9ab0',.45+.35*pu);ctx.lineWidth=1.4;ctx.stroke();
    ctx.font=FONT(FS.f1*LY.k*1.05,800);ctx.fillStyle='#ffd0dc';ctx.fillText(TT('earlyLock',lockLeft()),W/2,by+.5,SHOP.w-56);
  }
  // まだ先があるときは端をぼかし、矢印を出す
  for(const[cond,x0,x1,ax]of[[SHOP.scroll[tab]<max-1,W-46,W,W-10],[SHOP.scroll[tab]>1,46,0,10]]){if(!cond)continue;
    const g=ctx.createLinearGradient(x0,0,x1,0);g.addColorStop(0,'rgba(5,4,9,0)');g.addColorStop(1,'rgba(5,4,9,.95)');ctx.fillStyle=g;ctx.fillRect(Math.min(x0,x1),SHOP.y-8,46,SHOP.h+12);
    ctx.font=FONT(FS.f2,800);ctx.fillStyle=rgba('#e8c36a',.6+.4*Math.sin(T*5));ctx.fillText(ax>W/2?'›':'‹',ax+(ax>W/2?1:-1)*Math.sin(T*5)*2,SHOP.y+SHOP.h/2)}
}
// 手引きは帯の中に収める。選択・ドラッグ中の早見と右の切り替えを優先する。
function tutorialStep(){
  if(S.banner||S.over||S.cleared||S.bandTab||sel||drag)return null;
  if(S.tut>=4)return tipStep(); // はじめの 4 つのあとは、場面に合わせた一言（guide.js）
  const bench=slots.filter(s=>s.bench&&s.item&&s.item.hide<=0);
  if(S.tut===0){
    for(const from of bench){
      const to=bench.find(s=>s!==from&&!tryCombine(from.item,s.item).fail);
      if(to)return {n:0,from,to};
    }
    if(slots.some(s=>s.bench&&s.item?.hide>0))return null;
  }
  if(S.tut===1){
    const from=bench.filter(s=>ITEMS[s.item.id].kind!=='relic').sort((a,b)=>ITEMS[b.item.id].t-ITEMS[a.item.id].t)[0];
    const free=slots.filter(s=>from&&!s.bench&&!s.item&&fits(from.item.id,s));
    return from&&free.length?{n:1,from,to:free[1]||free[0]}:null;
  }
  if(S.tut===2)return S.active?null:{n:2};
  if(S.mana<BASE_COST||buyLock())return null;
  const to=slots.find(s=>s.bench&&!s.item);
  const i=shopList(SHOP.tab).findIndex((d,i)=>!d.ws&&canBuy(d.id)&&itemValue(d)<=S.mana&&
    shopBtnX(i)>=SHOP.x-1&&shopBtnX(i)+SHOP.bw<=SHOP.x+SHOP.w+1);
  return to&&i>=0?{n:3,from:{x:shopBtnX(i)+SHOP.bw/2,y:SHOP.y+SHOP.h/2},to}:null;
}
function drawTutorial(step,L,R,T){
  const {n,from,to,tip,box}=step,cy=BAND.y+BAND.h/2;
  ctx.save();
  if(tip){
    tipNow=tip;
    if(tip==='king')bandFoe('boss',L+11,cy-12,23,S.wave+1);else facet(ctx,L+9,cy-11,4,5,'#f7ce7d');
  }else for(let i=0;i<4;i++){
    facet(ctx,L+9+i*13,cy-11,4,5,i<=n?'#f7ce7d':'#514767');
  }
  bandText(TT(tip?'tipT_'+tip:'tutAction'+n),L+(tip?26:63),cy-11,FS.f1,'#f8d493','left',115);
  if(!S.active){
    const w=S.wave+1;
    bandText(TT('waveN',w)+'  ·  '+TT('pvFoes',S._pv.total),R,cy-11,FS.f1,'#ddd0ff','right',114);
    S._pvT.slice(0,3).forEach((type,i)=>bandFoe(type,R-124-i*22,cy-12,21,w));
  }else{
    bandText(TT('bandKill',S.wKill||0)+'    ◆+'+(S.wGain||0),R,cy-11,FS.f1,'#ffe3ac','right',R-L-180);
  }
  bandText(TT(tip?'tip_'+tip:n===1&&to.path?'tutTrap':'tut'+n),L+1,cy+10,FS.f2*Math.min(LY.k,1.1),'#fff4d6','left',R-L-3);
  if(box)boxGuide(box,T);
  if(to){
    if(to.path)for(const s of freeTraps())trapGlow(s,reducedMotion.matches?0:T);
    else if(to.field){
      const pulse=reducedMotion.matches?0:Math.sin(T*5);
      ctx.strokeStyle=rgba('#ffe9a0',.75+.25*pulse);ctx.lineWidth=2.4;
      ctx.beginPath();ctx.arc(to.x,to.y,32+pulse,0,TAU);ctx.stroke();
    }
    // 呼び出しの軌跡は操作部の文字を横切らせない。
    if(n===3){ctx.beginPath();ctx.rect(0,0,W,BAND.y);ctx.rect(0,SHOP.y,W,SHOP.h);ctx.clip()}
    handGuide(from,to,T);
  }
  ctx.restore();
}
function tutFinger(x0,y0,x1,y1,T,ctx){ // (x0,y0) をつまんで (x1,y1) へ運ぶ動き
  const u=(T*.6)%1,k=u<.15?0:u>.8?1:(u-.15)/.65,e=k*k*(3-2*k),x=x0+(x1-x0)*e,y=y0+(y1-y0)*e-Math.sin(e*Math.PI)*18,a=u>.9?(1-u)/.1:Math.min(1,u/.1);
  ctx.setLineDash([3,6]);ctx.strokeStyle=rgba('#ffe9a0',.5);ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x0,y0);ctx.quadraticCurveTo((x0+x1)/2,(y0+y1)/2-36,x1,y1);ctx.stroke();ctx.setLineDash([]);
  const pr=u<.15?1-u/.15*.25:.75;ctx.globalAlpha=a;ctx.fillStyle='#ffffff33';ctx.strokeStyle='#ffffff';ctx.lineWidth=2.2;ctx.beginPath();ctx.arc(x,y,15*pr,0,TAU);ctx.fill();ctx.stroke();
  ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,y,4,0,TAU);ctx.fill();ctx.globalAlpha=1;
}
function drawHud(dt){
  S.manaShow+=(S.mana-S.manaShow)*Math.min(1,dt*10);
  ctx.textBaseline='middle';
  ctx.save();
  const top=ctx.createLinearGradient(0,0,0,57);
  top.addColorStop(0,'#211c35');top.addColorStop(1,'#0a0817f5');
  ctx.fillStyle=top;ctx.fillRect(0,0,W,53);
  ctx.fillStyle='#927554';ctx.fillRect(0,52,W,1);
  ctx.fillStyle='#544263';for(const x of [113,286])ctx.fillRect(x,11,1,30);
  // 灯と残量。回復で初期値を超える分は数字に残す。
  const low=S.lives<=5,life=low?'#ff657e':'#ffacac';
  ctx.save();ctx.translate(21,21);
  ctx.drawImage(glow('#a6304c'),-15,-15,30,30);
  ctx.fillStyle=life;ctx.beginPath();ctx.moveTo(-2,-12);
  ctx.bezierCurveTo(-1,-5,-10,-3,-8,4);ctx.bezierCurveTo(-5,15,10,10,8,0);
  ctx.lineTo(5,-6);ctx.lineTo(4,-1);ctx.quadraticCurveTo(4,-8,-2,-12);ctx.fill();
  ctx.fillStyle='#fff8cf';ctx.beginPath();ctx.moveTo(0,-2);ctx.bezierCurveTo(11,11,-10,11,0,-2);ctx.fill();ctx.restore();
  ctx.textAlign='left';ctx.font=FONT(FS.f2);ctx.fillStyle='#ddd3e5';ctx.fillText(TT('lives'),34,21);
  ctx.textAlign='right';ctx.font=FONT(FS.f4,800);ctx.fillStyle=life;
  ctx.fillText(S.lives,100,21,31);
  ctx.fillStyle='#463042';rr(ctx,14,38,86,5,2.5);ctx.fill();
  const hp=clamp(S.lives/DIFF[NIGHT].lives,0,1);
  if(hp>0){
    const bar=ctx.createLinearGradient(14,0,100,0);bar.addColorStop(0,'#dc496b');bar.addColorStop(1,life);
    ctx.fillStyle=bar;rr(ctx,14,38,Math.max(5,hp*86),5,2.5);ctx.fill();
    ctx.fillStyle='#42163080';for(let i=1;i<5;i++)ctx.fillRect(14+i*17.2,38,1,5);
  }
  // 夜波、ステージ。長い名前とデイリーの条件は中央の列に収める。
  const waveX=S.active?156:182;
  ctx.font=FONT(S.active?FS.f1:FS.f2);ctx.fillStyle='#dbcaef';ctx.fillText(TT('wave'),waveX,17,36);
  ctx.font=FONT(S.active?FS.f3:FS.f4,800);ctx.fillStyle='#fff3dc';ctx.textAlign='left';
  ctx.fillText(`${S.wave} / ${S.endless?'∞':maxWave()}`,waveX+8,17,S.active?58:82);
  if(S.active){
    ctx.textAlign='right';ctx.font=FONT(FS.f1);ctx.fillStyle='#ffe397';
    ctx.fillText(TT('left',S.queue.length+S.enemies.length),278,17,51);
  }
  const dm=dailyMut(),ep=endlessPhase();
  const stn=sn(STAGES[STAGE])+(NIGHT===2?TT('abyssDot'):NIGHT?TT('nightDot'):'')+(dm?'・'+TT('mut_'+dm):DAILY?TT('dailyDot'):'')+(ep?'・'+TT('eph_'+ep):'');
  ctx.textAlign='center';ctx.font=FONT(FS.f1,800);
  ctx.fillStyle=NIGHT===2?'#d9a8ff':NIGHT?'#ff9aaa':'#c9c1dc';
  ctx.fillText(stn,200,39,164);
  // 魔力・工房
  const mx=390,sc=1+S.manaBump*.18;
  ctx.save();ctx.translate(mx+(S.manaErr>0?Math.sin(S.manaErr*70)*5*S.manaErr:0),17);ctx.scale(sc,sc);
  ctx.textAlign='right';ctx.font=FONT(FS.f4,800);ctx.fillStyle=S.manaErr>0?'#ff6483':'#ffe7a5';
  const tx=String(Math.abs(S.mana-S.manaShow)<.5?Math.floor(S.mana):Math.round(S.manaShow));
  const tw=Math.min(62,ctx.measureText(tx).width);
  ctx.fillText(tx,0,0,62);ctx.translate(-tw-14,0);
  facet(ctx,0,0,9,10,'#efac46');facet(ctx,0,-2,8,7,'#ffdc7b');facet(ctx,-2,-3,3,5,'#fff7cf');
  ctx.restore();
  const nx=wsCost(S.ws+1);
  ctx.textAlign='right';ctx.fillStyle=nx&&S.mana>=nx?'#f3ce86':'#b9b0ce';
  ctx.fillText(TT('wsHud',S.ws,Math.min(6,S.ws+1)),395,39,105);
  ctx.restore();
}
// 主・王の体力：画面の上に専用の帯で出す（段階の境目に目盛り、減ったぶんは白く遅れて追いかける）
function drawBossBar(dt){ // 夜の王が2体いるときは帯を2本重ねて出す。戻り値は帯の本数
  const bs=S.enemies.filter(q=>q.type==='boss'&&!q.dead).slice(0,2);
  if(!bs.length){S.bossA=0;return 0}
  S.bossA=Math.min(1,S.bossA+dt*3);
  bs.forEach((e,i)=>drawBossBar1(e,dt,55+i*BOSS_BAR_GAP));return bs.length;
}
const BOSS_BAR_GAP=16;
function drawBossBar1(e,dt,y){
  const k=clamp(e.hp/e.max,0,1);e.lag=Math.max(k,(e.lag??1)-dt*.35);
  const T=performance.now()/1000,ph=e.phase||1,baseNm=e.final?kingName(sprKey(e)):TT('bossLord'),name=baseNm+(ph>1?(LANG==='ja'?'・':' · ')+TT(ph>2?'bossFury':'bossRage'):'');
  ctx.save();ctx.globalAlpha=S.bossA;ctx.translate(0,(1-S.bossA)*-8);
  ctx.font=FONT(FS.f1,800);ctx.textAlign='left';ctx.textBaseline='middle';const nw=ctx.measureText(name).width,x=20+nw+8,w=W-16-x,h=9;
  ctx.fillStyle=ph>2?'#ffd98a':ph>1?'#ffb070':'#ffd0d8';ctx.fillText(name,16,y+h/2+.5);
  ctx.fillStyle='#05040acc';rr(ctx,x-2,y-2,w+4,h+4,5);ctx.fill();ctx.strokeStyle=rgba('#ff3b6b',.55);ctx.lineWidth=1;ctx.stroke();
  ctx.fillStyle='#ffffffb0';ctx.fillRect(x,y,w*e.lag,h);
  const pu=ph>1?.5+.5*Math.sin(T*(ph>2?12:7)):0,g=ctx.createLinearGradient(x,0,x+w,0);
  if(ph>2){g.addColorStop(0,'#ff5a2a');g.addColorStop(1,'#ffd23c')}else if(ph>1){g.addColorStop(0,'#d0375a');g.addColorStop(1,'#ff7a3a')}else{g.addColorStop(0,'#8a1f3c');g.addColorStop(1,'#ff3b6b')}
  ctx.fillStyle=g;ctx.fillRect(x,y,w*k,h);
  if(pu){ctx.globalCompositeOperation='lighter';ctx.fillStyle=rgba('#ffe9a0',.18*pu);ctx.fillRect(x,y,w*k,h);ctx.globalCompositeOperation='source-over'}
  ctx.fillStyle='#ffffff30';ctx.fillRect(x,y,w*k,2);
  for(const q of(e.final?[BOSS_PH[1].at,BOSS_PH[2].at]:[BOSS_PH[1].at])){ctx.fillStyle=k>q?'#05040a':'#05040a66';ctx.fillRect(x+w*q-1,y-2,2,h+4);ctx.fillStyle='#ffe9a0';ctx.beginPath();ctx.moveTo(x+w*q-3,y-4);ctx.lineTo(x+w*q+3,y-4);ctx.lineTo(x+w*q,y);ctx.fill()}
  ctx.restore();
}
// 主が近づく警告：戦場のふちが赤く脈打ち、縞の帯が流れる
function drawWarn(){
  const k=1-S.warn/WARN_LEAD,a=k<.1?k/.1:k>.82?(1-k)/.18:1,T=performance.now()/1000,pu=.5+.5*Math.sin(T*11);
  let g=ctx.createRadialGradient(W/2,282,140,W/2,282,340);g.addColorStop(0,'rgba(255,42,74,0)');g.addColorStop(1,rgba('#ff2a4a',a*(.22+.2*pu)));ctx.fillStyle=g;ctx.fillRect(0,46,W,472);
  const y=150,h=46;ctx.globalAlpha=a;ctx.fillStyle='#14040a59';ctx.fillRect(0,y,W,h); // 帯は薄くして、下の塔や敵が透けて見えるように（2026-12-11）
  ctx.save();ctx.beginPath();ctx.rect(0,y,W,5);ctx.rect(0,y+h-5,W,5);ctx.clip();ctx.fillStyle='#ff3b6b';
  for(let x=-40+((T*40)%20);x<W+20;x+=20){ctx.beginPath();ctx.moveTo(x,y+h);ctx.lineTo(x+10,y+h);ctx.lineTo(x+10+h,y);ctx.lineTo(x+h,y);ctx.fill()}ctx.restore();
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=FONT(LANG==='ja'?23:19,800);ctx.fillStyle=rgba('#ffd0d8',.75+.25*pu);
  const txt=TT(S.warnFinal?'warnKing':'warnLord'),tw=ctx.measureText(txt).width;ctx.lineWidth=4;ctx.strokeStyle='#14040acc';ctx.strokeText(txt,W/2,y+h/2+1);ctx.fillText(txt,W/2,y+h/2+1);
  ctx.fillStyle='#ff3b6b';for(const sx of[-1,1]){const cx=W/2+sx*(tw/2+22),cy=y+h/2+1;ctx.beginPath();ctx.moveTo(cx,cy-9);ctx.lineTo(cx+9,cy+7);ctx.lineTo(cx-9,cy+7);ctx.closePath();ctx.fill();
    ctx.fillStyle='#14040a';ctx.fillRect(cx-1,cy-3.5,2,6);ctx.fillRect(cx-1,cy+3.5,2,2);ctx.fillStyle='#ff3b6b'}
  ctx.globalAlpha=1;
}
