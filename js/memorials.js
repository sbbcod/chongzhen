'use strict';
/* =========================================================
   崇祯 · 奏疏：随机朝政事件 + 年终奏报
   不是史事年表，而是十七年里天天会落到御案上的麻烦。
   每条：w 权重、cond 条件、cd 冷却（日）、who 进言者
   ========================================================= */
const provOf=z=>G.prov[z];
const mingProvs=()=>MING_Z.filter(z=>G.prov[z]&&G.cs.some((s,i)=>s.o===1&&CELLS[i].zone===z));
const worstProv=(k,dir=1)=>mingProvs().sort((a,b)=>(G.prov[a][k]-G.prov[b][k])*dir)[0];
const allMor=d=>{for(const z in G.prov)G.prov[z].mor+=d;};
// 奏疏可把一项改革送上御案（改革页三选一中）
function offerReform(id){const r=REF[id];if(!r||!reformAvail(r))return false;const o=G.ref.offer[r.t];if(!o.includes(id))o[0]=id;toast(`「${r.n}」已列入改革待议`);return true;}
const mingArmies=()=>G.armies.filter(a=>a.side===1&&!a.navy);

const MEMO={
  kuangshui:{w:3,cd:900,who:'@dongchang',kick:'司礼监',title:'请开矿税',
    text:()=>`司礼监进言：万历年间遣太监四出开矿榷税，岁入内帑百万。如今国用匮乏，何不重开？<br>外廷听说了，已经有人在写奏疏骂了。`,
    opts:()=>[
      {t:'准奏 · 遣税监出京',d:'内帑 +80 · 宦官好感 +10 · 东林好感 −12 · 三省民心 −5',
        fx(){G.privy+=80;facShift('hg',10);facShift('dl',-12);for(const z of mingProvs().sort(()=>rnd()-.5).slice(0,3))G.prov[z].mor-=5;}},
      {t:'祖宗之弊 · 不可再开',d:'宦官好感 −6 · 东林好感 +5',fx(){facShift('hg',-6);facShift('dl',5);}},
    ]},
  zonglu:{w:3,cd:720,who:'@rites',kick:'礼部',title:'宗藩请禄',
    text:()=>`天下宗室已逾二十万口，禄米欠发多年。各地王府交章请禄，有郡王衣食无着，竟上街乞讨；也有亲王坐拥良田万顷，仍喊穷。`,
    opts:()=>[
      {t:'如数补发',d:'太仓 −30 · 勋戚好感 +10',fx(){G.tre-=30;facShift('xq',10);}},
      {t:'是该动一动宗禄了',d:'「削减宗禄」列入改革待议 · 勋戚好感 −6',mod:'改变历史：明末宗禄占天下钱粮近半，始终无人敢动',fx(){offerReform('zonglu');facShift('xq',-6);}},
      {t:'下部议处',d:'勋戚好感 −4',fx(){facShift('xq',-4);}},
    ]},
  omen:{w:3,cd:540,who:'@rites',kick:'钦天监',title:'天象示警',
    text:()=>`${pick(['彗星见于西北，长数丈，光芒扫过紫微垣。','京师地震，宫墙裂数处，太庙鸱吻坠地。','日中有黑子，连日不散。','雨土蔽天，昼晦如夜。'])}<br>钦天监奏：「天象示警，主人君失德。」言官们在等你表态。`,
    opts:()=>[
      {t:'下罪己诏',d:'皇威 −5 · 天下民心 +3',fx(){G.auth-=5;allMor(3);}},
      {t:'避殿减膳 · 修省三日',d:'精力 −6 · 东林好感 +5',fx(){G.energy-=6;facShift('dl',5);}},
      {t:'天象而已 · 与朕何干',d:'皇威 +2 · 东林好感 −8',mod:'现代知识：彗星有轨道，不是天谴',fx(){G.auth+=2;facShift('dl',-8);}},
    ]},
  kangliang:{w:3,cd:600,who:'@hu',kick:'户部',title:'江南抗粮',cond:()=>G.prov['南直隶']&&G.prov['浙江'],
    text:()=>`户部奏：苏松常镇诸府，士绅拖欠钱粮，积年不完。他们有功名在身，地方官不敢追，一追，京里就有人说话。<br>欠的，足有百万两。`,
    opts:()=>[
      {t:'严旨追比',d:'太仓 +40 · 东林好感 −12 · 南直隶民心 −3',fx(){G.tre+=40;facShift('dl',-12);G.prov['南直隶'].mor-=3;}},
      {t:'遣缇骑锁拿为首者',d:'太仓 +70 · 东林好感 −25 · 宦官好感 +6 · 猜忌 +4',fx(){G.tre+=70;facShift('dl',-25);facShift('hg',6);G.susp+=4;}},
      {t:'宽限一年',d:'东林好感 +6',fx(){facShift('dl',6);}},
    ]},
  hegong:{w:3,cd:540,who:'@gong',kick:'工部',title:'黄河决口',cond:()=>mingProvs().some(z=>['河南','南直隶','山东'].includes(z)),
    text:c=>{const L=mingProvs().filter(z=>['河南','南直隶','山东'].includes(z));if(!L.includes(c.z))c.z=pick(L);/* 同一道奏疏前后说的是同一省 */return`${c.z}急报：黄河决口，淹没州县十数，漂没田庐无算。河道总督请拨银堵口，否则秋粮无望。`;},
    opts:c=>[
      {t:'拨银堵口',d:`太仓 −35 · ${c.z}存粮 +12、民心 +4`,fx(){G.tre-=35;G.prov[c.z].grain+=12;G.prov[c.z].mor+=4;}},
      {t:'令地方自筹',d:`${c.z}存粮 −18、民心 −6、吏治 −3`,fx(){const p=G.prov[c.z];p.grain-=18;p.mor-=6;p.gov-=3;}},
    ]},
  yanshang:{w:2,cd:800,who:'@hu',kick:'两淮',title:'盐商捐输',
    text:()=>`两淮盐商愿「报效」白银六十万两，只求朝廷预支五年盐引。<br>户部算了算：钱是现在到手，可往后五年的盐课，就少了一大截。`,
    opts:()=>[
      {t:'收下',d:'太仓 +60 · 此后两年每月 −1.5（盐课短少）',fx(){G.tre+=60;G.flags.yanDebt=G.day+720;}},
      {t:'不收',d:'',fx(){}},
    ]},
  chuanjiao:{w:2,cd:900,who:'徐光启',kick:'礼部',title:'西士请留',cond:()=>G.y>=1629,
    text:()=>`西洋传教士请求在京建堂居住。他们说，可以帮朝廷修历、铸炮、测绘地图。<br>礼部有人反对：「夷人入京，窥我虚实。」`,
    opts:()=>[
      {t:'准其居京 · 入历局',d:'汤若望可用 · 若在铸红夷大炮，进度 +25% · 东林好感 −4',
        fx(){const t=ch('汤若望');if(t&&t.st==='unborn')t.st='idle';const r=G.ref.act.mil;if(r&&r.id==='hongyi')r.prog+=25;facShift('dl',-4);}},
      {t:'遣回澳门',d:'东林好感 +3',fx(){facShift('dl',3);}},
    ]},
  fushi:{w:2,cd:540,who:'@shoufu',kick:'午门外',title:'诸生伏阙',
    text:()=>`太学诸生数百人跪于午门外，上书言事：痛陈加派之苦、阉党余孽、边事糜烂。<br>他们说，不见到皇上，就不起来。`,
    opts:()=>[
      {t:'召见诸生',d:'精力 −6 · 东林好感 +8 · 皇威 −2',fx(){G.energy-=6;facShift('dl',8);G.auth-=2;}},
      {t:'令锦衣卫驱散',d:'皇威 +2 · 东林好感 −10',fx(){G.auth+=2;facShift('dl',-10);}},
      {t:'留中不发',d:'东林好感 −3',fx(){facShift('dl',-3);}},
    ]},
  kong:{w:2,cd:900,who:'@bing',kick:'兵部',title:'京营空额',
    text:()=>`兵部密奏：京营名册上十万人，实在操练的不到三成。其余的，是勋贵家里的仆役、轿夫，甚至死人——饷银照领不误。`,
    opts:()=>[
      {t:'清查空额',d:'太仓 +30 · 勋戚好感 −15 · 皇威 +3',fx(){G.tre+=30;facShift('xq',-15);G.auth+=3;}},
      {t:'睁一眼闭一眼',d:'勋戚好感 +4',fx(){facShift('xq',4);}},
    ]},
  jihuang:{w:4,cd:300,who:'@hu',kick:'急报',title:'人相食',cond:()=>mingProvs().some(z=>G.prov[z].grain<25),
    text:c=>{c.z=worstProv('grain');return`${c.z}巡抚奏：连年饥荒，树皮草根食尽，民间易子而食。饥民成群，聚于城外，日夜哭号。<br>再不救，就要从饥民变成流寇了。`;},
    opts:c=>[
      {t:'发太仓银赈济',d:`太仓 −25 · ${c.z}存粮 +25、民心 +6`,fx(){G.tre-=25;G.prov[c.z].grain+=25;G.prov[c.z].mor+=6;G.stats.relief++;}},
      {t:'发内帑',d:`内帑 −30 · ${c.z}存粮 +25、民心 +10 · 皇威 +2`,fx(){G.privy-=30;G.prov[c.z].grain+=25;G.prov[c.z].mor+=10;G.auth+=2;}},
      {t:'令地方开仓',d:`${c.z}存粮 +8 · 吏治差则无效`,fx(){const p=G.prov[c.z];p.grain+=p.gov>45?12:3;}},
    ]},
  qingxiang:{w:2,cd:600,who:'@shoufu',kick:'内阁',title:'百官请上尊号',cond:()=>G.stats.won>=2,
    text:()=>`捷报频传，有大臣上疏，请为皇上加上尊号，并在各地立碑颂德。<br>你想起魏忠贤的生祠。`,
    opts:()=>[
      {t:'欣然受之',d:'皇威 +4 · 阉党好感 +6 · 东林好感 −6 · 太仓 −10',fx(){G.auth+=4;facShift('yd',6);facShift('dl',-6);G.tre-=10;}},
      {t:'严词拒绝',d:'东林好感 +6 · 实务好感 +4',fx(){facShift('dl',6);facShift('wd',4);}},
    ]},
  xize:{w:2,cd:720,who:'@dongchang',kick:'东厂',title:'捕获细作',cond:()=>hostile(1,2),
    text:()=>`东厂在京师外城捕获${G.jin.name}细作三人，身上搜出密信，写着朝中某官的名字。<br>那人矢口否认。`,
    opts:()=>[
      {t:'斩细作 · 不问朝臣',d:'皇威 +2',fx(){G.auth+=2;}},
      {t:'将计就计 · 反用其间',d:'五成可能：后金战力 −5% · 不成则无事 · 精力 −4',mod:'以其人之道',fx(){G.energy-=4;if(rnd()<.5){G.jin.mult=Math.max(1,G.jin.mult-.05);logMsg('反间得手，虏中互相猜疑','good');toast('反间得手');}else logMsg('细作看破，反间未成','dim');}},
      {t:'穷追朝中内应',d:'猜忌 +6 · 随机一位大臣下狱 · 皇威 +3',fx(){G.susp+=6;G.auth+=3;const c=pick(G.chars.filter(c=>c.off&&c.kind!=='宦'));if(c){appoint(c.off,null,true);c.st='jail';logMsg(`${c.n}以通虏嫌疑下狱`,'bad');}}},
    ]},
  sizhu:{w:2,cd:900,who:'@hu',kick:'户部',title:'私钱泛滥',
    text:()=>`民间私铸成风，铜少铅多，一文不值一文。米价一日三涨，市井怨声载道。<br>户部有两个办法：严禁私铸，或者——朝廷自己多铸一些。`,
    opts:()=>[
      {t:'严禁私铸',d:'太仓 −10 · 各省吏治 +1',fx(){G.tre-=10;for(const z in G.prov)G.prov[z].gov+=1;}},
      {t:'朝廷铸大钱',d:'太仓 +45 · 天下民心 −3',mod:'现代知识：通胀是一种税',fx(){G.tre+=45;allMor(-3);}},
    ]},
  bianjiang:{w:3,cd:360,who:null,kick:'军前',title:'边将请饷',cond:()=>mingArmies().some(a=>a.lead!=null&&a.men>=3),
    text:c=>{const a=pick(mingArmies().filter(a=>a.lead!=null&&a.men>=3));c.a=a.id;const l=chById(a.lead);
      return`${l.n}自${CELLS[a.at].name}上疏：「士卒冬无棉衣，器械朽坏，臣捐俸亦不能支。乞发银${Math.round(a.men*3)}万两，以安军心。」`;},
    opts:c=>{const a=army(c.a),l=a&&chById(a.lead);if(!a||!l)return[{t:'知道了',d:'',fx(){}}];const n=Math.round(a.men*3);return[
      {t:`发银 ${n} 万两`,d:`太仓 −${n} · ${a.n}士气 +15 · ${l.n}忠诚 +6`,fx(){G.tre-=n;a.mor=Math.min(100,a.mor+15);l.loy+=6;}},
      {t:'发一半',d:`太仓 −${Math.round(n/2)} · 士气 +5`,fx(){G.tre-=Math.round(n/2);a.mor=Math.min(100,a.mor+5);}},
      {t:'令其自筹',d:`${l.n}忠诚 −6 · 士气 −5`,fx(){l.loy-=6;a.mor=Math.max(5,a.mor-5);}},
    ];}},
  qishi:{w:2,cd:900,who:'@gong',kick:'通政司',title:'布衣献策',
    text:()=>{const k=pick(['新式水车，可引水上山','耐旱番薯，一亩可收数千斤','改良火铳，十发不炸膛','以海船运粮北上，免漕河之费']);
      G.cur_qs=k;return`有布衣自称通晓格物，上书献策：「${k}。」<br>朝中有人说是奇才，有人说是骗子。试一试，要花钱。`;},
    opts:()=>{const k=G.cur_qs||'';return[
      {t:'拨银一试',d:'太仓 −12 · 六成可能大有所获',fx(){G.tre-=12;if(rnd()<.6){
        if(/番薯/.test(k)){for(const z of mingProvs().slice(0,4))G.prov[z].grain+=8;offerReform('fanshu');logMsg('番薯试种得收，可推行天下','good');}
        else if(/水车/.test(k)){for(const z of mingProvs().slice(0,4))G.prov[z].grain+=8;logMsg('水车见效，数省粮产大增','good');}
        else if(/火铳/.test(k)){for(const a of mingArmies())a.mor=Math.min(100,a.mor+5);G.jin.mult=Math.max(1,G.jin.mult-.03);logMsg('新铳试成，颁行诸镇','good');}
        else{G.tre+=30;logMsg('海运试行，省漕费三十万','good');}toast('献策见效');}
        else logMsg('所献之策徒费钱粮，一无所成','dim');}},
      {t:'一笑置之',d:'',fx(){}},
    ];}},
  mengshan:{w:1,cd:2000,who:'帝',kick:'深夜',title:'梦',cond:()=>G.y>=1633,
    text:()=>`你梦见自己披发覆面，站在一棵歪脖子槐树下。远处城门大开，有人在喊「闯王来了」。<br>你惊醒时，衣衫湿透。窗外，王承恩在问是否传太医。`,
    opts:()=>[
      {t:'传太医',d:'健康 +5 · 精力 −3',fx(){G.health+=5;G.energy-=3;}},
      {t:'披衣起来批奏章',d:'精力 +8 · 健康 −4',fx(){G.energy+=8;G.health-=4;}},
    ]},
  haijin:{w:2,cd:1200,who:'@hu',kick:'户部',title:'议开海禁',cond:()=>G.y>=1629&&reformAvail(REF.kaihai)&&!G.ref.offer.fin.includes('kaihai'),
    text:()=>`福建巡抚奏：沿海百姓无以为生，多半下海为寇。与其禁之，不如开之，设市舶司抽税，寇亦可化为商。<br>朝中有人说：祖制片板不许下海。`,
    opts:()=>[
      {t:'交户部议行',d:'「开海通商」列入改革待议 · 海寇暂缓来犯',mod:'改变历史：隆庆开关后，明朝始终没有真正放开海禁',fx(){offerReform('kaihai');if(G.dip)G.dip.sea.next+=180;}},
      {t:'祖制不可违',d:'',fx(){}},
    ]},
};
Object.assign(EV,MEMO);
EV.yearEnd={kick:'户部 · 年终奏报',title:'',who:'@hu',
  text:c=>{const s=c.s,p=c.p;EV.yearEnd.title=`${yearName(c.y)} · 岁末`;
    const row=(n,a,b,u='',neg=false)=>{const d=b-a,good=neg?d<0:d>0,cls=Math.abs(d)<.05?'':good?'g':'r';
      return`<tr><td>${n}</td><td>${fmtW(a)}${u}</td><td>→</td><td><b>${fmtW(b)}${u}</b></td><td class="${cls}">${Math.abs(d)<.05?'—':(d>0?'+':'−')+fmtW(Math.abs(d))}</td></tr>`;};
    const verdict=s.own<p.own-2||s.kou>p.kou*1.5+5?'今岁多事，山河又失。':s.tre>p.tre&&s.mor>=p.mor?'今岁小康，府库渐丰。':s.won>p.won?'今岁兵事有功。':'今岁平平，未有大失。';
    return`<table class="ye">${row('太仓（万两）',p.tre,s.tre)}${row('内帑（万两）',p.privy,s.privy)}${row('皇威',p.auth,s.auth)}${row('天下民心',p.mor,s.mor)}
      ${row('大明府镇',p.own,s.own)}${row('流寇（万）',p.kou,s.kou,'',true)}${row('后金兵力（万）',p.jin,s.jin,'',true)}</table>
      <p class="ye-v">本年战事：胜 <b>${s.won-p.won}</b> · 败 <b>${s.lost-p.lost}</b>　·　${verdict}</p>`;},
  opts:()=>[{t:'朕知道了',d:'',fx(){}}]};

