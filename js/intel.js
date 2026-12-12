'use strict';
/* =========================================================
   崇祯 · 军情：消息靠驿马，敌情靠探报，奏报未必是真的
   ========================================================= */
let LAG_CTX=null;                           // 当前正在结算哪一格的军事（日志按路程延迟送达）
const lagOn=()=>!!(G&&G.turn);
// 驿递：离都城每一程约 2.5 日
function courierDays(cell){const d=stepsBetween(cell,KINGS,40);return d<=1?0:Math.round(d*2.5*(G.flags.caiyi?1.4:1)+rnd()*4);}
function lagPush(text,kind){(G.lagLog=G.lagLog||[]).push({due:G.day+courierDays(LAG_CTX),text,kind,t:`${yearName(G.y).replace('崇祯','')}${MONTHS[G.m-1]}`,cell:LAG_CTX});}
function intelDay(){
  if(!lagOn())return;
  // 迟到的军报
  if(G.lagLog&&G.lagLog.length){const now=G.lagLog.filter(l=>G.day>=l.due);G.lagLog=G.lagLog.filter(l=>G.day<l.due);
    for(const l of now){G.logs.unshift({t:l.t,text:l.text+(l.due-G.day>-1?'':''),kind:l.kind,late:1});if(typeof renderLog==='function')renderLog();}}
  if(G.lagFights&&G.lagFights.length){const now=G.lagFights.filter(f=>G.day>=f.due);G.lagFights=G.lagFights.filter(f=>G.day<f.due);
    for(const f of now)(G.turn.battles=G.turn.battles||[]).push(f.r);}
  // 探报：敌军只在我城、我军附近才看得清
  if(G.day%2===0)for(const a of G.armies)if(hostile(1,a.side))scout(a);
  // 虚报败露
  if(G.day%30===0&&G.fakes&&G.fakes.length)for(const fk of G.fakes.slice()){
    const p=.08*(G.off.yushi!=null?1.6:1)*(G.off.dongchang!=null?1.6:1)*(G.pol.chang===2?1.5:1);
    if(rnd()<p){G.fakes.splice(G.fakes.indexOf(fk),1);const c=chById(fk.c);if(c&&!['dead','defected'].includes(c.st))queueEvent('fakeOut',fk);}
    else if(G.day-fk.day>720)G.fakes.splice(G.fakes.indexOf(fk),1);}
}
function scout(a){
  const near=G.cs[a.at].o===1||CELLS[a.at].nbrs.some(j=>G.cs[j].o===1||G.armies.some(b=>b.side===1&&b.at===j))||G.armies.some(b=>b.side===1&&b.at===a.at);
  if(!near)return;
  const close=G.armies.some(b=>b.side===1&&(b.at===a.at||CELLS[a.at].nbrs.includes(b.at)));
  const err=close?.08:G.cs[a.at].o===1?.15:.3;
  a.seen={at:a.at,men:a.men*(1-err+rnd()*err*2),day:G.day,to:a.path.length?a.path[a.path.length-1]:null};
}
function seenOf(a){
  if(a.side===1||!lagOn()||!hostile(1,a.side))return{at:a.at,men:a.men,fresh:1};
  if(!a.seen)return null;
  return{at:a.seen.at,men:a.seen.men,fresh:G.day-a.seen.day<=4,age:G.day-a.seen.day,to:a.seen.to};
}
const roughMen=m=>m>=1?`约 ${(Math.round(m*2)/2).toFixed(1).replace('.0','')} 万`:'数千';
function intelInit(){for(const a of G.armies)if(hostile(1,a.side))a.seen={at:a.at,men:a.men,day:G.day};}

