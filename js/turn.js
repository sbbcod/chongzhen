'use strict';
/* =========================================================
   崇祯 · 回合：一季一回合
   季初看邸报 → 花行动点理政 → 结束本季，地图推演九十日 → 下季邸报
   ========================================================= */
const QDAYS=90;
const AP_BY_QIN=[24,32,40],HP_BY_QIN=[3,1.5,-.5];
const apMax=()=>Math.round(AP_BY_QIN[G.pol.qin]*(G.health<40?.8:1));
const SEASON_N=m=>m<=3?'春':m<=6?'夏':m<=9?'秋':'冬';
const turnLabel=()=>`${yearName(G.y)} · ${SEASON_N(G.m)}`;
function turnInit(){
  G.turn={n:1,phase:'plan',left:0,acts:[],evs:[],battles:[],next:[],docket:[],gl:[],from:{y:G.y,m:G.m},hideAsked:{}};
  apRefill();G.gl0=G.cs.filter(s=>s.o===1).length;
  if(typeof intelInit==='function')intelInit();
  const gl=guoli();G.turn.gl.push({n:1,y:G.y,m:G.m,total:gl.total,p:gl});G.turn.glStart=gl;
}
function turnMigrate(){if(!G.turn)turnInit();G.turn.next=G.turn.next||[];G.turn.docket=G.turn.docket||[];if(G.turn.phase==='play'){G.turn.phase='plan';}}
const isPlay=()=>!!(G&&G.turn&&G.turn.phase==='play');

/* ---------- 结束本季 ---------- */
function endTurn(){
  const T=G.turn;if(!T||T.phase!=='plan'||G.over||!G.started)return;
  const must=T.docket.filter(d=>d.must&&!d.done);
  if(must.length){toast(`尚有 ${must.length} 件大事待裁决`);openDibao();return;}
  for(const d of T.docket)if(!d.done)lapse(d,true);
  if(G.energy<=3){G.health-=2;logMsg('一季之间夙夜不休，龙体劳损','dim');}
  closeSheet();if(typeof closeFight==='function'&&FV)closeFight();
  T.docket=[];T.evs=[];T.battles=[];T.from={y:G.y,m:G.m};T.glStart=guoli();T.logMark=G.logs[0]||null;
  T.left=QDAYS;T.phase='play';G.paused=false;T.played=T.acts;T.acts=[];
  if(typeof sfx==='function')sfx('send');refresh();
}
function playStep(){const emp=G.emp&&G.fights&&G.fights[army(G.emp.army)?.at];return emp?.3:.055;}
// 推演中的事件：独一选项的直接生效、记入邸报；要你拿主意的，压到下季的御案上
const URGENT=new Set(['capitalAlarm','capitalSiege','fled']);
function routeQueue(){
  const T=G.turn;
  while(G.queue.length){const q=G.queue.shift(),E=EV[q.id];if(!E)continue;
    let text='',opts=[];try{text=E.text(q.ctx);opts=E.opts(q.ctx);}catch(e){continue;}
    // 京师告急、被围：立刻打断推演，当场处置，不能拖到下一季
    if(URGENT.has(q.id)&&T.phase==='play'){(G.urgentQ=G.urgentQ||[]).push(q);continue;}
    if(INFO_ONLY.has(q.id)){T.evs.push({id:q.id,title:E.title,kick:E.kick||'',text,d:''});continue;}
    if(T.next.some(d=>d.q.id===q.id&&JSON.stringify(d.q.ctx)===JSON.stringify(q.ctx)))continue;
    if(opts.length<=1){try{opts[0]&&opts[0].fx();}catch(e){console.error(e);}
      T.evs.push({id:q.id,title:E.title,kick:E.kick||'',text,d:opts[0]?.d||''});continue;}
    T.next.push({q,text0:text,title:E.title,kick:E.kick||'',must:isMust(q.id),defer:0,day:G.day});
  }
}
let MUST=null;const INFO_ONLY=new Set(['capitalAlarm']);
function isMust(id){if(!MUST)MUST=new Set([...HISTORY.filter(h=>!h.rep).map(h=>h.id),'capitalSiege','mutiny','fengyangBurn','kongJin']);return MUST.has(id);}
function finishPlay(){
  const T=G.turn;T.phase='plan';G.paused=true;T.n++;
  G.health=clamp(G.health+HP_BY_QIN[G.pol.qin],0,100);apRefill();
  T.docket=T.next;T.next=[];T.hideAsked={};
  const gl=guoli();T.gl.push({n:T.n,y:G.y,m:G.m,total:gl.total,p:gl});
  const news=[];for(const l of G.logs){if(l===T.logMark)break;if(['good','bad','ming'].includes(l.kind)&&news.length<16)news.push(l);}
  T.dibao={n:T.n,from:T.from,to:{y:G.y,m:G.m},g0:T.glStart,g1:gl,evs:T.evs,battles:T.battles,acts:T.played||[],fz:typeof fzReportLines==='function'?fzReportLines():[],news:news.reverse(),pend:(G.lagFights||[]).length};
  T.evs=[];T.battles=[];T.played=[];
  if(G.health<=0)return gameOver('sick');
  saveGame(true);refresh();openDibao();if(typeof sfx==='function')sfx('gong');
}

