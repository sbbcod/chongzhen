'use strict';
/* =========================================================
   崇祯 · 四夷：大明周边的诸势力
   察哈尔（林丹汗）· 朝鲜（李倧）· 东南海寇（郑芝龙、刘香、红毛夷）· 西南土司（安邦彦）
   以及澳门葡人（卖炮）、大员红毛（互市）
   诸势力之间有战有和：后金会西征察哈尔、东征朝鲜；你可以市赏、赏赐、借兵、招抚。
   ========================================================= */
const CHA_CELLS=['察哈尔','归化城','乌珠穆沁','鄂尔多斯'];
const KOR_CELLS=['义州','咸兴','平壤','汉城','全州','釜山','开城','公州','原州','会宁'].filter(n=>n in CID);
const TUSI_CELLS=['安顺'];
const SEA_HARD=new Set(['福州','广州','杭州','苏州','宁波']); // 府城坚固，海寇只敢劫掠沿海州县
const COAST=new Set(['福州','泉州','漳州','潮州','惠州','广州','肇庆','高州','雷州','琼州','宁波','绍兴','温州','杭州','松江','苏州','登州','莱州']);
const CHA_RAID=['宣府','大同','延庆','偏关','榆林'];
const POW_CHAR={4:{n:'林丹汗',born:1592,kind:'将',f:'xq'},5:{n:'李倧',born:1595,kind:'官',f:'dl'},6:{n:'郑芝龙',born:1604,kind:'将',f:'wd'},7:{n:'安邦彦',born:1580,kind:'将',f:'zd'},
  macau:{n:'葡萄牙商长',born:1590,kind:'洋'},dutch:{n:'普特曼斯',born:1597,kind:'洋'}};
const cid=n=>CID[n];
const sideCells=side=>{const r=[];for(let i=0;i<G.cs.length;i++)if(G.cs[i].o===side)r.push(i);return r;};
const sideMen=side=>G.armies.filter(a=>a.side===side).reduce((s,a)=>s+a.men,0);
function homeCell(side){
  const pref={4:'察哈尔',5:'汉城',7:'安顺'}[side];
  if(pref&&G.cs[cid(pref)].o===side)return cid(pref);
  const own=sideCells(side);if(!own.length)return null;
  return own.reduce((x,y)=>G.cs[x].fort>=G.cs[y].fort?x:y);
}

/* ---------- 开局 ---------- */
function powersInit(){
  G.rel=G.rel||{...REL0};
  G.dip={cha:{att:50,sub:false,alive:true,raidCd:0,cells:CHA_CELLS.map(cid)},
    kor:{att:72,fallen:false,saved:false,lend:-999,cells:KOR_CELLS.map(cid),bro:1},
    sea:{zheng:'pirate',next:G.day+260,liu:0},
    tusi:{alive:true,cells:TUSI_CELLS.map(cid)},
    macau:{bought:-999},dutch:{trade:false},cannons:0};
  for(const n of CHA_CELLS){const s=G.cs[cid(n)];s.o=4;s.gar=s.gar0=n==='察哈尔'?.8:.4;}
  for(const n of TUSI_CELLS){const s=G.cs[cid(n)];s.o=7;s.gar=s.gar0=.6;s.fort=Math.max(s.fort,3);}
  for(const n of KOR_CELLS){const s=G.cs[cid(n)];s.o=5;}
  G.cs[cid('皮岛')].o=1;G.cs[cid('皮岛')].fort=4;
  G.dip.cha.main=newArmy(4,'察哈尔铁骑',cid('察哈尔'),6,55,{lead:'林丹汗',mis:{k:'hold'},mix:{b:.1,q:.85,h:.05}}).id;
  newArmy(5,'朝鲜军',cid('汉城'),3.5,35,{lead:'李倧',mis:{k:'hold'},mix:{b:.6,q:.1,h:.3}});
  newArmy(5,'义州镇',cid('义州'),1.5,40,{lead:null,mis:{k:'hold'},mix:{b:.6,q:.15,h:.25}});
  newArmy(7,'水西兵',cid('安顺'),4.5,45,{lead:'安邦彦',mis:{k:'hold'},mix:{b:.9,q:.05,h:.05}});
  const zx=ch('朱燮元');newArmy(1,'川黔兵',cid('贵阳'),4,45,{lead:zx&&zx.st==='idle'?zx.id:null,mis:{k:'guard',z:'贵州'},mix:{b:.85,q:.05,h:.1}});
  seaRaid('郑芝龙','郑家船队',3,'漳州',70);
}
function powersMigrate(){
  if(G.cs.length<CELLS.length){for(let i=G.cs.length;i<CELLS.length;i++){const c=CELLS[i];const gar=c.name==='汉城'?1.2:c.type==='outpost'?.8:.6;
    G.cs.push({o:c.owner0,fort:c.type==='outpost'?5:c.type==='capital'?4:1,gar,gar0:gar,sack:0,siege:null,rt:0});}}
  if(!G.rel)G.rel={...REL0};
  if(G.dip){const K=G.dip.kor,o=G.cs[cid('汉城')].o;for(const n of KOR_CELLS){const i=cid(n);if(!K.cells.includes(i)){K.cells.push(i);G.cs[i].o=o;}}}
  if(!G.dip){const keep=G.armies.slice();powersInit();
    // 旧档：东江兵移驻皮岛
    const dj=G.armies.find(a=>a.side===1&&a.n==='东江兵');if(dj&&CELLS[dj.at].name==='登州')dj.at=cid('皮岛');}
}