/* ---------- 战报 ---------- */
// fightsEnd 调用：官军之战的结果按路程送到；败将可能谎报
function intelFight(r,F){
  if(!lagOn())return false;
  const ming=F.mIds.map(id=>army(id)).filter(Boolean),c=ming.map(a=>chById(a.lead)).find(Boolean)||null;
  let shown=r;
  if(!r.win&&c&&!(G.emp&&F.mIds.includes(G.emp.army))&&(c.traits.includes('贪墨')||c.loy<40||c.traits.includes('拥兵'))&&rnd()<.5){
    shown={...r,win:true,title:`${CELLS[r.cell].name}报捷`,sub:`据${c.n}奏：斩首 ${lossStr(F.lossM*.6)}，我军小有损伤`,fake:1};
    (G.fakes=G.fakes||[]).push({c:c.id,cell:r.cell,day:G.day,real:r.sub});
  }
  (G.lagFights=G.lagFights||[]).push({due:G.day+courierDays(r.cell),r:{...shown,day:G.day}});
  return true;
}
// 败露
Object.assign(EV,{
  fakeOut:{kick:'都察院 · 密奏',title:'虚报战功',who:'@yushi',
    text:c=>{const t=chById(c.c);return`${t?t.n:'某将'}此前奏报${CELLS[c.cell].name}大捷。御史查实：那一仗其实是败了——${c.real}。<br>战报上的首级，是从乡民坟里刨出来的。`;},
    opts:c=>{const t=chById(c.c);if(!t)return[{t:'知道了',d:'',fx(){}}];return[
      {t:`${t.n}下狱问罪`,d:`皇威 +3 · ${FACTIONS[t.f].n}好感 −6 · 武臣人人自危（忠诚 −3）`,fx(){if(t.army!=null){const a=army(t.army);if(a)assignLeader(a,null);}if(t.off)appoint(t.off,null,true);t.st='jail';G.auth+=3;facShift(t.f,-6);for(const x of G.chars)if(x.army!=null)x.loy-=3;}},
      {t:'严旨申饬，戴罪立功',d:`${t.n}忠诚 −10 · 皇威 −2`,fx(){t.loy-=10;G.auth-=2;}},
      {t:'不了了之',d:'皇威 −4 · 以后虚报更多',fx(){G.auth-=4;G.flags.fakeOk=(G.flags.fakeOk||0)+1;}},
    ];}},
  hideOut:{kick:'民变 · 密奏',title:'瞒报灾情',who:'@yushi',
    text:c=>{const t=chById(c.c);return`${c.z}饥民揭竿而起。可${typeof xfT==='function'?xfT(c.z):c.z+'巡抚'}${t?t.n:''}的奏报里，一直写的是「岁稔民安」。<br>御史说，他把赈银报了个干净，粮仓里却是空的。`;},
    opts:c=>{const t=chById(c.c);if(!t)return[{t:'知道了',d:'',fx(){}}];return[
      {t:'革职拿问，抄没家产',d:`太仓 +${Math.round(t.wealth*.6||15)} · ${c.z}民心 +5 · 皇威 +2`,fx(){G.tre+=Math.round(t.wealth*.6||15);t.wealth=0;setXunfu(c.z,null,true);t.st='jail';G.prov[c.z].mor+=5;G.auth+=2;}},
      {t:'降职留任',d:`${t.n}忠诚 −8`,fx(){t.loy-=8;}},
    ];}},
});
// 奏报上的省情：贪墨或吏治很差的巡抚会粉饰
function provShown(z){const p=G.prov[z];if(!lagOn()||!G.xf)return p;
  const c=xfOf(z),hide=c&&(c.traits.includes('贪墨')||c.loy<30)||p.gov<30;
  if(!hide)return p;
  return{...p,mor:Math.max(p.mor,Math.min(62,p.mor+18)),grain:Math.max(p.grain,Math.min(60,p.grain+20)),dis:p.dis*.5,hidden:1};}
function intelRebel(z){if(!lagOn()||!G.xf)return;const c=xfOf(z);if(c&&c.traits.includes('贪墨')&&provShown(z).hidden&&rnd()<.5&&!G.turn.hideAsked?.[z]){
  G.turn.hideAsked=G.turn.hideAsked||{};G.turn.hideAsked[z]=1;queueEvent('hideOut',{c:c.id,z});}}
