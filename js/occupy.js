/* ---------- 新附之地：打下来不等于守得住 ----------
   开局时不属大明的地方（辽东、海西、漠南、朝鲜……），攻克之后要花银子、留兵镇抚，
   有兵有饷满两季（180 日）才算安定。没兵驻守就会复叛，拖欠饷银则镇抚停滞。 */
const OCC_DAYS=180;
const occSeat=i=>i===CID['盛京']||i===CID['赫图阿拉']||CELLS[i].type==='capital';
function occNeed(i){return occSeat(i)?1.5:CELLS[i].type==='outpost'?.8:.5;}          // 须留驻兵力（万）
function occCost(i){return occSeat(i)?3:CELLS[i].type==='outpost'?1.5:1;}            // 每月银两（万）
function occStart(i,prev){
  if(CELLS[i].owner0===1)return;            // 本朝旧土收复，不算
  const s=G.cs[i];s.occ={prev:prev??CELLS[i].owner0,done:0,since:G.day};
}
function occGarrison(i){return G.armies.filter(a=>a.side===1&&a.at===i&&a.rout<=0).reduce((t,a)=>t+a.men,0);}
function occCells(){const L=[];for(let i=0;i<G.cs.length;i++)if(G.cs[i].occ&&G.cs[i].o===1)L.push(i);return L;}
function occLedger(L){const c=occCells().reduce((t,i)=>t+occCost(i),0);if(c>0)L.out['绥靖新附']=c;}
function occMonth(){
  const short=[],broke=[];
  for(const i of occCells()){const s=G.cs[i],O=s.occ,g=occGarrison(i),need=occNeed(i),n=CELLS[i].name;
    if(g>=need&&G.tre>=0){O.done+=30;O.warn=0;
      if(O.done>=OCC_DAYS){s.occ=null;G.auth=Math.min(100,G.auth+1);logMsg(`${n}士民渐安，设官编户，已为大明之土`,'good');}}
    else{
      if(!O.warn){O.warn=1;(g<need?short:broke).push(n);}
      if(G.day-O.since<30)continue;                       // 刚打下来，兵威尚在，头一个月不会就反
      const p=g>=need?.04:g>=need/2?.12:.3;
      if(rnd()<p)occRevolt(i);}
  }
  if(short.length)logMsg(`${short.slice(0,4).join('、')}${short.length>4?`等 ${short.length} 处`:''}新附，驻兵不足，恐生变乱`,'bad');
  if(broke.length)logMsg(`${broke.join('、')}镇抚之费不继，人心浮动`,'bad');
}
function occRevolt(i){
  const s=G.cs[i],O=s.occ,n=CELLS[i].name,prev=O?O.prev:2;s.occ=null;
  const back=prev===2&&!G.flags.jinDead?2:prev===4&&G.dip&&G.dip.cha.alive?4:prev===5&&G.dip&&!G.dip.kor.fallen?5:3;
  s.o=back;s.gar=.4;s.siege=null;
  if(back===3){const b=spawnRebel(i,.6+rnd()*.6,null);b.n=b.lead=n+'叛民';}
  logMsg(`${n}士民复叛，${back===3?'聚众据城':'开门迎'+(back===2?G.jin.name:SIDE[back].n)}`,'bad');toast(`${n}复叛`);
}
function occTag(i){const O=G.cs[i].occ;return O?`绥靖 ${Math.round(O.done/OCC_DAYS*100)}%`:'';}
