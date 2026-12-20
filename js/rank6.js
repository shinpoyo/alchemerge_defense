'use strict';
// ★6の星飾り・錬成・固有攻撃。時刻は表示用のみで、命中判定には使わない。
const RankSix=(()=>{
  const gold='#ffda83',ivory='#fff9db',violet='#a281ff',step=TAU/6;
  const ease=k=>1-(1-k)**3;
  const polar=(a,r)=>[Math.cos(a)*r,Math.sin(a)*r];
  function stroke(c,w){
    ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke();
  }
  function arc(r,c,w=1,a=0,b=TAU){
    ctx.beginPath();ctx.arc(0,0,r,a,b);stroke(c,w);
  }
  function light(x,y,r,c,a=1){
    const old=ctx.globalAlpha;ctx.globalAlpha*=a;
    ctx.drawImage(glow(c),x-r,y-r,r*2,r*2);ctx.globalAlpha=old;
  }
  function glint(x,y,r,c=ivory){
    facet(ctx,x,y,r,r*.16,c);facet(ctx,x,y,r*.17,r*1.23,c);
  }
  function polygon(n,r,angle=0,inner=r){
    ctx.beginPath();
    for(let i=0;i<n;i++)ctx.lineTo(...polar(angle+TAU*i/n,i%2?inner:r));
    ctx.closePath();
  }
  function clipField(){
    ctx.beginPath();ctx.rect(0,53,W,FIELD_H-53);ctx.clip();
  }
  // 羽軸の片側に長い切り込みを入れ、左右で異なる色の翼にも使う。
  function wing(side,size,c,edge,lift){
    ctx.save();ctx.scale(side*size/100,size/100);ctx.rotate(lift);
    for(let i=5;i>=0;i--){
      const tip=100-i*8,y=-44+i*14,root=-10+i*6;
      ctx.beginPath();ctx.moveTo(23,root);
      ctx.bezierCurveTo(46,root-6,tip-21,y+18,tip,y);
      ctx.quadraticCurveTo(tip-9,y+25,23,root+9);ctx.closePath();
      ctx.fillStyle=c;ctx.fill();stroke(edge,1);
      ctx.beginPath();ctx.moveTo(34,root+4);ctx.quadraticCurveTo(tip-22,y+19,tip-7,y+8);
      stroke(rgba(edge,.48),.6);
    }
    ctx.restore();
  }

  function halo(x,y,d,t,kick=0){
    // 照射中の反動は .35。発射の瞬間だけ六つの飾りが光る。
    const flash=reducedMotion.matches?0:clamp((kick-.35)/.65,0,1);
    ctx.save();ctx.translate(x,y);
    light(0,0,52,d.c,.34+flash*.36);
    ctx.rotate(t*.38);
    arc(33,rgba(d.c,.35));
    for(let i=0;i<6;i++){
      ctx.rotate(step);
      arc(31,gold,1.2,.1,step-.1);
      facet(ctx,32,0,5,3,'#6c431e');facet(ctx,32,0,4,2,ivory);
      if(i%2===0)light(32,0,9,gold,.72);
      if(flash>0)glint(32+flash*6,0,flash*9);
    }
    ctx.restore();
  }
  function forge(x,y,d){
    FXP({ty:'sixForge',x,y,c:d.c,dur:.86});
  }
  FXD.sixForge=(f,k)=>{
    if(f.y<FIELD_H)clipField();
    else{ctx.beginPath();ctx.rect(0,FIELD_H,W,LY.panelH);ctx.clip()}
    const still=reducedMotion.matches,p=still?.55:ease(k),r=28+(f.y<FIELD_H?53:25)*p;
    ctx.translate(f.x,f.y);ctx.globalAlpha*=Math.min(1,(1-k)*1.8);
    light(0,0,72,f.c,.45);ctx.rotate(p*.7);
    polygon(6,r);stroke(rgba(gold,.5),1);arc(r*.9,rgba(f.c,.7),1.4);
    for(let i=0;i<6;i++){
      ctx.rotate(step);
      facet(ctx,r*.75,0,r*.34,2.6,gold);
      light(r,0,17,f.c);glint(r,0,9);
      facet(ctx,r*.72,14,3,1.5,ivory);
    }
  };
  function stars(x,y,r,t){
    for(let i=0;i<6;i++){
      const age=t-.08-.092*i,lit=age>=0;
      const pop=lit?Math.max(0,1-age/.24)**2:0;
      ctx.save();ctx.translate(x+(i-2.5)*r*2.55,y);
      if(lit)light(0,0,r*(1.8+pop),gold,.34+pop*.5);
      const size=r*(1+.47*pop);
      polygon(10,size,-TAU/4,size*.46);
      if(lit){
        const g=ctx.createLinearGradient(0,-size,0,size);
        g.addColorStop(0,'#ffffff');g.addColorStop(.45,'#ffe88c');
        g.addColorStop(.51,'#ffb638');g.addColorStop(1,'#e78027');ctx.fillStyle=g;
      }else ctx.fillStyle='#483455';
      ctx.fill();stroke(lit?ivory:'#a88a6d',.8);
      if(pop>0)glint(0,0,r*pop*1.6);
      ctx.restore();
    }
  }
  function plaque(h){
    const g=ctx.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#221535f7');g.addColorStop(.6,'#100e24fa');g.addColorStop(1,'#201327fa');
    ctx.beginPath();
    for(const [x,y] of [[-188,0],[188,0],[205,17],[205,h-17],[188,h],[-188,h],[-205,h-17],[-205,17]])ctx.lineTo(x,y);
    ctx.closePath();ctx.fillStyle=g;ctx.fill();stroke('#704422',4);stroke(gold,1.2);
    for(const y of [0,h]){
      drawRule(0,y,192,ivory);facet(ctx,0,y,11,5,gold);facet(ctx,0,y,6,3,ivory);
      for(const side of [-1,1]){
        ctx.save();ctx.translate(side*198,y);ctx.scale(-side,y?-1:1);
        ctx.beginPath();ctx.moveTo(0,55);ctx.lineTo(0,21);ctx.lineTo(14,7);ctx.lineTo(58,7);stroke('#be9557',1);
        facet(ctx,5,12,4,6,gold);facet(ctx,19,7,3,2,ivory);
        ctx.restore();
      }
    }
  }
  function crest(d,x,y,time,scale=1){
    ctx.save();ctx.translate(x,y);
    ctx.scale(scale,scale);
    light(0,0,scale<1?103:122,d.c,.46);
    if(scale===1){
      for(const side of [-1,1])wing(side,170,'#8f502955',gold,Math.sin(time*2)*.032);
      // 以降の星の位置は固定の式で決め、フレームごとにちらつかせない。
      for(let i=0;i<38;i++){
        const a=i*2.4,r=82+Math.sin(i)*17;
        glint(Math.cos(a)*r*1.8,Math.sin(a)*r*.78,1.9+Math.sin(i+time*3),i%2?ivory:d.c);
      }
    }
    ctx.save();ctx.rotate(time*.28);
    polygon(12,83,0,58);stroke(rgba(gold,.62),1);
    arc(68,gold);arc(64,rgba(ivory,.65));arc(57,d.c);
    for(let i=0;i<36;i++){
      ctx.rotate(TAU/36);
      facet(ctx,66,0,i%6?3:11,i%6?1:4,i%6?gold:ivory);
      if(i%6===0)glint(82,0,7);
    }
    ctx.restore();
    ctx.drawImage(orb(d.id),-83,-83,166,166);ctx.restore();
  }
  // 戦闘中は作業台の下に収め、道・敵・ボスのゲージには重ねない。
  function discoveryBand(b,left,right){
    const d=ITEMS[b.id],t=reducedMotion.matches?1:b.t,{y,h}=BAND;
    const x=left+h+5,w=right-x;
    ctx.save();ctx.globalAlpha*=Math.min(1,b.t/.12,(b.dur-b.t)/.24);
    crest(d,left+h*.5,y+h*.5,t,h/180);
    stars(right-56,y+h*.24,6.6,t);
    bandText(nm(d),x,y+h*.23,18,ivory,'left',w-120);
    bandText(ds(d),x,y+h*.55,13,'#f5eaff','left',w,700);
    bandText(TT('buyNext',itemValue(d)),x,y+h*.82,12,gold,'left',w);
    ctx.restore();
  }
  function discovery(b){
    const d=ITEMS[b.id],t=reducedMotion.matches?1:b.t,w=378;
    ctx.save();ctx.translate(W/2,101);ctx.globalAlpha*=Math.min(1,b.t/.14,(b.dur-b.t)/.32);
    ctx.textAlign='center';ctx.textBaseline='middle';
    plaque(352);crest(d,0,126,t);
    ctx.font=FONT(17,800);ctx.fillStyle=gold;ctx.fillText(TT('newFound'),0,25);
    drawRule(0,303,172,gold);
    stars(0,218,11,t);
    ctx.font=FONT(31,800);ctx.fillStyle=ivory;ctx.fillText(nm(d),0,251,w);
    ctx.font=FONT(15);ctx.fillStyle='#f5eaff';
    const desc=ds(d);
    if(ctx.measureText(desc).width>w){
      let cut=Math.floor(desc.length/2);
      if(LANG==='en'){const space=desc.indexOf(' ',cut-5);if(space>0)cut=space}
      ctx.fillText(desc.slice(0,cut),0,275,w);ctx.fillText(desc.slice(cut).trim(),0,292,w);
    }else ctx.fillText(desc,0,282,w);
    ctx.font=FONT(14);ctx.fillStyle=gold;
    ctx.fillText(TT('buyNext',itemValue(d)),0,324,w);
    ctx.restore();
  }

  // 広域攻撃を敵・塔より先に描く。短時間の連射は同じ発射点の波動を更新する。
  function cast(d,x,y,r,pts,a=0){
    if(!FX)return;
    const minor=d.kind==='ward',pulse=d.kind==='pulse';
    const dur=minor?.52:pts?.39:d.kind==='pierce'?.52:pulse?.86:d.kind==='relic'?1:.58;
    let count=0;
    for(let i=fx.length-1;i>=0;i--){
      const f=fx[i];
      if(f.ty!=='sixCast'||f.minor!==minor)continue;
      if((pulse&&f.id===d.id&&f.x===x&&f.y===y)||++count>=10)fx.splice(i,1);
    }
    FXP({ty:'sixCast',id:d.id,x,y,r,pts,a,dur,minor});
  }
  function field(){
    let large=0,active=false;
    for(const f of fx)if(f.ty==='sixCast'){active=true;if(!f.minor)large++}
    if(!active)return;
    ctx.save();clipField();ctx.lineJoin='round';ctx.lineCap='round';
    for(const f of fx){
      if(f.ty!=='sixCast')continue;
      const k=Math.min(1,f.t/f.dur),still=reducedMotion.matches;
      const t=still?.38:k,p=ease(t);
      ctx.save();ctx.translate(f.x,f.y);
      ctx.globalAlpha*=Math.min(1,(1-k)*1.9)*(f.minor?1:1/Math.sqrt(Math.max(1,large*.7)));
      if(f.pts)chain(f,t);
      else spells[f.id](f.r,p,t,f.a);
      ctx.restore();
    }
    ctx.restore();
  }

  function clock(r,p,t){
    const red='#ff5876',brass='#ffe5aa',radius=r*(.75+.25*p);
    ctx.beginPath();ctx.arc(0,0,radius,0,TAU);ctx.fillStyle='#380b25a1';ctx.fill();
    arc(radius,red,2);arc(radius-5,brass);arc(radius-32,'#fcb282');arc(radius-37,red);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=FONT(15,800);
    const numbers=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
    ctx.save();
    for(let i=0;i<60;i++){
      ctx.fillStyle=brass;ctx.fillRect(-.8,6-radius,1.6,i%5?4:7);
      if(i%5===0)ctx.fillText(numbers[i/5],0,21-radius);
      ctx.rotate(TAU/60);
    }
    ctx.restore();
    for(const [a,len] of [[-p*TAU*1.3,radius-31],[-p*3+2,radius*.52]]){
      ctx.save();ctx.rotate(a);facet(ctx,0,-len*.5,8,len*.55,red);
      facet(ctx,0,-len*.5,3,len*.52,ivory);glint(0,-len,12);ctx.restore();
    }
    ctx.rotate(-t*2);
    polygon(12,radius*.58,0,radius*.34);stroke('#ff87818c',1.4);
    for(let i=0;i<6;i++){ctx.rotate(step);facet(ctx,radius*.58,0,9,3,brass)}
  }
  function nova(r,p,t){
    const size=r*p;
    light(0,0,r,'#ff6e99',.65);light(0,0,r*.54,'#fff3b8',.88);
    ctx.save();ctx.rotate(-.32);
    for(let i=0;i<3;i++){
      ctx.beginPath();ctx.ellipse(0,0,size*(1-i*.14),size*(.22+i*.035),0,0,TAU);
      stroke(i?'#ffc791':ivory,i?1.2:3.4);
    }
    ctx.restore();
    arc(size,'#ffb7ae99',1.5);
    for(let i=0;i<36;i++){
      ctx.rotate(TAU/36);
      const len=size*(.63+.33*Math.cos(i*5));
      facet(ctx,len*.6,0,len*.44,i%3?1:3,i%3?gold:ivory);
      if(i%3===0){light(len,0,21,'#ff8540');glint(len,0,10+4*t)}
    }
  }
  function earth(r,p,t){
    light(0,0,r,'#7bff8a',.42);
    for(let i=0;i<12;i++){
      ctx.rotate(TAU/12);
      const root=(i%2?.68:.42)*r,tip=root+(r-root)*p;
      ctx.beginPath();ctx.moveTo(24,0);ctx.lineTo(root*.75,-13);ctx.lineTo(root*.6,1);
      ctx.lineTo(root,0);ctx.lineTo(tip-12,18);stroke('#9dc65f',2.4);
      const w=i%2?10:17;
      ctx.beginPath();ctx.moveTo(root-18,0);ctx.lineTo(root,w);ctx.lineTo(tip,0);ctx.lineTo(root,-w);ctx.closePath();
      ctx.fillStyle=i%2?'#247251':'#3a9368';ctx.fill();stroke('#ceff8b',1.5);
      ctx.beginPath();ctx.moveTo(root,w);ctx.lineTo(tip,0);ctx.lineTo(root-8,0);ctx.fillStyle='#c2fa75';ctx.fill();
      glint(tip,0,6+3*Math.sin(i+t*5));
    }
  }
  function vortex(r,p,t,dual){
    const count=dual?2:5;
    ctx.rotate(-t*(dual?4:3));
    for(let i=0;i<count;i++){
      ctx.rotate(TAU/count);
      const c=dual?(i?'#ff6838':'#59dbff'):(i%2?'#30eee5':'#b1ffdd');
      const reach=r*(.42+.58*p);
      ctx.beginPath();ctx.moveTo(24,0);
      ctx.bezierCurveTo(-reach*.72,-reach*.88,reach,-reach,reach,0);
      ctx.bezierCurveTo(reach*.63,-reach*.79,-reach*.5,-reach*.54,24,0);
      ctx.fillStyle=rgba(c,.44);ctx.fill();stroke(c,1.8);
      arc(reach*.94,ivory,1.6,-1,-.1);
      if(dual){
        light(reach,0,46,c);glint(reach,0,21);
        for(let j=1;j<9;j++)glint(...polar(-j*.17,reach*(1-j*.044)),10-j,c);
      }else facet(ctx,reach,-4,4,23,ivory);
    }
  }
  function resonance(r,p,t){
    for(let j=0;j<3;j++){
      const radius=r*p*(1-j*.27);
      ctx.beginPath();
      for(let i=0;i<=144;i++){
        const a=i*TAU/144;
        ctx.lineTo(...polar(a,radius*(.92+Math.sin(12*a-t*16+j)*.065)));
      }
      stroke(j===1?gold:'#ffb0dd',2.5);
      arc(radius*.91,'#fff2cbab');
    }
    ctx.rotate(t*.65);
    for(let i=0;i<12;i++){
      ctx.rotate(step*.5);
      const x=r*p*.76;
      facet(ctx,x,0,5,3,ivory);
      for(let j=-1;j<2;j++)facet(ctx,x,j*6,j?6:14,1.4,gold);
    }
  }
  function dream(r,p,t){
    light(0,0,r,violet,.6);
    ctx.rotate(t*.46);
    for(let i=0;i<7;i++){
      ctx.rotate(TAU/7);
      const x=r*(.48+.38*p),w=i%2?10:17;
      light(x,0,34,violet,.88);
      ctx.beginPath();ctx.arc(x,0,w,-Math.PI*.5,Math.PI*.5);
      ctx.bezierCurveTo(x+w*.6,w*.36,x+w*.6,-w*.38,x,-w);ctx.fillStyle=ivory;ctx.fill();
      for(let j=1;j<6;j++){
        const a=j*.14,dist=x-(j%3)*27;
        glint(...polar(a,dist),5+3*Math.cos(j+i+t*5),j%2?'#e4bbff':ivory);
      }
    }
  }
  function eclipse(r,p,t){
    const w=r*(.23+.24*p);
    light(0,0,r,violet,.72);arc(w*1.5,'#d682f2',1.2);
    for(const side of [-1,1])wing(side,r*(.7+.3*p),side===1?'#fff5e966':'#13052ae6',
      side===1?ivory:'#cf99ff',.32-.56*p);
    ctx.beginPath();ctx.arc(0,0,w,0,TAU);ctx.fillStyle='#0c081fcb';ctx.fill();
    stroke(ivory,2);arc(w-5,'#d890ff',1.3);
    for(let i=0;i<6;i++)glint(...polar(i*step-t,w),8);
  }

  function judgment(r,p,t){
    const w=r*p;
    light(0,0,r*1.15,'#ffa42b',.76);
    arc(w,gold,2);arc(w*.88,ivory);
    ctx.save();ctx.rotate(-.29);
    const end=-Math.max(70,400*(1-p));
    facet(ctx,0,end*.5,13,-end*.72,'#ffbf3dba');
    facet(ctx,0,end*.5,4,-end*.7,ivory);ctx.restore();
    ctx.rotate(t*.4);
    for(let i=0;i<8;i++){
      ctx.rotate(TAU/8);facet(ctx,w*.73,0,w*.3,4,gold);glint(w,0,8);
    }
  }
  function rebirth(r,p,t){
    light(0,0,r,'#ff3d0a',.82);
    ctx.rotate(t*3);
    arc(r*p,'#ff941b',2.4);
    for(let i=0;i<6;i++){
      ctx.rotate(step);
      const w=r*p;
      ctx.beginPath();ctx.moveTo(7,0);ctx.quadraticCurveTo(w,-w*.65,w,0);
      ctx.quadraticCurveTo(w*.54,-w*.3,7,0);
      ctx.fillStyle='#ff6f1dce';ctx.fill();stroke('#ffe089',1.5);
      facet(ctx,w-5,2,2.5,12,ivory);
    }
  }
  function tideBeast(r,p,t){
    const w=r*(.55+.45*p);
    light(0,0,r,'#1e9cff',.62);
    ctx.beginPath();ctx.arc(0,0,w,0,TAU);ctx.fillStyle='#0932686e';ctx.fill();
    arc(w,'#8ae6ff',2.2);arc(w*.74,'#38c4ff',1.6);arc(w*.45,ivory,1.1);
    ctx.rotate(-t*2.4);
    for(let i=0;i<6;i++){
      ctx.rotate(step);
      const reach=r*(.45+.55*p);
      ctx.beginPath();ctx.moveTo(22,0);
      ctx.bezierCurveTo(reach*.35,-reach*.48,reach*.88,-reach*.42,reach,0);
      ctx.bezierCurveTo(reach*.72,-reach*.18,reach*.34,-reach*.24,22,0);
      ctx.fillStyle=i%2?'#29b4ff78':'#7ceeff66';ctx.fill();stroke('#b8f4ff',1.5);
      facet(ctx,reach*.86,-8,4,16,ivory);
      if(i%2===0){light(reach,0,26,'#5cd8ff',.75);glint(reach,0,10)}
    }
  }
  function dragonBreath(r,p,t,a=0){
    const len=r*(.35+.65*p);
    ctx.rotate(a);
    light(0,0,46,'#ffb84a',.72);
    ctx.save();ctx.rotate(TAU/4);
    for(const side of [-1,1])wing(side,44,'#ff8c2a80',gold,.35);
    ctx.restore();
    const g=ctx.createLinearGradient(0,0,len,0);
    g.addColorStop(0,'#fff8d6');g.addColorStop(.38,'#ffbe42');g.addColorStop(.82,'#ff4a1a');g.addColorStop(1,'rgba(255,74,26,0)');
    ctx.fillStyle=g;
    ctx.beginPath();ctx.moveTo(0,-7);ctx.quadraticCurveTo(len*.5,-24*(1-t*.35),len,-10);
    ctx.lineTo(len+18,0);ctx.lineTo(len,10);ctx.quadraticCurveTo(len*.5,24*(1-t*.35),0,7);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(len,0);stroke('#fff8e0',7*(1-t*.45));
    for(let i=1;i<=3;i++){
      const x=len*i/3.6,ry=18+i*5+p*10;
      ctx.beginPath();ctx.ellipse(x,0,6+p*4,ry,0,0,TAU);stroke(i%2?gold:ivory,1.6);
      glint(x,-ry*.65,7,gold);glint(x,ry*.65,7,ivory);
    }
    light(len,0,42,'#ff9a30',.82);glint(len,0,16);
  }
  function dragonTorrent(r,p,t,a=0){
    const len=r*(.32+.68*p);
    ctx.rotate(a);
    light(0,0,42,'#4ae8d8',.75);arc(22,'#a8fff4',1.4);
    const g=ctx.createLinearGradient(0,0,len,0);
    g.addColorStop(0,'#e8fffb');g.addColorStop(.45,'#4ae8d8');g.addColorStop(.85,'#2684ff');g.addColorStop(1,'rgba(38,132,255,0)');
    ctx.fillStyle=g;
    ctx.beginPath();ctx.moveTo(0,-6);ctx.quadraticCurveTo(len*.5,-21,len,-8);
    ctx.lineTo(len+14,0);ctx.lineTo(len,8);ctx.quadraticCurveTo(len*.5,21,0,6);ctx.closePath();ctx.fill();
    for(const side of [-1,1]){
      ctx.beginPath();
      for(let i=0;i<=24;i++){
        const u=i/24,x=len*u,y=Math.sin(u*TAU*2.2-t*14)*16*side*Math.sin(u*Math.PI);
        if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
      }
      stroke(side>0?'#b8fff6':'#64c4ff',2.8);
    }
    for(let i=1;i<=3;i++){
      const x=len*i/3.4;
      ctx.beginPath();ctx.arc(x,0,17+p*8,-.9,.9);stroke(ivory,2);
      glint(x,0,9,'#c8fff8');
    }
    light(len,0,38,'#4ae8d8',.8);glint(len,0,14,'#e8fffb');
  }
  function calamityImpact(r,p,t){
    const w=r*p;
    light(0,0,r*1.1,'#ff2a5a',.82);
    ctx.beginPath();ctx.arc(0,0,w*.88,0,TAU);ctx.fillStyle='#24061899';ctx.fill();
    arc(w,'#ff4268',2.4);arc(w*.84,'#d078ff',1.4);
    ctx.rotate(-t*1.2);
    polygon(6,w*.68,0,w*.34);stroke('#ff8ca8',1.6);
    for(let i=0;i<6;i++){
      ctx.rotate(step);
      facet(ctx,w*.72,0,w*.38,5,'#ff385c');
      facet(ctx,w*.74,0,w*.26,2,ivory);
      light(w,0,20,'#c040ff',.7);glint(w,0,9,'#ffd0dc');
    }
  }
  function mechaImpact(r,p,t){
    const w=r*p;
    light(0,0,r,'#88d8ff',.75);
    arc(w,'#d8e8ff',2.2);arc(w*.76,gold,1.2);
    ctx.save();ctx.rotate(t*1.5);polygon(6,w*.92);stroke('#a8d8ff',2);ctx.restore();
    ctx.save();ctx.rotate(-t*2);polygon(6,w*.56);stroke(ivory,1.4);ctx.restore();
    for(let i=0;i<6;i++){
      ctx.rotate(step);
      facet(ctx,w*.66,0,w*.36,3.2,'#c8dcff');
      facet(ctx,w*.96,0,6,2.2,gold);
      glint(w,0,8,'#e8f6ff');
    }
    light(0,0,w*.45,ivory,.85);
  }
  function shot(s){
    ctx.save();clipField();ctx.translate(s.x,s.y-s.h);ctx.rotate(s.a);
    const id=s.d.id;
    if(!reducedMotion.matches){
      const len=id==='myth'?108:id==='calamitydragon'?92:id==='mechadragon'?68:54;
      const col=id==='myth'?'#ffa32b':id==='calamitydragon'?'#ff2e5c':id==='mechadragon'?'#88d8ff':'#ff5022';
      const tail=ctx.createLinearGradient(-len,0,0,0);
      tail.addColorStop(0,rgba(s.d.c,0));tail.addColorStop(1,col);
      for(let i=-1;i<=1;i++){
        ctx.beginPath();ctx.moveTo(-len,i*(id==='mechadragon'?8:13));ctx.quadraticCurveTo(-len*.5,i*5,0,0);
        stroke(tail,i?2:7);
      }
    }
    if(id==='myth'){
      light(0,0,29,'#ffad38');facet(ctx,-24,0,49,6,gold);facet(ctx,-15,0,36,2,ivory);
      facet(ctx,-10,0,3,15,ivory);glint(10,0,11);
    }else if(id==='calamitydragon'){
      light(0,0,34,'#ff2a5a');
      ctx.save();ctx.rotate(TAU/4);
      for(const side of [-1,1])wing(side,30,'#2b0718d8','#ff4268',.62);
      ctx.restore();
      ctx.beginPath();ctx.arc(0,0,9,0,TAU);ctx.fillStyle='#1a0512';ctx.fill();stroke('#ff4268',2);
      facet(ctx,2,0,12,4,'#ff7a98');glint(8,0,11,'#ffd6e0');
    }else if(id==='mechadragon'){
      light(0,0,26,'#7cd4ff');
      facet(ctx,-6,0,26,6,'#6e7e98');facet(ctx,0,0,22,4,'#dce8f8');facet(ctx,4,0,14,1.8,ivory);
      facet(ctx,-12,-8,10,2.5,gold);facet(ctx,-12,8,10,2.5,gold);glint(12,0,9,'#bfeaff');
    }else{
      light(-5,0,28,'#ff5516');
      ctx.rotate(TAU/4);
      for(const side of [-1,1])wing(side,28,'#ee5012aa',gold,.72);
      facet(ctx,0,6,6,22,'#ff8c32');facet(ctx,0,-2,3,14,ivory);
    }
    ctx.restore();
  }
  // 連鎖は命中時の座標、光線は移動中の敵の座標を使う。
  function chain(f,t){
    const loop=f.id==='eternity',c=loop?'#cb8bff':'#62ffce';
    for(let i=1;i<f.pts.length;i++){
      const [x,y]=f.pts[i-1],[ex,ey]=f.pts[i];
      const dx=ex-x,dy=ey-y,len=Math.hypot(dx,dy);
      ctx.save();ctx.translate(x-f.x,y-f.y);ctx.rotate(Math.atan2(dy,dx));
      ctx.beginPath();ctx.moveTo(0,0);
      if(loop){
        const h=Math.min(26,len*.38)*(1-t*.5);
        for(const side of [-1,1]){
          ctx.moveTo(0,0);ctx.bezierCurveTo(len*.15,h*side,len*.85,-h*side,len,0);
        }
      }else{
        const n=Math.max(2,Math.ceil(len/16));
        for(let j=1;j<n;j++)ctx.lineTo(j*len/n,Math.sin((j*5+i)*2)*8);
        ctx.lineTo(len,0);
        ctx.moveTo(len*.4,0);ctx.lineTo(len*.6,-10);ctx.lineTo(len*.65,-9);ctx.lineTo(len*.78,-21);
      }
      stroke(rgba(c,.36),8);stroke(c,3.2);stroke(loop?ivory:'#ffffcb',1.4);
      light(len,0,22,c);glint(len,0,11);
      ctx.restore();
    }
  }
  const spectrum=['#bb8fff','#60caff','#ff91de','#ffe699','#89ffdd'];
  function beam(s,targets,t){
    ctx.save();clipField();ctx.translate(s.x,s.y);ctx.globalCompositeOperation='lighter';
    targets.forEach((e,i)=>{
      const x=e.x-s.x,y=e.y-s.y,len=Math.hypot(x,y);
      const c=spectrum[i%spectrum.length],bend=(i%2?-1:1)*Math.min(len*.24,30);
      ctx.save();ctx.rotate(Math.atan2(y,x));
      ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(len*.5,bend,len,0);
      stroke(rgba(c,.24),9);stroke(c,2.6);stroke('#ffffff',1);
      for(let j=0;j<3;j++){
        const u=(t*1.1+i*.17+j/3)%1,py=2*u*(1-u)*bend;
        light(u*len,py,9,c,.75);glint(u*len,py,4);
      }
      light(len,0,26,c);
      ctx.beginPath();ctx.ellipse(len,0,22,12,t+i,0,TAU);stroke(c,1.2);
      glint(len+22*Math.cos(t+i),22*Math.sin(t+i),6);
      ctx.restore();
    });
    ctx.restore();
  }
  function trap(x,y,r,t){
    const active=S.enemies.some(e=>!e.dead&&!e.def.fly&&(e.x-x)**2+(e.y-y)**2<(r+e.r*.5)**2);
    const a=reducedMotion.matches?0:t;
    ctx.save();clipField();ctx.translate(x,y);
    ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fillStyle='#1e0319cd';ctx.fill();
    stroke(active?'#ffb34b':'#ff426d',1.4);
    arc(r-6,'#d82e4f',2);ctx.rotate(a*.66);
    for(let i=0;i<12;i++){
      ctx.rotate(TAU/12);
      const len=active?13+3*Math.sin(a*7):6;
      facet(ctx,r-2-len*.5,0,len,4,active?'#ff8744':'#da2a52');
      facet(ctx,r-3,0,3,1.8,ivory);
    }
    ctx.restore();
  }
  function purify(r,p){
    light(0,-r*p,36,gold,.79);arc(r*p,ivory,1.6);
    glint(0,-r*p,12);facet(ctx,0,-r*p,3,35,ivory);
  }
  function treasure(r,p){
    ctx.rotate(p*1.8);
    for(let i=0;i<6;i++){
      ctx.rotate(step);const x=r*p;
      light(x,0,13,gold);facet(ctx,x,0,6,4,gold);facet(ctx,x,0,3,2,ivory);
    }
  }
  function flower(r,p,t){
    light(0,0,r,'#ff87c3',.59);
    ctx.save();ctx.rotate(t*1.3);
    for(let i=0;i<8;i++){
      ctx.rotate(TAU/8);
      ctx.beginPath();ctx.ellipse(r*p*.5,0,r*p*.5,13,0,0,TAU);
      ctx.fillStyle='#ff9ddf34';ctx.fill();stroke('#ffe0ee',1.6);
    }
    ctx.restore();
    for(let i=-1;i<=1;i++){
      const y=-p*64+Math.abs(i)*12;
      light(i*36,y,19,gold);
      ctx.fillStyle=ivory;ctx.fillRect(i*36-2,y-8,4,16);ctx.fillRect(i*36-8,y-2,16,4);
    }
  }
  const spells={
    bigbang:nova,doomsday:clock,gaia:earth,chaos:(r,p,t)=>vortex(r,p,t,true),
    kamikaze:vortex,tenchi:resonance,slumber:dream,lucifer:eclipse,
    myth:judgment,rinne:rebirth,seiiki:purify,hougyoku:treasure,elixir:flower,
    leviathan:tideBeast,dragonking:dragonBreath,ryujin:dragonTorrent,
    calamitydragon:calamityImpact,mechadragon:mechaImpact
  };
  return {cast,field,forge,discovery,discoveryBand,halo,beam,shot,trap};
})();
