'use strict';
// 音と音楽（Web Audio で合成）（index.html から読みこむ。読みこむ順番に意味があるので、index.html の並びを変えないこと）
/* ---------------- 音（Web Audio で合成） ---------------- */
let AC=null,noiseBuf=null,BUS=null,REV=null,MUS=null,REVM=null;
const MUS_VOL=.6; // 音楽は効果音より控えめに
// 音の通り道：効果音(BUS)と音楽(MUS) → まとめ役のコンプレッサー → 出力。残響にも送って奥行きを出す（効果音は REV、音楽は REVM から）
// 音量（0〜100）は 2 乗して掛ける（耳には、そのほうが目盛りどおりに聞こえる）。100 なら今までと同じ大きさ
const volGain=v=>(v/100)**2;
// 音量設定の下流で一時的に下げる。音声テスト用の別コンテキストには持ち越さない。
const mixBuses=new WeakMap();
let effectRoute=null;
function routeEffects(bus,play){
  const prev=effectRoute;
  effectRoute=bus;
  try{play()}finally{effectRoute=prev}
}
function accentRankSix(){
  const {attacks,music,musicWet}=mixBuses.get(AC),now=AC.currentTime;
  for(const [bus,low] of [[attacks,.38],[music,.68],[musicWet,.68]]){
    const g=bus.gain;
    g.setValueAtTime(1,now);
    g.linearRampToValueAtTime(low,now+.022);
    g.setValueAtTime(low,now+.14);
    g.linearRampToValueAtTime(1,now+.39);
  }
}
// 主の警告と王の降臨は、途中で終わっても予約済みの合成音までまとめて消す。
function stopBossCue(){
  const mix=mixBuses.get(AC);
  if(!mix?.cue)return;
  const {bus,source}=mix.cue,now=AC.currentTime;
  bus.gain.setValueAtTime(1,now);bus.gain.linearRampToValueAtTime(0,now+.045);
  if(source)source.stop(now+.05);
  mix.cue=null;
}
function bossCue(play){
  stopBossCue();
  if(!sndOK()||sfxOff||!seVol)return;
  const bus=AC.createGain();bus.connect(BUS);
  mixBuses.get(AC).cue={bus,source:null};
  routeEffects(bus,play);
}
function applyVol(){
  if(!AC)return;
  BUS.gain.value=REV.gain.value=sfxOff?0:volGain(seVol);
  MUS.gain.value=musicOff?0:MUS_VOL*volGain(bgmVol);REVM.gain.value=musicOff?0:volGain(bgmVol);
}
function buildAudio(ctx){
  AC=ctx;
  const comp=AC.createDynamicsCompressor(),out=AC.createGain();
  comp.threshold.value=-16;comp.knee.value=14;comp.ratio.value=5;comp.attack.value=.004;comp.release.value=.22;out.gain.value=.9;
  comp.connect(out).connect(AC.destination);
  BUS=AC.createGain();BUS.connect(comp);
  const attacks=AC.createGain(),music=AC.createGain(),musicWet=AC.createGain();
  attacks.connect(BUS);music.connect(comp);
  MUS=AC.createGain();MUS.connect(music);
  mixBuses.set(AC,{attacks,music,musicWet,cue:null});
  // 残響：だんだん小さくなる雑音を、広間の響きとして使う（高い音ほど早く消えるようにして暗めに）
  const sr=AC.sampleRate,len=Math.floor(sr*2.4),ir=AC.createBuffer(2,len,sr);
  for(let c=0;c<2;c++){const d=ir.getChannelData(c);let lp=0;for(let i=0;i<len;i++){const t=i/len,k=.08+.5*(1-t);lp+=((Math.random()*2-1)-lp)*k;d[i]=lp*(1-t)**2.6*(i<sr*.012?i/(sr*.012):1)}}
  const cv2=AC.createConvolver(),rg=AC.createGain();cv2.buffer=ir;rg.gain.value=.55;REV=AC.createGain();REV.connect(cv2).connect(rg).connect(comp);REVM=AC.createGain();REVM.connect(musicWet).connect(cv2);applyVol();
  noiseBuf=AC.createBuffer(1,sr*1.2,sr);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  loadSfx();
}
function audio(){
  if(AC||muted)return;
  try{buildAudio(new(window.AudioContext||window.webkitAudioContext)());musicStart()}catch(e){AC=null}
}
function audioState(){ // 消音・画面を離れたときは音を止め、戻ったら再開する
  if(!AC||!AC.suspend)return;
  try{if(muted||document.hidden)AC.suspend();else AC.resume()}catch(e){}
  applyVol();
}
document.addEventListener('visibilitychange',audioState);
const sndOK=()=>AC&&!muted&&FX;
function connectSynth(g,o,defaultRev){
  g.connect(o.dst||effectRoute||BUS);
  // スキップできる音は、停止後に共通の残響から聞こえないようにする。
  const rv=o.rev??defaultRev;
  if(rv<=0||effectRoute===mixBuses.get(AC).cue?.bus)return;
  const r=AC.createGain();r.gain.value=rv;g.connect(r).connect(o.dst===MUS?REVM:REV);
}
// 1 つの音：o.det=少しずらした 2 本目を重ねて厚く / o.a=立ち上がり / o.lp=こもらせる高さ / o.rev=残響の量 / o.dst=出力先
function tone(f,d,type='sine',v=.1,to=null,delay=0,o={}){
  if(!sndOK()||sfxOff&&o.dst!==MUS)return; // 効果音を消しても、音楽（出力先が MUS）は鳴らす
  const t=AC.currentTime+delay,g=AC.createGain(),a=o.a||.006;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+a);
  if(o.hold){g.gain.setValueAtTime(v,t+d-o.hold);g.gain.linearRampToValueAtTime(0,t+d)}else g.gain.exponentialRampToValueAtTime(.0001,t+d);
  let head=g;
  if(o.lp){const fl=AC.createBiquadFilter();fl.type='lowpass';fl.frequency.setValueAtTime(o.lp,t);if(o.lpTo)fl.frequency.exponentialRampToValueAtTime(o.lpTo,t+d);fl.Q.value=o.q||.7;fl.connect(g);head=fl}
  for(const c of(o.det?[-o.det,o.det]:[0])){const os=AC.createOscillator();os.type=type;os.detune.value=c;
    os.frequency.setValueAtTime(f,t);if(to)os.frequency.exponentialRampToValueAtTime(to,t+d);
    if(o.vib){const l=AC.createOscillator(),lg=AC.createGain();l.frequency.value=o.vib;lg.gain.value=f*.012;l.connect(lg).connect(os.frequency);l.start(t);l.stop(t+d+.05)}
    os.connect(head);os.start(t);os.stop(t+d+.05)}
  connectSynth(g,o,.16);
}
function noise(d,v=.1,freq=1200,delay=0,o={}){
  if(!sndOK()||sfxOff&&o.dst!==MUS)return;
  const t=AC.currentTime+delay,src=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain();
  src.buffer=noiseBuf;f.type=o.type||'lowpass';f.Q.value=o.q||.7;f.frequency.setValueAtTime(freq,t);f.frequency.exponentialRampToValueAtTime(o.to||120,t+d);
  g.gain.setValueAtTime(o.a?0:v,t);if(o.a)g.gain.linearRampToValueAtTime(v,t+o.a);g.gain.exponentialRampToValueAtTime(.0001,t+d);
  src.connect(f).connect(g);connectSynth(g,o,.12);
  src.start(t,Math.random()*.5);src.stop(t+d+.02);
}
const N=s=>440*2**(s/12);
// 鐘のような音：基音に、少しずれた倍音を重ねる
function bell(f,d,v,delay=0,rev=.5,dst){
  tone(f,d,'sine',v,null,delay,{rev,dst});tone(f*2.01,d*.7,'sine',v*.45,null,delay,{rev,dst});
  tone(f*3.02,d*.45,'sine',v*.22,null,delay,{rev,dst});tone(f*4.23,d*.25,'sine',v*.12,null,delay,{rev,dst});
}
// 金管のような音：のこぎり波を 2 本重ね、こもらせてから開く
const brass=(f,d,v,delay=0,rev=.35)=>tone(f,d,'sawtooth',v,null,delay,{det:7,a:.04,lp:f*2,lpTo:f*6,q:1.2,rev,hold:d*.35,vib:5});
// 太鼓：低い音がすとんと落ちる＋皮の雑音
function drum(v,delay=0,f=95){tone(f,.38,'sine',v,f*.42,delay,{rev:.3});noise(.16,v*.55,320,delay,{rev:.3})}

