'use strict';
/* =========================================================
   崇祯 · 地图绘制与操作
   ========================================================= */
const $=s=>document.querySelector(s);
const FONT='"Songti SC","STSong","Noto Serif SC","Source Han Serif SC","SimSun",serif';
const cv=$('#map'),ctx=cv.getContext('2d');
const lo=document.createElement('canvas'),lctx=lo.getContext('2d');
const hi=document.createElement('canvas'),hctx=hi.getContext('2d');
let DPR=1,staticKey='',mapMode='pol';
const cam={s:1,x:0,y:0,fit:1};
const px=v=>v/cam.s,s2w=(x,y)=>[(x-cam.x)/cam.s,(y-cam.y)/cam.s],w2s=(x,y)=>[x*cam.s+cam.x,y*cam.s+cam.y];

const BG={};
(function buildBG(){
  const b=M.bg,P2=s=>new Path2D(s);
  BG.land=P2(b.land);BG.coast=b.coast.map(P2);BG.lakes=P2(b.lakes);
  BG.other=Object.fromEntries(Object.entries(b.other).map(([k,v])=>[k,P2(v)]));
  BG.zones=Object.fromEntries(Object.entries(b.zones).map(([k,v])=>[k,P2(v)]));
  BG.rivers=b.rivers.map(([r,p])=>[r,P2(p)]);
  BG.grat=P2(b.grat.join(''));
  const line=pts=>{const p=new Path2D();pts.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y));return p;};
  BG.wall=line(b.wall);BG.lwall=line(b.lwall);
  BG.sea=new Path2D();for(const[i,j]of M.sea){const a=M.cells[i],c=M.cells[j];BG.sea.moveTo(a.cx,a.cy);BG.sea.lineTo(c.cx,c.cy);}
})();
function resize(){
  DPR=Math.min(2,window.devicePixelRatio||1);
  for(const c of[cv,lo,hi]){c.width=Math.round(innerWidth*DPR);c.height=Math.round(innerHeight*DPR);}
  if(!cam.init){fitCamera();cam.init=1;}staticKey='';
}
function fitCamera(){
  const b=BBOX,vw=innerWidth,vh=innerHeight;
  const pl=vw<900?10:70,pr=vw<900?10:250,pt=64,pb=40,bw=b.x1-b.x0,bh=b.y1-b.y0;
  cam.fit=Math.min((vw-pl-pr)/bw,(vh-pt-pb)/bh);cam.s=cam.fit*1.25;
  const fx=CELLS[KINGS].cx-60,fy=CELLS[KINGS].cy+140;
  cam.x=pl+(vw-pl-pr)/2-fx*cam.s;cam.y=pt+(vh-pt-pb)/2-fy*cam.s;
}
function focusCell(id,zoom){const c=CELLS[id];if(zoom)cam.s=Math.max(cam.s,cam.fit*zoom);
  const vw=innerWidth,vh=innerHeight;cam.x=(vw-250)/2+40-c.cx*cam.s;cam.y=vh/2-c.cy*cam.s;}
const grain=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),im=g.createImageData(256,256);
  for(let i=0;i<im.data.length;i+=4){const v=Math.random()*255;im.data[i]=120+v*.3;im.data[i+1]=95+v*.25;im.data[i+2]=60+v*.2;im.data[i+3]=Math.random()*26;}
  g.putImageData(im,0,0);return c;})();
const mkHatch=(bg,ln)=>{const c=document.createElement('canvas');c.width=c.height=10;const g=c.getContext('2d');
  if(bg){g.fillStyle=bg;g.fillRect(0,0,10,10);}g.strokeStyle=ln;g.lineWidth=1.3;g.beginPath();g.moveTo(-2,12);g.lineTo(12,-2);g.stroke();return c;};