/* ---------- 行军许可 ---------- */
function powerCanPass(a,id){const z=CELLS[id].zone,n=CELLS[id].name;
  if(a.side===4)return z==='漠南'||(hostile(4,1)&&CHA_RAID.includes(n));
  if(a.side===5)return z==='朝鲜'||z==='东江';
  if(a.side===6)return COAST.has(n);
  if(a.side===7)return['贵州','四川','云南','广西','湖广'].includes(z);
  return true;
}

/* ---------- 诸势力 AI ---------- */
function powerThink(a){
  if(!G.dip)return;
  if(a.mis.k==='raid')return powRaidThink(a);
  if(a.mis.k==='home'){if(!a.path.length){const h=homeCell(a.side);
      if(a.side===6||h==null){logMsg(`${leaderName(a)}${a.side===6?'扬帆出海':'远遁'}`,'dim');removeArmy(a);return;}
      if(a.at===h)a.mis={k:'hold'};else orderMove(a,h,a.mis);}return;}
  if(a.mis.k==='hunt'){const t=army(a.mis.t);if(!t||!hostile(a.side,t.side)){a.mis={k:'hold'};}else{if(t.at!==a.at&&(!a.path.length||a.path[a.path.length-1]!==t.at))orderMove(a,t.at,a.mis);return;}}
  if(a.path.length)return;
  const own=sideCells(a.side);
  // 守土：境内或邻境有敌
  const near=new Set(own);for(const i of own)for(const j of CELLS[i].nbrs)near.add(j);
  const intr=G.armies.filter(b=>hostile(a.side,b.side)&&b.rout<=0&&near.has(b.at)&&powerCanPass(a,b.at));
  if(intr.length){const t=intr.reduce((x,y)=>stepsBetween(a.at,x.at)<=stepsBetween(a.at,y.at)?x:y);
    if(power(a,t.at)>=power(t,t.at)*.8){orderMove(a,t.at,{k:'hunt',t:t.id});return;}
    const h=homeCell(a.side);if(h!=null&&a.at!==h&&!G.armies.some(b=>b.at===h&&hostile(a.side,b.side))){orderMove(a,h,{k:'hold'});return;}
    // 守不住：向远处退
    const far=own.filter(i=>!G.armies.some(b=>hostile(a.side,b.side)&&(b.at===i||CELLS[i].nbrs.includes(b.at))));
    if(far.length&&!far.includes(a.at)){orderMove(a,pick(far),{k:'hold'});}
    return;}
  // 收复故土
  const D=a.side===4?G.dip.cha:a.side===5?G.dip.kor:a.side===7?G.dip.tusi:null;
  if(D&&D.cells){const lost=D.cells.find(i=>G.cs[i].o!==a.side&&hostile(a.side,G.cs[i].o)&&!G.armies.some(b=>b.at===i&&hostile(a.side,b.side)));
    if(lost!=null&&a.men>2){orderMove(a,lost,{k:'move',t:lost});return;}}
  // 土司：趁虚而入
  if(a.side===7&&hostile(7,1)&&a.men>3.5&&own.length<3&&rnd()<.03){
    const t=CELLS[a.at].nbrs.filter(j=>G.cs[j].o===1&&CELLS[j].zone==='贵州'&&sidePowerAt(j,1)<power(a)*.5);
    if(t.length){const j=pick(t);orderMove(a,j,{k:'move',t:j});return;}}
  const h=homeCell(a.side);
  if(h!=null&&a.at!==h&&!own.includes(a.at))orderMove(a,h,{k:'hold'});
}
function powRaidThink(a){
  if(G.day>=a.raid.until||a.men<a.raid.men0*.45){a.mis={k:'home'};const h=a.side===6?null:homeCell(a.side);
    if(h==null){logMsg(`${leaderName(a)}${a.side===6?'满载而去，扬帆出海':'远遁'}`,'dim');removeArmy(a);}else orderMove(a,h,a.mis);return;}
  if(a.path.length||G.cs[a.at].siege)return;
  if(a.at!==a.raid.target&&G.cs[a.raid.target].o===1){orderMove(a,a.raid.target,a.mis);return;}
  if(a.side===6&&(a.raid.hits||0)>=2){a.raid.until=G.day;return;}
  const opts=CELLS[a.at].nbrs.filter(j=>G.cs[j].o===1&&powerCanPass(a,j)&&j!==KINGS&&!(a.side===6&&SEA_HARD.has(CELLS[j].name))&&sidePowerAt(j,1)<power(a)*.7);
  if(opts.length){a.raid.target=pick(opts);orderMove(a,a.raid.target,a.mis);}
}
// 后金征伐：mis={k:'camp',side,cell?,until}
function jinCampThink(a){
  const m=a.mis;
  const done=G.day>=m.until||a.mor<30||!hostile(2,m.side)||(m.cell!=null?G.cs[m.cell].o!==m.side&&G.cs[m.cell].o!==(m.side===1?1:m.side):!sideCells(m.side).length);
  if(done){if(m.side===5&&!G.dip.kor.fallen&&!G.dip.kor.saved&&G.day>=m.until)korSaved();
    a.mis={k:'home'};orderMove(a,CID['盛京'],a.mis);return;}
  if(a.path.length||G.cs[a.at].siege)return;
  let t=m.cell;
  if(t==null){const own=sideCells(m.side);const cap=homeCell(m.side);
    t=own.filter(i=>stepsBetween(a.at,i,12)<99).sort((x,y)=>stepsBetween(a.at,x,12)-stepsBetween(a.at,y,12)+(y===cap?.5:0)-(x===cap?.5:0))[0];}
  if(t==null){a.mis={k:'home'};orderMove(a,CID['盛京'],a.mis);return;}
  if(t!==a.at)orderMove(a,t,m);
}
function jinCampaign(side,men,months,cell,name){
  if(G.flags.jinDead)return null;
  const from=G.cs[CID['盛京']].o===2?CID['盛京']:CID['辽阳'];
  men=Math.min(men,Math.max(2,G.jin.pool+2));G.jin.pool=Math.max(0,G.jin.pool-men*.6);
  const a=newArmy(2,name||'八旗',from,men,82,{lead:jinLeader(),mis:{k:'camp',side,cell,until:G.day+months*30}});
  setRel(2,side,'war');jinCampThink(a);
  return a;
}

