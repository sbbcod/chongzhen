'use strict';
/* =========================================================
   崇祯 · 事件：史事年表 + 随机事件
   每个事件：title、kick、text(ctx)、opts(ctx)=[{t,d,note,mod,fx}]
   ========================================================= */
const offName=c=>c&&c.off?OFF[c.off].n:'';
const findArmy=n=>G.armies.find(a=>a.side===1&&a.n===n);
const kouMen=()=>G.armies.filter(a=>a.side===3).reduce((s,a)=>s+a.men,0);
const alive=n=>{const c=ch(n);return c&&c.st!=='dead'&&c.st!=='defected'&&c.st!=='jail';};
function rallyTo(cell,n=3){
  const cand=G.armies.filter(a=>a.side===1&&a.at!==cell&&!a.disobey&&!a.navy&&CELLS[a.at].zone!=='辽西'&&CELLS[a.at].name!=='山海关').map(a=>({a,d:stepsBetween(a.at,cell,10)})).filter(x=>x.d<=9)
    .sort((x,y)=>power(y.a)/(1+y.d*.3)-power(x.a)/(1+x.d*.3)).slice(0,n);
  for(const{a}of cand)orderMove(a,cell,{k:'move',t:cell});
  return cand.map(x=>x.a.n);
}

const EV={
  /* ——————————————— 史事 ——————————————— */
  wei:{kick:'天启七年 · 乾清宫',title:'如何处置魏忠贤',
    text:()=>`司礼监秉笔太监魏忠贤，号「九千岁」，生祠遍天下。内阁、六部、都察院，处处是他的人。<br>弹劾他的奏疏已经堆满御案，而他本人正跪在殿外，等你开口。`,
    fore:'史载：十一月贬之凤阳，忠贤行至阜城自缢；崇祯二年三月钦定逆案。',
    opts:()=>[
      {t:'贬斥凤阳 · 籍没家产',d:'内帑 +150 · 东林好感 +20 · 阉党好感 −40 · 皇威 +8',note:'史载如此',
        fx(){const w=ch('魏忠贤');killChar(w,'贬凤阳，途中自缢');G.privy+=150;facShift('dl',20);facShift('yd',-40);facShift('hg',-15);G.auth+=8;G.flags.weiOut=1;}},
      {t:'即刻赐死 · 枭首示众',d:'内帑 +150 · 东林好感 +25 · 阉党好感 −60 · 皇威 +12 · 宦官惶恐',
        fx(){const w=ch('魏忠贤');killChar(w,'伏诛');G.privy+=150;facShift('dl',25);facShift('yd',-60);facShift('hg',-25);G.auth+=12;G.flags.weiOut=1;}},
      {t:'暂且留用 · 令其提督东厂',d:'每月 +2 万两（厂卫罚没）· 东林好感 −25 · 皇威 −8',mod:'改变历史：用阉党去对付不肯出钱的士绅',
        fx(){G.flags.weiKeep=1;facShift('dl',-25);facShift('yd',10);G.auth-=8;ch('魏忠贤').loy=45;}},
    ]},
  nidang:{kick:'天启七年冬 · 文华殿',title:'钦定逆案',cond:()=>G.flags.weiOut,
    text:()=>`魏忠贤已死，阉党还在朝中：首辅黄立极、兵部崔呈秀、吏部周应秋……东林诸臣请旨，将附逆者尽数列入逆案。`,
    fore:'史载：阉党阁部此后一年间陆续罢去；崇祯二年三月颁钦定逆案，二百六十余人获罪。阉党自此恨东林入骨。',
    opts:()=>[
      {t:'尽数罢黜 · 钦定逆案',d:'所有阉党官员去职 · 东林好感 +15 · 阉党永远怨恨 · 皇威 +6',note:'史载如此',
        fx(){for(const c of G.chars)if(c.f==='yd'&&c.off){appoint(c.off,null,true);c.st='retired';}const cc=ch('崔呈秀');if(cc)killChar(cc,'自缢');
          G.flags.nidang=1;facShift('dl',15);G.auth+=6;toast('朝中空缺甚多，速选贤能');}},
      {t:'只诛首恶 · 余者不问',d:'崔呈秀伏法，其余留任 · 东林好感 −10 · 阉党好感 +15',mod:'改变历史：避免党争一边倒',
        fx(){const cc=ch('崔呈秀');if(cc)killChar(cc,'伏法');facShift('dl',-10);facShift('yd',15);}},
    ]},
  chengcheng:{kick:'崇祯元年 · 陕西',title:'陕北民变',
    text:()=>`去岁三月，澄城知县张斗耀催科，饥民王二聚众杀之。今春陕西又大旱，赤地千里，府谷王嘉胤、安塞高迎祥相继而起。<br>「谁敢杀官？」「我敢！」——陕西民变，自此燎原。`,
    fore:'史载：此后陕西各地饥民蜂起，终成燎原之势。',
    opts:()=>[
      {t:'发兵剿灭',d:'王二于同州起事（1.5 万）· 三边兵镇守陕西',
        fx(){spawnRebel(CID['同州'],1.5,'王二');const a=findArmy('三边兵');if(a)a.mis={k:'guard',z:'陕西'};}},
      {t:'遣官招抚 · 开仓放粮',d:'太仓 −25 · 陕西存粮 +25、民心 +8 · 民变暂息',mod:'改变历史',
        fx(){G.tre-=25;G.prov['陕西'].grain+=25;G.prov['陕西'].mor+=8;}},
    ]},
  yuan:{kick:'崇祯元年 · 平台',title:'平台召对',cond:()=>alive('袁崇焕'),
    text:()=>`被魏忠贤排挤去职的袁崇焕奉诏入京。他在平台对你说：「臣受陛下特眷，愿假以便宜，计五年而全辽可复。」<br>他要的是：尚方宝剑、钱粮、事权，以及——不受掣肘。`,
    fore:'史载：袁崇焕任蓟辽督师，赐尚方剑；次年擅杀毛文龙，己巳之变后被凌迟。',
    opts:()=>[
      {t:'拜蓟辽督师 · 赐尚方剑',d:'袁崇焕任蓟辽督师，兼领关宁军 · 太仓 −30（犒军）',note:'史载如此',
        fx(){const y=ch('袁崇焕');appoint('jiliao',y.id);const a=findArmy('关宁军');if(a)assignLeader(a,y.id);G.tre-=30;G.flags.yuanPromise=1;}},
      {t:'许其督师 · 但遣监军',d:'同上，但派宦官监军 · 袁崇焕忠诚 −15 · 宦官好感 +8',
        fx(){const y=ch('袁崇焕');appoint('jiliao',y.id);const a=findArmy('关宁军');if(a)assignLeader(a,y.id);y.loy-=15;facShift('hg',8);}},
      {t:'五年复辽？此人言过其实',d:'不用袁崇焕（可日后在朝廷中任命）',
        fx(){}},
    ]},
  ningyuan:{kick:'崇祯元年 · 宁远',title:'宁远兵变',cond:()=>!!findArmy('关宁军'),
    text:()=>`关宁军欠饷四月。七月，宁远十三营哗变，将巡抚毕自肃缚于谯楼之上，索要欠饷。毕自肃受辱自尽。`,
    fore:'史载：袁崇焕至，诛首恶十六人，发饷平之。',
    opts:()=>[
      {t:'发内帑补饷',d:'内帑 −40 · 关宁军士气 +30 · 皇威 +2',
        fx(){G.privy-=40;const a=findArmy('关宁军');if(a)a.mor=Math.min(100,a.mor+30);G.auth+=2;}},
      {t:'诛首恶 · 严旨切责',d:'关宁军士气 −25 · 员额 −0.5 万',
        fx(){const a=findArmy('关宁军');if(a){a.mor-=25;a.men-=.5;}}},
    ]},
  caiyi:{kick:'崇祯二年 · 文华殿',title:'裁驿之议',
    text:()=>`给事中刘懋上疏：天下驿站冗滥，每年耗银数十万。请裁驿卒，以充国用。`,
    fore:'史载：帝从之，裁驿卒数万。银川驿卒李自成，就此失业。',
    opts:()=>[
      {t:'准奏 · 裁撤驿站',d:'每月 +2.5 万两 · 陕西民心 −10 · 失业驿卒流入盗伙',note:'史载如此',
        fx(){G.flags.caiyi=1;G.prov['陕西'].mor-=10;const ids=ZCELLS['陕西'].filter(i=>G.cs[i].o===1);spawnRebel(pick(ids),.8,'李自成');}},
      {t:'驳回 · 驿站关乎军情',d:'无事发生',mod:'现代知识：驿卒失业，养出一个李自成',fx(){}},
    ]},
  mao:{kick:'崇祯二年 · 双岛',title:'袁崇焕斩毛文龙',cond:()=>alive('毛文龙')&&G.off.jiliao===ch('袁崇焕').id,
    text:()=>`袁崇焕奏报：东江总兵毛文龙据皮岛八年，跋扈不法，冒饷百万。他已于双岛阅兵，以尚方剑斩之，列其十二大罪。<br>毛文龙牵制后金侧后，但确实贪纵难制。人已经杀了，如何答复？`,
    fore:'史载：袁崇焕先斩后奏。东江军心离散，孔有德等后来叛降后金。',
    opts:()=>[
      {t:'事已至此 · 优诏褒答',d:'毛文龙伏诛 · 东江兵士气 −40 · 孔有德忠诚 −20',note:'史载如此',
        fx(){killChar(ch('毛文龙'),'为袁崇焕所斩');const a=findArmy('东江兵');if(a)a.mor-=40;const k=ch('孔有德');if(k)k.loy-=20;}},
      {t:'预先下旨 · 不许擅杀',d:'（穿越者抢在事前降旨）袁崇焕忠诚 −12 · 东江仍在',mod:'改变历史',fx(){ch('袁崇焕').loy-=12;}},
      {t:'调毛文龙入京任闲职',d:'毛文龙去职入京 · 东江兵士气 −15 · 精力 −5',mod:'改变历史',
        fx(){const m=ch('毛文龙');const a=army(m.army);if(a)assignLeader(a,null);m.st='idle';if(a)a.mor-=15;G.energy-=5;}},
    ]},
  jisi:{raid:1,kick:'崇祯二年冬 · 蓟镇',title:'己巳之变',cond:()=>!G.flags.jinDead,
    text:()=>`急报！皇太极亲率八旗绕道蒙古，破龙井关、大安口，遵化告急——兵锋直指京师！<br>京营不堪一战。离京师最近的大军，在宁远、大同、蓟州。`,
    fore:'史载：袁崇焕千里回援，战于广渠门；后金兵尚在城下，帝中反间计，十二月初一召对平台，下袁于狱。',
    opts:()=>[
      {t:'诏天下兵马勤王',d:'最近的三支大军向京师进发 · 皇威 +3',note:'史载如此',
        fx(){jinRaid('京师',8+G.jin.pool*.3,150,'皇太极');const ns=rallyTo(KINGS,3);G.auth+=3;logMsg(`诏勤王：${ns.join('、')}入援京师`,'ming');}},
      {t:'朕自调度',d:'不自动调兵，由你亲自指挥',
        fx(){jinRaid('京师',8+G.jin.pool*.3,150,'皇太极');}},
    ]},
  fanjian:{kick:'崇祯二年腊月 · 平台',title:'袁崇焕通敌？',cond:()=>alive('袁崇焕')&&(ch('袁崇焕').off||ch('袁崇焕').army!=null)&&G.ev.jisi==='occ',
    text:()=>`被俘逃回的太监杨某密奏：亲耳听见后金将领私语，袁督师与皇太极有密约。<br>温体仁等人交章弹劾：纵敌入塞、擅杀毛文龙、与虏议和。满城百姓皆言袁崇焕引虏胁和。`,
    fore:'你知道：这是皇太极的反间计。史载：袁下狱三日，祖大寿率关宁军毁关东走；崇祯三年八月，袁崇焕磔于西市。',
    opts:()=>[
      {t:'下狱论罪',d:'袁崇焕下狱 · 关宁军士气 −35 · 祖大寿忠诚 −20 · 浙党好感 +10',note:'史载如此',
        fx(){const y=ch('袁崇焕');if(y.off)appoint(y.off,null,true);const a=army(y.army);if(a){assignLeader(a,null);a.mor-=35;}y.st='jail';
          const z=ch('祖大寿');if(z)z.loy-=20;facShift('zd',10);}},
      {t:'朕知此乃反间',d:'袁崇焕忠诚 +15 · 浙党好感 −12 · 猜忌 −5',mod:'改变历史',
        fx(){ch('袁崇焕').loy+=15;facShift('zd',-12);G.susp-=5;}},
    ]},
  dalinghe:{raid:1,kick:'崇祯四年 · 锦州',title:'大凌河之役',cond:()=>!G.flags.jinDead&&G.cs[CID['锦州']].o===1,
    text:()=>`祖大寿督兵修筑大凌河城，城未完工，皇太极即率大军围之。<br>锦州一线，又将是一场血战。`,
    fore:'史载：援军屡败，城中人相食，祖大寿降后又逃回锦州。',
    opts:()=>[
      {t:'严令关外诸军死守',d:'后金主力增兵 4 万，进犯锦州',note:'史载如此',
        fx(){const m=army(G.jin.main);if(m){m.men+=4;orderMove(m,CID['锦州'],{k:'assault',t:CID['锦州']});}}},
      {t:'加筑锦州城防',d:'太仓 −30 · 锦州城防 +3 · 后金主力增兵 4 万进犯',
        fx(){G.tre-=30;G.cs[CID['锦州']].fort+=3;const m=army(G.jin.main);if(m){m.men+=4;orderMove(m,CID['锦州'],{k:'assault',t:CID['锦州']});}}},
    ]},
  wuqiao:{kick:'崇祯四年冬 · 吴桥',title:'吴桥兵变',cond:()=>alive('孔有德')&&G.cs[CID['登州']].o===1,
    text:()=>`东江旧部孔有德奉调援辽，行至吴桥，粮饷不继，士卒抢掠，遂举兵反。他们回师登州——那里有孙元化苦心铸造的西洋大炮。`,
    fore:'史载：孔有德陷登州，后携红夷大炮浮海降金。后金从此有了火炮。',
    opts:()=>[
      {t:'发兵围剿',note:'史载如此',d:'孔有德于登州起事（3 万，精锐）· 若一年内未平，携炮降金',
        fx(){const k=ch('孔有德');const a=spawnRebel(CID['登州'],3,'孔有德');a.q=60;k.st='defected';G.flags.kong=a.id;G.flags.kongDue=G.day+360;}},
      {t:'遣使招抚 · 补发欠饷',d:'太仓 −35 · 孔有德忠诚 +25',mod:'改变历史',
        fx(){G.tre-=35;const k=ch('孔有德');k.loy+=25;}},
    ]},
  kongJin:{kick:'崇祯六年 · 登州',title:'孔有德降金',cond:()=>G.flags.kong&&army(G.flags.kong),
    text:()=>`孔有德、耿仲明自登州浮海，携红夷大炮数十门、熟练炮手千人，降于后金。皇太极出城十里相迎。`,
    fore:'史载：后金自此「炮兵之利，与明相等」。',
    opts:()=>[{t:'（叹息）',d:'后金战力 +12%',fx(){const a=army(G.flags.kong);if(a)removeArmy(a);G.jin.mult+=.2;G.jin.pool+=1;}}]},
  fengyang:{kick:'崇祯八年 · 中都',title:'流寇东进',cond:()=>kouMen()>6&&G.cs[CID['凤阳']].o===1,
    text:()=>`相传荥阳大会之后，高迎祥、张献忠等十三家七十二营分路东进，矛头指向中都凤阳——太祖皇陵所在。`,
    fore:'史载：正月十五，流寇焚皇陵，帝素服哭告太庙。',
    opts:()=>[{t:'急令各军护陵',d:'流寇一支（6 万）直扑凤阳；附近官军前往护陵',
      fx(){const near=['归德','庐州','徐州'].map(n=>CID[n]).find(i=>G.cs[i].o===1)??CID['归德'];
        const a=spawnRebel(near,6,'高迎祥');a.raid={target:CID['凤阳'],until:G.day+150};rallyTo(CID['凤阳'],2);}}]},
  fengyangBurn:{kick:'中都凤阳',title:'皇陵被焚',
    text:()=>`流寇攻陷凤阳，焚皇陵松柏三十万株，杀守陵太监六十余人。<br>祖宗陵寝被焚，天下震动。`,
    opts:()=>[
      {t:'素服哭告太庙 · 下罪己诏',d:'皇威 +5 · 各派好感 +5 · 精力 −10',note:'史载如此',fx(){G.auth+=5;for(const f in G.fac)facShift(f,5);G.energy-=10;}},
      {t:'逮凤阳巡抚杨一鹏论斩',d:'河南、南直隶民心 +3 · 猜忌 +5 · 文臣人人自危（东林好感 −4）',fx(){for(const z of['河南','南直隶'])if(G.prov[z])G.prov[z].mor+=3;G.susp+=5;facShift('dl',-4);}},
    ]},
  qing:{kick:'崇祯九年 · 盛京',title:'皇太极称帝',cond:()=>!G.flags.jinDead,
    text:()=>`皇太极在盛京即皇帝位，改国号为「大清」，改元崇德。朝鲜使臣拒不下拜。<br>他不再是一个部落的汗，而是与你并立的天子。`,
    fore:'史载：同年阿济格入塞，掠京畿。',
    opts:()=>[{t:'诏告天下：虏酋僭号',d:'后金更名为清 · 清军战力 +6% · 皇威 +2',fx(){G.jin.name='清';G.jin.mult+=.1;G.auth+=2;}}]},
  bingzi:{raid:1,kick:'崇祯九年 · 独石口',title:'丙子入塞',cond:()=>!G.flags.jinDead,
    text:()=>`${G.jin.name}将阿济格率军自独石口入塞，越居庸，连破昌平、宝坻，京畿震动。`,
    fore:'史载：兵部尚书张凤翼畏战不前，事后服毒自尽。',
    opts:()=>[
      {t:'命诸镇截击',d:'入塞之敌直扑保定；最近两支大军出击',fx(){jinRaid('保定',7+G.jin.pool*.25,110,'阿济格');rallyTo(CID['保定'],2);}},
      {t:'坚壁清野',d:'入塞之敌直扑保定 · 北直隶民心 −5',fx(){jinRaid('保定',7+G.jin.pool*.25,110,'阿济格');G.prov['北直隶'].mor-=5;}},
    ]},
  yuanDeath:{kick:'崇祯三年八月 · 西市',title:'袁崇焕案定谳',cond:()=>{const y=ch('袁崇焕');return y&&y.st==='jail';},
    text:()=>`袁崇焕在狱中已八个月。法司拟罪：「谋叛」，当磔。温体仁一党连章催促，关宁诸将则联名乞恩。<br>京城百姓恨他「引虏入寇」，等着看行刑。`,
    fore:'史载：八月十六日，袁崇焕磔于西市，家属流放三千里。时人争啖其肉。',
    opts:()=>[
      {t:'依律处决',d:'袁崇焕死 · 关宁军士气 −15 · 祖大寿忠诚 −15 · 浙党好感 +8',note:'史载如此',fx(){killChar(ch('袁崇焕'),'磔于西市');const a=ARMY('关宁军');if(a)a.mor-=15;const z=ch('祖大寿');if(z)z.loy-=15;facShift('zd',8);}},
      {t:'免死 · 戍边',d:'袁崇焕发往边卫，不复起用 · 关宁军士气 +5 · 浙党好感 −6',fx(){const y=ch('袁崇焕');y.st='retired';const a=ARMY('关宁军');if(a)a.mor+=5;facShift('zd',-6);}},
      {t:'朕错了 · 赦出复用',d:'袁崇焕出狱 · 关宁军士气 +20 · 浙党好感 −15 · 皇威 −6',mod:'改变历史',fx(){const y=ch('袁崇焕');y.st='idle';y.loy=Math.min(100,y.loy+5);const a=ARMY('关宁军');if(a)a.mor+=20;facShift('zd',-15);G.auth-=6;}},
    ]},
  jiaxu:{raid:1,kick:'崇祯七年 · 宣府',title:'甲戌入塞',cond:()=>!G.flags.jinDead,
    text:()=>`${G.jin.name}主亲率大军，自尚方堡、得胜堡分道入边，蹂躏宣府、大同五十余日。`,
    fore:'史载：宣大诸将闭城自守，任其掳掠而去。',
    opts:()=>[
      {t:'命诸镇截击',d:'入塞之敌直扑大同；最近两支大军出击',fx(){jinRaid('大同',6+G.jin.pool*.25,60,'皇太极');rallyTo(CID['大同'],2);}},
      {t:'闭城自守',d:'入塞之敌掳掠大同 · 山西民心 −5',note:'史载如此',fx(){jinRaid('大同',6+G.jin.pool*.25,60,'皇太极');G.prov['山西'].mor-=5;}},
    ]},
  renwu:{raid:1,kick:'崇祯十五年冬 · 蓟州',title:'壬午入塞',cond:()=>!G.flags.jinDead,
    text:()=>`松锦新败，清将阿巴泰又自墙子岭、青山口入塞，破蓟州，转掠山东，兵锋指向兖州。`,
    fore:'史载：清兵陷兖州，鲁王自缢，掳掠人口三十余万而还。',
    opts:()=>[
      {t:'命诸镇截击',d:'入塞之敌直扑兖州；最近两支大军出击',fx(){jinRaid('兖州',7+G.jin.pool*.25,150,'阿巴泰');rallyTo(CID['兖州'],2);}},
      {t:'坚壁清野',d:'入塞之敌直扑兖州 · 山东民心 −6',note:'史载如此',fx(){jinRaid('兖州',7+G.jin.pool*.25,150,'阿巴泰');G.prov['山东'].mor-=6;}},
    ]},
  jiaoxiang:{kick:'崇祯十年 · 文华殿',title:'杨嗣昌请加剿饷',
    text:()=>`兵部尚书杨嗣昌献「四正六隅、十面张网」之策，请增兵十二万，加征剿饷二百八十万两，期以百日平贼。`,
    fore:'史载：帝从之。百日之期过后，贼未平，饷照征。',
    opts:()=>[
      {t:'准 · 加征剿饷',d:'开征剿饷（可在国策中停征）',note:'史载如此',fx(){G.pol.jiao=1;}},
      {t:'不准 · 民力已竭',d:'东林好感 +6',fx(){facShift('dl',6);}},
    ]},
  wuyin:{raid:1,kick:'崇祯十一年 · 墙子岭',title:'戊寅之变',cond:()=>!G.flags.jinDead,
    text:()=>`${G.jin.name}多尔衮、岳托分两路入塞，深入畿辅，转掠山东。`,
    fore:'史载：卢象升战死巨鹿；清兵破济南，俘德王，掠人口四十余万。',
    opts:()=>[
      {t:'命诸镇截击',d:'入塞之敌（大军）南下济南；最近两支大军出击',fx(){jinRaid('济南',10+G.jin.pool*.25,200,'多尔衮');rallyTo(CID['河间'],2);}},
      {t:'固守京师',d:'入塞之敌南下济南 · 山东民心 −6',fx(){jinRaid('济南',10+G.jin.pool*.25,200,'多尔衮');G.prov['山东'].mor-=6;}},
    ]},
  lianxiang:{kick:'崇祯十二年 · 文华殿',title:'练饷之议',
    text:()=>`杨嗣昌又请：抽练边兵七十三万，加征练饷七百三十万两。`,
    fore:'史载：帝从之。辽饷、剿饷、练饷，合称「三饷」，百姓不堪。',
    opts:()=>[
      {t:'准 · 加征练饷',d:'开征练饷（可在国策中停征）',note:'史载如此',fx(){G.pol.lian=1;}},
      {t:'不准',d:'东林好感 +6',fx(){facShift('dl',6);}},
    ]},
  liyan:{kick:'崇祯十三年 · 河南',title:'李岩投闯',cond:()=>G.armies.some(a=>a.side===3&&a.n==='李自成')&&G.prov['河南'].mor<50,
    text:()=>`河南举人李岩投奔李自成，为之编歌谣：「吃他娘，穿他娘，开了大门迎闯王，闯王来了不纳粮。」<br>「均田免粮」四字，传遍中原。`,
    fore:'史载（李岩其人有无，史家尚有争议）：饥民从闯者数十万，李自成势不可挡。',
    opts:()=>[{t:'（此事已不可挽回）',d:'流寇招兵 ×1.8',fx(){G.flags.liyan=1;}}]},
  fuwang:{kick:'崇祯十四年 · 洛阳',title:'福王的家财',cond:()=>G.cs[CID['洛阳']].o===1,
    text:()=>`福王朱常洵就藩洛阳，庄田两万顷，富甲天下。洛阳守军欠饷已久，城中饥民遍地。<br>有人劝福王出资助饷，他舍不得。`,
    fore:'史载：李自成破洛阳，杀福王，相传与鹿肉同煮，名「福禄宴」，散其家财于饥民。',
    opts:()=>[
      {t:'令福王助饷十万',d:'太仓 +60 · 河南民心 +8 · 勋戚好感 −15',mod:'改变历史',fx(){G.tre+=60;G.prov['河南'].mor+=8;facShift('xq',-15);}},
      {t:'不扰宗藩',d:'无事发生',note:'史载如此',fx(){}},
    ]},
  songjin:{raid:1,kick:'崇祯十四年 · 松山',title:'松锦决战',cond:()=>!G.flags.jinDead&&(G.cs[CID['锦州']].o===1||G.cs[CID['宁远']].o===1),
    text:()=>`清兵围锦州经年，蓟辽总督洪承畴率八总兵、十三万大军出关赴援；皇太极闻讯，倾国而来。`,
    fore:'史载：明军溃于松山，洪承畴被俘降清，祖大寿以锦州降。关外只剩宁远孤城。',
    opts:()=>[
      {t:'催促速战',d:'清军主力增兵 8 万，进犯关外',note:'史载如此',fx(){const m=army(G.jin.main);const t=G.cs[CID['锦州']].o===1?CID['锦州']:CID['宁远'];if(m){m.men+=8;orderMove(m,t,{k:'assault',t});}}},
      {t:'令其持重 · 步步为营',d:'清军主力增兵 6 万 · 关外诸军士气 +15',mod:'改变历史',fx(){const m=army(G.jin.main);const t=G.cs[CID['锦州']].o===1?CID['锦州']:CID['宁远'];if(m){m.men+=6;orderMove(m,t,{k:'assault',t});}
        for(const a of G.armies)if(a.side===1&&CELLS[a.at].zone==='辽西')a.mor=Math.min(100,a.mor+15);}},
    ]},
  plague:{kick:'崇祯十六年 · 京师',title:'京师大疫',cond:()=>!has('zhongdou'),
    text:()=>`京师大疫，「疙瘩病」流行，死者枕藉，十室九空。守城兵士病死过半。`,
    fore:'今人知道：这是鼠疫。',
    opts:()=>[{t:'（无能为力）',d:'北直隶官军员额 −40% · 北直隶人口 −15%',fx(){for(const a of G.armies)if(a.side===1&&CELLS[a.at].zone==='北直隶')a.men*=.6;G.prov['北直隶'].pop*=.85;G.cs[KINGS].gar*=.5;}}]},
  htjDies:{kick:'崇祯十六年 · 盛京',title:'皇太极暴卒',cond:()=>!G.flags.jinDead,
    text:()=>`皇太极于清宁宫暴卒，未立储君。多尔衮与豪格争位，最终立六岁的福临，多尔衮、济尔哈朗辅政。`,
    opts:()=>[{t:'天赐良机？',d:`${'清'}军战力 −10%（一年后恢复）`,fx(){G.jin.mult-=.15;G.flags.htjDead=G.day;}}]},
  dashun:{kick:'崇祯十七年 · 西安',title:'李自成建大顺',cond:()=>kouMen()>12,
    text:()=>`${chuang()}在西安称王，国号大顺，改元永昌。他发布檄文，东渡黄河，兵锋直指北京。`,
    fore:'史载：三月十九日，大顺军入北京。帝自缢于煤山，年三十四。',
    opts:()=>[{t:'死守京师',d:'大顺军（18 万）东进京师 · 流寇所据之地不再自行收复',
      fx(){G.flags.shun=1;const kou=G.armies.filter(a=>a.side===3).sort((a,b)=>b.men-a.men)[0];
        const at=kou?kou.at:CID['西安'];const a=spawnRebel(at,18,chuang());a.q=55;a.raid={target:G.cs[CID['京师']].o===1?CID['京师']:KINGS,until:G.day+600};rallyTo(KINGS,3);}}]},

  /* ——————————————— 随机与系统 ——————————————— */
  capitalAlarm:{kick:'急报',title:'都城告急',
    text:c=>{const a=army(c.a);if(!a)return'敌军已去。';return`${SIDE[a.side].n==='后金'?G.jin.name:SIDE[a.side].n}${leaderName(a)}部 ${menStr(a.men)}，已至${CELLS[a.at].name}，距${CELLS[KINGS].name}仅 ${c.d} 程！<br>${CELLS[KINGS].name}守军：${armiesAt(KINGS,1).map(b=>`${b.n} ${menStr(b.men)}`).join('、')||'无野战之兵'}；城防 ${G.cs[KINGS].fort}。<br><b>${fleeTarget(KINGS)==null?'此城一失，社稷即亡。':KINGS===CID['京师']?'京师一失，天子只能出奔。':'行在再失，又要出奔。'}</b>`;},
    opts:c=>[
      {t:'诏附近大军入卫',d:'最近的三支大军火速入援都城',fx(){const ns=rallyTo(KINGS,3);logMsg(`诏${ns.join('、')}入卫${CELLS[KINGS].name}`,'ming');}},
      {t:'朕自调度',d:'',fx(){}},
    ]},
  capitalSiege:{kick:'急报',title:'都城被围',
    text:()=>{const s=G.cs[KINGS];return`敌军已兵临城下，正在攻城（进度 ${s.siege?s.siege.prog.toFixed(0):0}%）。<br>${fleeTarget(KINGS)==null?'城破之时，便是煤山之日。':'城破之时，只能出奔。'}`;},
    opts:()=>[
      {t:'发内帑犒赏守军',d:'内帑 −40 · 守军士气 +30 · 城中守备 +1 万',fx(){G.privy-=40;for(const a of armiesAt(KINGS,1))a.mor=Math.min(100,a.mor+30);G.cs[KINGS].gar+=1;}},
      {t:'诏天下勤王',d:'最近的四支大军入援',fx(){rallyTo(KINGS,4);}},
      ...(()=>{const t=fleeTarget(KINGS);return t==null?[]:[{t:`车驾出奔 · 移跸${CELLS[t].name}`,d:`趁城未破先走：都城移至${CELLS[t].name} · 皇威 −15 · 东林好感 −12 · 勋戚好感 −8 · 此城守军减半`,mod:'史载帝不肯走',fx(){moveCapital(t,'move');}}];})(),
    ]},
  mutiny:{kick:'兵变',title:'欠饷哗变',
    text:c=>{const a=army(c.a);return a?`${a.n}欠饷 ${a.arrears} 月（共 ${fmtW(a.owe||0)} 万两），士卒鼓噪，围困主将，索要饷银。`:'哗变已平息。';},
    opts:c=>{const a=army(c.a);if(!a)return[{t:'知道了',d:'',fx(){}}];const need=Math.ceil(a.owe||a.men*3);return[
      {t:`发内帑 ${need} 万两`,d:'欠饷补足，士气 +25',fx(){G.privy-=need;a.arrears=0;a.owe=0;a.mor=Math.min(100,a.mor+25);a.disobey=false;}},
      {t:'弹压首恶',d:'员额 −30%，溃卒投入流寇',fx(){const lost=a.men*.3;a.men-=lost;a.mor-=10;if(lost>.5&&CELLS[a.at].zone in G.prov)spawnRebel(a.at,lost*.7);}},
    ];}},
  impeach:{kick:'党争',title:'弹章交上',
    text:c=>{const t=impeachTarget(c.f);c.t=t?t.id:null;return t?`${FACTIONS[c.f].n}言官交章弹劾${offName(t)}${t.n}（${FACTIONS[t.f].n}）：结党营私、欺君误国。<br>奏疏堆满御案，等你批示。`:'言官弹劾一番，不了了之。';},
    opts:c=>{const t=chById(c.t);if(!t)return[{t:'留中不发',d:'',fx(){}}];return[
      {t:`罢免${t.n}`,d:`${FACTIONS[c.f].n}好感 +12 · ${FACTIONS[t.f].n}好感 −10`,fx(){dismiss(t.off);facShift(c.f,12);facShift(t.f,-10);}},
      {t:'留中不发',d:`精力 −4 · ${FACTIONS[c.f].n}好感 −5`,fx(){G.energy-=4;facShift(c.f,-5);}},
      {t:'廷杖言官',d:`皇威 +3 · ${FACTIONS[c.f].n}好感 −15 · 猜忌 +3`,fx(){G.auth+=3;facShift(c.f,-15);G.susp+=3;}},
    ];}},
  graft:{kick:'都察院',title:'贪墨案发',
    text:c=>{const t=chById(c.c);return t&&t.off?`御史查实：${offName(t)}${t.n}收受贿赂，侵吞钱粮，家资巨万。`:'此案已无从查起。';},
    opts:c=>{const t=chById(c.c);if(!t||!t.off)return[{t:'知道了',d:'',fx(){}}];const loot=Math.round(15+rnd()*35);return[
      {t:'抄家问罪',d:`${t.n}下狱 · 太仓 +${loot} · ${FACTIONS[t.f].n}好感 −8 · 皇威 +3`,fx(){appoint(t.off,null,true);t.st='jail';G.tre+=loot;facShift(t.f,-8);G.auth+=3;}},
      {t:'罚俸一年',d:`${t.n}忠诚 −8`,fx(){t.loy-=8;}},
      {t:'置之不问',d:'皇威 −3 · 各省吏治 −2',fx(){G.auth-=3;for(const z in G.prov)G.prov[z].gov-=2;}},
    ];}},
  doubt:{kick:'深夜 · 乾清宫',title:'疑心',
    text:c=>{const t=chById(c.c);return t?`你又一夜未眠。${offName(t)}${t.n}近来奏对闪烁，是不是也在欺瞒你？<br>你想起史书里那个刻薄寡恩、十七年换了五十个阁臣的皇帝。你正在变成他。`:'夜深了。';},
    opts:c=>{const t=chById(c.c);if(!t)return[{t:'睡下',d:'',fx(){}}];return[
      {t:`将${t.n}下狱`,d:`猜忌 −15 · ${FACTIONS[t.f].n}好感 −10 · 百官忠诚 −3`,fx(){if(t.off)appoint(t.off,null,true);t.st='jail';G.susp-=15;facShift(t.f,-10);for(const c of G.chars)if(c.off)c.loy-=3;}},
      {t:'强抑疑心',d:'精力 −8 · 猜忌 −6',fx(){G.energy-=8;G.susp-=6;}},
    ];}},
  sick:{kick:'乾清宫',title:'圣躬违和',
    text:()=>`连日批阅奏章至三更，你在早朝上一阵眩晕，几乎跌下御座。太医说，再这样下去，龙体堪忧。`,
    opts:()=>[
      {t:'静养半月',d:'精力 +35 · 健康 +10 · 皇威 −2',fx(){G.energy+=35;G.health+=10;G.auth-=2;}},
      {t:'强撑视朝',d:'健康 −12',fx(){G.health-=12;}},
    ]},
  keju:{kick:'会试',title:'开科取士',
    text:()=>{const n=G.chars.filter(c=>c.st==='unborn'&&c.avail<=G.y+2&&c.kind!=='宦'&&c.kind!=='洋');c_keju=n;return n.length?`今科会试，礼部呈上几位才俊：${n.map(c=>c.n).join('、')}。`:'今科会试，录取进士三百余人。';},
    opts:()=>[
      {t:'亲自殿试，擢拔贤才',d:'上述诸人即刻可用 · 精力 −6',fx(){G.energy-=6;for(const c of c_keju)c.st='idle';}},
      {t:'交礼部依例铨选',d:'',fx(){}},
    ]},
  xiyang:{kick:'崇祯三年 · 澳门',title:'西洋人献炮',cond:()=>!has('hongyi'),
    text:()=>`徐光启奏：澳门葡人愿献红夷大炮，并遣炮手教习。只是朝中有人说：「以夷变夏，有辱天朝。」`,
    opts:()=>[
      {t:'厚赏 · 并请教官入京',d:'太仓 −20 · 若正推行「铸红夷大炮」，进度 +50% · 汤若望可用 · 东林好感 −4',mod:'现代知识',
        fx(){G.tre-=20;const r=G.ref.act.mil;if(r&&r.id==='hongyi')r.prog+=50;else if(!G.ref.offer.mil.includes('hongyi')&&reformAvail(REF.hongyi))G.ref.offer.mil[0]='hongyi';
          const t=ch('汤若望');if(t.st==='unborn')t.st='idle';facShift('dl',-4);}},
      {t:'婉拒',d:'',fx(){}},
    ]},
  /* ——————————————— 兵事 ——————————————— */
  plea:{kick:'军前奏疏',title:'请缓进兵',
    text:c=>{const a=army(c.a),l=a&&chById(a.lead),t=CELLS[c.cell];if(!a||!l)return'军情已变。';
      return`${l.n}自${CELLS[a.at].name}上疏：「${t.name}之敌势大，我军${menStr(a.men)}，${oddsText(c.r)}。臣请暂缓进兵，待援军齐集、粮草充足，再图进取。」<br>将在外，君命有所不受——但你是皇帝。`;},
    fore:'史载：松锦之战，崇祯与兵部陈新甲屡催洪承畴速战，十三万大军溃于松山。',
    opts:c=>{const a=army(c.a),l=a&&chById(a.lead);if(!a||!l)return[{t:'知道了',d:'',fx(){}}];return[
      {t:'准奏 · 持重缓进',d:'取消此令',fx(){logMsg(`准${l.n}所请，暂缓进兵`,'dim');}},
      {t:'严旨催战',d:`照旨进兵 · ${l.n}忠诚 −10 · 全军士气 −6`,fx(){l.loy-=10;a.mor=Math.max(5,a.mor-6);issueOrder(a,c.cell,c.mis);logMsg(`严旨催${l.n}进兵${CELLS[c.cell].name}`,'ming');}},
      {t:`赐${l.n}尚方宝剑 · 准其便宜行事`,d:`照旨进兵 · 此后不再请缓 · 战力 +10% · 皇威 −2`,fx(){giveSword(l);issueOrder(a,c.cell,c.mis);}},
    ];}},
  balk:{kick:'军前',title:'拥兵逗留',
    text:c=>{const a=army(c.a),l=a&&chById(a.lead);return a&&l?`旨意到了${a.n}，${l.n}却按兵不动，只回奏说「粮饷未齐，士卒疲敝」。<br>他手里有${menStr(a.men)}兵，朝中都知道，这支兵只听他的。`:'军情已变。';},
    opts:c=>{const a=army(c.a),l=a&&chById(a.lead);if(!a||!l)return[{t:'知道了',d:'',fx(){}}];return[
      {t:'严旨切责',d:'皇威 −2 · 六成可能奉诏进兵 · 不从则其忠诚 −5',fx(){G.auth-=2;if(rnd()<.6){issueOrder(a,c.cell,c.mis);logMsg(`${l.n}惶恐奉诏`,'ming');}else{l.loy-=5;logMsg(`${l.n}依旧逗留不进`,'bad');toast(`${l.n} 抗命`);}}},
      {t:`夺${l.n}兵权`,d:'调其回京 · 全军士气 −20 · 实务派好感 −5 · 若其忠诚极低，可能挟兵投敌',
        fx(){if(l.defect&&l.loy<25&&rnd()<.35){l.st='defected';G.jin.pool+=a.men*.5;logMsg(`${l.n}闻夺兵权，挟部众投${G.jin.name}`,'bad');toast(`${l.n} 叛降`);removeArmy(a);return;}
          assignLeader(a,null);a.mor-=20;facShift('wd',-5);l.loy-=15;logMsg(`夺${l.n}兵权`,'ming');}},
      {t:'作罢',d:'',fx(){}},
    ];}},
  peaceLeak:{kick:'朝野哗然',title:'和议泄露',
    text:()=>`与${G.jin.name}私下议和的密函，不知怎的流到了外廷。科道言官群起交章：「堂堂天朝，岂可与建虏言和！此秦桧之事也！」`,
    fore:'史载：崇祯十五年，兵部尚书陈新甲主持对清和议，家童误将密函当塘报发抄，举朝哗然。帝不认账，斩陈新甲于市。',
    opts:()=>{const b=chById(G.off.bing);return[
      ...(b?[{t:`归罪兵部尚书${b.n} · 斩之`,d:`${b.n}伏诛 · 皇威 −5 · 和议作罢`,note:'史载如此',fx(){killChar(b,'坐主和议，弃市');G.auth-=5;G.peace=null;}}]:[]),
      {t:'坦然承认 · 和议照旧',d:'皇威 −15 · 东林好感 −20（此后持续不满）· 和约继续',mod:'改变历史',fx(){G.auth-=15;facShift('dl',-20);G.peace.known=1;}},
      {t:'撕毁和约',d:'皇威 −6 · 和议作罢',fx(){G.auth-=6;G.peace=null;}},
    ];}},
  chapter:{kick:'史官进呈',title:'',
    text:c=>{const C=CHAPTERS[c.i],n=c.done.filter(Boolean).length;EV.chapter.title=`${C.n} · ${C.t}`;
      return`${C.y0===1627?'天启七年':yearName(C.y0)}至${yearName(C.y1)}，史官合上这一卷。<br>`+C.goals.map((o,j)=>`${c.done[j]?'✓':'✗'} ${o.t}`).join('<br>')+
        `<br><br>${n===3?`三事皆成，${C.reward}。`:n?`成其${'一二'[n-1]}事。`:'一事无成。'}${CHAPTERS[c.i+1]?`<br>下一卷：<b>${CHAPTERS[c.i+1].n} · ${CHAPTERS[c.i+1].t}</b>`:''}`;},
    opts:c=>[{t:CHAPTERS[c.i+1]?'翻开下一卷':'合上史书',d:'',fx(){}}]},
  jinFall:{kick:'捷报',title:'犁庭扫穴',text:()=>`王师攻克${CELLS[CID['盛京']].name}，${G.jin.name}社稷倾覆！<br>自萨尔浒以来二十余年的辽东之患，一朝而平。`,
    opts:()=>[{t:'告庙献俘',d:'皇威大振',fx(){G.auth=100;}}]},
};
let c_keju=[];
function impeachTarget(f){
  const rivals={dl:['zd','yd','hg'],zd:['dl'],hg:['dl'],wd:['zd','yd']}[f]||[];
  const cand=G.chars.filter(c=>c.off&&rivals.includes(c.f));
  return cand.length?pick(cand):null;
}

