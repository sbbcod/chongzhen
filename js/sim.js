'use strict';
/* =========================================================
   崇祯 · 模拟核心：时间、财政、省份、派系、人物、军团、改革
   ========================================================= */
const M=MAPDATA,PLAYER=1,JIN=2,KOU=3;
const TAU=Math.PI*2,clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,rnd=Math.random,pick=a=>a[Math.floor(rnd()*a.length)];
const SIDE={
  0:{n:'蒙古诸部',ink:'#5a4630',seal:'#7a6a50',fill:'#ddd0aa',band:'#8a7a5a'},
  1:{n:'大明',ink:'#7a1a10',seal:'#a8322a',fill:'#ecd59c',band:'#b0452f'},
  2:{n:'后金',ink:'#1f2b33',seal:'#26343e',fill:'#a3a8a2',band:'#1f2b33'},
  3:{n:'流寇',ink:'#6a3a08',seal:'#8a5a14',fill:'#d9b36a',band:'#7a4a0a'},
  4:{n:'察哈尔',ink:'#1f4a5a',seal:'#2f6a7e',fill:'#b4c9c4',band:'#245a6a'},
  5:{n:'朝鲜',ink:'#2a5a34',seal:'#3a7a48',fill:'#c6d6aa',band:'#386a3a'},
  6:{n:'海寇',ink:'#24325e',seal:'#33468a',fill:'#b2bad2',band:'#2a3a76'},
  7:{n:'土司',ink:'#5e2450',seal:'#86386e',fill:'#d6b6c6',band:'#70285a'},
};
const SIDES=Object.keys(SIDE).map(Number);
// 诸势力之间：war 交战 · peace 相安 · ally 盟好
const RELK=(a,b)=>a<b?a+'_'+b:b+'_'+a;
const REL0={'1_2':'war','1_3':'war','1_6':'war','1_7':'war','2_4':'war','1_5':'ally','1_4':'peace'};
function relOf(a,b){if(a===b)return'self';if(!a||!b)return'peace';return(G&&G.rel&&G.rel[RELK(a,b)])||'peace';}
const hostile=(a,b)=>relOf(a,b)==='war';
const isAlly=(a,b)=>relOf(a,b)==='ally';
function setRel(a,b,r){G.rel[RELK(a,b)]=r;}

/* ---------- 地图几何（静态） ---------- */
const CELLS=M.cells.map((d,i)=>{
  const c={id:i,name:d.name,zone:d.zone,type:d.type,wall:d.wall,owner0:d.owner,cx:d.cx,cy:d.cy,nbrs:d.nbrs.slice(),
    outline:d.outline.map(([x,y])=>({x,y})),edges:d.edges.map(([j,p])=>({j,pts:p.map(([x,y])=>({x,y}))}))};
  c.path=new Path2D();c.outline.forEach((p,k)=>k?c.path.lineTo(p.x,p.y):c.path.moveTo(p.x,p.y));c.path.closePath();
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const p of c.outline){x0=Math.min(x0,p.x);y0=Math.min(y0,p.y);x1=Math.max(x1,p.x);y1=Math.max(y1,p.y);}
  c.bb={x0,y0,x1,y1};return c;
});
const CID={};for(const c of CELLS)CID[c.name]=c.id;
const MIDS=new Map(Object.entries(M.mids).map(([k,v])=>[k,{x:v[0],y:v[1]}]));
const midOf=(i,j)=>MIDS.get(i+'_'+j)||MIDS.get(j+'_'+i)||{x:(CELLS[i].cx+CELLS[j].cx)/2,y:(CELLS[i].cy+CELLS[j].cy)/2};
const ZCELLS={};for(const c of CELLS)(ZCELLS[c.zone]=ZCELLS[c.zone]||[]).push(c.id);
const MING_Z=Object.keys(PROV_BASE);
const isDeep=id=>{const c=CELLS[id];return c.zone in PROV_BASE&&c.zone!=='辽西'&&!c.wall;};
const hopDays=(i,j,spd)=>{const a=CELLS[i],b=CELLS[j],m=midOf(i,j);return(Math.hypot(m.x-a.cx,m.y-a.cy)+Math.hypot(b.cx-m.x,b.cy-m.y))/spd;};
const BBOX=(()=>{let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const c of CELLS){x0=Math.min(x0,c.bb.x0);y0=Math.min(y0,c.bb.y0);x1=Math.max(x1,c.bb.x1);y1=Math.max(y1,c.bb.y1);}return{x0,y0,x1,y1};})();
let KINGS=CID['京师'];   // 都城（南迁后为南京）
/* 地形：山地格（按地图上的山形符号统计）—— 行军慢、守方占便宜 */
function inPoly(pts,x,y){let c=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const a=pts[i],b=pts[j];if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)c=!c;}return c;}
const RUG=CELLS.map(c=>{let n=0;for(const[x,y,k]of M.bg.mts){if(x<c.bb.x0||x>c.bb.x1||y<c.bb.y0||y>c.bb.y1)continue;if(inPoly(c.outline,x,y))n+=k;}return n>=2.2?2:n>=.7?1:0;});
const RUGN=['平原','丘陵','山地'];
const isNorthZ=z=>!(z in PROV_BASE)||!!PROV_BASE[z].north;
const season=()=>G.m>=11||G.m<=1?'冬':G.m>=6&&G.m<=7?'雨':'';

/* ---------- 状态 ---------- */
let G=null;
const ch=n=>G.chars.find(c=>c.n===n);
const chById=id=>id==null?null:G.chars[id];
const army=id=>G.armies.find(a=>a.id===id);
const cs=id=>G.cs[id];
const has=id=>G.ref.done.includes(id);
const yearName=y=>{if(y<=1627)return'天启七年';const i=y-1627,D='〇一二三四五六七八九';return'崇祯'+(i===1?'元':i<=10?'〇一二三四五六七八九十'[i]:i<20?'十'+D[i-10]:D[Math.floor(i/10)]+'十'+(i%10?D[i%10]:''))+'年';};
const MONTHS=['正月','二月','三月','四月','五月','六月','七月','八月','九月','十月','冬月','腊月'];
const dateStr=()=>`${yearName(G.y)} · ${MONTHS[G.m-1]}`;
const fmtW=v=>(Math.abs(v)>=10?v.toFixed(0):v.toFixed(1));
const menStr=m=>m>=.95?`${m.toFixed(m>=10?0:1)}万`:`${Math.round(m*10)}千`;

// 天聪八年（1634）改沈阳为盛京、赫图阿拉为兴京；之前用旧名
function cellEraNames(){if(!G)return;const n=G.y>=1634;CELLS[CID['盛京']].name=n?'盛京':'沈阳';CELLS[CID['赫图阿拉']].name=n?'兴京':'赫图阿拉';}
function newGame(diff){
  KINGS=CID['京师'];
  G={v:2,diff:diff||'normal',day:0,y:1627,m:10,d:1,speed:2,paused:true,over:null,started:false,
    tre:120,privy:520,auth:45,energy:80,health:100,susp:10,
    pol:Object.fromEntries(Object.entries(POLICIES).map(([k,p])=>[k,p.def])),
    prov:{},cs:[],chars:[],off:{},fac:{},facMod:{},
    ref:{done:[],act:{mil:null,fin:null,civ:null},offer:{mil:[],fin:[],civ:[]}},
    armies:[],aid:1,ev:{},flags:{},logs:[],queue:[],musters:[],pacified:[],ledger:null,
    jin:{pool:2,name:'后金',mult:1.7,lastRaid:-9999,main:null},rebelIdx:0,warned:{},
    stats:{won:0,lost:0,relief:0,rebelsBeaten:0,jinBeaten:0,bzLost:0,jinCities:0},disasters:[],emp:null,peace:null,cd:{},rel:{...REL0},dip:null,later:[],plots:[],chron:[]};
  for(const z of MING_Z){const B=PROV_BASE[z];
    G.prov[z]={pop:B.pop,mor:B.mor,grain:B.grain,dis:z==='陕西'?35:B.north?12:0,land:38+Math.round(rnd()*12),gov:42,exempt:0,unrest:0};}
  G.cs=CELLS.map(c=>{
    const fort=c.name==='京师'?10:c.name==='南京'?7:c.id===CID['盛京']?8:c.type==='outpost'?5:c.wall?4:c.type==='capital'?4:1;
    const gar=c.name==='京师'?1.5:c.name==='山海关'?2.5:c.name==='宁远'?2:c.name==='锦州'?1.5:c.id===CID['盛京']?4:c.id===CID['赫图阿拉']?2:c.name==='辽阳'?1.5:c.name==='汉城'?1.2:c.type==='capital'?1:c.type==='outpost'?.8:c.wall?.5:c.owner0===2||c.owner0===5?.6:.2;
    return{o:c.owner0,fort,gar,gar0:gar,sack:0,siege:null,rt:0};
  });
  if(CID['敖汉']!=null)G.cs[CID['敖汉']].o=2;   // 敖汉、奈曼天聪元年已附后金
  G.chars=CHARS.map((c,i)=>({...c,traits:c.traits.slice(),id:i,st:c.avail<=1627?'idle':'unborn',off:null,army:null,loy:c.loy,
    dies:c.nat??Math.max(1631+Math.floor(rnd()*8),c.born+62+Math.floor(rnd()*14)-(c.traits.includes('老迈')?8:0))}));
  for(const c of G.chars)c.wealth=initWealth(c);
  for(const o of OFFICES)G.off[o.id]=null;
  for(const c of G.chars)if(c.start&&c.start!=='army')appoint(c.start,c.id,true);
  for(const f in FACTIONS){G.fac[f]={op:f==='yd'||f==='hg'?66:f==='dl'?34:f==='xq'?55:50};G.facMod[f]=0;}
  for(const a of START_ARMIES){const l=a.lead?ch(a.lead):null;newArmy(1,a.n,CID[a.at],a.men,a.q,{lead:l?l.id:null,mis:a.guard?{k:'guard',z:a.guard}:{k:'hold'},mix:a.mix});}
  G.jin.main=newArmy(2,'八旗',CID['盛京'],8,85,{lead:'皇太极',mis:{k:'hold'}}).id;
  powersInit();
  for(const t in TRACK)rollOffers(t);
  G.ledger=computeLedger();goalsInit();refreshLines();cellEraNames();
  if(typeof diffApply==='function')diffApply();
  if(typeof localInit==='function')localInit();
  logMsg('天启七年八月，熹宗崩，信王即皇帝位。','sys');
}

