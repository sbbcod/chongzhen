'use strict';
/* =========================================================
   崇祯 · 军务：兵种、粮道、军饷
   - 兵种：步、骑、火器。平原利骑，山地利步，守城与结阵利火器，梅雨火器难发。
   - 粮道：随军粮按「日」计。在本境就食；出境要靠粮道转运，
     粮道越长补得越少、脚价越贵；敌军截断粮道则坐吃存粮。
   - 军饷：每支军队按兵种算饷，可定半饷/足饷/厚饷；太仓不够就欠饷，
     欠得越久越要逃亡、劫掠、哗变。
   ========================================================= */
const FOOD_CAP=60;
const MIX0={1:{b:.6,q:.25,h:.15},2:{b:.35,q:.6,h:.05},3:{b:.8,q:.2,h:0},4:{b:.1,q:.85,h:.05},5:{b:.6,q:.1,h:.3},6:{b:.55,q:0,h:.45},7:{b:.9,q:.05,h:.05}};
const MIXN={b:'步',q:'骑',h:'火'};
const RECRUIT={b:{n:'步卒',mix:{b:.85,q:.05,h:.1},k:1,days:60,d:'便宜、成军快，山地、守城得力'},
  q:{n:'骑兵',mix:{b:.15,q:.8,h:.05},k:2,days:90,d:'平原冲阵、追亡逐北；饷银近倍，须边地有马'},
  h:{n:'火器营',mix:{b:.3,q:.05,h:.65},k:1.6,days:75,d:'结阵、守城威力大；怕梅雨，怕被骑兵近身'}};
const PAYLV=[{n:'半饷',k:.5},{n:'足饷',k:1},{n:'厚饷',k:1.5}];
const mixOf=a=>a.mix||MIX0[a.side];
function blendMix(m1,w1,m2,w2){const m={};for(const k of['b','q','h'])m[k]=(m1[k]*w1+m2[k]*w2)/Math.max(.001,w1+w2);return m;}
const isRain=cell=>season()==='雨'&&!isNorthZ(CELLS[cell].zone);
const defCity=(a,cell)=>G.cs[cell].o===a.side&&G.cs[cell].fort>=3;

// 兵种 × 地形 × 天时 × 阵法
function fieldParts(a,cell,stance,wall){
  const m=mixOf(a),r=RUG[cell],dc=defCity(a,cell);
  let cav=m.q*(r===0?.45:r===1?.12:-.3);
  if(wall>0&&cav>0)cav*=Math.max(0,1-wall*1.8);           // 对面结阵，火器成墙，骑兵冲不动
  let gun=m.h*(isRain(cell)?.1:.55);
  if(a.side===1&&has('hongyi'))gun*=1.3;
  if(stance==='hold'||dc)gun*=1.6;else if(stance==='charge')gun*=.5;
  const inf=m.b*(r*.12+(dc?.15:0));
  return{cav,gun,inf};
}
function fieldMul(a,cell,stance,wall){const f=fieldParts(a,cell,stance,wall);return Math.max(.5,1+f.cav+f.gun+f.inf-.15+(typeof gwField==='function'?gwField(a):0));}

