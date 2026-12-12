'use strict';
/* =========================================================
   崇祯 · 界面：顶栏、左侧政务、右侧大纲、选中卡、事件、主循环
   ========================================================= */
const esc=s=>String(s).replace(/[&<>]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[m]));
const sgn=v=>(v>=0?'+':'')+fmtW(v);
const bar=(v,max=100,cls='')=>`<span class="bar ${cls}"><i style="width:${clamp(v/max*100,0,100)}%"></i></span>`;
const tone2=v=>v<30?'r':v<50?'y':'g';
let drawerTab=null;

/* ---------- 日志与提示 ---------- */
function logMsg(text,kind='sys'){if(!G)return;if(LAG_CTX!=null&&isPlay()&&kind!=='dim'&&courierDays(LAG_CTX)>0){lagPush(text,kind);return;}G.logs.unshift({t:`${yearName(G.y).replace('崇祯','')}${MONTHS[G.m-1]}`,text,kind});if(G.logs.length>160)G.logs.length=160;renderLog();}
let toastT=0;
function toast(msg){if(isPlay()&&LAG_CTX!=null)return;const t=$('#toast');t.textContent=msg;t.style.opacity=1;clearTimeout(toastT);toastT=setTimeout(()=>t.style.opacity=0,2600);}
function renderLog(){const L=$('#log');if(!L||!G)return;L.innerHTML=G.logs.slice(0,5).map(l=>`<div class="${l.kind}"><span>${l.t}</span>${esc(l.text)}</div>`).join('');}

/* ---------- 声音 ---------- */
let AC=null;
function tone(f,d,type='sine',v=.05,slide=0,delay=0){if(typeof AUD!=='undefined'&&AUD.mute)return;v*=typeof AUD!=='undefined'?AUD.sfx/.7:1;try{AC=AC||new AudioContext();}catch(e){return;}
  const t=AC.currentTime+delay,o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,t);
  if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f+slide),t+d);
  g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+d+.02);}
const SFXMAP={alarm:'drum',event:'paper',send:'march',choose:'seal'};
function sfx(k){if(typeof sample==='function'&&sample(SFXMAP[k]||k))return;if(k==='select')tone(660,.05,'triangle',.03);else if(k==='send'){tone(196,.16,'triangle',.06,-40);}
  else if(k==='event'){tone(330,.3,'triangle',.05);tone(247,.5,'sine',.05,0,.15);}else if(k==='alarm'){for(let i=0;i<3;i++)tone(110,.18,'sine',.09,-20,i*.22);}}

/* ---------- 人像 ---------- */
function portrait(c,big){
  if(!c)return`<svg class="pt ${big?'big':''}" viewBox="0 0 60 46"><rect width="60" height="46" fill="#d8ccb0"/><text x="30" y="30" text-anchor="middle" font-size="16" fill="#8a7a5a">缺</text></svg>`;
  return`<img class="pt ${big?'big':''} ${c.st==='dead'?'dead':''}" src="${portraitURL(c)}" alt="">`;
}
const facTag=f=>`<span class="ftag" style="background:${FACTIONS[f].col}">${FACTIONS[f].n}</span>`;
const statLine=c=>`<span class="sl">政<b>${c.zheng}</b> 财<b>${c.cai}</b> 军<b>${c.jun}</b> 谋<b>${c.mou}</b></span>`;
const traitTags=c=>c.traits.map(t=>`<span class="tr ${TRAITS[t]?.c||''}" data-tip="trait:${t}">${t}</span>`).join('');
const loyShown=c=>c.seen!=null&&G.day-c.seen<360?c.loy:c.traits.includes('善揣上意')?Math.min(99,c.loy+30):c.loy;
const stName=c=>c.st==='dead'?(c.how||'已故'):c.st==='jail'?'系狱':c.st==='retired'?'致仕':c.st==='defected'?'叛降':c.st==='unborn'?'未出':c.xf?c.xf+'巡抚':c.off?OFF[c.off].n:c.army!=null?`领${army(c.army)?.n||'军'}`:'在野';

/* ---------- 顶栏 ---------- */
function avgMor(){let s=0,w=0;for(const z in G.prov){s+=G.prov[z].mor*G.prov[z].pop;w+=G.prov[z].pop;}return s/w;}
function updateTop(){
  if(!G)return;const L=G.ledger||computeLedger(),net=L.tin-L.tout;
  $('#r-tre').innerHTML=`${fmtW(G.tre)}<small class="${net<0?'neg':'pos'}">${sgn(net)}</small>`;$('#r-tre').classList.toggle('neg',G.tre<0);
  $('#r-privy').innerHTML=`${fmtW(G.privy)}<small class="${L.pnet<0?'neg':'pos'}">${sgn(L.pnet)}</small>`;
  $('#r-auth').textContent=G.auth.toFixed(0);$('#r-energy').innerHTML=G.turn?`${G.energy.toFixed(0)}<small>财${(G.apF||0).toFixed(0)} 军${(G.apM||0).toFixed(0)}</small>`:G.energy.toFixed(0);$('#r-energy').classList.toggle('neg',apTot()<6);
  $('#r-susp').textContent=G.susp.toFixed(0);$('#r-susp').classList.toggle('neg',G.susp>60);
  $('#r-mor').textContent=avgMor().toFixed(0);
  const men=G.armies.filter(a=>a.side===1).reduce((s,a)=>s+a.men,0);$('#r-army').textContent=menStr(men);
  const se=season(),T=G.turn;$('#date').textContent=T&&T.phase==='plan'?`${turnLabel()} · 第 ${T.n} 季`:`${dateStr()} ${G.d}日${se==='冬'?' · 严冬':se==='雨'?' · 梅雨':''}`;
  if(T){const g=guoli(),prev=T.gl.length>1?T.gl[T.gl.length-2].total:g.total;$('#r-gl').innerHTML=`${g.total.toFixed(0)}<small class="${g.total>=prev?'pos':'neg'}">${g.total>=prev?'▲':'▼'}${Math.abs(g.total-prev).toFixed(1)}</small>`;
    const B=$('#b-end'),play=T.phase==='play';B.disabled=play||!!G.over;B.innerHTML=play?`推演中 <small>${QDAYS-T.left}/${QDAYS} 日</small>`:'结束本季 ▸';B.classList.toggle('busy',play);
    const left=T.docket.filter(d=>!d.done).length,must=T.docket.filter(d=>d.must&&!d.done).length;$('#b-dibao').innerHTML=`邸报${left?`<i class="${must?'must':''}">${left}</i>`:''}`;
    $('#playbar').style.display=play?'block':'none';if(play)$('#playbar i').style.width=((QDAYS-T.left)/QDAYS*100)+'%';}
  $('#paused').style.display='none';
}
const TIPS={
  tre:()=>{const L=G.ledger;return`<b>太仓银（国库）</b><br>${Object.entries(L.in).map(([k,v])=>`${k} <span class="g">+${fmtW(v)}</span>`).join('<br>')}<br>${Object.entries(L.out).map(([k,v])=>`${k} <span class="r">−${fmtW(v)}</span>`).join('<br>')}<br><span class="m">单位：万两/月。国库为负则各军欠饷。</span>`;},
  privy:()=>{const L=G.ledger;return`<b>内帑（皇帝私库）</b><br>${Object.entries(L.pin).map(([k,v])=>`${k} <span class="g">+${fmtW(v)}</span>`).join('<br>')}<br>${Object.entries(L.pout).map(([k,v])=>`${k} <span class="r">−${fmtW(v)}</span>`).join('<br>')}<br><span class="m">可在「国库」中拨充太仓。</span>`;},
  auth:()=>`<b>皇威</b>　每月：${partsHTML(authParts()).replace(/<br>/g,' · ')}<br>天子的威望。影响各派好感、改革阻力、赋税。<br>胜仗、惩贪会提升；败仗、流寇、欠饷会削弱。<br><b>政令到位率 ${Math.round(execRate()*100)}%</b>：赈银、募兵、抄家所得能落实多少，取决于皇威与吏治。`,
  energy:()=>{const s=apSplit();return`<b>行动点</b>　本季共 ${s.gov+s.fin+s.mil} 点，分三类：<br>政务 <b>${G.energy.toFixed(0)}</b>/${s.gov}：任免、改革、国策、批奏疏、诏令<br>财计 <b>${(G.apF||0).toFixed(0)}</b>/${s.fin}：赈济、蠲免、调内帑、囤粮 <span class="m">（户部尚书越能干越多）</span><br>军务 <b>${(G.apM||0).toFixed(0)}</b>/${s.mil}：调兵、方略、募兵、修城、运粮 <span class="m">（兵部尚书越能干越多）</span><br>财计、军务用完了可以拿政务点补。<br><span class="m">点数取决于国策「勤政」与龙体，用不完不留到下季。</span><br>任免 4、改革 5、国策 3、赈济 4、调兵 1、方略 2、批奏疏 2……大事裁决不计。<br>一季用尽、夙夜不休，健康会受损。健康 ${G.health.toFixed(0)}`;},
  gl:()=>{const g=guoli();return`<b>国势 ${g.total.toFixed(1)}</b><br>${GL_PARTS.map(([k,n])=>`${n} ${g[k].toFixed(0)}`).join(' · ')}<br><span class="m">点开看雷达图与历季走势</span>`;},
  susp:()=>`<b>猜忌</b><br>屡遭败绩与背叛，你会越来越难以信人。<br>猜忌高时百官忠诚下降，深夜会生出疑心。`,
  mor:()=>`<b>天下民心</b>（按人口加权）<br>${Object.entries(G.prov).sort((a,b)=>a[1].mor-b[1].mor).slice(0,5).map(([z,p])=>`${z} ${p.mor.toFixed(0)}`).join('<br>')}<br><span class="m">低于 35 的省份会生民变。</span>`,
  army:()=>`<b>官军</b><br>${G.armies.filter(a=>a.side===1).map(a=>`${a.n} ${menStr(a.men)}`).join('<br>')}<br><span class="m">每万人每月饷银 1.5 万两。</span>`,
};