/* ---------- 官职与人物 ---------- */
function officeOf(c){return c&&c.off?OFF[c.off]:null;}
function os(id){                    // 有效能力值（约 1–11），空缺记 3
  const c=chById(G.off[id]);if(!c)return 3;
  let v=c[OFF[id].stat];
  if(c.traits.includes('能臣'))v*=1.15;
  if(c.traits.includes('贪墨'))v*=G.pol.chang===2?.9:.8;
  if(c.traits.includes('刚愎'))v+=.6;
  if(c.loy<30)v*=.8;
  return v*qinMul();
}
const qinMul=()=>[.9,1,1.1][G.pol.qin];
function canHold(c,o){
  if(!c||c.st==='dead'||c.st==='unborn'||c.st==='jail'||c.st==='defected'||c.st==='retired')return false;
  if(o.eunuch&&c.kind!=='宦')return false;
  if(!o.eunuch&&c.kind==='宦'&&o.g!=='督抚')return false;
  if(o.xixue&&!c.traits.includes('西学'))return false;
  if(c.kind==='洋'&&!o.xixue)return false;
  if(c.kind==='女将'&&o.g!=='督抚')return false;
  return true;
}
function facShift(f,d){if(!f||!G.fac[f])return;G.fac[f].op=clamp(G.fac[f].op+d,0,100);}
function appoint(offId,charId,silent=false){
  const o=OFF[offId],c=chById(charId),prev=chById(G.off[offId]);
  if(prev){prev.off=null;if(prev.st==='office')prev.st=prev.army!=null?'army':'idle';
    if(!silent){const k=prev.traits.includes('圆滑')?.5:prev.traits.includes('党魁')?2:1;facShift(prev.f,-5*k);
      if(prev.traits.includes('刚愎'))prev.loy-=10;}}
  if(c){
    if(c.off)G.off[c.off]=null;if(c.xf&&G.xf){G.xf[c.xf]=null;c.xf=null;}
    if(o.g!=='督抚'&&c.army!=null){const a=army(c.army);if(a)a.lead=null;c.army=null;}
    G.off[offId]=c.id;c.off=offId;c.st='office';
    if(!silent){const k=c.traits.includes('圆滑')?.5:c.traits.includes('党魁')?2:1;facShift(c.f,6*k);c.loy=Math.min(100,c.loy+8);
      logMsg(`任命${c.n}为${o.n}`,'ming');}
  }else G.off[offId]=null;
}
function dismiss(offId){const prev=chById(G.off[offId]);if(!prev)return;appoint(offId,null);logMsg(`${prev.n}罢${OFF[offId].n}`,'ming');}
function killChar(c,how){
  if(!c||c.st==='dead')return;
  if(c.off){G.off[c.off]=null;c.off=null;}if(c.xf&&G.xf){G.xf[c.xf]=null;c.xf=null;}
  if(c.army!=null){const a=army(c.army);if(a)a.lead=null;c.army=null;}
  c.st='dead';c.how=how;
  logMsg(`${c.n}${how}`,'dim');
}
// 叛降：交出官职、巡抚、兵权，免得叛将还挂着本朝的官
function defectChar(c){if(!c)return;if(c.off)appoint(c.off,null,true);if(c.xf&&G.xf){G.xf[c.xf]=null;c.xf=null;}
  if(c.army!=null){const a=army(c.army);if(a)a.lead=null;c.army=null;}c.st='defected';}
function assignLeader(a,charId){
  const old=chById(a.lead);if(old){old.army=null;if(old.st==='army')old.st='idle';}
  const c=chById(charId);if(c&&c.xf&&G.xf){G.xf[c.xf]=null;c.xf=null;if(c.st==='xunfu')c.st='idle';}
  if(c){if(c.army!=null){const b=army(c.army);if(b)b.lead=null;}
    if(c.off&&OFF[c.off].g!=='督抚')appoint(c.off,null);
    c.army=a.id;if(c.st!=='office')c.st='army';a.lead=c.id;}
  else a.lead=null;
}
const leaderName=a=>a.side===1?(chById(a.lead)?.n||'无将'):(a.lead||'');

/* ---------- 改革 ---------- */
function reformAvail(r){return!has(r.id)&&!Object.values(G.ref.act).some(a=>a&&a.id===r.id)&&(r.req||[]).every(has);}
function rollOffers(t){
  const pool=REFORMS.filter(r=>r.t===t&&reformAvail(r)).sort(()=>rnd()-.5);
  G.ref.offer[t]=pool.slice(0,3).map(r=>r.id);
}
function reformSpeed(t){
  const T=TRACK[t],lead=chById(G.off[T.lead]);
  let m=.45+os(T.lead)*.07+os('shoufu')*.03+os('cifu')*.012;
  if(lead&&lead.traits.includes('西学'))m*=1.3;
  if(has('xixue'))m*=1.2;
  if(G.off.qintian!=null)m*=1.15;
  m*=.8+G.auth/250;
  const r=G.ref.act[t];
  if(r)for(const f in REF[r.id].opp||{})if(G.fac[f].op<35)m*=.8;
  return m;
}
function startReform(id){
  const r=REF[id];if(G.ref.act[r.t]||G.tre<r.cost)return false;
  G.tre-=r.cost;G.ref.act[r.t]={id,prog:0};
  for(const f in r.opp||{}){facShift(f,r.opp[f]);G.facMod[f]+=r.opp[f]*.35;}
  logMsg(`下旨推行「${r.n}」`,'ming');
  return true;
}
function finishReform(t){
  const id=G.ref.act[t].id,r=REF[id];G.ref.act[t]=null;G.ref.done.push(id);
  applyReform(id);rollOffers(t);
  logMsg(`「${r.n}」推行有成`,'good');toast(`改革完成 · ${r.n}`);
}
function applyReform(id){
  if(id==='jingying'){const a=G.armies.find(a=>a.side===1&&a.n==='京营');if(a){a.q=Math.min(95,a.q+30);a.men+=2;}}
  if(id==='caibing')for(const a of G.armies)if(a.side===1){a.men*=.9;a.q=Math.min(100,a.q+10);}
  if(id==='hongyi')for(const n of['宁远','锦州','山海关','蓟州','宣府','大同','京师'])G.cs[CID[n]].fort+=3;
  if(id==='ningjin')for(const n of['宁远','锦州','山海关','永平'])G.cs[CID[n]].fort+=3;
  if(id==='qingzhang')for(const z in G.prov)G.prov[z].land=Math.max(0,G.prov[z].land-30);
  if(id==='kaihai')for(const z of['福建','浙江','广东'])G.prov[z].mor+=8;
  if(id==='yanlu')for(const f in G.fac)facShift(f,8);
  if(id==='yitiao')for(const z in G.prov)G.prov[z].mor+=6;
  if(id==='liaoren'){const a=G.armies.find(a=>a.side===1&&a.n==='关宁军');if(a)a.mor=100;}
}

/* ---------- 财政 ---------- */
function ownFrac(z){const ids=ZCELLS[z];let n=0;for(const i of ids){const s=G.cs[i];if(s.o===1)n+=s.sack>0?.3:1;}return n/ids.length;}
function levyRate(){return(G.pol.liao?.9:0)+(G.pol.jiao?.5:0)+(G.pol.lian?1.2:0);}
function provEff(z){
  const p=G.prov[z],collect=.75+os('hu')*.03;
  return collect*(.7+p.gov/100*.3)*Math.min(1.05,.65+p.mor/100*.5)*(1-p.land/100*.25)*ownFrac(z)*(.85+G.auth*.003);
}
function computeLedger(){
  const L={in:{},out:{},pin:{},pout:{}};
  const taxMul=(has('qingzhang')?1.1:1)*(has('yitiao')?1.2:1);
  let land=0,levy=0;
  for(const z in G.prov){const p=G.prov[z];if(p.exempt>0)continue;
    const e=provEff(z)*(typeof taxMulZ==='function'?taxMulZ(z):1),b=PROV_BASE[z].tax;land+=b*taxMul*e/12;levy+=b*levyRate()*e*.85/12;}
  L.in['田赋']=land;if(levy>0)L.in['加派']=levy;
  L.in['盐课']=120*(has('yanzheng')?1.5:1)*(.75+os('hu')*.03)*(G.flags.jinshang?.85:1)/12;
  L.in['商税关钞']=(40+(has('kaihai')?100:0)-(G.flags.jinshang?10:0))/12;
  if(G.flags.shuijian)L.in['税监']=6;
  if(G.flags.caiyi)L.in['驿费裁省']=2.5;
  if(has('kuangye'))L.in['矿冶']=40/12;
  if(G.flags.weiKeep)L.in['厂卫罚没']=2;
  let pay=0;for(const a of G.armies)if(a.side===1)pay+=armyPay(a);
  L.out['九边军饷']=pay;
  const haul=G.armies.reduce((s,a)=>s+(a.haul||0),0);if(haul>.05)L.out['转运粮草']=haul;
  L.out['宗室禄米']=120*(has('zonglu')?.5:1)/12;
  L.out['百官俸禄']=60/12;
  if(G.peace)L.out['岁币']=3.5;
  for(const m of G.musters)L.out['募兵']=(L.out['募兵']||0);
  L.pin['皇庄矿课']=36*(.6+os('silijian')*.08)/12;
  L.pout['宫中用度']=60*(G.pol.palace===0?.5:1)/12;
  if(typeof powersLedger==='function')powersLedger(L);
  if(typeof occLedger==='function')occLedger(L);
  if(typeof memoLedger==='function')memoLedger(L);
  if(typeof gwLedger==='function')gwLedger(L);
  L.tin=Object.values(L.in).reduce((a,b)=>a+b,0);L.tout=Object.values(L.out).reduce((a,b)=>a+b,0);
  L.pnet=Object.values(L.pin).reduce((a,b)=>a+b,0)-Object.values(L.pout).reduce((a,b)=>a+b,0);
  return L;
}
const recruitCost=z=>12*(has('liaoren')&&(z==='辽西'||z==='北直隶')?.5:1)*(1.1-os('bing')*.02);
const reliefCost=z=>G.prov[z].pop/100*6*(has('yigong')?.6:1);

