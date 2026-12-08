'use strict';
/* =========================================================
   崇祯 · 圣旨：对人（召对、赏赐、廷杖、下狱、抄家、处斩、赐剑）
                对天下（罪己、输饷、捐俸、查抄晋商、税监、议和、大赦）
   每道旨意立刻见效，代价随后到来。
   ========================================================= */
function initWealth(c){
  if(c.wealth0)return c.wealth0;
  let w={宦:25,将:12,女将:6,洋:1,戚:60}[c.kind]??8;
  if(c.traits.includes('贪墨'))w*=4;
  if(c.traits.includes('权阉'))w+=120;
  if(c.traits.includes('清廉'))w=1+rnd()*2;
  return Math.round(w*(.7+rnd()*.6));
}
const usable=c=>c&&!['dead','unborn','defected'].includes(c.st);
const officials=()=>G.chars.filter(c=>c.off&&c.st!=='dead');
function chill(n){for(const c of officials())c.loy=clamp(c.loy-n,0,100);}   // 兔死狐悲
function giveSword(c){c.sword=1;c.loy=Math.min(100,c.loy+10);G.auth=Math.max(0,G.auth-2);
  const a=army(c.army);if(a)a.disobey=false;logMsg(`赐${c.n}尚方宝剑，许其便宜行事`,'ming');}