/* ---------- 左侧政务 ---------- */
const TABS=[['court','朝廷'],['ren','群臣'],['zhao','诏令'],['fin','国库'],['ref','改革'],['mil','军务'],['prov','天下'],['pol','国策'],['siyi','四夷'],['tj','天机'],['shi','史册']];
function openTab(k){drawerTab=drawerTab===k?null:k;document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.k===drawerTab));renderDrawer();}
function renderDrawer(){
  const D=$('#drawer');if(!drawerTab||!G){D.classList.add('off');return;}D.classList.remove('off');
  const st=D.querySelector('.body')?.scrollTop||0;
  D.innerHTML=`<div class="dh">${TABS.find(t=>t[0]===drawerTab)[1].split('').join(' ')}<button class="x" onclick="openTab(null)">×</button></div><div class="body">${RENDER[drawerTab]()}</div>`;
  D.querySelector('.body').scrollTop=st;
}
const RENDER={
  siyi(){return renderSiyi();},
  tj(){return renderTianji();},
  ren(){return renderPeople();},
  zhao(){return renderEdicts();},
  court(){
    let h='';const groups=[...new Set(OFFICES.map(o=>o.g))];
    for(const g of groups){h+=`<h5>${g}</h5>`;
      for(const o of OFFICES.filter(o=>o.g===g)){const c=chById(G.off[o.id]);
        h+=`<div class="orow"><span ${c?`class="clk" onclick="charSheet(${c.id})"`:''}>${portrait(c)}</span><div class="oi"><div class="on">${o.n}<span class="m" data-tip="off:${o.id}">ⓘ</span></div>
          ${c?`<div><a class="clk" onclick="charSheet(${c.id})">${c.n}</a>${c.sword?' <span class="r">剑</span>':''} ${facTag(c.f)} <span class="m">${G.y-c.born}岁</span></div><div>${statLine(c)} 忠 ${bar(loyShown(c),100,tone2(loyShown(c)))}</div><div class="trs">${traitTags(c)}</div>`:'<div class="m">空缺</div>'}</div>
          <div class="ob"><button class="sm" onclick="pickFor('${o.id}')">${c?'更换':'任命'}</button>${c?`<button class="sm alt" onclick="dismissAsk('${o.id}')">罢免</button>`:''}</div></div>`;}}
    if(G.xf){h+=`<h5>各省巡抚</h5><div class="xfl">`+Object.keys(G.prov).map(z=>{const c=xfOf(z);return`<div class="xfr" onclick="pickXunfu('${z}')"><span>${z}</span><b>${c?c.n:'<span class="m">署理</span>'}</b>${c?`<span class="m">政${c.zheng}${c.traits.includes('贪墨')?' <span class="r">贪</span>':c.traits.includes('清廉')?' <span class="g">廉</span>':''}</span>`:''}</div>`;}).join('')+`</div>`;}
    h+=`<h5>派系</h5><div class="facs">`;
    for(const f in FACTIONS){const n=G.chars.filter(c=>c.f===f&&c.off).length;
      h+=`<div class="fr" data-tip="fac:${f}">${facTag(f)} <span>好感</span>${bar(G.fac[f].op,100,tone2(G.fac[f].op))}<b>${G.fac[f].op.toFixed(0)}</b><span class="m">在朝 ${n}</span></div>`;}
    h+=`</div><p class="hint">好感低于 28 的派系会交章弹劾政敌；反对派好感低于 35 时，相关改革推行减慢。</p>`;
    const jail=G.chars.filter(c=>c.st==='jail');
    if(jail.length)h+=`<h5>诏狱</h5>`+jail.map(c=>`<div class="orow clk" onclick="charSheet(${c.id})">${portrait(c)}<div class="oi"><div>${c.n} ${facTag(c.f)}</div><div class="m">${c.note}</div></div><div class="ob"><button class="sm" onclick="event.stopPropagation();release(${c.id})">赦出</button></div></div>`).join('');
    return h;},
  fin(){
    const L=G.ledger,net=L.tin-L.tout;
    let h=`<div class="kv big"><span>太仓</span><b class="${G.tre<0?'neg':''}">${fmtW(G.tre)} 万两</b><span>内帑</span><b>${fmtW(G.privy)} 万两</b></div>
      <h5>每月收入 <small>${fmtW(L.tin)} 万两</small></h5><table class="led">${Object.entries(L.in).map(([k,v])=>`<tr><td>${k}</td><td class="g">+${fmtW(v)}</td></tr>`).join('')}</table>
      <h5>每月支出 <small>${fmtW(L.tout)} 万两</small></h5><table class="led">${Object.entries(L.out).map(([k,v])=>`<tr><td>${k}</td><td class="r">−${fmtW(v)}</td></tr>`).join('')}</table>
      <div class="kv"><span>每月结余</span><b class="${net<0?'neg':'pos'}">${sgn(net)}</b><span>每年</span><b class="${net<0?'neg':'pos'}">${sgn(net*12)}</b></div>
      <h5>内帑 <small>每月 ${sgn(L.pnet)}</small></h5>
      <p class="hint">崇祯朝最大的谜团之一：内帑到底有多少银子。这一次，你可以自己决定拿不拿出来。</p>
      <div class="btns"><button onclick="doPrivy(50)">拨内帑 50 万充太仓</button><button onclick="doPrivy(150)">拨 150 万</button></div>
      <h5>各省实征</h5><table class="led">${Object.keys(G.prov).map(z=>{const e=provEff(z);return`<tr><td>${z}</td><td>${bar(e*100,100,tone2(e*100))}</td><td>${(e*100).toFixed(0)}%</td></tr>`;}).join('')}</table>
      <p class="hint">实征率 = 户部 × 吏治 × 民心 × (1 − 兼并) × 疆土完整。户部尚书的「财」最要紧。</p>`;
    return h;},
  ref(){
    let h=`<div class="seg"><button class="sm ${refTree?'':'on'}" onclick="refTree=false;renderDrawer()">奏 议</button><button class="sm ${refTree?'on':''}" onclick="refTree=true;renderDrawer()">改革树</button></div>`;
    if(refTree)return h+refTreeHTML();
    for(const t in TRACK){const T=TRACK[t],act=G.ref.act[t],lead=chById(G.off[T.lead]);
      h+=`<h5>${T.n} <small>主持：${OFF[T.lead].n} ${lead?lead.n:'（空缺）'} · 推行速度 ×${reformSpeed(t).toFixed(2)}</small></h5>`;
      if(act){const r=REF[act.id];const left=Math.max(0,(100-act.prog)/(100/r.mo*reformSpeed(t)));
        const res=Object.entries(r.opp||{}).map(([f,v])=>{const op=G.fac[f].op;return`<span class="${op<35?'r':op<50?'y':'m'}">${FACTIONS[f].n} ${op.toFixed(0)}${op<35?'（掣肘中，推行 ×0.8）':op<50&&v<=-6?'（可能群起阻挠）':''}</span>`;}).join(' · ');
        h+=`<div class="rc act"><b>${r.n}</b>${bar(act.prog,100,'g')} <span class="m">${act.prog.toFixed(0)}% · 约 ${Math.ceil(left)} 月</span><div>${r.d}</div>${res?`<div class="m">阻力：${res}</div>`:''}${act.res?'<div class="m">已遭一次阻挠</div>':''}</div>`;}
      else{h+=`<div class="rcs">`+G.ref.offer[t].map(id=>{const r=REF[id];const opp=Object.entries(r.opp||{}).map(([f,v])=>`${FACTIONS[f].n}${v}`).join(' ');
        return`<div class="rc"><b>${r.n}</b><div class="m">${r.cost} 万两 · ${r.mo} 月${opp?` · <span class="r">反对：${opp}</span>`:''}</div><div>${r.d}</div>${r.mod?`<div class="mod">${r.mod}</div>`:''}
          <button class="sm" ${G.tre<r.cost?'disabled':''} onclick="reformAsk('${id}')">推 行</button></div>`;}).join('')+`</div>`;
        if(!G.ref.offer[t].length)h+=`<p class="m">此系改革已尽。</p>`;
        else h+=`<button class="sm alt" onclick="reroll('${t}')">另议（精力 −5）</button>`;}}
    const done=G.ref.done.map(id=>REF[id].n);
    h+=`<h5>已成</h5><p>${done.length?done.join('、'):'<span class="m">尚无</span>'}</p><p class="hint">每次从三道奏议中择一推行。推行要花钱、花时间，主持大臣越能干越快；反对派系好感过低会掣肘，推到一半还可能群起阻挠，要你决定强推、妥协还是作罢。<br>想要的改革不在奏议里，去「改革树」命人拟条陈。</p>`;
    return h;},
  mil(){
    const ming=G.armies.filter(a=>a.side===1),kou=G.armies.filter(a=>a.side===3),jin=G.armies.filter(a=>a.side===2);
    const sum=l=>l.reduce((s,a)=>s+a.men,0);
    const owe=ming.reduce((s,a)=>s+(a.owe||0),0);
    let h=(typeof expStatusHTML==='function'?expStatusHTML():'')+`<div class="kv"><span>官军</span><b>${menStr(sum(ming))}</b><span>月饷</span><b>${fmtW(ming.reduce((s,a)=>s+armyPay(a),0))} 万两</b></div>
      ${owe>0?`<div class="kv"><span class="r">欠饷</span><b class="r">${fmtW(owe)} 万两</b><button class="sm" onclick="doBuxiangAll()">太仓尽数补发</button></div>`:''}
      ${G.haulLast>.5?`<div class="m">上月转运粮草脚价 ${fmtW(G.haulLast)} 万两</div>`:''}
      <div class="kv"><span>${G.jin.name}</span><b>${roughMen(estSum(jin))}</b><span>关外余众</span><b>不详</b></div>
      <div class="kv"><span>流寇</span><b>${roughMen(estSum(kou))}</b><span>已探知</span><b>${kou.filter(a=>seenOf(a)).length} 股</b></div><p class="hint">敌军兵力是探报的约数，位置是最后一次侦得的地方。离我城我军越远，越不准、越旧。</p><h5>诸军</h5>`;
    h+=ming.map(a=>armyRow(a)).join('');
    if(G.musters.length)h+=`<h5>募兵中</h5>`+G.musters.map(m=>`<div class="m">${CELLS[m.cell].name} ${menStr(m.men)} · ${Math.ceil((m.due-G.day)/30)} 月后成军</div>`).join('');
    h+=`<p class="hint">点地图上的军旗选中军团，右键地图调动；右键敌军所在即为进剿。「镇守」的军团会自行清剿辖省之敌。募兵：在地图上点选本朝的府镇。</p>`;
    if(kou.length)h+=`<h5>流寇</h5>`+kou.sort((a,b)=>b.men-a.men).map(a=>armyRow(a)).join('');
    if(jin.length)h+=`<h5>${G.jin.name}</h5>`+jin.map(a=>armyRow(a)).join('');
    return h;},
  prov(){
    const rows=Object.keys(G.prov).map(z=>{const p=provShown(z),xc=xfOf(z),f=fzOf(z);return`<tr onclick="selectProv(CID['${PROV_BASE[z].cap}']);focusCell(CID['${PROV_BASE[z].cap}'])"><td>${z}</td><td class="m">${xc?xc.n:'署理'}</td><td class="m">${f.pol!=='none'?FZ_POL[f.pol].n.slice(-2):''}${f.tax!=='chang'?' '+FZ_TAX[f.tax].n:''}</td>
      <td class="${tone2(p.mor)}">${p.mor.toFixed(0)}</td><td class="${tone2(p.grain)}">${p.grain.toFixed(0)}</td><td class="${p.dis>30?'r':''}">${p.dis.toFixed(0)}</td>
      <td>${p.gov.toFixed(0)}</td><td class="${p.land>60?'r':''}">${p.land.toFixed(0)}</td><td>${(p.pop/100).toFixed(1)}</td><td class="${(G.prov[z].unrest||0)>60?'r':''}">${(G.prov[z].unrest||0).toFixed(0)}</td></tr>`;}).join('');
    return`<table class="pt-t"><tr><th>省</th><th>巡抚</th><th>方针</th><th>民心</th><th>存粮</th><th>灾</th><th>吏治</th><th>兼并</th><th>口(百万)</th><th>民变</th></tr>${rows}</table>
      <p class="hint">鼠标停在省份卡的「民心」「存粮」「民变」上，能看到这个数是怎么来的。<br>点一省可任免巡抚、定方针（剿/抚/赈，加征/蠲免），也可直接下旨赈济、募兵、修城。<br>到了县里，事情办成几分，全看巡抚的本事与操守。贪墨的巡抚还会粉饰奏报——表上的数字未必是真的。</p>`;},
  pol(){
    let h='';
    for(const k in POLICIES){const P=POLICIES[k];const locked=P.from&&G.y<P.from&&!G.pol[k];
      h+=`<div class="pol"><b>${P.n}</b><span class="m">${P.d}</span><div class="po">${P.opts.map((o,i)=>`<button class="${G.pol[k]===i?'on':''}" ${locked?'disabled':''} onclick="setPolicy('${k}',${i})">${o[0]}${o[1]?`<small>${o[1]}</small>`:''}</button>`).join('')}</div>${locked?`<span class="m">崇祯${P.from-1627}年后可议</span>`:''}</div>`;}
    return h+`<p class="hint">更改国策耗精力 3。</p>`;},
  shi(){
    const now=G.y*12+G.m;let done=0,chg=0;
    let h='';const LT=(G.later||[]).filter(x=>x.hint);
    if(LT.length)h+=`<h5>伏 笔</h5><p class="hint">你做过的一些决定，后果还没到。</p>`+LT.map(x=>`<div class="lg bad"><span>⋯</span>${esc(x.hint)}此事恐有后话。</div>`).join('');
    const CH=chronHTML(12);if(CH)h+=`<h5>本朝实录</h5><div class="chron">${CH}</div>`;
    h+=`<h5>记得的历史</h5><p class="hint">左列是你记得的历史。你可以提前布防，也可以让它不再发生。</p><div class="tlist">`;
    for(const hh of HISTORY.filter(x=>!x.rep)){const E=EV[hh.id],s=G.ev[hh.id];if(s==='occ')done++;if(s==='chg')chg++;
      const yr=hh.y<1628?'天启七年':yearName(hh.y);
      h+=`<div class="ti ${s||'pend'} ${!s&&hh.y*12+hh.m-now<=6?'soon':''}"><span class="d">${yr}${MONTHS[hh.m-1]}</span><b>${E.title}</b>${s==='occ'?'<span class="tag">已发生</span>':s==='chg'?'<span class="tag ch">已改写</span>':''}${!s&&E.fore?`<div class="f">${E.fore}</div>`:''}</div>`;}
    h+=`</div><div class="cred">史书可信度 ${done+chg?Math.round(done/(done+chg)*100):100}% · 已改写 ${chg} 事</div><h5>邸报</h5>`+G.logs.slice(0,60).map(l=>`<div class="lg ${l.kind}"><span>${l.t}</span>${esc(l.text)}</div>`).join('');
    return h;},
};
const estSum=l=>l.reduce((s,a)=>{const v=seenOf(a);return s+(v?v.men:0);},0);
function armyRow(a){
  const sn=seenOf(a);if(!sn)return'';const mis=a.side===1?missionText(a):sn.fresh?`在${CELLS[sn.at].name}`:`${Math.round(sn.age/30)} 月前在${CELLS[sn.at].name}`;
  return`<div class="arow" onclick="selectArmy(army(${a.id}));focusCell(army(${a.id}).at)"><span class="sw" style="background:${SIDE[a.side].seal}"></span>
    <div><b>${a.side===1?a.n:leaderName(a)}</b> <span class="m">${a.side===1?leaderName(a):''}</span><div class="m">${a.side===1?CELLS[a.at].name+' · ':''}${mis}${a.arrears?` · <span class="r">欠饷${a.arrears}月</span>`:''}</div></div>
    <div class="r2">${a.side===1?menStr(a.men):roughMen(sn.men)}<div>${a.side===1?bar(a.mor,100,tone2(a.mor)):''}</div></div></div>`;
}
function missionText(a){
  if(a.pend)return`<span class="m">旨意在途（${a.pend.due-G.day} 日）</span>`;
  if(inBattle(a))return`<span class="r">交战</span>${G.fights&&G.fights[a.at]&&G.emp&&G.emp.army===a.id?` <button class="sm gold" onclick="openFight(${a.at})">亲临指挥</button>`:''}`;
  if(a.rout>0)return'<span class="r">溃退</span>';
  if(G.cs[a.at].siege&&G.cs[a.at].siege.side===a.side)return`围城 ${G.cs[a.at].siege.prog.toFixed(0)}%`;
  const m=a.mis;
  if(m.k==='guard')return`镇守${m.z}${a.side===1?' · '+DOC[docOf(a)].n:''}`;
  if(m.k==='hunt'){const t=army(m.t);return t?`追剿${leaderName(t)||t.n}`:'追剿';}
  if(m.k==='raid')return'入塞劫掠';
  if(m.k==='home')return'出塞';
  if(m.k==='assault')return`进犯${CELLS[m.t].name}`;
  if(a.path.length)return`开赴${CELLS[a.path[a.path.length-1]].name}`;
  if(a.side===3)return'流窜';
  return'驻守';
}

