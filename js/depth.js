/* ===== 纵深：数字拆解 · 民变 · 伏笔 · 三类行动点 · 改革阻挠 · 灵感 · 把柄密谋 · 实录 ===== */

/* ---------- 数字拆解 ---------- */
// 民心每月向「趋向」靠拢 7%。各项来源与 provinces() 同一公式
function morParts(z){
  const p=G.prov[z],ids=ZCELLS[z];
  const lv=(G.pol.liao?5:0)+(G.pol.jiao?7:0)+(G.pol.lian?12:0);
  const sacked=ids.filter(i=>G.cs[i].sack>0).length/ids.length,rebel=ids.filter(i=>G.cs[i].o===3).length/ids.length;
  return[['基准',62],['存粮',(p.grain-50)*.35],['灾荒',-p.dis*.3],['吏治',(p.gov-50)*.15],
    p.exempt>0?['蠲免',10]:['三饷加派',-lv],['土地兼并',-p.land*.1],['兵燹',-sacked*22],['流寇盘踞',-rebel*30],
    ['开海通商',has('kaihai')&&['福建','浙江','广东'].includes(z)?8:0],['一体纳粮',has('yitiao')?6:0],
    ['皇威',(G.auth-50)*.08],['税监扰民',-(G.flags.shuijian&&JIANGNAN.has(z)?8:0)]].filter(x=>Math.abs(x[1])>=.05);
}
const morTarget=z=>morParts(z).reduce((s,x)=>s+x[1],0);
function grainParts(z){
  const p=G.prov[z],B=PROV_BASE[z],crop=has('fanshu')?(B.north?1.3:1.2):1;
  let eat=0;for(const a of G.armies)if(CELLS[a.at].zone===z)eat+=a.men*(a.side===3?.03:a.side===1?.012:.02);
  return[['田中所出',(B.north?5.4:5.8)*(1-p.dis/100*1.2)*crop],['百姓口粮',-5],['驻军就食',-eat],['常平仓',has('changping')&&p.grain<25?1.6:0]].filter(x=>Math.abs(x[1])>=.05);
}
const fmtP=v=>`<span class="${v>=0?'g':'r'}">${v>=0?'+':'−'}${Math.abs(v).toFixed(1)}</span>`;
function partsHTML(P){return P.map(([n,v])=>`${n} ${fmtP(v)}`).join('<br>');}
function morTip(z){const p=G.prov[z];if(!p)return'';const t=morTarget(z),sh=provShown(z);
  return`<b>${z} · 民心 ${sh.mor.toFixed(0)}</b>${sh.hidden?' <span class="m">（奏报之数，实情未必）</span>':''}<br>${partsHTML(morParts(z))}<br>——<br>趋向 <b>${t.toFixed(0)}</b>，每月向它靠拢一成不到<br><span class="m">${t<p.mor-1?'民心在往下走':t>p.mor+1?'民心在往上走':'大致持平'}。低于 35 会积起民变。</span>`;}
function grainTip(z){const P=grainParts(z),net=P.reduce((s,x)=>s+x[1],0);
  return`<b>${z} · 存粮（每月）</b><br>${partsHTML(P)}<br>——<br>每月 ${fmtP(net)}<br><span class="m">存粮低于 15 人口会减少，低于 20 民变多是饥民。</span>`;}
function authParts(){const reb=G.armies.filter(a=>a.side===3).reduce((s,a)=>s+a.men,0);
  return[['向 50 回归',(50-G.auth)*.03],['流寇猖獗',-Math.min(1,reb*.01)],['太仓亏空',G.tre<0?-.8:0]].filter(x=>Math.abs(x[1])>=.05);}

/* ---------- 民变进度 ---------- */
function unrestKind(z){const p=G.prov[z];
  if(G.armies.some(a=>a.side===1&&a.arrears>=2&&CELLS[a.at].zone===z))return'溃兵';
  if(p.grain<20)return'饥民';
  if(z==='陕西'&&G.flags.caiyi)return'失业驿卒';
  if(p.land>60)return'失地佃户';
  if(['云南','贵州','四川','湖广'].includes(z)&&p.mor<25)return'矿徒';
  return'饥民';}
