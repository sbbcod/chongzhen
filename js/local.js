'use strict';
/* =========================================================
   崇祯 · 地方：各省巡抚与方针
   皇帝只管用人、定方针；到了县里，全看巡抚的本事和操守
   ========================================================= */
const FZ_POL={none:{n:'无为',d:'不另行措置'},jiao:{n:'以剿为主',d:'本省流寇每月折损；民心每月 −0.6'},
  fu:{n:'以抚为主',d:'小股流寇可能受抚（每股约 3 万两/万人）；民心每月 +0.4'},zhen:{n:'赈济为先',d:'每月自动拨银赈济，到民间几成看巡抚与吏治'}};
const FZ_TAX={jia:{n:'加征',d:'本省田赋 ×1.25；民心每月 −1.2'},chang:{n:'照常',d:''},juan:{n:'蠲免',d:'本省田赋全免；民心每月 +1.5'}};
const xfOf=z=>G.xf&&G.xf[z]!=null?chById(G.xf[z]):null;
const fzOf=z=>{G.fz=G.fz||{};return G.fz[z]||(G.fz[z]={pol:'none',tax:'chang'});};
// 巡抚办事的成色：0.2–1.1。署理（空缺）按庸官算
function xfEff(z){const c=xfOf(z);if(!c)return .55;
  let e=.42+c.zheng*.06+(c.traits.includes('清廉')?.1:0)+(c.traits.includes('能臣')?.08:0)-(c.traits.includes('贪墨')?.3:0)-(c.traits.includes('老迈')?.06:0);
  return clamp(e,.2,1.1);}
// 巡抚的真实称呼：南直隶为应天巡抚，北直隶为顺天巡抚，辽西为辽东巡抚（驻宁远）
const XF_T={南直隶:'应天',北直隶:'顺天',辽西:'辽东'};const xfT=z=>(XF_T[z]||z)+'巡抚';
function xfDesc(z){const c=xfOf(z);if(!c)return`${xfT(z)}空缺，署理之人庸碌`;
  const e=xfEff(z);return`${xfT(z)}${c.n}${c.traits.includes('贪墨')?'贪墨，层层克扣':e>=.85?'能干清廉':e>=.6?'中规中矩':'才具平庸'}`;}
const canXunfu=c=>c&&['idle'].includes(c.st)&&!c.off&&c.army==null&&c.xf==null&&c.kind!=='宦'&&c.kind!=='洋'&&c.kind!=='戚'&&c.kind!=='帝';
// 地方官：史书上没留下名字的人。才具、操守都是掷骰子
const XF_SUR='王李张刘陈杨黄赵周吴徐孙胡朱高林何郭马罗梁宋郑谢韩唐冯于董萧程曹袁邓许傅沈曾彭吕苏卢蒋蔡贾丁魏薛叶阎余潘杜戴夏钟汪田任姜范方石姚谭廖邹熊金陆郝孔白崔康毛邱秦江史顾侯邵孟龙万段雷钱汤尹黎易常武乔贺赖龚文';
const XF_GIV='文焕 之栋 应元 士奇 光先 国桢 汝谐 维城 承业 世德 起元 宗周 鸣岐 汝璧 一鹏 可久 之翰 允中 时亨 守仁 嘉言 廷献 尔铭 观光 道亨 九畴 兆祥 万程 抡元 振先 若水 明善 绍芳 天叙 惟贤'.split(' ');
function genOfficial(){
  const n=XF_SUR[Math.floor(rnd()*XF_SUR.length)]+pick(XF_GIV);if(G.chars.some(c=>c.n===n))return genOfficial();
  const r=rnd(),tr=[];if(r<.22)tr.push('贪墨');else if(r<.38)tr.push('清廉');if(rnd()<.08)tr.push('能臣');if(rnd()<.1)tr.push('老迈');if(rnd()<.06)tr.push('主抚');
  const zh=3+Math.floor(rnd()*4.6),born=G.y-35-Math.floor(rnd()*25);
  const c={...PC(n,pick(['dl','dl','zd','wd','wd','yd']),born,[zh,2+Math.floor(rnd()*5),1+Math.floor(rnd()*5),2+Math.floor(rnd()*5)],40+Math.floor(rnd()*30),G.y,tr,'地方官，史书无传','官'),
    id:G.chars.length,st:'idle',off:null,army:null,dies:born+60+Math.floor(rnd()*18),gen:1};
  c.wealth=typeof initWealth==='function'?initWealth(c):10;G.chars.push(c);return c;}