const guilty=c=>c.traits.includes('贪墨')||c.traits.includes('权阉');
const upright=c=>c.traits.includes('清廉')||c.traits.includes('忠烈');
const knowWealth=()=>G.off.dongchang!=null;
function wealthText(c){
  if(!knowWealth())return'家资不详（东厂提督空缺）';
  const err=Math.max(.05,.5-os('dongchang')*.05),seen=c.wealth*(1+(((c.id*37)%11)/10-.5)*err*2);
  return`东厂密报：家资约 ${Math.max(1,Math.round(seen))} 万两`;
}
const PED=[
  {k:'zhaodui',n:'召对',cost:3,can:c=>c.st!=='jail',
    d:c=>`当面问对 · 忠诚 +6 · 一年内能看清其真实忠诚`,
    fx(c){c.loy=Math.min(100,c.loy+6);c.seen=G.day;logMsg(`召${c.n}平台奏对`,'ming');}},
  {k:'shang',n:'赏赐',cost:1,can:c=>c.st!=='jail',
    d:c=>`内帑 −15 · 忠诚 +15 · ${FACTIONS[c.f].n}好感 +3`,
    fx(c){if(G.privy<15){toast('内帑不足');return false;}G.privy-=15;c.loy=Math.min(100,c.loy+15);facShift(c.f,3);logMsg(`赐${c.n}蟒衣、白金`,'ming');}},
  {k:'sword',n:'赐尚方宝剑',cost:3,can:c=>!c.sword&&c.st!=='jail'&&(c.army!=null||(c.off&&OFF[c.off].g==='督抚')),
    d:c=>`可便宜行事：不再请缓、不再逗留，所领之军战力 +10% · 忠诚 +10 · 皇威 −2（权柄下移）`,fx(c){giveSword(c);}},
  {k:'unsword',n:'收回尚方宝剑',cost:2,can:c=>c.sword,d:c=>`忠诚 −8`,fx(c){c.sword=0;c.loy-=8;logMsg(`收回${c.n}尚方宝剑`,'ming');}},
  {k:'retire',n:'令其致仕',cost:2,can:c=>(c.off||c.army!=null)&&c.st!=='jail',
    d:c=>`去职归里 · ${FACTIONS[c.f].n}好感 −4`,
    fx(c){if(c.off)appoint(c.off,null,true);if(c.army!=null){const a=army(c.army);if(a)assignLeader(a,null);}c.st='retired';facShift(c.f,-4);logMsg(`${c.n}致仕归里`,'ming');}},
  {k:'tingzhang',n:'廷杖',cost:2,can:c=>c.st!=='jail'&&c.kind!=='洋',
    d:c=>`午门外杖责 · 皇威 +2 · 忠诚 −20 · ${FACTIONS[c.f].n}好感 −8 · 东林（清议）好感 −4${G.y-c.born>58?' · 年老体衰，恐毙于杖下':''}`,
    fx(c){G.auth+=2;c.loy-=20;facShift(c.f,-8);facShift('dl',-4);
      if(G.y-c.born>58&&rnd()<.35){killChar(c,'毙于杖下');G.auth-=3;facShift(c.f,-10);toast(`${c.n} 毙于杖下`);}
      else logMsg(`廷杖${c.n}八十`,'ming');}},
  {k:'jail',n:'下诏狱',cost:3,can:c=>c.st!=='jail'&&c.kind!=='洋',
    d:c=>`去职下狱 · ${FACTIONS[c.f].n}好感 −10 · 百官忠诚 −2 · 皇威 ${guilty(c)?'+3':upright(c)?'−4':'±0'}`,
    fx(c){if(c.off)appoint(c.off,null,true);if(c.army!=null){const a=army(c.army);if(a){assignLeader(a,null);a.mor-=15;}}
      c.st='jail';c.sword=0;facShift(c.f,-10);chill(2);G.auth+=guilty(c)?3:upright(c)?-4:0;logMsg(`${c.n}下诏狱`,'ming');}},
  {k:'chao',n:'抄家',cost:4,can:c=>c.kind!=='洋'&&c.wealth>0,
    d:c=>`籍没家产入太仓（按政令到位率 ${Math.round(execRate()*100)}% 实收）· 本人下狱 · ${FACTIONS[c.f].n}好感 −15 · 百官忠诚 −4 · 猜忌 +3 · 皇威 ${guilty(c)?'+5':upright(c)?'−6 · 士林寒心':'+1'}<br><span class="m">${wealthText(c)}</span>`,
    fx(c){const got=Math.round(c.wealth*execRate());G.tre+=got;c.wealth=0;
      if(c.off)appoint(c.off,null,true);if(c.army!=null){const a=army(c.army);if(a){assignLeader(a,null);a.mor-=20;}}
      if(c.st!=='dead')c.st='jail';c.sword=0;facShift(c.f,-15);chill(4);G.susp+=3;
      if(guilty(c))G.auth+=5;else if(upright(c)){G.auth-=6;facShift('dl',-8);}else G.auth+=1;
      logMsg(`抄${c.n}家，籍没 ${got} 万两`,got>40?'good':'ming');toast(`抄没 ${got} 万两`);}},
  {k:'kill',n:'处斩',cost:4,can:c=>c.kind!=='洋',
    d:c=>`斩于西市 · ${FACTIONS[c.f].n}好感 −20 · 百官忠诚 −6 · 皇威 ${guilty(c)?'+4':upright(c)?'−8 · 士林寒心':'+1'}${c.army!=null?' · 所领之军士气 −25':''}`,
    fx(c){if(c.army!=null){const a=army(c.army);if(a)a.mor-=25;}
      facShift(c.f,-20);chill(6);if(guilty(c))G.auth+=4;else if(upright(c)){G.auth-=8;facShift('dl',-10);}else G.auth+=1;
      G.susp=Math.max(0,G.susp-4);killChar(c,'弃市');toast(`${c.n} 伏诛`);}},
  {k:'free',n:'赦出',cost:3,can:c=>c.st==='jail',d:c=>`出狱听用 · 忠诚至少 40 · ${FACTIONS[c.f].n}好感 +6`,
    fx(c){c.st='idle';c.loy=Math.max(c.loy,40);facShift(c.f,6);logMsg(`赦${c.n}出狱`,'ming');}},
  {k:'recall',n:'起复',cost:2,can:c=>c.st==='retired',d:c=>`召回听用`,fx(c){c.st='idle';c.loy=Math.min(100,c.loy+5);logMsg(`起复${c.n}`,'ming');}},
];
function charSheet(cid){
  const c=chById(cid);if(!c)return;
  const trueLoy=c.seen!=null&&G.day-c.seen<360;
  const loy=trueLoy?c.loy:loyShown(c);
  const acts=usable(c)?PED.filter(e=>e.can(c)):[];
  openSheet(`<div class="kick">${FACTIONS[c.f].n} · ${stName(c)}${c.sword?' · 持尚方宝剑':''}</div>
    <div class="chd">${portrait(c,true)}<div><h2>${c.n}</h2><div>${G.y-c.born}岁 · ${statLine(c)}</div>
    <div>忠诚 ${bar(loy,100,tone2(loy))} <b>${loy.toFixed(0)}</b>${trueLoy?' <span class="m">（召对所见）</span>':c.traits.includes('善揣上意')?' <span class="m">（此人善揣上意，未必可信）</span>':''}</div>
    <div class="trs">${traitTags(c)}</div><div class="note">${c.note}</div></div></div>
    <h5>圣 旨</h5><div class="eds">${acts.map(e=>`<button class="ed" onclick="doPE(${c.id},'${e.k}')"><b>${e.n}</b><span class="m">精力 ${e.cost}</span><div>${e.d(c)}</div></button>`).join('')||'<p class="m">此人已无可处置。</p>'}</div>
    <div class="foot"><span></span><button class="btn alt" onclick="closeSheet()">退 下</button></div>`);
}
function doPE(cid,k){const c=chById(cid),e=PED.find(x=>x.k===k);if(!c||!e||!e.can(c))return;
  if(!spend(e.cost))return;if(e.fx(c)===false){G.energy+=e.cost;return;}
  G.auth=clamp(G.auth,0,100);G.susp=clamp(G.susp,0,100);c.loy=clamp(c.loy,0,100);sfx('send');
  closeSheet();G.ledger=computeLedger();refresh();}