/* ---------- 朝臣挑选 ---------- */
function pickFor(offId){
  const o=OFF[offId];
  const cands=G.chars.filter(c=>canHold(c,o)&&c.off!==offId).sort((a,b)=>b[o.stat]-a[o.stat]||b.loy-a.loy);
  openSheet(`<div class="kick">${o.g} · ${o.n}</div><h2>择人</h2><p class="lead">${o.d}<br>看重：<b>${STAT[o.stat]}</b>。任命耗精力 4。${o.g!=='督抚'?'领军之将入朝，须交出兵权。':'督抚可同时统兵。'}</p>
    <div class="pick">${cands.map(c=>`<div class="pc" onclick="doAppoint('${offId}',${c.id})">${portrait(c)}<div><div><b>${c.n}</b> ${facTag(c.f)} <span class="m">${G.y-c.born}岁 · ${stName(c)}</span></div>
      <div>${statLine(c)} 忠 ${bar(loyShown(c),100,tone2(loyShown(c)))}</div><div class="trs">${traitTags(c)}</div><div class="note">${c.note}</div></div></div>`).join('')||'<p class="m">无可用之人。</p>'}</div>
    <div class="foot"><span></span><button class="btn alt" onclick="closeSheet()">作 罢</button></div>`);
}
function doAppoint(offId,cid){if(!spend(4))return;appoint(offId,cid);closeSheet();G.ledger=computeLedger();refresh();}
function dismissAsk(offId){if(!spend(4))return;dismiss(offId);G.ledger=computeLedger();refresh();}
function release(cid){if(!spend(3))return;const c=chById(cid);c.st='idle';c.loy=Math.max(c.loy,40);facShift(c.f,6);logMsg(`赦${c.n}出狱`,'ming');refresh();}
function reformAsk(id){if(!spend(5))return;if(!startReform(id))toast('太仓银不足');refresh();}
function reroll(t){if(!spend(5))return;rollOffers(t);refresh();}
function pickLeader(aid){
  const a=army(aid);if(!a)return;
  const cands=G.chars.filter(c=>c.st!=='dead'&&c.st!=='unborn'&&c.st!=='jail'&&c.st!=='defected'&&c.st!=='retired'&&c.kind!=='洋'&&c.army!==aid&&(c.kind==='将'||c.kind==='女将'||c.jun>=5))
    .sort((x,y)=>y.jun-x.jun);
  openSheet(`<div class="kick">${a.n}</div><h2>择将</h2><p class="lead">换将耗精力 3。朝中阁部大臣领兵，须交出原职；督抚可兼领。</p>
    <div class="pick">${cands.map(c=>`<div class="pc" onclick="doLeader(${aid},${c.id})">${portrait(c)}<div><div><b>${c.n}</b> ${facTag(c.f)} <span class="m">${G.y-c.born}岁 · ${stName(c)}</span></div>
      <div>${statLine(c)} 忠 ${bar(loyShown(c),100,tone2(loyShown(c)))}</div><div class="trs">${traitTags(c)}</div><div class="note">${c.note}</div></div></div>`).join('')}</div>
    <div class="foot"><span></span><button class="btn alt" onclick="closeSheet()">作 罢</button></div>`);
}
function doLeader(aid,cid){if(!army(aid)||!spend(3,'mil'))return;assignLeader(army(aid),cid);closeSheet();logMsg(`命${chById(cid).n}统领${army(aid).n}`,'ming');refresh();}

