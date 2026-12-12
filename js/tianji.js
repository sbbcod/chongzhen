'use strict';
/* =========================================================
   崇祯 · 天机：穿越者的金手指
   先知（我知道会发生什么）· 格物（我知道怎么造）· 雷霆（我是皇帝）
   ========================================================= */
const tj=()=>{if(!G.tj)G.tj={done:{},gw:{act:null,done:[]},cd:{}};return G.tj;};
const tjDone=k=>!!tj().done[k];
const tjCd=k=>Math.max(0,(tj().cd[k]||0)-G.day);
const yr=y=>yearName(y).replace('崇祯','');

/* ---------- 先知 ---------- */
// 李自成 / 张献忠：在他们成为流寇之前处置
const ROGUES={
  li:{n:'李自成',y1:1629,where:'陕西米脂，银川驿卒',
    stats:[2,2,8,7],born:1606,traits:['骁勇','拥兵'],note:'穿越者提前召入京营的驿卒。史载：闯王，攻破北京'},
  zhang:{n:'张献忠',y1:1630,where:'延绥镇军中，犯军法当斩',
    stats:[1,2,8,5],born:1606,traits:['骁勇','残暴'],note:'穿越者从刀下救出的边兵。史载：八大王，据四川'},
};
const rogueFree=k=>{const R=ROGUES[k];return!G.armies.some(a=>a.side===3&&a.n===R.n)&&!tjDone(k)&&G.y<=R.y1;};
function rogueHire(k){const R=ROGUES[k];if(!rogueFree(k)||!spend(8))return;
  const c={...PC(R.n,'wd',R.born,R.stats,42,G.y,R.traits.slice(),R.note,'将'),id:G.chars.length,st:'idle',off:null,army:null,dies:1680,wealth:0,rogue:k};
  G.chars.push(c);tj().done[k]='hire';(G.gone=G.gone||[]).push(R.n);
  logMsg(`密召${R.where}${R.n}入京，授以千总`,'ming');toast(`${R.n} 归于麾下`);refresh();}
function rogueKill(k){const R=ROGUES[k];if(!rogueFree(k)||!spend(8))return;tj().done[k]='kill';
  if(rnd()<.7){(G.gone=G.gone||[]).push(R.n);logMsg(`锦衣卫缇骑至${R.where.split('，')[0]}，${R.n}伏诛`,'good');toast(`${R.n} 已除`);}
  else{const ids=ZCELLS['陕西'].filter(i=>G.cs[i].o===1);const a=ids.length?spawnRebel(pick(ids),1.2,R.n):null;
    logMsg(`缇骑走漏消息，${R.n}聚众亡命！`,'bad');toast(`${R.n} 逃脱`);if(a)a.mor=90;}
  refresh();}
// 起用后世名臣
function seekTalent(){if(tjDone('talent')||!spend(12))return;
  const n=G.chars.filter(c=>c.st==='unborn'&&c.avail<=G.y+10&&c.kind!=='宦'&&c.kind!=='洋');
  for(const c of n)c.st='idle';tj().done.talent=1;
  logMsg(`按图索骥，访得${n.map(c=>c.n).join('、')||'无人'}`,'good');toast(`访得 ${n.length} 位人才`);refresh();}
// 降将名录
function warnTraitor(id,how){const c=chById(id);if(!c||!c.defect)return;
  if(how==='en'){if(G.privy<25){toast('内帑不足');return;}if(!spend(3))return;G.privy-=25;c.loy=Math.min(100,c.loy+25);c.defect=0;c.saved=1;logMsg(`厚恩结纳${c.n}，${c.n}感激涕零`,'good');}
  else{if(!spend(3))return;if(c.army!=null){const a=army(c.army);if(a)assignLeader(a,null);}if(c.off)appoint(c.off,null,true);c.st='retired';c.defect=0;logMsg(`夺${c.n}之职，令其归乡`,'ming');}
  refresh();}
// 己巳之变：提前加固蓟镇
function fortJizhen(){if(tjDone('jizhen')||G.tre<40||!spend(6,'mil'))return;G.tre-=40;tj().done.jizhen=1;
  for(const n of['蓟州','永平'])if(CID[n]!=null){G.cs[CID[n]].fort+=3;G.cs[CID[n]].gar+=1;}
  logMsg('预修蓟镇边墙，增戍蓟州、永平','ming');toast('蓟镇已固');refresh();}