/* ---------- 军团 ---------- */
function newArmy(side,n,at,men,q,o={}){
  const a={id:G.aid++,side,n,at,men,q,mor:o.mor??90,path:[],hop:0,lead:o.lead??null,mis:o.mis||{k:'hold'},arrears:0,rout:0,raid:o.raid||null,born:G.day};
  a.mix=o.mix?{...o.mix}:side===2?{b:.33,q:.6-(G.y>=1632?.07:0),h:G.y>=1632?.12:.05}:side===3?{b:G.y>=1638?.65:.8,q:G.y>=1638?.35:.2,h:0}:{...(MIX0[side]||MIX0[1])};
  if(side===1){a.food=o.food??FOOD_CAP;a.payLv=1;a.owe=0;a.home=CELLS[at].zone;}
  G.armies.push(a);
  if(side===1&&a.lead!=null){const c=chById(a.lead);if(c){c.army=a.id;if(c.st!=='office')c.st='army';}}
  return a;
}
function removeArmy(a){
  G.armies=G.armies.filter(b=>b!==a);
  if(a.side===1){const c=chById(a.lead);if(c){c.army=null;if(c.st==='army')c.st='idle';}}
  if(G.emp&&G.emp.army===a.id){G.emp=null;logMsg(`圣驾回銮${CELLS[KINGS].name}`,'ming');}
  for(const b of G.armies)if(b.mis.k==='hunt'&&b.mis.t===a.id)b.mis={k:b.mis.back||'hold',z:b.mis.z};
  if(G.sel&&G.sel.k==='army'&&G.sel.id===a.id)G.sel=null;
}
function speedOf(a){
  let v=(a.side===2?9:a.side===3?8:6)*(a.rout>0?1.3:1);
  const nx=a.path.length?a.path[0]:a.at,z=CELLS[a.at].zone,se=season();
  v*=1-Math.max(RUG[a.at],RUG[nx])*.14;
  if(se==='冬'&&isNorthZ(z)&&a.side!==2)v*=.8;          // 北地严冬，唯八旗惯于冬战
  if(se==='雨'&&!isNorthZ(z))v*=.85;                    // 南方梅雨
  if(a.side===1&&a.food!=null&&a.food<=0)v*=.8;
  v*=1+(mixOf(a).q-.25)*.4;                              // 骑兵多则行军快
  return v;
}
function leadJun(a){
  if(a.side!==1)return a.side===2?7:5;
  const c=chById(a.lead);if(!c)return 3;
  return c.jun+(c.traits.includes('知兵')?2:0);
}
function regionBonus(a){
  if(a.side!==1)return 1;
  const z=CELLS[a.at].zone;let b=1;
  for(const o of OFFICES)if(o.region&&o.region.includes(z)&&G.off[o.id]!=null)b=Math.max(b,1+(os(o.id)-4)*.03);
  if(typeof xfRegion==='function'&&G.xf)b=Math.max(b,xfRegion(a));
  return b;
}
function power(a,atCell,stance,wall){
  let p=a.men*(.4+a.q/100)*(.3+a.mor/100*.7)*(1+(leadJun(a)-5)*.06);
  if(a.side===2)p*=G.jin.mult*jinEra().mul;
  if(a.side===3)p*=.5;
  const cell0=atCell??a.at;p*=fieldMul(a,cell0,stance,wall||0);
  if(a.side===1){p*=regionBonus(a);if(has('huoqi'))p*=1.15;if(a.food!=null&&a.food<=0)p*=.7;
    const c=chById(a.lead);if(c){if(c.traits.includes('骁勇'))p*=1.1;if(c.traits.includes('主抚'))p*=.9;if(c.sword)p*=1.1;}
    if(G.emp&&G.emp.army===a.id)p*=1.2;}
  const cell=atCell??a.at,s=G.cs[cell];if(s.o===a.side)p*=1+s.fort*.06+RUG[cell]*.08;
  return p;
}
const armiesAt=(id,side)=>G.armies.filter(a=>a.at===id&&(side==null||a.side===side));
const sidePowerAt=(id,side)=>armiesAt(id,side).reduce((s,a)=>s+power(a),0);
function canPass(a,id){const o=G.cs[id].o;
  if(a.side===3)return o===1||o===3;
  if(a.side>=4)return powerCanPass(a,id);
  if(a.side===1)return true;
  return true;}
function findPath(a,dst){                   // Dijkstra over the cell graph
  if(a.at===dst)return[];
  const N=CELLS.length,dist=new Array(N).fill(1e9),prev=new Array(N).fill(-1),done=new Uint8Array(N);
  dist[a.at]=0;
  for(;;){let u=-1,b=1e9;for(let i=0;i<N;i++)if(!done[i]&&dist[i]<b){b=dist[i];u=i;}
    if(u<0||u===dst)break;done[u]=1;
    for(const v of CELLS[u].nbrs){if(v!==dst&&!canPass(a,v))continue;
      const s=G.cs[v];let w=hopDays(u,v,10);
      if(hostile(a.side,s.o)&&a.side!==1)w+=s.fort*3;
      if(a.side===1&&s.o===0)w+=6;
      w*=1+RUG[v]*.16;
      if(a.side!==1&&G.armies.some(b=>b.at===v&&hostile(a.side,b.side)))w+=20;
      if(dist[u]+w<dist[v]){dist[v]=dist[u]+w;prev[v]=u;}}}
  if(dist[dst]>=1e9)return null;
  const p=[];for(let v=dst;v!==a.at;v=prev[v])p.unshift(v);return p;
}
function orderMove(a,dst,mis){
  const p=findPath(a,dst);if(!p)return false;
  a.path=p;a.hop=0;a.mis=mis||{k:'move',t:dst};return true;
}
function stepsBetween(i,j,lim=8){if(i===j)return 0;const seen=new Map([[i,0]]),q=[i];
  while(q.length){const u=q.shift(),d=seen.get(u);if(d>=lim)continue;for(const v of CELLS[u].nbrs)if(!seen.has(v)){if(v===j)return d+1;seen.set(v,d+1);q.push(v);}}return 99;}