const hatchJ=mkHatch('#a3a8a2','rgba(31,43,51,.45)'),hatchS=mkHatch(null,'rgba(140,40,20,.45)');
let patJ=null,patS=null;
function mtn(s,x,y,k){
  s.save();s.translate(x,y);s.scale(k,k);
  s.beginPath();s.moveTo(-11,0);s.lineTo(-3,-11);s.lineTo(1,-6);s.lineTo(4,-9);s.lineTo(11,0);s.closePath();s.fillStyle='rgba(214,197,155,.92)';s.fill();
  s.beginPath();s.moveTo(-3,-11);s.lineTo(-1,0);s.lineTo(-11,0);s.closePath();s.fillStyle='rgba(184,162,113,.8)';s.fill();
  s.beginPath();s.moveTo(-11,0);s.lineTo(-3,-11);s.lineTo(1,-6);s.lineTo(4,-9);s.lineTo(11,0);s.strokeStyle='#5e4a33';s.lineWidth=1;s.stroke();
  s.restore();
}
function renderStatic(){
  const b=M.bg;
  for(const[s,c]of[[lctx,lo],[hctx,hi]]){s.setTransform(1,0,0,1,0,0);s.clearRect(0,0,c.width,c.height);s.setTransform(DPR*cam.s,0,0,DPR*cam.s,DPR*cam.x,DPR*cam.y);}
  const s=lctx;const[x0,y0]=s2w(0,0),[x1,y1]=s2w(innerWidth,innerHeight);
  const g=s.createRadialGradient(M.W/2,M.H*.4,100,M.W/2,M.H*.4,M.W);g.addColorStop(0,'#d3d6c6');g.addColorStop(1,'#b5bba9');
  s.fillStyle=g;s.fillRect(x0,y0,x1-x0,y1-y0);
  s.strokeStyle='rgba(110,130,122,.5)';s.lineWidth=px(1);
  BG.coast.forEach((p,i)=>{s.globalAlpha=[.45,.3,.18][i];s.stroke(p);});s.globalAlpha=1;
  s.strokeStyle='rgba(140,130,110,.35)';s.lineWidth=px(.8);s.stroke(BG.grat);
  s.fillStyle='#e3d5b3';s.fill(BG.land);s.strokeStyle='#5e4a33';s.lineWidth=px(1.3);s.stroke(BG.land);
  const OF={蒙古:'#ddd0aa',乌斯藏:'#dccfb0',青海:'#ded2b2',叶尔羌:'#e0d3ae',女真诸部:'#d9d2b6',朝鲜:'#e2d8bc',日本:'#e2d8bc',大员:'#e0d6ba'};
  s.setLineDash([px(5),px(3)]);s.strokeStyle='rgba(122,106,85,.8)';s.lineWidth=px(.9);
  for(const k in BG.other){s.fillStyle=OF[k]||'#e0d6ba';s.fill(BG.other[k]);s.stroke(BG.other[k]);}
  s.setLineDash([]);
  s.fillStyle='rgba(160,138,96,.5)';for(const[x,y]of b.dots){s.beginPath();s.arc(x,y,1,0,TAU);s.fill();}
  s.textAlign='center';s.textBaseline='middle';
  s.font=`${px(19)}px ${FONT}`;s.fillStyle='rgba(107,90,69,.6)';for(const k in b.olab)s.fillText(k,b.olab[k][0],b.olab[k][1]);
  s.font=`italic ${px(18)}px ${FONT}`;s.fillStyle='rgba(86,112,122,.7)';for(const k in b.seas)s.fillText(k,b.seas[k][0],b.seas[k][1]);
  s.font=`${px(11)}px ${FONT}`;s.fillStyle='rgba(107,90,69,.85)';
  for(const k in b.foreign){const[x,y]=b.foreign[k];s.beginPath();s.arc(x,y,px(3),0,TAU);s.strokeStyle='#6b5a45';s.lineWidth=px(1.1);s.stroke();s.fillText(k,x,y-px(10));}
  s.globalCompositeOperation='multiply';s.globalAlpha=.9;s.setTransform(1,0,0,1,0,0);s.fillStyle=s.createPattern(grain,'repeat');s.fillRect(0,0,lo.width,lo.height);
  s.globalCompositeOperation='source-over';s.globalAlpha=1;
  const h=hctx;
  h.fillStyle='rgba(183,196,191,.95)';h.fill(BG.lakes);h.strokeStyle='#6a8aa0';h.lineWidth=px(.8);h.stroke(BG.lakes);
  h.lineCap='round';h.lineJoin='round';h.strokeStyle='rgba(95,130,153,.9)';
  for(const[r,p]of BG.rivers){h.lineWidth=Math.max(.5,(7-r)*.42);h.stroke(p);}
  for(const[x,y,k]of b.mts.slice().sort((a,b)=>a[1]-b[1]))mtn(h,x,y,k*.9);
  h.strokeStyle='#6b2e1c';h.lineWidth=3.4;h.stroke(BG.wall);h.setLineDash([2.5,2.5]);h.strokeStyle='#d9c49a';h.lineWidth=1.2;h.stroke(BG.wall);h.setLineDash([]);
  h.setLineDash([7,4]);h.strokeStyle='rgba(107,46,28,.7)';h.lineWidth=2.2;h.stroke(BG.lwall);h.setLineDash([]);
  h.setLineDash([3,5]);h.strokeStyle='rgba(86,112,122,.8)';h.lineWidth=1.6;h.stroke(BG.sea);h.setLineDash([]);
}
let terr=[],terrKey='';
function rebuildTerritory(){
  terr={};for(const k of SIDES)terr[k]={fill:new Path2D(),border:new Path2D(),n:0};
  for(const c of CELLS){const o=G.cs[c.id].o,T=terr[o];T.n++;T.fill.addPath(c.path);
    for(const e of c.edges){const nb=e.j>=0?G.cs[e.j]:null;if(nb&&nb.o===o)continue;
      e.pts.forEach((p,i)=>i?T.border.lineTo(p.x,p.y):T.border.moveTo(p.x,p.y));}}
}
const ramp=(t,a,b)=>{t=clamp(t,0,1);return`rgb(${Math.round(lerp(a[0],b[0],t))},${Math.round(lerp(a[1],b[1],t))},${Math.round(lerp(a[2],b[2],t))})`;};
const BAD=[196,92,70],GOOD=[226,214,150];
function modeColor(z){
  if(!G.prov[z])return null;const p=provShown(z);
  if(mapMode==='mor')return ramp(p.mor/80,BAD,GOOD);
  if(mapMode==='grain')return ramp(p.grain/70,BAD,GOOD);
  if(mapMode==='land')return ramp(1-p.land/80,BAD,GOOD);
  if(mapMode==='gov')return ramp((p.gov-20)/60,BAD,GOOD);
  if(mapMode==='dis')return ramp(1-p.dis/60,BAD,GOOD);
  if(mapMode==='unr')return ramp(1-(p.unrest||0)/90,BAD,GOOD);
  return null;
}
let HIT=[],NORTH_PATH=null;
function draw(now){
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#1a1510';ctx.fillRect(0,0,cv.width,cv.height);
  if(!G)return;
  const key=[cam.s,cam.x,cam.y,cv.width,cv.height].join('|');
  if(key!==staticKey){renderStatic();staticKey=key;}
  ctx.drawImage(lo,0,0);
  ctx.setTransform(DPR*cam.s,0,0,DPR*cam.s,DPR*cam.x,DPR*cam.y);
  ctx.lineJoin='round';ctx.lineCap='round';
  const tk=G.cs.map(s=>s.o).join('');if(tk!==terrKey){rebuildTerritory();terrKey=tk;}
  if(!patJ){patJ=ctx.createPattern(hatchJ,'repeat');patS=ctx.createPattern(hatchS,'repeat');}
  for(const f of SIDES){const T=terr[f];if(!T.n)continue;
    if(f===2){ctx.fillStyle=patJ;ctx.globalAlpha=.95;ctx.fill(T.fill);ctx.globalAlpha=1;}
    else if(f===1&&mapMode!=='pol'){for(const c of CELLS)if(G.cs[c.id].o===1){ctx.fillStyle=modeColor(c.zone)||SIDE[1].fill;ctx.fill(c.path);}}
    else{ctx.fillStyle=SIDE[f].fill;ctx.globalAlpha=.92;ctx.fill(T.fill);ctx.globalAlpha=1;}}
  if(season()==='冬'){if(!NORTH_PATH){NORTH_PATH=new Path2D();for(const c of CELLS)if(isNorthZ(c.zone))NORTH_PATH.addPath(c.path);}
    ctx.fillStyle='rgba(250,252,255,.16)';ctx.fill(NORTH_PATH);}
  // 兵燹
  ctx.fillStyle=patS;for(const c of CELLS)if(G.cs[c.id].sack>0&&G.cs[c.id].o===1)ctx.fill(c.path);
  ctx.strokeStyle='rgba(122,96,60,.35)';ctx.lineWidth=px(.7);for(const c of CELLS)ctx.stroke(c.path);
  ctx.setLineDash([px(5),px(3)]);ctx.strokeStyle='rgba(110,80,46,.85)';ctx.lineWidth=px(1.2);
  for(const z in BG.zones)ctx.stroke(BG.zones[z]);ctx.setLineDash([]);
  ctx.drawImage(hi,0,0,hi.width,hi.height,...s2w(0,0),innerWidth/cam.s,innerHeight/cam.s);
  for(const f of SIDES){if(!f)continue;const T=terr[f];if(!T.n)continue;
    ctx.save();ctx.clip(T.fill);ctx.strokeStyle=SIDE[f].band;ctx.globalAlpha=.32;ctx.lineWidth=px(10);ctx.stroke(T.border);ctx.restore();
    ctx.strokeStyle=SIDE[f].band;ctx.lineWidth=px(1.7);ctx.stroke(T.border);
    if(f===5){const fall=G.dip&&G.dip.kor.fallen;ctx.setLineDash([px(6),px(4)]);ctx.strokeStyle=fall?SIDE[2].band:SIDE[1].band;ctx.globalAlpha=.85;ctx.lineWidth=px(1.6);
      ctx.stroke(T.border);ctx.setLineDash([]);ctx.globalAlpha=1;}}
  // 选中省份
  if(G.sel&&G.sel.k==='prov'){
    ctx.globalAlpha=.14+.06*Math.sin(now/200);ctx.fillStyle='#fff6d8';for(const i of ZCELLS[G.sel.z]||[])ctx.fill(CELLS[i].path);ctx.globalAlpha=1;
    ctx.setLineDash([px(6),px(4)]);ctx.lineDashOffset=-px(now/40);ctx.strokeStyle='#7a1a10';ctx.lineWidth=px(2.4);
    if(BG.zones[G.sel.z])ctx.stroke(BG.zones[G.sel.z]);ctx.setLineDash([]);
    if(G.sel.cell!=null){ctx.strokeStyle='#7a1a10';ctx.lineWidth=px(2);ctx.stroke(CELLS[G.sel.cell].path);}}
  if(G.hover!=null&&!(G.sel&&G.sel.k==='prov'&&G.sel.cell===G.hover)){ctx.strokeStyle='rgba(58,42,26,.7)';ctx.lineWidth=px(1.6);ctx.stroke(CELLS[G.hover].path);}
  drawLabels(now);
  drawSieges(now);
  drawArmies(now);
  drawSiegeTags(now);
}
function star(x,y,r){ctx.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r*.45:r;ctx.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr);}ctx.closePath();}
function drawLabels(now){
  ctx.textAlign='center';ctx.textBaseline='middle';
  const zoom=cam.s/cam.fit;
  if(zoom<2.4){ctx.font=`${px(zoom<1.4?18:21)}px ${FONT}`;ctx.fillStyle='rgba(90,63,34,.5)';
    for(const z in M.bg.zlab){if(z==='漠南')continue;const[x,y]=M.bg.zlab[z];ctx.fillText(z.split('').join(' '),x,y);}}
  const kl=M.bg.olab['朝 鲜'];if(kl&&G.dip&&terr[5]&&terr[5].n&&zoom<3){const fall=G.dip.kor.fallen;
    ctx.font=`${px(zoom<1.4?18:20)}px ${FONT}`;ctx.fillStyle='rgba(42,90,52,.7)';ctx.fillText('朝 鲜',kl[0],kl[1]);
    ctx.font=`${px(12)}px ${FONT}`;ctx.fillStyle=fall?SIDE[2].ink:SIDE[1].seal;ctx.fillText(fall?`已附${G.jin.name}`:'大明藩属',kl[0],kl[1]+px(18));}
  const showName=zoom>=1.6;
  for(const c of CELLS){const s=G.cs[c.id],x=c.cx,y=c.cy;
    if(c.type==='capital'){star(x,y,px(7));ctx.fillStyle=s.o===2?'#26343e':'#c0392b';ctx.fill();ctx.strokeStyle='#3a1a10';ctx.lineWidth=px(.9);ctx.stroke();}
    else if(c.type==='outpost'||c.wall){const k=px(c.type==='outpost'?4:3);ctx.fillStyle=SIDE[s.o].ink;ctx.fillRect(x-k,y-k,k*2,k*2);ctx.fillStyle='#efe3c6';ctx.fillRect(x-k*.45,y-k*.45,k*.9,k*.9);}
    else{ctx.beginPath();ctx.arc(x,y,px(2.2),0,TAU);ctx.fillStyle=SIDE[s.o].ink;ctx.globalAlpha=.7;ctx.fill();ctx.globalAlpha=1;}
    if(showName||c.type==='capital'){
      ctx.font=`${px(c.type==='capital'?13:11)}px ${FONT}`;ctx.lineWidth=px(3);ctx.strokeStyle='rgba(239,227,198,.9)';
      const ny=y+px(c.type==='capital'?15:11);ctx.strokeText(c.name,x,ny);ctx.fillStyle=s.o===1?'#3a1a10':SIDE[s.o].ink;ctx.fillText(c.name,x,ny);}
  }
}
function drawSieges(now){
  // 被围之城：整块地闪红，城外一圈红环
  for(let i=0;i<G.cs.length;i++){const s=G.cs[i];if(!s.siege)continue;const mine=s.o===1&&hostile(1,s.siege.side),c=CELLS[i];
    const k=.5+.5*Math.sin(now/(mine?220:400)),col=mine?'168,40,30':'40,60,120',big=i===KINGS&&mine;
    ctx.fillStyle=`rgba(${col},${(mine?.16:.08)+(mine?.14:.05)*k})`;ctx.fill(c.path);
    ctx.save();ctx.strokeStyle=`rgba(${col},${.55+.4*k})`;ctx.lineWidth=px(big?3.2:2.2);ctx.setLineDash([px(5),px(3)]);ctx.lineDashOffset=-now/60;
    ctx.beginPath();ctx.arc(c.cx,c.cy,px(big?24:17)+px(2)*k,0,Math.PI*2);ctx.stroke();ctx.restore();}
  for(let i=0;i<G.cs.length;i++){const s=G.cs[i];
    const fx=G.battleFx&&G.battleFx[i]>=G.day-1;
    if(G.fights&&G.fights[i]){drawClash(i,now);continue;}
    if(!s.siege&&!fx)continue;
    const c=CELLS[i],pulse=.6+.4*Math.sin(now/130);
    ctx.save();ctx.translate(c.cx,c.cy-px(16));ctx.globalAlpha=pulse;ctx.strokeStyle=fx?'#a8322a':SIDE[s.siege.side].seal;ctx.lineWidth=px(2.4);
    const r=px(6);ctx.beginPath();ctx.moveTo(-r,-r);ctx.lineTo(r,r);ctx.moveTo(r,-r);ctx.lineTo(-r,r);ctx.stroke();ctx.restore();ctx.globalAlpha=1;
    if(s.siege&&!fx){const w=px(26),h=px(3.5),x=c.cx-w/2,y=c.cy-px(27);ctx.fillStyle='rgba(58,42,26,.5)';ctx.fillRect(x,y,w,h);ctx.fillStyle=SIDE[s.siege.side].seal;ctx.fillRect(x,y,w*s.siege.prog/100,h);}
  }
}
// 围城标签画在军旗之上，免得被挡住
function drawSiegeTags(now){
  for(let i=0;i<G.cs.length;i++){const s=G.cs[i];if(!s.occ||s.o!==1||s.siege)continue;const c=CELLS[i],ok=occGarrison(i)>=occNeed(i),t=occTag(i)+(ok?'':' · 无兵');
    ctx.font=`bold ${px(10)}px ${FONT}`;const w=ctx.measureText(t).width+px(8),h=px(14),x=c.cx-w/2,y=c.cy+px(18);
    ctx.globalAlpha=ok?.85:.7+.3*Math.sin(now/250);ctx.fillStyle=ok?'#8a6a20':'#a8281e';ctx.fillRect(x,y,w,h);ctx.fillStyle='#fff6e0';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(t,c.cx,y+h/2+px(.5));ctx.globalAlpha=1;}
  for(let i=0;i<G.cs.length;i++){const s=G.cs[i];if(!s.siege)continue;const mine=s.o===1&&hostile(1,s.siege.side);if(!mine&&s.siege.side!==1)continue;
    const c=CELLS[i],big=i===KINGS&&mine,t=`${mine?(big?'都城被围':'被围'):'围城'} ${s.siege.prog.toFixed(0)}%`;
    ctx.font=`bold ${px(big?13:11)}px ${FONT}`;const w=ctx.measureText(t).width+px(10),h=px(big?19:16),x=c.cx-w/2,y=c.cy+px(big?27:20);
    ctx.globalAlpha=mine?.8+.2*Math.sin(now/220):.85;ctx.fillStyle=mine?'#a8281e':'#2c3c64';ctx.fillRect(x,y,w,h);ctx.strokeStyle='#f2dcae';ctx.lineWidth=px(1);ctx.strokeRect(x,y,w,h);
    ctx.fillStyle='#fff6e0';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(t,c.cx,y+h/2+px(.5));ctx.globalAlpha=1;}
}
function drawClash(i,now){
  const c=CELLS[i],F=G.fights[i],x=c.cx,y=c.cy-px(18),r=px(11),p=.5+.5*Math.sin(now/110);
  ctx.save();ctx.translate(x,y);
  ctx.globalAlpha=.25+.25*p;ctx.fillStyle='#ff6a30';ctx.beginPath();ctx.arc(0,0,r*(1.35+.25*p),0,TAU);ctx.fill();ctx.globalAlpha=1;
  ctx.fillStyle=F.side===2?'#2a2a3a':'#5a3a1a';ctx.strokeStyle='#f0c060';ctx.lineWidth=px(1.6);ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill();ctx.stroke();
  const sw=now/160;ctx.strokeStyle='#f4ead2';ctx.lineWidth=px(2.2);ctx.lineCap='round';
  for(const d of[-1,1]){ctx.save();ctx.rotate(d*(.75+.18*Math.sin(sw)));ctx.beginPath();ctx.moveTo(0,r*.75);ctx.lineTo(0,-r*.7);ctx.stroke();ctx.beginPath();ctx.moveTo(-r*.28,r*.42);ctx.lineTo(r*.28,r*.42);ctx.stroke();ctx.restore();}
  if(Math.sin(sw*2)>.6){ctx.fillStyle='#ffd070';for(let k=0;k<4;k++){const a=k*1.6+now/90;ctx.fillRect(Math.cos(a)*r*.35-px(1),-r*.55+Math.sin(a)*r*.2,px(2),px(2));}}
  ctx.restore();
}
function fightIconAt(sx,sy){if(!G||!G.fights)return null;const[wx,wy]=s2w(sx,sy);
  for(const k in G.fights){const c=CELLS[k];if(Math.hypot(wx-c.cx,wy-(c.cy-px(18)))<px(13))return +k;}return null;}
