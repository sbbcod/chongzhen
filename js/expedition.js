/* ---------- 远征：抽调诸军 → 会于一地 → 合营进兵 ----------
   史上萨尔浒分四路、松锦集八总兵十三万，都是这样凑出来的大军。
   凑兵要时间，抽走的地方会空虚，大军聚在一处吃粮也凶。 */
const EXP_FOOD=[{n:'不另筹',d:0,c:0},{n:'加筹一月',d:30,c:.6},{n:'加筹两月',d:60,c:1.4}];   // c：每万人所费万两
let EXPF=null;   // 筹划中的表单
// 动员程度：抽多少、留多少。「竭尽全力」时各地只留维持官府、看守城池的兵
const EXP_MOB=[
  {n:'自定',d:'自己拖动每支军团的抽调兵力'},
  {n:'小股抽调',d:'六十日内能到的军团各出三成',f:a=>a.men*.3,near:60},
  {n:'倾半国之兵',d:'凡能到的军团各出一半，都城之兵不动',f:(a)=>a.at===KINGS?0:a.men*.5},
  {n:'竭尽全力',d:'各地只留维持官府之兵（每处三千，都城一万），其余尽数调来 · 抽空之省民心 −4，天下骚然',f:a=>Math.max(0,a.men-(a.at===KINGS?1:.3))},
];

function expTargets(){
  const L=[{k:'none',n:'（只集结，不出征）'}];
  for(let i=0;i<G.cs.length;i++){const s=G.cs[i];
    if(s.o!==1&&s.o!==0&&hostile(1,s.o)&&(CELLS[i].wall||CELLS[i].type==='capital'||CELLS[i].type==='outpost'))
      L.push({k:'cell',cell:i,n:`攻 ${s.o===2?G.jin.name:SIDE[s.o].n} · ${CELLS[i].name}`,o:s.o});}
  for(const a of G.armies)if(hostile(1,a.side)&&a.rout<=0){const s=seenOf(a);if(!s)continue;
    L.push({k:'army',id:a.id,cell:s.at,n:`剿 ${a.side===2?G.jin.name:a.side===3?'流寇':SIDE[a.side].n}${leaderName(a)}部 约${menStr(s.men)}（${CELLS[s.at].name}）`,o:a.side});}
  return L.sort((x,y)=>(x.k==='none'?-1:y.k==='none'?1:0)||(x.o===2?-1:0)-(y.o===2?-1:0));
}
function expRallies(t){
  const ref=t&&t.cell!=null?t.cell:KINGS;
  return G.cs.map((s,i)=>i).filter(i=>G.cs[i].o===1&&(CELLS[i].wall||CELLS[i].type==='capital'||CELLS[i].type==='outpost')&&!(G.cs[i].siege&&G.cs[i].siege.side!==1))
    .map(i=>({i,d:stepsBetween(i,ref,40)})).filter(x=>x.d<99).sort((a,b)=>a.d-b.d).slice(0,8).map(x=>x.i);
}
function expEta(a,cell){if(a.at===cell)return 0;const p=findPath(a,cell);if(!p)return null;let d=0,pv=a.at;for(const j of p){d+=hopDays(pv,j,speedOf(a));pv=j;}return Math.ceil(d)+orderDelay(a);}
function expArmies(){return G.armies.filter(a=>a.side===1&&a.rout<=0&&!(G.exp&&G.exp.parts.includes(a.id)));}

function openExpPlan(){
  if(G.exp&&G.exp.state==='muster'){toast('已有一支远征军在集结');return;}
  const T=expTargets();EXPF={t:Math.min(1,T.length-1),take:{},lead:null,food:0,go:1,mob:0};
  EXPF.r=expRallies(T[EXPF.t])[0];renderExpPlan();
}
function expSet(k,v){
  if(k==='t'){EXPF.t=+v;EXPF.r=expRallies(expTargets()[EXPF.t])[0];if(EXPF.mob)return expMob(EXPF.mob);}
  else if(k==='r'&&EXPF.mob){EXPF.r=+v;return expMob(EXPF.mob);}
  else if(k==='r')EXPF.r=+v;else if(k==='lead')EXPF.lead=v===''?null:+v;else if(k==='food')EXPF.food=+v;else if(k==='go')EXPF.go=+v;
  renderExpPlan();
}
function expTake(id,v){const a=army(id);if(!a)return;EXPF.mob=0;EXPF.take[id]=Math.max(0,Math.min(a.men,+v));renderExpPlan(true);}
function expMob(v){EXPF.mob=+v;const M=EXP_MOB[EXPF.mob];
  if(M.f)for(const a of expArmies()){const d=expEta(a,EXPF.r);EXPF.take[a.id]=d==null||(M.near&&d>M.near)?0:Math.round(M.f(a)*10)/10;}
  renderExpPlan();}