/* ---------- 天下诏令 ---------- */
const cdLeft=k=>Math.max(0,(G.cd[k]||0)-G.day);
const RED=[
  {k:'zuiji',n:'下罪己诏',cost:6,cd:720,
    d:()=>`昭告天下，引咎自责 · 各省民心 +6 · 猜忌 −8 · 东林好感 +5 · 皇威 −6`,
    fx(){for(const z in G.prov)G.prov[z].mor+=6;G.susp-=8;facShift('dl',5);G.auth-=6;logMsg('下诏罪己','ming');},
    note:'史载：崇祯一朝前后下罪己诏六次。'},
  {k:'xunqi',n:'令勋戚输饷',cost:5,cd:1080,
    d:()=>`逼皇亲国戚出钱 · 太仓约 +${Math.round((20+G.auth*1.2)*execRate())}（皇威越高越肯出）· 勋戚好感 −20`,
    fx(){const g=Math.round((20+G.auth*1.2)*execRate());G.tre+=g;facShift('xq',-20);logMsg(`勋戚输饷 ${g} 万两`,'ming');toast(`勋戚输饷 ${g} 万两`);},
    note:'史载：甲申年帝令勋戚捐饷，嘉定伯周奎仅出一万两。'},
  {k:'baiguan',n:'令百官捐俸',cost:4,cd:1080,
    d:()=>`太仓约 +${Math.round((8+G.auth*.5)*execRate())} · 在任官员忠诚 −5 · 东林好感 −6`,
    fx(){const g=Math.round((8+G.auth*.5)*execRate());G.tre+=g;chill(5);facShift('dl',-6);logMsg(`百官捐俸 ${g} 万两`,'ming');}},
  {k:'jinshang',n:'查抄通虏晋商',cost:6,once:1,can:()=>G.y>=1629&&!G.flags.jinDead,
    d:()=>`八家晋商私运粮铁于关外 · 太仓约 +${Math.round(220*execRate())} · ${G.jin.name}战力 −6%（断其接济）· 盐课 −15%、商税 −10 万/年（商帮震恐）`,
    fx(){const g=Math.round(220*execRate());G.tre+=g;G.jin.mult=Math.max(1.2,G.jin.mult-.1);G.flags.jinshang=1;logMsg(`查抄通虏晋商，籍没 ${g} 万两`,'good');toast(`抄没晋商 ${g} 万两`);},
    note:'现代知识：入关后，这几家晋商成了清廷的「皇商」。'},
  {k:'shuijian',n:'遣税监征江南商税',cost:5,toggle:'shuijian',
    d:()=>G.flags.shuijian?`撤回税监 · 东林好感 +8`:`每月 +6 万两 · 南直隶、浙江、江西、福建民心持续 −8 · 东林好感持续 −12 · 宦官好感 +6`,
    fx(){G.flags.shuijian=!G.flags.shuijian;if(!G.flags.shuijian)facShift('dl',8);logMsg(G.flags.shuijian?'遣内臣为税监，征江南商税':'撤回江南税监','ming');},
    note:'把钱从富庶的江南拿，而不是从快饿死的陕西拿。代价是整个士林。'},
  {k:'yihe',n:()=>G.peace?'撕毁和约':`与${G.jin.name}密议和款`,cost:6,can:()=>!G.flags.jinDead,
    d:()=>G.peace?`和议作罢 · 皇威 −3`:`三年内${G.jin.name}不入塞、不攻关宁 · 岁币每月 3.5 万 · 其国力恢复更快 · 每月都有泄露的危险`,
    fx(){if(G.peace){G.peace=null;G.auth-=3;logMsg('撕毁和约','ming');return;}G.peace={until:G.day+1080};logMsg(`遣使与${G.jin.name}密议和款`,'ming');},
    note:'史载：崇祯十五年陈新甲主持和议，事泄被斩。'},
  {k:'dashe',n:'大赦天下',cost:4,cd:1080,
    d:()=>`诏狱中人尽数赦出 · 各省民心 +3 · 猜忌 −6 · 皇威 −3`,
    fx(){for(const c of G.chars)if(c.st==='jail'){c.st='idle';c.loy=Math.max(c.loy,35);}for(const z in G.prov)G.prov[z].mor+=3;G.susp-=6;G.auth-=3;logMsg('大赦天下','ming');}},
];
const redName=e=>typeof e.n==='function'?e.n():e.n;
function renderEdicts(){
  let h=`<p class="hint">天子一言，立刻见效——代价随后就到。<br>当前政令到位率 <b>${Math.round(execRate()*100)}%</b>（皇威与吏治决定银子能落实多少）。</p>`;
  for(const e of RED){
    const used=e.once&&G.flags['ed_'+e.k],ok=(!e.can||e.can())&&!used,cd=cdLeft(e.k);
    h+=`<div class="rc"><b>${redName(e)}</b> <span class="m">精力 ${e.cost}${cd?` · ${Math.ceil(cd/30)} 月后可再下`:''}${used?' · 已行':''}</span><div>${e.d()}</div>${e.note?`<div class="mod">${e.note}</div>`:''}
      <button class="sm" ${!ok||cd?'disabled':''} onclick="doRE('${e.k}')">下 旨</button></div>`;}
  if(G.peace)h+=`<p class="hint">和约尚余 ${Math.ceil((G.peace.until-G.day)/30)} 月${G.peace.known?'（朝野皆知）':'（密约）'}。</p>`;
  return h;
}
function doRE(k){const e=RED.find(x=>x.k===k);if(!e)return;
  if((e.can&&!e.can())||cdLeft(k)||(e.once&&G.flags['ed_'+k]))return;
  if(!spend(e.cost))return;e.fx();if(e.cd)G.cd[k]=G.day+e.cd;if(e.once)G.flags['ed_'+k]=1;
  G.auth=clamp(G.auth,0,100);G.susp=clamp(G.susp,0,100);for(const z in G.prov)G.prov[z].mor=clamp(G.prov[z].mor,0,100);
  sfx('send');G.ledger=computeLedger();refresh();}

/* ---------- 群臣名册 ---------- */
function renderPeople(){
  const groups=[['在朝',c=>c.off],['统兵',c=>!c.off&&c.army!=null],['在野',c=>c.st==='idle'&&!c.off&&c.army==null],['诏狱',c=>c.st==='jail'],['致仕',c=>c.st==='retired']];
  let h=`<p class="hint">点任何一人，可召对、赏赐、廷杖、下狱、抄家、处斩，或赐尚方宝剑。</p>`;
  for(const[g,fn]of groups){const list=G.chars.filter(c=>usable(c)&&fn(c));if(!list.length)continue;
    h+=`<h5>${g} <small>${list.length}</small></h5><div class="ppl">`+list.map(c=>`<div class="pp" onclick="charSheet(${c.id})">${portrait(c)}<div><b>${c.n}</b>${c.sword?' <span class="r">剑</span>':''}<div class="m">${stName(c)}</div></div></div>`).join('')+`</div>`;}
  return h;
}