/* ---------- 国力 ---------- */
const GL_PARTS=[['fin','财政',.15],['mil','军力',.18],['mor','民心',.2],['land','疆土',.15],['gov','朝政',.14],['ext','外患',.18]];
function guoli(){
  const L=G.ledger||computeLedger();
  const fin=clamp(50+(L.tin-L.tout)*3+Math.min(G.tre,400)/20+Math.min(G.privy,600)/80-(G.oweTot||0)/4,0,100);
  const mingP=G.armies.filter(a=>a.side===1).reduce((s,a)=>s+power(a),0);
  const foeP=G.armies.filter(a=>hostile(1,a.side)).reduce((s,a)=>s+power(a),0)+(G.flags.jinDead?0:G.jin.pool*2*G.jin.mult);
  const mil=clamp(100*mingP/(mingP+foeP*.9+1),0,100);
  let pm=0,pg=0,w=0;for(const z in G.prov){const p=G.prov[z];pm+=p.mor*p.pop;pg+=p.grain*p.pop;w+=p.pop;}
  const mor=clamp(pm/w*.75+pg/w*.25,0,100);
  const own=G.cs.filter(s=>s.o===1).length,land=clamp(100*own/(G.gl0||own),0,100);
  const fa=Object.values(G.fac).reduce((s,f)=>s+f.op,0)/Object.keys(G.fac).length;
  const gov=clamp(G.auth*.4+avgGov()*.4+fa*.2,0,100);
  const jinM=G.flags.jinDead?0:(G.armies.filter(a=>a.side===2).reduce((s,a)=>s+a.men,0)+G.jin.pool)*G.jin.mult/1.7;
  const ext=clamp(100-jinM*1.6-kouMen()*.9,0,100);
  const P={fin,mil,mor,land,gov,ext};P.total=GL_PARTS.reduce((s,[k,,w])=>s+P[k]*w,0);return P;
}
const glArrow=d=>Math.abs(d)<.05?'<span class="m">±0</span>':d>0?`<span class="g">▲${d.toFixed(1)}</span>`:`<span class="r">▼${(-d).toFixed(1)}</span>`;
function radarSVG(P,P0,size=220){
  const c=size/2,r=size/2-30,n=GL_PARTS.length,pt=(i,v)=>{const a=-Math.PI/2+i*2*Math.PI/n;return[c+Math.cos(a)*r*v/100,c+Math.sin(a)*r*v/100];};
  const poly=(Q,cls)=>`<polygon class="${cls}" points="${GL_PARTS.map(([k],i)=>pt(i,Q[k]).join(',')).join(' ')}"/>`;
  let s=`<svg class="radar" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">`;
  for(const g of[25,50,75,100])s+=`<polygon class="grid" points="${GL_PARTS.map((_,i)=>pt(i,g).join(',')).join(' ')}"/>`;
  GL_PARTS.forEach(([k,n2],i)=>{const[x,y]=pt(i,100),[lx,ly]=pt(i,122);s+=`<line class="grid" x1="${c}" y1="${c}" x2="${x}" y2="${y}"/><text x="${lx}" y="${ly+4}" text-anchor="middle">${n2} ${P[k].toFixed(0)}</text>`;});
  if(P0)s+=poly(P0,'old');s+=poly(P,'now');return s+'</svg>';
}
function lineSVG(H,w=420,h=150){
  if(H.length<2)return'<p class="m">再过几季，这里会画出国势的走势。</p>';
  const xs=i=>24+i*(w-34)/(H.length-1),ys=v=>h-18-(v/100)*(h-30);
  let s=`<svg class="gline" viewBox="0 0 ${w} ${h}" width="100%" height="${h}">`;
  for(const g of[25,50,75])s+=`<line class="grid" x1="24" x2="${w-10}" y1="${ys(g)}" y2="${ys(g)}"/><text x="2" y="${ys(g)+4}">${g}</text>`;
  s+=`<polyline class="now" points="${H.map((g,i)=>xs(i)+','+ys(g.total)).join(' ')}"/>`;
  H.forEach((g,i)=>{if(g.m<=3&&(i===0||H[i-1].y!==g.y))s+=`<text x="${xs(i)}" y="${h-3}" text-anchor="middle">${g.y-1627}</text>`;});
  const last=H[H.length-1];s+=`<circle cx="${xs(H.length-1)}" cy="${ys(last.total)}" r="3.5" class="dot"/>`;
  return s+'</svg>';
}
function openGuoli(){
  const T=G.turn,P=guoli(),prev=T.gl.length>1?T.gl[T.gl.length-2].p:null;
  openSheet(`<div class="kick">${turnLabel()} · 第 ${T.n} 季</div><h2>国 势</h2><p class="lead">大明此刻的家底，合六项而成一个数。五十上下是勉强支撑，三十以下就是亡国之象。</p>
    <div class="glwrap">${radarSVG(P,prev)}<table class="led">${GL_PARTS.map(([k,n,w])=>`<tr><td>${n}<span class="m"> ×${w}</span></td><td>${bar(P[k],100,tone2(P[k]))}</td><td><b>${P[k].toFixed(0)}</b></td><td>${prev?glArrow(P[k]-prev[k]):''}</td></tr>`).join('')}
      <tr><td><b>国势</b></td><td></td><td><b>${P.total.toFixed(1)}</b></td><td>${prev?glArrow(P.total-T.gl[T.gl.length-2].total):''}</td></tr></table></div>
    <h5>历季走势</h5>${lineSVG(T.gl)}
    <p class="hint">财政：太仓、内帑、收支与欠饷 · 军力：官军战力对敌军战力 · 民心：各省民心与存粮 · 疆土：大明城池 · 朝政：皇威、吏治、派系 · 外患：八旗与流寇的兵力。</p>
    <div class="foot"><span></span><button class="btn" onclick="closeSheet()">知 道 了</button></div>`);
}