/* ---------- 一日 ---------- */
// 某一处出错时不让整个推演卡死：记下错误，这一天照样过去
function safeDay(){try{dayTick();}catch(e){console.error(e);if(!G.errShown){G.errShown=1;toast('推演出了个小错，已跳过（请把控制台截图发给作者）');}}}
function dayTick(){
  G.day++;G.d++;
  // 旨意在途
  for(const a of G.armies)if(a.pend&&G.day>=a.pend.due){const pd=a.pend;a.pend=null;execOrder(a,pd.cell,pd.mis);}
  supplyTick();
  if(typeof expTick==='function')expTick();
  // 行军
  for(const a of G.armies.slice()){
    if(a.rout>0)a.rout--;
    if(!a.path.length)continue;
    if(inBattle(a)&&a.rout<=0)continue;
    if(G.cs[a.at].siege&&G.cs[a.at].siege.side===a.side&&a.rout<=0)continue;
    a.hop++;
    if(a.hop>=hopDays(a.at,a.path[0],speedOf(a))){a.at=a.path.shift();a.hop=0;onArrive(a);}
  }
  // 战斗
  const cells=new Set(G.armies.map(a=>a.at));
  for(const id of cells){LAG_CTX=id;battleAt(id);}
  fightsEnd();LAG_CTX=null;
  // 野战得胜、城下无敌：就地围城
  for(const a of G.armies)if(a.rout<=0&&!a.path.length&&hostile(a.side,G.cs[a.at].o)&&!(G.cs[a.at].siege&&G.cs[a.at].siege.side===a.side))onArrive(a);
  // 围城
  for(let id=0;id<G.cs.length;id++){const s=G.cs[id];if(s.siege){LAG_CTX=id;siegeTick(id);}}LAG_CTX=null;
  // 军团任务（错峰）
  for(const a of G.armies)if((G.day+a.id)%3===0)armyThink(a);
  checkCapitalThreat();
  if(typeof intelDay==='function')intelDay();
  if(G.d>30){G.d=1;G.m++;if(G.m>12){G.m=1;G.y++;yearTick();}monthTick();}
}
function inBattle(a){return G.armies.some(b=>b.at===a.at&&hostile(a.side,b.side)&&b.rout<=0)&&a.rout<=0;}
function onArrive(a){
  const s=G.cs[a.at];
  if(G.armies.some(b=>b.at===a.at&&hostile(a.side,b.side)&&b.rout<=0))return;
  if(a.rout>0)return;
  if(a.mis.k==='camp'&&a.mis.cell!=null&&a.at!==a.mis.cell)return;   // 长驱直入，绕过沿途城池
  if(hostile(a.side,s.o)){
    if(!s.siege||s.siege.side!==a.side)s.siege={side:a.side,prog:0,food:cityFood(a.at)};
  }
}
function battleAt(id){
  const here=G.armies.filter(a=>a.at===id&&a.rout<=0);if(here.length<2)return;
  if(!here.some(a=>a.side===1))return battleOther(id,here);
  const foe=here.filter(a=>hostile(1,a.side));if(!foe.length)return;
  const ming=here.filter(a=>a.side===1||(isAlly(1,a.side)&&foe.some(f=>hostile(a.side,f.side))));
  const F=fightAt(id,ming,foe),st=battleStance(ming,F),ch=F.charge>0;
  const wall=st==='hold'?ming.reduce((s,a)=>s+mixOf(a).h*a.men,0)/Math.max(.01,ming.reduce((s,a)=>s+a.men,0)):0;
  const fear=foe.some(a=>a.side===2)?jinFear(id):1;
  const coord=mingCoord(ming,id);
  const pm=ming.reduce((s,a)=>s+power(a,id,st),0)*fear*coord*(st==='die'?1.25:st==='hold'?.75:1)*(ch?2:1),pf=foe.reduce((s,a)=>s+power(a,id,null,wall),0)*(st==='die'?1.2:st==='hold'?.7:1)*(ch?1.3:1);
  const mk=(st==='die'?.5:st==='hold'?.8:1)*(fear<1?1.3:1);if(ch)F.charge=0;
  const hit=(group,dmg,mm)=>{const tot=group.reduce((s,a)=>s+a.men,0);let L=0;
    for(const a of group){const loss=Math.min(a.men,dmg*a.men/tot);a.men-=loss;L+=loss;a.mor-=(loss/Math.max(.1,a.men)*110+1.2)*(G.emp&&G.emp.army===a.id?.6:1)*mm;}return L;};
  F.lossF+=hit(foe,pm*.012*(.7+rnd()*.6),1);F.lossM+=hit(ming,pf*.012*(.7+rnd()*.6),mk);F.days++;
  generalRetreat(F,ming,pm,pf);
  for(const a of here)if(a.men<.05||a.mor<12)rout(a,a.men<.05);
  G.battleFx=G.battleFx||{};G.battleFx[id]=G.day;
}
function battleOther(id,here){                 // 不涉大明之战：金攻察哈尔、金攻朝鲜……
  let A=null,B=null;
  for(const a of here){B=here.filter(b=>hostile(a.side,b.side));if(B.length){A=here.filter(x=>x.side===a.side||(isAlly(x.side,a.side)&&B.some(b=>hostile(x.side,b.side))));break;}}
  if(!A||!B||!B.length)return;
  const pa=A.reduce((s,a)=>s+power(a,id),0),pb=B.reduce((s,b)=>s+power(b,id),0);
  const hit=(group,dmg)=>{const tot=group.reduce((s,a)=>s+a.men,0);for(const a of group){const loss=Math.min(a.men,dmg*a.men/tot);a.men-=loss;a.mor-=loss/Math.max(.1,a.men)*110+1.2;}};
  hit(B,pa*.012*(.7+rnd()*.6));hit(A,pb*.012*(.7+rnd()*.6));
  for(const a of here)if(a.men<.05||a.mor<12)rout(a,a.men<.05);
  G.battleFx=G.battleFx||{};G.battleFx[id]=G.day;
}
function rout(a,destroyed){
  const foes=G.armies.filter(b=>b.at===a.at&&hostile(a.side,b.side));
  const winner=foes[0];
  if(a.side===1){G.stats.lost++;G.susp=Math.min(100,G.susp+3);G.auth=Math.max(0,G.auth-2);
    if(G.emp&&G.emp.army===a.id){
      if(rnd()<(destroyed||a.men<.3?.7:.3)){G.auth=0;return gameOver('tumu',winner?winner.side:2);}
      G.auth=Math.max(0,G.auth-12);G.emp=null;logMsg(`${a.n}败于${CELLS[a.at].name}，圣驾仅以身免，狼狈回銮`,'bad');toast('圣驾败归');}}
  else if(foes.some(b=>b.side===1)){G.stats.won++;G.auth=Math.min(100,G.auth+(a.side===2?4:1));if(a.side===3)G.stats.rebelsBeaten++;if(a.side===2)G.stats.jinBeaten=(G.stats.jinBeaten||0)+1;
    if(G.emp&&foes.some(w=>w.id===G.emp.army)){G.auth=Math.min(100,G.auth+(a.side===2?8:3));logMsg('天子亲冒矢石，三军踊跃','good');}}
  for(const w of foes)w.mor=Math.min(100,w.mor+6);
  const where=CELLS[a.at].name;
  if(a.side===1){
    const c=chById(a.lead);
    if(c&&winner&&winner.side===2&&c.defect&&c.loy<48&&!c.traits.includes('忠烈')&&rnd()<.45){
      c.st='defected';c.army=null;if(c.off){G.off[c.off]=null;c.off=null;}
      G.jin.pool+=a.men*.6;G.jin.mult+=.04;G.susp=Math.min(100,G.susp+15);
      logMsg(`${c.n}兵败${where}，降于${G.jin.name}！`,'bad');toast(`${c.n} 降${G.jin.name}`);
      removeArmy(a);return;}
    if(c&&rnd()<(destroyed?.5:.12)*(c.traits.includes('忠烈')?1.6:1)){logMsg(`${a.n}败于${where}，${c.n}战死`,'bad');killChar(c,'战死');}
  }
  if(destroyed||a.men<.3){
    logMsg(a.side===1?`${a.n}全军覆没于${where}`:`${SIDE[a.side].n}${leaderName(a)}${a.side===3?'部':''}溃灭于${where}`,a.side===1?'bad':foes.some(b=>b.side===1)?'good':'sys');
    if(a.side===1)toast(`${a.n} 覆没`);
    removeArmy(a);return;}
  const wm=foes.reduce((s,b)=>s+b.men,0),wq=wm>0?foes.reduce((s,b)=>s+mixOf(b).q*b.men,0)/wm:0;   // 追亡逐北：胜方骑兵越多，溃兵死伤越重
  const chase=.05+Math.min(.3,wq*.4*Math.min(1.5,wm/Math.max(.1,a.men)))*(1-mixOf(a).q*.6);a.men*=1-chase;
  if(chase>.14&&a.side!==1&&foes.some(b=>b.side===1))logMsg(`铁骑追亡逐北，斩获甚众`,'good');else if(chase>.14&&a.side===1)logMsg(`敌骑追杀，${a.n}溃卒死伤枕藉`,'bad');
  a.mor=Math.max(a.mor,8);a.rout=6;
  const back=CELLS[a.at].nbrs.filter(j=>!G.armies.some(b=>b.at===j&&hostile(a.side,b.side))&&(a.side===1?G.cs[j].o===1:canPass(a,j)));
  const ret=back.length?back.reduce((x,y)=>G.cs[x].fort>=G.cs[y].fort?x:y):null;
  a.path=ret!=null?[ret]:[];a.hop=0;a.pend=null;
  if(ret!=null)a.rout=Math.ceil(hopDays(a.at,ret,speedOf(a)))+2;   // 溃兵须退到下一城才算脱离接触
  if(a.side===1&&a.mis.k!=='guard')a.mis={k:'hold'};
  if(a.side===1)logMsg(`${a.n}败于${where}，溃退`,'bad');
  else if(foes.some(b=>b.side===1))logMsg(`官军破${leaderName(a)}于${where}`,'good');
  else logMsg(`${SIDE[a.side].n}${leaderName(a)}败于${where}`,'sys');
}
function siegeTick(id){
  const s=G.cs[id],sg=s.siege;
  const atk=G.armies.filter(a=>a.at===id&&a.side===sg.side&&a.rout<=0);
  if(!atk.length){s.siege=null;return;}
  if(sg.food==null)sg.food=cityFood(id);sg.food=Math.max(0,sg.food-1);const starving=sg.food<=0;
  if(starving&&s.gar>.1)s.gar*=.985;                  // 城中粮尽，守军逃散
  if(G.armies.some(a=>a.at===id&&hostile(a.side,sg.side)&&a.rout<=0))return;
  const ap=atk.reduce((t,a)=>t+power(a),0);
  const own=s.o===sg.side;
  if(own){s.siege=null;return;}
  const def=s.o!==0&&s.o!==3?s.gar*3+.4:.4;
  let rate=Math.min(25,ap/def*10/(s.fort+1));
  if(id===KINGS&&G.fac.xq.op<20)rate*=1.6;           // 勋戚离心：京营有人暗通款曲
  if(id===KINGS&&(G.tre<0||(G.oweTot||0)>120))rate*=1.6;   // 守军欠饷，无心守城
  if(starving)rate*=sg.side===1?1:2.2;
  if(sg.side===2&&s.fort>=4)rate*=jinEra().siege;   // 天聪初年没有红衣炮，坚城难下
  if(sg.side===1){
    sg.days=(sg.days||0)+1;if(typeof docOf==='function')sg.mode=atk.some(a=>docOf(a)==='bold')?'gong':'wei';
    if(has('hongyi'))rate*=1.5;
    if(sg.mode==='gong'){rate*=2.2;s.gar=Math.max(.1,s.gar*.985);
      for(const a of atk){a.men-=a.men*.005*(1+s.fort*.12);a.mor-=1.2;if(a.mor<12){rout(a,false);}}}
    else rate=starving?rate*2.5+3:rate*.15;
  }
  sg.prog+=rate;
  if(sg.prog>=100){s.siege=null;capture(id,sg.side);}
}
function capture(id,side){
  const s=G.cs[id],c=CELLS[id],prev=s.o,p=G.prov[c.zone];
  if(side===1){s.o=1;s.rt=0;if(typeof occStart==='function')occStart(id,prev);
    if(prev===2){G.stats.jinCities=(G.stats.jinCities||0)+1;s.gar=.3;s.sack=Math.max(s.sack,6);G.jin.pool=Math.max(0,G.jin.pool-.6);G.auth=Math.min(100,G.auth+(JIN_HOMEZ.has(c.zone)?5:3));
      logMsg(`官军攻克${c.name}`,'good');toast(`克复 ${c.name}`);}
    else if(prev===1||prev===3)logMsg(`官军收复${c.name}`,'good');else logMsg(`官军攻取${c.name===SIDE[prev].n?'':SIDE[prev].n}${c.name}`,'ming');
    powersOnCapture(id,1,prev);
    if(id===CID['盛京']||id===CID['赫图阿拉'])jinSeatLost(c.name);return;}
  const wasCap=id===KINGS;
  // 后金入塞掠城，掠完就走、城自复；但都城被攻破不算「掠」：天子已经出奔，破城之兵就地驻守
  const jinLoot=side===2&&!wasCap&&(isDeep(id)||armiesAt(id,2).some(a=>a.mis.k==='raid'));
  if(id===KINGS){const to=typeof fleeTarget==='function'?fleeTarget(id):null;
    if(to==null){s.o=side;const b=G.armies.filter(a=>a.at===id&&a.side===side).sort((x,y)=>y.men-x.men)[0];
      G.overBy=(side===2?G.jin.name:SIDE[side].n)+(b?(leaderName(b)&&leaderName(b)!==SIDE[side].n?leaderName(b):'')+`部 ${menStr(b.men)}`:'');return gameOver('fall',side);}
    moveCapital(to,'flee');   // 天子出奔，城照样丢
    if(side===2)for(const a of armiesAt(id,2)){a.mis={k:'hold'};a.raid=null;a.path=[];}}
  if(c.name==='京师'&&!jinLoot){G.auth=Math.max(0,G.auth-10);logMsg(`京师陷于${SIDE[side].n}，北方已非我有`,'bad');toast('京师陷落');if(typeof northLost==='function'&&!G.flags.northLost)northLost(side);}   // 北京失守的连锁反应只来一次
  if(c.zone==='北直隶'&&prev===1)G.stats.bzLost=(G.stats.bzLost||0)+1;
  if(side!==2&&side!==3){s.o=side;s.rt=0;s.sack=Math.max(s.sack,4);if(prev===1){G.auth=Math.max(0,G.auth-1);if(p)p.mor-=2;}
    logMsg(`${SIDE[side].n}取${c.name}`,prev===1?'bad':'sys');powersOnCapture(id,side,prev);return;}
  if(side===2){
    s.o=2;
    if(jinLoot){s.tmp=1;s.sack=12;if(p){p.pop*=.985;p.mor-=4;}G.jin.pool+=.15;logMsg(`${G.jin.name}兵掠${c.name}`,'bad');}
    else logMsg(`${c.name}陷于${G.jin.name}`,prev===1?'bad':'sys');
    powersOnCapture(id,2,prev);
    if(c.name==='南京')G.auth=Math.max(0,G.auth-20);
    if(prev===1)G.auth=Math.max(0,G.auth-(isDeep(id)?.5:3));
  }else if(side===3){
    s.o=3;s.sack=12;s.rt=0;if(p){p.mor-=3;p.pop*=.99;}
    if(G.armies.filter(b=>b.side===3).reduce((t,b)=>t+b.men,0)<70)for(const a of armiesAt(id,3))a.men+=.15;
    logMsg(`流寇${armiesAt(id,3).map(leaderName).join('、')}陷${c.name}`,'bad');
    if(c.name==='南京')G.auth-=20;
    G.auth=Math.max(0,G.auth-1);
    if(c.name==='凤阳'&&!G.flags.fengyang){G.flags.fengyang=1;G.auth=Math.max(0,G.auth-12);G.susp+=8;logMsg('流寇焚凤阳皇陵！','bad');queueEvent('fengyangBurn');}
  }
}
// 失了一座都城：退保另一座；两座都失、或大军已没又无兵可补，才算亡
// 后金的几个阶段。天聪初年最弱：辽东大饥、四大贝勒共治、尚无红衣炮、漠南未附。
// 此后铸炮、收孔有德、得玉玺、称帝，一步步成型（后几步由事件另加战力）
const JIN_ERAS=[
  {y:1627,n:'天聪初年',mul:.8,regen:.55,siege:.55,fear:.86,d:'辽东大饥，斗米八两；四大贝勒南面共坐，汗权未固；没有红衣大炮，攻不动坚城；漠南蒙古多未归附。这是打后金最好的几年。'},
  {y:1629,n:'天聪初年',mul:.85,regen:.8,siege:.6,fear:.82,d:'饥荒渐缓，皇太极开始收拢权柄、绕道蒙古南下。仍无红衣大炮。'},
  {y:1631,n:'铸炮之后',mul:.93,regen:.9,siege:1,fear:.76,d:'佟养性铸成红衣大炮「天佑助威大将军」，又设汉军炮营。从此后金攻城有炮。'},
  {y:1633,n:'羽翼渐丰',mul:1,regen:1,siege:1,fear:.7,d:'孔有德、耿仲明带着火炮与水师来降，漠南诸部陆续归附。后金已是一个成型的国家。'},
];
function jinEra(){let e=JIN_ERAS[0];for(const x of JIN_ERAS)if(G.y>=x.y)e=x;return e;}
function jinSeatLost(n){if(G.flags.jinDead)return;
  const held=['盛京','赫图阿拉'].filter(x=>G.cs[CID[x]].o===2),main=army(G.jin.main);
  if(!held.length||((!main||main.men<2)&&G.jin.pool<3))return jinCollapse();
  G.jin.pool=Math.max(0,G.jin.pool-3);G.jin.mult=Math.max(1.3,G.jin.mult-.05);G.auth=Math.min(100,G.auth+8);
  logMsg(`王师克${n}！${G.jin.name}退保${held[0]}，收拾残部，誓要夺回`,'good');toast(`克 ${n}`);}