function localYear(){if(!G.xf)return;const n=G.chars.filter(c=>c.gen&&c.st==='idle').length;for(let i=n;i<6;i++)genOfficial();}
function localInit(){
  G.xf={};G.fz={};for(let i=0;i<Object.keys(G.prov).length+6;i++)genOfficial();
  const pool=G.chars.filter(c=>canXunfu(c)&&c.kind==='官').sort(()=>rnd()-.5);
  for(const z of Object.keys(G.prov)){fzOf(z);if(rnd()<.85&&pool.length){const c=pool.pop();setXunfu(z,c.id,true);}}
}
function setXunfu(z,cid,silent){
  const old=xfOf(z);if(old){old.xf=null;if(old.st==='xunfu')old.st='idle';}
  G.xf[z]=null;const c=chById(cid);
  if(c){if(c.xf&&c.xf!==z)G.xf[c.xf]=null;c.xf=z;c.st='xunfu';G.xf[z]=c.id;c.loy=Math.min(100,c.loy+5);if(!silent)logMsg(`命${c.n}为${xfT(z)}`,'ming');}
}
function pickXunfu(z){
  const cands=G.chars.filter(c=>(canXunfu(c)||c.xf===z)&&c.kind!=='将').sort((a,b)=>xfScore(b)-xfScore(a));
  openSheet(`<div class="kick">${z} · 巡抚</div><h2>择人</h2><p class="lead">巡抚管一省的赈济、剿抚、赋税与吏治。看重：<b>政</b>与操守。贪墨者会截留赈银、瞒报灾情。任命耗行动点 4。</p>
    <div class="pick">${cands.map(c=>`<div class="pc" onclick="doXunfu('${z}',${c.id})">${portrait(c)}<div><div><b>${c.n}</b> ${facTag(c.f)} <span class="m">${G.y-c.born}岁 · ${stName(c)}</span></div>
      <div>${statLine(c)} 忠 ${bar(loyShown(c),100,tone2(loyShown(c)))}</div><div class="trs">${traitTags(c)}</div><div class="note">${c.note}</div></div></div>`).join('')||'<p class="m">无可用之人。可在「天机」访贤，或等新人出仕。</p>'}</div>
    <div class="foot"><span></span>${xfOf(z)?`<button class="btn alt" onclick="doXunfu('${z}',null)">罢免现任</button>`:''}<button class="btn alt" onclick="closeSheet()">作 罢</button></div>`);
}
const xfScore=c=>c.zheng*2+(c.traits.includes('清廉')?3:0)-(c.traits.includes('贪墨')?4:0)+c.cai;
function doXunfu(z,cid){if(!spend(4))return;const old=xfOf(z);setXunfu(z,cid);if(cid==null&&old)logMsg(`罢${xfT(z)}${old.n}`,'ming');closeSheet();refresh();}
function setFz(z,k,v){const f=fzOf(z);if(f[k]===v)return;if(!spend(2))return;f[k]=v;
  logMsg(`定${z}方针：${(k==='pol'?FZ_POL:FZ_TAX)[v].n}`,'ming');G.ledger=computeLedger();refresh();}
// 田赋：方针 × 巡抚
function taxMulZ(z){if(!G.fz)return 1;const f=fzOf(z);if(f.tax==='juan')return 0;
  const c=xfOf(z);return(f.tax==='jia'?1.25:1)*(.9+xfEff(z)*.15)*(c&&c.traits.includes('贪墨')?.9:1);}
function xfRegion(a){const z=CELLS[a.at].zone,c=xfOf(z);return c?1+Math.max(0,c.jun-4)*.02:1;}

/* ---------- 每月：方针落地 ---------- */
function localMonth(){
  if(!G.xf)return;const R=G.fzRep=G.fzRep||{};
  for(const z in G.prov){const p=G.prov[z],f=fzOf(z),c=xfOf(z),e=xfEff(z),r=R[z]=R[z]||{spent:0,got:0,kill:0,fu:0,stole:0};
    // 吏治向巡抚靠拢
    p.gov=clamp(p.gov+(e-.6)*1.4,0,100);
    if(c){c.wealth=(c.wealth||0)+(c.traits.includes('贪墨')?1.2:.15);}
    if(f.tax==='jia')p.mor-=1.2;else if(f.tax==='juan')p.mor+=1.5;
    const kou=G.armies.filter(a=>a.side===3&&CELLS[a.at].zone===z);
    if(f.pol==='jiao'){p.mor-=.6;const k=.03+(c?c.jun:4)*.008;for(const a of kou){const l=a.men*k;a.men-=l;r.kill+=l;}}
    else if(f.pol==='fu'){p.mor+=.4;
      for(const a of kou.slice())if(a.men<6&&rnd()<.1*e+(c&&c.traits.includes('主抚')?.08:0)){const cost=a.men*3;if(G.tre<cost)break;G.tre-=cost;r.spent+=cost;r.fu++;
        G.pacified.push({z,men:a.men,n:a.n,due:G.day+540});logMsg(`${xfT(z)}招抚${a.n}部 ${menStr(a.men)}`,'good');removeArmy(a);}}
    else if(f.pol==='zhen'){const cost=reliefCost(z)/6;if(G.tre>=cost){G.tre-=cost;r.spent+=cost;const k=e*execRate();
      p.grain=Math.min(100,p.grain+7*k);p.mor=Math.min(100,p.mor+1.4*k);r.got+=cost*Math.min(1,k);
      if(c&&c.traits.includes('贪墨')){const s=cost*(1-Math.min(1,k))*.5;c.wealth+=s;r.stole+=s;}}}
  }
}
// 季报：各省方针的实效
function fzReportLines(){
  const R=G.fzRep||{},L=[];
  for(const z in R){const r=R[z],f=fzOf(z);
    if(f.pol==='zhen'&&r.spent>0)L.push(`${z}赈济：拨银 ${fmtW(r.spent)} 万两，到民间约 ${fmtW(r.got)} 万两（${Math.round(r.got/r.spent*100)}%）——${xfDesc(z)}`);
    if(f.pol==='jiao'&&r.kill>.05)L.push(`${z}进剿：流寇折损约 ${menStr(r.kill)}`);
    if(f.pol==='fu'&&r.fu)L.push(`${z}招抚：${r.fu} 股受抚，费银 ${fmtW(r.spent)} 万两`);}
  G.fzRep={};return L;
}
function localMigrate(){if(!G.xf)localInit();}
