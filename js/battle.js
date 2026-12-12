'use strict';
/* =========================================================
   崇祯 · 战况：每一场仗都有画面，你可以当场下令
   死战（双方伤亡都加大）、冲锋（一击重创，冷却十日）、坚守（少伤少杀）、撤退（有序脱离）
   ========================================================= */
function fightAt(cell,ming,foe){
  G.fights=G.fights||{};let F=G.fights[cell];
  if(!F){const m0=ming.reduce((s,a)=>s+a.men,0),f0=foe.reduce((s,a)=>s+a.men,0);
    F=G.fights[cell]={cell,start:G.day,m0,f0,lossM:0,lossF:0,days:0,stance:'',charge:0,cd:0,side:foe[0].side,mIds:[],fIds:[],mN:[],fN:[]};
    const emp=G.emp&&ming.some(a=>a.id===G.emp.army);       // 只有御驾所在之战，你才能亲临指挥
    if(emp&&typeof document!=='undefined'&&$('#fight')){if(!FV||!G.fights[FV.cell])openFight(cell);if(typeof sfx==='function')sfx('alarm');}}
  for(const a of ming)if(!F.mIds.includes(a.id)){F.mIds.push(a.id);F.mN.push(a.n);}
  for(const a of foe)if(!F.fIds.includes(a.id)){F.fIds.push(a.id);F.fN.push(leaderName(a));}
  if(F.cd>0)F.cd--;
  return F;
}
function fightsEnd(){
  if(!G.fights)return;
  for(const k in G.fights){const F=G.fights[k],cell=+k;
    const m=G.armies.some(a=>a.at===cell&&a.side===1&&a.rout<=0),f=G.armies.some(a=>a.at===cell&&a.side!==1&&a.rout<=0);
    if(m&&f)continue;
    delete G.fights[k];if(G.fightHide)delete G.fightHide[k];
    if(F.days<1)continue;
    const win=m&&!f,nm=CELLS[cell].name,back=!win&&F.retreat;
    const r={cell,win,title:win?(F.lossM>F.lossF*1.2?`${nm}惨胜`:`${nm}大捷`):back?`${nm}·全师而退`:`${nm}败绩`,sub:`斩敌 ${lossStr(F.lossF)} · 我军折损 ${lossStr(F.lossM)} · 鏖战 ${F.days} 日`,day:G.day,big:(F.side===2||F.m0+F.f0>=6)&&(F.days>=2||F.lossF+F.lossM>=.5)};
    G.lastFight=r;
    const lagged=typeof intelFight==='function'&&!(G.emp&&F.mIds.includes(G.emp.army))&&intelFight(r,F);
    if(FV&&FV.cell===cell){FV.result=r;FV.endAt=performance.now();if(r.big)fightBanner(r,true);}
    else if(!lagged&&r.big&&typeof document!=='undefined'&&$('#fightres'))fightBanner(r);
  }
}
const lossStr=m=>m<.1?'数百':menStr(m);
/* ---------- 方略：皇帝只定大略，阵前由主将决断 ---------- */
const DOC={hold:{n:'坚壁固守',d:'凭城结阵，不轻出战',tip:'伤亡少，杀伤也少；只迎击明显弱于己的敌军。<br>刚愎、骁勇之将可能违令出战。'},
  steady:{n:'稳扎稳打',d:'见可而进，知难而退',tip:'均衡。胜算七八成以上才主动迎敌。'},
  bold:{n:'激进进攻',d:'主动寻敌，强攻城池',tip:'敌我伤亡都加大；胜则大胜，败则大溃。攻城一律强攻。<br>主抚或老迈之将可能逗留不进。'},
  chase:{n:'穷追猛打',d:'咬住流寇，追出省界',tip:'镇守之军会追出辖省，敌溃后多杀伤。<br>远离城池容易断粮、中伏。'}};
const docOf=a=>a.doc||'steady';
function setDoc(id,k){const a=army(id);if(!a||docOf(a)===k)return;if(!spend(2,'mil'))return;a.doc=k;
  const s=G.cs[a.at].siege;if(s&&s.side===1)s.mode=k==='bold'?'gong':'wei';
  logMsg(`令${a.n}${DOC[k].n}`,'ming');refresh();}