/* ---------- 海寇 ---------- */
function seaRaid(lead,name,men,targetName,days){
  const t=targetName?cid(targetName):pick([...COAST].filter(n=>!SEA_HARD.has(n)).map(cid).filter(i=>G.cs[i].o===1));if(t==null)return null;
  const land=G.cs[t].o===1?t:t;
  const a=newArmy(6,name,land,men,55,{lead,mis:{k:'raid'},raid:{target:t,until:G.day+days,men0:men},mix:{b:.55,q:0,h:.45}});
  logMsg(`${lead}率${name}犯${CELLS[t].name}！`,'bad');
  return a;
}

/* ---------- 被攻占时 ---------- */
function powersOnCapture(id,side,prev){
  if(!G.dip)return;const c=CELLS[id],s=G.cs[id],p=G.prov[c.zone];
  if((side===6||side===4)&&c.zone in PROV_BASE){s.tmp=1;s.sack=12;if(p){p.mor-=3;p.pop*=.992;}
    for(const a of G.armies)if(a.side===side&&a.raid&&a.at===id)a.raid.hits=(a.raid.hits||0)+1;}
  if(prev===5&&side===2&&c.name==='汉城'&&!G.dip.kor.fallen)korFall();
  if(prev===4&&!sideCells(4).length&&G.dip.cha.alive)chaFall(side);
  if(prev===7&&!sideCells(7).length&&G.dip.tusi.alive&&!G.armies.some(a=>a.side===7))tusiEnd('war');
  if(c.name==='皮岛'&&side===2){logMsg('皮岛陷落，东江镇覆没','bad');G.auth=Math.max(0,G.auth-3);}
}
function chaFall(by){
  const D=G.dip.cha;D.alive=false;D.fellY=G.y;D.sub=false;setRel(1,4,'peace');
  for(const i of sideCells(4)){G.cs[i].o=by===1?1:2;if(by===1&&typeof occStart==='function')occStart(i,4);}
  const men=sideMen(4);for(const a of G.armies.filter(a=>a.side===4))removeArmy(a);
  if(by!==1){G.jin.pool+=3+men*.5;G.jin.mult+=.05;G.flags.yuxi=1;queueEvent('chaFall');}
  else{G.auth=Math.min(100,G.auth+6);D.crusade=0;D.byMing=1;
    if(!G.flags.jinDead){G.jin.pool+=2+men*.3;G.jin.mult+=.03;}
    logMsg(`王师破察哈尔，林丹汗败走。牧地归大明，但漠南诸部多不愿内附，转投${G.jin.name}`,'good');toast('察哈尔平');}
}
function korFall(){
  const D=G.dip.kor;D.fallen=true;D.fellY=G.y;
  setRel(1,5,'peace');setRel(2,5,'peace');
  for(const i of D.cells)if(G.cs[i].o===2)G.cs[i].o=5;
  for(const a of G.armies.filter(a=>a.side===2&&a.mis.k==='camp'&&a.mis.side===5)){a.mis={k:'home'};orderMove(a,CID['盛京'],a.mis);}
  G.jin.pool+=2;G.jin.mult+=.03;
  if(G.cs[cid('皮岛')].o===1)D.pidao=G.day+150;
  queueEvent('korFall');
}
function korSaved(){const D=G.dip.kor;D.saved=true;D.att=Math.min(100,D.att+30);setRel(2,5,'peace');G.auth=Math.min(100,G.auth+5);G.jin.mult=Math.max(1,G.jin.mult-.04);
  logMsg(`${G.jin.name}东征无功而返，朝鲜得全`,'good');toast('朝鲜得全');}
function tusiEnd(how){const D=G.dip.tusi;D.alive=false;D.end=how;
  if(how==='war'){G.auth=Math.min(100,G.auth+5);logMsg('水西平定，奢安之乱终结','good');toast('奢安之乱平');}
  for(const i of sideCells(7))G.cs[i].o=1;
  for(const a of G.armies.filter(a=>a.side===7))removeArmy(a);setRel(1,7,'peace');}