function unrestDelta(z){const p=G.prov[z];
  if(p.mor<35)return(35-p.mor)/35*39+(p.grain<15?4:0)+(z==='陕西'&&G.flags.caiyi?2:0);
  return p.mor<45?-2:-6;}
function unrestEta(z){const p=G.prov[z],d=unrestDelta(z);return d>0?Math.max(1,Math.ceil((100-(p.unrest||0))/d)):null;}
function unrestCauses(z){const p=G.prov[z],c=[];
  if(p.mor<35)c.push(`民心 ${p.mor.toFixed(0)}（低于 35 才会积）`);
  if(p.grain<15)c.push('存粮见底');if(z==='陕西'&&G.flags.caiyi)c.push('裁驿，驿卒失业');
  if(p.land>60)c.push('土地兼并');if(G.pol.liao||G.pol.jiao||G.pol.lian)c.push('三饷加派');
  if(p.dis>30)c.push('灾荒');return c;}
function unrestTip(z){const p=G.prov[z],e=unrestEta(z),u=p.unrest||0;
  return`<b>${z} · 民变 ${u.toFixed(0)}/100</b><br>${e?`照此下去约 <b>${e} 月</b>后爆发，多半是<b>${unrestKind(z)}</b>`:'正在平复'}<br>${unrestCauses(z).map(x=>'· '+x).join('<br>')||'· 民情尚安'}<br><span class="m">到 100 即揭竿而起。赈济、蠲免、停加派能把民心拉回 35 以上，进度就会回落。</span>`;}
// provinces() 每月每省调用；返回是否该起事
function unrestStep(z,p){
  p.unrest=clamp((p.unrest||0)+unrestDelta(z)+(p.mor<35?rnd()*3:0),0,100);
  if(p.unrest>=60&&!p.uw){p.uw=1;const e=unrestEta(z);logMsg(`${z}民情汹汹，${unrestKind(z)}聚众，约 ${e||1} 月内恐生变乱`,'bad');}
  if(p.unrest<40)p.uw=0;
  return p.unrest>=100;}

/* ---------- 伏笔：此时的决定，日后找上门来 ---------- */
function later(id,days,ctx,hint){G.later=G.later||[];G.later.push({id,due:G.day+days,ctx:ctx||{},hint:hint||''});}
function laterMonth(){if(!G.later)return;
  for(const L of G.later.slice())if(G.day>=L.due){G.later.splice(G.later.indexOf(L),1);
    const E=EV[L.id];if(E&&(!E.can||E.can(L.ctx)))queueEvent(L.id,L.ctx);}}
// 给已有事件的某个选项挂上后果（按选项开头文字匹配）
function hookOpt(evId,prefix,fn){const E=EV[evId];if(!E)return;const o=E.opts;
  E.opts=c=>{const r=o(c);for(const x of r)if(x.t&&x.t.startsWith(prefix)){const f=x.fx;x.fx=function(){const v=f.apply(this,arguments);fn(c);return v;};}return r;};}
hookOpt('wei','暂且留用',()=>later('weiBack',900+Math.floor(rnd()*300),{},'魏忠贤仍提督东厂，阉党余孽未散。'));
hookOpt('fanjian','下狱论罪',()=>later('zuFlee',5,{},'袁崇焕下狱，关宁诸将人人自危。'));
hookOpt('fanjian','朕知此乃反间',()=>later('yuanGrateful',120,{},'袁崇焕感激涕零，誓死报效。'));
hookOpt('caiyi','准奏',()=>later('yizu',420,{},'裁下的驿卒，没了饭碗。'));
hookOpt('jiaoxiang','准',()=>later('jiaoBite',540,{},'剿饷摊到了中原州县。'));
hookOpt('impeach','廷杖言官',()=>later('qingyi',300,{},'廷杖言官，士林噤声，怨气在积。'));
hookOpt('mao','不准',()=>later('maoFeud',360,{},'袁、毛二人仍在较劲。'));