/* ---------- 右侧：告警与大纲 ---------- */
function alerts(){
  const A=[];
  // 本朝城池被围：都城排最前
  const SG=G.cs.map((s,i)=>i).filter(i=>G.cs[i].o===1&&G.cs[i].siege&&hostile(1,G.cs[i].siege.side)).sort((a,b)=>(b===KINGS)-(a===KINGS)||G.cs[b].siege.prog-G.cs[a].siege.prog);
  for(const i of SG.slice(0,3))A.push(['r',`${i===KINGS?'⚠ ':''}${CELLS[i].name}被围 · 城破 ${G.cs[i].siege.prog.toFixed(0)}%`,'cell:'+i]);
  if(typeof occCells==='function'){const oc=occCells(),bad=oc.filter(i=>occGarrison(i)<occNeed(i));for(const i of bad.slice(0,3))A.push(['r',`${CELLS[i].name}新附无兵镇抚，恐复叛`,'cell:'+i]);if(oc.length>bad.length)A.push(['y',`${oc.length-bad.length} 处新附之地镇抚中`,'mil']);}
  if(G.tre<0)A.push(['r','国库亏空，各军欠饷','fin']);
  const arr=G.armies.filter(a=>a.side===1&&a.arrears>0).length;if(arr)A.push(['r',`${arr} 支官军欠饷`,'mil']);
  for(const a of G.armies){const s=seenOf(a);if(s&&hostile(1,a.side)&&stepsBetween(s.at,KINGS,4)<=(['辽西','辽东'].includes(CELLS[s.at].zone)?2:3))A.push(['r',`${a.side===2?G.jin.name:a.side===3?'流寇':SIDE[a.side].n}逼近${CELLS[KINGS].name}！${s.fresh?'':'（旧报）'}`,'cell:'+s.at]);}
  for(const z in G.prov){const p=provShown(z);if(p.grain<15)A.push(['r',`${z}饥荒`,'prov:'+z]);else if(p.mor<35)A.push(['y',`${z}民变将起`,'prov:'+z]);}
  const vac=OFFICES.filter(o=>o.g!=='督抚'&&o.id!=='qintian'&&G.off[o.id]==null).length;if(vac)A.push(['y',`${vac} 个要职空缺`,'court']);
  for(const t in TRACK)if(!G.ref.act[t]&&G.ref.offer[t].length)A.push(['b',`${TRACK[t].n}改革待议`,'ref']);
  for(const a of G.armies)if(a.side===1&&(a.food<15||a.cut))A.push([a.food<=0||a.cut?'r':'y',`${a.n}${a.food<=0?'粮尽':a.cut?'粮道被断':'粮草将尽'}`,'cell:'+a.at]);
  if(G.emp){const e=army(G.emp.army);if(e)A.push(['b',`御驾在${CELLS[e.at].name}`,'cell:'+e.at]);}
  if(G.peace)A.push(['b',`和约尚余 ${Math.ceil((G.peace.until-G.day)/30)} 月`,'zhao']);
  if(G.turn&&G.turn.docket.some(d=>d.must&&!d.done))A.push(['r','御案上有大事待裁决','dibao']);
  if(G.health<50)A.push(['r','龙体欠安','']);
  return A;
}
function renderOutliner(){
  if(!G)return;
  const A=alerts();
  let h=renderGoals()+`<div class="oh">告 警</div>`+(A.length?A.map(([c,t,go])=>`<div class="al ${c}" onclick="goAlert('${go}')">${t}</div>`).join(''):'<div class="m al">天下无事</div>');
  const ming=G.armies.filter(a=>a.side===1),kou=G.armies.filter(a=>a.side===3).sort((a,b)=>b.men-a.men),jin=G.armies.filter(a=>a.side===2);
  const row=a=>{const s=seenOf(a);if(!s)return'';return`<div class="ol ${G.sel&&G.sel.k==='army'&&G.sel.id===a.id?'on':''} ${s.fresh?'':'stale'}" onclick="selectArmy(army(${a.id}));focusCell(${s.at})"><span class="sw" style="background:${SIDE[a.side].seal}"></span><span class="nm">${a.side===1?a.n:leaderName(a)}</span><span class="m">${a.side===1?missionText(a):s.fresh?CELLS[s.at].name:`${Math.round(s.age/30)} 月前在${CELLS[s.at].name}`}</span><b>${a.side===1?menStr(a.men):roughMen(s.men)}</b></div>`;};
  h+=`<div class="oh">官 军</div>`+ming.map(row).join('');
  if(kou.length)h+=`<div class="oh">流 寇</div>`+kou.map(row).join('');
  if(jin.length)h+=`<div class="oh">${G.jin.name}</div>`+jin.map(row).join('');
  $('#outliner').innerHTML=h;
}
function goAlert(go){if(!go)return;if(go==='dibao'){openDibao();return;}if(go.startsWith('cell:')){focusCell(+go.slice(5),1.6);return;}
  if(go.startsWith('prov:')){const z=go.slice(5);const id=CID[PROV_BASE[z].cap];selectProv(id);focusCell(id,1.3);return;}
  if(drawerTab!==go)openTab(go);}

/* ---------- 选中卡 ---------- */
function refreshSel(){
  const S=$('#selcard');if(!G||!G.sel){S.classList.add('off');return;}
  let h='';
  if(G.sel.k==='army'){const a=army(G.sel.id);if(!a){G.sel=null;S.classList.add('off');return;}h=armyCard(a);}
  else h=provCard(G.sel.z,G.sel.cell);
  S.innerHTML=h;S.classList.remove('off');
}
function armyCard(a){
  const S=SIDE[a.side],c=a.side===1?chById(a.lead):null;
  let h=`<div class="ch"><span class="sw" style="background:${S.seal}"></span><b>${a.side===1?a.n:leaderName(a)+(a.side===3?'部':'')}</b><span class="m">${a.side===2?G.jin.name:S.n}</span><button class="x" onclick="selectArmy(null)">×</button></div>`;
  if(a.side===1)h+=`<div class="lead"><span ${c?`class="clk" onclick="charSheet(${c.id})"`:''}>${portrait(c)}</span><div>${c?`<b class="clk" onclick="charSheet(${c.id})">${c.n}</b>${c.sword?' <span class="r">持尚方宝剑</span>':''} ${facTag(c.f)}<div>${statLine(c)}</div><div class="trs">${traitTags(c)}</div>`:'<span class="m">无主将（战力 −）</span>'}</div><button class="sm" onclick="pickLeader(${a.id})">换将</button></div>`;
  else{const s=seenOf(a);h+=`<div class="m">首领：${leaderName(a)}</div><div class="kv"><span>探报</span><b>${s?roughMen(s.men):'不详'}</b><span class="m">${s?(s.fresh?'近日侦得':`${Math.round(s.age/30)} 月前侦得于${CELLS[s.at].name}`):''}</span></div>
    <div class="kv"><span>兵种</span><span class="m">${mixText(mixOf(a))}</span></div><p class="hint">敌军虚实，只能靠探马与沿途城池奏报。</p>`;
    if(a.side===3)h+=`<div class="btns"><button class="sm" onclick="doZhaofu(army(${a.id}))">招抚（约 ${fmtW((s?s.men:a.men)*6)} 万两）</button><button class="sm" onclick="sendHunt(${a.id})">遣最近官军进剿</button></div>`;
    if(a.side===2&&a.raid)h+=`<p class="hint">入塞劫掠之师，按例数月后出塞。</p>`;return h;}
  h+=`<div class="kv"><span>兵</span><b>${menStr(a.men)}</b><span>战力</span><b>${power(a).toFixed(1)}</b></div>
    <div class="kv"><span>训练</span>${bar(a.q,100,tone2(a.q))}<span>士气</span>${bar(a.mor,100,tone2(a.mor))}</div>
    ${a.side===1?armyLogi(a):`<div class="kv"><span>兵种</span>${mixBar(mixOf(a))}<span class="m">${mixText(mixOf(a))}</span></div>`}
    <div class="m">${CELLS[a.at].name}（${RUGN[RUG[a.at]]}）· ${missionText(a)}${a.disobey?' · <span class="r">跋扈不奉调</span>':''}${a.arrears?` · <span class="r">欠饷 ${a.arrears} 月</span>`:''}${G.emp&&G.emp.army===a.id?' · <span class="g">御驾在此</span>':''}</div>`;
  if(a.side===1&&G.cs[a.at].occ&&G.cs[a.at].o===1&&typeof occNeed==='function'){const i=a.at,g=occGarrison(i),nd=occNeed(i);h+=`<div class="kv"><span>镇抚</span><b class="${g>=nd?'g':'r'}">${CELLS[i].name}新附 · 须留驻 ${menStr(nd)}（现 ${menStr(g)}）· ${occTag(i)}</b></div>`;}
  if(a.side===1){const z=CELLS[a.at].zone,sg=G.cs[a.at].siege,mates=G.armies.filter(b=>b!==a&&b.side===1&&b.at===a.at).length;
    const dc=docOf(a);h+=`<div class="fzr doc"><span>方略</span>${Object.entries(DOC).map(([k,v])=>`<button class="sm ${dc===k?'on':''}" data-tip="doc:${k}" onclick="setDoc(${a.id},'${k}')">${v.n}</button>`).join('')}</div><div class="m">${DOC[dc].d}${sg&&sg.side===1?` · 攻城：${dc==='bold'?'强攻':'围困'}（约 ${siegeDays(a,a.at,dc==='bold'?'gong':'wei')} 日）`:''}</div>`;
    h+=`<div class="btns">${z in G.prov?`<button class="sm ${a.mis.k==='guard'?'on':''}" onclick="setGuard(${a.id})">镇守${z}</button>`:''}<button class="sm ${a.mis.k==='hold'&&!a.path.length?'on':''}" onclick="setHold(${a.id})">驻守</button>
      <button class="sm" onclick="doSplit(army(${a.id}))">分兵</button>${mates?`<button class="sm" onclick="doMerge(army(${a.id}))">合兵（${mates} 支）</button>`:''}
      <button class="sm" onclick="doReinforce(army(${a.id}),1)">补员 1 万（${fmtW(recruitCost(z))}）</button><button class="sm alt" onclick="doDisband(army(${a.id}))">裁撤</button></div>
      <div class="btns">${G.emp&&G.emp.army===a.id?`<button class="sm" onclick="doHuiluan()">回銮京师</button>`:!G.emp&&stepsBetween(a.at,KINGS,3)<=2?`<button class="sm gold" onclick="doQinzheng(army(${a.id}))">御驾亲征（精力 10）</button>`:''}</div>
      <p class="hint">右键地图：调往该处（行动点 1）；右键敌军：进剿；右键敌城：攻城。仗怎么打，由主将按方略临阵决断——你管不到阵前，除非御驾亲征。旨意送到军前要走驿路。</p>`;}
  return h;
}
function setGuard(id){const a=army(id);if(!a||!spend(1,'mil'))return;a.mis={k:'guard',z:CELLS[a.at].zone};a.path=[];refreshSel();renderOutliner();}
function setHold(id){const a=army(id);if(!a||!spend(1,'mil'))return;a.mis={k:'hold'};a.path=[];refreshSel();renderOutliner();}
function sendHunt(id){const t=army(id);if(!t){toast('敌军已去');return;}if(!spend(1,'mil'))return;const m=G.armies.filter(a=>a.side===1&&!a.disobey).map(a=>({a,d:stepsBetween(a.at,t.at,12)})).sort((x,y)=>x.d-y.d)[0];
  if(!m){toast('无兵可遣');return;}issueOrder(m.a,t.at,{k:'hunt',t:t.id});logMsg(`命${m.a.n}进剿${leaderName(t)}`,'ming');refreshSel();}
