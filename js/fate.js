'use strict';
/* =========================================================
   崇祯 · 国运：难度、南迁、弃宁远
   ========================================================= */
const DIFFS={
  easy:  {n:'宽 仁',sub:'太仓、内帑更足 · 天灾、民变更轻 · 八旗稍弱',tre:150,privy:150,jin:.85,dis:.75,reb:.75},
  normal:{n:'史 实',sub:'照史书原样：国库空虚，关外虎视，陕西赤地千里',tre:0,privy:0,jin:1,dis:1,reb:1},
  hard:  {n:'天 亡',sub:'国库更空 · 天灾、民变更重 · 八旗更强',tre:-50,privy:-200,jin:1.15,dis:1.25,reb:1.3},
};
const dmul=k=>((typeof G!=='undefined'&&G&&DIFFS[G.diff])||DIFFS.normal)[k];
function diffApply(){const D=DIFFS[G.diff]||DIFFS.normal;G.tre+=D.tre;G.privy+=D.privy;G.jin.mult*=D.jin;}

/* ---------- 南迁 ---------- */
const canSouth=()=>!G.flags.south&&G.cs[CID['南京']].o===1&&G.cs[CID['京师']].o===1;
function nanqian(){
  if(!canSouth())return;
  G.flags.south=1;G.flags.southDay=G.day;KINGS=CID['南京'];G.flags.capital=KINGS;
  G.auth=Math.max(0,G.auth-15);facShift('dl',-15);facShift('xq',-10);facShift('wd',-5);
  for(const z of['北直隶','山东','山西'])if(G.prov[z])G.prov[z].mor=Math.max(0,G.prov[z].mor-15);
  const bj=G.cs[CID['京师']];bj.gar=Math.max(.5,bj.gar*.5);
  G.cs[KINGS].fort+=3;G.cs[KINGS].gar+=1;
  const jy=G.armies.find(a=>a.side===1&&a.n==='京营');if(jy)orderMove(jy,KINGS,{k:'move',t:KINGS});
  logMsg('车驾南巡，移跸南京。北京留太子监国','ming');toast('迁都南京');
}
function fateLoad(){KINGS=G.flags&&G.flags.capital!=null?G.flags.capital:G.flags&&G.flags.south?CID['南京']:CID['京师'];}

/* ---------- 出奔 · 迁都 ---------- */
// 都城失守不一定就是亡国：只要还有一座没被围的大城，天子就能出奔，另立行在
const FLEE_TO=['南京','杭州','武昌','西安','成都','南昌','长沙','福州','广州','太原','济南','开封','桂林','贵阳'];
function fleeTarget(from){for(const n of FLEE_TO){const i=CID[n];if(i==null||i===from)continue;const s=G.cs[i];
  if(s.o!==1||(s.siege&&s.siege.side!==1)||G.armies.some(a=>a.at===i&&hostile(1,a.side)&&a.rout<=0))continue;return i;}return null;}
function moveCapital(to,how){            // how：flee 城破出奔 · move 城未破先行移跸
  const from=KINGS,fromN=CELLS[from].name,n=CELLS[to].name;
  KINGS=to;G.flags.capital=to;if(n==='南京'){G.flags.south=1;G.flags.southDay=G.flags.southDay||G.day;}
  if(how==='flee'){G.flags.fled=(G.flags.fled||0)+1;G.flags.fledY=G.y;G.auth=Math.max(0,G.auth-15);G.health=Math.max(1,G.health-10);
    G.privy=Math.round(G.privy*.6);for(const f in G.fac)facShift(f,-8);
    logMsg(`${fromN}城破！车驾从间道出奔，辗转至${n}，以${n}为行在`,'bad');toast(`出奔${n}`);queueEvent('fled',{from,to});
    // 北京一失，关外之敌必乘虚南下（史载顺治二年多铎下江南）
    if(!G.flags.jinDead&&G.jin){G.jin.pool+=4;G.flags.jinSouth=G.day+120;}}
  else{G.auth=Math.max(0,G.auth-15);facShift('dl',-12);facShift('xq',-8);
    const bj=G.cs[from];bj.gar=Math.max(.5,bj.gar*.5);logMsg(`围城之中，车驾出${fromN}，移跸${n}`,'ming');toast(`迁都${n}`);}
  G.cs[to].fort+=2;G.cs[to].gar+=1;
  G.ledger=computeLedger();
}