function jinSeat(){for(const n of['盛京','赫图阿拉','辽阳','开原'])if(G.cs[CID[n]].o===2)return CID[n];return null;}
// 畏虏如虎：官军凭坚城、用大炮尚可一战，出城野战多一触即溃。练兵、火器、常备兵能慢慢改掉
function jinFear(cell){const s=G.cs[cell];if(s.o===1&&s.fort>=3)return 1;
  return Math.min(1,jinEra().fear+(has('lianbing')?.08:0)+(has('huoqi')?.1:0)+(has('junhu')?.06:0)+(typeof gwHas==='function'&&gwHas('bayonet')?.05:0)+Math.min(.08,(G.stats.jinBeaten||0)*.02));}
// 诸镇总兵互不统属：一地兵马太多路，没有督师节制，各自为战
function mingCoord(ming,cell){const L=ming.filter(a=>a.side===1);if(L.length<=2)return 1;
  const boss=L.some(a=>{const c=chById(a.lead);return c&&(c.sword||(c.off&&OFF[c.off].g==='督抚'))||(G.emp&&G.emp.army===a.id);});
  const reg=OFFICES.some(o=>o.g==='督抚'&&G.off[o.id]!=null&&o.region&&o.region.includes(CELLS[cell].zone));
  return Math.max(.7,1-(boss?.03:reg?.05:.08)*(L.length-2));}
function jinCollapse(){
  if(G.flags.jinDead)return;G.flags.jinDead=1;
  for(let i=0;i<G.cs.length;i++)if(G.cs[i].o===2){G.cs[i].o=1;if(typeof occStart==='function')occStart(i,2);}
  for(const a of G.armies.filter(a=>a.side===2))removeArmy(a);
  G.auth=100;logMsg(`王师犁庭扫穴，${G.jin.name}亡！`,'good');queueEvent('jinFall');
}

/* ---------- 军团 AI ---------- */
function hostileNear(a,ids){return G.armies.filter(b=>hostile(a.side,b.side)&&ids.has(b.at));}
function armyThink(a){
  if(a.rout>0)return;
  if(a.side===1)return mingThink(a);
  if(a.side===3)return kouThink(a);
  if(a.side===2)return jinThink(a);
  return powerThink(a);
}
function mingThink(a){
  const m=a.mis;
  if(m.k==='hunt'){const t=army(m.t);
    if(!t){a.mis={k:m.back||'hold',z:m.z};return;}
    if(t.at===a.at)return;
    if(!a.path.length||a.path[a.path.length-1]!==t.at)orderMove(a,t.at,m);
    return;}
  if(m.k==='guard'){
    const zone=new Set(ZCELLS[m.z]);const near=new Set(zone);for(const i of zone)for(const j of CELLS[i].nbrs)near.add(j);
    const dc=typeof docOf==='function'?docOf(a):'steady',thr={hold:1.4,steady:.8,bold:.55,chase:.75}[dc];
    if(dc==='chase')for(const i of[...near])for(const j of CELLS[i].nbrs)near.add(j);
    const foes=hostileNear(a,near).filter(b=>(b.side!==2||!JIN_HOMEZ.has(CELLS[b.at].zone))&&(!a.navy||COAST.has(CELLS[b.at].name)));
    if(foes.length){const t=foes.reduce((x,y)=>stepsBetween(a.at,x.at)<=stepsBetween(a.at,y.at)?x:y);
      if(power(a,t.at)>=power(t)*thr&&(dc!=='hold'||stepsBetween(a.at,t.at,3)<=1)){orderMove(a,t.at,{k:'hunt',t:t.id,back:'guard',z:m.z});return;}}
    const lost=[...zone].find(i=>hostile(1,G.cs[i].o)&&!G.armies.some(b=>b.at===i&&hostile(1,b.side)));
    if(lost!=null&&!a.path.length){orderMove(a,lost,m);return;}
    if(!zone.has(a.at)&&!a.path.length){const home=CID[PROV_BASE[m.z]?.cap]??[...zone][0];orderMove(a,home,m);}
    return;}
  if(m.k==='move'&&!a.path.length&&a.at===m.t)a.mis={k:'hold'};
}
const JIN_HOMEZ=new Set(['辽东','海西']);
function kouThink(a){
  if(a.path.length&&(G.day+a.id)%9)return;
  // 避强
  const near=new Set([a.at,...CELLS[a.at].nbrs]);
  const threat=G.armies.filter(b=>b.side===1&&near.has(b.at)).reduce((s,b)=>s+power(b),0);
  if(threat>power(a)*1.3){
    const opts=CELLS[a.at].nbrs.filter(j=>canPass(a,j)&&!G.armies.some(b=>b.side===1&&(b.at===j||CELLS[j].nbrs.includes(b.at))));
    if(opts.length){a.path=[pick(opts)];a.hop=0;return;}}
  if(G.cs[a.at].siege&&G.cs[a.at].siege.side===3)return;
  if(a.path.length)return;
  // 择肥而噬：BFS 七步之内
  const seen=new Map([[a.at,0]]),q=[a.at];let best=null,bs=-1;
  while(q.length){const u=q.shift(),d=seen.get(u);
    if(d>0){const s=G.cs[u],c=CELLS[u];
      if(s.o===1&&c.zone in G.prov){const p=G.prov[c.zone];
        let sc=(PROV_BASE[c.zone].tax/ZCELLS[c.zone].length+1.5)/(s.fort+1)*(1+(55-p.mor)/50)/(1+d*.3);
        const def=G.armies.filter(b=>b.side===1&&(b.at===u||CELLS[u].nbrs.includes(b.at))).reduce((t,b)=>t+power(b),0);
        if(def>power(a)*.8)sc*=.1;
        if(c.name==='京师')sc*=G.flags.shun?6:.4;else if(u===KINGS)sc*=.6;
        sc*=.7+rnd()*.6;if(sc>bs){bs=sc;best=u;}}}
    if(d>=7)continue;
    for(const v of CELLS[u].nbrs)if(!seen.has(v)&&canPass(a,v)){seen.set(v,d+1);q.push(v);}}
  if(a.raid&&G.day<a.raid.until){const t=a.raid.target;if(a.at!==t)orderMove(a,t,a.mis);return;}
  if(best!=null)orderMove(a,best,{k:'roam'});
}
function jinThink(a){
  if(a.mis.k==='camp')return jinCampThink(a);
  if(a.id===G.jin.main&&(a.mis.k==='hold'||a.mis.k==='defend')){
    const intr=G.armies.filter(b=>b.side===1&&(JIN_HOMEZ.has(CELLS[b.at].zone)||G.cs[b.at].o===2));
    if(intr.length){const t=intr.reduce((x,y)=>stepsBetween(a.at,x.at,12)<=stepsBetween(a.at,y.at,12)?x:y);
      if(power(a,t.at)>sidePowerAt(t.at,1)*jinFear(t.at)*1.05){if(a.mis.t!==t.id||!a.path.length)orderMove(a,t.at,{k:'defend',t:t.id});}
      else{const sj=jinSeat();if(sj!=null&&a.at!==sj&&!a.path.length)orderMove(a,sj,{k:'hold'});}
      return;}
    if(a.mis.k==='defend')a.mis={k:'hold'};
    return;}
  if(a.mis.k==='raid'){
    if(G.day>=a.raid.until||a.men<a.raid.men0*.45){a.mis={k:'home'};const home=CID['喀喇沁'];orderMove(a,G.cs[home].o===1?CID['盛京']:home,a.mis);logMsg(`${G.jin.name}兵饱掠出塞`,'dim');return;}
    if(a.path.length||G.cs[a.at].siege)return;
    if(a.at!==a.raid.target&&G.cs[a.raid.target].o===1){orderMove(a,a.raid.target,a.mis);return;}
    // 目标已破：就近再掠
    const opts=[...new Set([...CELLS[a.at].nbrs,...CELLS[a.at].nbrs.flatMap(j=>CELLS[j].nbrs)])]
      .filter(j=>G.cs[j].o===1&&isDeep(j)&&j!==KINGS&&sidePowerAt(j,1)<power(a)*.6);
    if(opts.length){a.raid.target=pick(opts);orderMove(a,a.raid.target,a.mis);}
    return;}
  if(a.mis.k==='home'){if(!a.path.length){
      if(JIN_HOMEZ.has(CELLS[a.at].zone)||CELLS[a.at].zone==='漠南'){const m=army(G.jin.main);
        if(m&&m!==a){const add=Math.min(a.men,Math.max(0,jinCap()-m.men));m.men+=add;G.jin.pool=Math.min(30,G.jin.pool+(a.men-add));removeArmy(a);}else{a.mis={k:'hold'};}}   // 归营：主力满员则余众回旗下休整，不能把主力越撑越大
      else orderMove(a,CID['盛京'],a.mis);}
    return;}
}
// 八旗主力员额上限（万）：丁口有限，满员之外的兵留在旗下（G.jin.pool）
function jinCap(){const yr=G.y-1627;return yr<4?8+yr*.3:9+yr*.9;}
function jinMonth(){
  if(G.flags.jinDead)return;
  const yr=G.y-1627;
  const home=CELLS.filter(c=>JIN_HOMEZ.has(c.zone)),held=home.filter(c=>G.cs[c.id].o===2).length/home.length;
  const mainA=army(G.jin.main),E=jinEra(),cap0=jinCap(),threat=G.armies.some(b=>b.side===1&&JIN_HOMEZ.has(CELLS[b.at].zone));
  // 八旗丁口有限；老巢受威胁或大军覆没时，蒙古诸部、汉军援兵来得更快
  G.jin.pool=Math.min(30,G.jin.pool+(.16+yr*.02)*E.regen*Math.max(.35,held)*(G.peace?1.3:1)+(threat||!mainA?.4*E.regen:0));
  if(G.jin.era!==E.y){if(G.jin.era!=null&&E.y===1631)logMsg(`${G.jin.name}铸成红衣大炮「天佑助威大将军」——从此攻城有炮`,'bad');G.jin.era=E.y;}
  // 孤军深入：八旗、蒙古游骑昼夜袭扰，官军在关外减员、士气低落
  for(const b of G.armies)if(b.side===1&&JIN_HOMEZ.has(CELLS[b.at].zone)){const own=G.cs[b.at].o===1&&G.cs[b.at].fort>=3;
    const h=E.regen;b.men*=1-(own?.005:.015)*h;b.mor=Math.max(5,b.mor-(own?1:5)*h);if(!own&&b.food!=null)b.food=Math.max(0,b.food-5*h);}   // 天聪初年后金自顾不暇，袭扰也轻
  for(const c of home){const s=G.cs[c.id];if(s.o===2&&!s.siege)s.gar=Math.min(s.gar0,s.gar+.05);}
  const main=army(G.jin.main);
  const cap=cap0;
  if(main){const add=Math.min(G.jin.pool,Math.max(0,cap-main.men));main.men+=add;G.jin.pool-=add;main.mor=Math.min(100,main.mor+10);main.q=Math.min(90,main.q+1);}
  else if(G.jin.pool>=2&&jinSeat()!=null){const c=jinSeat();const m=newArmy(2,'八旗',c,Math.min(G.jin.pool,6),80,{lead:jinLeader(),mis:{k:'hold'}});G.jin.main=m.id;G.jin.pool-=m.men;}
  // 攻辽西
  const mm=army(G.jin.main);
  if(mm&&mm.mis.k==='hold'&&!mm.path.length&&!G.peace&&rnd()<.25){
    for(const n of['锦州','宁远','山海关']){const id=CID[n];if(G.cs[id].o!==1)continue;
      const d=(sidePowerAt(id,1)+CELLS[id].nbrs.reduce((t,j)=>t+sidePowerAt(j,1)*.6,0))*(1+G.cs[id].fort*.06)+G.cs[id].gar*3*(1+G.cs[id].fort*.1);
      if(power(mm,id)>d*1.5){orderMove(mm,id,{k:'assault',t:id});logMsg(`${G.jin.name}大军西犯${n}`,'bad');}
      break;}}
  if(mm&&mm.mis.k==='assault'&&!mm.path.length&&mm.at===mm.mis.t&&G.cs[mm.at].o===2){mm.mis={k:'hold'};}
  if(mm&&mm.mis.k==='assault'&&mm.mor<35){mm.mis={k:'home'};orderMove(mm,CID['盛京'],mm.mis);}
  // 天子出奔之后，四个月内后金大举南下，直指行在
  if(G.flags.jinSouth&&G.day>=G.flags.jinSouth&&!G.flags.jinDead){G.flags.jinSouth=0;
    const big=10+G.jin.pool*.5;G.jin.pool=Math.max(0,G.jin.pool-big*.5);jinRaid(CELLS[KINGS].name,big,600,'多铎');
    logMsg(`${G.jin.name}乘北京之变，遣多铎率大军南下，直指${CELLS[KINGS].name}`,'bad');toast(`${G.jin.name}南下`);}
  // 不定期入塞（史载之外）
  if(G.y>=1633&&!G.peace&&G.day-G.jin.lastRaid>360*2.2&&rnd()<.05){
    const t=pick(['保定','真定','河间','济南','大名','顺德','天津','东昌']);jinRaid(t,6+yr*.4,90);}
}
function jinRaid(targetName,men,days,leader){
  if(G.flags.jinDead||G.peace)return null;
  const from=G.cs[CID['喀喇沁']].o!==1?CID['喀喇沁']:CID['敖汉'];
  const a=newArmy(2,'八旗入塞',from,men,85,{lead:leader||jinLeader(),mis:{k:'raid'},raid:{target:CID[targetName],until:G.day+days,men0:men}});
  G.jin.lastRaid=G.day;G.jin.pool=Math.max(0,G.jin.pool-men*.3);orderMove(a,CID[targetName],a.mis);
  logMsg(`${G.jin.name}${a.lead}率${menStr(men)}自${CELLS[from].name}入塞！`,'bad');
  return a;
}
const isGone=n=>!!(G.gone&&G.gone.includes(n));
function chuang(){if(!isGone('李自成'))return'李自成';const k=G.armies.filter(a=>a.side===3&&!isGone(a.n)).sort((a,b)=>b.men-a.men)[0];return k?k.n:'罗汝才';}
function spawnRebel(cellId,men,name){
  let nm=name&&!isGone(name)?name:null;
  const busy=n=>G.armies.some(a=>a.side===3&&a.n===n);   // 同一人不能同时领两股
  if(nm&&busy(nm)&&!name)nm=null;
  for(let i=0;!nm&&i<REBEL_NAMES.length;i++){const c=REBEL_NAMES[G.rebelIdx++%REBEL_NAMES.length];if(!isGone(c)&&!busy(c))nm=c;}
  nm=nm||'无名寇';
  // 都城不能凭空落入流寇之手（那样会绕过城破、出奔与判负）：改在城外近郊起事，要拿都城得真打
  if(cellId===KINGS&&G.cs[cellId].o===1){const nb=CELLS[cellId].nbrs.filter(j=>j!==KINGS);if(nb.length)cellId=nb.find(j=>G.cs[j].o===1)??nb[0];}
  const a=newArmy(3,nm,cellId,men,25,{lead:nm,mis:{k:'roam'},mor:80});
  if(G.cs[cellId].o===1){G.cs[cellId].o=3;G.cs[cellId].sack=6;}
  return a;
}
let lastThreat=0;
function checkCapitalThreat(){
  if(G.day%2)return;
  const defP=sidePowerAt(KINGS,1)+G.cs[KINGS].gar*3;
  for(const a of G.armies){if(!hostile(1,a.side)||G.warned[a.id])continue;
    if(power(a)<defP*.35||G.day-(G.lastAlarm||-999)<60)continue;
    const d=stepsBetween(a.at,KINGS,4);
    if(d<=2||(d===3&&!['辽西','辽东'].includes(CELLS[a.at].zone))){G.warned[a.id]=1;G.lastAlarm=G.day;
      G.alarm={a:a.id,d,day:G.day};
      queueEvent('capitalAlarm',{a:a.id,d});}}
  const s=G.cs[KINGS],k='siege'+Math.floor(G.day/90);
  if(s.siege&&s.siege.side!==1&&!G.warned[k]){G.warned[k]=1;queueEvent('capitalSiege');}
}