function armyPos(a){
  if(!a.path.length||a.hop<=0)return{x:CELLS[a.at].cx,y:CELLS[a.at].cy};
  const n=a.path[0],tot=hopDays(a.at,n,speedOf(a)),t=clamp((a.hop+(G.paused?0:G.dayFrac||0))/tot,0,1),m=midOf(a.at,n),A=CELLS[a.at],B=CELLS[n];
  return t<.5?{x:lerp(A.cx,m.x,t*2),y:lerp(A.cy,m.y,t*2)}:{x:lerp(m.x,B.cx,t*2-1),y:lerp(m.y,B.cy,t*2-1)};
}
function orderPreview(a,cell,p){
  let days=0,pv=a.at;for(const j of p){days+=hopDays(pv,j,speedOf(a));pv=j;}
  const delay=orderDelay(a),foe=G.armies.some(b=>b.at===cell&&hostile(1,b.side)),s=G.cs[cell];
  const L=[[`${foe?'进剿':hostile(1,s.o)&&s.o!==0?'攻城':'行军'} · 约 ${Math.ceil(days)} 日${delay?`（另需驿递 ${delay} 日）`:''}`,'#3a1a10']];
  if(foe){const r=oddsAt(a,cell);L.push([oddsText(r),r>=1.2?'#2f6a3a':r>=.8?'#7a5a10':'#a8322a']);}
  else if(s.o===2||s.o===3)L.push([`围困约 ${siegeDays(a,cell,'wei')} 日 · 强攻约 ${siegeDays(a,cell,'gong')} 日`,'#7a2418']);
  if(s.o!==1){const d=mingDist()[cell],dr=supplyDrain(a,cell),food=Math.max(0,(a.food??FOOD_CAP)-days*.3),left=dr>0?Math.floor(food/dr):999;
    L.push([d>6?`远离本境，无粮道 · 军粮约支 ${left} 日`:dr>0?`粮道 ${d} 程，补不足耗 · 到后约支 ${left} 日`:`粮道 ${d} 程，补给可继`,left<25?'#a8322a':'#5a4a2a']);}
  if(foe){const f=fieldNote(a,cell);if(f.length)L.push([f.join(' · '),'#2a4a6a']);}
  if(RUG[cell])L.push([RUGN[RUG[cell]]+' · 行军迟缓、守方得利','#5a4a2a']);
  const block=p.slice(0,-1).filter(j=>G.cs[j].o===2||G.cs[j].o===3).map(j=>CELLS[j].name);
  if(block.length)L.push([`途经敌城 ${block.slice(0,3).join('、')}，须先攻下`,'#a8322a']);
  return L;
}
function drawArmies(now){
  HIT=[];
  const stack={};let preview=null;
  const selA=G.sel&&G.sel.k==='army'?army(G.sel.id):null;
  if(selA&&selA.side===1){
    // 行军路线
    const pts=[armyPos(selA)];let prev=selA.at;for(const j of selA.path){const m=midOf(prev,j);pts.push(m,{x:CELLS[j].cx,y:CELLS[j].cy});prev=j;}
    if(pts.length>1){ctx.setLineDash([px(7),px(5)]);ctx.lineDashOffset=-px(now/30);ctx.strokeStyle=SIDE[selA.side].seal;ctx.lineWidth=px(2.2);
      ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();ctx.setLineDash([]);}
    if(selA.side===1&&selA.line&&selA.line.d>0){      // 粮道
      const P=selA.line.path;ctx.setLineDash([px(2),px(4)]);ctx.lineDashOffset=px(now/50);ctx.strokeStyle='rgba(176,128,40,.9)';ctx.lineWidth=px(2.6);
      ctx.beginPath();P.forEach((c,i)=>i?ctx.lineTo(CELLS[c].cx,CELLS[c].cy):ctx.moveTo(CELLS[c].cx,CELLS[c].cy));ctx.stroke();ctx.setLineDash([]);
      const e=CELLS[P[P.length-1]];ctx.font=`${px(11)}px ${FONT}`;ctx.lineWidth=px(3);ctx.strokeStyle='rgba(246,236,214,.9)';ctx.strokeText('粮',e.cx+px(9),e.cy-px(6));ctx.fillStyle='#8a5a10';ctx.fillText('粮',e.cx+px(9),e.cy-px(6));}
    if(selA.pend){const c=CELLS[selA.pend.cell];ctx.setLineDash([px(2),px(4)]);ctx.strokeStyle='rgba(122,36,24,.55)';ctx.lineWidth=px(1.6);ctx.beginPath();ctx.moveTo(CELLS[selA.at].cx,CELLS[selA.at].cy);ctx.lineTo(c.cx,c.cy);ctx.stroke();ctx.setLineDash([]);}
    if(selA.side===1&&G.hover!=null&&G.hover!==selA.at){const p=findPath(selA,G.hover);
      if(p){ctx.setLineDash([px(3),px(5)]);ctx.strokeStyle='rgba(58,42,26,.6)';ctx.lineWidth=px(1.6);ctx.beginPath();let pv=selA.at;ctx.moveTo(CELLS[pv].cx,CELLS[pv].cy);
        for(const j of p){const m=midOf(pv,j);ctx.lineTo(m.x,m.y);ctx.lineTo(CELLS[j].cx,CELLS[j].cy);pv=j;}ctx.stroke();ctx.setLineDash([]);
        preview=()=>{const lines=orderPreview(selA,G.hover,p),c=CELLS[G.hover];ctx.font=`${px(12)}px ${FONT}`;
        const bw=Math.max(...lines.map(([t])=>ctx.measureText(t).width))+px(16),bh=px(15*lines.length+8),bx=c.cx-bw/2,by=c.cy+px(20);
        ctx.fillStyle='rgba(30,20,10,.3)';ctx.fillRect(bx+px(2),by+px(2),bw,bh);ctx.fillStyle='rgba(246,236,214,.96)';ctx.fillRect(bx,by,bw,bh);
        ctx.strokeStyle='#8a6a3a';ctx.lineWidth=px(1);ctx.strokeRect(bx,by,bw,bh);
        lines.forEach(([t,col],i)=>{ctx.fillStyle=col;ctx.fillText(t,c.cx,by+px(11+i*15));});};}}
  }
  const k=Math.max(.75,Math.min(1.25,cam.s/cam.fit/1.4));
  for(const a of G.armies){
    const sn=seenOf(a);if(!sn)continue;const stale=!sn.fresh;
    const p=stale?{x:CELLS[sn.at].cx,y:CELLS[sn.at].cy}:armyPos(a),key=(stale?sn.at:a.at)+'_'+(!stale&&a.path.length&&a.hop>0?a.path[0]:'');const n=stack[key]=(stack[key]||0)+1;
    const x=p.x+px((n-1)*6*k),y=p.y-px(14*k)-px((n-1)*16*k);
    const S=SIDE[a.side],t=a.side===1?menStr(a.men):(stale?'?':'')+roughMen(sn.men).replace('约 ','~');ctx.font=`${px(11.5*k)}px ${FONT}`;ctx.globalAlpha=stale?.55:1;
    const w=Math.max(px(26*k),ctx.measureText(t).width+px(12*k)),h=px(15*k);
    ctx.fillStyle='rgba(30,20,10,.35)';ctx.fillRect(x-w/2+px(1.5),y-h/2+px(1.5),w,h);
    ctx.fillStyle=S.seal;ctx.fillRect(x-w/2,y-h/2,w,h);
    // 士气条
    ctx.fillStyle='rgba(0,0,0,.35)';ctx.fillRect(x-w/2,y+h/2-px(2.4*k),w,px(2.4*k));
    if(a.side===1){ctx.fillStyle=a.mor>60?'#a8d88a':a.mor>30?'#f3d26b':'#ef7a62';ctx.fillRect(x-w/2,y+h/2-px(2.4*k),w*a.mor/100,px(2.4*k));}
    ctx.fillStyle='#f6ecd8';ctx.fillText(t,x,y-px(1));
    if(a.side===1&&a.arrears>0){ctx.fillStyle='#ef7a62';ctx.beginPath();ctx.arc(x+w/2,y-h/2,px(3.5),0,TAU);ctx.fill();}
    if(a.side===1&&a.food!=null&&a.food<45){ctx.fillStyle='rgba(0,0,0,.35)';ctx.fillRect(x-w/2,y+h/2,w,px(2.4*k));ctx.fillStyle=a.food>20?'#c9a050':'#d0583c';ctx.fillRect(x-w/2,y+h/2,w*a.food/FOOD_CAP,px(2.4*k));}
    const badge=(txt,bx,bg)=>{ctx.font=`${px(9*k)}px ${FONT}`;ctx.fillStyle=bg;ctx.beginPath();ctx.arc(bx,y-h/2,px(6*k),0,TAU);ctx.fill();ctx.fillStyle='#fff6d8';ctx.fillText(txt,bx,y-h/2+px(.5));ctx.font=`${px(11.5*k)}px ${FONT}`;};
    if(G.emp&&G.emp.army===a.id)badge('御',x-w/2,'#c8941c');
    else if(a.side===1&&chById(a.lead)?.sword)badge('剑',x-w/2,'#3a2a1a');
    if(a.pend)badge('旨',x+w/2,'#7a2418');
    else if(a.side===1&&a.line===null&&Math.sin(now/200)>0)badge('断',x+w/2,'#a8322a');
    if(selA===a){ctx.strokeStyle='#f3d26b';ctx.lineWidth=px(2);ctx.strokeRect(x-w/2-px(2),y-h/2-px(2),w+px(4),h+px(4));}
    if(cam.s/cam.fit>1.5||selA===a){const nm=a.side===1?a.n:leaderName(a);ctx.font=`${px(10)}px ${FONT}`;ctx.lineWidth=px(3);ctx.strokeStyle='rgba(244,234,210,.92)';
      ctx.strokeText(nm,x,y-h/2-px(7));ctx.fillStyle=S.ink;ctx.fillText(nm,x,y-h/2-px(7));}
    ctx.globalAlpha=1;const[sx,sy]=w2s(x,y);HIT.push({x:sx,y:sy,w:w*cam.s/2+4,h:h*cam.s/2+4,id:a.id});
  }
  if(preview)preview();
}

