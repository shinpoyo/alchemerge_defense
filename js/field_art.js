'use strict';
// 盤面の装飾。石畳と魔法陣は makeBg で一度だけ描き、光だけを動かす。
function facet(g,x,y,w,h,c){
  g.beginPath();g.moveTo(x,y-h);g.lineTo(x+w,y);g.lineTo(x,y+h);g.lineTo(x-w,y);g.closePath();
  g.fillStyle=c;g.fill();
}
function drawPaving(g,trace){
  g.save();
  // 交差する道も一続きの石畳にする。絵にある道の縁は残す。
  const tile=document.createElement('canvas');
  tile.width=144;tile.height=80;
  const t=tile.getContext('2d');t.scale(2,2);
  for(let row=0;row<2;row++)for(let col=-1;col<3;col++){
    const x=col*36+row*18,y=row*20;
    rr(t,x+.6,y+.6,35,19,2);
    t.fillStyle=(row+col)%2?'#9a90da26':'#7761b323';t.fill();
    t.strokeStyle='#08071466';t.lineWidth=.6;t.stroke();
    t.fillStyle='#cec2ff16';t.fillRect(x+3,y+1,29,.7);
    t.fillStyle='#09071642';t.fillRect(x+2,y+18,31,1);
  }
  const stone=g.createPattern(tile,'repeat');
  stone.setTransform(new DOMMatrix().scale(.5));
  const hue=STAGES[STAGE].aff?.c||'#b2a1f6';
  trace();g.lineWidth=45;g.strokeStyle=rgba(hue,.26);g.stroke();
  g.lineWidth=43;g.strokeStyle='#100d20ce';g.stroke();
  g.lineWidth=41;g.strokeStyle=stone;g.stroke();
  g.lineWidth=40;g.strokeStyle=rgba(hue,.054);g.stroke();
  g.setLineDash([1,14]);g.strokeStyle=rgba(hue,.36);g.lineWidth=1.7;g.stroke();
  g.restore();
}
// 地形に合わせて既存の粒子を使い分ける。戦闘時の光や文字より小さく、道と空き地に薄く散らす。
function ambientMote(){
  if(!FX||reducedMotion.matches||S.over||S.cleared&&!S.endless)return;
  const st=STAGES[STAGE],aff=st.aff,x=rnd(W),y=rnd(70,465);
  if(aff?.resist==='ice'){
    P(x,y,rnd(-12,2),rnd(10,22),2.2,rnd(1.1,2.4),'#aeeaff',{ty:'x',vr:1,drag:0});
  }else if(aff?.resist==='flame'){
    P(x,y,rnd(-10,10),-rnd(16,34),1.7,rnd(2,5),pick(['#ff7537','#ffc054']),{drag:0,tw:1});
  }else if(aff?.wet||aff?.resist==='poison'){
    P(x,y+22,rnd(-5,5),-rnd(7,18),2.8,rnd(1,3),aff.c||'#5dccef',{ty:'bubble',drag:0});
  }else if(st.theme==='meteor'){
    P(x,y,-32,56,.8,1.2,'#b5dfff',{ty:'s',drag:0});
  }else{
    const c=aff?.c||(st.theme==='swarm'?'#d2f798':pick(['#ffca72','#aa87ff']));
    P(x,y+22,rnd(-6,6),rnd(-14,-4),rnd(2,4),rnd(1.5,3.6),c,{drag:0,tw:1});
  }
}
function drawSlotBase(g,s){
  g.save();g.translate(s.x,s.y);
  if(s.field){
    const c=s.mod?MOD_COL[s.mod]:'#a28af9';
    const disc=g.createRadialGradient(0,0,1,0,0,29);
    disc.addColorStop(0,'#100e26f2');disc.addColorStop(.72,'#110e23df');disc.addColorStop(1,rgba(c,.23));
    const circle=r=>{g.beginPath();g.arc(0,0,r,0,TAU)};
    circle(28);g.fillStyle=disc;g.fill();
    g.strokeStyle='#080617';g.lineWidth=3;g.stroke();
    g.strokeStyle=rgba(c,s.mod?.96:.72);g.lineWidth=1.25;g.stroke();
    circle(23);g.lineWidth=.8;g.strokeStyle=rgba(c,.5);g.stroke();
    circle(25.5);g.setLineDash([1,5.67]);g.lineWidth=1.6;g.stroke();g.setLineDash([]);
    g.beginPath();g.moveTo(0,-18);g.lineTo(16,10);g.lineTo(-16,10);g.closePath();
    g.strokeStyle=rgba(c,s.mod?.82:.52);g.lineWidth=1.1;g.stroke();
    for(let i=0;i<4;i++){facet(g,0,-28,2.3,3.5,c);g.rotate(TAU/4)}
    facet(g,0,0,3.2,7,c);facet(g,0,0,6,1.6,c);
  }else if(s.path){
    facet(g,0,0,17,17,'#100c19e0');g.lineWidth=1.1;g.strokeStyle='#d5a458b3';g.stroke();
    for(let i=0;i<4;i++){facet(g,0,-16,1.7,2.8,'#efc477');g.rotate(TAU/4)}
    g.fillStyle='#e5c387';g.font=FONT(LANG==='ja'?11:7.6,800);g.textAlign='center';g.textBaseline='middle';g.fillText(TT('trapMark'),0,.5,24);
  }else{
    const h=LY.pitch-4;
    const gr=g.createLinearGradient(0,-h/2,0,h/2);gr.addColorStop(0,'#070716');gr.addColorStop(1,'#1c1733');
    rr(g,-32,-h/2,64,h,8);g.fillStyle=gr;g.fill();g.strokeStyle='#504368';g.lineWidth=1;g.stroke();
    facet(g,0,0,6,6,'#1d1931');g.strokeStyle='#584e6c';g.stroke();
    facet(g,0,0,2,2,'#7b6d91');
  }
  g.restore();
}
// 塔を置いたら陣の色を残し、名前は塔の★と重ならないように隠す。
function drawModLabels(held){
  ctx.save();ctx.font=FONT(10,800);ctx.textAlign='center';ctx.textBaseline='middle';
  for(const s of slots){
    if(!s.mod||s.item&&s.item!==held?.item)continue;
    rr(ctx,s.x-15,s.y+11,30,13,4);ctx.fillStyle='#0b0817';ctx.fill();
    ctx.fillStyle=MOD_COL[s.mod];ctx.fillText(TT('mod_'+s.mod),s.x,s.y+18);
  }
  ctx.restore();
}
// 入口の裂け目。進行方向を向いた光が準備中だけ道をたどる。
function drawGate(P,T,color){
  const [x,y]=P.pts[0],pulse=.5+.5*Math.sin(T*3.2);
  ctx.save();ctx.translate(clamp(x,6,W-6),Math.max(y,63));
  if(y<0)ctx.rotate(TAU/4);else if(x>W)ctx.scale(-1,1);
  ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.45+pulse*.28;
  ctx.drawImage(glow(color),-35,-42,80,84);
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  ctx.fillStyle='#0c041f';ctx.strokeStyle=color;ctx.lineWidth=2;
  ctx.beginPath();ctx.ellipse(0,0,8+pulse*2,23,0,0,TAU);ctx.fill();ctx.stroke();
  ctx.globalCompositeOperation='lighter';
  for(let i=0;i<3;i++){
    const a=T*1.8+i*TAU/3;
    ctx.strokeStyle=rgba(color,.85);ctx.lineWidth=1.6;ctx.beginPath();
    ctx.ellipse(1,0,13,26,0,a,a+1.4);ctx.stroke();
    facet(ctx,3+Math.cos(a)*13,Math.sin(a)*26,1.6,3,'#eddfff');
  }
  ctx.restore();
  if(S.active||S.over||S.cleared)return;
  ctx.save();ctx.strokeStyle='#d9c8ff';ctx.lineJoin='round';ctx.lineWidth=1.6;
  for(let d=(T*46+82)%178;d<P.len-34;d+=178){
    const [px,py]=pathPoint(P,d);
    if(px<26||px>W-26||py<78||STAGES[STAGE].traps.some(([tx,ty])=>(px-tx)**2+(py-ty)**2<24**2))continue;
    const [nx,ny]=pathPoint(P,d+1);
    ctx.save();ctx.translate(px,py);ctx.rotate(Math.atan2(ny-py,nx-px));
    for(let i=0;i<2;i++){
      ctx.globalAlpha=(i?.22:.52)*Math.min(1,(P.len-34-d)/15);
      ctx.beginPath();ctx.moveTo(-3,-4);ctx.lineTo(1,0);ctx.lineTo(-3,4);ctx.stroke();ctx.translate(-6,0);
    }
    ctx.restore();
  }
  ctx.restore();
}
// 灯。台座の上に浮く結晶と、被弾時だけ広がる輪。
function drawLight(T,dt){
  const hit=S.coreHit,c=hit>0?'#ff4e68':'#ffbd4c',p=.5+.5*Math.sin(T*3);
  S.coreHit=Math.max(0,hit-dt*2.5);
  ctx.save();ctx.translate(CORE.x,CORE.y);
  ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.55+.23*p;
  ctx.drawImage(glow(c),-42,-44,84,84);
  if(hit>0){ctx.strokeStyle=rgba(c,hit);ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,20+26*(1-hit),0,TAU);ctx.stroke()}
  ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
  ctx.fillStyle='#151026';ctx.strokeStyle=c;ctx.lineWidth=1.2;
  ctx.beginPath();ctx.ellipse(0,16,16,5,0,0,TAU);ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.ellipse(0,16,9,2.5,0,0,TAU);ctx.stroke();
  ctx.translate(0,-3+Math.sin(T*2)*1.6);
  for(const sign of [-1,1]){
    ctx.save();ctx.scale(sign,1);
    ctx.beginPath();ctx.moveTo(9,5);ctx.lineTo(19,-8);ctx.lineTo(15,5);ctx.lineTo(6,13);ctx.closePath();
    ctx.fillStyle='#573022';ctx.fill();ctx.stroke();ctx.restore();
  }
  facet(ctx,0,0,12,19,'#36182a');ctx.strokeStyle='#ffe6a1';ctx.stroke();
  facet(ctx,0,0,9,15,c);
  ctx.fillStyle='#fff6c8';ctx.beginPath();ctx.moveTo(0,-15);ctx.lineTo(-9,0);ctx.lineTo(0,5);ctx.fill();
  ctx.fillStyle='#ba5436';ctx.beginPath();ctx.moveTo(9,0);ctx.lineTo(0,15);ctx.lineTo(0,5);ctx.fill();
  facet(ctx,0,0,4.5,9,'#fffbe2');
  ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.5+p*.45;
  facet(ctx,0,-16,2,10,'#fff6b7');facet(ctx,0,-16,9,1,'#fff6b7');
  ctx.restore();
}