/* ---------- 一道旨意的反馈 ---------- */
function snapState(){const pr={};for(const z in G.prov)pr[z]={mor:G.prov[z].mor,grain:G.prov[z].grain};
  return{tre:G.tre,privy:G.privy,auth:G.auth,susp:G.susp,mor:avgMor(),gl:guoli().total,fac:Object.fromEntries(Object.entries(G.fac).map(([k,f])=>[k,f.op])),pr,men:G.armies.filter(a=>a.side===1).reduce((s,a)=>s+a.men,0)};}
function diffState(a,b){const L=[],f=(n,x,y,u='',lim=.5,bad)=>{const d=y-x;if(Math.abs(d)<lim)return;L.push({t:`${n} ${fmtN(x)}→${fmtN(y)}${u}`,good:bad?d<0:d>0});};
  f('太仓',a.tre,b.tre,'',1);f('内帑',a.privy,b.privy,'',1);f('皇威',a.auth,b.auth);f('猜忌',a.susp,b.susp,'',.5,1);f('天下民心',a.mor,b.mor,'',.3);
  f('官军',a.men,b.men,' 万',.05);
  for(const z in b.pr){f(`${z}民心`,a.pr[z].mor,b.pr[z].mor,'',1);f(`${z}存粮`,a.pr[z].grain,b.pr[z].grain,'',2);}
  for(const k in b.fac)f(`${FACTIONS[k].n}`,a.fac[k],b.fac[k],'',1);
  const g=b.gl-a.gl;if(Math.abs(g)>=.05)L.unshift({t:`国势 ${g>0?'+':''}${g.toFixed(1)}`,good:g>0,gl:1});
  return L;}