const ARMY=n=>G.armies.find(a=>a.side===1&&a.n===n);
Object.assign(EV,{
  weiBack:{kick:'东厂',title:'阉党复起',can:()=>{const w=ch('魏忠贤');return w&&w.st!=='dead'&&w.st!=='jail';},
    text:()=>`三年前你留下了魏忠贤。如今他在东厂重新织起网来：旧日的义子干孙陆续起复，弹劾东林的密揭一封接一封。<br>有人报：他私下说「天子年少，终须倚老奴」。`,
    opts:()=>[
      {t:'雷霆诛之 · 籍没家产',d:'魏忠贤伏诛 · 内帑 +120 · 皇威 +8 · 阉党好感 −40 · 东林好感 +15',fx(){const w=ch('魏忠贤');killChar(w,'伏诛');G.privy+=120;G.auth+=8;facShift('yd',-40);facShift('dl',15);G.flags.weiKeep=0;}},
      {t:'夺其东厂之权 · 遣守皇陵',d:'厂卫罚没停止 · 阉党好感 −15 · 皇威 +3',fx(){G.flags.weiKeep=0;facShift('yd',-15);G.auth+=3;const w=ch('魏忠贤');if(w&&w.off)appoint(w.off,null,true);if(w)w.st='retired';}},
      {t:'由他去 · 正好制衡东林',d:'东林好感 −15 · 皇威 −6 · 两年后恐再生事',fx(){facShift('dl',-15);G.auth-=6;later('weiBack',720,{},'魏忠贤权势日盛。');}},
    ]},
  zuFlee:{kick:'辽东急报',title:'祖大寿东归',can:()=>!!ch('祖大寿')&&ch('祖大寿').st!=='dead',
    text:()=>`袁崇焕下狱的消息传到军中，祖大寿惊惧，率关宁兵一万五千人夜走山海关，东归宁锦。<br>京畿正在用兵，这支兵一走，关门大开。`,
    opts:()=>{const y=ch('袁崇焕');return[
      y&&y.st==='jail'?{t:'命袁崇焕狱中手书召回',d:'关宁军士气 +20 · 祖大寿忠诚 +10 · 袁崇焕仍在狱中',note:'史载如此',fx(){const a=ARMY('关宁军');if(a)a.mor+=20;const z=ch('祖大寿');if(z)z.loy+=10;}}:null,
      {t:'赦出袁崇焕 · 复其督师',d:'袁崇焕出狱 · 关宁军士气 +30 · 浙党好感 −15 · 皇威 −5',mod:'改变历史',fx(){const y=ch('袁崇焕');if(y)y.st='idle';const a=ARMY('关宁军');if(a)a.mor+=30;facShift('zd',-15);G.auth-=5;}},
      {t:'遣孙承宗出镇抚慰',d:'关宁军士气 +10 · 行动点 −3',note:'史载如此',fx(){const a=ARMY('关宁军');if(a)a.mor+=10;G.energy-=3;}},
      {t:'不予理会',d:'关宁军士气 −20 · 祖大寿忠诚 −15',fx(){const a=ARMY('关宁军');if(a)a.mor-=20;const z=ch('祖大寿');if(z)z.loy-=15;}},
    ].filter(Boolean);}},
  yuanGrateful:{kick:'辽东',title:'督师感激',can:()=>{const y=ch('袁崇焕');return y&&y.st!=='dead'&&y.st!=='jail';},
    text:()=>`袁崇焕上疏谢恩：「臣以孤忠见疑，陛下独明之。」关宁将士听说天子不信谗言，军心大振。`,
    opts:()=>[{t:'温旨慰勉',d:'关宁军士气 +15 · 袁崇焕忠诚 +10',fx(){const a=ARMY('关宁军');if(a)a.mor+=15;const y=ch('袁崇焕');if(y)y.loy+=10;}}]},
  yizu:{kick:'陕西',title:'驿卒啸聚',
    text:()=>`一年前裁掉的驿卒，有的回乡种地，更多的人没地可种。米脂、延川一带，失业驿卒成群结伙，抢粮、杀官。<br>其中有个叫李自成的，原是银川驿的马夫。`,
    opts:()=>[{t:'知道了',d:'陕西民变进度 +35 · 民心 −5',fx(){const p=G.prov['陕西'];if(p){p.unrest=Math.min(100,(p.unrest||0)+35);p.mor-=5;}}}]},
  jiaoBite:{kick:'户科',title:'剿饷之苦',can:()=>!!G.pol.jiao,
    text:()=>`剿饷征了一年半。河南、山东、湖广的州县官为了完额，敲骨吸髓，有的县十室九空。<br>户科给事中上疏：「剿饷所以剿贼，今贼未剿而民先为贼。」`,
    opts:()=>[
      {t:'停征剿饷',d:'剿饷停征 · 三省民心 +5',fx(){G.pol.jiao=0;for(const z of['河南','山东','湖广'])if(G.prov[z])G.prov[z].mor+=5;}},
      {t:'照征不误',d:'三省民变进度 +25 · 东林好感 −6',fx(){for(const z of['河南','山东','湖广']){const p=G.prov[z];if(p)p.unrest=Math.min(100,(p.unrest||0)+25);}facShift('dl',-6);}},
    ]},
  qingyi:{kick:'士林',title:'清议沸腾',
    text:()=>`被廷杖的言官伤重不起，太学生聚在午门外哭谏，江南书院传抄他的奏疏。<br>朝中人人缄口，可私下的怨言比明面上的弹章更多。`,
    opts:()=>[
      {t:'下诏抚恤 · 优容言路',d:'东林好感 +10 · 皇威 −3',fx(){facShift('dl',10);G.auth-=3;}},
      {t:'严禁妄议',d:'皇威 +2 · 东林好感 −12 · 百官忠诚 −3',fx(){G.auth+=2;facShift('dl',-12);chill(3);}},
    ]},
  maoFeud:{kick:'东江',title:'袁毛交恶',can:()=>{const m=ch('毛文龙');return m&&m.st!=='dead';},
    text:()=>`你没准袁崇焕斩毛文龙，两人的怨却没消。毛文龙虚报兵额、截留饷银，袁崇焕连上三疏请裁东江饷。<br>东江兵听说要断饷，人心浮动。`,
    opts:()=>[
      {t:'派户部清点东江兵额',d:'行动点 −3 · 东江饷 −20% · 毛文龙忠诚 −10',fx(){G.energy-=3;const m=ch('毛文龙');if(m)m.loy-=10;G.flags.dongjiangCut=1;}},
      {t:'两边各打五十大板',d:'袁崇焕、毛文龙忠诚各 −5',fx(){for(const n of['袁崇焕','毛文龙']){const c=ch(n);if(c)c.loy-=5;}}},
    ]},
});