RED.push({k:'nanqian',n:'议南迁',cost:10,once:1,
  can:()=>canSouth()&&(G.y>=1640||G.armies.some(a=>hostile(1,a.side)&&stepsBetween(a.at,CID['京师'],4)<=2)),
  d:()=>`移跸南京，以江南为根本 · 京师不再是死地（陷落不即亡国），但南京一失便是终局 · 皇威 −15 · 北方三省民心 −15 · 东林好感 −15 · 勋戚好感 −10 · 京营随驾南下`,
  fx(){nanqian();},
  note:'史载：甲申正月李明睿密请南迁，帝意动，而阁臣无一人敢附和。帝曰：「国君死社稷，朕将何往？」'});

Object.assign(EV,{
  fled:{kick:'天子蒙尘',title:'出奔',
    text:c=>`${CELLS[c.from].name}城破之夜，几个老太监和锦衣卫护着你，从城墙缺口缒城而出，一路昼伏夜行，到了${CELLS[c.to].name}。<br>宫中的内帑丢了大半，百官死的死、降的降。这里就是行在了。守住这里两年，大明才算真的活了下来。`,
    opts:()=>[{t:'整顿行在，收拾人心',d:'皇威 −15 · 健康 −10 · 内帑丢失四成 · 各派好感 −8（已生效）',fx(){}}]},
  nanqianYi:{kick:'崇祯十七年 · 文华殿',title:'南迁之议',who:'@shoufu',cond:()=>canSouth()&&G.flags.shun,
    text:()=>`大顺军已渡黄河。左中允李明睿深夜入对：「京师已成孤注，请陛下移跸南京，以图恢复。」<br>你问内阁，阁臣们低头不语——谁先开口，谁就要担「弃宗庙」的罪名。`,
    fore:'史载：帝欲南迁而羞于自言，待群臣力请；群臣反请太子南下，帝怒而罢。三月京师陷。',
    opts:()=>[
      {t:'国君死社稷 · 坚守京师',d:'皇威 +5',note:'史载如此',fx(){G.auth+=5;}},
      {t:'朕意已决 · 移跸南京',d:'京师失守不再亡国 · 皇威 −15 · 北方民心 −15 · 东林好感 −15',mod:'改变历史：南京尚有半壁江山与十万兵',fx(){nanqian();}},
    ]},
  qiningyuan:{kick:'崇祯十七年 · 宁远',title:'弃宁远',who:'@bing',cond:()=>G.flags.shun&&!!findArmy('关宁军')&&findArmy('关宁军').at!==KINGS,
    text:()=>{const a=findArmy('关宁军');return`李自成东来，京畿空虚。兵部议：弃宁远，调${a?leaderName(a):'吴三桂'}所部关宁铁骑${a?menStr(a.men):''}入卫。<br>可宁远一弃，关外四百里土地、数十万军民，就都留给${G.jin.name}了。`;},
    fore:'史载：三月初诏弃宁远，吴三桂率军民入关，日行仅数十里。至丰润，京师已陷。',
    opts:()=>{const a=findArmy('关宁军');return[
      {t:'弃宁远 · 星夜入卫',d:'关宁军火速赶往京师 · 宁远、锦州守备大减 · 皇威 −4',note:'史载如此',fx(){if(a)orderMove(a,KINGS,{k:'move',t:KINGS});for(const n of['宁远','锦州'])G.cs[CID[n]].gar*=.3;G.auth-=4;logMsg('诏弃宁远，关宁军入卫','ming');}},
      {t:'宁远不可弃',d:'关宁军留守关外',fx(){}},
    ];}},
});
HISTORY.push({id:'nanqianYi',y:1644,m:2,wait:3},{id:'qiningyuan',y:1644,m:3,wait:3});
// 南迁后，告急/被围的标题跟着都城走
Object.defineProperty(EV.capitalAlarm,'title',{get:()=>CELLS[KINGS].name+'告急'});
Object.defineProperty(EV.capitalSiege,'title',{get:()=>CELLS[KINGS].name+'被围'});
// 南迁之后北京失守：虏寇乘势南下
function northLost(side){
  G.flags.northLost=G.day;G.jin.mult+=.2;G.jin.pool+=4;
  const big=G.armies.filter(a=>a.side===3).sort((a,b)=>b.men-a.men)[0];
  if(big){big.raid={target:KINGS,until:G.day+420};big.mis={k:'raid'};big.men*=.8;}   // 主力南下，留部分守北京
  for(const z in G.prov)if(z!=='南直隶'&&z!=='浙江')G.prov[z].mor=Math.max(0,G.prov[z].mor-6);
  logMsg(`${side===2?G.jin.name+'入主北京':'闯军据北京'}，挥师南下，兵锋直指南京`,'bad');
}