const fmtN=v=>Math.abs(v)>=100?v.toFixed(0):Math.abs(v)>=10?v.toFixed(0):v.toFixed(1);
let ACT=null;
function actBegin(){if(!G||!G.turn||ACT)return;ACT={s:snapState(),log:G.logs[0],why:null};setTimeout(actEnd,0);}
function actWhy(t){if(ACT)ACT.why=t;}
function actEnd(){const A=ACT;ACT=null;if(!A||!G.turn)return;
  const s=snapState(),ch=diffState(A.s,s),i=G.logs.indexOf(A.log);
  const label=(i<0?G.logs.slice(0,1):G.logs.slice(0,i)).map(l=>l.text).reverse().join('；')||'旨意已下';
  G.turn.acts.push({label,ch,why:A.why});showFeedback(label,ch,A.why);}
function showFeedback(label,ch,why){
  const F=document.getElementById('actfb');if(!F)return;
  F.innerHTML=`<b>${esc(label)}</b>${why?`<div class="why">${esc(why)}</div>`:''}<div class="chs">${ch.length?ch.slice(0,9).map(c=>`<span class="${c.good?'g':'r'}${c.gl?' gl':''}">${c.t}</span>`).join(''):'<span class="m">眼下看不出变化，后效要等几季</span>'}</div>`;
  F.classList.remove('off');F.style.animation='none';void F.offsetWidth;F.style.animation='';clearTimeout(showFeedback.t);showFeedback.t=setTimeout(()=>F.classList.add('off'),5200);}

/* ---------- 在途之事 ---------- */
function ongoing(){const L=[];
  for(const t in G.ref.act){const r=G.ref.act[t];if(r){const R=REF[r.id],left=Math.max(0,(100-r.prog)/(100/R.mo*reformSpeed(t)));L.push(`改革「${R.n}」推行中 · ${r.prog.toFixed(0)}% · 约 ${Math.ceil(left/3)} 季`);}}
  for(const m of G.musters)L.push(`${CELLS[m.cell].name}募兵 ${menStr(m.men)} · ${Math.max(1,Math.ceil((m.due-G.day)/90))} 季内成军`);
  if(G.tj&&G.tj.gw&&G.tj.gw.act)L.push(`格物院造「${GEWU[G.tj.gw.act.k].n}」· ${Math.floor(G.tj.gw.act.prog)}%`);
  for(const a of G.armies)if(a.side===1&&a.pend)L.push(`旨意在途：${a.n} · ${Math.max(0,a.pend.due-G.day)} 日后送达`);
  if(G.emp){const e=army(G.emp.army);if(e)L.push(`御驾亲征 · 驻跸${e.n}（每月皇威、精力有耗）`);}
  if(G.peace)L.push(`与${G.jin.name}和约 · 尚余 ${Math.ceil((G.peace.until-G.day)/90)} 季`);
  const lev=[['liao','辽饷'],['jiao','剿饷'],['lian','练饷']].filter(([k])=>G.pol[k]).map(([,n])=>n);if(lev.length)L.push(`加派 ${lev.join('、')} · 各省民心持续受损`);
  if(G.flags.shuijian)L.push('税监在江南 · 每月 +6 万两，江南民心、东林好感持续下降');
  if(G.fz)for(const z in G.fz){const f=G.fz[z];const s=[f.pol!=='none'?FZ_POL[f.pol].n:'',f.tax!=='chang'?FZ_TAX[f.tax].n:''].filter(Boolean);if(s.length)L.push(`${z}：${s.join('、')}（${xfDesc(z)}）`);}
  if(G.pacified.length)L.push(`受抚流寇 ${G.pacified.length} 股 · 观察中，可能复叛`);
  const lf=(G.lagFights||[]).length;if(lf)L.push(`${lf} 处战事的军报尚在路上`);
  return L;}