// 崇祯大旱：提前囤粮
function stockGrain(){if(tjDone('grain')||G.tre<60||!spend(6,'fin'))return;G.tre-=60;tj().done.grain=1;
  for(const z in G.prov)if(PROV_BASE[z].north)G.prov[z].grain=Math.min(100,G.prov[z].grain+25);
  logMsg('令北方诸省广籴存粮，以备大旱','ming');toast('北方存粮 +25');refresh();}
// 经略台湾：移饥民垦殖
function takeTaiwan(){if(tjDone('taiwan')||!gwHas('ship')||G.tre<60||!spend(10))return;G.tre-=60;tj().done.taiwan=1;
  for(const z of['陕西','河南','山西'])if(G.prov[z]){G.prov[z].dis=Math.max(0,G.prov[z].dis-15);G.prov[z].mor+=6;}
  logMsg('夹板船队逐红毛于大员，移陕豫饥民数万垦殖台湾','good');toast('台湾归版图');refresh();}
// 改革任选
function allReforms(){if(G.flags.allRef||!spend(10))return;G.flags.allRef=1;for(const t in TRACK)rollOffers(t);
  logMsg('以后世之法，择其善者而从之：改革不再受限于三选一','good');toast('改革任选');refresh();}

/* ---------- 格物 ---------- */
const GEWU={
  glass:{n:'琉璃镜坊',cost:30,mo:8,d:'造透明玻璃与镜子，卖给勋贵豪商 · 内帑每月 +3',mod:'现代知识：钠钙玻璃'},
  soap:{n:'香皂与白糖',cost:20,mo:6,d:'宫中作坊专卖 · 内帑每月 +2',mod:'现代知识：皂化反应与脱色制糖'},
  ledger:{n:'复式记账',cost:25,mo:8,d:'户部改账法，贪墨难藏 · 政令到位率 +6%',mod:'现代知识：借贷记账法'},
  cement:{n:'水泥',cost:40,mo:10,d:'石灰黏土烧制，城墙一夜加厚 · 大明所有城池城防 +1',mod:'现代知识：硅酸盐水泥'},
  gazette:{n:'邸报刊印',cost:20,mo:6,d:'邸报广为刊印，下达州县，天下皆知圣意 · 各省民心 +4 · 猜忌 −5 · 东林好感 −5',mod:'现代知识：舆论'},
  bayonet:{n:'定装弹与刺刀',cost:50,mo:12,d:'纸壳定装弹药、铳上安刺刀，火器兵可以白刃 · 官军野战 +8%',mod:'现代知识：线列步兵'},
  scope:{n:'千里镜',cost:15,mo:4,d:'将领人手一具望远镜 · 官军野战 +3%',mod:'现代知识：开普勒望远镜'},
  furnace:{n:'高炉炼铁',cost:40,mo:12,d:'焦炭高炉，官铁量产 · 太仓每月 +3',mod:'现代知识：焦炭炼铁'},
  ship:{n:'夹板战船',cost:60,mo:14,d:'仿西洋盖伦船造福船 · 海寇久不敢来 · 海贸太仓每月 +2',mod:'现代知识：全帆装船'},
  potato:{n:'土豆',cost:15,mo:10,d:'寻得美洲土豆，北方旱地也能种 · 北方各省存粮 +15 · 灾荒更轻',mod:'现代知识：马铃薯',req:'fanshu'},
};
const gwHas=k=>tj().gw.done.includes(k);
const gwSpeed=()=>1+['徐光启','宋应星','汤若望','孙元化'].filter(n=>{const c=ch(n);return c&&c.off&&c.st!=='dead';}).length*.25;
function gwStart(k){const g=tj().gw,E=GEWU[k];if(g.act||gwHas(k)||G.tre<E.cost||!spend(5))return;
  G.tre-=E.cost;g.act={k,prog:0};logMsg(`格物院始造「${E.n}」`,'ming');refresh();}
function gwTick(){const g=tj().gw;if(!g.act)return;const E=GEWU[g.act.k];
  g.act.prog+=100/E.mo*gwSpeed();
  if(g.act.prog>=100){const k=g.act.k;g.act=null;g.done.push(k);gwFinish(k);logMsg(`格物院造成「${E.n}」`,'good');toast(`格物：${E.n} 造成`);if(typeof sfx==='function')sfx('gong');}}