/* ---------- 输入 ---------- */
function cellAt(sx,sy){
  const[x,y]=s2w(sx,sy);ctx.save();ctx.setTransform(1,0,0,1,0,0);let hit=null;
  for(const c of CELLS){const b=c.bb;if(x<b.x0||x>b.x1||y<b.y0||y>b.y1)continue;if(ctx.isPointInPath(c.path,x,y)){hit=c.id;break;}}
  ctx.restore();return hit;
}
function armyAt(sx,sy){for(let i=HIT.length-1;i>=0;i--){const h=HIT[i];if(Math.abs(sx-h.x)<=h.w&&Math.abs(sy-h.y)<=h.h)return army(h.id);}return null;}
function selectArmy(a){G.sel=a?{k:'army',id:a.id}:null;refreshSel();}
function selectProv(id){if(id==null){G.sel=null;refreshSel();return;}const z=CELLS[id].zone;G.sel={k:'prov',z,cell:id};refreshSel();}
function orderTo(a,cell){commandArmy(a,cell);refreshSel();}
let P=null,pinch=null,tipT=0;
const PT=new Map();
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('pointerdown',e=>{
  if(!G)return;PT.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(PT.size>=2){const[a,b]=[...PT.values()],mx=(a.x+b.x)/2,my=(a.y+b.y)/2,[wx,wy]=s2w(mx,my);pinch={d:Math.hypot(a.x-b.x,a.y-b.y)||1,s:cam.s,wx,wy};P=null;return;}
  if(e.button===2){const sel=G.sel&&G.sel.k==='army'?army(G.sel.id):null;const c=cellAt(e.clientX,e.clientY);
    if(sel&&sel.side===1&&c!=null)orderTo(sel,c);return;}
  if(e.button!==0)return;
  P={id:e.pointerId,x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY,moved:false,touch:e.pointerType!=='mouse'};
  try{cv.setPointerCapture(e.pointerId);}catch(_){}
});
cv.addEventListener('pointermove',e=>{
  if(!G)return;if(PT.has(e.pointerId))PT.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch){if(PT.size>=2){const[a,b]=[...PT.values()],mx=(a.x+b.x)/2,my=(a.y+b.y)/2;cam.s=clamp(pinch.s*Math.hypot(a.x-b.x,a.y-b.y)/pinch.d,cam.fit*.8,cam.fit*6);cam.x=mx-pinch.wx*cam.s;cam.y=my-pinch.wy*cam.s;}return;}
  G.hover=cellAt(e.clientX,e.clientY);
  if(P){if(!P.moved&&Math.hypot(e.clientX-P.x,e.clientY-P.y)>(P.touch?10:5))P.moved=true;
    if(P.moved){cam.x+=e.clientX-P.lx;cam.y+=e.clientY-P.ly;}P.lx=e.clientX;P.ly=e.clientY;}
  cv.className=P&&P.moved?'pan':'';
  $('#tip').style.display='none';clearTimeout(tipT);
  if(!P&&e.pointerType==='mouse'){const x=e.clientX,y=e.clientY;tipT=setTimeout(()=>showTip(x,y),450);}
});
const endPtr=e=>{
  PT.delete(e.pointerId);if(pinch){if(!PT.size)pinch=null;return;}
  if(!P||P.id!==e.pointerId)return;
  const fi=!P.moved?fightIconAt(e.clientX,e.clientY):null;
  if(fi!=null){if(G.fightHide)delete G.fightHide[fi];openFight(fi);sfx('select');P=null;return;}
  if(!P.moved){const a=armyAt(e.clientX,e.clientY);
    if(a){selectArmy(a);sfx('select');}
    else{const c=cellAt(e.clientX,e.clientY);
      const sel=G.sel&&G.sel.k==='army'?army(G.sel.id):null;
      if(P.touch&&sel&&sel.side===1&&c!=null&&c!==sel.at)orderTo(sel,c);
      else{selectProv(c);if(c!=null)sfx('select');}}}
  P=null;cv.className='';
};
cv.addEventListener('pointerup',endPtr);
cv.addEventListener('pointercancel',e=>{PT.delete(e.pointerId);if(!PT.size)pinch=null;P=null;});
cv.addEventListener('pointerleave',()=>{if(G)G.hover=null;$('#tip').style.display='none';});
cv.addEventListener('wheel',e=>{e.preventDefault();const[wx,wy]=s2w(e.clientX,e.clientY);
  cam.s=clamp(cam.s*Math.exp(-e.deltaY*.0015),cam.fit*.8,cam.fit*6);cam.x=e.clientX-wx*cam.s;cam.y=e.clientY-wy*cam.s;},{passive:false});