/* ---------- 邸报 ---------- */
function openDibao(){
  const T=G.turn,D=T.dibao;
  const dk=T.docket.map((d,i)=>({d,i})).filter(x=>!x.d.done);
  const must=dk.filter(x=>x.d.must).length;
  let h=`<div class="kick">${D?`${yearName(D.from.y)}${MONTHS[D.from.m-1]} — ${yearName(D.to.y)}${MONTHS[D.to.m-1]}`:turnLabel()} · 第 ${T.n} 季</div><h2>邸 报</h2>`;
  if(D){
    h+=`<div class="dbgl" onclick="openGuoli()">${radarSVG(D.g1,D.g0,170)}<div><div class="big">国势 <b>${D.g1.total.toFixed(1)}</b> ${glArrow(D.g1.total-D.g0.total)}</div>
      <div class="m">${GL_PARTS.map(([k,n])=>`${n} ${D.g1[k].toFixed(0)}${Math.abs(D.g1[k]-D.g0[k])>=1?(D.g1[k]>D.g0[k]?'<span class="g">↑</span>':'<span class="r">↓</span>'):''}`).join(' · ')}</div>
      <div class="m">太仓 ${fmtW(G.tre)} 万两 · 内帑 ${fmtW(G.privy)} · 皇威 ${G.auth.toFixed(0)} · 行动点 ${G.energy.toFixed(0)}</div></div></div>`;
    if(D.acts.length||D.fz.length)h+=`<h5>上季诏令之效</h5>`+D.acts.map(a=>`<div class="act"><b>${esc(a.label)}</b>${a.why?`<span class="why">${esc(a.why)}</span>`:''}<div class="chs">${a.ch.slice(0,7).map(c=>`<span class="${c.good?'g':'r'}">${c.t}</span>`).join('')||'<span class="m">当时看不出变化</span>'}</div></div>`).join('')+D.fz.map(t=>`<div class="act"><span>${esc(t)}</span></div>`).join('');
    h+=`<h5>军报</h5>`+(D.battles.length?D.battles.map(r=>`<div class="bt ${r.win?'w':'l'}"><b>${r.title}</b><span>${r.sub}</span><span class="m">${(r.day!=null?Math.max(0,Math.round((G.day-r.day)/30)):0)?'（'+Math.round((G.day-r.day)/30)+' 月前之事）':''}</span></div>`).join(''):'<p class="m">本季无大战军报送到。</p>')+(D.pend?`<p class="m">另有 ${D.pend} 处战事，驿马未至，胜负未明。</p>`:'');
    if(D.evs.length)h+=`<h5>要事</h5>`+D.evs.map(e=>`<details class="ev"><summary><b>${e.title}</b> <span class="m">${e.kick}</span>${e.d?` <span class="fx">${fxChips(e.d)}</span>`:''}</summary><div class="lead">${e.text}</div></details>`).join('');
    if(D.news.length)h+=`<h5>各地奏报</h5>`+D.news.map(l=>`<div class="lg ${l.kind}"><span>${l.t}</span>${esc(l.text)}</div>`).join('');
  }
  const og=ongoing();if(og.length)h+=`<h5>在途之事</h5>`+og.map(t=>`<div class="og">${esc(t)}</div>`).join('');
  h+=`<h5>御案 <small>${dk.length?`${dk.length} 件待批${must?`，其中 <span class="r">${must} 件须裁决</span>`:''} · 奏疏批阅每件行动点 2，大事不计`:'已批完'}</small></h5>`;
  h+=dk.map(({d,i})=>`<div class="dk ${d.must?'must':''}"><div><b>${d.title}</b> <span class="m">${d.kick}${d.defer?' · 交部议后再奏':''}</span></div><button class="sm ${d.must?'gold':''}" onclick="openDocket(${i})">${d.must?'裁 决':'批 阅'}</button></div>`).join('')||'<p class="m">御案已空。</p>';
  h+=`<div class="foot"><span class="m">未批的奏疏，结束本季时一律「留中不发」。</span><button class="btn" onclick="closeSheet()">入 朝 理 政</button></div>`;
  openSheet(h,'dibao');
}
function openDocket(i){const d=G.turn.docket[i];if(!d||d.done)return;closeSheet();
  const E=EV[d.q.id];
  // 压了一季的奏疏，所奏之事可能已不成立（人已死、地已失）：不再呈上
  let stale=false;try{stale=!!(E&&E.cond&&!E.cond(d.q.ctx));}catch(e){stale=true;}
  if(!E||stale){d.done=1;toast(`「${d.title}」事已过去`);openDibao();return;}
  let opts=[];try{E.text(d.q.ctx);opts=E.opts(d.q.ctx);}catch(e){opts=[];}
  if(opts.length<=1){try{opts[0]&&opts[0].fx();}catch(e){}d.done=1;toast(`「${d.title}」事已过去`);openDibao();return;}
  showEvent(d.q,i);}