/* ---------- 每月 ---------- */
function monthTick(){
  const L=computeLedger();G.ledger=L;
  G.tre+=L.tin-(L.tout-L.out['九边军饷']);G.privy+=L.pnet;if(G.privy<0){G.privy=0;facShift('hg',-1);}haulTick();   // 内帑见底：宫中用度只能缩减，宦官怨望
  if(typeof tjMonth==='function')tjMonth();
  if(typeof localMonth==='function')localMonth();
  payTick();                                     // 军饷：太仓不够就欠
  // 募兵到位
  for(const mu of G.musters.slice()){if(G.day>=mu.due){G.musters.splice(G.musters.indexOf(mu),1);mu.men*=mu.k??1;
    const here=G.armies.find(a=>a.side===1&&a.at===mu.cell);
    if(here){here.q=(here.q*here.men+30*mu.men)/(here.men+mu.men);here.mix=blendMix(mixOf(here),here.men,mu.mix||RECRUIT.b.mix,mu.men);here.men+=mu.men;logMsg(`${CELLS[mu.cell].name}新募 ${menStr(mu.men)} 入${here.n}`,'ming');}
    else{newArmy(1,mu.name,mu.cell,mu.men,30,{mis:{k:'guard',z:CELLS[mu.cell].zone},mix:mu.mix||RECRUIT.b.mix});logMsg(`${mu.name}成军`,'ming');}}}
  if(G.tre<0||(G.oweTot||0)>120){const k=G.cs[KINGS];k.gar=Math.max(.5,k.gar*.94);}   // 京营欠饷，逃散日多
  // 勋戚离心，京营懈怠
  if(G.fac.xq.op<25)for(const a of G.armies)if(a.side===1&&a.n==='京营')a.mor=Math.max(5,a.mor-8);
  // 御驾在外
  if(G.emp){G.energy-=3;facShift('dl',-2);if(G.cs[KINGS].siege)G.auth-=2;}
  // 和议
  if(G.peace){if(G.day>=G.peace.until){G.peace=null;logMsg(`与${G.jin.name}和约期满`,'dim');}
    else if(!G.peace.known&&rnd()<.035)queueEvent('peaceLeak');}
  for(const c of G.chars)if(c.off&&c.st!=='dead')c.wealth=(c.wealth||0)+(c.traits.includes('贪墨')?1.5:.2);
  provinces();
  factionsMonth();
  charsMonth();
  emperorMonth();
  for(const t in G.ref.act){const r=G.ref.act[t];if(!r)continue;r.prog+=100/REF[r.id].mo*reformSpeed(t);if(r.prog>=100)finishReform(t);else reformResist(t);}
  depthMonth();
  jinMonth();
  kouMonth();
  powersMonth();
  for(const s of G.cs){if(s.sack>0)s.sack--;}
  // 入塞之地，虏去则复
  for(let i=0;i<G.cs.length;i++){const s=G.cs[i];
    if(s.o===2&&(isDeep(i)||s.tmp)&&!G.armies.some(a=>a.side===2&&a.at===i)){s.o=1;s.tmp=0;}
    if(s.o===3){if(G.armies.some(a=>a.side===3&&a.at===i))s.rt=0;else if(++s.rt>=(G.flags.shun?99:2)){s.o=1;s.rt=0;}}}
  for(const z in G.prov)if(G.prov[z].exempt>0)G.prov[z].exempt--;
  checkEvents();goalsTick();
  G.ledger=computeLedger();
  // 出奔之后要在行在守满两年，才算撑过去（南明弘光朝只撑了一年）
  if(G.y>=Math.max(1645,(G.flags.fledY||0)+2)&&!G.flags.endShown){G.flags.endShown=1;gameOver('survive');}
}
function iceAge(y){return .1+.38*Math.exp(-(((y-1639)/4.5)**2));}
function provinces(){
  const lv=(G.pol.liao?5:0)+(G.pol.jiao?7:0)+(G.pol.lian?12:0);
  for(const z in G.prov){const p=G.prov[z],B=PROV_BASE[z];
    const crop=has('fanshu')?(B.north?1.3:1.2):1;
    const prod=(B.north?5.4:5.8)*(1-p.dis/100*1.2)*crop;
    let eat=0;for(const a of G.armies)if(CELLS[a.at].zone===z)eat+=a.men*(a.side===3?.03:a.side===1?.012:.02);
    p.grain=clamp(p.grain+prod-5-eat+(has('changping')&&p.grain<25?1.6:0),0,100);
    p.dis=Math.max(0,p.dis-3*(has('shuili')?1.3:1));
    if(p.grain>35)p.pop*=1+.0006*(has('zhongdou')?1.6:1);
    if(p.grain<15)p.pop*=.993;
    const ids=ZCELLS[z],sacked=ids.filter(i=>G.cs[i].sack>0).length/ids.length,rebel=ids.filter(i=>G.cs[i].o===3).length/ids.length;
    const target=morTarget(z);
    p.mor=clamp(p.mor+(target-p.mor)*.07+(rnd()-.5)*.8,0,100);
    const gt=35+os('li')*4+(G.off.yushi!=null&&chById(G.off.yushi).traits.includes('清廉')?5:0)+(has('kaocheng')?15:0)+(G.pol.chang===2?5:0);
    p.gov=clamp(p.gov+(gt-p.gov)*.04,0,100);
    p.land=clamp(p.land+.1,0,100);
    // 民变
    const kouHere=G.armies.filter(a=>a.side===3&&CELLS[a.at].zone===z).length,kouAll=G.armies.filter(a=>a.side===3).length;
    if(unrestStep(z,p)&&kouHere<3&&kouAll<16){
      const cand=ids.filter(i=>i!==KINGS&&G.cs[i].o===1&&!G.armies.some(a=>a.at===i&&a.side===1));   // 都城有禁军与锦衣卫，民变起不到城里
      if(cand.length){const men=clamp(p.pop*.0006*(1+Math.max(0,35-p.mor)/20),.5,4)*(typeof dmul==='function'?dmul('reb'):1);const a=spawnRebel(pick(cand),men);p.unrest=10;p.uw=0;
        logMsg(`${z}${unrestKind(z)}啸聚，${a.n}揭竿而起（${menStr(men)}）`,'bad');if(typeof intelRebel==='function')intelRebel(z);}}
  }
  // 三边/五省总督：辖区吏治、民心微升
  for(const o of['sanbian','zongli','xuanda'])if(G.off[o]!=null)for(const z of OFF[o].region)if(G.prov[z])G.prov[z].mor=clamp(G.prov[z].mor+(os(o)-5)*.08,0,100);
}
function kouMonth(){
  for(const a of G.armies.filter(a=>a.side===3)){
    const z=CELLS[a.at].zone,p=G.prov[z];
    const tot=G.armies.filter(b=>b.side===3).reduce((t,b)=>t+b.men,0);
    if(p){if(p.mor<48&&tot<70)a.men+=(48-p.mor)/48*.3*(G.flags.liyan?1.8:1)*Math.max(0,1-a.men/30);else if(p.mor>62)a.men*=.93;}
    a.mor=Math.min(100,a.mor+6);a.q=Math.min(45,a.q+.5);
    if(a.men>10&&G.armies.filter(b=>b.side===3).length<12){const half=a.men*.45;a.men-=half;
      const b=spawnRebel(a.at,half);G.cs[a.at].o=G.cs[a.at].o;logMsg(`${a.n}与${b.n}分兵`,'dim');}
  }
  // 受抚复叛
  for(const pc of G.pacified.slice())if(G.day>=pc.due){G.pacified.splice(G.pacified.indexOf(pc),1);
    if(rnd()<.35){const ids=ZCELLS[pc.z].filter(i=>G.cs[i].o===1);if(ids.length){const a=spawnRebel(pick(ids),pc.men*.8,pc.n);logMsg(`受抚之${a.n}降而复叛`,'bad');}}}
}
function factionsMonth(){
  const inOff={};for(const id in G.off){const c=chById(G.off[id]);if(c)inOff[c.f]=(inOff[c.f]||0)+(id==='shoufu'?2:1);}
  const sf=chById(G.off.shoufu);
  for(const f in G.fac){
    let t=42+Math.min(4,inOff[f]||0)*6+(G.auth-50)*.3+G.facMod[f];
    if(sf&&sf.traits.includes('善揣上意')&&sf.f!==f)t-=8;
    if(f==='dl'&&G.pol.chang===0)t+=6;if(f==='dl'&&G.pol.chang===2)t-=12;
    if(f==='dl'&&levyRate()>1)t-=6;
    if(f==='dl'&&G.flags.shuijian)t-=12;if(f==='hg'&&G.flags.shuijian)t+=6;
    if(f==='dl'&&G.peace&&G.peace.known)t-=10;
    if(f==='hg'&&G.pol.palace===0)t-=8;
    if(f==='yd'&&G.flags.nidang)t=5;
    G.fac[f].op=clamp(G.fac[f].op+(t-G.fac[f].op)*.06,0,100);
  }
  // 党争：弹劾
  const angry=Object.keys(G.fac).filter(f=>G.fac[f].op<28&&f!=='xq'&&f!=='yd');
  if(angry.length&&rnd()<.22&&G.day-(G.lastImpeach||-999)>150){G.lastImpeach=G.day;queueEvent('impeach',{f:pick(angry)});}
}
function charsMonth(){
  for(const c of G.chars){
    if(c.st==='dead'||c.st==='defected')continue;
    if(c.st==='unborn'){continue;}
    const age=G.y-c.born;
    if(G.y>=c.dies&&rnd()<.07){killChar(c,age>70?'病故，享年'+age:'病故');continue;}
    let t=c.loy0??c.loy;c.loy0=c.loy0??c.loy;t=c.loy0+(c.off||c.xf||c.army!=null?8:0)+(G.auth-50)*.2-G.susp*.22;
    if(c.traits.includes('忠烈'))t=Math.max(60,t);
    if(c.army!=null){const a=army(c.army);if(a&&a.arrears>0)t-=12;}
    c.loy=clamp(c.loy+(t-c.loy)*.08,0,100);
    if(c.traits.includes('忠烈'))c.loy=Math.max(60,c.loy);
    if(c.off&&c.traits.includes('贪墨')&&rnd()<.025*(G.off.yushi!=null?1.5:1)*(G.pol.chang===2?2:1))queueEvent('graft',{c:c.id});
  }
  if(G.susp>70&&rnd()<.12){const cand=G.chars.filter(c=>c.off&&c.st==='office');if(cand.length)queueEvent('doubt',{c:pick(cand).id});}
}
function emperorMonth(){
  if(!G.turn){G.energy=clamp(G.energy+[16,10,4][G.pol.qin],0,100);
    if(G.energy<15)G.health-=4;else G.health=Math.min(100,G.health+.6);}
  G.susp=clamp(G.susp-(has('yanlu')?1.5:.5),0,100);
  const rebels=G.armies.filter(a=>a.side===3).reduce((s,a)=>s+a.men,0);
  G.auth=clamp(G.auth+(50-G.auth)*.03-Math.min(1,rebels*.01)-(G.tre<0?.8:0),0,100);
  if((G.turn?G.health<35:G.energy<10)&&rnd()<.15)queueEvent('sick');
  if(G.health<=0)gameOver('sick');
}
function yearTick(){
  cellEraNames();if(G.y===1634&&!G.flags.shengjing){G.flags.shengjing=1;logMsg(`${G.jin.name}改沈阳为盛京、赫图阿拉为兴京`,'dim');}
  if(typeof korTribute==='function')korTribute();
  if(typeof localYear==='function')localYear();
  for(const c of G.chars)if(c.st==='unborn'&&c.avail<=G.y){c.st='idle';if(c.kind==='将'||c.zheng>=6||c.cai>=7)logMsg(`${c.n}可堪任用`,'dim');}
}
function springDisaster(){
  const hits=[];
  for(const z in G.prov){const B=PROV_BASE[z],p=G.prov[z];
    const ch=B.north?iceAge(G.y)+.12:.08;
    if(rnd()<ch){const sev=(typeof dmul==='function'?dmul('dis'):1)*(20+rnd()*35)*(B.north?1+iceAge(G.y):1)*(has('shuili')?.65:1);p.dis=clamp(p.dis+sev,0,100);hits.push(z);}}
  if(hits.length){logMsg(`${hits.join('、')}${rnd()<.6?'大旱':'旱蝗并作'}`,'bad');G.disasters=hits;}
}