function showTip(x,y){
  if(!G||G.hover==null)return;const t=$('#tip');
  const a=armyAt(x,y);let h;
  if(a)h=armyTip(a);
  else{const c=CELLS[G.hover],s=G.cs[c.id],p=G.prov[c.zone]?provShown(c.zone):null;
    h=`<b>${c.name}</b>　<span class="m">${c.zone}${c.type==='capital'?' · 首府':c.type==='outpost'?' · 边镇':c.wall?' · 边墙':''}</span><br>${s.o===1?'':s.o===5?(G.dip&&G.dip.kor.fallen?`朝鲜 · 已附${G.jin.name}`:'朝鲜 · 大明藩属'):SIDE[s.o].n==='后金'?G.jin.name:SIDE[s.o].n}`;
    h+=`城防 ${s.fort}　守备 ${menStr(s.gar)}　<span class="m">${RUGN[RUG[c.id]]}</span>`;
    if(s.sack>0)h+=`<br><span class="r">兵燹之后，${s.sack} 月难复</span>`;
    if(p)h+=`<br>${c.zone}：民心 ${p.mor.toFixed(0)} · 存粮 ${p.grain.toFixed(0)} · 吏治 ${p.gov.toFixed(0)}`;
    if(s.siege)h+=`<br><span class="r">${SIDE[s.siege.side].n}围城 ${s.siege.prog.toFixed(0)}%</span>`;}
  t.innerHTML=h;t.style.display='block';
  const r=t.getBoundingClientRect();t.style.left=Math.min(innerWidth-r.width-8,x+16)+'px';t.style.top=Math.min(innerHeight-r.height-8,y+16)+'px';
}
function armyTip(a){
  const S=SIDE[a.side];if(a.side!==1){const s=seenOf(a);return`<b>${leaderName(a)}</b>　<span class="m">${a.side===2?G.jin.name:S.n}</span><br>探报：${s?roughMen(s.men):'不详'}${s&&!s.fresh?`<br><span class="m">${Math.round(s.age/30)} 月前侦得于${CELLS[s.at].name}，今已不知去向</span>`:''}<br>${mixText(mixOf(a))}`;}
  return`<b>${a.side===1?a.n:leaderName(a)}</b>　<span class="m">${a.side===2?G.jin.name:S.n}${a.side===1?' · '+leaderName(a):''}</span><br>兵 ${menStr(a.men)} · 训练 ${a.q.toFixed(0)} · 士气 ${a.mor.toFixed(0)}<br>战力 ${power(a).toFixed(1)}${a.side===1&&a.food!=null?` · 粮 ${Math.floor(a.food)} 日`:''}<br>${mixText(mixOf(a))}${a.arrears?`<br><span class="r">欠饷 ${a.arrears} 月</span>`:''}${a.side===1&&!a.line?'<br><span class="r">粮道被断</span>':''}${a.pend?`<br><span class="m">旨意在途，${a.pend.due-G.day} 日后到</span>`:''}`;
}
