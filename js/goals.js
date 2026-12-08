'use strict';
/* =========================================================
   崇祯 · 章节目标：五章主线，每章三个目标。
   once = 任何时候达成一次即算；keep = 整章都要守住；end = 章末结算。
   ========================================================= */
const kouTotal=()=>G.armies.filter(a=>a.side===3).reduce((s,a)=>s+a.men,0);
const zoneMen=z=>G.armies.filter(a=>a.side===1&&CELLS[a.at].zone===z).reduce((s,a)=>s+a.men,0);
const sinceCh=k=>(G.stats[k]||0)-((G.goal&&G.goal.base[k])||0);
const CHAPTERS=[
  {n:'第一章',t:'除旧布新',y0:1627,y1:1628,reward:'皇威 +8 · 内帑 +60',give(){G.auth+=8;G.privy+=60;},
    goals:[
      {t:'清除朝中阉党（在任阉党官员不超过 1 人）',k:'once',f:()=>G.chars.filter(c=>c.f==='yd'&&c.off).length<=1,p:()=>`现 ${G.chars.filter(c=>c.f==='yd'&&c.off).length} 人`},
      {t:'户部尚书得人（「财」不低于 7）',k:'once',f:()=>(chById(G.off.hu)?.cai||0)>=7,p:()=>`现任 ${chById(G.off.hu)?.n||'空缺'}`},
      {t:'年终太仓不少于 50 万两',k:'end',f:()=>G.tre>=50,p:()=>`现 ${fmtW(G.tre)}`},
    ]},
  {n:'第二章',t:'京师不可失',y0:1629,y1:1630,reward:'皇威 +10 · 太仓 +80',give(){G.auth+=10;G.tre+=80;},
    goals:[
      {t:'京畿（北直隶）驻军达 20 万',k:'once',f:()=>zoneMen('北直隶')>=20,p:()=>`现 ${menStr(zoneMen('北直隶'))}`},
      {t:'击败入塞的八旗一次',k:'once',f:()=>sinceCh('jinBeaten')>=1,p:()=>`已胜 ${sinceCh('jinBeaten')} 次`},
      {t:'北直隶失城少于 4 座（史上丢了四座）',k:'keep',f:()=>sinceCh('bzLost')<=3,p:()=>`已失 ${sinceCh('bzLost')} 座`},
    ]},
  {n:'第三章',t:'中原糜烂',y0:1631,y1:1636,reward:'皇威 +10 · 各省民心 +5',give(){G.auth+=10;for(const z in G.prov)G.prov[z].mor+=5;},
    goals:[
      {t:'凤阳皇陵不失',k:'keep',f:()=>!G.flags.fengyang,p:()=>G.flags.fengyang?'已焚':'无恙'},
      {t:'章末陕西民心不低于 45',k:'end',f:()=>G.prov['陕西'].mor>=45,p:()=>`现 ${G.prov['陕西'].mor.toFixed(0)}`},
      {t:'章末流寇不足 15 万',k:'end',f:()=>kouTotal()<15,p:()=>`现 ${menStr(kouTotal())}`},
    ]},
  {n:'第四章',t:'关宁锦',y0:1637,y1:1641,reward:'皇威 +12 · 后金战力 −6%',give(){G.auth+=12;G.jin.mult=Math.max(1.2,G.jin.mult-.1);},
    goals:[
      {t:'宁远、山海关始终在手',k:'keep',f:()=>G.cs[CID['宁远']].o===1&&G.cs[CID['山海关']].o===1,p:()=>G.cs[CID['宁远']].o===1?'宁远在':'宁远已失'},
      {t:'攻克一座后金城池',k:'once',f:()=>sinceCh('jinCities')>=1,p:()=>`已克 ${sinceCh('jinCities')} 座`},
      {t:'章末太仓不亏空',k:'end',f:()=>G.tre>=0,p:()=>`现 ${fmtW(G.tre)}`},
    ]},
  {n:'第五章',t:'甲申',y0:1642,y1:1644,reward:'史书将为你重写',give(){G.auth+=10;},
    goals:[
      {t:'京师从未被围',k:'keep',f:()=>!(G.cs[KINGS].siege&&G.cs[KINGS].siege.side!==1),p:()=>'京师'},
      {t:'章末流寇不足 30 万',k:'end',f:()=>kouTotal()<30,p:()=>`现 ${menStr(kouTotal())}`},
      {t:'章末皇威不低于 40',k:'end',f:()=>G.auth>=40,p:()=>`现 ${G.auth.toFixed(0)}`},
    ]},
];
function goalBase(){return{jinBeaten:G.stats.jinBeaten||0,bzLost:G.stats.bzLost||0,jinCities:G.stats.jinCities||0};}
function goalsInit(){G.goal={i:0,done:[null,null,null],base:goalBase(),hist:[]};}
function goalsTick(){                       // 每月、每次大事后检查
  if(!G.goal)goalsInit();
  const g=G.goal,C=CHAPTERS[g.i];if(!C)return;
  C.goals.forEach((o,j)=>{if(g.done[j]!=null)return;
    if(o.k==='once'&&o.f()){g.done[j]=true;G.auth=Math.min(100,G.auth+3);logMsg(`目标达成：${o.t}`,'good');toast(`目标达成 · ${o.t}`);}
    if(o.k==='keep'&&!o.f()){g.done[j]=false;G.auth=Math.max(0,G.auth-3);logMsg(`目标失败：${o.t}`,'bad');toast(`目标失败 · ${o.t}`);}});
  if(G.y>C.y1){                              // 章末
    C.goals.forEach((o,j)=>{if(g.done[j]==null){g.done[j]=o.k==='once'?false:o.f();
      if(g.done[j])G.auth=Math.min(100,G.auth+3);}});
    const n=g.done.filter(Boolean).length;
    if(n===3)C.give();
    g.hist.push({i:g.i,done:g.done.slice()});
    queueEvent('chapter',{i:g.i,done:g.done.slice()});
    g.i++;g.done=[null,null,null];g.base=goalBase();
  }
}
function renderGoals(){
  if(!G||!G.goal)return'';
  const g=G.goal,C=CHAPTERS[g.i];if(!C)return`<div class="gl"><div class="gh">五章已毕</div></div>`;
  const left=Math.max(0,(C.y1+1-G.y)*12-(G.m-1));
  return`<div class="gl"><div class="gh">${C.n} · <b>${C.t}</b><span>${left} 月</span></div>`+C.goals.map((o,j)=>{const d=g.done[j];
    return`<div class="gi ${d===true?'ok':d===false?'no':''}"><i>${d===true?'✓':d===false?'✗':''}</i><div>${o.t}<small>${d==null?o.p():d?'已达成':'未能达成'}</small></div></div>`;}).join('')
    +`<div class="gr">三项全成：${C.reward}</div></div>`;
}
