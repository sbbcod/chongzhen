'use strict';
/* =========================================================
   崇祯 · 成就：结局时结算，历代累计（存于本机）
   ========================================================= */
const FEATS_KEY='chongzhen-feats';
const kouLeft=()=>G.armies.filter(a=>a.side===3).reduce((s,a)=>s+a.men,0);

const FEATS=[
  {id:'zhongxing',n:'中兴之主',d:'撑过甲申，后金已灭、流寇已靖，都城仍在北京',t:k=>k==='survive'&&G.flags.jinDead&&kouLeft()<5&&KINGS===CID['京师']},
  {id:'jiashen',n:'甲申无事',d:'撑过崇祯十七年',t:k=>k==='survive'},
  {id:'nandu',n:'衣冠南渡',d:'迁都南京，并撑过甲申',t:k=>k==='survive'&&G.flags.south},
  {id:'tianwang',n:'逆天改命',d:'在「天亡」难度下撑过甲申',t:k=>k==='survive'&&G.diff==='hard'},
  {id:'liting',n:'犁庭扫穴',d:'灭亡后金',t:()=>G.flags.jinDead},
  {id:'kou',n:'寇氛尽扫',d:'结局时天下已无流寇',t:()=>G.y>=1638&&kouLeft()<.5},
  {id:'yuan',n:'不杀督师',d:'袁崇焕活到最后',t:()=>G.y>=1640&&alive('袁崇焕')},
  {id:'lu',n:'巨鹿无恙',d:'卢象升活到最后',t:()=>G.y>=1640&&alive('卢象升')},
  {id:'sun',n:'潼关未破',d:'孙传庭活到最后',t:()=>G.y>=1644&&alive('孙传庭')},
  {id:'kor',n:'藩篱犹在',d:'朝鲜始终未向清称臣',t:()=>G.dip&&!G.dip.kor.fallen&&G.y>=1638},
  {id:'nolevy',n:'永不加赋',d:'十七年不征剿饷、练饷',t:()=>G.y>=1640&&!G.flags.levied},
  {id:'mor',n:'天下归心',d:'结局时天下民心不低于 60',t:()=>avgMor()>=60},
  {id:'rich',n:'府库充盈',d:'结局时太仓不少于 500 万两',t:()=>G.tre>=500},
  {id:'kind',n:'宽仁之君',d:'结局时猜忌低于 25',t:()=>G.susp<25&&G.y>=1636},
  {id:'won',n:'百战之君',d:'一局中打赢 30 场仗',t:()=>G.stats.won>=30},
  {id:'sea',n:'开海通商',d:'推行开海',t:()=>typeof has==='function'&&has('kaihai')},
  {id:'rewrite',n:'改写史书',d:'史书可信度低于 50%',t:()=>{const v=Object.values(G.ev),o=v.filter(x=>x==='occ').length,c=v.filter(x=>x==='chg').length;return o+c>10&&o/(o+c)<.5;}},
];
function featsLoad(){try{return JSON.parse(localStorage.getItem(FEATS_KEY))||{};}catch(e){return{};}}
function featsSettle(k){
  const got=FEATS.filter(f=>{try{return f.t(k);}catch(e){return false;}}).map(f=>f.id);
  const all=featsLoad(),fresh=got.filter(id=>!all[id]);
  for(const id of got)all[id]=all[id]||G.y;
  try{localStorage.setItem(FEATS_KEY,JSON.stringify(all));}catch(e){}
  return{got,fresh,all};
}
function featsHTML(k){
  const{got,fresh,all}=featsSettle(k);
  return`<div class="feats"><div class="fh">本局成就 <b>${got.length}</b> · 历代 <b>${Object.keys(all).length}</b> / ${FEATS.length}</div>
    <div class="fl">${FEATS.map(f=>`<span class="ft ${got.includes(f.id)?'on':all[f.id]?'old':''}${fresh.includes(f.id)?' new':''}" data-tip="feat:${f.id}">${f.n}</span>`).join('')}</div></div>`;
}
function featsTitle(){const el=document.getElementById('t-feats');if(!el)return;const n=Object.keys(featsLoad()).length;el.innerHTML=n?`历代成就 <b>${n}</b> / ${FEATS.length}`:'';}
if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',featsTitle);