/* ---------- 欠饷预警 ---------- */
function arrearsWarn(){for(const a of G.armies){if(a.side!==1)continue;
  if(a.arrears>=2&&!a.warnM&&!has('junhu')){a.warnM=1;logMsg(`${a.n}欠饷${a.arrears}月，军中怨言四起——再拖下去恐生哗变`,'bad');}
  if(!a.arrears)a.warnM=0;}}

/* ---------- 三类行动点 ---------- */
// 政务（G.energy）、财计（G.apF，户部）、军务（G.apM，兵部）。财计、军务先用本项，不够从政务里补
const AP_KIND={fin:['财计','apF','hu'],mil:['军务','apM','bing']};
function apSplit(){const tot=apMax(),one=k=>Math.max(1,Math.round(tot*.22*(.55+os(AP_KIND[k][2])/10*.9)));
  const f=one('fin'),m=one('mil');return{gov:tot-Math.round(tot*.44),fin:f,mil:m};}
function apRefill(){const s=apSplit();G.energy=s.gov;G.apF=s.fin;G.apM=s.mil;}
function apHave(kind){const K=AP_KIND[kind];return G.energy+(K?(G[K[1]]||0):0);}
function apTake(n,kind){const K=AP_KIND[kind];if(K){const use=Math.min(G[K[1]]||0,n);G[K[1]]-=use;n-=use;}G.energy-=n;}
const apTot=()=>G.energy+(G.apF||0)+(G.apM||0);