/* ---------------- 音楽（その場で合成する、暗めの環境音楽） ----------------
   0.5 秒を 1 拍として先の分を予約していく。8 拍ごとに和音が変わり、戦闘中は鼓動と低音が加わる */
const CHORDS=[[-19,-7,-4,0],[-23,-11,-7,-4],[-26,-14,-11,-7],[-24,-12,-8,-5]]; // Dm → B♭ → Gm → A（A=440 からの半音）
const SCALE=[5,8,10,12,15,17,20];                                              // 鐘が鳴らす音（D の短調の五音）
let musT=0,musStep=0,musTimer=null,musBattle=0;
function musicSchedule(until,battle){
  const o=s=>({dst:MUS,...s});
  while(musT<until){
    const dly=Math.max(0,musT-AC.currentTime),bar=Math.floor(musStep/8)%4,beat=musStep%8,ch=CHORDS[bar];
    musBattle+=((battle?1:0)-musBattle)*.25;const B=musBattle;
    if(beat===0){ // 和音：ゆっくり立ち上がって、次の和音に重なりながら消える
      tone(N(ch[0]),5.2,'sawtooth',.03,null,dly,o({det:9,a:1.4,lp:240,lpTo:150,rev:.4,hold:1.6}));
      for(const n of ch.slice(1))tone(N(n),5.4,'triangle',.02,null,dly,o({det:5,a:1.8,rev:.7,hold:2.2}));
      tone(N(ch[3]+12),5,'sine',.008,null,dly,o({a:2.2,rev:.9,hold:2}));
    }
    if(beat%2===0&&Math.random()<(B>.5?.35:.6))bell(N(pick(SCALE)+(Math.random()<.3?12:0)),2.6,.018+Math.random()*.01,dly+(Math.random()<.5?0:.25),.8,MUS);
    if(B>.15){ // 戦闘中：鼓動と、和音の根音を刻む低音
      if(beat%2===0){tone(62,.3,'sine',.11*B,34,dly,o({rev:.15}));if(beat%4===0)tone(62,.3,'sine',.07*B,34,dly+.19,o({rev:.15}))}
      tone(N(ch[0]),.22,'sawtooth',.035*B,null,dly,o({lp:420,lpTo:180,rev:.2}));tone(N(ch[0]),.2,'sawtooth',.022*B,null,dly+.25,o({lp:360,lpTo:180,rev:.2}));
      noise(.05,.012*B,7000,dly+.25,o({type:'highpass',to:5000,rev:.1}));
    }
    musT+=.5;musStep++;
  }
}
function musicStart(){
  if(musTimer||!AC)return;musT=AC.currentTime+.15;
  musTimer=setInterval(()=>{if(sndOK()&&!musicOff&&AC.state==='running')musicSchedule(AC.currentTime+.9,S&&S.active&&!S.over);else if(AC)musT=Math.max(musT,AC.currentTime+.1)},300);
}
// 発射・着弾・撃破の間引きは別々に行う。実時間なので倍速でも発音数は増えない。
const combatClocks=new WeakMap();
function combatMix(){
  if(!sndOK()||sfxOff||!seVol)return null;
  let mix=combatClocks.get(AC);
  if(!mix||mix.game!==S){
    mix={game:S,next:{},shots:[],traps:new WeakSet(),combo:0,lastKill:-Infinity,lastShot:-Infinity};
    combatClocks.set(AC,mix);
  }
  return mix;
}
function canPlay(m,key,gap){
  const now=AC.currentTime;
  if(now<m.next[key])return false;
  m.next[key]=now+gap;return true;
}
// 連射時は直前の音が抜けるまで次の打音を抑える。
function combatSpace(m){
  const dt=AC.currentTime-Math.max(m.lastShot,m.lastKill);
  return Math.min(1,.42+Math.max(0,dt)*2.4);
}
const soundPan=x=>clamp((x/W-.5)*.76,-.38,.38);
const FAMOF={fire:'flame',flame:'flame',inferno:'flame',lava:'flame',sun:'flame',ragnarok:'flame',phoenix:'flame',crater:'flame',heat:'flame',wisp:'flame',
  water:'water',river:'water',sea:'water',ocean:'water',steam:'water',tsunami:'water',deluge:'water',leviathan:'water',ryujin:'water',mist:'water',
  earth:'earth',rock:'earth',mountain:'earth',peak:'earth',sand:'earth',quicksand:'earth',sandstorm:'earth',golem:'earth',colossus:'earth',swamp:'earth',
  wind:'wind',gust:'wind',tornado:'wind',typhoon:'wind',fujin:'wind',
  bolt:'volt',inazuma:'volt',cataclysm:'volt',magnet:'volt',railgun:'volt',
  ice:'ice',blizzard:'ice',frost:'ice',crystal:'light',glass:'light',
  miasma:'poison',spore:'poison',bog:'poison',abyss:'poison',
  curse:'dark',reaper:'dark',obsidian:'earth',
  iron:'metal',titan:'metal',engine:'metal',
  star:'light',stone:'light',dragon:'dragon',dragonking:'dragon',calamitydragon:'flame',mechadragon:'metal',
  hotspring:'water',raincloud:'water',geyser:'water',plasma:'volt',thunderbird:'volt',eel:'volt',raijin:'volt',thunderlord:'volt',eternity:'dark',
  glacier:'ice',icicle:'ice',iceage:'ice',volcano:'flame',eruption:'flame',blueflame:'flame',mud:'earth',
  tank:'metal',katana:'metal',fortress:'metal',wraith:'dark',hyakki:'dark',forest:'poison',yggdrasil:'light',holysword:'light',myth:'light',
  seaserpent:'water',poseidon:'water',fujinraijin:'volt',kamikaze:'wind',particle:'light',photon:'light',galaxy:'light',cosmos:'light',
  icespear:'ice',absolutezero:'ice',foxfire:'flame',solarflare:'flame',ninetails:'flame',rinne:'flame',
  seihai:'light',elixir:'light',kiyome:'light',sabi:'metal',hougyoku:'dragon',fushoku:'poison',seiiki:'light',kayaku:'flame',jirai:'flame',jiraigen:'flame',bakudan:'flame',daibakuhatsu:'flame',supernova:'light',bigbang:'flame',ekibyo:'poison',barbwire:'metal',kosenjo:'dark',haikyo:'earth',
  wood:'wood',thicket:'wood',thorn:'wood',leaves:'wind',charcoal:'flame',blackflame:'flame',gokuen:'flame',
  flower:'poison',venom:'poison',toxin:'poison',jungle:'wood',jukai:'wood',
  light:'light',flash:'light',ray:'light',gem:'light',holylight:'light',laser:'light',tenkou:'light',
  dark:'dark',shadow:'dark',tomb:'dark',bat:'dark',twilight:'dark',nightfall:'dark',vampire:'dark',shinso:'dark',bottomless:'earth',kyoshin:'earth',gaia:'earth',naraku:'dark',chaos:'dark',mugen:'dark'};