function expQuick(mode){EXPF.mob=0;for(const a of expArmies())EXPF.take[a.id]=0;renderExpPlan();}
function expSummary(){
  const T=expTargets()[EXPF.t],r=EXPF.r,picks=expArmies().filter(a=>(EXPF.take[a.id]||0)>=.1);
  const men=picks.reduce((s,a)=>s+EXPF.take[a.id],0);
  const eta=picks.reduce((m,a)=>Math.max(m,expEta(a,r)??0),0);
  const F=EXP_FOOD[EXPF.food],silver=Math.round(men*F.c*10)/10;
  const warn=[];
  for(const z in G.prov){const here=G.armies.filter(a=>a.side===1&&CELLS[a.at].zone===z);if(!here.length)continue;
    const left=here.reduce((s,a)=>s+a.men-(EXPF.take[a.id]||0),0);if(left<.3&&G.prov[z].mor<50)warn.push(`${z}抽空后无兵，民心才 ${G.prov[z].mor.toFixed(0)}`);}
  const kings=G.armies.filter(a=>a.side===1&&a.at===KINGS).reduce((s,a)=>s+a.men-(EXPF.take[a.id]||0),0);
  if(kings<1)warn.unshift(`${CELLS[KINGS].name}将无野战之兵`);
  const cap=supCap(r,0);if(men>cap*1.2)warn.push(`${CELLS[r].name}约养得起 ${menStr(cap)}，聚 ${menStr(men)} 会缺粮，宜速进兵`);
  const guest=picks.filter(a=>!homeZones(a).has(CELLS[r].zone)).length;if(guest)warn.push(`${guest} 支客兵出本镇，行粮加两成五`);
  return{T,r,picks,men,eta,silver,warn};
}
function renderExpPlan(keepScroll){
  const T=expTargets(),S=expSummary(),R=expRallies(T[EXPF.t]),A=expArmies();
  const sc=keepScroll?$('#sheet').scrollTop:0;
  const gens=G.chars.filter(c=>c.st!=='dead'&&c.st!=='jail'&&c.st!=='unborn'&&c.st!=='defected'&&c.st!=='retired'&&(c.kind==='将'||c.jun>=6))
    .sort((a,b)=>b.jun-a.jun).slice(0,12);
  const opt=(v,n,cur)=>`<option value="${v}" ${String(v)===String(cur)?'selected':''}>${n}</option>`;
  const rows=A.map(a=>{const d=expEta(a,EXPF.r),v=EXPF.take[a.id]||0;
    return`<tr class="${v>=.1?'on':''}"><td><b>${a.n}</b><br><span class="m">${CELLS[a.at].name} · ${leaderName(a)}</span></td><td>${menStr(a.men)}</td>
      <td>${d==null?'<span class="r">无路</span>':d===0?'已在':`约 ${d} 日`}</td>
      <td>${d==null?'':`<input type="range" min="0" max="${a.men.toFixed(1)}" step="0.1" value="${v}" oninput="this.nextElementSibling.textContent=menStr(+this.value)" onchange="expTake(${a.id},this.value)"><span class="tv">${menStr(v)}</span>`}</td></tr>`;}).join('');
  openSheet(`<div class="kick">军务 · 远征</div><h2>筹划远征</h2>
    <p class="lead">从各镇抽调兵马，会于一地，合为一军，再由一员主帅统率进兵。凑兵要时间，抽走的地方会空虚，大军聚在一处吃粮也凶。</p>
    <div class="expf">
      <label>目标<select onchange="expSet('t',this.value)">${T.map((t,i)=>opt(i,t.n,EXPF.t)).join('')}</select></label>
      <label>集结于<select onchange="expSet('r',this.value)">${R.map(i=>opt(i,`${CELLS[i].name}（${CELLS[i].zone}）`,EXPF.r)).join('')}</select></label>
      <label>主帅<select onchange="expSet('lead',this.value)">${opt('','（自动择一闲散名将）',EXPF.lead??'')}${gens.map(c=>opt(c.id,`${c.n} · 军${c.jun}${c.army!=null?' · 现领'+(army(c.army)?.n||''):c.off?' · '+OFF[c.off].n:''}`,EXPF.lead??'')).join('')}</select></label>
      <label>粮秣<select onchange="expSet('food',this.value)">${EXP_FOOD.map((f,i)=>opt(i,`${f.n}${f.c?`（每万人 ${f.c} 万两）`:''}`,EXPF.food)).join('')}</select></label>
      <label>会齐后<select onchange="expSet('go',this.value)">${opt(1,'直接进兵',EXPF.go)}${opt(0,'原地待命',EXPF.go)}</select></label>
    </div>
    <div class="expf" style="grid-template-columns:1fr auto;align-items:end"><label>动员程度<select onchange="expMob(this.value)">${EXP_MOB.map((m,i)=>opt(i,m.n,EXPF.mob)).join('')}</select></label><button class="sm" onclick="expQuick('none')">清空</button></div>
    <div class="m" style="margin:-2px 0 6px">${EXP_MOB[EXPF.mob].d}</div>
    <table class="expt"><tr><th>军团</th><th>兵力</th><th>到集结地</th><th>抽调</th></tr>${rows}</table>
    <div class="exps"><b>合计 ${menStr(S.men)}</b> · 约 ${S.eta} 日会齐 · 军务行动点 3${S.silver?` · 粮秣 ${S.silver} 万两`:''}</div>
    ${S.warn.length?`<div class="r" style="font-size:13px;line-height:1.6">${S.warn.map(w=>'· '+w).join('<br>')}</div>`:''}
    <div class="foot"><button class="btn alt" onclick="closeSheet()">作罢</button><button class="btn" ${S.men<.5?'disabled':''} onclick="launchExp()">下诏集结</button></div>`,'wide');
  if(sc)$('#sheet').scrollTop=sc;
}
function launchExp(){
  const S=expSummary();if(S.men<.5)return;
  if(S.silver>G.tre){toast('太仓银不足以筹粮');return;}
  if(!spend(3,'mil'))return;
  G.tre-=S.silver;const r=S.r,parts=[];
  for(const a of S.picks){let take=Math.min(a.men,EXPF.take[a.id]);let p=a;
    if(take<a.men-.05){a.men-=take;p=newArmy(1,a.n.replace(/·.*$/,'')+'·抽调',a.at,take,a.q,{mor:a.mor,mis:{k:'hold'},mix:mixOf(a),food:a.food});p.payLv=a.payLv;p.home=a.home;}
    parts.push(p.id);
    if(p.at!==r){p.mis={k:'move',t:r};issueOrder(p,r,{k:'move',t:r});}else{p.mis={k:'hold'};p.path=[];}}
  if(EXPF.mob===3){const hit=new Set(S.picks.map(a=>a.home||CELLS[a.at].zone));for(const z of hit)if(G.prov[z])G.prov[z].mor=Math.max(0,G.prov[z].mor-4);
    logMsg(`尽发天下之兵，${[...hit].filter(z=>G.prov[z]).join('、')}只余守城之卒，闾里骚然`,'bad');}
  const T=S.T,F=EXP_FOOD[EXPF.food];
  G.exp={state:'muster',rally:r,tk:T.k,tcell:T.cell??null,tid:T.id??null,tn:T.n,parts,lead:EXPF.lead,food:F.d,go:EXPF.go,start:G.day,due:G.day+Math.max(30,S.eta+20)};
  logMsg(`诏${parts.length}路兵马会于${CELLS[r].name}，共 ${menStr(S.men)}${T.k==='none'?'':'，'+T.n.replace(/^(攻|剿) /,'$1')}`,'ming');toast('诸军集结');sfx('send');
  closeSheet();refresh();
}
function cancelExp(){if(!G.exp)return;logMsg('罢远征，诸军就地驻扎','ming');G.exp=null;refresh();}