// 这一仗实际怎么打：方略 + 主将的性子
function battleStance(ming,F){
  if(G.emp&&ming.some(a=>a.id===G.emp.army))return F.stance;
  const lead=ming.slice().sort((x,y)=>y.men-x.men)[0];let d=docOf(lead);const c=chById(lead.lead);
  if(!F.dev){F.dev=1;
    if(c&&d==='hold'&&(c.traits.includes('刚愎')||c.traits.includes('骁勇'))&&rnd()<.35){F.devTo='bold';logMsg(`${c.n}不耐坚守，违令出城浪战`,'bad');}
    else if(c&&d==='bold'&&(c.traits.includes('主抚')||c.traits.includes('老迈')||c.loy<35)&&rnd()<.4){F.devTo='hold';logMsg(`${c.n}畏敌逗留，不肯力战`,'bad');}}
  if(F.devTo)d=F.devTo;
  return d==='hold'?'hold':d==='bold'?'die':'';
}
// 知兵之将见势不妙会自己撤
function generalRetreat(F,ming,pm,pf){
  if(F.retreat||F.days<2||G.emp&&ming.some(a=>a.id===G.emp.army))return;
  const lead=ming.slice().sort((x,y)=>y.men-x.men)[0],c=chById(lead.lead),d=F.devTo||docOf(lead);
  if(d==='bold'||!c)return;
  if(pm/Math.max(.01,pf)<(d==='hold'?.55:.45)&&(c.traits.includes('知兵')||c.jun>=6||rnd()<.25)){F.retreat=1;const n=CELLS[F.cell].name;if(retreatFrom(F.cell))logMsg(`${c.n}见敌势大，自${n}全师而退`,'ming');}
}
function setStance(k){
  const F=FV&&G.fights&&G.fights[FV.cell];if(!F)return;if(!(G.emp&&F.mIds.includes(G.emp.army))){toast('阵前之事，由主将决断');return;}
  if(k==='charge'){if(F.cd>0){toast(`冲锋还需 ${F.cd} 日整顿`);return;}F.charge=1;F.cd=10;FV.surge=performance.now();sfx('clash');setTimeout(()=>sfx('crowd'),250);logMsg(`${CELLS[F.cell].name}：官军奋勇冲锋`,'ming');}
  else if(k==='retreat'){retreatFrom(F.cell);return;}
  else{F.stance=F.stance===k?'':k;if(F.stance)sfx(k==='hold'?'volley':'drum');logMsg(`${CELLS[F.cell].name}：令官军${k==='die'?'死战不退':k==='hold'?'结阵坚守':'照常接战'}`,'ming');}
  if(k!=='charge'&&!F.stance)sfx('send');renderFight(true);
}
function retreatFrom(cell){
  const own=CELLS[cell].nbrs.filter(j=>G.cs[j].o===1&&!G.armies.some(b=>b.at===j&&hostile(1,b.side)));
  if(!own.length){toast('四面皆敌，无路可退！');return false;}
  const to=own.reduce((x,y)=>G.cs[x].fort>=G.cs[y].fort?x:y);
  for(const a of G.armies.filter(a=>a.at===cell&&a.side===1)){a.path=[to];a.hop=0;a.pend=null;a.mis={k:'hold'};a.rout=Math.ceil(hopDays(cell,to,speedOf(a)))+1;a.mor=Math.max(5,a.mor-6);a.men*=.97;}
  const F=G.fights&&G.fights[cell];if(F)F.retreat=1;
  logMsg(`官军自${CELLS[cell].name}有序撤退`,'ming');sfx('send');return true;
}
function fightBanner(r,soundOnly){
  if(typeof sample==='function'&&sample(r.win?'win':'lose')){if(soundOnly)return;}else if(soundOnly){if(r.win){tone(392,.18,'triangle',.06);tone(523,.3,'triangle',.06,0,.16);tone(659,.5,'triangle',.06,0,.32);}else{tone(220,.5,'sine',.07,-60);tone(165,.7,'sine',.06,-40,.25);}return;}
  const b=$('#fightres');b.innerHTML=`<b class="${r.win?'w':'l'}">${r.title}</b><span>${r.sub}</span>`;b.classList.remove('off');b.style.animation='none';void b.offsetWidth;b.style.animation='';
  clearTimeout(fightBanner.t);fightBanner.t=setTimeout(()=>b.classList.add('off'),3200);
  if(typeof sample==='function'&&SFXF[r.win?'win':'lose'])return;
  if(r.win){tone(392,.18,'triangle',.06);tone(523,.3,'triangle',.06,0,.16);tone(659,.5,'triangle',.06,0,.32);}else{tone(220,.5,'sine',.07,-60);tone(165,.7,'sine',.06,-40,.25);}
}