/* ---------- 每月 ---------- */
function powersMonth(){
  const D=G.dip;if(!D)return;
  // 察哈尔：市赏换和好，不给就叩边
  const C=D.cha;
  if(C.alive){
    C.att=clamp(C.att+(C.sub?3:-2),0,100);
    if(C.crusade){C.att=0;setRel(1,4,'war');}
    if(C.sub&&relOf(1,4)!=='war')setRel(1,4,C.att>=55?'ally':'peace');
    const raiding=G.armies.some(a=>a.side===4&&a.mis.k==='raid');
    if(!C.crusade&&relOf(1,4)==='war'&&!raiding&&!G.armies.some(a=>a.side===4&&a.mis.k==='home')){setRel(1,4,'peace');C.att=Math.max(C.att,35);C.raidCd=G.day+300;}
    if(!C.sub&&C.att<30&&(relOf(1,4)!=='war'||(C.crusade&&!raiding&&rnd()<.5))&&G.day>=C.raidCd&&rnd()<.3){
      const m=army(C.main);if(m&&m.men>2&&m.mis.k==='hold'&&!inBattle(m)){setRel(1,4,'war');
        const t=CHA_RAID.map(cid).filter(i=>G.cs[i].o===1).sort((x,y)=>stepsBetween(m.at,x)-stepsBetween(m.at,y))[0];
        if(t!=null){m.mis={k:'raid'};m.raid={target:t,until:G.day+50,men0:m.men};orderMove(m,t,m.mis);logMsg(C.crusade?`王师来讨，林丹汗避实击虚，率骑兵反攻${CELLS[t].name}！`:`林丹汗以市赏不至，率察哈尔骑兵叩${CELLS[t].name}！`,'bad');toast('察哈尔叩边');}}}
    // 部众：有地则生息
    const m=army(C.main),cells=sideCells(4).length;
    if(m&&m.men<9&&cells)m.men+=.08*cells;
    if(!m&&cells>=1&&rnd()<.2){C.main=newArmy(4,'察哈尔铁骑',homeCell(4),2,50,{lead:'林丹汗',mis:{k:'hold'},mix:{b:.1,q:.85,h:.05}}).id;}
    // 林丹汗西奔：地尽而病死
    if(G.y>=1634&&cells<=1&&rnd()<.15)chaFall(2);
  }
  // 后金西征察哈尔（史载崇祯五年）
  if(C.alive&&!G.flags.jinDead&&!G.peace&&!G.flags.jinWest&&(G.y>1632||(G.y===1632&&G.m>=4))){G.flags.jinWest=1;queueEvent('jinWest');}
  // 朝鲜
  const K=D.kor;
  if(!K.fallen){K.att=clamp(K.att+(K.att<60?.5:-.3),0,100);
    const ka=G.armies.find(a=>a.side===5&&a.n==='朝鲜军');if(ka&&ka.men<4)ka.men+=.05;}
  if(K.fallen&&K.pidao&&G.day>=K.pidao&&G.cs[cid('皮岛')].o===1&&!G.flags.jinDead){K.pidao=0;
    jinCampaign(1,3,4,cid('皮岛'),'清军（挟朝鲜船）');queueEvent('pidao');}
  // 海寇
  const S=D.sea;
  if(G.day>=S.next&&!G.flags.shun){
    if(S.zheng==='pirate'){seaRaid('郑芝龙','郑家船队',3+rnd(),null,60);S.next=G.day+240+rnd()*120;}
    else if(G.y>=1630&&G.y<=1635&&S.liu<4){S.liu++;seaRaid('刘香','刘香船队',1.6+rnd(),pick(['泉州','漳州','潮州','惠州','温州']),50);S.next=G.day+260+rnd()*120;}
    else S.next=G.day+400;}
  // 土司
  const T=D.tusi;
  if(T.alive){const a=G.armies.find(a=>a.side===7);
    if(a&&a.men<5&&sideCells(7).length)a.men+=.04*sideCells(7).length;
    if(!a&&!sideCells(7).length)tusiEnd('war');}
  // 被掠之地，寇去则复
  for(let i=0;i<G.cs.length;i++){const s=G.cs[i];
    if((s.o===6||s.o===4)&&s.tmp&&!G.armies.some(a=>a.side===s.o&&a.at===i)){s.o=1;s.tmp=0;}}
}
function powersLedger(L){
  const D=G.dip;if(!D)return;
  if(D.cha.alive&&D.cha.sub)L.out['察哈尔市赏']=2;
  if(D.sea.zheng==='ming')L.in['海上饷税']=2.5;
  if(D.dutch.trade)L.in['红毛互市']=2;
}

/* ---------- 朝鲜朝贡：大明是宗主，朝鲜岁遣使臣，奉大明正朔 ---------- */
function korTribute(){
  const K=G.dip&&G.dip.kor;if(!K)return;
  if(K.fallen){if(!K.toQing){K.toQing=1;logMsg(`朝鲜贡使改赴${G.jin.name}，不复来京`,'bad');}return;}
  if(!isAlly(1,5)||G.cs[cid('汉城')].o!==5)return;
  G.auth=Math.min(100,G.auth+1);G.privy+=4;K.att=Math.min(100,K.att+1);
  logMsg('朝鲜贡使至京，进人参、貂皮、马匹，奉表称臣','good');
}

/* ---------- 旨意 ---------- */
function doChaSub(on){const C=G.dip.cha;if(!C.alive)return;if(C.crusade){toast('正在交兵，须先议和');return;}if(!spend(2))return;C.sub=on;
  if(on){C.att=Math.min(100,C.att+10);if(relOf(1,4)!=='war')setRel(1,4,C.att>=55?'ally':'peace');logMsg('许察哈尔市赏，岁给银两','ming');}
  else{C.att=Math.max(0,C.att-15);if(relOf(1,4)==='ally')setRel(1,4,'peace');logMsg('停发察哈尔市赏','ming');}
  G.ledger=computeLedger();refresh();}