function gwFinish(k){
  if(k==='cement')for(const s of G.cs)if(s.o===1)s.fort+=1;
  if(k==='gazette'){for(const z in G.prov)G.prov[z].mor+=4;G.susp=Math.max(0,G.susp-5);facShift('dl',-5);}
  if(k==='ship'&&G.dip)G.dip.sea.next+=1080;
  if(k==='potato')for(const z in G.prov)if(PROV_BASE[z].north)G.prov[z].grain=Math.min(100,G.prov[z].grain+15);
}
const gwField=a=>a&&a.side===1?(gwHas('bayonet')?.08:0)+(gwHas('scope')?.03:0):0;
const gwExec=()=>gwHas('ledger')?.06:0;
function gwLedger(L){if(!G.tj)return;
  if(gwHas('glass'))L.pin['琉璃镜坊']=3;if(gwHas('soap'))L.pin['香皂白糖']=2;
  if(gwHas('furnace'))L.in['官铁']=3;if(tjDone('taiwan'))L.in['台湾']=3;if(gwHas('ship'))L.in['海贸']=2;}

/* ---------- 雷霆 ---------- */
function raiseGuard(){if(tjCd('guard')||G.privy<120||!spend(8,'mil'))return;G.privy-=120;tj().cd.guard=G.day+1800;
  const a=newArmy(1,'天子亲军',KINGS,2,72,{mis:{k:'hold'},mix:{b:.3,q:.25,h:.45}});a.mor=95;
  logMsg('发内帑一百二十万，募天子亲军二万，屯于'+CELLS[KINGS].name,'ming');toast('天子亲军成军');refresh();}
function purgeGraft(){if(tjCd('purge')||!spend(12))return;tj().cd.purge=G.day+1080;
  const bad=G.chars.filter(c=>c.off&&c.traits.includes('贪墨')&&c.st!=='dead');let loot=0;
  for(const c of bad){loot+=Math.max(10,(c.wealth||20)*.6);appoint(c.off,null,true);c.st='jail';c.wealth=0;facShift(c.f,-6);}
  loot=Math.round(loot*execRate());G.tre+=loot;G.auth+=bad.length?6:0;G.susp+=6;for(const z in G.prov)G.prov[z].gov+=bad.length?4:0;
  logMsg(bad.length?`诏狱大索：${bad.map(c=>c.n).join('、')}下狱，抄没 ${loot} 万两`:'诏狱大索，朝中竟无贪墨之人',bad.length?'good':'dim');
  toast(bad.length?`抄没 ${loot} 万两`:'无人可抓');if(bad.length&&typeof sfx==='function')sfx('coin');refresh();}
function seizeFiefs(){if(tjDone('fiefs')||G.y<1630||!spend(10))return;tj().done.fiefs=1;
  const g=Math.round(260*execRate());G.tre+=g;facShift('xq',-40);G.auth+=6;
  logMsg(`籍没诸王庄田，得银 ${g} 万两。宗室哗然`,'good');toast(`削藩得银 ${g} 万两`);refresh();}
let tjVisitZ=null;
function visitProv(z){if(tjCd('visit')||!spend(15))return;tj().cd.visit=G.day+240;const p=G.prov[z];
  const r=rnd();let msg;
  if(r<.3){const loot=Math.round(15+rnd()*30);G.tre+=loot;p.gov+=8;msg=`微服至${z}，亲见知府克扣赈粮，当场拿问，抄出 ${loot} 万两`;}
  else if(r<.55){p.mor+=10;msg=`微服至${z}，与老农同食糠饼。百姓闻之，感泣不已`;}
  else if(r<.75){const c=pick(G.chars.filter(c=>c.st==='unborn'&&c.kind!=='宦'&&c.kind!=='洋'));if(c){c.st='idle';msg=`微服至${z}，于茶肆中遇${c.n}，谈吐不凡，召入京`;}else{p.mor+=6;msg=`微服至${z}，访贫问苦`;}}
  else if(r<.9){p.grain+=12;p.land-=6;msg=`微服至${z}，查出豪强隐田，令其退田于民`;}
  else{G.health-=12;p.mor+=4;msg=`微服至${z}，途中染病，带病回銮`;}
  logMsg(msg,'ming');toast(msg.length>18?msg.slice(0,18)+'…':msg);tjVisitZ=null;refresh();}

