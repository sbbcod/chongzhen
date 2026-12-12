'use strict';
/* =========================================================
   崇祯 · 人物画像：程序绘制的半身像（官服、甲胄、内官、洋人、天子）
   每人按姓名、年龄、身份生成一张，缓存为图片。
   ========================================================= */
const PORT_CACHE=new Map();
const hashStr=s=>{let h=2166136261;for(const ch of String(s)){h^=ch.codePointAt(0);h=Math.imul(h,16777619);}return h>>>0;};
function shadeHex(h,a){const n=parseInt(h.slice(1),16);const c=v=>Math.max(0,Math.min(255,v+a));return`rgb(${c(n>>16)},${c(n>>8&255)},${c(n&255)})`;}
const ROBE={dl:'#2f5a4a',yd:'#3a3236',zd:'#7a4a1e',xq:'#8a2232',hg:'#4a2e5a',wd:'#2a4466'};
// 存世画像（公有领域，见 assets/CREDITS.md）；其余人物用程序绘制
const REAL_PORT={'袁崇焕':'yuan-chonghuan','孙承宗':'sun-chengzong','徐光启':'xu-guangqi','洪承畴':'hong-chengchou','史可法':'shi-kefa',
  '皇太极':'hong-taiji','努尔哈赤':'nurhaci','吴三桂':'wu-sangui','秦良玉':'qin-liangyu','孙传庭':'sun-chuanting'};