/* ---------- 粮道 ---------- */
function hostileCells(){const s=new Set();for(const b of G.armies)if(hostile(1,b.side)&&b.rout<=0)s.add(b.at);return s;}
function supplyLine(a,from,HC){
  HC=HC||hostileCells();const start=from??a.at;
  const depot=i=>(G.cs[i].o===1||isAlly(1,G.cs[i].o))&&!HC.has(i)&&!(G.cs[i].siege&&G.cs[i].siege.side!==1);   // 盟邦境内亦可就食
  const pass=i=>!HC.has(i)&&(G.cs[i].o===0||!hostile(1,G.cs[i].o)||G.cs[i].gar<.5);
  if(depot(start))return{d:0,path:[start]};
  const prev=new Map([[start,-1]]);let fr=[start];
  for(let d=1;d<=6;d++){const nx=[];
    for(const u of fr)for(const v of CELLS[u].nbrs){if(prev.has(v))continue;prev.set(v,u);
      if(depot(v)){const path=[v];let w=u;while(w!==-1){path.push(w);w=prev.get(w);}return{d,path:path.reverse()};}
      if(pass(v))nx.push(v);}
    fr=nx;if(!fr.length)break;}
  return null;
}
const lineGive=d=>d==null?0:d===0?8:Math.max(0,1.1-.18*(d-1))*(has('tuntian')?1.15:1);
const dailyEat=(a,cell)=>(season()==='冬'&&isNorthZ(CELLS[cell].zone)?1.25:1);
// 一地养得起多少兵：本境看存粮与屯田，粮道越长越少。萨尔浒、松锦，明军都栽在粮秣转输上
function stackAt(cell,but){let n=0;for(const b of G.armies)if(b.side===1&&b.at===cell&&b.rout<=0&&b!==but)n+=b.men;return n;}
function supCap(cell,d){if(d==null)return 0;const z=CELLS[cell].zone,p=G.prov[z],tun=has('tuntian')&&FRONTIER.has(z)?1.25:1;
  if(d===0)return((p?4+p.grain*.08:3)+(CELLS[cell].type==='capital'?2:0)+(GRANARY[CELLS[cell].name]||0))*tun;
  return Math.max(1.5,6-1.5*(d-1))*tun;}
// 京通仓、南京仓与运河沿线水次仓：漕粮四百万石北上，京师、运河诸城养得起大军
// 关宁粮饷由天津、登莱海运至觉华岛、笔架山，再转宁远、锦州
const GRANARY={京师:14,天津:5,南京:8,东昌:3,兖州:3,徐州:3,淮安:4,扬州:3,宁远:5,山海关:4,锦州:3,登州:2};
function supScale(cell,d,men){const c=supCap(cell,d);if(men<=c)return 1;const r=c/men;return d===0?r*r:r;}
const ownGive=(cell,local,men)=>(local?8:2.5)*supScale(cell,0,men);
function supplyDrain(a,cell){                // 预估：到了 cell 每日净耗几日粮
  const d0=mingDist()[cell],d=G.cs[cell].o===1?0:d0>6?null:d0,men=stackAt(cell,a)+a.men,p=G.prov[CELLS[cell].zone];
  const give=d===0?ownGive(cell,!p||p.grain>=10,men):d==null?0:lineGive(d)*supScale(cell,d,men);
  return Math.max(0,dailyEat(a,cell)-give);
}
function supplyTick(){
  const HC=hostileCells(),ST={};for(const b of G.armies)if(b.side===1&&b.rout<=0)ST[b.at]=(ST[b.at]||0)+b.men;
  for(const a of G.armies){if(a.side!==1)continue;if(a.food==null)a.food=FOOD_CAP;
    const L=supplyLine(a,null,HC);a.line=L?{d:L.d,path:L.path}:null;
    const s=G.cs[a.at],z=CELLS[a.at].zone,p=G.prov[z],eat=dailyEat(a,a.at);
    const st=ST[a.at]||a.men,sc=L?supScale(a.at,L.d,st):1;
    if(st>supCap(a.at,L?L.d:0)*1.2&&!a.crowd&&!G.armies.some(b=>b!==a&&b.side===1&&b.at===a.at&&b.crowd)){a.crowd=1;logMsg(`${CELLS[a.at].name}聚兵 ${menStr(st)}，粮秣转输不继（此地约养得起 ${menStr(supCap(a.at,L?L.d:0))}）`,'bad');}else if(sc<.999)a.crowd=1;else a.crowd=0;
    if(L&&L.d===0){const local=!p||p.grain>=10;if(s.o!==1&&a.food<(a.foodCap||FOOD_CAP)&&!a.allyFed){a.allyFed=1;logMsg(`${a.n}在${SIDE[s.o].n}境内就食`,'dim');}a.food=Math.min(a.foodCap||FOOD_CAP,a.food-eat+ownGive(a.at,local,st));if(p)p.grain=Math.max(0,p.grain-a.men*.003);}
    else{let got=L?lineGive(L.d)*sc:0;
      if(s.o!==1&&s.o!==0&&!(s.sack>0))got+=.25;            // 因粮于敌
      a.food=Math.min(a.foodCap||FOOD_CAP,a.food-eat+got);
      if(L)a.haul=(a.haul||0)+a.men*.008*L.d;                 // 转运脚价，月底结算
      if(!L&&!a.cut){a.cut=1;logMsg(`${a.n}粮道被断！`,'bad');toast(`${a.n} 粮道被断`);}}
    if(L)a.cut=0;
    if(a.food<=0&&s.o===1&&p){a.food=0;a.men*=.996;a.mor-=1.5;p.grain=Math.max(0,p.grain-.3);p.mor=Math.max(0,p.mor-.15);   // 本境断炊：抢掠百姓，逃兵渐多
      if(!a.starve){a.starve=1;logMsg(`${a.n}缺粮，士卒抢掠乡里，逃亡日多`,'bad');toast(`${a.n} 缺粮`);}}
    else if(a.food<=0){a.food=0;a.men*=.99;a.mor-=3;
      if(!a.starve){a.starve=1;logMsg(`${a.n}粮尽，士卒逃亡`,'bad');toast(`${a.n} 粮尽`);}}
    else if(a.food<10)a.mor-=.4;
    if(a.food>15)a.starve=0;
    if(season()==='冬'&&isNorthZ(z)&&s.o!==1)a.men*=.9985;   // 关外严寒，冻馁减员
  }
}
const yunCost=a=>a.men*1.2*(1+(a.line?a.line.d:0)*.4);
function doYunliang(id){const a=army(id);if(!a)return;
  if(!a.line){toast('粮道已断，粮车过不去');return;}
  if(a.food>=(a.foodCap||FOOD_CAP)-2){toast('随军粮已满');return;}
  const c=yunCost(a);if(G.tre<c){toast('太仓银不足');return;}if(!spend(1,'mil'))return;
  G.tre-=c;a.food=Math.min(a.foodCap||FOOD_CAP,a.food+30);logMsg(`拨银 ${fmtW(c)} 万两，急运粮草赴${a.n}`,'ming');sfx('send');refresh();}
