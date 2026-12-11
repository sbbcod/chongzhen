'use strict';
/* =========================================================
   崇祯 · 声音：背景乐（按局势切换）+ 采样音效（缺文件时退回合成音）
   素材来源与授权见 assets/CREDITS.md
   ========================================================= */
const MUSIC={court:[],war:[],sad:[]};   // 由 AUDIO_FILES 填充
const SFXF={};
const AUD_KEY='chongzhen-audio';
const AUD=(()=>{let s={music:.45,sfx:.7,mute:false};try{Object.assign(s,JSON.parse(localStorage.getItem(AUD_KEY))||{});}catch(e){}return s;})();
function audSave(){try{localStorage.setItem(AUD_KEY,JSON.stringify(AUD));}catch(e){}}
function audInit(files){
  for(const k in files.music)MUSIC[k]=files.music[k];
  Object.assign(SFXF,files.sfx);
}
let musEl=[null,null],musCur=0,musMood=null,musIdx={},musFade=null,musStarted=false;
function musVol(){return AUD.mute?0:AUD.music;}
function musPlay(mood){
  const list=MUSIC[mood];if(!list||!list.length)return;
  musMood=mood;musIdx[mood]=((musIdx[mood]??Math.floor(Math.random()*list.length)-1)+1)%list.length;
  const src='assets/music/'+list[musIdx[mood]];
  const old=musEl[musCur];musCur=1-musCur;
  const el=musEl[musCur]=new Audio(src);el.volume=0;el.preload='auto';
  el.onended=()=>{if(musMood===mood)musPlay(mood);};
  el.play().catch(()=>{});
  clearInterval(musFade);let t=0;
  musFade=setInterval(()=>{t=Math.min(1,t+.05);const v=musVol();el.volume=v*t;if(old)old.volume=Math.max(0,v*(1-t));
    if(t>=1){clearInterval(musFade);musFade=null;if(old){old.pause();old.src='';}}},100);
}
function musWanted(){
  if(!G||!G.started)return'court';
  if(G.over)return ENDS[G.over]&&ENDS[G.over].lose?'sad':'court';
  const fightOpen=typeof FV!=='undefined'&&FV;
  const capSiege=G.cs[KINGS].siege&&G.cs[KINGS].siege.side!==1;
  const bigFight=Object.values(G.fights||{}).some(F=>F.side===2||F.m0+F.f0>=8);
  return fightOpen||capSiege||bigFight?'war':'court';
}
function musTick(){
  if(!musStarted)return;
  const want=musWanted();
  // 防抖：战事起 5 秒后转战鼓，平息 15 秒后才回宫乐
  if(want===musMood){musTick.n=0;}else if(MUSIC[want]&&MUSIC[want].length){musTick.n=(musTick.n||0)+1;if(musTick.n>=(want==='court'?6:2)||want==='sad'){musTick.n=0;musPlay(want);}}
  const el=musEl[musCur];if(el&&!musFade)el.volume=musVol();
}
function musStart(){
  if(musStarted)return;musStarted=true;musPlay(musWanted());
  setInterval(musTick,2500);
}
// 首次点击后才能出声（浏览器限制）
document.addEventListener('pointerdown',()=>{try{AC=AC||new AudioContext();if(AC.state==='suspended')AC.resume();}catch(e){}musStart();},{once:true,capture:true});

const SFX_POOL={};
function sample(k,vol=1){
  const f=SFXF[k];if(!f||AUD.mute)return!!f;
  const src='assets/sfx/'+(Array.isArray(f)?f[Math.floor(Math.random()*f.length)]:f);
  const pool=SFX_POOL[src]=SFX_POOL[src]||[];
  let el=pool.find(a=>a.paused||a.ended);
  if(!el){if(pool.length>=4)el=pool[0];else{el=new Audio(src);pool.push(el);}}
  try{el.currentTime=0;el.volume=Math.min(1,AUD.sfx*vol);el.play().catch(()=>{});}catch(e){}
  return true;
}
function audToggle(){
  AUD.mute=!AUD.mute;audSave();
  for(const el of musEl)if(el)el.volume=musVol();
  audButton();
  if(!AUD.mute&&!musStarted)musStart();
}
function audButton(){const b=document.getElementById('b-aud');if(b){b.textContent=AUD.mute?'♪̸':'♪';b.title=AUD.mute?'声音：关':'声音：开';b.classList.toggle('off',AUD.mute);}}
audInit({
  music:{court:['court-shenyang-macleod.m4a','court-cattails-macleod.m4a','court-liyan-elerya.mp3'],war:['war-asian-drums-macleod.m4a'],sad:['sombre-oriental-somber-tozan.m4a']},
  sfx:{drum:'war-drums.m4a',win:'gong-big.m4a',lose:'bell-toll.m4a',gong:'gong-small.m4a',paper:['paper-rustle-short.mp3','scroll-pages.m4a'],seal:'seal-stamp.m4a',
    march:'horse-trot.m4a',coin:'coin-drop.mp3',cannon:'cannon-shot.m4a',volley:'musket-volley.m4a',clash:['sword-clash-1.mp3','sword-clash-2.mp3'],crowd:'battle-crowd.m4a'},
});
// 败亡时的一声
function audDefeat(){if(AUD.mute)return;const el=new Audio('assets/music/defeat-sting-death-of-a-ninja-joth.mp3');el.volume=AUD.music;el.play().catch(()=>{});}
if(typeof document!=='undefined')audButton();