/* 史事年表 */
const HISTORY=[
  {id:'wei',y:1627,m:11},
  {id:'nidang',y:1627,m:12},
  {id:'chengcheng',y:1628,m:3},
  {id:'yuan',y:1628,m:7,wait:6},
  {id:'ningyuan',y:1628,m:7},
  {id:'keju',y:1628,m:2,rep:3},
  {id:'caiyi',y:1629,m:3},
  {id:'mao',y:1629,m:6,wait:4},
  {id:'jisi',y:1629,m:10},
  {id:'fanjian',y:1629,m:12,wait:2},
  {id:'yuanDeath',y:1630,m:8},
  {id:'xiyang',y:1630,m:6},
  {id:'dalinghe',y:1631,m:8},
  {id:'wuqiao',y:1631,m:12},
  {id:'jiaxu',y:1634,m:7},
  {id:'fengyang',y:1635,m:1,wait:6},
  {id:'qing',y:1636,m:4},
  {id:'bingzi',y:1636,m:7},
  {id:'jiaoxiang',y:1637,m:4},
  {id:'wuyin',y:1638,m:9},
  {id:'lianxiang',y:1639,m:6},
  {id:'liyan',y:1640,m:9,wait:12},
  {id:'fuwang',y:1641,m:1},
  {id:'songjin',y:1641,m:7},
  {id:'renwu',y:1642,m:10},
  {id:'plague',y:1643,m:2},
  {id:'htjDies',y:1643,m:8},
  {id:'dashun',y:1644,m:1,wait:12},
];
const evKey=h=>h.rep?`${h.id}@${G.y}`:h.id;
function queueEvent(id,ctx={}){G.queue.push({id,ctx});}
function checkEvents(){
  if(G.m===3)springDisaster();
  const now=G.y*12+G.m;
  for(const h of HISTORY){
    if(h.rep){if(G.y>=h.y&&(G.y-h.y)%h.rep===0&&G.m===h.m&&!G.ev[evKey(h)]){G.ev[evKey(h)]='occ';queueEvent(h.id);}continue;}
    if(G.ev[h.id])continue;
    const t=h.y*12+h.m;if(now<t)continue;
    const E=EV[h.id];
    if((!E.cond||E.cond())&&!(E.raid&&G.peace)){G.ev[h.id]='occ';queueEvent(h.id);}
    else if(now>=t+(h.wait||0)){G.ev[h.id]='chg';logMsg(`史书改写：「${E.title}」未如史载`,'good');}
  }
  if(G.flags.kongDue&&G.day>=G.flags.kongDue&&!G.ev.kongJin2){G.ev.kongJin2=1;if(army(G.flags.kong))queueEvent('kongJin');}
  if(G.flags.htjDead&&G.day-G.flags.htjDead>360){G.flags.htjDead=0;G.jin.mult+=.15;}
  if(typeof memoTick==='function')memoTick();
}