/* ---------- 每月 ---------- */
function tjMonth(){
  if(!G.tj)return;gwTick();
  // 收编的流寇头目：亏待了，会带兵跑
  for(const c of G.chars)if(c.rogue&&c.st!=='dead'&&c.loy<20&&rnd()<.25){
    const a=c.army!=null?army(c.army):null;c.st='defected';c.army=null;if(c.off)appoint(c.off,null,true);G.gone=(G.gone||[]).filter(n=>n!==c.n);
    if(a){a.side=3;a.n=c.n;a.lead=c.n;a.mis={k:'roam'};logMsg(`${c.n}积怨已久，率所部${menStr(a.men)}叛去！`,'bad');toast(`${c.n} 叛`);}
    else{const ids=ZCELLS['陕西'].filter(i=>G.cs[i].o===1);if(ids.length)spawnRebel(pick(ids),1,c.n);logMsg(`${c.n}弃官亡命，复聚众为寇`,'bad');}
  }
}

/* ---------- 界面 ---------- */
function tjCard(color,title,body,btns){return`<div class="pw" style="--pc:${color}"><div class="pwh"><div><b>${title}</b></div></div>${body}${btns?`<div class="btns">${btns}</div>`:''}</div>`;}
function renderTianji(){
  const T=tj(),g=T.gw;
  let h=`<p class="hint">你知道接下来十七年会发生什么，也知道三百年后的人怎么做事。这是你唯一的本钱。</p><h3 class="tjh">先 知</h3>`;
  for(const k in ROGUES){const R=ROGUES[k],st=T.done[k];
    h+=tjCard('#7a1a10',`${R.n}`,`<p>${st==='hire'?`已召入京，现为${stName(G.chars.find(c=>c.rogue===k))||'将'}。亏待他，他会带兵跑。`:st==='kill'?'已遣缇骑处置。':
      rogueFree(k)?`此刻他还只是${R.where}。崇祯${yr(R.y1)}之前，你可以先下手。`:G.y>R.y1?'他已成气候，或已不知所踪。':'他已在军中/寇中。'}</p>`,
      rogueFree(k)?`<button class="sm gold" onclick="rogueHire('${k}')">召入京营（精力 8）</button><button class="sm" onclick="rogueKill('${k}')">密令缇骑诛之（精力 8 · 七成把握）</button>`:'');}
  h+=tjCard('#2f6a5a','按图索骥',`<p>你记得这些名字：孙传庭、卢象升、史可法……他们此刻或沉沦下僚、或在乡、或未入仕。一次把未来十年的人才全找来。</p>`,
    tjDone('talent')?'<span class="m">已访遍天下</span>':`<button class="sm gold" onclick="seekTalent()">遍访（精力 12）</button>`);
  const tr=G.chars.filter(c=>c.defect&&!['dead','defected','unborn'].includes(c.st));
  h+=tjCard('#26343e','降将名录',`<p>史书上，这些人最后降了后金或清。现在他们还忠心耿耿——至少看起来是。</p>`+
    (tr.length?tr.map(c=>`<div class="kv"><span>${c.n}</span><span class="m">${stName(c)} · 忠诚 ${c.loy.toFixed(0)}</span></div><div class="btns"><button class="sm" onclick="warnTraitor(${c.id},'en')">厚恩结纳（内帑 25）</button><button class="sm" onclick="warnTraitor(${c.id},'out')">夺职归乡</button></div>`).join(''):'<p class="m">名录上的人都已处置。</p>'),'');
  if(G.y*12+G.m<1629*12+10&&!tjDone('jizhen'))h+=tjCard('#5a4630','己巳之变',`<p>崇祯二年冬，皇太极会绕开宁锦，从龙井关、大安口破长城，陷遵化，直扑京师。蓟镇的边墙年久失修。</p>`,`<button class="sm gold" onclick="fortJizhen()">预修蓟镇（太仓 40 · 精力 6）</button>`);
  if(G.y<1637&&!tjDone('grain'))h+=tjCard('#8a6a22','崇祯大旱',`<p>崇祯十年起，北方会连旱七年，蝗灾随之。人相食，然后人人从贼。现在囤粮还来得及。</p>`,`<button class="sm gold" ${G.tre<60?'disabled':''} onclick="stockGrain()">北方诸省广籴存粮（太仓 60 · 精力 6）</button>`);
  h+=tjCard('#8a5a22','后世之法',`<p>改革页每次只给你三个选项？你知道所有的办法。</p>`,G.flags.allRef?'<span class="m">改革已可任选</span>':`<button class="sm gold" onclick="allReforms()">改革任选（精力 10）</button>`);

  h+=`<h3 class="tjh">格 物</h3><p class="hint">一次造一样。徐光启、宋应星、汤若望、孙元化在朝任官，每人加快 25%（现 ×${gwSpeed().toFixed(2)}）。</p>`;
  if(g.act){const E=GEWU[g.act.k];h+=`<div class="kv"><span>正在造</span><b>${E.n}</b>${bar(g.act.prog,100,'#a8322a')}<span class="m">${Math.floor(g.act.prog)}%</span></div>`;}
  for(const k in GEWU){const E=GEWU[k],done=gwHas(k),lock=E.req&&!has(E.req);
    h+=`<div class="rc gw ${done?'done':''}"><b>${E.n}</b> <span class="m">${done?'已成':lock?'需先推行「'+REF[E.req].n+'」':`${E.cost} 万两 · ${E.mo} 月`}</span><div>${E.d}</div><div class="mod">${E.mod}</div>
      ${done?'':`<button class="sm" ${g.act||lock||G.tre<E.cost?'disabled':''} onclick="gwStart('${k}')">开 造</button>`}</div>`;}

  h+=`<h3 class="tjh">雷 霆</h3>`;
  h+=tjCard('#a8322a','天子亲军',`<p>只听你一个人的兵。内帑出钱招募，火器过半，士气极高。此后军饷照例由太仓支。</p>`,tjCd('guard')?`<span class="m">${Math.ceil(tjCd('guard')/360)} 年后可再募</span>`:`<button class="sm gold" ${G.privy<120?'disabled':''} onclick="raiseGuard()">募亲军 2 万（内帑 120 · 精力 8）</button>`);
  h+=tjCard('#3a3434','诏狱大索',`<p>把在任的贪官一网打尽，抄没家产。朝野震动。</p>`,tjCd('purge')?`<span class="m">${Math.ceil(tjCd('purge')/30)} 月后可再行</span>`:`<button class="sm" onclick="purgeGraft()">大索（精力 12 · 猜忌 +6）</button>`);
  h+=tjCard('#8a2a5a','削藩',`<p>福王在洛阳富可敌国，最后全便宜了李自成。不如现在就拿来。</p>`,tjDone('fiefs')?'<span class="m">已籍没</span>':`<button class="sm" ${G.y<1630?'disabled':''} onclick="seizeFiefs()">籍没诸王庄田（勋戚好感 −40${G.y<1630?' · 崇祯三年后':''}）</button>`);
  h+=tjCard('#2f5a4a','微服私访',`<p>换上布衣，亲眼去看。可能查出贪官、遇到奇人，也可能染病回来。</p>`,
    tjCd('visit')?`<span class="m">${Math.ceil(tjCd('visit')/30)} 月后可再出宫</span>`:mingProvs().map(z=>`<button class="sm" onclick="visitProv('${z}')">${z}</button>`).join(''));
  h+=tjCard('#1f4a6a','经略台湾',`<p>荷兰人此刻在大员筑城。台湾沃野千里，正好安置陕西、河南的饥民——少一个饥民，就少一个流寇。</p>`,
    tjDone('taiwan')?'<span class="m">台湾已归版图 · 太仓每月 +3</span>':gwHas('ship')?`<button class="sm gold" ${G.tre<60?'disabled':''} onclick="takeTaiwan()">逐红毛，移民垦殖（太仓 60 · 精力 10）</button>`:'<span class="m">需格物院先造成「夹板战船」</span>');
  return h;
}

/* ---------- 穿越者的破绽 ---------- */
Object.assign(EV,{
  odd:{kick:'乾清宫 · 深夜',title:'陛下言语古怪',who:'王承恩',
    text:()=>`王承恩跪在灯下，欲言又止：「皇爷近来常说些奴婢听不懂的话——什么『效率』『数据』，昨夜梦中还喊『快存档』……宫里已有人在传，说皇爷是被什么附了体。」`,
    opts:()=>[
      {t:'「朕梦中得神人授书」',d:'皇威 +3 · 宦官好感 +5 · 东林好感 −3',fx(){G.auth+=3;facShift('hg',5);facShift('dl',-3);}},
      {t:'「朕是在说笑」',d:'精力 −2',fx(){G.energy-=2;}},
      {t:'「谁在传？拖出去」',d:'皇威 +2 · 猜忌 +4',fx(){G.auth+=2;G.susp+=4;}},
    ]},
});
HISTORY.push({id:'odd',y:1628,m:2});
Object.defineProperty(EV.dashun,'title',{get:()=>chuang()+'建大顺'});