/* ---------- 玩家旨意 ---------- */
function spend(n,kind){if(typeof isPlay==='function'&&isPlay()){toast('推演之中，待下季再议');return false;}if(apHave(kind)<n){toast(G.turn?`本季${AP_KIND[kind]?AP_KIND[kind][0]+'、':''}政务行动点不够了，结束本季吧`:'精力不济，今日不宜再理政');return false;}apTake(n,kind);if(typeof actBegin==='function')actBegin();return true;}
function doRelief(z){const c=reliefCost(z);if(G.tre<c){toast('太仓银不足');return;}if(!spend(4,'fin'))return;sfx('coin');
  const xe=typeof xfEff==='function'&&G.xf?Math.min(1,xfEff(z)/.8):1,k=execRate()*xe;G.tre-=c;const p=G.prov[z];p.grain=Math.min(100,p.grain+38*k);p.mor=Math.min(100,p.mor+(6+(has('yigong')?5:0))*k);G.stats.relief++;
  if(G.xf){const cx=xfOf(z);if(cx&&cx.traits.includes('贪墨'))cx.wealth+=c*(1-k)*.4;if(typeof actWhy==='function')actWhy(`拨银 ${fmtW(c)} 万两，到民间约 ${fmtW(c*Math.min(1,k))} 万两：政令到位 ${Math.round(execRate()*100)}% · ${xfDesc(z)}`);}
  logMsg(`发帑赈济${z}（${c.toFixed(0)}万两，到民间约${Math.round(k*100)}%）`,'ming');refresh();}
function doExempt(z){if(!spend(4,'fin'))return;const p=G.prov[z];p.exempt=12;p.mor=Math.min(100,p.mor+8);logMsg(`蠲免${z}一年钱粮`,'ming');refresh();}
function doRecruit(cell,men,t='b'){const z=CELLS[cell].zone,R=RECRUIT[t],c=recruitTypeCost(z,men,t);
  if(t==='q'&&!canHorse(cell)){toast('内地无马，骑兵须在北方边地招募');return;}
  if(G.tre<c){toast('太仓银不足');return;}if(!spend(2,'mil'))return;
  G.tre-=c;G.musters.push({cell,men,t,mix:{...R.mix},k:.6+.4*execRate(),due:G.day+R.days,name:`${z.slice(0,2)}${t==='q'?'骑营':t==='h'?'火器营':['营','镇兵','新军'][G.aid%3]}`});
  if(typeof actWhy==='function')actWhy(`政令到位 ${Math.round(execRate()*100)}%：实到约 ${menStr(men*(.6+.4*execRate()))}`);logMsg(`于${CELLS[cell].name}募${R.n} ${menStr(men)}，${Math.round(R.days/30)} 月后成军`,'ming');refresh();}
function doFortify(cell){const cost=15*(1.1-os('gong')*.02);if(G.tre<cost){toast('太仓银不足');return;}if(!spend(2,'mil'))return;
  G.tre-=cost;G.cs[cell].fort+=2;logMsg(`修筑${CELLS[cell].name}城防`,'ming');refresh();}
function doPrivy(n){if(G.privy<n){toast('内帑不足');return;}if(!spend(2,'fin'))return;G.privy-=n;G.tre+=n;G.auth=Math.min(100,G.auth+n/25);facShift('hg',-n/12);facShift('dl',n/20);
  logMsg(`发内帑 ${n} 万两充太仓`,'ming');refresh();}
function doZhaofu(a){const regional=OFFICES.filter(o=>o.region&&o.region.includes(CELLS[a.at].zone)).map(o=>chById(G.off[o.id])).filter(Boolean);
  const soft=regional.some(c=>c.traits.includes('主抚'));
  const cost=a.men*6*(soft?.7:1);if(G.tre<cost){toast('太仓银不足');return;}if(!spend(4,'mil'))return;G.tre-=cost;
  const p=G.prov[CELLS[a.at].zone];const ok=rnd()<.42+(soft?.2:0)+(p&&p.mor>40?.1:0);
  if(ok){G.pacified.push({z:CELLS[a.at].zone,men:a.men,n:a.n,due:G.day+540});if(p)p.mor+=4;logMsg(`${a.n}受抚，散众归农`,'good');toast(`${a.n} 受抚`);removeArmy(a);}
  else{G.auth-=3;logMsg(`招抚${a.n}不成，银两为其所得`,'bad');toast('招抚不成');a.men+=cost/40;}
  refresh();}