function provCard(z,cell){
  const p=G.prov[z],c=cell!=null?CELLS[cell]:null,s=cell!=null?G.cs[cell]:null;
  let h=`<div class="ch"><b>${z}</b><span class="m">${p?`${(p.pop/100).toFixed(1)} 百万口`:'化外'}</span><button class="x" onclick="selectProv(null)">×</button></div>`;
  if(p){const P0=p;{const p=provShown(z),xc=xfOf(z),f=fzOf(z);
    h+=`<div class="lead xf"><span ${xc?`class="clk" onclick="charSheet(${xc.id})"`:''}>${portrait(xc)}</span><div><b>巡抚</b> ${xc?`<a class="clk" onclick="charSheet(${xc.id})">${xc.n}</a> ${facTag(xc.f)}<div>${statLine(xc)}</div><div class="trs">${traitTags(xc)}</div>`:'<span class="m">空缺，署理之人庸碌</span>'}<div class="m">办事成色 ${Math.round(xfEff(z)*100)}%</div></div><button class="sm" onclick="pickXunfu('${z}')">${xc?'更换':'任命'}</button></div>
      <div class="fzr"><span>方针</span>${Object.entries(FZ_POL).map(([k,v])=>`<button class="sm ${f.pol===k?'on':''}" data-tip="fz:${k}" onclick="setFz('${z}','pol','${k}')">${v.n}</button>`).join('')}</div>
      <div class="fzr"><span>钱粮</span>${Object.entries(FZ_TAX).map(([k,v])=>`<button class="sm ${f.tax===k?'on':''}" onclick="setFz('${z}','tax','${k}')">${v.n}</button>`).join('')}</div>${p.hidden?'<div class="m">（此为巡抚奏报之数）</div>':''}`;
    const U=P0.unrest||0,ue=unrestEta(z);
    h+=`<div class="pb"><span data-tip="pm:${z}" class="tipd">民心</span> ${bar(p.mor,100,tone2(p.mor))}<b>${p.mor.toFixed(0)}</b><span data-tip="pg:${z}" class="tipd">存粮</span> ${bar(p.grain,100,tone2(p.grain))}<b>${p.grain.toFixed(0)}</b>
      灾荒 ${bar(p.dis,100,'r')}<b>${p.dis.toFixed(0)}</b>吏治 ${bar(p.gov,100,tone2(p.gov))}<b>${p.gov.toFixed(0)}</b>兼并 ${bar(p.land,100,'y')}<b>${p.land.toFixed(0)}</b><span data-tip="pu:${z}" class="tipd">民变</span> ${bar(U,100,U>60?'r':'y')}<b class="${U>60?'r':''}">${U.toFixed(0)}</b></div>
      ${ue&&U>20?`<div class="uw ${U>60?'hot':''}" data-tip="pu:${z}">⚠ 照此下去约 ${ue} 月后${unrestKind(z)}起事</div>`:''}
      <div class="m">实征 ${(provEff(z)*100).toFixed(0)}% · 岁赋基数 ${PROV_BASE[z].tax} 万两${p.exempt>0?` · <span class="g">蠲免中（${p.exempt} 月）</span>`:''}</div>
      <div class="btns"><button class="sm" onclick="doRelief('${z}')">赈济（${fmtW(reliefCost(z))} 万两）</button><button class="sm" ${p.exempt>0?'disabled':''} onclick="doExempt('${z}')">蠲免一年</button></div>`;}}
  if(c){h+=`<div class="sub"><b>${c.name}</b> <span class="m">${s.o===1?'':SIDE[s.o].n+' · '}城防 ${s.fort} · 守备 ${menStr(s.gar)}${s.sack>0?' · <span class="r">兵燹</span>':''}</span>`;
    if(s.o===1&&p)h+=`<div class="btns">${Object.entries(RECRUIT).map(([t,R])=>`<button class="sm" ${t==='q'&&!canHorse(cell)?'disabled':''} onclick="doRecruit(${cell},1,'${t}')" data-tip="rec:${t}">募${R.n} 1 万（${fmtW(recruitTypeCost(z,1,t))}）</button>`).join('')}<button class="sm" onclick="doFortify(${cell})">修城（${fmtW(15*(1.1-os('gong')*.02))}）</button></div>`;
    const here=G.armies.filter(a=>a.at===cell);if(here.length)h+=here.map(armyRow).join('');
    h+=`</div>`;}
  return h;
}

/* ---------- 皇帝 ---------- */
function renderEmperor(){
  if(!G)return;const age=G.y-1611;
  $('#emperor').innerHTML=`${portrait({emperor:1,kind:'帝',f:'wd',born:1611,st:''},true)}<div><b>朱由检</b> <span class="m">${age} 岁</span>
    <div class="eb"><span>行动</span>${bar(G.energy,G.turn?apMax():100,tone2(G.energy/(G.turn?apMax():100)*100))}<span>健康</span>${bar(G.health,100,tone2(G.health))}<span>皇威</span>${bar(G.auth,100,tone2(G.auth))}<span>猜忌</span>${bar(G.susp,100,'r')}</div></div>`;
}

/* ---------- 事件弹窗 ---------- */
const modalOpen=()=>!$('#modal').classList.contains('off');
function openSheet(html,cls){const S=$('#sheet');S.className='sheet'+(cls?' '+cls:'');S.innerHTML=html;$('#modal').classList.remove('off');}
function closeSheet(){$('#modal').classList.add('off');G.cur=null;updateTop();}
/* 谁来奏事：具名人物 > 该职现任 > 内侍 */
const EV_WHO={wei:'魏忠贤',yuan:'袁崇焕',mao:'袁崇焕',xiyang:'徐光启',dalinghe:'祖大寿',wuyin:'卢象升',songjin:'洪承畴',fanjian:'温体仁',jiaoxiang:'杨嗣昌',
  chengcheng:'@sanbian',ningyuan:'@jiliao',caiyi:'@hu',jisi:'@bing',wuqiao:'@bing',fengyang:'@bing',fengyangBurn:'@bing',qing:'@bing',bingzi:'@bing',
  lianxiang:'@hu',liyan:'@sanbian',fuwang:'@zongli',plague:'@rites',htjDies:'@dongchang',dashun:'@bing',capitalAlarm:'@bing',capitalSiege:'@bing',
  mutiny:'@bing',chapter:'@shoufu',graft:'@yushi',keju:'@rites',jinFall:'@jiliao',peaceLeak:'@yushi',balk:'@bing',kongJin:'@bing',nidang:'@yushi',impeach:'@yushi',sick:'王承恩',doubt:'帝'};