// 兴兵讨伐：撕破市赏之约，与察哈尔开战。史上明廷从未讨伐林丹汗
function doChaWar(){const C=G.dip.cha;if(!C.alive||C.crusade)return;
  if(typeof confirm==='function'&&!confirm('讨伐察哈尔？\n· 市赏作废，林丹汗从此为敌，会南下报复\n· 朝中议论师出无名（东林好感 −6 · 皇威 −2）\n· 林丹汗若亡，漠南诸部多半转投后金'))return;
  if(!spend(3,'mil'))return;
  C.crusade=1;C.sub=false;C.att=0;setRel(1,4,'war');C.raidCd=G.day+20;G.auth=Math.max(0,G.auth-2);facShift('dl',-6);
  logMsg('诏讨察哈尔林丹汗。言官交章：「舍腹心之患，而击肘腋之援」','ming');toast('兴兵讨伐察哈尔');G.ledger=computeLedger();refresh();}
function doChaPeace(){const C=G.dip.cha;if(!C.crusade)return;if(G.tre<20){toast('太仓银不足');return;}if(!spend(3))return;G.tre-=20;
  C.crusade=0;C.att=25;C.raidCd=G.day+300;setRel(1,4,'peace');
  for(const a of G.armies.filter(a=>a.side===4&&a.mis.k==='raid')){a.mis={k:'home'};orderMove(a,homeCell(4)??a.at,a.mis);}
  logMsg('遣使赍银二十万，与林丹汗罢兵','ming');refresh();}
function doChaGift(){if(G.dip.cha.crusade){toast('正在交兵，须先议和');return;}const C=G.dip.cha;if(G.tre<20){toast('太仓银不足');return;}if(!spend(3))return;G.tre-=20;C.att=Math.min(100,C.att+20);
  const m=army(C.main);if(m)m.men+=1;if(relOf(1,4)==='war'){setRel(1,4,'peace');for(const a of G.armies.filter(a=>a.side===4&&a.mis.k==='raid')){a.mis={k:'home'};orderMove(a,homeCell(4)??a.at,a.mis);}}
  logMsg('遣使厚赏林丹汗，许以夹击后金','ming');refresh();}
function doKorGift(){const K=G.dip.kor;if(G.tre<10){toast('太仓银不足');return;}if(!spend(2))return;G.tre-=10;K.att=Math.min(100,K.att+15);
  logMsg('遣使赏赐朝鲜国王','ming');refresh();}
function doKorLend(){const K=G.dip.kor;
  if(!isAlly(1,5)){toast('朝鲜已不奉大明号令');return;}
  if(K.att<50){toast('朝鲜好感不足');return;}
  if(G.day-K.lend<360){toast('一年之内不可再借');return;}
  const ka=G.armies.find(a=>a.side===5&&a.men>=2.5);if(!ka){toast('朝鲜无兵可借');return;}
  if(!spend(4))return;K.lend=G.day;K.att-=20;const men=Math.min(1.5,ka.men-1);ka.men-=men;
  const pd=cid('皮岛'),at=G.cs[pd].o===1?pd:CID['登州'];
  newArmy(1,'朝鲜援兵',at,men,40,{mis:{k:'hold'},mix:{...mixOf(ka)}});
  logMsg(`朝鲜遣兵 ${menStr(men)} 助战，屯${CELLS[at].name}`,'good');toast('朝鲜援兵到');refresh();}
function doZhengZhaofu(){const S=G.dip.sea;if(S.zheng!=='pirate')return;if(G.tre<20){toast('太仓银不足');return;}if(!spend(4))return;G.tre-=20;zhengJoin();refresh();}
function zhengJoin(){const S=G.dip.sea;S.zheng='ming';
  for(const a of G.armies.filter(a=>a.side===6&&a.lead==='郑芝龙'))removeArmy(a);
  newArmy(1,'郑家水师',cid('泉州'),3,60,{mis:{k:'guard',z:'福建'},mix:{b:.5,q:0,h:.5}}).navy=1;
  S.next=G.day+300;logMsg('郑芝龙受抚，授海防游击，郑家水师归顺','good');toast('郑芝龙受抚');G.ledger=computeLedger();}
function doTusiZhaofu(){const T=G.dip.tusi;if(!T.alive||!hostile(1,7))return;if(G.tre<25){toast('太仓银不足');return;}if(!spend(4))return;
  G.tre-=25;G.auth=Math.max(0,G.auth-2);setRel(1,7,'peace');T.peace=1;logMsg('招抚水西安邦彦，许其世袭','ming');refresh();}
function doBuyCannon(){const M2=G.dip.macau;if(G.day-M2.bought<180){toast(`葡人新炮尚在铸造，${180-(G.day-M2.bought)} 日后可再购`);return;}
  if(G.tre<25){toast('太仓银不足');return;}if(!spend(2))return;G.tre-=25;M2.bought=G.day;G.dip.cannons++;
  logMsg('自澳门购得红夷大炮一批，可配给军队','ming');toast('红夷炮到');refresh();}
function doFitCannon(id){const a=army(id);if(!a||!G.dip.cannons)return;if(G.cs[a.at].o!==1){toast('须在本朝城池配炮');return;}
  G.dip.cannons--;const m={...mixOf(a)},add=Math.min(.12,1-m.h);const k=(1-m.h-add)/Math.max(.01,1-m.h);m.b*=k;m.q*=k;m.h+=add;a.mix=m;a.q=Math.min(100,a.q+2);
  logMsg(`${a.n}配红夷大炮`,'ming');refresh();}