/* ---------- 改革阻挠与灵感 ---------- */
function reformResist(t){const r=G.ref.act[t];if(!r||r.res)return;const R=REF[r.id];
  const opp=Object.entries(R.opp||{}).filter(([f,v])=>v<=-6&&G.fac[f].op<50).sort((a,b)=>a[1]-b[1]);
  if(!opp.length||r.prog<30||r.prog>80)return;
  if(rnd()<.3){r.res=1;queueEvent('refResist',{t,f:opp[0][0]});}}
Object.assign(EV,{
  refResist:{kick:'朝议',title:'新政受阻',can:c=>!!G.ref.act[c.t],
    text:c=>{const r=G.ref.act[c.t],R=r&&REF[r.id];if(!R)return'此事已了。';const F=FACTIONS[c.f].n;
      return`「${R.n}」推行到 ${r.prog.toFixed(0)}%，${F}群起阻挠：州县官拖着不办，言官交章说新政扰民，连宫里也有人递话。<br>${R.n==='清丈田亩'||R.n==='士绅一体纳粮'?'各地士绅把田产挂在举人、勋戚名下，丈量的官员到了乡里，连门都进不去。':'再这么拖下去，新政要么半途而废，要么只能硬推。'}`;},
    opts:c=>{const r=G.ref.act[c.t];if(!r)return[{t:'知道了',d:'',fx(){}}];const R=REF[r.id],F=FACTIONS[c.f].n,lev=levIn(c.f);return[
      {t:'强推到底',d:`皇威 −4 · ${F}好感 −10 · 进度不变`,fx(){G.auth-=4;facShift(c.f,-10);G.facMod[c.f]-=2;}},
      {t:'妥协让步',d:`进度 −15 · ${F}好感 +8`,fx(){r.prog=Math.max(0,r.prog-15);facShift(c.f,8);}},
      {t:'暂缓推行',d:`改革作罢，退回一半花费（${Math.round(R.cost/2)} 万两）· ${F}好感 +12`,fx(){G.ref.act[c.t]=null;G.tre+=Math.round(R.cost/2);facShift(c.f,12);rollOffers(c.t);logMsg(`「${R.n}」暂缓`,'dim');}},
      lev?{t:`拿${lev.n}的把柄压住${F}`,d:`用掉此把柄 · 无其他代价`,mod:'东厂所获',fx(){delete lev.lev;logMsg(`${lev.n}把柄在手，${F}不敢再言`,'ming');}}:null,
    ].filter(Boolean);}},
});
// 实战与赈济推动相关改革与格物
function inspireMonth(){const S=G.stats,last=G.insp||(G.insp={won:S.won,relief:S.relief});
  const dw=S.won-last.won,dr=S.relief-last.relief;last.won=S.won;last.relief=S.relief;
  if(dw>0){const r=G.ref.act.mil,add=Math.min(15,dw*6);
    if(r){r.prog+=add;logMsg(`官军实战所得，「${REF[r.id].n}」推行加快`,'good');}
    const g=G.tj&&G.tj.gw&&G.tj.gw.act;if(g&&['bayonet','scope','ship'].includes(g.k)){g.prog+=add;logMsg(`战阵所见，格物院「${GEWU[g.k].n}」进展加快`,'good');}}
  if(dr>0){const r=G.ref.act.civ;if(r){r.prog+=Math.min(10,dr*4);logMsg(`赈济所见民间疾苦，「${REF[r.id].n}」推行加快`,'good');}}}