Object.assign(FAMOF,{lantern:'light',bonfire:'flame',moonlamp:'light',mire:'poison',purgatory:'flame',permafrost:'ice',hellmouth:'flame',stasis:'ice',mirror:'light',mirage:'light',kaleidoscope:'light',desert:'earth',kagerou:'light',sekken:'water',cement:'earth',awa:'water',concrete:'earth',shabondama:'water'});
Object.assign(FAMOF,{sound:'sound',hanabi:'sound',jibiki:'sound',fue:'sound',koto:'sound',suzu:'sound',juka:'sound',wakon:'sound',shakudama:'sound',furin:'sound',kusabue:'sound',taiko:'sound',jishin:'sound',komoriuta:'sound',choonpa:'sound',chinkonka:'sound',sanbika:'sound',yamabiko:'sound',siren:'sound',kyoumei:'sound',soukyoku:'sound',shukufuku:'sound',shirabe:'sound',tengaku:'sound',goon:'sound',tenchi:'sound'}); // 音の系統：鎧の影が防ぐ系統にはない（鎧で弱められない）
Object.assign(FAMOF,{flameward:'flame',waterward:'water',earthward:'earth',windward:'wind',voltward:'volt',iceward:'ice',poisonward:'poison',darkward:'dark',lightward:'light',woodward:'wood'});
Object.assign(FAMOF,{time:'time',shio:'time',fuka:'time',boukyaku:'time',tokei:'time',sunadokei:'time',shinshoku:'time',setsuna:'time',yuukyuu:'time',tokeitou:'time',kaichu:'time',zanzou:'time',gyakkou:'time',oodokei:'time',jikuu:'time',iseki:'time',chronos:'time',doomsday:'time'});
Object.assign(FAMOF,{dream:'dream',nemurigusa:'dream',hakuchumu:'dream',muma:'dream',yochimu:'dream',maboroshi:'dream',poppy:'dream',kanashibari:'dream',genshi:'dream',muyuu:'dream',senrigan:'dream',mugenyume:'dream',yumenokuni:'dream',nemurinomori:'dream',shintaku:'dream',hypnos:'dream',morpheus:'dream',slumber:'dream'});
Object.assign(FAMOF,{soul:'soul',hitodama:'soul',reikon:'soul',yuurei:'soul',kinosei:'soul',shugorei:'soul',akuryo:'soul',yousei:'soul',tenshi:'soul',shinrei:'soul',zombie:'soul',daitenshi:'soul',youseinowa:'soul',akuma:'soul',succubus:'soul',seraphim:'soul',maou:'soul',datenshi:'soul',lilith:'soul',lucifer:'soul'});
Object.assign(FAMOF,{void:'void',kanbatsu:'void',ana:'void',kuukyo:'void',kouya:'void',kyomu:'void',kokuu:'void',blackhole:'void'});
// 鋼・竜の系統はなくした（無系統）。発射音の音色だけは元のまま残す
const TONE={};for(const k in FAMOF)if(FAMOF[k]==='metal'||FAMOF[k]==='dragon'){TONE[k]=FAMOF[k];delete FAMOF[k]}
// 2 つの系統を持つ元素（先に書いたほうが音色の系統）。鎧・結界・属性シナジーは、どれか 1 つが当てはまれば働く
const MULTI={supernova:['light','flame'],bigbang:['flame','void'],blackflame:['flame','dark'],wisp:['flame','dark'],plasma:['volt','flame'],blueflame:['flame','ice'],hotspring:['water','flame'],
  cataclysm:['volt','ice'],typhoon:['wind','water'],uzushio:['water','wind'],sun:['flame','light'],
  forest:['wood','poison'],abyss:['poison','dark'],yggdrasil:['wood','light'],kagerou:['light','flame'],
  photon:['light','volt'],hellmouth:['flame','poison'],chaos:['flame','ice'],fujinraijin:['volt','wind'],eternity:['dark','volt'],mugen:['dark','ice'],
  sandstorm:['earth','wind'],heat:['flame','wind'],thunderbird:['volt','wind'],kamikaze:['wind','water'],stasis:['ice','time'],
  leaves:['wood','wind'],flower:['wood','poison'],nemurigusa:['wood','dream'],poppy:['wood','dream'],nemurinomori:['wood','dream']}; // 木の系統（2026-11-23）：植物そのもので、攻め方が別の系統のものは 2 系統 // 時の檻は、時から作る別ルートもあるので時の系統も持つ