function doDutchTrade(on){const Dd=G.dip.dutch;if(!spend(2))return;Dd.trade=on;if(on){G.auth=Math.max(0,G.auth-2);logMsg('许红毛夷于漳州互市','ming');}else logMsg('罢红毛互市','ming');G.ledger=computeLedger();refresh();}

/* ---------- 史事 ---------- */
Object.assign(EV,{
  chaDemand:{kick:'崇祯元年 · 宣府',title:'林丹汗叩关索赏',cond:()=>G.dip&&G.dip.cha.alive,
    text:()=>`察哈尔林丹汗遣使至宣府，索要旧日市赏。<br>他是漠南蒙古共主，与后金为仇；但部众饥寒，若不给银，便要自己来取。`,
    fore:'史载：明廷先拒后许，林丹汗一度兵临大同，次年复给市赏。',
    opts:()=>[
      {t:'许以市赏，结为外援',d:'每月 −2 万两 · 察哈尔好感 +20 · 与之盟好',mod:'改变历史：联蒙抗金',fx(){const C=G.dip.cha;C.sub=true;C.att=Math.min(100,C.att+20);setRel(1,4,'ally');G.ledger=computeLedger();}},
      {t:'虏情叵测，不予',d:'察哈尔好感 −20 · 恐其叩边',note:'史载如此',fx(){G.dip.cha.att=Math.max(0,G.dip.cha.att-20);}},
    ]},
  zheng:{kick:'崇祯元年 · 福建',title:'郑芝龙请降',cond:()=>G.dip&&G.dip.sea.zheng==='pirate',
    text:()=>`福建巡抚熊文灿奏：海寇郑芝龙拥船数百、众数万，屡败官军，却从不滥杀，今遣人请降。<br>招安要花银子，还得给他官做；剿，则闽浙沿海永无宁日。`,
    fore:'史载：郑芝龙受抚，授海防游击，后败荷兰于料罗湾、平刘香，富甲东南。',
    opts:()=>[
      {t:'招抚之，授海防游击',d:'太仓 −20 · 郑家水师 3 万归你 · 每月海上饷税 +2.5 万两',note:'史载如此',fx(){G.tre-=20;zhengJoin();}},
      {t:'海寇岂可为官，发兵剿之',d:'郑芝龙继续劫掠沿海',fx(){G.auth+=1;}},
    ]},
  jinWest:{kick:'崇祯五年 · 漠南',title:'皇太极西征察哈尔',cond:()=>G.dip&&G.dip.cha.alive&&!G.flags.jinDead,
    text:()=>`${G.jin.name}合科尔沁、喀喇沁诸部，举兵西征察哈尔林丹汗。<br>林丹汗若亡，漠南蒙古尽归${G.jin.name}，再无人牵制其侧后。`,
    fore:'史载：林丹汗不战西奔，崇祯七年病死青海，其子额哲献传国玉玺于皇太极。',
    opts:()=>[
      {t:'厚赏林丹汗，令其坚守',d:'太仓 −20 · 察哈尔增兵 2 万 · 与之盟好',mod:'改变历史',fx(){G.tre-=20;const C=G.dip.cha;C.att=Math.min(100,C.att+25);setRel(1,4,'ally');const m=army(C.main);if(m)m.men+=2;jinCampaign(4,7,8,null,'八旗西征');}},
      {t:'坐观虎斗',d:'由他们去打',note:'史载如此',fx(){jinCampaign(4,7,8,null,'八旗西征');}},
    ]},
  chaFall:{kick:'漠南',title:'林丹汗败亡',
    text:()=>`林丹汗兵败西奔，病死于青海大草滩。其子额哲率部众降于${G.jin.name}，献上元朝传国玉玺。<br>漠南蒙古尽归${G.jin.name}，其兵源、马匹大增，入塞之路也多了几条。`,
    opts:()=>[{t:'知道了',d:`${G.jin.name}兵源大增 · 战力 +5%`,fx(){}}]},
  korInv:{raid:1,kick:'崇祯九年 · 鸭绿江',title:'清军东征朝鲜',cond:()=>G.dip&&!G.dip.kor.fallen&&!G.flags.jinDead,
    text:()=>`朝鲜国王李倧拒不称臣，${G.jin.name}主亲率大军渡鸭绿江，直扑汉城。<br>朝鲜是大明二百余年的藩属，皮岛东江镇也靠朝鲜接济。救，还是不救？`,
    fore:'史载：明廷无力东顾，李倧出南汉山城，于三田渡向皇太极三跪九叩，朝鲜改奉清朝正朔。',
    opts:()=>[
      {t:'发兵援朝',d:'东江兵及就近军队渡海驰援汉城 · 朝鲜好感 +15',mod:'改变历史',fx(){G.dip.kor.att=Math.min(100,G.dip.kor.att+15);const a=jinCampaign(5,8,5,cid('汉城'),'八旗东征');
        const s=G.armies.filter(b=>b.side===1&&!b.disobey&&stepsBetween(b.at,cid('皮岛'),6)<=3).slice(0,2);for(const b of s)issueOrder(b,cid('汉城'),{k:'move',t:cid('汉城')});}},
      {t:'遣使责问，按兵不动',d:'朝鲜好感 −20',note:'史载如此',fx(){G.dip.kor.att=Math.max(0,G.dip.kor.att-20);jinCampaign(5,8,5,cid('汉城'),'八旗东征');}},
    ]},
  korFall:{kick:'朝鲜 · 三田渡',title:'朝鲜屈服',
    text:()=>`汉城陷落。李倧出降，向${G.jin.name}主行三跪九叩之礼，送世子为质，改奉${G.jin.name}正朔。<br>从此朝鲜不再是大明的藩屏，皮岛东江镇孤悬海上。`,
    opts:()=>[{t:'痛哉',d:`${G.jin.name}兵源 +2 万 · 朝鲜不再与大明盟好`,fx(){G.auth=Math.max(0,G.auth-3);}}]},
  pidao:{kick:'皮岛',title:'清兵攻皮岛',
    text:()=>`${G.jin.name}挟朝鲜水师，渡海攻皮岛。东江镇孤军无援。`,
    fore:'史载：崇祯十年四月皮岛陷落，总兵沈世魁被杀。',
    opts:()=>[{t:'令东江死守',d:'',fx(){for(const a of G.armies.filter(a=>a.side===1&&a.at===cid('皮岛')))a.mor=Math.min(100,a.mor+15);}},
      {t:'弃岛，撤回登州',d:'东江兵退登州',fx(){for(const a of G.armies.filter(a=>a.side===1&&a.at===cid('皮岛')))issueOrder(a,CID['登州'],{k:'hold'});}}]},
  shuixi:{kick:'崇祯二年 · 水西',title:'朱燮元请剿水西',cond:()=>G.dip&&G.dip.tusi.alive&&hostile(1,7),
    text:()=>`川贵总督奏：奢崇明号「大梁王」、安邦彦号「四裔大长老」，合兵十余万，深入永宁、赤水。臣已在五峰山、桃红坝一带设伏，只待粮饷到位，可一举歼之。`,
    fore:'史载：朱燮元诱敌深入，于五峰山斩奢崇明、安邦彦，奢安之乱平。',
    opts:()=>[
      {t:'拨饷进剿',d:'太仓 −20 · 水西兵大败',note:'史载如此',fx(){G.tre-=20;for(const a of G.armies.filter(a=>a.side===7)){a.men*=.3;a.mor=15;}
        logMsg('五峰山大捷，斩奢崇明、安邦彦','good');tusiEnd('war');}},
      {t:'招抚之',d:'太仓 −25 · 许其世袭',fx(){G.tre-=25;setRel(1,7,'peace');G.dip.tusi.peace=1;}},
      {t:'库银紧，暂缓',d:'',fx(){}},
    ]},
  dutch:{kick:'崇祯六年 · 料罗湾',title:'红毛夷犯闽',cond:()=>G.dip&&!G.dip.dutch.trade,
    text:()=>`盘踞大员的红毛夷（荷兰人）驾夹板巨舰，炮击厦门，焚毁战船，要求开放互市。<br>他们的炮比我们的大，但人少，离不开岸上的补给。`,
    fore:'史载：郑芝龙以火船突袭，于料罗湾大破荷兰舰队。',
    opts:()=>[
      {t:'令水师迎击',d:G.dip&&G.dip.sea.zheng==='ming'?'郑家水师赶赴漳州':'没有可用的水师，只能陆上防守',note:'史载如此',fx(){const t=cid('漳州');seaRaid('普特曼斯','红毛夷',1.4,'漳州',45).mix={b:.4,q:0,h:.6};
        const z=findArmy('郑家水师');if(z)issueOrder(z,t,{k:'move',t});}},
      {t:'许其互市',d:'每月 +2 万两 · 皇威 −2',mod:'改变历史',fx(){G.dip.dutch.trade=true;G.auth-=2;G.ledger=computeLedger();}},
    ]},
});
HISTORY.push({id:'shuixi',y:1629,m:8},{id:'chaDemand',y:1628,m:6},{id:'zheng',y:1628,m:8},{id:'dutch',y:1633,m:7},{id:'korInv',y:1636,m:12});