// 改革树：指定下一道奏议
function refPin(id){const r=REF[id];if(!r||!reformAvail(r)||G.ref.offer[r.t].includes(id))return;if(!spend(2))return;
  const o=G.ref.offer[r.t];if(o.length>=3)o[o.length-1]=id;else o.push(id);logMsg(`命${OFF[TRACK[r.t].lead].n}拟「${r.n}」条陈`,'ming');refresh();}
let refTree=false;
function refDepth(r){return(r.req||[]).reduce((m,q)=>Math.max(m,1+refDepth(REF[q])),0);}
function refTreeHTML(){let h='';
  for(const t in TRACK){const L=REFORMS.filter(r=>r.t===t),maxD=Math.max(...L.map(refDepth));
    h+=`<h5>${TRACK[t].n}</h5><div class="rtree">`;
    for(let d=0;d<=maxD;d++){h+=`<div class="rcol">`+L.filter(r=>refDepth(r)===d).map(r=>{
      const act=G.ref.act[t]&&G.ref.act[t].id===r.id,done=has(r.id),av=reformAvail(r),off=G.ref.offer[t].includes(r.id);
      const st=done?'done':act?'act':av?'av':'lock';
      return`<div class="rn ${st}" data-tip="ref:${r.id}"><b>${r.n}</b><span class="m">${done?'已成':act?`推行中 ${G.ref.act[t].prog.toFixed(0)}%`:off?'已在奏议中':av?`<a onclick="refPin('${r.id}')">命拟条陈（2 点）</a>`:'需先成：'+(r.req||[]).map(q=>REF[q].n).join('、')}</span></div>`;}).join('')+`</div>`;}
    h+=`</div>`;}
  if(G.tj&&typeof GEWU!=='undefined'){const g=G.tj.gw;h+=`<h5>格物院</h5><div class="rtree"><div class="rcol wide">`+Object.entries(GEWU).map(([k,E])=>{
    const st=g.done.includes(k)?'done':g.act&&g.act.k===k?'act':E.req&&!has(E.req)?'lock':'av';
    return`<div class="rn ${st}"><b>${E.n}</b><span class="m">${st==='done'?'已成':st==='act'?`在造 ${g.act.prog.toFixed(0)}%`:st==='lock'?'需先成：'+REF[E.req].n:'可在「天机」开造'}</span></div>`;}).join('')+`</div></div>`;}
  return h+`<p class="hint">左边的先成，右边的才能推行。打胜仗会加快军政改革和火器格物；赈济会加快民生改革。</p>`;}

/* ---------- 把柄与密谋 ---------- */
const levIn=f=>G.chars.find(c=>c.lev&&c.f===f&&c.st!=='dead');
function levFind(c){
  if(c.traits.includes('贪墨'))return'侵吞钱粮，家资巨万';
  if(c.traits.includes('拥兵')&&c.loy<50)return'私通边将，蓄养家丁';
  if(c.loy<40)return'私下怨望，出语不逊';
  if((c.wealth||0)>60)return'田连阡陌，诡寄投献';
  if(rnd()<.35)return pick(['子侄横行乡里','与'+FACTIONS[c.f].n+'密信往还','收受门生厚礼']);
  return null;}