function portraitURL(c){
  if(c&&c.emperor&&typeof paintEmperor==='function'){const ag=G?G.y-1611:17,k='御容|'+[20,26,27,30,31].filter(t=>ag>=t).length;   // 天子御容另画
    if(!PORT_CACHE.has(k))PORT_CACHE.set(k,paintEmperor(ag));return PORT_CACHE.get(k);}
  if(c&&!c.emperor&&REAL_PORT[c.n])return`assets/portraits/${REAL_PORT[c.n]}.jpg`;
  const age=c.emperor?(G?G.y-1611:17):(G?G.y-c.born:40);
  const ageBand=age<32?0:age<45?1:age<56?2:age<66?3:4;
  const key=(c.emperor?'帝':c.n)+'|'+ageBand+'|'+(c.st==='dead'?1:0);
  if(PORT_CACHE.has(key))return PORT_CACHE.get(key);
  const url=renderPortrait(c,ageBand);PORT_CACHE.set(key,url);return url;
}
function renderPortrait(c,ageBand){
  const W=240,H=220,cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');
  const h=hashStr(c.n||'帝'),r=k=>((h>>>k)&255)/255;
  const kind=c.emperor?'帝':c.kind||'官';
  // 背景
  const bg=x.createRadialGradient(W/2,H*.35,10,W/2,H*.4,W*.75);bg.addColorStop(0,'#efe2c0');bg.addColorStop(1,'#cbb688');x.fillStyle=bg;x.fillRect(0,0,W,H);
  x.save();x.translate(W/2,H+38);x.scale(.92,.92);
  const robeC=kind==='帝'?'#c8961e':kind==='将'||kind==='女将'?'#6a1a12':kind==='洋'?'#1e1a18':kind==='宦'?'#5a2238':ROBE[c.f]||'#8a1a12';
  // 身
  if(kind==='将'||kind==='女将'){
    const g=x.createLinearGradient(0,-120,0,0);g.addColorStop(0,'#8a8270');g.addColorStop(1,'#4a4438');x.fillStyle=g;
    x.beginPath();x.moveTo(-112,0);x.bezierCurveTo(-108,-72,-72,-114,-30,-120);x.lineTo(30,-120);x.bezierCurveTo(72,-114,108,-72,112,0);x.closePath();x.fill();
    x.strokeStyle='rgba(30,24,16,.45)';x.lineWidth=1.4;for(let yy=-110;yy<0;yy+=9){x.beginPath();for(let xx=-100;xx<=100;xx+=12){x.moveTo(xx,yy);x.quadraticCurveTo(xx+6,yy+6,xx+12,yy);}x.stroke();}
    x.fillStyle=robeC;x.beginPath();x.moveTo(-112,0);x.bezierCurveTo(-110,-40,-100,-70,-84,-90);x.lineTo(-70,-60);x.lineTo(-80,0);x.fill();x.beginPath();x.moveTo(112,0);x.bezierCurveTo(110,-40,100,-70,84,-90);x.lineTo(70,-60);x.lineTo(80,0);x.fill();
    x.fillStyle='#c8a040';x.beginPath();x.arc(0,-70,13,0,7);x.fill();x.fillStyle='#7a5a1a';x.beginPath();x.arc(0,-70,7,0,7);x.fill();
  }else{
    const g=x.createLinearGradient(0,-120,0,0);g.addColorStop(0,robeC);g.addColorStop(1,shadeHex(robeC.startsWith('#')?robeC:'#8a1a12',-45));x.fillStyle=g;
    x.beginPath();x.moveTo(-112,0);x.bezierCurveTo(-108,-72,-72,-114,-30,-120);x.lineTo(30,-120);x.bezierCurveTo(72,-114,108,-72,112,0);x.closePath();x.fill();
    x.strokeStyle=kind==='洋'?'#f2ece0':'rgba(255,240,210,.5)';x.lineWidth=kind==='洋'?9:5;
    x.beginPath();x.moveTo(-26,-120);x.lineTo(14,-62);x.moveTo(26,-120);x.lineTo(-2,-82);x.stroke();
    if(kind!=='洋'){ // 补子 / 团龙
      const gold=kind==='帝'?'#e8c050':'#c79a3a';
      if(kind==='帝'){x.fillStyle=gold;x.beginPath();x.arc(0,-44,30,0,7);x.fill();x.strokeStyle='#8a5a10';x.lineWidth=2;x.stroke();
        x.strokeStyle='#8a2a10';x.lineWidth=3;x.beginPath();x.moveTo(-18,-36);x.bezierCurveTo(-8,-62,8,-26,18,-52);x.stroke();}
      else{x.fillStyle=gold;x.fillRect(-34,-68,68,58);x.strokeStyle='#7a5a1a';x.lineWidth=2;x.strokeRect(-34,-68,68,58);
        x.fillStyle=kind==='宦'?'#3a1a2a':'#6a3a1a';x.beginPath();x.arc(0,-40,15,0,7);x.fill();
        x.fillStyle='#ecd59a';x.beginPath();x.moveTo(-11,-42);x.quadraticCurveTo(0,-58,13,-40);x.quadraticCurveTo(0,-32,-11,-42);x.fill();}
      x.fillStyle='#c8a040';x.fillRect(-60,-14,120,7);   // 玉带
    }
  }
  // 颈与脸
  const fw=28+r(0)*7,fl=37+r(8)*6,sk=['#e9c49c','#e2b88e','#d9ad82'][h%3];
  x.fillStyle=shadeHex('#d9b088',-8);x.fillRect(-14,-142,28,26);
  const fg=x.createRadialGradient(-8,-180,6,0,-172,fl+12);fg.addColorStop(0,'#f3d6b0');fg.addColorStop(1,sk);x.fillStyle=fg;
  x.beginPath();x.ellipse(0,-174,fw,fl,0,0,7);x.fill();
  x.fillStyle='rgba(150,90,60,.18)';x.beginPath();x.ellipse(-fw*.55,-160,8,6,0,0,7);x.ellipse(fw*.55,-160,8,6,0,0,7);x.fill();
  // 耳
  x.fillStyle=sk;x.beginPath();x.ellipse(-fw-2,-172,5,9,0,0,7);x.ellipse(fw+2,-172,5,9,0,0,7);x.fill();
  // 眉眼
  const stern=c.traits&&(c.traits.includes('刚愎')||c.traits.includes('骁勇')||c.traits.includes('权阉'));
  const brow=ageBand>=3?'#8a8478':'#22160e';
  x.strokeStyle=brow;x.lineWidth=3.2;x.lineCap='round';
  const by=-189,tilt=stern?4:-2+r(16)*3;
  x.beginPath();x.moveTo(-22,by+tilt*.3);x.quadraticCurveTo(-13,by-3,-4,by+tilt);x.moveTo(22,by+tilt*.3);x.quadraticCurveTo(13,by-3,4,by+tilt);x.stroke();
  x.strokeStyle='#1a120c';x.lineWidth=2.4;x.beginPath();x.moveTo(-20,-179);x.quadraticCurveTo(-13,-182,-7,-178);x.moveTo(20,-179);x.quadraticCurveTo(13,-182,7,-178);x.stroke();
  x.fillStyle='#1a120c';x.beginPath();x.arc(-13,-179,1.8,0,7);x.arc(13,-179,1.8,0,7);x.fill();
  if(ageBand>=3){x.strokeStyle='rgba(120,70,40,.4)';x.lineWidth=1.2;x.beginPath();x.moveTo(-24,-172);x.lineTo(-18,-170);x.moveTo(24,-172);x.lineTo(18,-170);x.moveTo(-10,-198);x.lineTo(10,-198);x.stroke();}
  x.strokeStyle='rgba(120,70,40,.55)';x.lineWidth=2;x.beginPath();x.moveTo(1,-177);x.lineTo(-3,-161);x.lineTo(4,-159);x.stroke();
  // 胡须
  const beardless=kind==='宦'||kind==='女将'||kind==='帝'||ageBand===0&&r(24)<.6;
  const bc=kind==='洋'?'#6a4a2a':['#1a120c','#221a14','#4a4440','#8a8680','#d8d4cc'][ageBand];
  if(!beardless){
    const style=kind==='洋'?3:Math.floor(r(4)*3);const len=[24,40,62,72][style]+ageBand*4;
    x.fillStyle=bc;
    x.beginPath();x.moveTo(-15,-153);x.quadraticCurveTo(0,-148,15,-153);x.quadraticCurveTo(style===3?22:9,-153+len*.6,0,-150+len);x.quadraticCurveTo(style===3?-22:-9,-153+len*.6,-15,-153);x.fill();
    x.beginPath();x.moveTo(-13,-157);x.quadraticCurveTo(-25,-152,-27,-141);x.quadraticCurveTo(-18,-151,-5,-154);x.moveTo(13,-157);x.quadraticCurveTo(25,-152,27,-141);x.quadraticCurveTo(18,-151,5,-154);x.fill();
    if(style===3||r(12)<.3){x.beginPath();x.moveTo(-fw+2,-168);x.quadraticCurveTo(-fw,-140,-14,-150);x.lineTo(-fw+6,-168);x.moveTo(fw-2,-168);x.quadraticCurveTo(fw,-140,14,-150);x.lineTo(fw-6,-168);x.fill();}
  }
  x.strokeStyle='#8a4a3a';x.lineWidth=2;x.beginPath();x.moveTo(-7,-154);x.quadraticCurveTo(0,stern?-155:-152,7,-154);x.stroke();
  // 冠帽
  if(kind==='官'||kind==='戚'){
    x.fillStyle='#16120e';x.beginPath();x.moveTo(-fw-4,-200);x.quadraticCurveTo(-fw-6,-230,0,-232);x.quadraticCurveTo(fw+6,-230,fw+4,-200);x.closePath();x.fill();
    x.beginPath();x.ellipse(0,-228,22,15,0,Math.PI,0);x.fill();
    x.fillRect(-84,-216,50,7);x.fillRect(34,-216,50,7);x.fillStyle='#3a3026';x.fillRect(-84,-216,50,2);x.fillRect(34,-216,50,2);
  }else if(kind==='宦'){
    x.fillStyle='#16120e';x.beginPath();x.moveTo(-fw-4,-200);x.quadraticCurveTo(-fw-4,-236,0,-238);x.quadraticCurveTo(fw+4,-236,fw+4,-200);x.closePath();x.fill();
    x.fillStyle='#2a221a';x.fillRect(-fw-6,-206,(fw+6)*2,8);x.fillStyle='#16120e';x.beginPath();x.moveTo(fw,-214);x.lineTo(fw+18,-196);x.lineTo(fw+10,-194);x.closePath();x.fill();
  }else if(kind==='将'||kind==='女将'){
    const hg=x.createLinearGradient(0,-252,0,-196);hg.addColorStop(0,'#d6cfba');hg.addColorStop(1,'#6a6458');x.fillStyle=hg;
    x.beginPath();x.moveTo(-fw-6,-196);x.quadraticCurveTo(-fw-8,-242,0,-248);x.quadraticCurveTo(fw+8,-242,fw+6,-196);x.closePath();x.fill();
    x.fillStyle='#8a7a60';x.fillRect(-fw-10,-202,(fw+10)*2,8);
    x.fillStyle='#5a544a';x.beginPath();x.moveTo(-fw-8,-198);x.lineTo(-fw-14,-160);x.lineTo(-fw+2,-164);x.closePath();x.moveTo(fw+8,-198);x.lineTo(fw+14,-160);x.lineTo(fw-2,-164);x.closePath();x.fill();
    if(kind==='女将'){x.strokeStyle='#8a5a1a';x.lineWidth=3;x.beginPath();x.moveTo(-6,-246);x.bezierCurveTo(-40,-300,-80,-280,-100,-250);x.moveTo(6,-246);x.bezierCurveTo(40,-300,80,-280,100,-250);x.stroke();}
    else{x.fillStyle='#a8271c';x.beginPath();x.moveTo(-4,-248);x.lineTo(4,-248);x.lineTo(9,-276);x.quadraticCurveTo(0,-284,-9,-276);x.closePath();x.fill();}
  }else if(kind==='洋'){
    x.fillStyle='#16120e';x.beginPath();x.moveTo(-fw-8,-202);x.lineTo(-fw+2,-236);x.lineTo(fw-2,-236);x.lineTo(fw+8,-202);x.closePath();x.fill();
  }else if(kind==='帝'){
    x.fillStyle='#1a140c';x.beginPath();x.moveTo(-fw-4,-200);x.quadraticCurveTo(-fw-6,-232,0,-236);x.quadraticCurveTo(fw+6,-232,fw+4,-200);x.closePath();x.fill();
    x.fillStyle='#c8961e';x.fillRect(-fw-5,-206,(fw+5)*2,5);
    x.fillStyle='#1a140c';x.beginPath();x.ellipse(-16,-240,9,16,-.5,0,7);x.ellipse(16,-240,9,16,.5,0,7);x.fill();
    x.strokeStyle='#c8961e';x.lineWidth=1.5;x.beginPath();x.ellipse(-16,-240,9,16,-.5,0,7);x.ellipse(16,-240,9,16,.5,0,7);x.stroke();
  }
  x.restore();
  // 框
  x.strokeStyle='rgba(90,60,30,.55)';x.lineWidth=4;x.strokeRect(2,2,W-4,H-4);
  return cv.toDataURL('image/png');
}