/* ---------- 画面 ---------- */
let FV=null;
function openFight(cell){
  const F=G.fights&&G.fights[cell];if(!F)return;
  FV={cell,figs:{m:[],f:[]},corpses:[],puffs:[],shots:[],t0:performance.now(),result:null};
  const here=G.armies.filter(a=>a.at===cell),mm=sideMix(here.filter(a=>a.side===1)),fm=sideMix(here.filter(a=>a.side!==1));FV.mixM=mm;FV.mixF=fm;
  const mk=(side,n)=>{const m=side==='m'?mm:fm,arr=[];for(let i=0;i<n;i++){const col=i%14,row=Math.floor(i/14),r=Math.random();
    arr.push({col,row,jx:Math.random()*4-2,jy:Math.random()*4-2,ph:Math.random()*6,cav:r<m.q,gun:r>=m.q&&r<m.q+m.h,dead:0});}
    arr.sort((x,y)=>(y.gun-x.gun)||(x.cav-y.cav));arr.forEach((f,i)=>{f.col=i%14;f.row=Math.floor(i/14);});return arr;};
  const nf=v=>Math.max(14,Math.min(126,Math.round(v*9)));
  FV.figs.m=mk('m',nf(F.m0));FV.figs.f=mk('f',nf(F.f0));FV.n0m=FV.figs.m.length;FV.n0f=FV.figs.f.length;
  $('#fight').classList.remove('off');renderFight(true);
}
function closeFight(){if(FV&&G.fights&&G.fights[FV.cell]){G.fightHide=G.fightHide||{};G.fightHide[FV.cell]=1;}FV=null;$('#fight').classList.add('off');}
function fightSides(F){
  const here=G.armies.filter(a=>a.at===F.cell);
  const ming=here.filter(a=>a.side===1),foe=here.filter(a=>a.side!==1);
  return{ming,foe,mm:ming.reduce((s,a)=>s+a.men,0),fm:foe.reduce((s,a)=>s+a.men,0),
    mor:ming.length?ming.reduce((s,a)=>s+a.mor*a.men,0)/Math.max(.01,ming.reduce((s,a)=>s+a.men,0)):0,
    fmor:foe.length?foe.reduce((s,a)=>s+a.mor*a.men,0)/Math.max(.01,foe.reduce((s,a)=>s+a.men,0)):0,
    pm:ming.reduce((s,a)=>s+power(a),0),pf:foe.reduce((s,a)=>s+power(a),0)};
}
let fightHTMLKey='';
function sideMix(list){const t=list.reduce((s,a)=>s+a.men,0);if(!t)return{b:1,q:0,h:0};return list.reduce((m,a)=>{const x=mixOf(a);for(const k in m)m[k]+=x[k]*a.men/t;return m;},{b:0,q:0,h:0});}
function fightNotes(F,S){const N=[],cell=F.cell,r=RUG[cell];
  const mm=sideMix(S.ming),fm=sideMix(S.foe),st=F.stance;
  if(r===0){if(fm.q>mm.q+.15)N.push(['r',`平原利骑，敌骑${Math.round(fm.q*100)}%占优`]);else if(mm.q>fm.q+.15)N.push(['g','平原利骑，我军骑兵占优']);}
  if(r===2){if(fm.q>.4)N.push(['g','山地险隘，敌骑难展']);if(mm.q>.4)N.push(['r','山地险隘，我骑难展']);}
  if(isRain(cell)&&mm.h>.1)N.push(['r','梅雨连绵，火器难发']);
  else if(mm.h>.12&&(st==='hold'||defCity(S.ming[0]||{side:1},cell)))N.push(['g',`火器成阵${fm.q>.3?'，敌骑冲不动':''}`]);
  if(G.cs[cell].o===1&&G.cs[cell].fort>=3)N.push(['g',`凭城而战（城防 ${G.cs[cell].fort}）`]);
  {const k=mingCoord(S.ming,cell);if(k<1)N.push(['r',`${S.ming.filter(a=>a.side===1).length} 路兵马同处一地，诸将互不统属（战力 ×${k.toFixed(2)}）· 派持尚方剑者或督抚领兵可改善`]);}
  if(S.foe.some(a=>a.side===2)){const f=jinFear(cell);if(f<1)N.push(['r',`出城野战，官军畏虏如虎（战力 ×${f.toFixed(2)}）· 练兵、火器、常备兵可渐渐改掉`]);}
  const starv=S.ming.filter(a=>a.food<=0),cut=S.ming.filter(a=>!a.line),owe=S.ming.filter(a=>a.arrears>0);
  if(starv.length)N.push(['r','我军断粮，战力 −30%']);else if(cut.length)N.push(['r',`粮道被断，余粮 ${Math.floor(Math.min(...cut.map(a=>a.food)))} 日`]);
  else{const low=S.ming.filter(a=>a.food<15);if(low.length)N.push(['y',`军粮仅余 ${Math.floor(Math.min(...low.map(a=>a.food)))} 日`]);}
  if(owe.length)N.push(['r',`欠饷 ${Math.max(...owe.map(a=>a.arrears))} 月，军心浮动`]);
  if(season()==='冬'&&isNorthZ(CELLS[cell].zone))N.push(['y','严冬苦寒']);
  if(G.emp&&S.ming.some(a=>a.id===G.emp.army))N.push(['g','天子亲临，士气倍增']);
  return N;}
