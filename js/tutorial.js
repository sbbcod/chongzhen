'use strict';
/* =========================================================
   崇祯 · 教学关：用一季的时间认识地图、理政、打仗
   一步一步来：每步高亮一处，等你真的做了才往下走。
   ========================================================= */
let TUT=null;
const tutArmy=()=>G.armies.find(a=>a.side===1&&a.n==='三边兵');
const tutFoe=()=>G.tut&&army(G.tut.foe);
function cellRect(id){const c=CELLS[id];let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  for(const p of c.outline){const[x,y]=w2s(p.x,p.y);x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
  return{x:x0,y:y0,w:x1-x0,h:y1-y0};}
function armyRect(a){if(!a)return null;const p=armyPos(a),[x,y]=w2s(p.x,p.y);return{x:x-30,y:y-18,w:60,h:36};}
function sw(c,t,hatch){return`<div class="li"><span class="sw${hatch?' h':''}" style="--c:${c}"></span><span>${t}</span></div>`;}

const TUT_STEPS=[
  {t:'欢迎来到教学关',
   x:()=>`这一关陪你过完<b>第一季</b>（三个月），认识地图、理政和打仗。<br>每一步会高亮一处地方，照着做就会自动进入下一步。随时可以点右上「跳过教学」。`,next:1},
  {t:'御案上的大事',el:'#sheet',skip:()=>!G.cur,
   x:()=>`刚登基，御案上就有一件大事。<br>每个方案下面写着<b>谁提议的</b>、<b>会改变什么</b>（绿色变好，红色变坏）。用了谁的主意，谁和他的派系就高兴。<br><b>选一个方案。</b>`,
   wait:()=>!G.cur},
  {t:'每道旨意的效果',el:'#actfb',skip:()=>$('#actfb').classList.contains('off'),
   x:()=>`每次下旨，屏幕下方都会告诉你<b>它让什么变了多少</b>。季初的邸报里还会再列一遍。`,next:1},
  {t:'顶栏：家底',el:'#top',
   x:()=>`从左到右：<b>太仓银</b>（国库，打仗赈灾都靠它）、<b>内帑</b>（皇帝私房钱）、<b>皇威</b>（低了政令不行）、<b>行动点</b>（本季还能办几件事）、<b>国势</b>（综合国力，点开看详情）、<b>猜忌</b>、<b>天下民心</b>、<b>官军</b>总数。<br>鼠标停在任何数字上都有解释。`,next:1},
  {t:'地图上的颜色',big:1,
   x:()=>`<div class="lg2">${sw(SIDE[1].fill,'<b>大明</b> 本朝疆土')}${sw('#a3a8a2','<b>后金</b>（灰底斜线）',1)}${sw(SIDE[3].fill,'<b>流寇</b>占据之地')}${sw(SIDE[4].fill,'<b>察哈尔</b>蒙古')}${sw(SIDE[0].fill,'其他<b>蒙古</b>诸部')}${sw(SIDE[5].fill,'<b>朝鲜</b>：大明藩属，外围朱红虚线')}${sw(SIDE[7].fill,'西南<b>土司</b>叛军')}${sw('rgba(140,40,20,.45)','红斜线：刚遭兵燹之地',1)}</div>
     <div class="lg2 m">${sw('#c0392b','红星：京城')}${sw('#7a1a10','方块：边镇、关隘')}${sw('#6b2e1c','褐色粗线：长城')}${sw('#6e502e','虚线：省界')}</div>冬天北方会蒙上一层白霜，行军更难。`,next:1},
  {t:'地图模式',el:'#modes',
   x:()=>`地图还能换成别的视角。<b>点「民心」</b>看看各省民心。`,wait:()=>mapMode==='mor'},
  {t:'民心图',el:'#modes',
   x:()=>`<b>越红越糟，越淡越好。</b>陕西已经红了——大旱，饥民遍地，流寇就从这里起来。存粮、灾荒、吏治、兼并也是同样的看法。<br><b>点「疆域」</b>回到势力图。`,wait:()=>mapMode==='pol'},
  {t:'军旗',rect:()=>armyRect(tutFoe()),enter(){const f=tutFoe();if(f)focusCell(f.at,2.2);},
   x:()=>`地图上的小旗是军队，数字是兵力。<b>红旗是官军</b>，<b>黄褐色旗是流寇</b>。<br>敌军只显示<b>探子报来的约数</b>（「~」表示估计）；颜色发淡的是旧消息，人可能早走了。<br>同州（澄城一带）刚冒出一股流寇。`,next:1},
  {t:'选中军团',rect:()=>armyRect(tutArmy()),enter(){const a=tutArmy();if(a)focusCell(a.at,2.2);},
   x:()=>`这是驻守陕西的<b>三边兵</b>。<b>左键点它的军旗</b>选中。`,wait:()=>{const a=tutArmy();return a&&G.sel&&G.sel.k==='army'&&G.sel.id===a.id;}},
  {t:'方略：仗由主将打',el:'#selcard',
   x:()=>`右下是军团卡：兵力、士气、粮草、主将。<br>你<b>管不到阵前</b>，只能定「方略」——坚壁固守、稳扎稳打、激进进攻、穷追猛打——仗由主将按方略、凭本事去打。只有御驾亲征时才能亲自指挥。<br><b>点「激进进攻」。</b>`,
   wait:()=>{const a=tutArmy();return a&&docOf(a)==='bold';}},
  {t:'进攻',rect:()=>{const f=tutFoe();return f?cellRect(seenOf(f)?.at??f.at):null;},
   x:()=>`现在<b>右键点击流寇所在的同州</b>（触屏：直接点那里）。花 1 点行动点。旨意要走驿路送到军前，几天后军团才会出发。<br>右键空地是调动，右键敌军是进剿，右键敌城是攻城。`,
   wait:()=>{const a=tutArmy(),f=tutFoe();return!a||!f||a.mis.k==='hunt'||a.path.length>0||a.at===f.at||!!a.pend;}},
  {t:'省份与巡抚',rect:()=>cellRect(CID['西安']),
   x:()=>`再看地方。<b>左键点陕西的任意一府</b>（比如西安），看省情。`,wait:()=>G.sel&&G.sel.k==='prov'&&G.sel.z==='陕西'},
  {t:'定方针',el:'#selcard',
   x:()=>`每省设<b>巡抚</b>（此处简为一员）。你只定<b>方针</b>（剿、抚、赈；加征、照常、蠲免），办成几分看巡抚的本事和操守——贪官会截留赈银。<br>陕西大旱，<b>点「赈济为先」。</b>`,
   wait:()=>fzOf('陕西').pol==='zhen'},
  {t:'各部',el:'#tabs',
   x:()=>`左边是朝廷各部：<b>朝廷</b>任免大臣、<b>诏令</b>下旨、<b>国库</b>看收支、<b>改革</b>、<b>军务</b>、<b>天下</b>各省、<b>四夷</b>邻国……以后慢慢看。`,next:1},
  {t:'行动点',el:'[data-tip="energy"]',
   x:()=>`以上每件事都花<b>行动点</b>，分三类：<b>政务</b>（大字）、<b>财计</b>和<b>军务</b>（小字）。调兵、方略用军务点，赈济用财计点，不够了从政务里补。户部、兵部尚书越能干，财计、军务点越多。用不完<b>不会留到下季</b>。`,next:1},
  {t:'结束本季',el:'#b-end',
   x:()=>`事办完了，<b>点「结束本季」</b>（或按空格）。地图会推演九十天：军队自己走、自己打，灾荒、民变照常发生。这期间你插不上手。`,wait:()=>G.turn.phase==='play'},
  {t:'推演中……',el:'#playbar',
   x:()=>`看地图：三边兵正在去同州的路上。远方的军报要走驿路，会<b>晚到</b>——有时下一季才知道胜负，败将还会谎报大捷。`,wait:()=>G.turn.phase==='plan'},
  {t:'邸报',el:'#sheet',skip:()=>!modalOpen(),
   x:()=>`每季开头是<b>邸报</b>：国势涨落、你的诏令办成了几分、送到的军报、在途之事，最下面是<b>御案</b>上待批的奏疏。<br>标红的大事必须批完才能结束下一季；寻常奏疏可批、可交部议拖一季、可留中不发。`,next:1},
  {t:'教学完成',big:1,
   x:()=>`你已经会了：看地图、选军团、定方略、进攻、定方针、结束本季、看邸报。<br>记住两点：<b>钱</b>和<b>民心</b>。没钱就发不了饷，兵会哗变；民心一垮，流寇遍地。<br>这一局可以接着玩下去，也可以回标题正式登基。`,
   btns:`<button class="primary" onclick="tutEnd(true)">接着玩这一局</button><button onclick="tutEnd(false)">回到标题</button>`},
];

function startTutorial(){
  newGame('easy');G.tut={i:0};
  $('#title').classList.add('off');
  // 教学用的一股流寇：王二起于澄城（属西安府，此处为同州），兵少，三边兵可胜
  const f=spawnRebel(CID['同州'],1.2,'王二');f.seen={at:f.at,men:f.men,day:G.day};G.tut.foe=f.id;
  const a=tutArmy();if(a){a.men=Math.max(a.men,6);a.mor=Math.max(a.mor,70);}
  startPlay(true);setMode('pol');
  if(!$('#tut')){const d=document.createElement('div');d.id='tut';d.innerHTML='<div class="hole"></div><div class="card"></div>';document.body.appendChild(d);}
  $('#tut').classList.remove('off');TUT={i:-1};tutGo(0);requestAnimationFrame(tutLoop);
}
function tutGo(i){
  while(i<TUT_STEPS.length&&TUT_STEPS[i].skip&&TUT_STEPS[i].skip())i++;
  TUT.i=i;G.tut.i=i;const S=TUT_STEPS[i];if(!S)return tutEnd(true);
  if(S.enter)S.enter();
  const c=$('#tut .card');
  c.innerHTML=`<div class="n">教学 ${i+1} / ${TUT_STEPS.length}${i<TUT_STEPS.length-1?'<a onclick="tutEnd(true,true)">跳过教学</a>':''}</div><h4>${S.t}</h4><div class="x">${S.x()}</div>`+
    (S.btns?`<div class="b">${S.btns}</div>`:S.next?`<div class="b"><button class="primary" onclick="tutGo(TUT.i+1)">下一步 ▸</button></div>`:`<div class="b m">（照着做，自动进入下一步）</div>`);
  c.classList.toggle('big',!!S.big);sfx&&sfx('select');
}
function tutTarget(S){
  if(S.rect)return S.rect();
  if(S.el){const e=$(S.el);if(!e||e.offsetParent===null&&getComputedStyle(e).position!=='fixed')return null;const r=e.getBoundingClientRect();if(!r.width)return null;return{x:r.left,y:r.top,w:r.width,h:r.height};}
  return null;
}
function tutLoop(){
  if(!TUT)return;
  const S=TUT_STEPS[TUT.i];if(!S)return;
  if(S.wait&&S.wait()){tutGo(TUT.i+1);requestAnimationFrame(tutLoop);return;}
  const h=$('#tut .hole'),c=$('#tut .card'),r=tutTarget(S),vw=innerWidth,vh=innerHeight,pad=6;
  if(r){h.style.display='block';const L=Math.max(3,r.x-pad),T=Math.max(3,r.y-pad),R=Math.min(vw-3,r.x+r.w+pad),B=Math.min(vh-3,r.y+r.h+pad);Object.assign(h.style,{left:L+'px',top:T+'px',width:Math.max(10,R-L)+'px',height:Math.max(10,B-T)+'px'});}
  else h.style.display='none';
  $('#tut').classList.toggle('dim',!r);
  const cw=c.offsetWidth,ch=c.offsetHeight;let x,y;
  if(!r||S.big){x=(vw-cw)/2;y=Math.max(70,(vh-ch)/2-40);}
  else if(r.h>vh*.45){x=vw-cw-10;y=52;}
  else{x=r.x+r.w/2-cw/2;y=r.y+r.h+pad+12;
    if(y+ch>vh-8)y=r.y-pad-12-ch;
    if(y<60){y=Math.max(60,Math.min(vh-ch-8,r.y));x=r.x+r.w+pad+14;if(x+cw>vw-8)x=r.x-pad-14-cw;}}
  c.style.left=Math.max(8,Math.min(vw-cw-8,x))+'px';c.style.top=Math.max(8,Math.min(vh-ch-8,y))+'px';
  requestAnimationFrame(tutLoop);
}
function tutEnd(keep,skipped){
  TUT=null;const d=$('#tut');if(d)d.classList.add('off');
  if(!G)return;delete G.tut;
  if(keep){if(skipped)toast('已跳过教学 · 这一局可以接着玩');return;}
  location.reload();
}