function lapse(d,auto){d.done=1;G.auth-=.5;facShift('dl',-1);logMsg(`「${d.title}」留中不发`,'dim');}
function deferDk(d){d.done=1;G.turn.next.push({...d,done:0,defer:(d.defer||0)+1});logMsg(`「${d.title}」交部议`,'dim');}

/* ---------- 谁出的主意 ---------- */
const OPT_BY_KW=[[/剿|兵|战|守|援|勤王|攻|弹压|练|调|营|边|炮/,'bing'],[/赈|饷|税|帑|太仓|课|银|粮|钱|盐|矿|商/,'hu'],[/劾|贪|狱|问罪|抄|查/,'yushi'],[/罢|任|吏|考|铨/,'li'],[/祭|天|罪己|赦|礼|科|士|学/,'rites'],[/河|修|工|城|堤|水利/,'gong'],[/厂|缉|密/,'dongchang']];
function optBy(opts){const used=new Set();return opts.map(o=>{
  if(o.gen||(!o.d&&!/罢|杀|斩|赏|发|诏|抚|剿/.test(o.t)))return null;
  const s=o.t+' '+(o.d||'');let k='shoufu';for(const[re,kk]of OPT_BY_KW)if(re.test(s)){k=kk;break;}
  if(used.has(k))k=used.has('shoufu')?'cifu':'shoufu';
  let c=chById(G.off[k]);
  if(c&&s.includes(c.n)&&/罢|死|斩|狱|抄|贬|斥|劾|逐/.test(s)){k=k==='shoufu'?'cifu':'shoufu';c=chById(G.off[k]);if(c&&s.includes(c.n)){k='yushi';c=chById(G.off.yushi);}}
  used.add(k);return{k,c};});}
function optCost(o){const s=o.t+' '+(o.d||'');const m=s.match(/(太仓|内帑)[^0-9，·\s]{0,3}\s*[−-]\s*(\d+)/)||s.match(/发(内帑|太仓)\s*(\d+)/);return m?{k:m[1]==='内帑'?'privy':'tre',n:+m[2],nm:m[1]}:null;}
function optBlocked(o){const c=optCost(o);if(c&&G[c.k]<c.n)return`${c.nm}不足`;return'';}