function renderFight(force){
  const P=$('#fight');if(!FV){P.classList.add('off');return;}
  const F=G.fights&&G.fights[FV.cell],c=CELLS[FV.cell];
  const others=Object.keys(G.fights||{}).filter(k=>+k!==FV.cell);
  if(!F&&!FV.result){closeFight();return;}
  const S=F?fightSides(F):null;
  const key=F?[F.days,F.stance,F.cd,S.mm.toFixed(1),S.fm.toFixed(1),Math.round(S.mor),Math.round(S.fmor),others.length,Math.floor(S.ming[0]?.food||0),G.privy.toFixed(0)].join('|'):'end';
  if(!force&&key===fightHTMLKey)return;fightHTMLKey=key;
  const lead=S&&S.ming.map(a=>chById(a.lead)).find(Boolean),foeName=F?(F.side===2?G.jin.name:SIDE[F.side].n):'';
  const ratio=S?S.pm/Math.max(.01,S.pm+S.pf):.5;
  P.querySelector('.fh').innerHTML=`<b>${c.name}之战</b><span>${F?`第 ${F.days} 日 · ${RUGN[RUG[FV.cell]]}${season()?' · '+(season()==='冬'?'严冬':'梅雨'):''}`:'战罢'}</span>
    ${others.length?`<button class="sm" onclick="openFight(${others[0]})">他处战事 ${others.length}</button>`:''}<button class="x" onclick="closeFight()">×</button>`;
  P.querySelector('.fl').innerHTML=S?`${lead?`<img class="pt" src="${portraitURL(lead)}">`:''}<div><b>${S.ming.map(a=>a.n).join('、')||'官军'}</b><div>${menStr(S.mm)} · 士气 ${bar(S.mor,100,tone2(S.mor))}</div><div class="mx">${mixBar(sideMix(S.ming))}<span>${mixText(sideMix(S.ming))}</span></div></div>`:'';
  P.querySelector('.fr2').innerHTML=S?`<div><b>${S.foe.map(a=>leaderName(a)).join('、')||foeName}</b><div>${menStr(S.fm)} · 士气 ${bar(S.fmor,100,tone2(S.fmor))}</div><div class="mx"><span>${mixText(sideMix(S.foe))}</span>${mixBar(sideMix(S.foe))}</div></div>`:'';
  P.querySelector('.fx').innerHTML=S?fightNotes(F,S).map(([c,t])=>`<span class="${c}">${t}</span>`).join(''):'';
  const m0=S&&S.ming.slice().sort((x,y)=>y.men-x.men)[0];
  P.querySelector('.fb2').innerHTML=F&&m0?`<button onclick="doKaojun(${m0.id});renderFight(true)" data-tip="kao">犒军 <small>内帑 ${fmtW(kaoCost(m0))}</small></button><button onclick="callAid(${F.cell})">调援</button>
    <button ${!m0.line||m0.food>=(m0.foodCap||FOOD_CAP)-2?'disabled':''} onclick="doYunliang(${m0.id});renderFight(true)">运粮 <small>${m0.line?fmtW(yunCost(m0))+' 万两':'粮道断'}</small></button><span class="fd">军粮 <b class="${m0.food<10?'r':m0.food<25?'y':''}">${Math.floor(m0.food)}</b> 日</span>`:'';
  P.querySelector('.fo').innerHTML=S?`<i style="width:${ratio*100}%"></i><span>${oddsText(S.pm/Math.max(.01,S.pf))}</span>`:'';
  P.querySelector('.fb').innerHTML=F?`<button class="${F.stance==='die'?'on':''}" onclick="setStance('die')" data-tip="st:die">死 战</button><button ${F.cd>0?'disabled':''} onclick="setStance('charge')" data-tip="st:charge">冲 锋${F.cd>0?`<small>${F.cd}日</small>`:''}</button>
    <button class="${F.stance==='hold'?'on':''}" onclick="setStance('hold')" data-tip="st:hold">坚 守</button><button class="alt" onclick="setStance('retreat')" data-tip="st:retreat">撤 退</button>`
    :`<div class="res ${FV.result.win?'w':'l'}">${FV.result.sub}</div>`;
}
const STANCE_TIP={die:'<b>死战</b><br>敌我伤亡都加大，官军士气不易崩。<br>兵多、士气高时用。',charge:'<b>冲锋</b><br>一日之内伤敌翻倍，自身伤亡也加三成。<br>用后须整顿十日。',hold:'<b>坚守</b><br>伤敌减少，自身伤亡与士气损失也减少。<br>等援军时用。',retreat:'<b>撤退</b><br>有序退往邻近城池，只折损少许兵马。<br>比溃败强得多。'};
function drawFight(now){
  if(!FV)return;const cv=$('#fightcv');if(!cv)return;
  const F=G.fights&&G.fights[FV.cell];
  if(!F&&FV.result&&now-FV.endAt>4500){closeFight();return;}
  const d=Math.min(2,devicePixelRatio||1),W=cv.clientWidth,H=cv.clientHeight;if(cv.width!==W*d){cv.width=W*d;cv.height=H*d;}
  const x=cv.getContext('2d');x.setTransform(d,0,0,d,0,0);
  const winter=season()==='冬'&&isNorthZ(CELLS[FV.cell].zone),side=F?F.side:(FV.lastSide||2);if(F)FV.lastSide=F.side;
  // 地
  const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,winter?'#c9ccc8':'#9aa27a');g.addColorStop(.35,winter?'#e4e6e2':'#7a8a52');g.addColorStop(1,winter?'#cfd2cc':'#5a6a3a');x.fillStyle=g;x.fillRect(0,0,W,H);
  x.fillStyle=winter?'rgba(150,160,170,.5)':'rgba(90,100,70,.55)';x.beginPath();x.moveTo(0,H*.3);for(let i=0;i<=10;i++)x.lineTo(i*W/10,H*.3-((i*37)%23)-6);x.lineTo(W,H*.36);x.lineTo(0,H*.36);x.fill();
  if(RUG[FV.cell]){x.fillStyle='rgba(90,74,50,.5)';for(const[mx,ms]of[[W*.15,1],[W*.8,1.3]]){x.beginPath();x.moveTo(mx-40*ms,H*.33);x.lineTo(mx,H*.12);x.lineTo(mx+45*ms,H*.33);x.fill();}}
  const fort=G.cs[FV.cell].fort>=4;
  if(fort){const own=G.cs[FV.cell].o,wx=own===1?20:W-58;x.fillStyle='#7a6a52';x.fillRect(wx,H*.3,38,H*.62);x.fillStyle='#5a4a36';for(let i=0;i<7;i++)x.fillRect(wx-3,H*.3+i*H*.09,6,6);}
  // 兵
  const S=F?fightSides(F):null;
  const tgtM=S?Math.round(FV.n0m*Math.min(1,S.mm/Math.max(.01,F.m0))):FV.figs.m.filter(f=>!f.dead).length;
  const tgtF=S?Math.round(FV.n0f*Math.min(1,S.fm/Math.max(.01,F.f0))):FV.figs.f.filter(f=>!f.dead).length;
  const t=(now-FV.t0)/1000,clash=Math.min(1,t/2.2);
  const routM=FV.result&&!FV.result.win,routF=FV.result&&FV.result.win;
  const surge=FV.surge&&now-FV.surge<1200?Math.sin((now-FV.surge)/1200*Math.PI)*26:0;
  const place=(f,i,isM)=>{const dir=isM?1:-1,front=W/2-dir*10;
    let px=front-dir*(f.row*9+8)-dir*(1-clash)*(W*.3)+f.jx+(isM?surge:0);
    const py=H*.42+f.col*(H*.5/14)+f.jy+(f.row%2)*3;
    if((isM&&routM)||(!isM&&routF)){const k=(now-FV.endAt)/1000;px-=dir*k*60*(1+f.ph*.2);}
    if(f.row===0&&clash>=1&&!FV.result)px+=Math.sin(now/120+f.ph)*2.5*dir;
    return[px,py];};
  const kill=(arr,tgt,isM)=>{let alive=arr.filter(f=>!f.dead);tgt=Math.max(0,tgt||0);while(alive.length>tgt){const fr=alive.filter(f=>f.row===Math.min(...alive.map(a=>a.row)));const v=fr[Math.floor(Math.random()*fr.length)];v.dead=1;
      const[px,py]=place(v,0,isM);FV.corpses.push({x:px,y:py,c:isM?'#7a2a20':'#2a3038',a:Math.random()*3});if(FV.corpses.length>260)FV.corpses.shift();alive=arr.filter(f=>!f.dead);}
    // 补位：后排前移
    const rows=[...new Set(alive.map(f=>f.row))].sort((a,b)=>a-b);rows.forEach((r,i)=>{for(const f of alive)if(f.row===r)f.row=i;});};
  if(!FV.result){kill(FV.figs.m,tgtM,true);kill(FV.figs.f,tgtF,false);}
  for(const c of FV.corpses){x.save();x.translate(c.x,c.y);x.rotate(c.a);x.fillStyle=c.c;x.globalAlpha=.55;x.fillRect(-4,-1,8,2.5);x.restore();}
  x.globalAlpha=1;
  const MCOL='#b0352a',FCOL=side===2?'#d8c040':side===3?'#9a6a2a':SIDE[side]?SIDE[side].seal:'#9a6a2a';
  const drawFig=(f,isM)=>{if(f.dead)return;const[px,py]=place(f,0,isM);const bob=Math.sin(now/180+f.ph)*(clash<1||FV.result?1.2:.6);
    if(f.cav){x.fillStyle=isM?'#5a3a2a':'#3a2a1a';x.fillRect(px-5,py+bob-1,11,5);x.fillStyle=isM?MCOL:(side===2?['#d8c040','#e8e8e8','#c0402e','#3a5a9a'][f.col%4]:FCOL);x.fillRect(px-1,py+bob-7,3,6);x.fillStyle='#e8d2b0';x.fillRect(px-1,py+bob-9,3,2);}
    else{x.fillStyle=isM?MCOL:(side===2?['#d8c040','#e8e8e8','#c0402e','#3a5a9a'][f.col%4]:FCOL);x.fillRect(px-1.5,py+bob-6,3,7);x.fillStyle='#e8d2b0';x.fillRect(px-1.5,py+bob-8.5,3,2.5);
      x.strokeStyle=f.gun?'#555':'#2a2018';x.lineWidth=1;x.beginPath();if(f.gun){x.moveTo(px+(isM?1:-1),py+bob-4);x.lineTo(px+(isM?7:-7),py+bob-5);}else{x.moveTo(px+(isM?2:-2),py+bob-3);x.lineTo(px+(isM?6:-6),py+bob-9);}x.stroke();}};
  for(const f of FV.figs.f)drawFig(f,false);for(const f of FV.figs.m)drawFig(f,true);
  // 旗
  const flag=(fx,col,txt,tc)=>{x.strokeStyle='#2a1a10';x.lineWidth=1.6;x.beginPath();x.moveTo(fx,H*.4);x.lineTo(fx,H*.16);x.stroke();x.fillStyle=col;x.beginPath();x.moveTo(fx,H*.16);x.lineTo(fx+(fx<W/2?24:-24),H*.2);x.lineTo(fx,H*.26);x.fill();x.fillStyle=tc;x.font='bold 10px serif';x.textAlign='center';x.fillText(txt,fx+(fx<W/2?9:-9),H*.22);};
  const mx=W/2-10-(1-clash)*W*.3-60,fxp=W/2+10+(1-clash)*W*.3+60;
  if(!routM)flag(mx,MCOL,'明','#fff');if(!routF)flag(fxp,FCOL,side===2?(G.jin.name==='清'?'清':'金'):side===3?(F?.fN?.[0]||'寇').slice(0,1):SIDE[side].n.slice(0,1),side===2||side===3?'#222':'#fff');
  // 硝烟、箭矢
  if(!FV.result&&clash>=1){
    const rain=isRain(FV.cell),mh=(FV.mixM?.h||.1)*(rain?.2:1),fh=(FV.mixF?.h||0)*(rain?.2:1);
    if(Math.random()<mh*1.6){const g=FV.figs.m.filter(f=>f.gun&&!f.dead);if(g.length){const f=g[Math.floor(Math.random()*g.length)],[gx,gy]=place(f,0,true);FV.puffs.push({x:gx+5,y:gy-5,r:3,a:.6});}}
    if(Math.random()<fh*1.6){const g=FV.figs.f.filter(f=>f.gun&&!f.dead);if(g.length){const f=g[Math.floor(Math.random()*g.length)],[gx,gy]=place(f,0,false);FV.puffs.push({x:gx-5,y:gy-5,r:3,a:.6});}}
    if(Math.random()<.25)FV.shots.push({x:W/2+40+Math.random()*60,y:H*.45+Math.random()*H*.4,vx:-(3+Math.random()*2),vy:-(1+Math.random()),l:22});
    if(rain&&Math.random()<.9)for(let i=0;i<3;i++)FV.shots.push({x:Math.random()*W,y:0,vx:-.5,vy:7,l:18,rain:1});
    if(has('hongyi')&&Math.random()<.03)FV.puffs.push({x:30+Math.random()*30,y:H*.5,r:10,a:.8,flash:1});}
  for(const p of FV.puffs){p.r+=.35;p.a-=.006;p.x+=.2;if(p.flash&&p.a>.7){x.fillStyle='rgba(255,200,90,.8)';x.beginPath();x.arc(p.x,p.y,p.r*.6,0,7);x.fill();}
    x.fillStyle=`rgba(235,232,222,${Math.max(0,p.a)})`;x.beginPath();x.arc(p.x,p.y,p.r,0,7);x.fill();}
  FV.puffs=FV.puffs.filter(p=>p.a>0);
  x.lineWidth=1;for(const s of FV.shots){x.strokeStyle=s.rain?'rgba(200,210,225,.5)':'rgba(40,30,20,.75)';x.beginPath();x.moveTo(s.x,s.y);x.lineTo(s.x-s.vx*2,s.y-s.vy*2);x.stroke();s.x+=s.vx;s.y+=s.vy;s.vy+=.12;s.l--;}
  FV.shots=FV.shots.filter(s=>s.l>0);
  // 姿态光
  if(F&&F.stance==='die'){x.fillStyle='rgba(200,40,20,.12)';x.fillRect(0,0,W/2,H);}
  if(F&&F.stance==='hold'){x.strokeStyle='rgba(240,220,160,.6)';x.lineWidth=2;x.beginPath();x.moveTo(W/2-22,H*.4);x.lineTo(W/2-22,H*.95);x.stroke();}
  if(FV.result){x.fillStyle='rgba(20,12,6,.35)';x.fillRect(0,0,W,H);x.fillStyle=FV.result.win?'#f3d26b':'#ef9a82';x.font='bold 26px "Songti SC",serif';x.textAlign='center';x.fillText(FV.result.title,W/2,H*.5);}
  renderFight(false);
}