const NEIGUAN={n:'内侍',kind:'宦',f:'hg',born:1600,traits:[],st:'idle'};
function eventSpeaker(id,ctx){
  if(id==='plea'){const a=army(ctx.a);const l=a&&chById(a.lead);if(l)return{c:l,role:`统领${a.n}`};}
  if(ctx&&ctx.a!=null&&EV[id]&&EV[id].who===null){const a=army(ctx.a),l=a&&chById(a.lead);if(l)return{c:l,role:`统领${a.n}`};}
  if(id==='impeach'){const t=G.chars.find(c=>c.off&&c.f===ctx.f&&c.st!=='dead');if(t)return{c:t,role:OFF[t.off].n};}
  const w=EV[id]&&EV[id].who||EV_WHO[id];
  if(w==='帝')return{c:{emperor:1,n:'朱由检',kind:'帝',f:'wd',born:1611,traits:[],st:''},role:'独对孤灯'};
  if(w&&w[0]!=='@'){const c=ch(w);if(c&&!['dead','unborn','defected'].includes(c.st))return{c,role:stName(c)};}
  const off=w&&w[0]==='@'?w.slice(1):'shoufu';const oc=chById(G.off[off]);if(oc)return{c:oc,role:OFF[off].n};
  const wc=ch('王承恩');return wc&&wc.st!=='dead'?{c:wc,role:'司礼监太监'}:{c:NEIGUAN,role:'内侍'};
}
const BADSTAT=/猜忌|流寇|兼并|灾|反对|叛|阻力/;
function fxChips(d){
  if(!d)return'';
  return d.split(/\s*·\s*/).filter(Boolean).map(t=>{const neg=/−|-\d|下降|不满|死|陷|失|覆没|降|丢/.test(t),pos=/\+/.test(t);
    let cls='';if(pos)cls=BADSTAT.test(t)?'r':'g';if(neg)cls=BADSTAT.test(t)?'g':'r';
    return`<span class="${cls}">${t}</span>`;}).join('');
}
const ART='assets/art/';
const ART_POOL={
  court:['departure-herald-palanquin','forbidden-city-zhu-bang','xianzong-lantern-festival','nandu-prosperity-city'],
  war:['pingfan-victory-ming-army','departure-herald-cavalry','ming-gunners-battle-1635','battle-of-ningyuan-1626'],
  sea:['maritime-cartouche-van-der-aa','selden-map-c1620','anti-wokou-scroll-battle'],
  fall:['fall-of-beijing-1644']};
const ART_EV={ningyuan:'battle-of-ningyuan-1626',dashun:'fall-of-beijing-1644',capitalSiege:'fall-of-beijing-1644',dalinghe:'ming-gunners-battle-1635',
  zheng:'maritime-cartouche-van-der-aa',dutch:'selden-map-c1620',haijin:'selden-map-c1620',xiyang:'ming-gunners-battle-1635',chengcheng:'anti-wokou-scroll-battle',
  keju:'xianzong-lantern-festival',yearEnd:'nandu-prosperity-city',chapter:'forbidden-city-zhu-bang'};
function evArt(id,E){
  if(ART_EV[id])return ART+ART_EV[id]+'.jpg';
  const k=(E.kick||'')+(E.title||'');
  const pool=/海|澳门|荷兰|红毛|郑|水师|船/.test(k)?ART_POOL.sea:/兵|军|战|急报|捷报|围|虏|寇|敌|哗变|征|陷|破/.test(k)?ART_POOL.war:ART_POOL.court;
  return ART+pool[hashStr(id)%pool.length]+'.jpg';
}
function showNextEvent(){
  if(!G||!G.queue.length||modalOpen()||G.over)return;
  const q=G.queue.shift();if(!EV[q.id])return;showEvent(q,null);}
function showEvent(q,dk){
  const E=EV[q.id];let text,opts;try{text=E.text(q.ctx);opts=E.opts(q.ctx);}catch(e){console.error(e);return;}
  const D=dk!=null?G.turn.docket[dk]:null;
  if(D&&!D.must)opts=opts.concat([{t:'交部议',d:'下季再奏'+(D.defer?'（不可再拖）':''),gen:'defer',dis:D.defer>=1},{t:'留中不发',d:'皇威 −0.5 · 东林好感 −1',gen:'lapse'}]);
  const by=optBy(opts);G.cur={q,opts,dk,by};
  const hist=HISTORY.some(h=>h.id===q.id&&!h.rep),sp=eventSpeaker(q.id,q.ctx),c=sp.c;
  openSheet(`<div class="stage"><div class="who"><img class="bust" src="${portraitURL(c)}" alt=""><div class="plate"><b>${c.n}</b><span>${sp.role||''}</span>${c.f&&FACTIONS[c.f]&&!c.emperor?facTag(c.f):''}</div></div>
    <div class="say"><div class="kick">${E.kick||''}${hist?' · 史事':''}</div><h2>${E.title}</h2><p class="lead">${text}</p>${E.fore?`<p class="fore">${E.fore}</p>`:''}</div></div>
    <div class="ocards">${opts.map((o,i)=>{const bl=o.dis?'不可再拖':optBlocked(o),b=by[i];return`<button class="ocard ${o.gen?'gen':''}" ${bl?'disabled':''} onclick="chooseOpt(${i})"><i class="kn">${i+1}</i>${o.mod?'<i class="tg">改写历史</i>':o.note?'<i class="tg h">'+o.note+'</i>':''}<b>${o.t}</b>${b?`<div class="by">${OFF[b.k].n}${b.c?' '+b.c.n+' '+facTag(b.c.f):'（空缺）'} 议</div>`:''}<div class="fx">${fxChips(o.d)}</div>${bl?`<div class="r">${bl}</div>`:''}${o.mod?`<div class="mod">${o.mod}</div>`:''}</button>`;}).join('')}</div>${D&&!D.must?'<p class="m dkhint">批阅奏疏耗行动点 2；交部议、留中不耗。</p>':''}`,'scene');
  $('#sheet').style.setProperty('--art',`url(${evArt(q.id,E)})`);
  sfx(q.id.startsWith('capital')||q.id==='mutiny'?'alarm':q.id==='chapter'||q.id==='yearEnd'?'gong':'event');
}
function chooseOpt(i){const c=G.cur;if(!c)return;const o=c.opts[i];if(!o||o.dis||(!o.gen&&optBlocked(o)))return;
  const D=c.dk!=null&&G.turn?G.turn.docket[c.dk]:null;
  if(D&&!D.must&&!o.gen){if(G.energy<2){toast('行动点不足，下季再批');return;}G.energy-=2;}
  const before=G.turn?snapState():null;closeSheet();sfx('choose');
  if(o.gen==='defer')deferDk(D);else if(o.gen==='lapse')lapse(D);
  else{try{o.fx();}catch(e){console.error(e);}if(typeof chronAdd==='function')chronAdd(c.q.id,o);
    const b=c.by&&c.by[i];if(b&&b.c){b.c.loy=Math.min(100,b.c.loy+2);facShift(b.c.f,2);}
    if(c.by)c.by.forEach((x,j)=>{if(j!==i&&x&&x.c&&(!b||!b.c||x.c.f!==b.c.f))facShift(x.c.f,-1);});
    if(D)D.done=1;}
  G.auth=clamp(G.auth,0,100);G.energy=clamp(G.energy,0,100);G.susp=clamp(G.susp,0,100);G.health=clamp(G.health,0,100);
  for(const z in G.prov){const p=G.prov[z];p.mor=clamp(p.mor,0,100);p.grain=clamp(p.grain,0,100);}
  G.ledger=computeLedger();refresh();
  if(before&&!o.gen){const E=EV[c.q.id],ch=diffState(before,snapState()),lb=`「${E.title}」：${o.t}`;G.turn.acts.push({label:lb,ch});showFeedback(lb,ch,c.by&&c.by[i]&&c.by[i].c?`从${OFF[c.by[i].k].n}${c.by[i].c.n}之议`:'');}
  if(D&&G.turn&&!G.queue.length)setTimeout(()=>{if(!modalOpen())openDibao();},60);}

/* ---------- 结局 ---------- */
const ENDS={
  fall:{t:'煤 山',s:'京师陷落。你登上煤山，望见紫禁城火光四起。\n「朕非亡国之君，诸臣皆亡国之臣。」——历史终究没有放过你。',lose:1},
  tumu:{t:'蒙 尘',s:'御营大溃，你被乱军裹挟而去。\n两百年前土木堡的旧事，在你身上又演了一遍——只是这一回，没有于谦了。',lose:1},
  sick:{t:'崩 殂',s:'宵衣旰食，积劳成疾。你没有死在煤山，而是死在了堆满奏章的御案前。\n大明，还要再撑多久？',lose:1},
};
function showEnd(k){
  let E=ENDS[k];if(E&&E.lose&&typeof audDefeat==='function')audDefeat();
  if(k==='survive'){
    const kou=G.armies.filter(a=>a.side===3).reduce((s,a)=>s+a.men,0),own=G.cs.filter(s=>s.o===1).length;
    E=G.flags.jinDead&&kou<5?{t:'中 兴',s:'甲申年过去了。辽东已平，流寇已靖。\n史书上，会给你一个新的庙号。'}
      :has('kaihai')&&(typeof gwHas==='function'&&gwHas('ship')||typeof tjDone==='function'&&tjDone('taiwan'))&&G.tre>150&&own>=105?{t:'开 海 富 国',s:'甲申年过去了。北边的仗还没打完，可泉州、宁波、广州的港口里停满了夹板船，白银一船船运进太仓。\n你没有走历史上那条闭关的路。大明的下一页，写在海上。'}
      :own>=120&&kou<15?{t:'守 成',s:'甲申年过去了，京师犹在，大明国祚得以延续。\n天下虽未太平，你已改写了那一页。'}
      :{t:'残 局',s:'甲申年过去了。京师尚在，然山河破碎，虏寇未平。\n但至少，煤山的那棵树还空着。'};
    if(G.flags.south)E={t:'偏 安',s:G.cs[CID['京师']].o===1?'甲申年过去了。你坐在南京的宫殿里，北京仍在太子手中。\n两京犹在，大明还有半壁江山——和一个能回去的地方。':'甲申年过去了。北京已经不在了，你在南京。\n像南宋一样，大明守住了长江。史书会怎么写这一笔，要看你接下来做什么。'};
    if(!G.flags.south&&KINGS!==CID['京师'])E={t:'行 在',s:`甲申年过去了。你在${CELLS[KINGS].name}的行在里过了年，${G.cs[CID['京师']].o===1?'北京已经收复':'北京还在别人手里'}。\n${G.flags.fled?'城破那夜你没有上煤山，而是选择了活下去。':''}大明还在。`};
  }
  if(k==='fall'&&G.overBy)E={...E,s:E.s.replace('京师陷落。',`${G.overBy}攻破京师。`)};
  if(k==='fall'&&KINGS!==CID['京师']){const n=CELLS[KINGS].name;E={t:n==='南京'?'南 都 倾 覆':'行 在 倾 覆',s:`${G.overBy?G.overBy+'攻破':''}${n}${G.overBy?'。':'陷落。'}你没有死在煤山，而是死在了离煤山千里之外的地方。\n${G.flags.fled?'从北京一路出奔':'迁都'}换来的几年，终究没有换来大明。`,lose:1};}
  const done=Object.values(G.ev).filter(v=>v==='occ').length,chg=Object.values(G.ev).filter(v=>v==='chg').length;
  $('#endsheet').innerHTML=`<div class="kick">${dateStr()}</div><h2 style="color:${E.lose?'#a8322a':'#3a2a1a'}">${E.t}</h2><p class="lead" style="white-space:pre-line">${E.s}</p>
    <div class="stats"><div>在位<b>${(G.day/360).toFixed(1)} 年</b></div><div>史书可信度<b>${done+chg?Math.round(done/(done+chg)*100):100}%</b></div>
    <div>胜 / 败<b>${G.stats.won} / ${G.stats.lost}</b></div><div>大明府镇<b>${G.cs.filter(s=>s.o===1).length} / ${CELLS.length}</b></div><div>难度<b>${(DIFFS[G.diff]||DIFFS.normal).n}</b></div><div>都城<b>${CELLS[KINGS].name}</b></div></div><div class="chronEnd"><h5>明史 · 庄烈帝本纪（新编）</h5>${chronHTML(14)||'<p class="m">此朝无大事可记。</p>'}<p class="zan">${chronVerdict(k,E)}</p><p class="m">${HIST_END}</p></div>${typeof featsHTML==='function'?featsHTML(k):''}
    <div class="foot" style="justify-content:center">${k==='survive'?'<button class="btn alt" onclick="continueReign()">继续统治</button>':''}<button class="btn" onclick="localStorage.removeItem(SAVE_KEY);location.reload()">再 来 一 局</button></div>`;
  $('#end').style.background=`linear-gradient(rgba(18,12,8,.74),rgba(18,12,8,.9)),url(${ART}${E.lose?'fall-of-beijing-1644':'departure-herald-palanquin'}.jpg) center/cover`;
  $('#end').classList.remove('off');
}
function continueReign(){$('#end').classList.add('off');G.over=null;G.paused=!isPlay();}