function yearSnap(){
  const mor=Object.values(G.prov);
  return{tre:G.tre,privy:G.privy,auth:G.auth,mor:mor.reduce((s,p)=>s+p.mor,0)/mor.length,own:G.cs.filter(s=>s.o===1).length,
    kou:G.armies.filter(a=>a.side===3).reduce((s,a)=>s+a.men,0),jin:G.armies.filter(a=>a.side===2).reduce((s,a)=>s+a.men,0)+(G.jin.pool||0),
    won:G.stats.won,lost:G.stats.lost};
}
// 每月一次（checkEvents 之后）
function memoTick(){
  if(!G.memo)G.memo={last:G.day,used:{},snap:yearSnap()};
  const M=G.memo;
  if(G.pol.jiao||G.pol.lian)G.flags.levied=1;
  if(G.m===1){const s=yearSnap();if(M.snap&&G.y>1628)queueEvent('yearEnd',{y:G.y-1,s,p:M.snap});M.snap=s;}
  if(G.queue.length||G.day-M.last<60||rnd()>.42)return;
  const pool=Object.entries(MEMO).filter(([id,E])=>(!E.cond||E.cond())&&G.day-(M.used[id]??-9999)>=E.cd);
  if(!pool.length)return;
  let r=rnd()*pool.reduce((s,[,E])=>s+E.w,0),id=pool[0][0];
  for(const[k,E]of pool){r-=E.w;if(r<=0){id=k;break;}}
  M.used[id]=G.day;M.last=G.day;queueEvent(id);
}
function memoLedger(L){
  if(G.flags.yanDebt&&G.day<G.flags.yanDebt)L.out['盐课短少']=1.5;
}