/* ---------- 四夷面板 ---------- */
const REL_N={war:['交战','r'],peace:['相安','y'],ally:['盟好','g']};
function powCard(key,side,title,body,acts){
  const pc=POW_CHAR[side??key],rel=side?relOf(1,side):null,R=rel?REL_N[rel]:null;
  return`<div class="pw" style="--pc:${side?SIDE[side].seal:'#6a5a3a'}"><div class="pwh">${pc?`<img class="pt" src="${portraitURL({...pc,st:'idle'})}">`:''}<div><b>${title}</b>${R?` <span class="rel ${R[1]}">${R[0]}</span>`:''}<div class="m">${pc?pc.n:''}</div></div></div>
    <div class="pwb">${body}</div>${acts?`<div class="btns">${acts}</div>`:''}</div>`;
}
function renderSiyi(){
  const D=G.dip;if(!D)return'';
  const C=D.cha,K=D.kor,S=D.sea,T=D.tusi;let h='<p class="hint">大明不止一个敌人，也不止一个邻居。后金之外，蒙古、朝鲜、海上、西南，各有打算。</p>';
  if(!G.flags.jinDead){const E=jinEra(),f=jinFear(CID['广宁']);h+=powCard('jin',2,`${G.jin.name} · 国势：${E.n}`,`<div class="m">八旗主力 ${menStr(G.armies.filter(a=>a.side===2).reduce((t,a)=>t+a.men,0))} · 后备约 ${menStr(G.jin.pool)} · 战力 ×${(G.jin.mult*E.mul/1.7).toFixed(2)}（相对其全盛）${E.siege<1?' · <span class="g">攻坚城乏力</span>':''}</div>
    <p>${E.d}</p><div class="m">官军出城与之野战，战力约 ×${f.toFixed(2)}；凭坚城而守不打折扣。</div>`);}
  h+=powCard('cha',4,'察哈尔 · 林丹汗',C.alive?`<div class="kv"><span>好感</span>${bar(C.att,100,tone2(C.att))}<b>${C.att.toFixed(0)}</b></div>
    <div class="m">骑兵 ${menStr(sideMen(4))} · 牧地 ${sideCells(4).length} 处 · 与${G.jin.name}${hostile(2,4)?'<span class="r">交战</span>':'相安'}${C.sub?' · <span class="g">岁给市赏</span>':''}${C.crusade?' · <span class="r">王师征讨中</span>':''}</div>
    <p>漠南蒙古共主，${G.jin.name}的死敌。给市赏就是外援，能拖住${G.jin.name}的侧后；不给，他就自己来宣大抢。</p>`:`<p class="m">${yearName(C.fellY)}败亡，部众${C.byMing?'散走，多投':'归于'}${G.jin.name}。</p>`,
    C.alive?(C.crusade?`<button class="sm gold" onclick="doChaPeace()">遣使议和（20 万两）</button>`:`${C.sub?`<button class="sm" onclick="doChaSub(false)">停发市赏</button>`:`<button class="sm gold" onclick="doChaSub(true)">许以市赏（月 2 万两）</button>`}<button class="sm" onclick="doChaGift()">遣使厚赏（20 万两）</button><button class="sm" onclick="doChaWar()">兴兵讨伐</button>`):'');
  h+=powCard('kor',5,'朝鲜 · 李倧',`<div class="kv"><span>好感</span>${bar(K.att,100,tone2(K.att))}<b>${K.att.toFixed(0)}</b></div>
    <div class="m">兵 ${menStr(sideMen(5))} · 城 ${sideCells(5).length} 座${K.fallen?` · <span class="r">崇祯${K.fellY-1627}年臣服${G.jin.name}</span>`:''}${hostile(2,5)?' · <span class="r">正遭${G.jin.name}攻打</span>':''}</div>
    <p>${K.fallen?`朝鲜已改奉${G.jin.name}正朔，贡使不再来京，皮岛孤悬。`:`大明的藩属国，奉大明正朔、受大明册封，岁遣贡使（每年正月：皇威 +1、内帑 +4 万）。万历年间壬辰之役，大明出兵救朝鲜于倭乱，朝鲜君臣感念「再造之恩」。${K.bro?`<br>天启七年春${G.jin.name}兵入朝鲜（丁卯之役），李倧被迫与${G.jin.name}约为「兄弟之国」，但仍奉大明为君父。`:''}<br>盟好时，官军在朝鲜境内可以就食，皮岛东江镇也靠它接济；好感够了还能借兵。`}</p>`,
    !K.fallen?`<button class="sm" onclick="doKorGift()">赏赐（10 万两）</button><button class="sm" ${!isAlly(1,5)||K.att<50?'disabled':''} onclick="doKorLend()">借兵 1.5 万（好感 −20）</button>`:'');
  h+=powCard('sea',6,'东南海上 · 郑芝龙',S.zheng==='pirate'?`<p>闽海巨寇，船数百艘。不时登岸劫掠福建、广东、浙江。也想做官。</p>`:`<p class="g">已受抚为海防游击，郑家水师镇守福建，每月上缴海上饷税。</p>${G.y>=1630&&S.liu<4?'<p class="m">另有海寇刘香，时时犯边。</p>':''}`,
    S.zheng==='pirate'?`<button class="sm gold" onclick="doZhengZhaofu()">招抚（20 万两）</button>`:'');
  h+=powCard('tusi',7,'西南土司 · 安邦彦',T.alive?`<div class="m">兵 ${menStr(sideMen(7))} · 据 ${sideCells(7).map(i=>CELLS[i].name).join('、')||'山林'}${T.peace?' · <span class="g">已受抚</span>':''}</div>
    <p>水西宣慰使安位之叔，挟幼主专水西之政，与永宁奢崇明合兵反叛已七年，据黔西山地。剿要兵，抚要钱。</p>`:`<p class="m">${T.end==='war'?'奢安之乱已平。':'已归附。'}</p>`,
    T.alive&&hostile(1,7)?`<button class="sm" onclick="doTusiZhaofu()">招抚（25 万两 · 皇威 −2）</button>`:'');
  h+=powCard('macau',null,'澳门 · 葡萄牙人',`<p>西洋商人，会铸西洋大炮（时人亦称红夷炮）。买来的炮可以在军队卡片上「配红夷炮」，提高火器比例。</p><div class="m">库存红夷炮 ${D.cannons} 批</div>`,
    `<button class="sm" onclick="doBuyCannon()">购炮一批（25 万两）</button>`);
  h+=powCard('dutch',null,'大员 · 红毛夷',`<p>荷兰人据台湾大员，船坚炮利，想在漳州互市。许了有银子进账，但朝野会说你示弱。</p>${D.dutch.trade?'<div class="g">已许互市</div>':''}`,
    D.dutch.trade?`<button class="sm" onclick="doDutchTrade(false)">罢互市</button>`:`<button class="sm" onclick="doDutchTrade(true)">许互市（月 +2 万两）</button>`);
  return h;
}