PED.push(
  {k:'mi',n:'东厂密查',cost:3,can:c=>c.st!=='jail'&&!c.lev&&(c.miDay==null||G.day-c.miDay>360)&&G.off.dongchang!=null&&c.kind!=='洋'&&c.kind!=='宦',
    d:c=>`内帑 −10 · 暗中查访其阴私（${Math.round((.35+os('dongchang')*.04)*100)}% 能查到些什么）· 东林好感 −3`,
    fx(c){if(G.privy<10){toast('内帑不足');return false;}G.privy-=10;facShift('dl',-3);c.miDay=G.day;
      const ok=rnd()<.35+os('dongchang')*.04||c.traits.includes('贪墨'),why=ok&&levFind(c);
      if(why){c.lev=why;logMsg(`东厂密报：${c.n}${why}`,'ming');toast(`查得把柄：${c.n}${why}`);}else{logMsg(`东厂查${c.n}，查无实据`,'dim');toast('查无实据');}}},
  {k:'levuse',n:'以把柄迫其效忠',cost:2,can:c=>!!c.lev,
    d:c=>`把柄：${c.lev} · 忠诚 +25 · 此后不再生异心 · 猜忌 +2`,
    fx(c){c.loy=Math.min(100,c.loy+25);c.leashed=1;delete c.lev;G.susp+=2;logMsg(`召${c.n}密谈，${c.n}汗流浃背`,'ming');}},
  {k:'levpub',n:'公开治罪',cost:3,can:c=>!!c.lev&&c.st!=='jail',
    d:c=>`把柄：${c.lev} · 去职下狱 · 皇威 +4 · ${FACTIONS[c.f].n}好感 −8`,
    fx(c){if(c.off)appoint(c.off,null,true);if(c.army!=null){const a=army(c.army);if(a){assignLeader(a,null);a.mor-=10;}}
      c.st='jail';c.sword=0;delete c.lev;G.auth+=4;facShift(c.f,-8);logMsg(`${c.n}罪状昭彰，下诏狱`,'ming');}},
);
const PLOT_K={impeach:'联络言官，构陷同僚',leak:'向关外泄露军情',slander:'散布流言，诽谤圣躬'};
function plotsMonth(){G.plots=G.plots||[];
  for(const c of G.chars)if(c.off&&c.st!=='dead'&&c.st!=='jail'&&!c.leashed&&c.loy<30&&G.fac[c.f].op<40&&!G.plots.some(p=>p.c===c.id)&&G.plots.length<2&&rnd()<.04)
    G.plots.push({c:c.id,k:pick(Object.keys(PLOT_K)),prog:0});
  for(const P of G.plots.slice()){const c=chById(P.c);
    if(!c||c.st==='dead'||c.st==='jail'||!c.off){G.plots.splice(G.plots.indexOf(P),1);continue;}
    P.prog+=10+c.mou*.8;
    const det=G.off.dongchang!=null?.08+os('dongchang')*.02:.03;
    if(rnd()<det){G.plots.splice(G.plots.indexOf(P),1);queueEvent('plotFound',{c:c.id,k:P.k});continue;}
    if(P.prog>=50&&!P.hint&&G.off.dongchang!=null){P.hint=1;logMsg('东厂密报：朝中似有人暗中串联，尚未查实','bad');}
    if(P.prog>=100){G.plots.splice(G.plots.indexOf(P),1);plotFire(c,P.k);}}}
function plotFire(c,k){
  if(k==='impeach'){const t=G.chars.filter(x=>x.off&&x.f!==c.f&&x.st!=='dead'&&x.off!=='shoufu').sort((a,b)=>b.loy-a.loy)[0];
    if(t){logMsg(`${c.n}暗中串联言官，构陷${t.n}，${t.n}被迫去职`,'bad');dismiss(t.off);}G.auth-=3;}
  else if(k==='leak'){G.jin.pool+=1.5;logMsg(`边报：关外对我虚实了如指掌——朝中有人泄露军情`,'bad');}
  else{G.susp+=8;G.auth-=4;logMsg('京师流言四起，说天子刻薄寡恩、诛戮大臣','bad');}}
Object.assign(EV,{
  plotFound:{kick:'东厂',title:'密谋败露',can:c=>{const x=chById(c.c);return x&&x.st!=='dead';},
    text:c=>{const x=chById(c.c);return`东厂番子截获密信：${offName(x)}${x.n}（${FACTIONS[x.f].n}）正在${PLOT_K[c.k]}。<br>人证物证俱在，只等你一句话。`;},
    opts:c=>{const x=chById(c.c);return[
      {t:'下诏狱，严加追究',d:`${x.n}去职下狱 · 皇威 +5 · ${FACTIONS[x.f].n}好感 −10 · 百官忠诚 −2`,fx(){if(x.off)appoint(x.off,null,true);x.st='jail';G.auth+=5;facShift(x.f,-10);chill(2);}},
      {t:'留中不发，收为把柄',d:`日后可用此把柄迫其效忠或治罪`,fx(){x.lev=PLOT_K[c.k];}},
      {t:'召来面斥，宽宥一次',d:`忠诚 +12 · 皇威 −3`,fx(){x.loy+=12;G.auth-=3;}},
    ];}},
});