function doDisband(a){if(!a||!spend(1,'mil'))return;logMsg(`${a.n}裁撤`,'ming');removeArmy(a);refresh();}
function doReinforce(a,men){if(!a)return;const z=CELLS[a.at].zone,c=recruitCost(z)*men;if(G.cs[a.at].o!==1){toast('须在大明境内补员');return;}
  if(G.tre<c){toast('太仓银不足');return;}if(!spend(1,'mil'))return;G.tre-=c;a.q=(a.q*a.men+30*men)/(a.men+men);a.men+=men;logMsg(`${a.n}补员 ${menStr(men)}`,'ming');refresh();}
function setPolicy(k,v){if(G.pol[k]===v)return;if(!spend(3))return;G.pol[k]=v;
  if(k==='chang'&&v===2){G.susp+=6;facShift('dl',-10);}
  logMsg(`改${POLICIES[k].n}为「${POLICIES[k].opts[v][0]}」`,'ming');G.ledger=computeLedger();refresh();}

/* ---------- 兵事：粮道、旨意、胜算、分合、亲征 ---------- */
const JIANGNAN=new Set(['南直隶','浙江','江西','福建']);
function avgGov(){let s=0,n=0;for(const z in G.prov){s+=G.prov[z].gov;n++;}return s/n;}
// 政令到位率：皇威越高、吏治越清，银子越能落到实处
const execRate=()=>clamp(.5+G.auth*.005+(avgGov()-45)*.004+(typeof gwExec==='function'?gwExec():0),.3,1.1);
let distKey='',distMap=null;
function mingDist(){                       // 各格到最近大明城池的步数（粮道长度）
  const k=G.cs.map(s=>s.o===1?1:0).join('');if(k===distKey&&distMap)return distMap;
  const d=new Array(CELLS.length).fill(99),q=[];
  for(let i=0;i<CELLS.length;i++)if(G.cs[i].o===1){d[i]=0;q.push(i);}
  while(q.length){const u=q.shift();for(const v of CELLS[u].nbrs)if(d[v]>d[u]+1){d[v]=d[u]+1;q.push(v);}}
  distKey=k;distMap=d;return d;
}
function foePowerAt(cell){
  const foes=G.armies.filter(b=>b.at===cell&&hostile(1,b.side)&&b.rout<=0);
  return foes.reduce((t,b)=>t+power(b),0);
}
function oddsAt(a,cell){const fp=foePowerAt(cell);const fear=G.armies.some(b=>b.at===cell&&b.side===2)?jinFear(cell):1;return fp>0?power(a,cell)*fear/fp:9;}
const oddsText=r=>r>=2?'胜算颇大':r>=1.2?'略占上风':r>=.8?'胜负难料':r>=.5?'凶多吉少':'以卵击石';
function siegeDays(a,cell,mode){            // 估计破城日数
  const s=G.cs[cell];if(s.o===1||s.o===0)return 0;
  const def=s.o!==0&&s.o!==3?s.gar*3+.4:.4;let ap=power(a,cell);
  let base=Math.min(25,ap/def*10/(s.fort+1))*(has('hongyi')?1.5:1),prog=s.siege&&s.siege.side===1?s.siege.prog:0,d=0,food=s.siege&&s.siege.side===1&&s.siege.food!=null?s.siege.food:cityFood(cell);
  while(prog<100&&d<400){d++;food--;prog+=mode==='gong'?base*2.2*(food<=0?2.2:1):food<=0?base*2.5+3:base*.15;}
  return d;
}
function orderDelay(a){                      // 驿递：旨意从御前送到军前要时间
  if(G.emp&&G.emp.army===a.id)return 0;
  const from=G.emp&&army(G.emp.army)?army(G.emp.army).at:KINGS;
  const d=stepsBetween(from,a.at,40);
  return Math.max(0,Math.round((d-2)/3*(G.flags.caiyi?1.6:1)));
}
function execOrder(a,cell,mis){
  if(!G.armies.includes(a))return false;
  if(mis&&mis.k==='hunt'&&!army(mis.t)){const f=G.armies.find(b=>b.at===cell&&hostile(1,b.side));mis=f?{k:'hunt',t:f.id}:{k:'move',t:cell};}
  const ok=orderMove(a,cell,mis);if(ok===false)return false;
  if(mis&&mis.k==='hunt'&&a.at===cell)a.mis=mis;
  return true;
}
function issueOrder(a,cell,mis){
  const d=orderDelay(a);
  if(d<=0){if(execOrder(a,cell,mis)===false){toast('无路可达');return false;}return true;}
  if(!findPath(a,cell)){toast('无路可达');return false;}
  a.pend={cell,mis,due:G.day+d};logMsg(`旨意发往${a.n}，驿递约 ${d} 日`,'dim');return true;
}
// 玩家调兵：将领会掂量胜算，跋扈者会逗留
function commandArmy(a,cell){
  if(a.side!==1||G.over)return;if(!spend(1,'mil'))return;
  const foe=G.armies.find(b=>b.at===cell&&hostile(1,b.side));
  const mis=foe?{k:'hunt',t:foe.id}:{k:'move',t:cell};
  const c=chById(a.lead),withEmp=G.emp&&G.emp.army===a.id;
  if(a.disobey&&!withEmp){queueEvent('balk',{a:a.id,cell,mis});return;}
  if(foe&&c&&!withEmp&&!c.sword&&!c.traits.includes('忠烈')){
    const r=oddsAt(a,cell);
    if(r<.7&&(c.traits.includes('知兵')||c.loy<55||rnd()<.5)){queueEvent('plea',{a:a.id,cell,mis,r});return;}
  }
  if(issueOrder(a,cell,mis))sfx('send');
}
function setSiegeMode(id,mode){const a=army(id),s=G.cs[a.at];if(s.siege&&s.siege.side===1){s.siege.mode=mode;logMsg(`${a.n}${mode==='gong'?'蚁附强攻':'深沟高垒，围而困之'}${CELLS[a.at].name}`,'ming');}refreshSel();}
function doSplit(a){
  if(!a)return;if(a.men<1){toast('兵少，不可再分');return;}if(!spend(1,'mil'))return;
  const h=a.men/2;a.men-=h;const b=newArmy(1,a.n.replace(/·分.*$/,'')+'·分营',a.at,h,a.q,{mor:a.mor,mis:{k:'hold'},mix:mixOf(a),food:a.food});b.payLv=a.payLv;
  logMsg(`${a.n}分兵 ${menStr(h)}`,'ming');G.sel={k:'army',id:b.id};refresh();
}
function doMerge(a){
  if(!a)return;
  const others=G.armies.filter(b=>b!==a&&b.side===1&&b.at===a.at&&b.rout<=0);
  if(!others.length){toast('此地别无官军');return;}if(!spend(1,'mil'))return;
  for(const b of others){const tot=a.men+b.men;
    a.q=(a.q*a.men+b.q*b.men)/tot;a.mor=(a.mor*a.men+b.mor*b.men)/tot;a.food=((a.food??FOOD_CAP)*a.men+(b.food??FOOD_CAP)*b.men)/tot;a.mix=blendMix(mixOf(a),a.men,mixOf(b),b.men);a.men=tot;
    a.arrears=Math.max(a.arrears,b.arrears);a.owe=(a.owe||0)+(b.owe||0);
    if(G.emp&&G.emp.army===b.id)G.emp.army=a.id;
    const bl=b.lead;removeArmy(b);if(a.lead==null&&bl!=null)assignLeader(a,bl);}
  logMsg(`${a.n}合兵，共 ${menStr(a.men)}`,'ming');refresh();
}
function doQinzheng(a){
  if(G.emp){toast('圣驾已在军中');return;}
  if(stepsBetween(a.at,KINGS,3)>2){toast('须是京畿附近之军，方可御驾亲征');return;}
  if(!spend(10,'mil'))return;
  G.emp={army:a.id,since:G.day};a.mor=Math.min(100,a.mor+25);G.auth=Math.min(100,G.auth+3);facShift('dl',-10);
  logMsg(`天子御驾亲征，驻跸${a.n}`,'ming');toast('御驾亲征');refresh();
}
function doHuiluan(){if(!G.emp)return;if(!spend(4))return;G.emp=null;logMsg(`圣驾回銮${CELLS[KINGS].name}`,'ming');refresh();}

/* ---------- 游戏结束 ---------- */
function gameOver(k,side){if(G.over)return;G.over=k;G.overSide=side;G.paused=true;showEnd(k);}

/* ---------- 存档 ---------- */
const SAVE_KEY='chongzhen-save-v1';
function saveGame(silent){if(G&&G.tut){if(!silent)toast('教学中不存档');return false;}try{const s=JSON.stringify(G,(k,v)=>k==='sel'||k==='hover'||k==='battleFx'?undefined:v);localStorage.setItem(SAVE_KEY,s);try{localStorage.setItem(SAVE_KEY+'-meta',JSON.stringify({y:G.y,m:G.m,diff:G.diff,t:Date.now()}));}catch(e){}if(!silent)toast('已存档');return true;}catch(e){toast('存档失败');return false;}}
function hasSave(){return!!localStorage.getItem(SAVE_KEY);}
// 存档摘要：标题页「继续游戏」上显示。老存档没有摘要，就读一遍存档本身
function saveMeta(){try{const m=JSON.parse(localStorage.getItem(SAVE_KEY+'-meta'));if(m)return m;const g=JSON.parse(localStorage.getItem(SAVE_KEY));return g?{y:g.y,m:g.m,diff:g.diff}:null;}catch(e){return null;}}
function saveMetaText(){const m=saveMeta();if(!m)return'';const D=DIFFS[m.diff];
  let ago='';if(m.t){const s=(Date.now()-m.t)/1000;ago=s<90?'刚刚':s<3600?`${Math.round(s/60)} 分钟前`:s<86400?`${Math.round(s/3600)} 小时前`:`${Math.round(s/86400)} 天前`;}
  const q=m.m<=3?'春':m.m<=6?'夏':m.m<=9?'秋':'冬';
  return`${yearName(m.y)} · ${q}${D?' · '+D.n.replace(/\s/g,''):''}${ago?' · '+ago:''}`;}
// 关页面、切走标签页时顺手存一次，免得一季打到一半全丢
function autoSave(){if(G&&G.started&&!G.over&&!G.tut)saveGame(true);}
if(typeof addEventListener==='function'&&typeof document!=='undefined'){addEventListener('pagehide',autoSave);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')autoSave();});}
function loadGame(){const s=localStorage.getItem(SAVE_KEY);if(!s)return false;G=JSON.parse(s);G.paused=true;migrate();return true;}
function migrate(){
  G.cd=G.cd||{};if(!G.goal)goalsInit();if(G.emp===undefined)G.emp=null;if(G.peace===undefined)G.peace=null;
  warMigrate();powersMigrate();if(typeof fateLoad==='function')fateLoad();if(typeof localMigrate==='function')localMigrate();if(!G.diff)G.diff='normal';
  for(const s of G.cs)if(s.gar0==null)s.gar0=s.gar;
  for(const c of G.chars)if(c.wealth==null)c.wealth=initWealth(c);
  depthMigrate();refreshLines();cellEraNames();G.v=3;
}