for(const k in ITEMS){const d=ITEMS[k];d.fam=MULTI[k]||(FAMOF[k]?[FAMOF[k]]:[]);d.tone=d.fam[0]||TONE[k]} // fam：系統の配列（灰・鋼・竜の元素は空＝無系統）。音色のほか、鎧の影が防ぐ攻撃の判定にも使う
for(const k in ITEMS){const d=ITEMS[k];if(d.t<3||!['bolt','pulse','beam','chain','pierce'].includes(d.kind))continue;const m=Math.max(1,...d.fam.map(f=>FAM_POW[f]||1));if(d.dmg)d.dmg*=m;if(d.dot)d.dot*=m} // 系統ごとの威力の倍率（FAM_POW、js/data/elements.js）。系統が決まったここでかける
const famL=f=>Array.isArray(f)?f:f&&f!=='none'?[f]:[]; // 系統を配列にそろえる（万華鏡の 1 発などは文字列）
const hsh=s=>{let h=0;for(const ch of s)h=(h*31+ch.charCodeAt(0))>>>0;return h};
// 外部効果音ローダー（sfx/<key>.mp3 があればそちらを再生、未読込・欠損時は自動で従来の Web Audio 合成へフォールバック）
const SHOT_SOUND={flame:'blaze',dragon:'dragon',water:'water',poison:'poison',earth:'earth',wood:'wood',
  wind:'wind',volt:'arc',ice:'ice',metal:'steel',dark:'dark',void:'void',soul:'spirit',
  sound:'chime',light:'light',dream:'dream',time:'clock'};
// 攻撃の当たり方と、実際に鳴っている物を分ける。例：連鎖する草笛にも笛の息を残す。
const MATERIAL={
  fire:'fire',flame:'flame',glass:'glass',
  steam:'steam',mist:'steam',hotspring:'steam',geyser:'steam',heat:'steam',
  sea:'surf',ocean:'surf',tsunami:'surf',deluge:'surf',poseidon:'surf',uzushio:'surf',leviathan:'surf',raincloud:'rain',
  hai:'sand',sand:'sand',sandstorm:'sand',desert:'sand',quicksand:'sand',sunadokei:'sand',kaname:'earth',
  gem:'chime',crystal:'chime',mirror:'chime',obsidian:'blade',katana:'blade',holysword:'blade',
  engine:'steel',tank:'burst',titan:'burst',fortress:'burst',mechadragon:'burst',bakudan:'steel',daibakuhatsu:'steel',
  laser:'beam',ray:'beam',photon:'beam',bigbang:'burst',supernova:'burst',
  fue:'flute',kusabue:'flute',shirabe:'flute',koto:'strings',wakon:'strings',tengaku:'strings',
  taiko:'taiko',jibiki:'taiko',jishin:'earth',yamabiko:'taiko',goon:'burst',tenchi:'taiko',
  juka:'dark',komoriuta:'dream',siren:'spirit',chinkonka:'spirit',soukyoku:'strings',
  sanbika:'spirit',shukufuku:'light',hanabi:'fireworks',shakudama:'fireworks',
  hitodama:'blaze',akuma:'dark',maou:'dragon',akuryo:'dark',hougyoku:'chime',ryujin:'dragon',calamitydragon:'dragon'
};
function elementKey(d){
  // 万華鏡は発射のたびに選ばれた属性で鳴らす。
  const family=typeof d.fam==='string'?d.fam:d.tone;
  return MATERIAL[d.id]||SHOT_SOUND[family]||'earth';
}
const SFX_KEYS=[...new Set(['ui','pick','drop','spawn','fail','kill','soul','thud','impact','burst','crest','beam',
  ...Object.values(SHOT_SOUND),...Object.values(MATERIAL),'merge_1','merge_2','merge_3','disc','moon_open','moon_pick',
  'boom','warn','king_intro','wave','wave_boss','wave_end','clear','over','ach','leak'])];