// 每日：看看会齐了没有
function expTick(){
  const E=G.exp;if(!E||E.state!=='muster')return;
  // 只有覆没的才除名；路上打了败仗溃退的，收拢之后接着赶往集结地
  const live=E.parts.map(army).filter(Boolean);E.parts=live.map(a=>a.id);
  if(!live.length){logMsg('远征诸军未及会齐，已散','bad');G.exp=null;return;}
  for(const a of live)if(a.rout<=0&&a.at!==E.rally&&!a.path.length&&!a.pend){a.mis={k:'move',t:E.rally};orderMove(a,E.rally,a.mis);}
  const here=live.filter(a=>a.at===E.rally&&!a.path.length&&!a.pend&&a.rout<=0);
  if(here.length<live.length&&G.day<E.due)return;
  if(!here.length){if(G.day>=E.due+30){logMsg('远征诸军久不能会，作罢','bad');G.exp=null;}return;}
  // 合营
  const main=here.sort((a,b)=>b.men-a.men)[0];
  for(const b of here)if(b!==main){const tot=main.men+b.men;
    main.q=(main.q*main.men+b.q*b.men)/tot;main.mor=(main.mor*main.men+b.mor*b.men)/tot;main.food=((main.food??FOOD_CAP)*main.men+(b.food??FOOD_CAP)*b.men)/tot;
    main.mix=blendMix(mixOf(main),main.men,mixOf(b),b.men);main.men=tot;main.arrears=Math.max(main.arrears,b.arrears);main.owe=(main.owe||0)+(b.owe||0);
    if(G.emp&&G.emp.army===b.id)G.emp.army=main.id;const bl=b.lead;removeArmy(b);if(main.lead==null&&bl!=null)assignLeader(main,bl);}
  main.n=E.tk==='none'?`${CELLS[E.rally].name}大营`:'远征军';main.home=CELLS[E.rally].zone;
  let ld=E.lead!=null&&chById(E.lead)&&!['dead','jail','defected'].includes(chById(E.lead).st)?E.lead:null;
  if(ld==null&&main.lead==null){const c=G.chars.filter(c=>c.st==='idle'&&(c.kind==='将'||c.jun>=6)).sort((a,b)=>b.jun-a.jun)[0];if(c)ld=c.id;}   // 无人统带，择一闲散名将
  if(ld!=null)assignLeader(main,ld);
  if(E.food){main.foodCap=FOOD_CAP+E.food;main.food=main.foodCap;}
  const late=live.filter(a=>!here.includes(a));
  logMsg(`诸军会于${CELLS[E.rally].name}，合为${main.n} ${menStr(main.men)}，${leaderName(main)}统之${late.length?`（${late.map(a=>a.n).join('、')}未至）`:''}`,'good');toast(`${main.n}成军`);
  E.state='done';E.army=main.id;
  if(E.tk!=='none'&&E.go){
    const tgt=E.tk==='army'?army(E.tid):null,cell=tgt?(seenOf(tgt)?.at??tgt.at):E.tcell;
    if(cell!=null){const mis=tgt?{k:'hunt',t:tgt.id}:{k:'move',t:cell};issueOrder(main,cell,mis);
      for(const b of late){b.mis={k:'move',t:cell};issueOrder(b,cell,{k:'move',t:cell});}
      logMsg(`${main.n}${tgt?'进剿':'进兵'}${CELLS[cell].name}`,'ming');}}
  G.exp=null;
}
function expStatusHTML(){
  const E=G.exp;
  if(!E)return`<div class="btns"><button class="sm gold" onclick="openExpPlan()">筹划远征 · 集结诸军</button></div>`;
  const live=E.parts.map(army).filter(Boolean),here=live.filter(a=>a.at===E.rally).length;
  return`<div class="kv"><span>远征</span><b>会于${CELLS[E.rally].name}：${here}/${live.length} 路已到 · ${menStr(live.reduce((s,a)=>s+a.men,0))}</b><button class="sm" onclick="cancelExp()">罢</button></div>
    <div class="m">${E.tn}${E.go&&E.tk!=='none'?' · 会齐即进兵':''} · 最迟 ${Math.max(0,E.due-G.day)} 日后不等未到者</div>`;
}