function doZhengliang(id){const a=army(id);if(!a)return;
  if(a.zlDay!=null&&G.day-a.zlDay<30){toast(`此地已征过，${30-(G.day-a.zlDay)} 日后再征`);return;}
  if(!spend(1,'mil'))return;a.zlDay=G.day;const s=G.cs[a.at],z=CELLS[a.at].zone,p=G.prov[z];
  if(s.o===1&&p){a.food=Math.min(Math.max(a.food,a.foodCap||FOOD_CAP),a.food+20);p.mor=Math.max(0,p.mor-6);p.grain=Math.max(0,p.grain-6);logMsg(`${a.n}就地征粮，${z}百姓怨声载道`,'bad');}
  else if(s.o===0){a.food=Math.min(Math.max(a.food,a.foodCap||FOOD_CAP),a.food+6);logMsg(`${a.n}于塞外搜掠，所得无几`,'ming');}
  else{a.food=Math.min(Math.max(a.food,a.foodCap||FOOD_CAP),a.food+20);s.sack=Math.max(s.sack||0,4);logMsg(`${a.n}因粮于敌，掠${CELLS[a.at].name}`,'ming');}
  sfx('send');refresh();}

/* ---------- 军饷 ---------- */
// 本镇辖区：所在省，加上节制此省的督抚辖区。出了辖区就是「客兵」，要另发行粮
function homeZones(a){const z=a.home||CELLS[a.at].zone,S=new Set([z]);for(const o of OFFICES)if(o.g==='督抚'&&o.region&&o.region.includes(z))for(const r of o.region)S.add(r);return S;}
const isGuest=a=>a.side===1&&!!a.home&&!homeZones(a).has(CELLS[a.at].zone);
function armyPay(a){const m=mixOf(a);
  return a.men*15/12*(m.b+m.q*1.8+m.h*1.3)/1.25*(has('tuntian')&&FRONTIER.has(CELLS[a.at].zone)?.8:1)*(isGuest(a)?1.25:1)*PAYLV[a.payLv??1].k;}
