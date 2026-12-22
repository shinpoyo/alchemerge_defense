'use strict';
// 作業台の下の帯（2026-11-29。作業台を1列6マスにして空いた段）。場面で出し分ける：
//  元素を選んでいる・運んでいる間 → 早見（名前・説明・威力・射程）
//  戦う前 → 次の波に来る影　／　戦闘中 → 波の進み（残り・灯に近い影・この波の魔力）
//  右端のボタンで「月の恵み」「重ねられる組み合わせ」に切りかえ（もう一度押すと戻る）
// （index.html から読みこむ。読みこむ順番に意味があるので、index.html の並びを変えないこと）
const BAND={x:5,y:0,w:W-10,h:64};
let BAND_HIT=[]; // 帯の中で押せる所 {x,y,w,h,act}
addLang({
  bandDmg:['威力','Power'],bandRange:['射程','Range'],bandNear:['灯に近い影 {0}','{0} near the light'],bandGain:['この波','This wave'],
  bandMoon:['月の恵み','Moon gifts'],bandHint:['重ねられる','Can merge'],bandPairN:['{0} 組','{0} pairs'],bandNoHint:['いま重ねられる組み合わせはない','Nothing to merge right now'],
  bandBtnMoon:['月','Moon'],bandBtnHint:['錬成','Mix'],bandKill:['倒した {0}','{0} defeated'],
});
function bandPanel(edge){
  const g=ctx.createLinearGradient(0,BAND.y,0,BAND.y+BAND.h);g.addColorStop(0,'#241e3d');g.addColorStop(1,'#100e21');
  ctx.fillStyle=g;rr(ctx,BAND.x,BAND.y,BAND.w,BAND.h,7);ctx.fill();ctx.strokeStyle=edge||'#483c63';ctx.lineWidth=1;ctx.stroke();
}
function bandText(t,x,y,sz,col,al,mw,wt){ctx.font=FONT(sz,wt||800);ctx.fillStyle=col;ctx.textAlign=al||'left';ctx.textBaseline='middle';ctx.fillText(t,x,y,mw)}
function bandOrb(id,x,y,sz){const s=sz*1.45;ctx.drawImage(orb(id),x-s/2,y-s/2,s,s)} // 元素の玉（絵の余白ぶん大きめに描く）
function bandFoe(type,x,y,box,w){ // 影の絵を box の中に収めて描く
  let key=type;
  if(type==='boss'&&isKingWave(w)){const k=STAGES[STAGE].king;key=typeof k==='string'?k:k?Object.values(k)[0]:'boss';if(!SPR[key])key='boss'}
  const S0=SPR[key];
  const gl=ctx.createRadialGradient(x,y,0,x,y,box*.66);gl.addColorStop(0,'#b59fffad');gl.addColorStop(1,'#aa8cff00');ctx.fillStyle=gl;ctx.fillRect(x-box,y-box,box*2,box*2);
  if(!S0){ctx.fillStyle='#3a2a6a';ctx.beginPath();ctx.arc(x,y,box*.3,0,TAU);ctx.fill();return}
  const L=type==='armored'?sprFam(S0,armorFam(w)):S0,sc=box/Math.max(S0.w,S0.h),dw=S0.w*sc,dh=S0.h*sc;
  ctx.drawImage(L.body,x-dw/2,y-dh/2,dw,dh);ctx.save();ctx.globalCompositeOperation='lighter';ctx.drawImage(L.glow,x-dw/2,y-dh/2,dw,dh);ctx.restore();
}
function bandPairs(){ // 盤面・作業台の元素どうしで、いま重ねられる組み合わせ（作業台どうしを先に、★の高い順）
  const oc=slots.filter(s=>s.item&&s.item.hide<=0&&!s.item.held),best={};
  for(let i=0;i<oc.length;i++)for(let j=i+1;j<oc.length;j++){
    const a=oc[i],b=oc[j],r=tryCombine(a.item,b.item);if(r.fail)continue;
    const k=[a.item.id,b.item.id].sort().join('+'),sc=(a.bench&&b.bench?100:a.bench||b.bench?50:0)+ITEMS[r.id].t;
    if(!best[k]||best[k].sc<sc)best[k]={a,b,res:r.id,sc}; // 同じ組が盤面と作業台の両方で作れるときは、作業台のほうを出す
  }
  return Object.values(best).sort((x,y)=>y.sc-x.sc);
}
const PAIR_N=3; // 一度に並べる組の数。それより多いときは、左の札で次の組へめくる
function bandSeat(s,x,y,k){ // 元素がいまある場所を、マスの形で囲んで示す（作業台＝四角、魔法陣＝丸、罠マス＝ひし形）
  ctx.lineWidth=1.3;ctx.strokeStyle=s.bench?'#8d7fb0':s.path?'#efc477':'#a28af9';ctx.fillStyle=s.bench?'#1c1733':s.path?'#2a1f12':'#1a1440';
  if(s.bench)rr(ctx,x-k,y-k,k*2,k*2,4);else if(s.path){const q=k*1.25;ctx.beginPath();ctx.moveTo(x,y-q);ctx.lineTo(x+q,y);ctx.lineTo(x,y+q);ctx.lineTo(x-q,y);ctx.closePath()}else{ctx.beginPath();ctx.arc(x,y,k*1.08,0,TAU)}
  ctx.fill();ctx.stroke();
}
// 戦闘中の★6の初発見は帯に出す。一度きりなので、出ている間（2.6 秒。画面を押すと早く消える）は、早見や右端のボタンで選んだ表示より先に見せる
const bandFound=()=>S.active&&S.banner&&ITEMS[S.banner.id].t===6;
function drawBand(T,inf,rs,bw=BAND.w){
  BAND_HIT=[];HAND=tipNow=null;const{x:bx,y:by,h:bh}=BAND,cy=by+bh/2;
  if(S.over||(S.cleared&&!S.endless)){bandPanel();return}
  if(inf){ // ① 早見
    const d=ITEMS[inf.id];bandPanel(rgba(d.c,.55));
    const oz=Math.min(40,bh*.56);bandOrb(inf.id,bx+12+oz/2,cy,oz);
    const tx=bx+16+oz,hasNum=d.dmg>0,cw=hasNum?76:0,mw=bw-(tx-bx)-cw-10;
    bandText(`${nm(d)} ${'★'.repeat(d.t)}`,tx,by+bh*.24,FS.f2,d.c,'left',mw);
    bandText(ds(d),tx,cy+1,FS.f1*.95,'#d9d2ee','left',mw,600);
    const hasStat=inf.dmg>0,ms=rs&&rs.field&&rs.mod;
    bandText(hasStat?TT('towerStat',fmtD(inf.dmg),inf.kills||0)+(ms?' · '+TT('modD_'+rs.mod):''):ms?TT('modD_'+rs.mod):TT('lpTip'),tx,by+bh*.78,FS.f1*.85,hasStat?'#ffe9a0':ms?MOD_COL[rs.mod]:'#8d86a3','left',mw);
    if(hasNum){const cx=bx+bw-cw-4,ch=(bh-16)/2;
      [[TT('bandDmg'),fmtD(d.dmg)],[TT('bandRange'),d.range?Math.round(d.range)+'':'-']].forEach(([k,v],i)=>{const y=by+6+i*(ch+4);
        ctx.fillStyle='#0b0918';rr(ctx,cx,y,cw,ch,8);ctx.fill();ctx.strokeStyle='#2c2650';ctx.lineWidth=1;ctx.stroke();
        bandText(k,cx+7,y+ch/2,FS.f1*.78,'#8d86a3','left',30,700);bandText(v,cx+cw-7,y+ch/2,FS.f2,'#fff3cf','right',40)})}
    return;
  }
  // 右端の切りかえボタン（月の恵みは取った札があるときだけ）
  const hasMoon=moonGot().length>0,btns=[['hint',TT('bandBtnHint')]].concat(hasMoon?[['moon',TT('bandBtnMoon')]]:[]),btW=48,rx=bx+bw-btW-6;
  bandPanel(S.bandTab==='moon'?'#6a5a30':S.bandTab==='hint'?'#8a7440':null);
  const bH=(bh-12-(btns.length-1)*4)/btns.length;
  btns.forEach(([k,lab],i)=>{const y=by+6+i*(bH+4),on=S.bandTab===k;
    ctx.fillStyle=on?'#473319':'#30264a';rr(ctx,rx,y,btW,bH,6);ctx.fill();ctx.strokeStyle=on?'#e8c36a':'#6e5d91';ctx.lineWidth=1.2;ctx.stroke();
    bandText(lab,rx+btW/2,y+bH/2+.5,FS.f1,on?'#ffe9a0':'#eee8ff','center',btW-6);
    BAND_HIT.push({x:rx-2,y:y-2,w:btW+4,h:bH+4,act:()=>{sfx.ui();S.bandTab=S.bandTab===k?null:k;S.bandI=k==='hint'?0:null;if(k==='hint')tipDone('mix')}})});
  const L=bx+10,R=rx-8;
  if(bandFound()){RankSix.discoveryBand(S.banner,L,R);return}
  if(S.bandTab==='moon'&&hasMoon){ // ③ 月の恵み（押すと説明）
    const got=moonGot(),i0=S.bandI;
    if(i0!=null&&got[i0]){const k=got[i0];moonIconAt(k,L+20,cy,30);
      bandText(moonName(k),L+44,by+bh*.3,FS.f1,moonColor(k),'left',R-L-44);bandText(moonDesc(k),L+44,by+bh*.66,FS.f1*.85,'#d9d2ee','left',R-L-44,600);
      BAND_HIT.push({x:bx,y:by,w:rx-bx,h:bh,act:()=>{sfx.ui();S.bandI=null}});return}
    bandText(TT('bandMoon'),L,cy,FS.f1*.85,'#e8c36a','left',44);
    const x0=L+50,cw=Math.min(110,(R-x0)/got.length);
    got.forEach((k,i)=>{const x=x0+i*cw;moonIconAt(k,x+cw/2,by+bh*.38,Math.min(28,bh*.4));bandText(moonName(k),x+cw/2,by+bh*.82,FS.f1*.72,'#fff3cf','center',cw-4,700);
      BAND_HIT.push({x,y:by,w:cw,h:bh,act:()=>{sfx.ui();S.bandI=i}})});
    return;
  }
  if(S.bandTab==='hint'){ // ④ 重ねられる組み合わせ（押した組の元素を光らせる）
    const P=bandPairs();
    if(!P.length){bandText(TT('bandNoHint'),(L+R)/2,cy,FS.f1,'#8d86a3','center',R-L);return}
    const lw=54,x0=L+lw+4,cw=Math.min(122,(R-x0)/Math.min(P.length,PAIR_N)),sel0=clamp(S.bandI||0,0,P.length-1),oz=Math.min(24,bh*.36);
    const pg=Math.floor(sel0/PAIR_N),pages=Math.ceil(P.length/PAIR_N);
    bandText(TT('bandHint'),L+lw/2-2,by+bh*(pages>1?.24:.36),FS.f1*.8,'#b7abce','center',lw);
    if(pages>1){ // めくる札（押せる広さは帯の高さいっぱい）
      const y=by+bh*.42,h=bh*.46;
      ctx.fillStyle='#30264a';rr(ctx,L-2,y,lw,h,6);ctx.fill();ctx.strokeStyle='#6e5d91';ctx.lineWidth=1.2;ctx.stroke();
      bandText(`${pg+1}/${pages} ›`,L+lw/2-2,y+h/2+.5,FS.f1,'#ffe9a0','center',lw-8);
      BAND_HIT.push({x:bx,y:by,w:x0-bx,h:bh,act:()=>{sfx.ui();S.bandI=(pg+1)%pages*PAIR_N}});
    }else bandText(TT('bandPairN',P.length),L+lw/2-2,by+bh*.66,FS.f1,'#ffe9a0','center',lw);
    P.slice(pg*PAIR_N,(pg+1)*PAIR_N).forEach((p,j)=>{const i=pg*PAIR_N+j,x=x0+j*cw,on=i===sel0;
      ctx.fillStyle=on?'#2a2010':'#0b0918';rr(ctx,x+2,by+7,cw-4,bh-14,10);ctx.fill();ctx.strokeStyle=on?'#e8c36a':'#2c2650';ctx.lineWidth=1.2;ctx.stroke();
      const u=(cw-4)/6.2,k=Math.min(oz*.58,u*.8);bandSeat(p.a,x+2+u,cy,k);bandOrb(p.a.item.id,x+2+u,cy,k*1.72);bandText('+',x+2+u*2.05,cy,FS.f1*.8,'#c9bff0','center');bandSeat(p.b,x+2+u*3.1,cy,k);bandOrb(p.b.item.id,x+2+u*3.1,cy,k*1.72);bandText('→',x+2+u*4.15,cy,FS.f1*.8,'#c9bff0','center');
      if(disc.has(p.res))bandOrb(p.res,x+2+u*5.2,cy,oz*1.1);else{ctx.strokeStyle='#5a5080';ctx.setLineDash([3,3]);ctx.beginPath();ctx.arc(x+2+u*5.2,cy,oz*.42,0,TAU);ctx.stroke();ctx.setLineDash([]);bandText('?',x+2+u*5.2,cy+1,FS.f2,'#8d86a3','center')} // まだ見つけていない元素は伏せる
      BAND_HIT.push({x,y:by,w:cw,h:bh,act:()=>{sfx.ui();S.bandI=i}})});
    const p=P[sel0],pu=.5+.5*Math.sin(T*6); // 選んだ組の元素を光らせる
    if(p)for(const s of[p.a,p.b]){ctx.save();ctx.strokeStyle=rgba('#ffe9a0',.55+pu*.45);ctx.lineWidth=2.5;ctx.shadowColor='#ffe9a0';ctx.shadowBlur=10;
      if(s.bench){const ch=LY.pitch-6;rr(ctx,s.x-31,s.y-ch/2,62,ch,12)}else{ctx.beginPath();ctx.arc(s.x,s.y,31,0,TAU)}ctx.stroke();ctx.restore()}
    if(p&&!S.active&&!(p.a.bench&&p.b.bench)&&!drag){const[f,t]=fits(p.res,p.b)&&(p.a.bench||!fits(p.res,p.a))?[p.a,p.b]:[p.b,p.a];handGuide(f,t,T)} // 盤上の元素もそのまま運んで重ねられることを、指の動きで見せる
    return;
  }
  const step=tutorialStep();
  if(!S.active){ // ② 次の波に来る影
    const nw=S.wave+1;
    if(S._pvW!==nw||S._pvS!==STAGE||S._pvL!==LANG){S._pv=wavePreview(nw);S._pvW=nw;S._pvS=STAGE;S._pvL=LANG;S._pvT=[...new Set(buildWave(nw).map(e=>e.type))].sort((a,b)=>FOE_ORDER.indexOf(a)-FOE_ORDER.indexOf(b))}
    if(step){drawTutorial(step,L,R,T);return}
    bandText(TT('pvNext'),L,by+bh*.2,FS.f1*.9,'#b7abce','left',70);bandText(TT('waveN',nw),L,by+bh*.5,FS.f2,'#fff3cf','left',70);bandText(TT('pvFoes',S._pv.total),L,by+bh*.8,FS.f1*.9,'#d2cce3','left',70,700);
    // 敵が多い波では、全員の名前を横一列に押し込めず上下二段で見せる。
    const ty=S._pvT,x0=L+74,dense=ty.length>6,cols=dense?Math.ceil(ty.length/2):ty.length;
    const cw=Math.min(dense?74:62,(R-x0)/cols),box=dense?Math.min(25,bh*.39):Math.min(cw-4,bh*.62);
    ty.forEach((t,i)=>{
      const x=x0+i%cols*cw,boss=t==='boss',color=boss?'#ff9ab0':t==='armored'?ELEM[armorFam(nw)].c:'#e0d7f7';
      const nmT=boss?TT(isKingWave(nw)?'bossKing':'bossLord'):t==='armored'?TT('pvArm',TT('f_'+armorFam(nw))):TT('fT_'+t);
      if(dense){
        const y=by+bh*(i<cols?.27:.73);
        bandFoe(t,x+box/2,y,box,nw);
        bandText(nmT,x+box+2,y,FS.f1*.8,color,'left',cw-box-4,700);
      }else{
        if(boss){ctx.strokeStyle=rgba('#ff6a88',.8);ctx.lineWidth=1.2;rr(ctx,x+2,by+5,cw-4,bh-10,9);ctx.stroke()}
        bandFoe(t,x+cw/2,by+bh*.42,box,nw);
        bandText(nmT,x+cw/2,by+bh-10,FS.f1*.8,color,'center',cw-3,700);
      }
    });
    return;
  }
  // ⑤ 波の進み
  const rem=S.queue.length+S.enemies.filter(e=>!e.dead).length,kill=S.wKill||0,near=S.enemies.filter(e=>!e.dead&&e.P&&e.d/e.P.len>.75).length;
  if(step&&!near){drawTutorial(step,L,R,T);return}
  bandText(TT('waveN',S.wave),L,by+bh*.32,FS.f2,'#fff3cf','left',80);bandText(TT('left',rem),L,by+bh*.7,FS.f1*.9,'#ffd2dc','left',80);
  const gx=L+88,gw=R-gx-70,gy=cy-7;
  ctx.fillStyle='#0b0918';rr(ctx,gx,gy,gw,14,7);ctx.fill();
  const k=kill+rem>0?kill/(kill+rem):0;if(k>0){const g=ctx.createLinearGradient(gx,0,gx+gw,0);g.addColorStop(0,'#8b5cf6');g.addColorStop(1,'#e05ad8');ctx.fillStyle=g;rr(ctx,gx,gy,Math.max(14,gw*k),14,7);ctx.fill()}
  bandText(TT('bandKill',kill),gx,gy-10,FS.f1*.78,'#c9bff0','left',gw,700);
  if(near)bandText(TT('bandNear',near),gx+gw,gy+25,FS.f1*.78,'#ff9ab0','right',gw,700);
  bandText(TT('bandGain'),R-32,by+bh*.32,FS.f1*.75,'#8d86a3','center',64,700);bandText('◆+'+(S.wGain||0),R-32,by+bh*.64,FS.f2,'#e8c36a','center',68);
}
function moonIconAt(k,x,y,sz){
  const b=moonBase(k);
  if(MOON_PHASE[b]){const c=moonColor(k),g=ctx.createRadialGradient(x,y,0,x,y,sz*.5);g.addColorStop(0,c);g.addColorStop(.7,rgba(c,.6));g.addColorStop(1,rgba(c,0));ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,sz*.5,0,TAU);ctx.fill();return}
  const id=b==='kago'?(ELEM[k.slice(5)]?ELEM[k.slice(5)].icon:k.slice(5)):MOON_ICON[b];
  if(ITEMS[id])bandOrb(id,x,y,sz);else{ctx.fillStyle=moonColor(k);ctx.beginPath();ctx.arc(x,y,sz*.35,0,TAU);ctx.fill()}
}
function bandTap(p){ // 帯を押したとき。帯の中なら true
  if(!(p.x>=BAND.x&&p.x<=BAND.x+BAND.w&&p.y>=BAND.y&&p.y<=BAND.y+BAND.h))return false;
  const h=BAND_HIT.find(r=>p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h);if(h)h.act();
  return true;
}