/* ---------- 总刷新 ---------- */
function refresh(){if(!G)return;updateTop();renderDrawer();renderOutliner();refreshSel();renderEmperor();renderLog();}

/* ---------- 全局提示 ---------- */
document.addEventListener('mouseover',e=>{
  const el=e.target.closest('[data-tip]');const t=$('#tip');if(!el){if(t.dataset.k){t.style.display='none';t.dataset.k='';}return;}
  const k=el.dataset.tip;let h='';
  if(k.startsWith('trait:')){const n=k.slice(6);h=`<b>${n}</b><br>${TRAITS[n]?.d||''}`;}
  else if(k.startsWith('off:')){const o=OFF[k.slice(4)];h=`<b>${o.n}</b><br>${o.d}<br><span class="m">看重：${STAT[o.stat]}</span>`;}
  else if(k.startsWith('fac:')){const f=k.slice(4);h=`<b>${FACTIONS[f].n}</b><br>${FACTIONS[f].d}`;}
  else if(k.startsWith('st:'))h=STANCE_TIP[k.slice(3)];
  else if(k.startsWith('doc:')){const d=DOC[k.slice(4)];h=`<b>${d.n}</b><br>${d.tip}`;}
  else if(k.startsWith('fz:')){const d=FZ_POL[k.slice(3)];h=`<b>${d.n}</b><br>${d.d}`;}
  else if(k.startsWith('rec:')){const R=RECRUIT[k.slice(4)];h=`<b>${R.n}</b><br>${R.d}<br><span class="m">${Math.round(R.days/30)} 月成军 · 饷 ×${(R.mix.b+R.mix.q*1.8+R.mix.h*1.3).toFixed(1)}</span>`;}
  else if(k.startsWith('feat:')){const f=FEATS.find(x=>x.id===k.slice(5));h=f?`<b>${f.n}</b><br>${f.d}`:'';}
  else if(k.startsWith('pm:'))h=morTip(k.slice(3));
  else if(k.startsWith('pg:'))h=grainTip(k.slice(3));
  else if(k.startsWith('pu:'))h=unrestTip(k.slice(3));
  else if(k.startsWith('ref:')){const r=REF[k.slice(4)];const opp=Object.entries(r.opp||{}).map(([f,v])=>`${FACTIONS[f].n}${v}`).join(' ');h=`<b>${r.n}</b><br>${r.d}<br><span class="m">${r.cost} 万两 · ${r.mo} 月${opp?' · 反对：'+opp:''}</span>`;}
  else if(WAR_TIP[k])h=WAR_TIP[k];
  else if(TIPS[k]&&G)h=TIPS[k]();
  if(!h)return;t.innerHTML=h;t.dataset.k=k;t.style.display='block';
  const r=el.getBoundingClientRect(),tr=t.getBoundingClientRect();
  t.style.left=clamp(r.left,8,innerWidth-tr.width-8)+'px';t.style.top=(r.bottom+tr.height+8>innerHeight?r.top-tr.height-6:r.bottom+6)+'px';
});

/* ---------- 控制 ---------- */

addEventListener('keydown',e=>{
  if(!G||!G.started)return;if(e.target.tagName==='INPUT')return;
  if(e.code==='Space'||e.key==='Enter'&&!modalOpen()){e.preventDefault();if(!modalOpen())endTurn();}
  else if(/^Digit[1-5]$/.test(e.code)){const n=+e.code.slice(5);if(modalOpen()&&G.cur&&G.cur.opts[n-1])chooseOpt(n-1);}
  else if(e.key==='b'||e.key==='B'){if(!modalOpen()&&G.turn)openDibao();}
  else if(e.key==='Escape'){if(modalOpen()&&!G.cur)closeSheet();else{G.sel=null;refreshSel();}}
  else if(e.key==='m'||e.key==='M'){const ks=['pol','mor','grain','dis','gov','land'];setMode(ks[(ks.indexOf(mapMode)+1)%ks.length]);}
});
function setMode(k){mapMode=k;document.querySelectorAll('#modes button').forEach(b=>b.classList.toggle('on',b.dataset.m===k));const L=$('#legend');if(L&&!L.classList.contains('off')){L.classList.add('off');toggleLegend();}}
$('#modes').innerHTML=[['pol','疆域'],['mor','民心'],['grain','存粮'],['dis','灾荒'],['gov','吏治'],['land','兼并'],['unr','民变']].map(([k,n])=>`<button data-m="${k}" class="${k==='pol'?'on':''}" onclick="setMode('${k}')">${n}</button>`).join('')+`<button onclick="toggleLegend()">图例</button>`;
function toggleLegend(){const L=$('#legend');if(!L.classList.contains('off')){L.classList.add('off');return;}
  L.innerHTML=mapMode==='pol'?`<b>图例 · 疆域</b><div class="lg2">${sw(SIDE[1].fill,'大明')}${sw('#a3a8a2','后金',1)}${sw(SIDE[3].fill,'流寇')}${sw(SIDE[4].fill,'察哈尔')}${sw(SIDE[0].fill,'蒙古诸部')}${sw(SIDE[5].fill,'朝鲜（大明藩属）')}${sw(SIDE[7].fill,'土司')}${sw('rgba(140,40,20,.45)','遭兵燹',1)}</div><div class="lg2 m">${sw('#c0392b','红星：京城')}${sw('#7a1a10','方块：边镇关隘')}${sw('#6b2e1c','粗线：长城')}${sw('#6e502e','虚线：省界')}</div><span class="m">军旗：红为官军，其余为敌；敌军数字是探报约数，发淡为旧消息。</span>`
    :`<b>图例 · ${{mor:'民心',grain:'存粮',dis:'灾荒',gov:'吏治',land:'兼并',unr:'民变进度'}[mapMode]}</b><div class="lg2">${sw('rgb(196,92,70)','红：糟糕')}${sw('rgb(226,214,150)','淡黄：良好')}</div><span class="m">只给大明本土着色。换模式后再点一次「图例」更新。</span>`;
  L.classList.remove('off');}
$('#tabs').innerHTML=TABS.map(([k,n])=>`<button data-k="${k}" onclick="openTab('${k}')">${n}</button>`).join('');

/* ---------- 开局流程 ---------- */
function playIntro(){
  $('#title').classList.add('off');$('#intro').classList.remove('off');
  const bg=$('#introbg');bg.style.backgroundImage=`url(${ART}departure-herald-palanquin.jpg)`;setTimeout(()=>bg.classList.add('on'),400);
  const L=$('#lines');L.innerHTML=INTRO.map(t=>`<p>${t}</p>`).join('');
  const ps=[...L.children];let i=0,timer=0;
  const next=()=>{if(i<ps.length){ps[i++].classList.add('on');timer=setTimeout(next,1400);}else $('#introgo').textContent='点击 · 登基';};
  next();
  $('#intro').onclick=()=>{if(i<ps.length){clearTimeout(timer);ps.forEach(p=>p.classList.add('on'));i=ps.length;$('#introgo').textContent='点击 · 登基';return;}
    $('#intro').classList.add('off');startPlay(true);};
}
function startPlay(fresh){
  document.body.classList.remove('titling');G.started=true;
  if(fresh){turnInit();checkEvents();G.paused=true;saveGame(true);}else turnMigrate();
  refresh();if(!fresh&&G.turn.docket.some(d=>!d.done))openDibao();
}
$('#t-new').onclick=()=>{tone(1,.001);
  if(hasSave()&&!confirm(`开新局会覆盖现有存档（${saveMetaText()}）。确定吗？`))return;
  const D=$('#t-diff');D.innerHTML=Object.entries(DIFFS).map(([k,v])=>`<button class="${k==='normal'?'primary':''}" data-d="${k}">${v.n}<small>${v.sub}</small></button>`).join('')+`<button class="back" data-d="">返 回</button>`;
  $('#title .btns').classList.add('off');D.classList.remove('off');
  D.onclick=e=>{const b=e.target.closest('button');if(!b)return;
    if(!b.dataset.d){D.classList.add('off');$('#title .btns').classList.remove('off');return;}
    D.classList.add('off');$('#title .btns').classList.remove('off');localStorage.removeItem(SAVE_KEY);localStorage.removeItem(SAVE_KEY+'-meta');newGame(b.dataset.d);playIntro();};
};
$('#t-tut').onclick=()=>{tone(1,.001);startTutorial();};
function titleSave(){const has=hasSave(),L=$('#t-load');L.classList.toggle('off',!has);L.classList.toggle('primary',has);$('#t-new').classList.toggle('primary',!has);
  if(has)L.innerHTML=`继 续 游 戏<small>${saveMetaText()}</small>`;}