function payTick(){                           // 每月：先发交战之军，再按饷等高低
  const floor=has('yinhang')?-150:0;
  const list=G.armies.filter(a=>a.side===1).sort((x,y)=>(inBattle(y)-inBattle(x))||((y.payLv??1)-(x.payLv??1))||(y.men-x.men));
  let owe=0;
  for(const a of list){const need=armyPay(a),lv=a.payLv??1,p=G.prov[CELLS[a.at].zone];
    if(G.tre-need>=floor){G.tre-=need;
      if(!(a.owe>0))a.arrears=0;
      a.mor+=a.owe>0?1:lv===2?12:lv===1?7:-3;
      const cap=55+os('bing')*3+(has('lianbing')?15:0)+(lv===2?10:0);
      if(!inBattle(a)&&a.q<cap&&lv>0)a.q+=(has('lianbing')?1.6:.8)*(lv===2?1.5:1);
      if(lv===2){const c=chById(a.lead);if(c)c.loy=Math.min(100,c.loy+.6);}}
    else{a.owe=(a.owe||0)+need;a.arrears=(a.arrears||0)+1;a.mor-=has('junhu')?6:12;
      if(a.arrears>=2)a.men*=.97;
      if(a.arrears>=3&&p){p.mor=Math.max(0,p.mor-3);p.grain=Math.max(0,p.grain-2);}}
    if(lv===0)a.men*=.99;
    a.mor=clamp(a.mor,5,100);owe+=a.owe||0;
    const c=chById(a.lead);a.disobey=!!(c&&c.traits.includes('拥兵')&&c.loy<35&&!c.sword)||(a.arrears>=4);
  }
  G.oweTot=owe;
  if(!has('junhu')){const bad=G.armies.filter(a=>a.side===1&&a.arrears>=3);
    if(bad.length&&rnd()<.35&&G.day-(G.lastMutiny||-999)>110){G.lastMutiny=G.day;queueEvent('mutiny',{a:pick(bad).id});}}
}
function haulTick(){let h=0;for(const a of G.armies){if(a.haul){h+=a.haul;a.haul=0;}}G.haulLast=h;return h;}
function setPayLv(id,lv){const a=army(id);if(!a||(a.payLv??1)===lv)return;a.payLv=lv;
  if(lv===0)a.mor=Math.max(5,a.mor-8);logMsg(`${a.n}改发${PAYLV[lv].n}`,'ming');G.ledger=computeLedger();refresh();}
function doBuxiang(id,src){const a=army(id);if(!a||!(a.owe>0))return;if(typeof sfx==='function')sfx('coin');const n=a.owe;
  if(src==='privy'){if(G.privy<n){toast('内帑不足');return;}G.privy-=n;G.auth=Math.min(100,G.auth+1);}
  else{if(G.tre<n){toast('太仓银不足');return;}G.tre-=n;}
  a.owe=0;a.arrears=0;a.mor=Math.min(100,a.mor+12);a.disobey=false;
  logMsg(`${src==='privy'?'发内帑':'太仓'}补发${a.n}欠饷 ${fmtW(n)} 万两，军心大定`,'good');sfx('send');refresh();}
function doBuxiangAll(){const L=G.armies.filter(a=>a.side===1&&a.owe>0).sort((x,y)=>y.arrears-x.arrears);let n=0;
  for(const a of L){if(G.tre<a.owe)break;G.tre-=a.owe;a.owe=0;a.arrears=0;a.mor=Math.min(100,a.mor+12);a.disobey=false;n++;}
  if(!n){toast('太仓银不足');return;}logMsg(`太仓补发 ${n} 支军队欠饷`,'good');refresh();}
const kaoCost=a=>Math.max(3,a.men*1.2);
function doKaojun(id){const a=army(id);if(!a)return;if(typeof sfx==='function')sfx('coin');
  if(a.kaoDay!=null&&G.day-a.kaoDay<60){toast(`刚犒赏过，${60-(G.day-a.kaoDay)} 日后再犒`);return;}
  const c=kaoCost(a);if(G.privy<c){toast('内帑不足');return;}
  G.privy-=c;a.kaoDay=G.day;a.mor=Math.min(100,a.mor+20);const l=chById(a.lead);if(l)l.loy=Math.min(100,l.loy+2);
  logMsg(`天子发内帑 ${fmtW(c)} 万两犒赏${a.n}，将士欢呼`,'good');sfx('send');refresh();}