const MELODIC=new Set(['flute','strings','chime','light','dream','spirit']);
const SFX_BUF={};
let sfxLoading=false;
function loadSfx(){
  if(sfxLoading||!AC||typeof fetch!=='function')return;
  sfxLoading=true;
  for(const k of SFX_KEYS){
    fetch(`sfx/${k}.mp3`).then(r=>r.ok?r.arrayBuffer():null).then(b=>b&&AC?AC.decodeAudioData(b):null)
      .then(buf=>{if(buf)SFX_BUF[k]=buf}).catch(()=>{});
  }
}
function playSfx(key,v=.75,rate=1,pan=0,delay=0){
  if(!sndOK()||sfxOff)return true; // 消音・効果音オフ時はフォールバックも鳴らさない
  const buf=SFX_BUF[key];if(!buf)return false;
  const src=AC.createBufferSource(),g=AC.createGain();
  src.buffer=buf;src.playbackRate.value=clamp(rate,.5,2);g.gain.value=v;
  const dst=effectRoute||BUS,cue=mixBuses.get(AC).cue;
  if(dst===cue?.bus)cue.source=src;
  if(pan&&AC.createStereoPanner){const p=AC.createStereoPanner();p.pan.value=clamp(pan,-1,1);src.connect(g).connect(p).connect(dst)}
  else src.connect(g).connect(dst);
  src.start(AC.currentTime+delay);
  return true;
}
// 短い素材音。着弾の余韻と、MP3 読み込み前の代替音に共用する。
function materialTail(key,v,at=0){
  switch(key){
    case 'fire':case 'flame':{
      const large=key==='flame';
      tone(244,.13,'sine',v,81,at,{a:.003,rev:.05});
      noise(large?.48:.19,v*2.5,large?890:1260,at,{to:210,a:large?.067:.008,rev:.08});break;
    }
    case 'ice':
      noise(.024,v,5300,at);noise(.027,v,6500,at+.092);
      tone(1975,.46,'sine',v*.46,null,at+.096,{a:.016,rev:.22});break;
    case 'blaze':noise(.23,v*1.5,1750,at,{to:290,a:.013});noise(.05,v,4300,at+.065);break;
    case 'glass':tone(2390,.18,'sine',v*.56,null,at);tone(3710,.12,'sine',v*.31,null,at+.037);break;
    case 'arc':for(let i=0;i<3;i++)noise(.037,v,5800,at+i*.024);drum(v,at+.048,152);break;
    case 'water':case 'poison':{
      const f=key==='water'?620:195;
      tone(f,.087,'sine',v,f*2.5,at);tone(f*1.56,.068,'sine',v*.66,f*3.6,at+.054);break;
    }
    case 'wood':tone(333,.093,'triangle',v*1.4,268,at);noise(.05,v,2700,at+.019);break;
    case 'earth':case 'taiko':drum(v*1.6,at,169);noise(.081,v,980,at+.042);break;
    case 'surf':noise(.42,v*2,660,at,{a:.048,to:3300});break;
    case 'sand':case 'wind':case 'steam':case 'rain':noise(.18,v,4500,at,{a:.025,to:820});break;
    case 'steel':case 'blade':tone(891,.22,'sine',v*.6,null,at);tone(1543,.13,'sine',v*.5,null,at+.016);break;
    case 'dragon':case 'dark':case 'void':tone(192,.29,'sawtooth',v,63,at,{lp:670,det:8});break;
    case 'flute':tone(784,.28,'sine',v,880,at,{vib:6,a:.02});break;
    case 'clock':noise(.038,v,2600,at);noise(.043,v,1660,at+.09);break;
    case 'burst':case 'fireworks':drum(v*2,at,132);noise(.25,v*1.8,2900,at);break;
    default:bell(key==='spirit'||key==='dream'?440:880,.28,v*.68,at,.42);
  }
}
function materialCue(d,x,gain,delay=0,rate=1){
  const key=elementKey(d);
  if(!playSfx(key,gain,MELODIC.has(key)?1:rate,soundPan(x),delay))materialTail(key,gain*.48,delay);
}
const sfx={
  pick(){if(playSfx('pick',.38,rnd(.97,1.03)))return;tone(560,.1,'triangle',.17,880,0,{rev:.25});noise(.03,.06,5000,0,{type:'highpass',rev:0})},
  drop(){if(playSfx('drop',.49,rnd(.96,1.04)))return;tone(190,.16,'sine',.3,85,0,{rev:.25});noise(.07,.1,700,0,{rev:.1})},
  place(d,slot){
    sfx.drop();
    if(slot.bench)return;
    if(slot.path)noise(.06,.14,3200,.056,{to:660});
    if(d.kind==='ward'||d.kind==='support')tone(220,.57,'sine',.087,440,.05,{a:.09,rev:.62});
    materialCue(d,slot.x,.29,.042,1.12);
  },
  enter(resume=false){
    noise(.42,.12,430,0,{type:'bandpass',to:2700,a:.12,rev:.48});
    if(!resume)drum(.24,.09,148);
    (resume?[0,5]:[-7,0,5]).forEach((n,i)=>bell(N(n),.77,.084,.074+i*.092,.55));
  },
  workshop(t){
    if(!playSfx('steel',.35,.8))materialTail('steel',.14);
    if(!playSfx('steel',.25,1,.11,.115))materialTail('steel',.12,.115);
    bell(N(SCALE[t-2]),.66,.096,.23,.47);
  },
  heal(d){
    materialCue(d,CORE.x,.3);
    [0,4,7,12,16].slice(0,d.t===6?5:3).forEach((n,i)=>bell(N(n-5),.87,.09,.07+i*.105,.56));
  },
  sell(){
    tone(250,.18,'triangle',.14,88);
    bell(1175,.3,.085,.045,.22);bell(1760,.39,.069,.115,.29);
  },
  undo(){noise(.24,.09,4200,0,{a:.057,to:390});tone(880,.24,'sine',.106,220);tone(440,.18,'sine',.08,110,.064)},
  siege(){
    drum(.37,0,159);drum(.29,.19,135);
    brass(N(-24),.88,.085,.05);brass(N(-25),.94,.07,.24);
  },
  trap(it,x,occupied){
    const m=combatMix();if(!m)return;
    if(!occupied){m.traps.delete(it);return}
    if(m.traps.has(it))return;
    m.traps.add(it);
    if(canPlay(m,'trap',.19))materialCue(ITEMS[it.id],x,.29*combatSpace(m),0,.86);
  },
  ward(d,x){
    const m=combatMix();if(m&&canPlay(m,'ward',.58))materialCue(d,x,.22*combatSpace(m),0,1.18);
  },
  spawn(i){if(playSfx('spawn',.52,2**((i-2)/12)))return;const f=N(i*2-7);bell(f,.55,.15,0,.45);tone(f/2,.14,'sine',.14,f,0,{rev:.2})},
  merge(t){ // 吸いこむ音 → 低い一打 → 鐘の和音が開く。ランクが高いほど音が増え、長く響く
    if(playSfx(t>=4?'merge_3':t>=2?'merge_2':'merge_1',.63,1))return;
    noise(.22,.05,600,0,{type:'bandpass',to:5200,q:2.5,a:.15,rev:.3});
    tone(120,.3,'sine',.16+t*.02,48,.02,{rev:.3});
    [0,4,7,12,16,19].slice(0,3+Math.min(t,3)).forEach((n,i)=>bell(N(n+t*2-10),.9+t*.15,.07,.04+i*.05,.6));
    if(t>=3)tone(N(t*2-22),1.4,'sawtooth',.035,null,.05,{det:8,a:.2,lp:500,rev:.7,hold:.6});
  },
  ascend(first){ // ★6：六つの星の点灯に合わせて鐘を重ね、最後を低い和音で受ける（音量は mp3 で鳴らす★5までの錬成音にそろえてある）
    const step=first?.092:.052;
    tone(147,.56,'sine',.56,55,0,{rev:.38});
    noise(.5,.17,650,0,{type:'bandpass',to:5400,q:2,a:.28,rev:.5});
    [-5,2,7,11,14,19].forEach((n,i)=>bell(N(n),first?1.4:.8,.42,.08+step*i,.62));
    if(first)for(const n of [-17,-10,-5,2])tone(N(n),1.7,'triangle',.29,null,.56,{a:.075,lp:1350,hold:.85,rev:.6});
  },
  disc(){ // 新発見：和音がふくらみ、鐘が駆け上がって、きらめきが残る
    if(playSfx('disc',.65))return;
    [-10,-3,2,6].forEach(n=>tone(N(n),2.2,'sawtooth',.03,null,0,{det:9,a:.25,lp:700,lpTo:2400,rev:.8,hold:.9}));
    [0,4,7,11,14,19,23,26].forEach((n,i)=>bell(N(n-5),1.3,.06,.08+i*.075,.75));
    noise(1.4,.02,9000,.3,{type:'highpass',to:6000,a:.4,rev:.9});tone(73,1.2,'sine',.13,55,0,{a:.02,rev:.4});
  },
  moonOpen(){ // 月の恵み：低い響きの上に、高い鐘がゆっくり降りてくる
    if(playSfx('moon_open',.68))return;
    [-15,-8,-3].forEach(n=>tone(N(n),2.6,'sine',.05,null,0,{a:.6,rev:.9,hold:1.2}));
    [19,16,12,7,4].forEach((n,i)=>bell(N(n),1.6,.05,.15+i*.12,.85));noise(1.6,.015,8000,.1,{type:'highpass',a:.6,rev:.9});
  },
  moonDeal(i){bell(N(7+i*5),.7,.06,0,.6);noise(.08,.04,4000,0,{type:'bandpass',rev:.2})}, // 札が 1 枚ずつ開く
  moonPick(bad){ // 札を選んだ：吸いこんで、明るい和音が開く（代償つきは少し暗い和音）
    if(playSfx('moon_pick',.68,bad?.92:1))return;
    noise(.3,.05,500,0,{type:'bandpass',to:6000,q:2,a:.2,rev:.4});tone(110,.5,'sine',.18,44,.25,{rev:.4});
    (bad?[0,3,7,10,15]:[0,4,7,11,16]).forEach((n,i)=>bell(N(n-3),1.6,.07,.3+i*.06,.8));
    [-10,-3,2].forEach(n=>tone(N(n),1.8,'sawtooth',.025,null,.3,{det:9,a:.2,lp:900,lpTo:2600,rev:.8,hold:.6}));
  },
  fail(){if(playSfx('fail',.47))return;tone(150,.12,'square',.2,105,0,{lp:500,rev:.1});tone(120,.14,'square',.17,85,.1,{lp:420,rev:.1})},
  thud(x=W/2){
    const m=combatMix();if(!m||!canPlay(m,'heavy',.12))return;
    m.lastKill=AC.currentTime;m.next.kill=m.lastKill+.06;
    if(playSfx('thud',.75,rnd(.94,1.05),soundPan(x)))return;
    drum(.38,0,165);noise(.21,.31,1760,0,{to:270,rev:.22});drum(.22,.069,139);
  },
  kill(x=W/2){
    const m=combatMix();if(!m||!canPlay(m,'kill',.078))return;
    const now=AC.currentTime,pan=soundPan(x);
    m.combo=now-m.lastKill<.45?Math.min(m.combo+1,5):0;
    m.lastKill=now;
    // 硬い破砕音は音程を保ち、魔力の余韻だけを五音音階で上げる。
    if(!playSfx('kill',m.combo?.43:.55,rnd(.93,1.07),pan)){
      tone(285,.18,'triangle',.36,89,0,{lp:1800});
      noise(.13,.32,3300,0,{to:660,rev:.18});
      noise(.072,.19,1800,.036,{to:450});
    }
    const rate=2**((SCALE[m.combo]-SCALE[0])/12);
    if(!playSfx('soul',.24+.009*m.combo,rate,pan,.035))bell(N(SCALE[m.combo]),.28,.14,.035,.33);
  },
  shoot(d,x=W/2,opening=true){
    const m=combatMix();if(!m)return;
    const now=AC.currentTime,beam=d.kind==='beam',pulse=d.kind==='pulse';
    const key=elementKey(d);
    // 通常攻撃は90ms内に異なる2音まで。★6には専用の枠を確保する。
    if(d.t===6){
      if(!canPlay(m,beam?'starBeam':'star',beam?.31:.14))return;
    }else{
      while(m.shots.length&&now-m.shots[0]>=.09)m.shots.shift();
      if(m.shots.length>=2||!canPlay(m,key,beam?.32:pulse?.16:.105))return;
      m.shots.push(now);
    }
    const pan=soundPan(x);
    // 楽器と和音は曲の調を保ち、岩や炎は高位ほど少し重くする。
    const rate=MELODIC.has(key)?1:2**(-.78*(d.t-1)/12)*rnd(.96,1.04);
    // 大技が重なっても、音を引くのは約1秒に1回。照射中の更新では繰り返さない。
    const lead=d.t===6&&opening&&canPlay(m,'spotlight',1.05);
    const space=lead?Math.max(.8,combatSpace(m)):combatSpace(m);
    m.lastShot=now;
    const continuousLight=beam&&!d.rate&&key==='light';
    const sustain=continuousLight&&now<m.lightUntil;
    if(continuousLight)m.lightUntil=now+.64;
    const gain=((beam?.16:.31)+.022*d.t)*space*(sustain?.44:1);
    if(lead){
      accentRankSix();
      if(!playSfx('crest',(beam?.31:.44)*space,rate,pan))drum(.29*space,0,135);
    }
    // 複合属性は第2属性を少し遅らせる。補助音を同時にいくつも重ねない。
    const secondary=SHOT_SOUND[famL(d.fam)[1]];
    const accent=secondary||(beam?'beam':d.kind==='pierce'&&key!=='blade'?'wind':null);
    routeEffects(d.t===6?null:mixBuses.get(AC).attacks,()=>{
      if(accent&&accent!==key&&canPlay(m,'accent',.14)){
        playSfx(accent,(beam?.12:.19)*space,MELODIC.has(accent)?1:rate,pan,secondary?.072:.012);
      }
      if(!playSfx(key,gain,rate,pan))materialTail(key,gain*.58);
    });
  },
  hit(d,x=W/2){
    const m=combatMix(),big=!!d.splash;
    if(!m||!canPlay(m,big?'burst':'impact',big?.112:.075))return;
    const explosive=d.boom||d.fuse;
    const v=((big?.34:.155)+.016*d.t)*combatSpace(m);
    // 爆弾の発射は金属音。導火線が燃え尽きて初めて爆発を鳴らす。
    const key=explosive?'blaze':elementKey(d);
    // 火球と氷の通常弾は共通の打撃音を引き、発射から続く音を残す。
    const soft=!big&&(key==='fire'||key==='flame'||key==='ice');
    const body=explosive?1.45:soft?.13:key==='earth'||key==='steel'||key==='burst'?1:.53;
    routeEffects(d.t===6?null:mixBuses.get(AC).attacks,()=>{
      if(!playSfx(big?'burst':'impact',v*body,rnd(.89,1.08),soundPan(x))){
        const fallback=soft?v*body:v;
        noise(big?.2:.08,fallback*.8,2200,0,{to:380,rev:.08});
        tone(big?176:330,big?.21:.11,'triangle',fallback*.74,big?56:132);
      }
      if(!canPlay(m,'tail',.125))return;
      if(!soft)materialTail(key,v*.46,.013);
      else if(key==='ice')noise(.056,v*.45,6300,0,{to:2800});
      else noise(key==='fire'?.105:.19,v*1.4,2100,0,{a:.006,to:390,rev:.08});
    });
  },
  leak(){
    const m=combatMix();if(!m||!canPlay(m,'leak',.24))return;
    if(playSfx('leak',.73))return;
    tone(82,.9,'sine',.24,30,0,{rev:.5});tone(87,.7,'sawtooth',.06,40,0,{lp:300,rev:.5});noise(.55,.13,480,0,{rev:.5});bell(N(-22),1.6,.07,.05,.8)
  },
  wave(n){ // 波の開始：角笛と太鼓。5 波ごとの主は低く長く
    const boss=n%5===0,b=boss?-5:0;
    if(playSfx(boss?'wave_boss':'wave',.67))return;
    brass(N(-31+b),1.5,.075);brass(N(-24+b),1.5,.06,.14);if(boss)brass(N(-19+b),1.6,.05,.3);
    drum(.2,0);drum(.16,.42);if(boss){drum(.22,.84,80);drum(.22,1.05,70)}
  },
  waveEnd(){if(playSfx('wave_end',.59))return;[0,7,12,16].forEach((n,i)=>bell(N(n-9),1.1,.06,i*.09,.7));tone(N(-21),.9,'sine',.07,null,0,{a:.02,rev:.5})},
  bossDown(x=W/2){
    const m=combatMix();if(!m)return;
    m.lastKill=AC.currentTime;m.next.kill=m.next.heavy=m.lastKill+.24;
    sfx.boom();
    if(!playSfx('soul',.34,.5,soundPan(x),.19))bell(N(-7),1,.13,.19,.5);
    bell(N(0),1.3,.11,.34,.5);bell(N(5),1.4,.09,.48,.58);
  },
  boom(){
    const m=combatMix();if(!m||!canPlay(m,'boom',.18))return;
    if(playSfx('boom',.83))return;
    noise(.7,.2,1100,0,{rev:.6});tone(66,.7,'sine',.24,28,0,{rev:.5});tone(48,.9,'sine',.14,24,.05,{rev:.5});bell(N(-19),2,.06,.1,.9)
  },
  fw(){ // 花火：どん、のあとにぱらぱら
    tone(rnd(90,130),.35,'sine',.22,45,0,{rev:.6});noise(.3,.16,rnd(1800,3200),0,{type:'bandpass',q:1,rev:.7});
    for(let i=0;i<7;i++)noise(.03,.07,rnd(4000,9000),.12+rnd(.5),{type:'highpass',rev:.6});
  },
  clear(){ // クリア：金管のファンファーレ → 長い和音と鐘、太鼓
    if(playSfx('clear',.8))return;
    [[-7,0,.22],[-3,.2,.22],[0,.4,.22],[5,.6,.5],[2,1.05,.22],[5,1.25,1.9]].forEach(([n,t,d])=>{brass(N(n),d,.085,t,.5);brass(N(n-12),d,.05,t,.5)});
    [-19,-12,-7,-3].forEach(n=>tone(N(n),3,'sawtooth',.03,null,1.25,{det:9,a:.3,lp:900,lpTo:2600,rev:.8,hold:1.4}));
    [5,9,12,17,21,24,29].forEach((n,i)=>bell(N(n),1.6,.05,1.3+i*.09,.85));
    drum(.2,0);drum(.2,.6);drum(.24,1.25,80);noise(1.6,.03,8000,1.25,{type:'highpass',to:5000,a:.2,rev:.9});
  },
  base(){ // 新しい基本元素：短い金管のファンファーレと、駆け上がる鐘（クリアの和音＝ニ長調に合わせる）
    [[5,0,.16],[9,.14,.16],[12,.28,.16],[17,.42,.8]].forEach(([n,t,d])=>{brass(N(n),d,.07,t,.5);brass(N(n-12),d,.04,t,.5)});
    [-7,-3,0,5].forEach(n=>tone(N(n),2,'sawtooth',.025,null,.4,{det:9,a:.2,lp:800,lpTo:2200,rev:.8,hold:.8}));
    [17,21,24,29,33,36].forEach((n,i)=>bell(N(n),1.4,.05,.45+i*.08,.8));
    noise(1,.02,9000,.5,{type:'highpass',to:6000,a:.3,rev:.9});drum(.18,.4,85);
  },
  over(){if(playSfx('over',.79))return;[0,-1,-5,-12].forEach((n,i)=>brass(N(n-19),.9,.07,i*.34,.7));bell(N(-31),3.2,.12,1.3,.95);drum(.22,1.3,70);noise(1.2,.05,300,1.3,{rev:.8})},
  warn(){
    bossCue(()=>{
      if(playSfx('warn',.7))return;
      for(let i=0;i<3;i++){tone(N(-17),.34,'sawtooth',.07,N(-12),i*.44,{det:6,lp:900,rev:.3});tone(N(-29),.34,'sine',.12,null,i*.44,{rev:.3});drum(.13,i*.44,70)}
    });
  },
  kingIntro(){ // 夜の王の降臨演出：DANGER 3連警報 → 地鳴り → 2.15s の顕現フラッシュで轟音と重厚な金管和音・鐘
    bossCue(()=>{
      if(playSfx('king_intro',.82))return;
      for(let i=0;i<3;i++){tone(N(-17),.32,'sawtooth',.075,N(-12),i*.42,{det:6,lp:950,rev:.3});tone(N(-29),.32,'sine',.13,null,i*.42,{rev:.3});drum(.15,i*.42,68)}
      tone(52,.85,'sine',.22,34,1.32,{rev:.5});noise(.75,.13,260,1.32,{rev:.5});drum(.24,1.35,62);
      noise(.95,.24,1400,2.15,{rev:.8});tone(64,.95,'sine',.3,28,2.15,{rev:.65});drum(.3,2.15,58);drum(.24,2.38,50);
      [-26,-19,-14,-11].forEach((n,i)=>brass(N(n),2.3,.075-i*.008,2.18+i*.05,.75));
      bell(N(-14),2.6,.09,2.2,.95);bell(N(-2),2.2,.055,2.38,.9);
    });
  },
  kingReveal(){
    tone(154,.26,'sine',.32,47,0,{rev:0});
    noise(.19,.26,1800,0,{to:210,rev:0});
  },
  rage(){brass(N(-33),1.1,.09);brass(N(-27),1.1,.07,.08);drum(.24,0,70);drum(.2,.22,60);noise(.6,.1,900,0,{rev:.5})},                                                       // 主の怒り
  ach(){if(playSfx('ach',.49))return;bell(N(2),.9,.05,0,.7);bell(N(9),1.1,.05,.13,.7);bell(N(14),1.4,.04,.26,.8)}, // 実績：控えめな鐘
  syn(k){ // 属性シナジー発動：系統ごとの心地よいアクセント音
    const now=AC?AC.currentTime:S.time;if(now-(S._synSfx??-9)<.18)return;S._synSfx=now;
    if(k==='wetT'){tone(1040,.1,'square',.045,1560,0,{lp:3200,rev:.2});noise(.05,.05,5200,0,{type:'highpass',rev:.15})}
    else if(k==='britT'){tone(220,.14,'triangle',.09,90,0,{rev:.2});noise(.08,.07,1800,0,{type:'bandpass',q:1.2,rev:.2})}
    else if(k==='dryT'){tone(540,.14,'sine',.075,860,0,{rev:.25});noise(.07,.05,2200,0,{type:'bandpass',rev:.2})}
    else if(k==='tinderT'){tone(360,.16,'sawtooth',.06,620,0,{lp:1800,rev:.25});noise(.1,.06,2400,0,{rev:.2})}
    else{tone(720,.12,'sine',.065,1180,0,{rev:.25});noise(.07,.045,4200,0,{type:'highpass',rev:.2})}
  },
  ui(){if(playSfx('ui',.32,rnd(.98,1.03)))return;tone(880,.06,'sine',.13,1100,0,{rev:.15});noise(.015,.04,6000,0,{type:'highpass',rev:0})},
};
const buzz=ms=>{try{if(FX&&!vibOff&&navigator.vibrate)navigator.vibrate(ms)}catch(e){}};
