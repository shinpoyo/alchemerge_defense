'use strict';
// 土台：画面の大きさ・よく使う小さな関数（index.html から読みこむ。読みこむ順番に意味があるので、index.html の並びを変えないこと）
/* ============================================================
   アルケマージ・ディフェンス（Alchemerge Defense） — マージ×タワーディフェンス
   画面は 450×800 の論理座標で描き、表示サイズに合わせて拡大する
   ============================================================ */
const W=450,TAU=Math.PI*2,H_MIN=800,H_MAX=940,FIELD_H=516;
const TAB_PX=44,TAB_COUNT=7,CONTROLS_MIN=240; // タブの最小寸法（CSS px）と、ランク列を除く操作部の最小高さ（論理座標）
let H=800; // 縦に長い端末では H を伸ばし、下の操作部（作業台・タブ・一覧・ボタン）を大きくする
var ready=false;
const $=s=>document.querySelector(s);
const cv=$('#c'),display=cv.getContext('2d'),scene=document.createElement('canvas');
let ctx=display;
// 横持ちでは縦の盤面を上下に分けて左右に表示。split は画面幅に対する戦場の割合。
const view={split:0,unit:1};
function screenPoint(x,y){
  if(!view.split)return{x:x/W,y:y/H};
  return y<FIELD_H?{x:x/W*view.split,y:y/FIELD_H}
    :{x:view.split+x/W*(1-view.split),y:(y-FIELD_H)/(H-FIELD_H)};
}
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a);
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const pick=a=>a[Math.random()*a.length|0];
const FS={f1:12.5,f2:14,f3:18,f4:22,f5:30}; // 文字の大きさの段階（HTML の --f1〜--f5 と同じ値）
const FONT=(px,w=700)=>`${w} ${px}px "Shippori Mincho","Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP","Noto Serif JP",serif`;
const rgba=(hex,a)=>{const n=parseInt(hex.slice(1),16);return`rgba(${n>>16},${n>>8&255},${n&255},${a})`};
let SC=1;
function resize(){
  const st=$('#stage'),wrap=$('#wrap'),safe=getComputedStyle(wrap);
  const vw=wrap.clientWidth-parseFloat(safe.paddingLeft)-parseFloat(safe.paddingRight);
  const vh=wrap.clientHeight-parseFloat(safe.paddingTop)-parseFloat(safe.paddingBottom);
  if(vw<=0||vh<=0)return;
  const dpr=Math.min(window.devicePixelRatio||1,2);
  const wide=vw>vh&&(vh<=500||navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches);
  if(ready&&wide!==!!view.split)release(null,true);
  let w,h;
  if(wide){
    const panelMin=Math.min(vw*.55,TAB_COUNT*TAB_PX);
    const fieldW=Math.min(vw/2,vw-panelMin,vh*W/FIELD_H);
    h=fieldW*FIELD_H/W;
    const panelW=Math.min(vw-fieldW,h*W/(H_MAX-FIELD_H));
    w=fieldW+panelW;
    view.split=fieldW/w;view.unit=panelW/W;
    H=FIELD_H+h/view.unit;
  }else{
    // 小さい画面でもタブの高さを先に確保し、残りに盤面を等倍比で収める。
    w=Math.min(vw,vh*W/H_MIN,Math.max(1,vh-TAB_PX)*W/(FIELD_H+CONTROLS_MIN));
    h=Math.min(vh,w*H_MAX/W);
    view.split=0;view.unit=w/W;H=h/view.unit;
  }
  st.classList.toggle('split',wide);
  st.style.width=w+'px';st.style.height=h+'px';
  st.style.setProperty('--u',(wide?Math.max(.78,view.unit):view.unit)+'px');
  cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);
  ctx=wide?scene.getContext('2d'):display;
  if(wide){scene.width=Math.round(view.unit*W*dpr);scene.height=Math.round(scene.width*H/W)}
  SC=ctx.canvas.width/W;
  if(ready)layout();
}
addEventListener('resize',resize);resize();