$('#t-load').onclick=()=>{if(loadGame()){$('#title').classList.add('off');startPlay(false);toast('读档完成 · 按空格继续');}};
$('#t-how').onclick=()=>{$('#title').classList.add('off');openSheet(`<div class="kick">玩法</div><h2>如何当皇帝</h2><div class="lead">
  <p>· 第一次玩，先点标题页的<b>教学</b>，一季之内带你走一遍。地图颜色看左下「<b>图例</b>」。</p>
  <p>· <b>回合</b>：一季一回合。季初看<b>邸报</b>——上季国势涨落、你的诏令办成了几分、送到的军报、在途之事、御案上待批的奏疏。然后花<b>行动点</b>理政（任免、调兵、定方略、下诏、改革、批奏疏都要点数，用不完不留）。点<b>结束本季</b>（或空格），地图推演九十日，期间你插不上手。</p>
  <p>· <b>御案</b>：大事（史事、兵变、京师被围）必须裁决才能结束本季；寻常奏疏可批、可交部议拖一季、可留中不发。每个方案都由某位大臣提出——用了谁的主意，谁和他的派系就高兴，没被采纳的就失落。</p>
  <p>· <b>兵事</b>：你只定主将与<b>方略</b>（坚壁固守、稳扎稳打、激进进攻、穷追猛打），仗由主将临阵决断。刚愎者会违令浪战，主抚老迈者会逗留不进，知兵者见势不妙会自己撤。只有<b>御驾亲征</b>时，你才能在阵前亲自指挥。</p>
  <p>· <b>地方</b>：每省设<b>巡抚</b>（此处简为一员），你定方针（剿、抚、赈；加征、照常、蠲免），办成几分看他的本事与操守。贪墨的巡抚会截留赈银、粉饰奏报。</p>
  <p>· <b>军情</b>：军报按路程迟到，辽东、陕西的胜负可能下一季才知道；败将会谎报大捷，事后才可能被御史揭穿。敌军只显示探报的约数与最后侦得的位置。</p>
  <p>· <b>国势</b>：顶栏的总分，合财政、军力、民心、疆土、朝政、外患六项。每道旨意下去，屏幕下方会告诉你它让什么变了多少。</p>
  <p>· <b>朝廷</b>：任免内阁、六部、内廷、督抚。每个人有能力、派系、性格和忠诚。用错人，钱收不上来，改革推不动，边将会降敌。</p>
  <p>· <b>国库</b>：太仓银按月进出。入不敷出，各军就欠饷；欠饷三月，就会哗变。内帑是你的私房钱。</p>
  <p>· <b>改革</b>：军政、财政、民生三系，各从三道奏议里择一推行——番薯、西洋大炮、开海、清丈……有的是当世能臣的主张，有的是你的现代知识。</p>
  <p>· <b>天下</b>：各省有民心、存粮、灾荒、吏治、兼并。小冰河期旱蝗不断，存粮见底就生民变。赈济、蠲免、募兵、修城都在地图上点省份。</p>
  <p>· <b>军务</b>：点军旗选中军团，<b>右键</b>任何地方调兵——行军、进剿、攻城，连出关直捣沈阳（盛京）都行。但要算粮道：出了本朝疆土，随军粮草一天天见底；冬天的关外会冻死人；山地走得慢、守方占便宜；旨意要靠驿马送到军前。胜算太低时将领会上疏请缓，你可以准奏、严旨催战，或赐尚方宝剑。也可以<b>御驾亲征</b>。</p>
  <p>· <b>兵种</b>：每支军队由骑、步、火器组成。平原利骑，山地利步；火器在守城、结阵坚守时最狠，能挡住骑兵冲锋，但梅雨天打不响。所以对八旗，最好凭坚城、用火器，而不是出城野战。募兵时可选步卒、骑兵（只能在北方边地招）或火器营。</p>
  <p>· <b>粮草</b>：军粮按「日」计，在本境每天补足。出境后靠粮道转运：离本境越远补得越少、脚价越贵，地图上选中军队可以看到金色的粮道。敌军挡在粮道上就会断粮。断粮后军队逃散、战力大减。可以花银子急运粮，或就地征粮（伤民心）。围城也是比粮：城中存粮吃光，城就守不住了。</p>
  <p>· <b>军饷</b>：每支军队可定半饷、足饷或厚饷。太仓不够时先发正在打仗的军队，其余欠着。欠饷两月开始逃亡，三月以上会劫掠地方、哗变，四月以上不奉调。补发欠饷可以从太仓或内帑出；大战前发内帑<b>犒赏三军</b>，士气大涨。</p>
  <p>· <b>四夷</b>：天下不止后金。察哈尔林丹汗是后金西边的劲敌，给市赏他就替你牵制八旗，不给就来抢宣大；朝鲜是藩属，后金迟早东征，助饷借兵可保它不倒，朝鲜一降皮岛也守不住；东南海上郑芝龙、刘香劫掠闽粤，可剿可抚；贵州水西安邦彦造反未平；澳门葡人可买红夷大炮，荷兰人求互市。在「四夷」页看好感、下手段，地图上各家疆土各有颜色。</p>
  <p>· <b>群臣 · 诏令</b>：对任何人下旨——召对、赏赐、廷杖、下狱、抄家、处斩。对天下下诏——罪己、勋戚输饷、查抄晋商、遣税监、与后金密议和款。一言立效，代价随后就到。</p>
  <p>· <b>史册</b>：你记得的历史。提前布防，或让它不再发生。</p>
  <p>· <b>天机</b>：穿越者的金手指。<b>先知</b>——趁李自成、张献忠还没起事先下手，按名单访遍未来的名臣，预修蓟镇、预囤大旱之粮，提防日后的降将；<b>格物</b>——玻璃、香皂、水泥、复式记账、刺刀、夹板船……一样样造出来；<b>雷霆</b>——募天子亲军、诏狱大索贪官、削藩、微服私访、经略台湾。</p>
  <p>· <b>难度</b>：登基时可选「宽仁」「史实」「天亡」。<b>南迁</b>：崇祯十三年后（或京师危急时），可在诏令中「议南迁」——京师从此不是死地，但南京一失便是终局，北方人心也会离散。</p>
  <p>· <b>快捷键</b>：空格结束本季，B 打开邸报；有奏疏时按 1–5 直接选择。右上 ♪ 开关声音。</p>
  <p>· 京师陷落、或你积劳而崩，即告失败。撑过甲申（1644），便改写了结局。结局时结算<b>成就</b>，历代累计。</p>
  <p class="m" style="font-size:12px;margin-top:10px">素材：画作与人像为公有领域藏品（经 Wikimedia Commons）；音乐 Kevin MacLeod（incompetech.com）、elerya，CC BY 3.0；音效 Gravity Sound（CC BY 4.0）、Vinrax、Fun Gi Development（CC BY 3.0）及 OpenGameArt CC0 作者；字体马善政、思源宋体（OFL）。详见 assets/CREDITS.md。</p></div>
  <div class="foot"><span></span><button class="btn" onclick="closeSheet();$('#title').classList.remove('off')">知 道 了</button></div>`);};
$('#b-save').onclick=()=>saveGame();
$('#b-fit').onclick=()=>{fitCamera();};
$('#b-end').onclick=()=>endTurn();$('#b-dibao').onclick=()=>{if(G.turn&&!isPlay())openDibao();};

/* ---------- 主循环 ---------- */
let last=performance.now(),acc=0,uiT=0,lastM=-1;
function frame(now){
  const raw=Math.min(1,(now-last)/1000),dt=Math.min(.1,raw);last=now;
  if(G&&G.started&&!G.over){
    const T=G.turn;
    if(T&&T.phase==='play'&&(modalOpen()||(G.urgentQ&&G.urgentQ.length))){acc=0;
      if(!modalOpen()&&G.urgentQ.length){G.queue.unshift(G.urgentQ.shift());showNextEvent();toast('急报打断推演');}}
    else if(T&&T.phase==='play'){
      acc+=raw;const step=playStep();let n=0;
      while(acc>=step&&n<40&&!G.over&&T.left>0){acc-=step;safeDay();T.left--;routeQueue();n++;}
      G.dayFrac=clamp(acc/step,0,1);
      if(T.left<=0&&!G.over){acc=0;finishPlay();}
    }else if(!modalOpen()&&G.queue.length)showNextEvent();
    if(G.m!==lastM){lastM=G.m;refresh();}
    uiT-=dt;if(uiT<=0){uiT=.4;updateTop();renderOutliner();if(G.sel&&!document.querySelector('#selcard:hover'))refreshSel();}
  }
  draw(now);
  if(FV)drawFight(now);
  requestAnimationFrame(frame);
}
resize();addEventListener('resize',resize);
newGame();
titleSave();
requestAnimationFrame(frame);
