'use strict';
/* ---------- 天子御容：仿明代帝王像（南薰殿旧藏）的画法 ----------
   乌纱翼善冠、明黄盘领团龙袍、朱漆宝座；随年岁添须，忧劳日久则眼下生青。 */
function paintEmperor(age){
  const W=240,H=220,cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');
  const INK='#4a2c18',SKIN0='#f4d5ae',SKIN1='#d6a479';
  const path=(f,fill,stroke,lw)=>{x.beginPath();f();if(fill){x.fillStyle=fill;x.fill();}if(stroke){x.strokeStyle=stroke;x.lineWidth=lw||1;x.stroke();}};
  // 绢底
  let g=x.createRadialGradient(120,95,20,120,110,175);g.addColorStop(0,'#f2e6c6');g.addColorStop(1,'#c2a46c');x.fillStyle=g;x.fillRect(0,0,W,H);
  x.globalAlpha=.07;x.strokeStyle='#5a3a1a';for(let i=0;i<W;i+=3){x.beginPath();x.moveTo(i,0);x.lineTo(i+(i*7%5)-2,H);x.stroke();}x.globalAlpha=1;
  // 朱漆宝座靠背
  g=x.createLinearGradient(0,66,0,H);g.addColorStop(0,'#9a2e1e');g.addColorStop(1,'#5a120c');
  path(()=>{x.moveTo(24,H);x.lineTo(24,94);x.quadraticCurveTo(24,70,48,68);x.lineTo(192,68);x.quadraticCurveTo(216,70,216,94);x.lineTo(216,H);x.closePath();},g,'#2a0a06',1.5);
  path(()=>{x.moveTo(31,H);x.lineTo(31,96);x.quadraticCurveTo(31,76,50,75);x.lineTo(190,75);x.quadraticCurveTo(209,76,209,96);x.lineTo(209,H);},null,'#d4a84a',2);
  x.globalAlpha=.35;for(const [cx,cy] of [[50,100],[190,100],[46,140],[194,140]])emCloud(x,cx,cy,7,'#e0b452');x.globalAlpha=1;
  for(const s of[-1,1]){const cx=120+s*98,cy=70;   // 搭脑两端的卷云
    path(()=>{x.arc(cx,cy,9,0,7);},'#7a1e14','#d4a84a',2);path(()=>{x.arc(cx-s*1.5,cy+1,4.5,0,7);},null,'#d4a84a',1.5);}
  path(()=>{x.moveTo(28,70);x.quadraticCurveTo(120,58,212,70);},null,'#d4a84a',3);
  // 袍身
  g=x.createLinearGradient(0,140,0,H);g.addColorStop(0,'#f3c843');g.addColorStop(1,'#bd861a');
  path(()=>{x.moveTo(2,H);x.bezierCurveTo(6,184,32,158,80,150);x.lineTo(160,150);x.bezierCurveTo(208,158,234,184,238,H);x.closePath();},g,INK,1.4);
  x.strokeStyle='rgba(130,76,8,.5)';x.lineWidth=1.3;
  for(const s of[-1,1]){x.beginPath();x.moveTo(120+s*58,160);x.bezierCurveTo(120+s*66,182,120+s*62,200,120+s*70,H);x.stroke();
    x.beginPath();x.moveTo(120+s*84,170);x.bezierCurveTo(120+s*92,190,120+s*88,206,120+s*96,H);x.stroke();}
  for(const s of[-1,1]){x.save();x.translate(120+s*60,178);x.rotate(s*.38);x.scale(1,.78);emRoundel(x,0,0,19);x.restore();}   // 两肩团龙
  emRoundel(x,120,204,27);                                                                                                  // 胸前团龙
  // 颈
  g=x.createLinearGradient(0,118,0,156);g.addColorStop(0,SKIN1);g.addColorStop(1,'#c08e64');
  path(()=>{x.moveTo(101,116);x.lineTo(100,152);x.lineTo(140,152);x.lineTo(139,116);x.closePath();},g);
  // 盘领：白护领 + 明黄领缘
  path(()=>{x.moveTo(94,150);x.quadraticCurveTo(120,166,146,150);x.lineTo(146,146);x.quadraticCurveTo(120,160,94,146);x.closePath();},'#f6f0e2',INK,1);
  path(()=>{x.moveTo(84,151);x.quadraticCurveTo(120,174,156,151);x.lineTo(150,147);x.quadraticCurveTo(120,166,90,147);x.closePath();},'#dda62a',INK,1.2);
  x.save();x.translate(120,118);x.scale(1.16,1.1);x.translate(-120,-118);   // 头部整体放大
  // 翼善冠两折角：自后山向上外斜伸出
  for(const s of[-1,1]){x.save();x.translate(120+s*22,45);x.rotate(s*.62);
    g=x.createLinearGradient(0,-17,0,15);g.addColorStop(0,'#3e3630');g.addColorStop(1,'#161210');
    path(()=>{x.ellipse(0,-3,8,15,0,0,7);},g,'#b88a34',1.1);path(()=>{x.moveTo(0,-14);x.lineTo(0,8);},null,'rgba(200,150,60,.3)',.9);x.restore();}
  // 耳
  for(const s of[-1,1])path(()=>{x.ellipse(120+s*28,104,5.5,11,0,0,7);},SKIN1,INK,1);
  // 面
  g=x.createRadialGradient(114,100,4,120,108,40);g.addColorStop(0,SKIN0);g.addColorStop(1,SKIN1);
  const face=()=>{x.moveTo(93,80);x.bezierCurveTo(91,116,104,138,120,139);x.bezierCurveTo(136,138,149,116,147,80);x.closePath();};
  path(face,g);
  x.save();x.beginPath();face();x.clip();
  x.fillStyle='rgba(214,110,92,.16)';for(const s of[-1,1]){x.beginPath();x.arc(120+s*16,116,9,0,7);x.fill();}
  x.fillStyle='rgba(90,50,20,.18)';x.fillRect(90,78,60,9);   // 冠沿投影
  for(const s of[-1,1]){const jg=x.createLinearGradient(120+s*12,0,120+s*27,0);jg.addColorStop(0,'rgba(150,90,50,0)');jg.addColorStop(1,'rgba(150,90,50,.28)');x.fillStyle=jg;x.fillRect(s<0?93:132,84,15,56);}
  x.restore();
  x.beginPath();face();x.strokeStyle=INK;x.lineWidth=1.2;x.stroke();
  // 眉
  for(const s of[-1,1]){path(()=>{x.moveTo(120+s*4,96);x.quadraticCurveTo(120+s*12,90.5,120+s*21,94);x.quadraticCurveTo(120+s*12,92.5,120+s*4,97.5);x.closePath();},'#24160e','#24160e',.8);}
  // 目
  for(const s of[-1,1]){const cx=120+s*12,cy=103;
    path(()=>{x.moveTo(cx-7.5,cy);x.quadraticCurveTo(cx,cy-5.2,cx+7.5,cy);x.quadraticCurveTo(cx,cy+3.4,cx-7.5,cy);x.closePath();},'#f6efe2');
    path(()=>{x.arc(cx+s*.3,cy-.6,2.9,0,7);},'#22140c');path(()=>{x.arc(cx+s*.3-.9,cy-1.5,.8,0,7);},'#fff');
    path(()=>{x.moveTo(cx-8,cy+.3);x.quadraticCurveTo(cx,cy-5.6,cx+8,cy+.3);},null,'#1e120a',1.7);
    if(age>=27)path(()=>{x.moveTo(cx-6,cy+4.5);x.quadraticCurveTo(cx,cy+7.5,cx+6,cy+4.5);},null,'rgba(110,60,50,'+(age>=31?.5:.3)+')',1.4);}
  // 鼻
  path(()=>{x.moveTo(118,104);x.quadraticCurveTo(116.5,112,115.5,117.5);},null,'rgba(120,70,40,.6)',1.1);
  path(()=>{x.moveTo(114,119);x.quadraticCurveTo(120,122.5,126,119);},null,INK,1.1);
  // 口
  path(()=>{x.moveTo(113,127.5);x.quadraticCurveTo(120,125.5,127,127.5);x.quadraticCurveTo(120,131.5,113,127.5);x.closePath();},'#b24d44','#7a2e26',.8);
  // 须：二十岁后有髭，二十六后有颏须，三十后渐长
  if(age>=20){const t=age>=26?1.6:.9;
    for(const s of[-1,1])path(()=>{x.moveTo(120+s*1,122.6);x.quadraticCurveTo(120+s*8,121.5-t,120+s*14,128.5);x.quadraticCurveTo(120+s*8,123.2+t*.4,120+s*1,124.6);x.closePath();},'rgba(30,19,12,.88)');}
  if(age>=26){const L=age>=30?17:8;
    path(()=>{x.moveTo(116.5,132.5);x.quadraticCurveTo(116,133+L*.7,120,133+L);x.quadraticCurveTo(124,133+L*.7,123.5,132.5);x.quadraticCurveTo(120,134,116.5,132.5);x.closePath();},'rgba(30,19,12,.82)');
    x.strokeStyle='rgba(120,90,70,.5)';x.lineWidth=.6;for(const k of[-1.4,0,1.4]){x.beginPath();x.moveTo(120+k,134.5);x.quadraticCurveTo(120+k*1.2,133+L*.6,120+k*.4,132+L);x.stroke();}}
  // 翼善冠：前屋、后山、金边
  g=x.createLinearGradient(0,42,0,86);g.addColorStop(0,'#3a322c');g.addColorStop(1,'#110e0c');
  path(()=>{x.ellipse(120,61,23,22,0,0,7);},g,'#0a0807',1);          // 后山
  path(()=>{x.ellipse(120,61,23,22,0,Math.PI*1.1,Math.PI*1.9);},null,'rgba(212,168,67,.55)',1.2);
  const cap=()=>{x.moveTo(88,85);x.bezierCurveTo(86,71,92,64,104,63);x.lineTo(136,63);x.bezierCurveTo(148,64,154,71,152,85);x.quadraticCurveTo(120,77,88,85);x.closePath();};   // 前屋
  path(cap,g,'#0a0807',1);
  x.save();x.beginPath();cap();x.clip();x.strokeStyle='rgba(255,240,210,.06)';x.lineWidth=1;
  for(let i=-60;i<80;i+=4){x.beginPath();x.moveTo(80+i,40);x.lineTo(120+i,90);x.stroke();x.beginPath();x.moveTo(160-i,40);x.lineTo(120-i,90);x.stroke();}
  x.fillStyle='rgba(255,255,255,.07)';x.beginPath();x.ellipse(108,70,12,4,-.2,0,7);x.fill();x.restore();
  path(()=>{x.moveTo(91,68);x.bezierCurveTo(95,64,100,63,104,63);x.lineTo(136,63);x.bezierCurveTo(140,63,145,64,149,68);},null,'#c99a3a',1.6);
  x.fillStyle='rgba(255,255,255,.08)';x.beginPath();x.ellipse(112,48,8,5,-.5,0,7);x.fill();
  path(()=>{x.moveTo(88,85);x.quadraticCurveTo(120,77,152,85);},null,'#d4a843',2.4);
  // 冠前二龙戏珠（金）
  path(()=>{x.arc(120,71,3.2,0,7);},'#f2d27a','#a8761e',.8);
  for(const s of[-1,1])path(()=>{x.moveTo(120+s*5,73);x.quadraticCurveTo(120+s*12,66,120+s*18,72);x.quadraticCurveTo(120+s*22,76,120+s*26,71);},null,'#d9ae4a',1.4);
  x.restore();
  return cv.toDataURL('image/png');
}
function emCloud(x,cx,cy,r,c){x.strokeStyle=c;x.lineWidth=1.4;x.beginPath();x.arc(cx,cy,r,Math.PI*.9,Math.PI*2.4);x.stroke();x.beginPath();x.arc(cx+r*.9,cy+r*.4,r*.55,Math.PI,Math.PI*2.6);x.stroke();x.beginPath();x.arc(cx-r*.9,cy+r*.4,r*.55,Math.PI*.4,Math.PI*2);x.stroke();}
function emRoundel(x,cx,cy,r){   // 团龙补：金地、朱龙、青云、火珠
  x.beginPath();x.arc(cx,cy,r,0,7);x.fillStyle='#e8b636';x.fill();x.lineWidth=2.2;x.strokeStyle='#f8dc7c';x.stroke();
  x.beginPath();x.arc(cx,cy,r-2.6,0,7);x.lineWidth=1.1;x.strokeStyle='#a8321e';x.stroke();
  x.save();x.beginPath();x.arc(cx,cy,r-3,0,7);x.clip();
  emCloud(x,cx-r*.45,cy+r*.62,r*.18,'#2f6f6a');emCloud(x,cx+r*.5,cy+r*.66,r*.16,'#2f6f6a');emCloud(x,cx+r*.05,cy-r*.78,r*.14,'#2f6f6a');
  const body=()=>{x.beginPath();x.moveTo(cx-r*.5,cy-r*.18);x.bezierCurveTo(cx-r*.72,cy+r*.5,cx+r*.05,cy+r*.62,cx+r*.18,cy+r*.1);x.bezierCurveTo(cx+r*.3,cy-r*.4,cx-r*.2,cy-r*.55,cx+r*.55,cy-r*.15);};
  x.lineCap='round';body();x.lineWidth=r*.2;x.strokeStyle='#a8321e';x.stroke();
  body();x.lineWidth=r*.06;x.setLineDash([r*.07,r*.07]);x.strokeStyle='#f4cf62';x.stroke();x.setLineDash([]);
  x.beginPath();x.arc(cx-r*.5,cy-r*.22,r*.17,0,7);x.fillStyle='#a8321e';x.fill();
  x.beginPath();x.arc(cx-r*.54,cy-r*.26,r*.045,0,7);x.fillStyle='#f8e6a0';x.fill();
  x.strokeStyle='#a8321e';x.lineWidth=r*.05;x.beginPath();x.moveTo(cx-r*.45,cy-r*.35);x.lineTo(cx-r*.35,cy-r*.55);x.moveTo(cx-r*.58,cy-r*.36);x.lineTo(cx-r*.6,cy-r*.58);x.stroke();
  for(const [dx,dy] of [[-.62,.22],[-.05,.5],[.25,-.38]]){x.beginPath();x.moveTo(cx+r*dx,cy+r*dy);x.lineTo(cx+r*(dx-.12),cy+r*(dy+.1));x.lineWidth=r*.06;x.stroke();}
  x.beginPath();x.arc(cx+r*.42,cy-r*.52,r*.11,0,7);x.fillStyle='#f6e6b6';x.fill();x.strokeStyle='#c8402a';x.lineWidth=r*.04;x.stroke();
  x.restore();
}