/* ---------- 募兵 ---------- */
const canHorse=cell=>isNorthZ(CELLS[cell].zone)||FRONTIER.has(CELLS[cell].zone);
function recruitTypeCost(z,men,t){return recruitCost(z)*men*RECRUIT[t].k;}

/* ---------- 城中存粮（围城） ---------- */
function cityFood(id){const s=G.cs[id],c=CELLS[id];return Math.round(c.name==='京师'?150:25+s.fort*10+(c.type==='capital'?30:0)+(JIN_HOMEZ.has(c.zone)?15:0));}

/* ---------- 战场调援 ---------- */
function callAid(cell){
  const cand=G.armies.filter(a=>a.side===1&&a.at!==cell&&a.rout<=0&&!inBattle(a)&&!a.disobey&&!(a.pend&&a.pend.cell===cell)&&!(a.path.length&&a.path[a.path.length-1]===cell))
    .map(a=>({a,d:stepsBetween(a.at,cell,5)})).filter(x=>x.d<=4).sort((x,y)=>x.d-y.d);
  if(!cand.length){toast('附近无兵可调');return;}
  const a=cand[0].a;issueOrder(a,cell,{k:'move',t:cell});logMsg(`急调${a.n}驰援${CELLS[cell].name}`,'ming');toast(`${a.n} 驰援`);sfx('send');}

function warMigrate(){
  for(const a of G.armies){
    if(a.side===1){if(a.food==null)a.food=Math.round((a.sup??100)*.6);delete a.sup;if(a.payLv==null)a.payLv=1;if(a.owe==null)a.owe=a.arrears?armyPay(a)*a.arrears:0;}
    if(!a.mix)a.mix={...MIX0[a.side]};}
}

/* ---------- 界面片段 ---------- */
function mixBar(m){return`<span class="mix"><i class="q" style="width:${m.q*100}%"></i><i class="b" style="width:${m.b*100}%"></i><i class="h" style="width:${m.h*100}%"></i></span>`;}
const mixText=m=>['q','b','h'].filter(k=>m[k]>=.05).map(k=>`${MIXN[k]}${Math.round(m[k]*100)}`).join(' ');
function fieldNote(a,cell){const f=fieldParts(a,cell),out=[];
  const r=RUG[cell];if(f.cav>.08)out.push('平原利骑');else if(f.cav<-.05)out.push('山地骑兵难展');
  if(isRain(cell)&&mixOf(a).h>.1)out.push('梅雨火器难发');else if(f.gun>.2)out.push('火器得力');
  if(f.inf>.1)out.push(r?'步卒据险':'步卒守城');
  return out;}
// 只算粮道，不吃粮：开局、读档、调兵之后立刻刷新，免得面板上误报「粮道已断」
function refreshLines(){const HC=hostileCells();for(const a of G.armies)if(a.side===1){const L=supplyLine(a,null,HC);a.line=L?{d:L.d,path:L.path}:null;if(L)a.cut=0;}}
function lineText(a){
  if(a.line===undefined)refreshLines();
  if(!a.line)return'<span class="r">粮道已断！只能坐吃随军粮</span>';
  const st=stackAt(a.at),cap=supCap(a.at,a.line.d),crowd=st>cap?` · <span class="y">此地约养得起 ${menStr(cap)}，现聚 ${menStr(st)}</span>`:'',eat=dailyEat(a,a.at);
  if(a.line.d===0){const p=G.prov[CELLS[a.at].zone],g=ownGive(a.at,!p||p.grain>=10,st);
    return(g<eat?`<span class="r">本境就食，但大军云集，日补 ${g.toFixed(1)} / 日耗 ${eat.toFixed(1)} · 约支 ${Math.floor(a.food/Math.max(.01,eat-g))} 日</span>`:p&&p.grain<10?'<span class="y">本境就食，但地方无粮，补得很慢</span>':'本境就食，每日补足')+crowd;}
  const g=lineGive(a.line.d)*supScale(a.at,a.line.d,st);
  return`粮道 ${a.line.d} 程 · 日补 ${g.toFixed(1)} / 日耗 ${eat.toFixed(1)}${g<eat?` · <span class="${a.food/(eat-g)<20?'r':'y'}">约支 ${Math.floor(a.food/Math.max(.01,eat-g))} 日</span>`:''}${crowd}`;}