/* ---------- 本朝实录 ---------- */
function chronAdd(id,o){const E=EV[id];if(!E||!E.title||!o)return;G.chron=G.chron||[];
  G.chron.push({y:G.y,m:G.m,t:E.title,o:o.t,k:o.note==='史载如此'?'h':o.mod?'c':'',hist:HISTORY.some(h=>h.id===id)});
  if(G.chron.length>80)G.chron.splice(0,G.chron.length-80);}
const SEASON=m=>m<=3?'春':m<=6?'夏':m<=9?'秋':'冬';
function chronHTML(max){const L=(G.chron||[]).filter(x=>x.hist||x.k==='c');const show=L.slice(-max);
  return show.map(x=>`<div class="cr"><span class="d">${yearName(x.y)}${SEASON(x.m)}</span><b>${x.t}</b>：${esc(x.o)}${x.k==='h'?'<span class="tag">与史同</span>':x.k==='c'?'<span class="tag ch">改写</span>':''}</div>`).join('');}
function chronVerdict(k,E){const yrs=(G.day/360).toFixed(0),chg=(G.chron||[]).filter(x=>x.k==='c').length,S=G.stats;
  const deeds=[];
  if(has('qingzhang'))deeds.push('清丈天下田亩');if(has('kaihai'))deeds.push('开海通商');if(has('fanshu'))deeds.push('广种番薯');if(has('huoqi'))deeds.push('练燧发火器营');
  if(G.flags.jinDead)deeds.push('犁庭扫穴');if(S.won>10)deeds.push(`前后${S.won}战告捷`);
  const sins=[];if(S.lost>8)sins.push(`丧师${S.lost}阵`);if(G.pol.lian)sins.push('加征练饷');if((G.chron||[]).some(x=>x.t==='袁崇焕通敌？'&&x.k==='h'))sins.push('冤杀袁崇焕');
  return`赞曰：帝在位${yrs}年，${chg?`改易旧史${chg}事。`:'所行多与旧史同。'}${deeds.length?deeds.join('，')+'，':''}${sins.length?'然'+sins.join('、')+'，':''}${E.lose?'终不能挽大厦之倾。':'甲申之后，社稷犹存。'}`;}
const HIST_END='史载：崇祯十七年三月十九日，李自成破京师，帝自缢于煤山，年三十四。';

/* ---------- 每月总入口 ---------- */
// 客兵过境，骚扰地方
function guestMonth(){for(const a of G.armies)if(isGuest(a)){const p=G.prov[CELLS[a.at].zone];if(p)p.mor=Math.max(0,p.mor-a.men*.04);
  if(!a.guestW){a.guestW=1;logMsg(`${a.n}调出本镇，为客兵，另支行粮`,'dim');}}else a.guestW=0;}
function depthMonth(){laterMonth();arrearsWarn();plotsMonth();inspireMonth();guestMonth();if(typeof occMonth==='function')occMonth();}
function depthMigrate(){G.later=G.later||[];G.plots=G.plots||[];G.chron=G.chron||[];
  for(const z in G.prov)if(G.prov[z].unrest==null)G.prov[z].unrest=0;
  if(G.turn&&G.apF==null){G.apF=0;G.apM=0;}
  for(const a of G.armies)if(a.side===1&&!a.home){const S=START_ARMIES.find(x=>x.n===a.n);a.home=S?CELLS[CID[S.at]].zone:CELLS[a.at].zone;}}