function armyLogi(a){
  const m=mixOf(a),lv=a.payLv??1,cell=a.at,fm=fieldMul(a,cell),notes=fieldNote(a,cell);
  let h=`<div class="kv"><span>兵种</span>${mixBar(m)}<span class="m">${mixText(m)}</span></div>
    <div class="m">此地（${RUGN[RUG[cell]]}${isRain(cell)?'·梅雨':''}）战力 ×${fm.toFixed(2)}${notes.length?' · '+notes.join('、'):''}</div>`;
  h+=`<div class="kv"><span>军粮</span>${bar(a.food??0,a.foodCap||FOOD_CAP,a.food<10?'r':a.food<25?'y':'g')}<b>${Math.floor(a.food??0)} 日</b></div>
    <div class="m">${lineText(a)}${a.line&&a.line.d>0?` · 月脚价约 ${fmtW(a.men*.008*a.line.d*30)} 万两`:''}</div>
    <div class="btns"><button class="sm" ${!a.line||a.food>=(a.foodCap||FOOD_CAP)-2?'disabled':''} onclick="doYunliang(${a.id})">急运粮 30 日（${fmtW(yunCost(a))} 万两）</button><button class="sm alt" onclick="doZhengliang(${a.id})" data-tip="zl">就地征粮</button></div>`;
  h+=`<div class="btns"><span class="m">军饷 月 ${fmtW(armyPay(a))} 万两${isGuest(a)?`（<span class="y" data-tip="guest">客兵行粮 ×1.25</span>）`:''}：</span>${PAYLV.map((p,i)=>`<button class="sm ${i===lv?'on':''}" onclick="setPayLv(${a.id},${i})" data-tip="pay${i}">${p.n}</button>`).join('')}</div>`;
  if(a.owe>0)h+=`<div class="owe"><span class="r">欠饷 ${a.arrears} 月 · 共 ${fmtW(a.owe)} 万两</span>${a.arrears>=3?' <span class="r">— 随时哗变！</span>':a.arrears>=2?' <span class="y">— 士卒逃亡</span>':''}
    <div class="btns"><button class="sm" onclick="doBuxiang(${a.id},'tre')">太仓补发</button><button class="sm gold" onclick="doBuxiang(${a.id},'privy')">内帑补发</button></div></div>`;
  h+=`<div class="btns"><button class="sm gold" onclick="doKaojun(${a.id})" data-tip="kao">犒赏三军（内帑 ${fmtW(kaoCost(a))}）</button>${G.dip&&G.dip.cannons>0?`<button class="sm" onclick="doFitCannon(${a.id})">配红夷炮（存 ${G.dip.cannons}）</button>`:''}</div>`;
  return h;
}
const WAR_TIP={
  guest:'<b>客兵行粮</b><br>军队调出本镇辖区（所在省，加上节制此省的督抚辖区）作战，要另发行粮，军饷 ×1.25。<br>客兵过境还会骚扰地方，所在省民心每月微降。<br><span class="m">史载：崇祯二年诸镇勤王，客兵粮饷不继，沿途抢掠，有的勤王兵自己哗变溃散。</span>',
  zl:'<b>就地征粮</b><br>立得 20 日粮。<br>在本境：该省民心 −6、存粮 −6。<br>在敌境：因粮于敌，城池遭兵燹。<br>每地 30 日一次。',
  pay0:'<b>半饷</b><br>只发一半。省钱，但士气每月下滑、逃兵增多，也不再操练。',
  pay1:'<b>足饷</b><br>照常发饷，士气缓升，照常操练。',
  pay2:'<b>厚饷</b><br>多发五成。士气大涨、操练更精，主将更感恩。<br>太仓紧时，厚饷之军最先拿到银子。',
  kao:'<b>犒赏三军</b><br>天子自掏内帑，士气 +20，主将忠诚 +2。<br>六十日一次。大战前用最好。'};
