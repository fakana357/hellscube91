/* Hells Cube Online — rules engine v2
   Every card script can:
   - react to any event (triggers, with zone + any/self filters)
   - change other cards' characteristics (charMod), forbid actions (restrict), change costs (costMod),
     grant abilities (grant), keep mana (keepMana) — queried from every permanent on the battlefield
   Shared building blocks live in "blocks" below and are used by cards.js. */
'use strict';
const STEPS=[
 {id:'untap',n:'Untap',l:'Untap',pr:0},
 {id:'upkeep',n:'Upkeep',l:'Upkeep',pr:1},
 {id:'draw',n:'Draw',l:'Draw',pr:1},
 {id:'main1',n:'Precombat Main',l:'Main',pr:1},
 {id:'boc',n:'Beginning of Combat',l:'Begin Combat',pr:1},
 {id:'attack',n:'Declare Attackers',l:'Attack',pr:1},
 {id:'block',n:'Declare Blockers',l:'Block',pr:1},
 {id:'fsdmg',n:'First Strike Damage',l:'Damage',pr:1,hide:1},
 {id:'dmg',n:'Combat Damage',l:'Damage',pr:1},
 {id:'lsdmg',n:'Last Strike Damage',l:'Damage',pr:1,hide:1},
 {id:'eoc',n:'End of Combat',l:'End Combat',pr:1},
 {id:'main2',n:'Postcombat Main',l:'Main',pr:1},
 {id:'end',n:'End',l:'End',pr:1},
 {id:'cleanup',n:'Cleanup',l:'Cleanup',pr:0}];
const COLORS=['W','U','B','R','G','P'];
const ODDCOL=['Pink','Yellow','Brown','Orange','Lime'];
const WILDMANA={Milk:1,Rainbow:1};
const LANDCOL={Plains:'W',Island:'U',Swamp:'B',Mountain:'R',Forest:'G',Nebula:'P'};
const KWS=['flying','haste','trample','vigilance','deathtouch','lifelink','first strike','double strike','reach','defender','menace','hexproof','indestructible','flash','shroud','changeling','persist','undying','decayed','horsemanship','prowess','infect','last strike','shadow'];
const CARDTYPES=['Artifact','Battle','Conspiracy','Creature','Emblem','Enchantment','Instant','Kindred','Land','Planeswalker','Sorcery','Tribal','Dungeon','Plane'];
const SUPERS=['Legendary','Basic','Snow','World','Token','Ongoing'];
const SCRIPTS={};
let G=null,uid=0,botT=null;
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const later=(fn,ms)=>{const g=G;return setTimeout(()=>{if(G===g&&!g.paused&&!g.over)fn()},g&&g.fast?0:ms)};
const esc=t=>String(t).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));

/* ---------- card data ---------- */
const DEFC={};
function registerDef(name,d){CUBE.cards[name]={n:name,m:'',t:'',o:'',c:[],...d};delete DEFC[name]}
function willFlip(c){c.flipped=true;const f=defOf(c.name).faces,dd=CUBE.cards[c.name]||{};if(!c.became&&(c.face||0)===0&&f[1]&&(f[1].back||(dd.m||'').split(' // ').length<2||!f[1].m)&&!/^(Instant|Sorcery)/.test(f[1].t||'')){c.face=1;log(`${cname(c)} enters transformed.`)}else if(!c.became){c.became='Face-down 2/2';c.cnt={};log(`${PN(c.ctrl)}'s permanent enters face down as a 2/2.`)}}
function defOf(name){
  if(DEFC[name])return DEFC[name];
  const d=CUBE.cards[name]||{n:name,m:'',t:'Card',o:'',c:[]};
  const ns=d.n.split(' // '),ms=(d.m||'').split(' // '),ts=(d.t||'').split(' // '),os=(d.o||'').split(/\n\n---\n\n/);
  const ps=String(d.p??'').split(' // '),tgs=String(d.tg??'').split(' // ');
  const nf=Math.max(1,os.length);
  const faces=[];
  for(let i=0;i<nf;i++)faces.push({n:(nf===1?d.n:ns[i]||ns[0]),m:ms[i]??ms[0]??'',t:ts[i]??ts[0]??'',o:os[i]||'',p:d.p!=null?(ps[i]??ps[0]):undefined,tg:d.tg!=null?(tgs[i]??tgs[0]):undefined,l:i===0?d.l:undefined});
  if(d.back&&faces.length===1){const b=d.back;faces.push({n:b.name,m:b.mana_cost||'',t:b.type||'',o:b.oracle_text||'',p:b.power,tg:b.toughness,back:true})}
  return DEFC[name]={...d,faces};
}
function parseType(t){
  const [a,b='']=(t||'').split(/\s+—\s+|\s+-\s+/);
  const norm=x=>{const y=x[0]+x.slice(1).toLowerCase();return CARDTYPES.includes(y)||SUPERS.includes(y)?y:x};
  const ws=a.split(/\s+/).filter(Boolean).map(norm);
  return{sup:ws.filter(x=>SUPERS.includes(x)),types:ws.filter(x=>CARDTYPES.includes(x)),sub:b.split(/\s+/).filter(Boolean)};
}
function parseCost(m){
  const r={g:0,c:[],h:[],x:0,anti:[],any:0,half:0,empty:!m};
  for(const t of (m||'').match(/\{[^}]+\}/g)||[]){
    const v=t.slice(1,-1);
    if(/^-?\d+$/.test(v)){r.g+=+v;(r.gs=r.gs||[]).push(+v)}
    else if(v==='X')r.x++;
    else if(v==='½'||v==='1/2')r.half++;
    else if(v==='?')r.any++;
    else if(/^A[WUBRGP]$/.test(v))r.anti.push(v[1]);
    else if(v.includes('/'))r.h.push(v.split('/'));
    else if(v==='HR')r.hr=(r.hr||0)+1;
    else r.c.push(v);
  }
  return r;
}
const hybGen=h=>{const d=h.filter(v=>/^\d+$/.test(v)).map(Number);return d.length?Math.min(...d):null};
const hybMV=h=>{const d=h.filter(v=>/^\d+$/.test(v)).map(Number);return d.length?Math.max(...d,1):1};
const mv=m=>{const c=parseCost((m||'').split(' // ')[0]);return (c.hr||0)/2+c.g+c.c.length+c.h.reduce((s,h)=>s+hybMV(h),0)+c.anti.length+c.any+c.half/2};
const numPT=v=>v==null?null:/π/.test(v)?Math.PI:(parseInt(v)||0);
const SUPD='⁰¹²³⁴⁵⁶⁷⁸⁹';
const ptStr=v=>{if(v==null)return '';if(Math.abs(v-Math.PI)<1e-9)return 'π';if(Math.abs(v)>=1e6&&isFinite(v)){const x=Math.floor(Math.log10(Math.abs(v)));return `${+(v/10**x).toFixed(2)}×10${String(x).split('').map(d=>SUPD[d]||'⁻').join('')}`}return Number.isInteger(v)?String(v):String(+v.toFixed(2))};

/* ---------- instances ---------- */
function mkCard(name,owner,zone){
  const c={id:++uid,name,owner,ctrl:owner,zone,tapped:false,sick:false,dmg:0,dtd:false,cnt:{},prepared:0,proto:false,mods:[],token:false,guest:false,att:false,blk:null,ts:0,face:0};
  G.cards[c.id]=c;return c;
}
const C=id=>G.cards[id];
const sc=c=>c.illegible||c.scotland?{}:SCRIPTS[c.became||c.name]||{};
function face(c){return c.became?defOf(c.became).faces[0]:(defOf(c.name).faces[c.face||0]||defOf(c.name).faces[0])}
function perms(){const out=[];for(const p of G.p)for(const id of p.bf){const c=C(id);if(c.att||!(SCRIPTS[c.name]||{}).phasesOut)out.push(c)}return out}
let CHG=0;
function chars(c){
  const f=face(c);let t=parseType(f.t);
  t={sup:[...t.sup],types:[...t.types],sub:[...t.sub]};
  if(c.token&&!t.sup.includes('Token'))t.sup.push('Token');
  if(c.sticker&&!t.sub.includes(c.sticker))t.sub.push(c.sticker);
  if(c.zetaFrom){if(!t.types.includes('Kindred'))t.types.unshift('Kindred');for(const x of ['Cat','Alien'])if(!t.sub.includes(x))t.sub.push(x)}
  if(/\bRangeling\b/.test(f.o))for(const k in LANDCOL)if(!t.sub.includes(k))t.sub.push(k);
  let p=numPT(f.p),tg=numPT(f.tg);
  let cols=colorsOfCost(f.m);if(!cols.length&&!c.became&&defOf(c.name).c&&c.face===0)cols=[...defOf(c.name).c];if(c.zetaFrom&&!cols.includes('P'))cols.push('P');
  if(c.proto&&sc(c).proto){p=sc(c).proto.p;tg=sc(c).proto.tg;cols=[...sc(c).proto.colors]}
  if(c.base){if(c.base.p!=null)p=c.base.p;if(c.base.tg!=null)tg=c.base.tg}
  const kw=new Set(c.illegible||c.became&&!SCRIPTS[c.became]?[]:kwOf(f.o));(c.illegible?[]:sc(c).kws||[]).forEach(k=>kw.add(k));
  if(c.suspected)kw.add('menace');
  const ch={...t,p,tg,cols,kw,name:f.n};
  for(const m of c.mods){
    if(m.k==='types'){ch.sup=[];ch.types=[...m.v];ch.sub=[...(m.sub||[])]}
    if(m.k==='addtypes'){for(const x of m.v)if(!ch.types.includes(x))ch.types.push(x)}
    if(m.k==='addsub'&&!ch.sub.includes(m.v))ch.sub.push(m.v);
    if(m.k==='color')ch.cols=[...m.v];
    if(m.k==='pt'){if(ch.p!=null)ch.p+=m.v[0];if(ch.tg!=null)ch.tg+=m.v[1]}
    if(m.k==='setpt'){ch.p=m.v[0];ch.tg=m.v[1]}
    if(m.k==='kw')ch.kw.add(m.v);
    if(m.k==='nokw')ch.kw.delete(m.v);
    if(m.k==='nokwAll')ch.kw.clear();
    if(m.k==='addsup'&&!ch.sup.includes(m.v))ch.sup.push(m.v);
    if(m.k==='nolegend')ch.sup=ch.sup.filter(x=>x!=='Legendary');
  }
  if(ch.p!=null){const pc=(c.cnt['+1/+1']||0)-(c.cnt['-1/-1']||0);ch.p+=pc;ch.tg+=pc}
  if(ch.p!=null){const sq=(c.cnt.squomch||0)-(c.cnt.squimch||0);if(sq){const f=Math.pow(2,sq);ch.p=Math.floor(ch.p*f);ch.tg=Math.floor(ch.tg*f)}}
  if(!CHG&&G){CHG++;try{for(const s of perms()){const m=sc(s).charMod;if(m){const t=1+3*intersects(s);for(let q=0;q<t;q++)m(s,c,ch);if(c.stillOf&&s!==c&&s.attached===c.stillOf)m({...s,attached:c.id},c,ch)}}}finally{CHG--}}
  if(!ch.types.includes('Creature')){ch.p=null;ch.tg=null}
  return ch;
}
function colorsOfCost(m){const s=new Set();for(const x of (m||'').match(/\{[^}]+\}/g)||[])for(const ch of x.slice(1,-1).split('/'))if(COLORS.includes(ch))s.add(ch);return COLORS.filter(x=>s.has(x))}
function kwOf(o){
  const out=[];
  for(const line of (o||'').split('\n')){
    const l=line.replace(/\(.*?\)/g,'').trim().toLowerCase();if(!l)continue;
    const parts=l.split(/,\s*/).map(p=>p.replace(/^ward.*$/,'ward'));
    if(parts.every(p=>KWS.includes(p)||p==='ward'))out.push(...parts.filter(p=>p!=='ward'));
    else if(KWS.includes(parts[0])||parts[0]==='ward')out.push(...parts.filter(p=>KWS.includes(p)));
  }
  return out;
}
const is=(c,t)=>chars(c).types.includes(t);
const hasKw=(c,k)=>chars(c).kw.has(k);
const dname=n=>String(n??'').replace(/_+$/,'');
const cname=c=>`<b class="cn">${esc(dname(chars(c).name))}</b>`;
const PN=i=>`<span class="n">${esc(G.p[i].name)}</span>`;
const mvOf=c=>mv(face(c).m);

/* ---------- rules hub ---------- */
function allowed(kind,ctx){for(const s of perms()){const r=sc(s).restrict;if(r&&r(s,kind,ctx)===false)return false}return true}
function costOf(i,c,costStr,extra){let k=parseCost(costStr);if(c.zetaFrom)k={...k,h:[...k.h,['P','PH']]};if(sc(c).convoke&&c.zone!=='bf')k.convoke=true;if(c.zone!=='bf'&&(extra?.perm!==false)&&parseType(defOf(c.name).faces[extra?.face||0].t).types.includes('Creature'))k.creature=true;if(c.zone!=='bf'&&/Instant|Sorcery/.test(defOf(c.name).faces[extra?.face||0].t))k.spellIS=true;if(c.zone==='cmd'&&c.commander)k={...k,g:k.g+2*(c.taxN||0)};if(sc(c).selfCost)k=sc(c).selfCost(c,i,k)||k;for(const s of perms()){const m=sc(s).costMod;if(m)k=m(s,i,c,k,extra)||k}return k}
function keepsMana(i){return perms().some(s=>s.ctrl===i&&sc(s).keepMana)}

/* ---------- zones ---------- */
function zoneArr(c){const p=G.p[c.zone==='bf'?c.ctrl:c.owner];return c.zone==='stack'||c.zone==='gone'?null:p[c.zone]}
function move(c,zone,pi,top=true){
  const a=zoneArr(c);if(a){const k=a.indexOf(c.id);if(k>=0)a.splice(k,1)}
  const from=c.zone;c.prevZone=from;
  if(c.commander&&from==='bf'&&(zone==='gy'||zone==='ex')&&!c.token){zone='cmd';log(`${cname(c)} returns to the command zone.`)}
  if(from==='bf'&&zone==='gy'&&!c.token){for(const s of perms())if(s!==c&&sc(s).replaceDieOther&&sc(s).replaceDieOther(s,c)){zone='ex';break}}
  if(from==='bf'&&zone==='gy'&&(c.cnt.finality||0)>0){log(`${cname(c)} is exiled instead (finality counter).`);zone='ex'}
  if(from==='bf'&&zone==='gy'&&c.exileIfDies===G.turn){log(`${cname(c)} is exiled instead.`);zone='ex'}
  if(from==='bf'&&zone!=='bf'){
    const was={...c,chars:chars(c)};
    for(const o of perms())if(o.attached===c.id){if(is(o,'Aura')||chars(o).sub.includes('Aura')){}}
    c.tapped=false;c.dmg=0;c.dtd=false;c.cnt={};c.mods=[];c.att=false;c.blk=null;c.proto=false;c.ctrl=c.owner;c.attached=null;c.attachedP=null;c.became=null;c.base=null;c.flipped=false;c.face=0;c.kicked=false;
    if(!sc(c).keepPrepared)c.prepared=0;
    if(c.token||c.guest){c.zone='gone';if(c.guest){const sb=G.p[c.owner].sb,k=sb.indexOf(c.id);if(k>=0)sb.splice(k,1)}leftBf(was,zone);return}
    c.zone=zone;pushZone(c,zone,top);
    leftBf(was,zone);return;
  }
  c.zone=zone;
  if(zone==='bf'){c.ctrl=pi??c.ctrl;c.sick=true;c.ts=++G.ts;G.p[c.ctrl].bf.push(c.id)}
  else pushZone(c,zone,top);
  if(zone==='gy'&&sc(c).gyPrepared)c.prepared=1;
}
function pushZone(c,zone,top){
  if(zone==='gy'&&sc(c).gyPrepared)c.prepared=1;
  if(zone==='lib'){top?G.p[c.owner].lib.push(c.id):G.p[c.owner].lib.unshift(c.id)}
  else if(zone!=='stack'&&zone!=='gone')G.p[c.owner][zone].push(c.id);
}
function leftBf(was,zone){
  emit('ltb',{card:was,to:zone});
  G.p[was.ctrl].leftTurn=G.turn;
  if(zone==='gy'&&!was.token){const kw=was.chars.kw;const c=C(was.id);
    if(kw.has('persist')&&!was.cnt['-1/-1'])G.trig.push({src:was.id,ctrl:was.ctrl,key:'delayed',name:was.chars.name,text:'Persist — return it with a -1/-1 counter',data:{},fn:(x,d)=>{if(c.zone==='gy'){enterBf(c,was.owner,{why:'(persist)'});addCounter(c,'-1/-1')}d()}});
    if(kw.has('undying')&&!was.cnt['+1/+1'])G.trig.push({src:was.id,ctrl:was.ctrl,key:'delayed',name:was.chars.name,text:'Undying — return it with a +1/+1 counter',data:{},fn:(x,d)=>{if(c.zone==='gy'){enterBf(c,was.owner,{why:'(undying)'});addCounter(c,'+1/+1')}d()}});}
  if(zone==='gy'||was.token){if(was.chars.types.includes('Creature'))G.diedTurn=G.turn;emit('dies',{card:was});if(was.chars.types.includes('Land'))emit('landDies',{card:was})}
}
function honestyBlocks(c,i){if(!is(c,'Land')||!perms().some(s=>sc(s).oneLandPerTurn))return false;const L=G.p[i].landsIn;return!!(L&&L.turn===G.turn&&L.n>=1)}
function noteLandIn(c,i){if(!is(c,'Land'))return;const L=G.p[i].landsIn;G.p[i].landsIn=L&&L.turn===G.turn?{turn:G.turn,n:L.n+1}:{turn:G.turn,n:1}}
function enterBf(c,pi,opts={}){
  {const ip=pi??c.owner;if(honestyBlocks(c,ip)){log(`${PN(ip)} can't put another land into play this turn.`);if(['rev','stack'].includes(c.zone))move(c,'gy');return}noteLandIn(c,ip)}
  if(!c.castEnter&&!c.token&&c.zone!=='bf'&&parseType(face(c).t).types.includes('Creature')&&perms().some(s=>s!==c&&sc(s).exileUncast)){log(`${cname(c)} would enter without being cast, so it is exiled instead.`);move(c,'ex');return}
  move(c,'bf',pi);
  if(opts.proto)c.proto=true;
  if(opts.tapped)c.tapped=true;
  if(opts.face!=null)c.face=opts.face;
  if(opts.kicked)c.kicked=true;
  if(sc(c).entersPrepared||/enters prepared/i.test(face(c).o))c.prepared=Math.max(c.prepared,1);
  if(sc(c).alwaysPrepared)c.prepared=1;
  if(is(c,'Planeswalker'))c.cnt.loyalty=parseInt(face(c).l||defOf(c.name).l||0)||0;
  if(is(c,'Battle')){c.cnt.defense=parseInt(face(c).l||defOf(c.name).l||0)||0;c.protector=1-c.ctrl;log(`${PN(c.protector)} protects ${cname(c)}.`)}
  if(opts.attach)c.attached=opts.attach;
  if(opts.attachP!=null)c.attachedP=opts.attachP;
  if(!is(c,'Land')&&perms().some(s=>s!==c&&sc(s).flipOthers))willFlip(c);
  if(!opts.silent)log(`${cname(c)} enters the battlefield${opts.why?' '+opts.why:''}${c.tapped?' tapped':''}.`);
  if(sc(c).onEnter)sc(c).onEnter(c,opts);
  (G.entered=G.entered||[]).push({id:c.id,ctrl:c.ctrl,turn:G.turn,tg:chars(c).tg});
  if(!opts.noEtb)emit('etb',{card:c,ctrl:c.ctrl});
}
function draw(i,n=1){
  n=N(n);const p=G.p[i];
  for(let k=0;k<n;k++){
    if(!allowed('draw',{pi:i})){log(`${PN(i)} can't draw more cards this turn.`);return}
    {let rep=false;for(const s of perms()){const r=sc(s).replaceDraw;if(r&&r(s,i,{drawStep:!!G.drawStepNow&&k===0})){rep=true;break}}if(rep)continue}
    if(!p.lib.length){p.drewEmpty=true;log(`${PN(i)} attempts to draw a card from an empty library.`);continue}
    const c=C(p.lib[p.lib.length-1]);move(c,'hand');p.drawn=(p.drawn||0)+1;emit('draw',{card:c,pi:i});
  }
}
function discard(c,why){if(sc(c).questItem&&c.zone==='hand'){log(`${PN(c.owner)} reveals ${cname(c)} instead of discarding it (Quest Item).`);return}log(`${PN(c.owner)} discards ${cname(c)}${why?' '+why:''}.`);move(c,'gy');emit('discard',{card:c,pi:c.owner})}
function regenerate(c){c.dmg=0;c.dtd=false;c.tapped=true;c.att=false;c.blk=null;log(`${cname(c)} regenerates.`)}
function destroy(c,why,o={}){if(c.zone!=='bf')return false;if(hasKw(c,'indestructible')){log(`${cname(c)} is indestructible.`);return false}
  if(!o.noRegen){if(c.regen>0){c.regen--;regenerate(c);return false}const rd=sc(c).replaceDie;if(rd&&rd(c)){regenerate(c);return false}}log(`${cname(c)} is destroyed${why?' '+why:''}.`);move(c,'gy');return true}
function sacrifice(c){if(c.zone!=='bf')return;if(sc(c).cantSac){log(`${cname(c)} can't be sacrificed.`);return}log(`${PN(c.ctrl)} sacrifices ${cname(c)}.`);move(c,'gy')}
function exile(c,why){if(c.zone==='gone')return;log(`${cname(c)} is exiled${why?' '+why:''}.`);move(c,'ex')}
function bounce(c){log(`${cname(c)} returns to ${PN(c.owner)}'s hand.`);move(c,'hand')}
function payLife(i,n,why){if(perms().some(s=>s.ctrl===i&&sc(s).evilDictator&&!s.illegible)){log(`${PN(i)} pays the life from ${PN(1-i)} (Evil Dictator).`);return lifeChange(1-i,-n,why)}return lifeChange(i,-n,why)}
const motivated=i=>perms().some(s=>s.ctrl===i&&sc(s).cantLoseLife);
function lifeChange(i,n,src){if(n&&G.curNum)n=Math.sign(n)*N(Math.abs(n));if(!n)return;if(n<0&&motivated(i)){log(`${PN(i)} can't lose life.`);return}if(G.p[i].lifeLock===G.turn){log(`${PN(i)}'s life total can't change.`);return}if(n<0)G.p[i].lostTurn=G.turn;G.p[i].life+=n;log(`${PN(i)} ${n>0?'gains':'loses'} ${Math.abs(n)} life${src?' ('+src+')':''}.`);emit(n>0?'gainLife':'loseLife',{pi:i,n:Math.abs(n)})}
function addCounter(c,k,n=1){c.cnt[k]=(c.cnt[k]||0)+n;if(c.cnt[k]<=0)delete c.cnt[k]}
const N=n=>G&&G.curNum&&typeof n==='number'?Math.max(0,G.curNum(n)):n;
function numModOf(it){if(perms().some(s=>s.ctrl===it.ctrl&&sc(s).domainNumbers&&!s.illegible)){const d=domainOf(it.ctrl);return()=>d}let f=it.numMod||null;const src=C(it.src);if(src&&src.zone==='bf'&&it.kind!=='spell'){const a=src.cnt.squimch||0,b=src.cnt.squomch||0,d=b-a;if(d){const g=d>0?n=>n*2**d:n=>Math.floor(n/2**(-d));const f0=f;f=f0?n=>g(f0(n)):g}}return f}
function dealDamage(src,o,n,opts={}){
  n=N(n);if(n<=0)return 0;
  if(G.furnace)n*=2;
  if(G.fowl&&G.fowl.turn===G.turn){log(`${n} damage becomes Birds of Paradise.`);createToken(G.fowl.p,'Birds of Paradise (Token)',1);return 0}
  if(o.t==='card'&&src&&C(o.id)&&protects(C(o.id),src)){log(`Damage to ${cname(C(o.id))} is prevented (protection).`);return 0}
  const sname=src?(src.zone==='bf'||src.chars?cname(src):`<b class="cn">${esc(chars(src).name)}</b>`):'An effect';
  if(o.t==='player'&&src&&hasKw(src,'infect')){const p=G.p[o.p];p.poison=(p.poison||0)+n;log(`${sname} gives ${PN(o.p)} ${n} poison counter${n===1?'':'s'} (${p.poison}).`);emit('damage',{src,target:o,n,combat:!!opts.combat,srcCtrl:src.ctrl});return n}
  if(o.t==='card'&&src&&hasKw(src,'infect')&&C(o.id)&&is(C(o.id),'Creature')){const t=C(o.id);addCounter(t,'-1/-1',n);log(`${sname} puts ${n} -1/-1 counter${n===1?'':'s'} on ${cname(t)} (infect).`);emit('damage',{src,target:o,n,combat:!!opts.combat,srcCtrl:src.ctrl});return n}
  if(o.t==='player'&&G.p[o.p].lifeLock===G.turn){log(`${PN(o.p)}'s life total can't change.`);return 0}
  if(o.t==='player'&&motivated(o.p)){log(`${sname} deals ${n} damage to ${PN(o.p)}, who can't lose life.`);if(src&&src.zone==='bf'&&hasKw(src,'lifelink'))lifeChange(src.ctrl,n);emit('damage',{src,target:o,n,combat:!!opts.combat,srcCtrl:src?src.ctrl:null});return n}
  if(o.t==='player'){G.p[o.p].life-=n;G.p[o.p].lostTurn=G.turn;if(!G.pdmg||G.pdmg.turn!==G.turn)G.pdmg={turn:G.turn,n:0};G.pdmg.n+=n;log(`${sname} deals ${n} damage to ${PN(o.p)}.`);emit('loseLife',{pi:o.p,n,damage:true})}
  else{const t=C(o.id);if(!t||t.zone!=='bf')return 0;
    if(is(t,'Battle')&&!is(t,'Creature')){addCounter(t,'defense',-n);if(!t.cnt.defense)t.cnt.defense=0}
    else if(is(t,'Planeswalker')&&!is(t,'Creature')){addCounter(t,'loyalty',-n);if(!t.cnt.loyalty)t.cnt.loyalty=0}
    else{t.dmg+=n;if(src&&hasKw(src,'deathtouch'))t.dtd=true}
    log(`${sname} deals ${n} damage to ${cname(t)}.`)}
  if(src&&src.zone==='bf'&&hasKw(src,'lifelink'))lifeChange(src.ctrl,n);
  emit('damage',{src,target:o,n,combat:!!opts.combat,srcCtrl:src?src.ctrl:null});
  return n;
}
function fight(a,b){if(a.zone!=='bf')return;const pa=Math.max(0,chars(a).p||0);if(b.zone==='bf'){const pb=Math.max(0,chars(b).p||0);dealDamage(a,{t:'card',id:b.id},pa);dealDamage(b,{t:'card',id:a.id},pb)}}

/* tokens */
function createToken(i,name,n=1,opts={}){
  n=N(n);const out=[];
  for(let k=0;k<n;k++){const c=mkCard(name,i,'hand');G.p[i].hand.push(c.id);c.token=true;if(opts.mods)c.mods=[...opts.mods.map(m=>({...m}))];if(opts.base)c.base={...opts.base};
    if(honestyBlocks(c,i)){G.p[i].hand.splice(G.p[i].hand.indexOf(c.id),1);c.zone='gone';log(`${PN(i)} can't put another land into play this turn.`);continue}noteLandIn(c,i);
    move(c,'bf',i);if(opts.tapped)c.tapped=true;if(opts.attach)c.attached=opts.attach;
    if(sc(c).entersPrepared||/enters prepared/i.test(face(c).o))c.prepared=1;
    if(perms().some(s=>s!==c&&sc(s).flipOthers)&&!is(c,'Land'))willFlip(c);
    if(opts.haste)c.mods.push({k:'kw',v:'haste',eot:true});
    if(opts.after)opts.after(c);
    out.push(c);
    emit('etb',{card:c,ctrl:i});
  }
  {const nm=dname(chars(out[0]).name).replace(/\s*\(token\)\s*$/i,'').replace(/\s+token$/i,'');log(`${PN(i)} creates ${n>1?n+' ':/^[aeiou]/i.test(nm)?'an ':'a '}<b class="cn">${esc(nm)}</b> token${n>1?'s':''}.`)}
  return out;
}
const copiesBanned=()=>perms().some(s=>sc(s).noCopies);
function tokenCopy(i,src,opts={}){
  if(copiesBanned()){log('Copies can’t be created (everyone has to be original).');return null}
  const c=createToken(i,src.name,1,{mods:[...(opts.mods||[])],after:x=>{x.face=src.face||0;x.proto=src.proto;if(opts.after)opts.after(x)}})[0];
  return c;
}

/* ---------- mana ---------- */
function ctrAvail(c){if(c.zone!=='bf')return 0;const tot=Object.values(c.cnt||{}).reduce((a,v)=>a+Math.max(0,v),0);const st=G.p[c.ctrl].ownTurn||0;return Math.max(0,tot-(c.ctrUsed&&c.ctrUsed.t===st?c.ctrUsed.n:0))}
function ctrUse(c){const st=G.p[c.ctrl].ownTurn||0;c.ctrUsed={t:st,n:(c.ctrUsed&&c.ctrUsed.t===st?c.ctrUsed.n:0)+1};log(`${PN(c.ctrl)} taps a counter on ${cname(c)}.`)}
function grantedMana(c){const out=[];if(c.zone!=='bf'||!G||!G.p)return out;for(const s2 of perms()){const g=sc(s2).grantMana;if(g){const r=g(s2,c);if(r)out.push(...r)}}return out}
function manaAbilities(c){
  const s=sc(c);
  if(s.mana)return [...s.mana(c),...grantedMana(c)];
  if(c.zone!=='bf')return[];
  const ch=chars(c),opts=new Set();
  if(!ch.types.includes('Emblem')||c.mods.some(m=>m.k==='types'))for(const st of ch.sub)if(LANDCOL[st])opts.add(LANDCOL[st]);
  if(!c.became)for(const line of face(c).o.split('\n')){
    const l=line.replace(/^\(|\)$/g,'');
    const m=l.match(/^\{T\}: Add (.+?)\.?$/);if(!m)continue;
    if(/any color/i.test(m[1]))COLORS.forEach(x=>opts.add(x));
    else for(const x of m[1].match(/\{([WUBRGCP])\}/g)||[])opts.add(x[1]);
  }
  const out=opts.size?[{tap:true,opts:[...opts]}]:[];
  for(const a of s.abilities||[])if(a.mana&&a.cost&&a.cost.tap&&!a.cost.mana&&!a.cost.sac&&!a.cost.extra&&!a.cost.life&&(!a.produce||a.combo)&&!a.pre&&a.opts&&(!a.can||a.can(c,c.ctrl)))out.push({tap:true,opts:a.opts,after:a.after,amount:a.amount});
  out.push(...grantedMana(c));
  return out;
}
function canSeeTop(i,p){return perms().some(s=>s.ctrl===i&&(sc(s).playTopAll||p===i&&(sc(s).playTop||(sc(s).lookTop&&sc(s).lookTop(s)))))}
function landLimit(i){if(perms().some(s=>sc(s).oneLandPerTurn)){const L=G.p[i].landsIn;return L&&L.turn===G.turn&&L.n>=1?0:1}return 1+(G.extraLands||0)+(G.active===i?perms().filter(s=>s.ctrl===i&&sc(s).extraLand).length:0)}
function canTapForMana(c){return c.zone==='bf'&&!c.tapped&&!(is(c,'Creature')&&c.sick&&!hasKw(c,'haste'))&&allowed('activate',{card:c,mana:true})}
function comboMana(i,cols,n,first){addMana(i,first);const go=k=>{if(k<=0)return render();if(G.p[i].bot){addMana(i,first);return go(k-1)}chooseMode(i,`Choose the color of the next mana (${n-k+1} of ${n}).`,cols.map(o=>`{${o}}`),cols.indexOf(first),m=>{addMana(i,cols[m]);go(k-1)})};go(n-1)}
function addMana(i,col,n=1){G.p[i].pool[col]=(G.p[i].pool[col]||0)+n}
function poolStr(i){const p=G.p[i].pool;return Object.keys(p).filter(k=>p[k]).map(k=>`{${k}}`.repeat(p[k])).join('')}
function poolCount(i){return Object.values(G.p[i].pool).reduce((s,v)=>s+v,0)}
function payPlan(i,cost,x=0,exclude=new Set()){const p0=payPlan0(i,cost,x,exclude);if(p0)return p0;
  const pips=G.p[i].bf.map(C).filter(c=>!exclude.has(c.id)&&sc(c).pipMana&&!c.illegible);if(!pips.length)return null;const pip=pips[0],ex2=new Set([...exclude,pip.id]);
  const tries=[];const big=Math.max(0,...(cost.gs||[]));if(big>0)tries.push({...cost,g:cost.g-big,gs:(cost.gs||[]).slice(1)});
  for(const col of new Set(cost.c))tries.push({...cost,c:(()=>{const a=[...cost.c];a.splice(a.indexOf(col),1);return a})()});
  cost.h.forEach((h,k)=>tries.push({...cost,h:cost.h.filter((_,j)=>j!==k)}));
  for(const t of tries){const p=payPlan0(i,t,x,ex2);if(p){p.pip=[pip.id];return p}}return null}
function payPlan0(i,cost,x=0,exclude=new Set()){
  const pool={...G.p[i].pool};delete pool.T;delete pool['½'];delete pool.HR;
  if(cost.hr){const hu=Math.min(G.p[i].pool.HR||0,cost.hr),rem=cost.hr-hu;cost={...cost,c:[...cost.c,...Array(Math.ceil(rem/2)).fill('R')],hr:0,hrUse:hu,hrAdd:rem%2}}
  const units=[];
  for(const k in pool){if(k==='GC'&&!cost.creature)continue;if(/^[WUBRGP]i$/.test(k)&&!cost.spellIS)continue;for(let n=0;n<pool[k];n++)units.push({pool:k,opts:WILDMANA[k]?[...COLORS,...ODDCOL]:[k==='GC'?'G':k==='Mummy'?'B':/^[WUBRGP]i$/.test(k)?k[0]:k],gc:k==='GC'})}
  if((cost.h||[]).some(h=>h.includes('Bear'))||(cost.c||[]).includes('Bear'))for(const id of G.p[i].bf){const b=C(id);if(exclude.has(id)||!is(b,'Creature'))continue;const ch=chars(b);if(ch.sub.includes('Bear')||(ch.p===2&&ch.tg===2))units.push({sac:id,opts:['Bear'],only:true})}
  for(const id of G.p[i].bf){const c=C(id);if(exclude.has(id)||!canTapForMana(c))continue;for(const [ai,a] of manaAbilities(c).entries())if(a.tap&&!a.cost&&!a.opts.every(o=>o==='T')){if(a.opts.includes('GC')&&!cost.creature)continue;const n=a.amount||1;for(let k=0;k<n;k++)units.push({id,ai,opts:[...new Set(a.opts.filter(o=>o!=='T').flatMap(o=>o==='Mummy'?['B']:o==='GC'?['G']:WILDMANA[o]?[...COLORS,...ODDCOL]:[o]))],multi:n>1,gc:a.opts.includes('GC')});break}}
  if(perms().some(s2=>sc(s2).ctrMana&&s2.ctrl===i))for(const id of G.p[i].bf){const c=C(id);if(exclude.has(id))continue;const n=ctrAvail(c);for(let k=0;k<n;k++)units.push({ctr:id,opts:['G']})}
  if(cost.convoke)for(const id of G.p[i].bf){const k=C(id);if(exclude.has(id)||k.tapped||!is(k,'Creature'))continue;units.push({cvk:id,opts:[...chars(k).cols,'C']})}
  if(perms().some(s2=>s2.ctrl===i&&sc(s2).stackTreasure))for(const it of G.stack)if(it.ctrl===i)units.push({stk:it.sid,opts:[...COLORS]});
  for(const s2 of perms())if(s2.ctrl===i&&sc(s2).gyMana)for(const id of G.p[i].gy){const cc=C(id);const cols=colorsOfCost(defOf(cc.name).faces[0].m);units.push({gy:id,opts:cols.length?cols:['C']})}
  const reqs=[...cost.c.map(col=>({opts:[col]})),
    ...cost.h.map(h=>{const g=hybGen(h);return{opts:h.filter(v=>!/^\d+$/.test(v)&&v!=='PH'&&v!=='½'),gen:g!=null?String(g):h.includes('½')?'1':null,phy:h.includes('PH')}}),
    ...(cost.anti||[]).map(col=>({anti:col,opts:[0,1]})),
    ...Array.from({length:cost.any||0},()=>({any:true,opts:[0,1,2,3,4,5]}))];
  reqs.sort((a,b)=>a.opts.length-b.opts.length);
  const used=new Array(units.length).fill(null);
  let genTotal=0,lifeTotal=0;
  const life=G.p[i].life;
  const rank=u=>u.ctr?1:u.sac||u.stk?4:u.cvk?3:u.pool?(WILDMANA[u.pool]?2:COLORS.includes(u.pool)||u.pool==='C'?1:0):u.gy?3:2;
  const freeIdx=()=>units.map((u,j)=>j).filter(j=>used[j]===null).sort((a,b)=>rank(units[a])-rank(units[b])||units[a].opts.length-units[b].opts.length);
  const anyUsed=new Set();
  const match=(r,u)=>{
    if(r.anti)return u.opts.find(o=>o!==r.anti);
    if(r.any)return u.opts.find(o=>COLORS.includes(o)&&!anyUsed.has(o));
    return r.opts.find(o=>u.opts.includes(o));
  };
  let budget=20000;
  function dfs(k,gen,lf){
    if(--budget<0)return false;
    if(k===reqs.length){const need=Math.max(0,gen);if(freeIdx().filter(j=>!units[j].only).length>=need){genTotal=need;lifeTotal=lf;return true}return false}
    const r=reqs[k];
    const triedSig=new Set();for(const j of freeIdx()){const col=match(r,units[j]);if(!col)continue;const u=units[j],sg=(u.pool?'p'+u.pool:u.ctr?'r':u.sac?'s':u.cvk?'v':u.stk?'k':u.gy?'g':'t')+(u.gc?'c':'')+'|'+u.opts.join()+'|'+col;if(triedSig.has(sg))continue;triedSig.add(sg);used[j]=col;if(r.any)anyUsed.add(col);if(dfs(k+1,gen,lf))return true;used[j]=null;if(r.any)anyUsed.delete(col)}
    if(r.gen!=null&&dfs(k+1,gen+ +r.gen,lf))return true;
    if(r.phy&&lf+2<=life&&dfs(k+1,gen,lf+2))return true;
    return false;
  }
  const halfPool=G.p[i].pool['½']||0,halfUse=Math.min(halfPool,cost.half||0),halfRem=(cost.half||0)-halfUse;
  if(!dfs(0,cost.g+x+Math.ceil(halfRem/2),0))return null;
  const plan={pool:{},taps:[],life:lifeTotal,refund:Math.max(0,-(cost.g+x)),halfUse,halfAdd:halfRem%2,hrUse:cost.hrUse||0,hrAdd:cost.hrAdd||0};
  plan.gy=[];
  const take=(u,col)=>{if(u.gc)plan.gc=true;if(u.ctr){(plan.ctr=plan.ctr||[]).push(u.ctr);return}if(u.cvk){(plan.cvk=plan.cvk||[]).push(u.cvk);return}if(u.stk){(plan.stk=plan.stk||[]).push(u.stk);return}if(u.sac){(plan.sac=plan.sac||[]).push(u.sac);return}if(u.pool)plan.pool[u.pool]=(plan.pool[u.pool]||0)+1;else if(u.gy)plan.gy.push(u.gy);else plan.taps.push([u.id,col,u.ai])};
  units.forEach((u,j)=>{if(used[j]!==null)take(u,used[j])});
  for(const j of freeIdx().filter(j=>!units[j].only).slice(0,genTotal)){const u=units[j];take(u,u.opts[0])}
  return plan;
}
function logP(i,m){log(m)}
function poolCovers(i,cost,x,ex){const pl=payPlan(i,cost,x,new Set([...(ex||[]),...G.p[i].bf]));return !!pl&&!pl.life}
function humanPay(i,cost,x,ex,cb){if(G.p[i].bot||G.diag||costEmpty(cost)){const ok=pay(i,cost,x,ex||undefined);if(!ok)logP(i,'Not enough mana.');return cb(ok)}
  if(!canPay(i,cost,x,ex||undefined)){logP(i,'Not enough mana.');return cb(false)}
  if(poolCovers(i,cost,x,ex)){pay(i,cost,x,new Set([...(ex||[]),...G.p[i].bf]));return cb(true)}
  G.paying={i,cost,x,ex,cb};render()}
function payFromPool(auto){const P=G.paying;if(!P)return;let ok;if(auto)ok=pay(P.i,P.cost,P.x,P.ex||undefined);else{const ex=new Set([...(P.ex||[]),...G.p[P.i].bf]);ok=pay(P.i,P.cost,P.x,ex)}if(!ok){logP(P.i,'Not enough mana in your mana pool yet.');return render()}G.paying=null;P.cb(true);render()}
function cancelPay(){const P=G.paying;if(!P)return;G.paying=null;for(const id of Object.keys(G.manaUndo||{})){const c=C(+id);if(c&&c.ctrl===P.i&&canUndoMana(c))undoMana(c)}P.cb(false);render()}
function remainingCost(i,k,x){const pool={...G.p[i].pool};const c=[],h=[];
  for(const col of k.c){if(pool[col]>0)pool[col]--;else c.push(col)}
  for(const hy of k.h){const o=hy.find(l=>pool[l]>0);if(o)pool[o]--;else h.push(hy)}
  let left=0;for(const key in pool)if(typeof pool[key]==='number'&&key!=='HR')left+=pool[key];
  const g=Math.max(0,(k.g||0)+(x?(k.x||0)*x:0)-left);return costText({...k,c,h,g,x:0},0)}
function costText(k,x){let t='';if(k.x&&!x)t+='{X}'.repeat(k.x);if(k.g||(k.x&&x))t+=`{${k.g+(x?k.x*x:0)}}`;for(const c of k.c)t+=`{${c}}`;for(const h of k.h)t+=`{${h.join('/')}}`;for(const a of k.anti||[])t+=`{A${a}}`;t+='{?}'.repeat(k.any||0);t+='{½}'.repeat(k.half||0);t+='{HR}'.repeat(k.hr||0);return t||'{0}'}
function canPay(i,cost,x=0,ex){return !!payPlan(i,cost,x,ex)}
function pay(i,cost,x=0,ex){
  const pl=payPlan(i,cost,x,ex);if(!pl)return false;
  for(const k in pl.pool)G.p[i].pool[k]-=pl.pool[k];
  if(pl.halfUse)G.p[i].pool['½']-=pl.halfUse;
  for(const id of pl.sac||[]){const b=C(id);if(b&&b.zone==='bf'){log(`${PN(i)} sacrifices ${cname(b)} to pay {Bear}.`);sacrifice(b)}}
  for(const id of pl.cvk||[]){const k=C(id);if(k&&!k.tapped){k.tapped=true;log(`${PN(i)} taps ${cname(k)} to convoke.`)}}
  G.payGC=!!pl.gc;G.payBaba=[...new Set([...pl.taps.map(t=>t[0]).filter(id=>sc(C(id)).babaSource),...(Object.keys(pl.pool).length&&G.p[i].babaPool?G.p[i].babaPool:[])])];G.payDino=pl.taps.some(t=>chars(C(t[0])).sub.includes('Dinosaur'))||(Object.keys(pl.pool).length>0&&!!G.p[i].dinoPool);
  for(const sid of pl.stk||[]){const it=stackItem(sid);if(!it)continue;G.stack.splice(G.stack.indexOf(it),1);log(`${PN(i)} sacrifices ${esc(dname(it.name))} (a Treasure on the stack) for mana.`);const c=C(it.src);if(it.kind==='spell'&&!it.copy&&c&&c.zone==='stack')move(c,'gy')}
  if(pl.life)payLife(i,pl.life,'Phyrexian mana');
  for(const id of pl.gy||[]){log(`${cname(C(id))} is spent as mana from the graveyard.`);move(C(id),'ex')}
  const tapped=[...new Set(pl.taps.map(t=>t[0]))];
  for(const id of tapped){const c=C(id);const t0=pl.taps.find(t=>t[0]===id);const a=manaAbilities(c)[t0[2]||0];if((c.cnt.unstun||0)>0){addCounter(c,'unstun',-1);log(`${cname(c)} removes an unstun counter instead of tapping.`)}else c.tapped=true;const extra=pl.taps.filter(t=>t[0]===id).length;if(a&&a.after)a.after(c,t0[1]);if(a&&a.amount>extra)addMana(i,pl.taps.find(t=>t[0]===id)[1],a.amount-extra);if(sc(c).onTapMana)sc(c).onTapMana(c,pl.taps.find(t=>t[0]===id)[1])}
  if(tapped.length)log(`${PN(i)} taps ${tapped.map(id=>cname(C(id))).join(', ')} for mana.`);
  if(pl.halfAdd)addMana(i,'½',pl.halfAdd);if(pl.hrUse){G.p[i].pool.HR-=pl.hrUse;if(!G.p[i].pool.HR)delete G.p[i].pool.HR}if(pl.hrAdd)addMana(i,'HR',pl.hrAdd);
  for(const id of pl.ctr||[]){const c=C(id);if(c)ctrUse(c)}
  for(const id of pl.pip||[]){const c=C(id);if(c&&c.zone==='bf'){log(`${PN(i)} spends ${cname(c)}.`);move(c,'gy')}}
  if(pl.refund){addMana(i,'C',pl.refund);log(`${PN(i)} adds ${'{C}'.repeat(pl.refund)} from a negative cost.`)}
  G.lastPaidCols=[...new Set([...Object.keys(pl.pool||{}),...(pl.taps||[]).map(t=>t[1])].filter(k=>COLORS.includes(k)||ODDCOL.includes(k)))];reclaimSync(i);return true;
}
function reclaimSync(i){const r=G.p[i].reclaim;if(!r||!r.length)return;while(r.length>(G.p[i].pool.G||0)){const c=C(r.shift());if(c&&c.zone==='rev')move(c,'gy')}}
function canUndoMana(c){const u=G.manaUndo&&G.manaUndo[c.id];if(!u||c.zone!=='bf'||!c.tapped)return false;const P=G.p[u.pi].pool;return Object.keys(u.d).every(k=>(P[k]||0)>=u.d[k])}
function undoMana(c){if(!canUndoMana(c))return false;const u=G.manaUndo[c.id];const P=G.p[u.pi].pool;for(const k in u.d){P[k]-=u.d[k];if(!P[k])delete P[k]}c.tapped=false;delete G.manaUndo[c.id];log(`${PN(u.pi)} untaps ${cname(c)} and removes the unspent mana.`);return true}
function emptyPools(force){G.manaUndo={};G.p.forEach((p,i)=>{if(keepsMana(i))return;if(!force&&perms().some(s=>s.ctrl===i&&sc(s).keepUntilCleanup))return;if(p.bot){if(p.pool.Milk>0){log(`${PN(i)} drinks ${'{Milk}'.repeat(p.pool.Milk)}.`);lifeChange(i,2*p.pool.Milk);p.pool.Milk=0}if(p.pool.Bear>0){createToken(i,'Bear Token___',p.pool.Bear);p.pool.Bear=0}if(p.pool.Mummy>0){createToken(i,'Mummy_',p.pool.Mummy);p.pool.Mummy=0}}p.dinoPool=false;p.babaPool=null;const keepR=p.keepR===G.turn?(p.pool.R||0):0;const keepT=perms().some(s=>s.ctrl===i&&sc(s).keepT)?(p.pool.T||0):0;const n0=poolCount(i)-keepR-keepT;const n=n0;p.pool={};if(keepR)p.pool.R=keepR;if(keepT)p.pool.T=keepT;const kRad=Math.min(p.radPool||0,n);p.radPool=kRad;if(kRad){p.pool.C=(p.pool.C||0)+kRad;log(`${PN(i)}'s unspent rad mana becomes {C}.`)}if(n-kRad>0&&perms().some(s=>sc(s).manaBurn))lifeChange(i,-(n-kRad),'mana burn')});G.p.forEach((p,i)=>reclaimSync(i))}

/* ---------- targets ---------- */
const objKey=o=>o.t==='player'?'p'+o.p:o.t==='stack'?'s'+o.sid:'c'+o.id;
function allObjects(spec){
  const out=[{t:'player',p:0},{t:'player',p:1}];
  for(const p of G.p)for(const id of p.bf)out.push({t:'card',id});
  const zs=!spec||!spec.zone||spec.zone==='bf'?[]:spec.zone==='any'?['gy','ex','sb']:[spec.zone];
  for(const z of zs)for(const p of G.p)for(const id of p[z]||[])out.push({t:'card',id});
  for(const s of G.stack)out.push({t:'stack',sid:s.sid});
  return out;
}
function protects(c,src){if(src&&perms().some(e=>e.attached===c.id&&e!==src&&sc(e).protEquipped&&sc(e).protEquipped(e,src)))return true;if(src&&src!==c&&c.mods&&c.mods.some(m=>m.k==='protPlayer'&&m.p===src.ctrl))return true;const p=sc(c).protFrom;return !!(p&&src&&src!==c&&p(c,src))}
function legalTargets(spec,ctx){
  let L=legalTargets0(spec,ctx);
  if(G.turnFlags?.polite&&ctx&&ctx.ctrl===G.active){const me=ctx.ctrl;L=L.filter(o=>o.t==='player'?o.p===me:o.t==='stack'?(stackItem(o.sid)?.ctrl===me):o.t==='card'?(C(o.id).zone==='bf'?C(o.id).ctrl===me:C(o.id).owner===me):true)}const must=L.filter(o=>o.t==='card'&&C(o.id).zone==='bf'&&sc(C(o.id)).mustTarget&&sc(C(o.id)).mustTarget(C(o.id),ctx));return must.length?must:L;
}
function legalTargets0(spec,ctx){
  return allObjects(spec).filter(o=>{
    if(o.t==='card'){const c=C(o.id);if(spec.zone==='any'?!['bf','gy','ex','sb'].includes(c.zone):(spec.zone||'bf')!==c.zone)return false;if(c.zone==='bf'){if(c.mods.some(m=>m.k==='protPlayer'&&m.p===ctx.ctrl))return false;if(c.ctrl!==ctx.ctrl&&(hasKw(c,'hexproof')||hasKw(c,'shroud')))return false;if(hasKw(c,'shroud'))return false}}
    if(o.t==='stack'&&ctx.sid===o.sid)return false;
    if(o.t==='card'&&ctx.src&&protects(C(o.id),C(ctx.src)))return false;
    return spec.filter(o,ctx);
  });
}
const T={
  perm:{desc:'target permanent',filter:o=>o.t==='card'},
  nonland:{desc:'target nonland permanent',filter:o=>o.t==='card'&&!is(C(o.id),'Land')},
  creature:{desc:'target creature',filter:o=>o.t==='card'&&is(C(o.id),'Creature')},
  player:{desc:'target player',filter:o=>o.t==='player'},
  opponent:{desc:'target opponent',filter:(o,x)=>o.t==='player'&&o.p!==x.ctrl},
  any:{desc:'any target',filter:o=>o.t==='player'||(o.t==='card'&&(is(C(o.id),'Creature')||is(C(o.id),'Planeswalker')))},
  spell:{desc:'target spell',filter:o=>o.t==='stack'&&stackItem(o.sid)?.kind==='spell'},
};
const stackItem=sid=>G.stack.find(s=>s.sid===sid);
function objLabel(o){if(o.t==='player')return PN(o.p);if(o.t==='stack'){const s=stackItem(o.sid);return s?`<b class="cn">${esc(s.name)}</b>`:'a spell'}return C(o.id)?cname(C(o.id)):'a card'}
function stillLegal(o,spec,ctx){
  if(o.t==='player')return true;
  if(o.t==='stack')return !!stackItem(o.sid)&&spec.filter(o,ctx);
  const c=C(o.id);return c&&c.zone===(spec.zone||'bf')&&spec.filter(o,ctx);
}

/* ---------- asks (human prompts / bot answers) ---------- */
function ask(pi,spec,cb){
  if(G.p[pi].bot){cb(botAnswer(pi,spec));return}
  G.ask={...spec,pi,cb};render();
}
function answer(v){const a=G.ask;if(!a)return;G.ask=null;a.cb(v);render()}
function chooseTargets(pi,specs,ctx,cb,out=[]){
  if(out.length===specs.length)return cb(out);
  const spec=specs[out.length],legal=legalTargets(spec,ctx).filter(o=>!spec.distinct||!out.some(x=>objKey(x)===objKey(o)));
  if(!legal.length){if(spec.optional){out.push(null);return chooseTargets(pi,specs,ctx,cb,out)}return cb(null)}
  ask(pi,{kind:'target',prompt:`Choose ${spec.desc} for ${esc(ctx.label)}.`,legal,spec,ai:spec.ai,cancel:ctx.cancelable},o=>{if(o==null)return cb(null);out.push(o);chooseTargets(pi,specs,ctx,cb,out)});
}
const yesno=(pi,prompt,ai,cb)=>ask(pi,{kind:'choice',prompt,options:['Yes','No'],ai:()=>ai?0:1},k=>cb(k===0));
function chooseCards(pi,prompt,ids,min,max,ai,cb){if(!ids.length&&!min)return cb([]);const cc=!!G.inCost;ask(pi,{kind:'cards',prompt,cards:ids,min,max,ai,costCancel:cc},v=>{if(v==null&&cc){const f=G.costAbort;G.costAbort=null;return f&&f()}cb(v||[])})}

/* ---------- events / triggers ---------- */
const intersects=c=>G&&c?Object.values(G.cards).filter(k=>k.zone==='bf'&&k.attached===c.id&&sc(k).intersect).length:0;
function emit(ev,data){
  G.noTrig=perms().some(p=>sc(p).noTriggers);
  for(const id of Object.keys(G.cards)){
    const c=G.cards[id];if(c.illegible)continue;if(G.noTrig)break;const sn=c.became&&SCRIPTS[c.became]?c.became:c.name;const s=SCRIPTS[sn];if(!s||!s.triggers)continue;
    for(const [k,t] of s.triggers.entries()){
      if(t.on!==ev)continue;
      const z=t.zone||'bf';
      if(z!=='any'&&z!==c.zone&&!(t.self&&(ev==='dies'||ev==='ltb')&&data.card&&data.card.id===c.id))continue;
      if(t.self&&data.card&&data.card.id!==c.id)continue;
      if(t.cond&&!t.cond(c,data))continue;
      const times=1+3*(c.zone==='bf'?intersects(c):0);for(let q=0;q<times;q++)G.trig.push({src:c.id,sname:sn,ctrl:c.zone==='bf'?c.ctrl:c.owner,key:k,data:serial(data),name:chars(c).name});
    }
  }
  for(const h of G.delayed||[])if(h.on===ev&&(!h.cond||h.cond(data))){G.trig.push({src:h.src,ctrl:h.ctrl,key:'delayed',fn:h.fn,data:serial(data),name:h.name});if(h.once)h.done=true}
  if(G.delayed)G.delayed=G.delayed.filter(h=>!h.done);
}
const serial=d=>{const o={};for(const k in d){const v=d[k];if(v&&typeof v==='object'&&'id' in v&&'owner' in v){const ch=v.chars||(v.zone==='bf'?chars(v):null);o[k]={id:v.id,lki:ch?{p:ch.p,tg:ch.tg,cols:ch.cols,types:ch.types,name:ch.name}:null,ctrl:v.ctrl}}else o[k]=v}return o};
function trigDef(t){if(t.key==='delayed')return{resolve:t.fn,targets:t.targets};return SCRIPTS[t.sname||C(t.src).name].triggers[t.key]}
const DTXT={"Special Guest": "the special guest retires or leaves", "Blitz": "sacrifice it at end of turn / draw a card when it dies", "Warp": "exile it at the beginning of the end step", "Valgavoth": "return the exiled creature tapped", "Unearth": "exile the unearthed creature", "Rebound": "you may cast it again for free", "Pie Break": "draw a card", "Panic": "draw a card for each panicked creature", "Pact of-": "pay the pact or lose the game", "Mother of Roons": "return the exiled creature", "Lazav": "Lazav stops being a copy", "Karn Marx": "the means of production return", "Imprisoned in the Son": "the imprisoned permanent returns", "Icetill Explore": "mill a card", "Hyperlink": "surveil for each damage", "Harming Prince": "put the exiled creature into its owner's graveyard", "Freak Attack": "sacrifice the freak", "Frantic Perch": "untap a land you control", "Feel the _ain": "add {C} equal to the countered spell's mana value", "Fear of Identity Fraud": "control returns", "Exalted": "the lone attacker gets +X/+X", "Dump": "draw a card", "Drunken Purchase": "you gain control of the permanent; its controller gets three Treasures", "Die": "the prepared creature must cast Die and is sacrificed", "Decayed": "sacrifice it at end of combat", "Dash": "return it to its owner's hand", "Danishing Light": "the exiled permanent returns; create a Needleverge Pathway", "Dackula": "the creature returns to its owner", "Blood Mortgage": "cumulative upkeep: pay life", "Baba is Land": "Baba is Land stops being a copy", "Aboveground Sea": "sacrifice this land", "A Snake Walks Into a Bar": "draw a card", "Fuck You, I'm Sideboarding Now": "pay {2/P}{P} or lose the game", "ABSOLUTE SAGE MENTUS": "cast the card drawn onto the stack", "ADDRESS ME": "you may change a target to ADDRESS ME", "Fastest Blink in the West": "the blinked creature returns", "Man Too Angry to Die": "he attacks right now", "Pegasus": "look at target opponent's hand", "Professor Mephistopheles": "learn", "Thran Dynamo": "put a stun counter on up to one tapped land", "Inside Out": "you may put the exiled card into Inside Out", "Every Ikea Is The Same Building": "you may send the exiled card to IKEA"};
function putTriggers(done){
  const order=[...G.trig.filter(t=>t.ctrl===G.active),...G.trig.filter(t=>t.ctrl!==G.active)];G.trig=[];
  const step=k=>{
    if(k>=order.length)return done();
    const t=order[k],def=trigDef(t);
    const item={sid:++G.sidc,kind:'trigger',src:t.src,ctrl:t.ctrl,name:t.name,key:t.key,sname:t.sname,fn:t.fn,data:t.data,text:def.text||t.text||(t.key==='delayed'&&DTXT[t.name])||'Triggered ability',targets:[]};
    if(def.targets){chooseTargets(t.ctrl,def.targets,{ctrl:t.ctrl,label:t.name,src:t.src},tg=>{if(!tg){log(`${esc(dname(t.name))}'s ability has no legal targets and is removed.`);return step(k+1)}item.targets=tg;pushStack(item,()=>step(k+1))})}
    else pushStack(item,()=>step(k+1));
  };
  step(0);
}
function delayed(src,ctrl,name,on,fn,cond,once=true){(G.delayed=G.delayed||[]).push({src:src.id,ctrl,name,on,fn,cond,once})}
function pushStack(item,done){
  G.stack.push(item);
  if(item.kind==='spell')log(`${PN(item.ctrl)} casts <b class="cn">${esc(dname(item.name))}</b>${item.targets?.filter(Boolean).length?' targeting '+item.targets.filter(Boolean).map(objLabel).join(' and '):''}.`);
  else log(`<b class="cn">${esc(dname(item.name))}</b> ${item.kind==='trigger'?'triggers':'ability is activated'}${item.targets?.filter(Boolean).length?' targeting '+item.targets.filter(Boolean).map(objLabel).join(' and '):''}.`);
  for(const o of item.targets||[])if(o&&o.t==='card'&&C(o.id).zone==='bf')emit('targeted',{card:C(o.id),by:item.ctrl});
  // ward
  const wards=(item.targets||[]).filter(o=>o&&o.t==='card'&&C(o.id).zone==='bf'&&C(o.id).ctrl!==item.ctrl&&wardOf(C(o.id))&&(!sc(C(o.id)).wardIf||sc(C(o.id)).wardIf(C(o.id),item)));
  const next=k=>{
    if(k>=wards.length)return done&&done();
    const t=C(wards[k].id),w=wardOf(t);
    if(!stackItem(item.sid))return done&&done();
    if(w.custom)return w.custom(t,item,()=>next(k+1));
    const cost=parseCost(w.cost);
    if(canPay(item.ctrl,cost))yesno(item.ctrl,`Ward: pay ${w.cost} or ${esc(dname(item.name))} is countered.`,true,y=>{if(y&&pay(item.ctrl,cost))next(k+1);else{counter(item.sid,'ward');done&&done()}});
    else{log(`${cname(t)}'s ward triggers.`);counter(item.sid,'ward');done&&done()}
  };
  next(0);
}
function wardOf(c){const s=sc(c);if(s.ward)return s.ward;const m=face(c).o.match(/Ward\s*(\{[^}]+\}(?:\{[^}]+\})*)/i);return m?{cost:m[1]}:null}

/* ---------- game flow ---------- */
function newGameState(o){
  uid=0;
  G={opts:o,cards:{},p:[],turn:0,active:0,step:-1,prio:null,dec:null,passes:0,stack:[],trig:[],delayed:[],sidc:0,ts:0,over:false,mode:null,auto:null,attackers:[],mull:0,ask:null,landsPlayed:0,spellsTurn:0,extra:[],monarch:null};
  [[o.me||'Player',0,o.deck,o.sb],[o.opp,1,o.oppDeck,o.oppSb]].forEach(([name,bot,deck,sb],i)=>{
    G.p.push({name,bot:i===1&&o.remote?0:bot,remote:i===1&&!!o.remote,life:20,lib:[],hand:[],gy:[],ex:[],rev:[],bf:[],sb:[],cmd:[],pool:{},clock:1500,drewEmpty:false,cnt:{}});
    for(const n of deck)mkCard(n,i,'lib');
    for(const n of sb||[])mkCard(n,i,'sb');
    G.p[i].lib=Object.values(G.cards).filter(c=>c.owner===i&&c.zone==='lib').map(c=>c.id);shuffle(G.p[i].lib);
    G.p[i].sb=Object.values(G.cards).filter(c=>c.owner===i&&c.zone==='sb').map(c=>c.id);
  });
}
function startTurn(p){
  if(G.over)return;
  let flags={};
  if(G.extra.length){const e=G.extra.shift();p=e.p;flags=e;log(`<span class="n">Extra turn</span> · ${esc(G.p[p].name)}${e.polite?' (polite)':''}`)}
  if(G.twist&&G.twist[p]){flags={...flags,skip:G.twist[p]};delete G.twist[p]}
  G.turn++;G.active=p;G.p[p].ownTurn=G.turn;G.step=-1;G.attackers=[];G.auto=null;G.landsPlayed=0;G.extraLands=0;G.spellsTurn=0;G.turnFlags=flags;G.entered=[];G.extraCombat=0;
  for(const pl of G.p){pl.drawn=0;pl.spells=0;pl.abilitiesN=0}
  log(`<span class="n">Turn ${G.turn}</span> · ${esc(G.p[p].name)}`);
  if(G.p[p].pieBreak){G.p[p].pieBreak=false;log('Pie break! Everyone gets a Food.');createToken(0,'Food Token_');createToken(1,'Food Token_');G.step=STEPS.length;render();return later(nextStep,600)}
  nextStep();
}
const metaKnight=()=>perms().some(s=>sc(s).fliersFirst);
const fsKw=c=>metaKnight()?hasKw(c,'flying'):hasKw(c,'first strike');
function hasFirstStrike(){return combatants().some(c=>fsKw(c)||hasKw(c,'double strike'))}
function combatants(){return perms().filter(c=>c.att||c.blk||(c.blkAlso||[]).length)}
function skipStep(s){
  if(s.id==='draw'&&G.turn===1)return `${PN(G.active)} skips their draw step.`;
  if((s.id==='block'||s.id==='dmg')&&!G.attackers.length)return 1;
  if(s.id==='fsdmg'&&(!G.attackers.length||!hasFirstStrike()))return 1;
  if(s.id==='lsdmg'&&(!G.attackers.length||!combatants().some(c=>hasKw(c,'last strike'))))return 1;
  return 0;
}
const PHASE_OF={untap:'beginning',upkeep:'beginning',draw:'beginning',main1:'main1',boc:'combat',attack:'combat',block:'combat',fsdmg:'combat',dmg:'combat',lsdmg:'combat',eoc:'combat',main2:'main2',end:'ending',cleanup:'ending'};
const PHASES={beginning:['untap','upkeep','draw'],main:['main2'],combat:['boc','attack','block','fsdmg','dmg','lsdmg','eoc'],ending:['end','cleanup']};
function phaseRange(ph){const ids=PHASES[ph];return[STEPS.findIndex(s=>s.id===ids[0]),STEPS.findIndex(s=>s.id===ids[ids.length-1])]}
function queuePhase(ph,opts={}){(G.phaseQ=G.phaseQ||[]).push({ph,...opts});log(`An extra ${ph} phase will ${opts.now?'begin now':'follow this phase'}.`)}
function nextStep(){
  if(G.over)return;
  if(G.step>=0)for(const s2 of perms())if(sc(s2).stepEnd)sc(s2).stepEnd(s2);
  if(STEPS[G.step]?.id==='eoc'){for(const c of Object.values(G.cards)){c.att=false;c.blk=null;c.blocked=false;c.atkTarget=null;c.blkAlso=null}G.attackers=[]}
  let jumped=false;
  {const ip=G.inPhase&&G.inPhase[G.inPhase.length-1];if(ip&&G.step===ip.end){G.inPhase.pop();if(ip.timeStop!=null){G.timeStop=null;log('Time resumes.')}G.step=ip.ret-1;jumped=true}}
  if(!jumped){const cur=STEPS[G.step],nx=STEPS[G.step+1];const i=(G.phaseQ||[]).findIndex(q=>q.now||(cur&&(!nx||PHASE_OF[cur.id]!==PHASE_OF[nx.id])));
    if(i>=0&&G.step>=0){const q=G.phaseQ.splice(i,1)[0];const [a,b]=phaseRange(q.ph);(G.inPhase=G.inPhase||[]).push({end:b,ret:G.step+1,timeStop:q.timeStop});if(q.land)G.extraLands=(G.extraLands||0)+1;if(q.timeStop!=null)G.timeStop=q.timeStop;log(`An extra ${q.ph} phase begins.`);G.step=a-1;jumped=true}}
  if(!jumped&&STEPS[G.step]?.id==='main2'&&G.extraCombat>0){G.extraCombat--;G.step=STEPS.findIndex(s=>s.id==='boc')-1;log('There is an additional combat phase.')}
  G.step++;G.prio=null;emptyPools();
  if(G.step>=STEPS.length)return startTurn(1-G.active);
  const s=STEPS[G.step];
  const tw=G.turnFlags?.skip||[],ph=PHASE_OF[s.id];
  if(tw.includes(ph)){G.turnFlags.logged=G.turnFlags.logged||[];if(!G.turnFlags.logged.includes(ph)){G.turnFlags.logged.push(ph);log(`${PN(G.active)} skips the ${ph==='main1'?'first main':ph==='main2'?'second main':ph} phase (Time Twist).`)}return nextStep()}
  const sk=skipStep(s);
  if(sk){if(typeof sk==='string')log(sk);return nextStep()}
  const a=G.active;
  if(s.id==='untap'&&G.turnFlags.skipUntap){render();return later(nextStep,250)}
  if(s.id==='untap'){for(const id of G.p[a].bf){const c=C(id);if(!c.tapped&&sc(c).unstunOnUntap){addCounter(c,'unstun');log(`${cname(c)} untaps while untapped and gets an unstun counter.`)}if(c.tapped&&c.cnt.stun){addCounter(c,'stun',-1);log(`${cname(c)} stays tapped (stun counter).`)}else if(!sc(c).noUntap&&!c.noUntap){if(c.tapped)emit('untapped',{card:c});c.tapped=false}c.sick=false}emit('untap',{pi:a});if(G.superSpeed&&G.superSpeed.opp===a){const ss=G.superSpeed;G.superSpeed=null;log(`${PN(ss.p)} takes a Super Speed turn between ${PN(a)}'s untap and upkeep.`);G.extra.unshift({p:ss.p},{p:a,skipUntap:true});render();return later(()=>startTurn(ss.p),250)}render();return later(nextStep,250)}
  if(s.id==='draw'){G.drawStepNow=true;try{if(G.turnFlags?.yummy){log(`${PN(a)} has a Yummy turn.`);createToken(a,'Food Token_')}else draw(a,1)}finally{G.drawStepNow=false}}
  if(s.id==='eoc')retireGuests();
  if(s.id==='end'&&G.monarch===a){if(G.lionKing){log(`${PN(a)} is Disney's The Lion King.`);createToken(a,'Savannah Lions (Token)',1,{tapped:true})}else{log(`${PN(a)} draws a card for being the monarch.`);draw(a,1)}}
  if(s.id==='main1'&&G.p[a].rad>0){const p=G.p[a];const n=Math.min(p.rad,p.lib.length);let hit=0;for(let k=0;k<n;k++){const c=C(p.lib[p.lib.length-1]);move(c,'gy');if(!is(c,'Land'))hit++}log(`${PN(a)} mills ${n} from rad counters.`);if(hit){lifeChange(a,-hit,'radiation');p.rad-=hit}}
  emit('step',{step:s.id,active:a});
  if(s.id==='attack')return declareAttackers(()=>afterTBA());
  if(s.id==='block')return declareBlockers(()=>afterTBA());
  if(s.id==='fsdmg')combatDamage(true);
  if(s.id==='dmg')combatDamage(false);
  if(s.id==='lsdmg')combatDamage('last');
  if(s.id==='cleanup')return cleanup();
  afterTBA();
}
function afterTBA(){G.passes=0;give(G.active)}
function maxHand(i){const own=perms().filter(s=>s.ctrl===i);if(own.some(s=>sc(s).noMaxHand))return Infinity;let m=G.p[i].handSize??7;for(const s of own)if(sc(s).handMult)m*=sc(s).handMult;return m}
function cleanup(){
  emptyPools(true);
  const a=G.active,P=G.p[a],n=P.hand.length-maxHand(a);
  const fin=()=>{
    retireGuests();
    for(const c of Object.values(G.cards)){if(c.zone==='bf'){c.dmg=0;c.dtd=false}c.mods=c.mods.filter(m=>!m.eot)}
    emit('cleanup',{});
    if(G.trig.length){G.passes=0;return give(a)}
    render();later(nextStep,250);
  };
  if(n>0)ask(a,{kind:'discard',n,prompt:`Discard ${n} card${n>1?'s':''} to hand size.`,ai:()=>botDiscard(a,n)},ids=>{for(const id of ids)discard(C(id));fin()});
  else fin();
}
function checkSBA(){if(G.timeStop!=null)return false;if(G.handSeven===G.turn&&!G.over&&!G.inH7){G.inH7=1;for(const p of [0,1]){const h=G.p[p].hand;while(h.length>7)discard(C(h[h.length-1]));if(h.length<7&&G.p[p].lib.length)draw(p,7-h.length)}G.inH7=0}
  let again=true;
  while(again){
    again=false;
    const l=G.p.map((p,k)=>(p.life<=0||p.drewEmpty||p.lost||(p.poison||0)>=10)&&!perms().some(s=>s.ctrl===k&&sc(s).cantLose));
    if(l[0]||l[1]){end(l[0]&&l[1]?'The game is a draw.':l[0]?`${G.p[1].name} has won the game.`:`${G.p[0].name} has won the game.`,l[0]&&l[1]?-1:l[0]?1:0);return true}
    for(const c of perms()){
      const ch=chars(c);
      if(ch.types.includes('Creature')){
        if(ch.tg<=0){const rd=sc(c).replaceDie;if(rd&&rd(c)){regenerate(c);again=true;continue}log(`${cname(c)} has 0 toughness and is put into a graveyard.`);move(c,'gy');again=true;continue}
        if((c.dmg>=ch.tg||c.dtd)&&!ch.kw.has('indestructible')){if(destroy(c,'by lethal damage'))again=true;continue}
      }
      if(ch.types.includes('Battle')&&!ch.types.includes('Creature')&&(c.cnt.defense||0)<=0){log(`${cname(c)} is defeated.`);const own=c.ctrl;move(c,'ex');const df=sc(c).defeated;if(df)G.trig.push({src:c.id,ctrl:own,key:'delayed',name:chars(c).name,text:'Defeated — cast it transformed',data:{},fn:(x,d)=>df(c,own,d)});again=true;continue}
      if(ch.types.includes('Planeswalker')&&!ch.types.includes('Creature')&&(c.cnt.loyalty||0)<=0){log(`${cname(c)} has no loyalty and is put into a graveyard.`);move(c,'gy');again=true;continue}
      if(c.attached!=null){const t=C(c.attached);const ok=t&&(t.zone==='bf'||t.zone==='stack'&&sc(c).intersect);
        if(!ok){if(isAura(c)){log(`${cname(c)} is put into a graveyard (nothing to enchant).`);move(c,'gy');again=true;continue}c.attached=null}}
    }
    for(const p of G.p){
      const leg={};for(const id of p.bf){const c=C(id),ch=chars(c);if(ch.sup.includes('Legendary'))(leg[ch.name]=leg[ch.name]||[]).push(c)}
      const nml=p.bf.map(C).filter(c=>chars(c).sup.includes('Legendary')&&sc(c).nameling);
      if(nml.length){const others=p.bf.map(C).filter(c=>chars(c).sup.includes('Legendary')&&!sc(c).nameling);if(others.length){others.forEach(c=>{log(`${cname(c)} is put into a graveyard (legend rule: ${cname(nml[0])} has every name).`);move(c,'gy')});again=true}}
      for(const k in leg)if(leg[k].length>1){if(!p.bot&&!G.diag){const ids=G.p.indexOf(p)+':'+leg[k].map(c=>c.id).sort().join(',');G.legendQ=G.legendQ||[];if(!G.legendQ.includes(ids))G.legendQ.push(ids);continue}leg[k].sort((a,b)=>b.ts-a.ts).slice(1).forEach(c=>{log(`${cname(c)} is put into a graveyard (legend rule).`);move(c,'gy')});again=true}
    }
  }
  return false;
}
const isAura=c=>chars(c).sub.includes('Aura');
const ackKey=s=>[s.kind,s.src,s.key??'',s.text||s.name].join('|');
function give(i){
  if(G.over)return;
  if(G.timeStop!=null&&i!==G.timeStop){G.prio=i;return later(()=>pass(i),60)}
  if(checkSBA())return;
  if(G.legendQ&&G.legendQ.length){const [lp,ls]=G.legendQ.shift().split(':');const pl=+lp;const ids=ls.split(',').map(Number).filter(id=>C(id)&&C(id).zone==='bf'&&C(id).ctrl===pl);
    if(ids.length>1)return ask(pl,{kind:'cards',prompt:`Legend rule: choose the ${esc(dname(chars(C(ids[0])).name))} to keep.`,cards:ids,min:1,max:1,ai:()=>[ids[ids.length-1]]},v=>{const keep=(v&&v[0])||ids[ids.length-1];for(const id of ids)if(id!==keep){log(`${cname(C(id))} is put into a graveyard (legend rule).`);move(C(id),'gy')}give(i)});
    return give(i)}
  if(G.trig.length)return putTriggers(()=>give(i));
  G.prio=i;
  if(G.p[i].bot){G.autoP=false;render();botT=later(()=>botPriority(i),320);return}
  if(!G.stack.length)G.ackSeen=null;
  const yl=i===0?G.auto:G.auto1,seen=G.ackSeen&&G.ackSeen[i];
  const ms=yl&&yl===G.turn?140:G.stack.length?(!hasActions(i)&&seen&&seen.includes(ackKey(G.stack[G.stack.length-1]))?350:0):(autoPass(i)?(flowOf(i)==='arena'?1:140):0);
  G.autoP=ms>0;if(ms!==1)render();
  if(ms)botT=later(()=>pass(i),ms);
}
const ASKSTEPS=['upkeep','main1','boc','main2'];
function hasActions(i){const P=G.p[i];for(const c of [...P.hand,...P.bf,...P.gy,...P.ex,...(P.cmd||[]),...(P.lib.length?[P.lib[P.lib.length-1]]:[])].map(C))for(const o of playable(i,c))if(o.kind!=='ability'||!abilities(c)[o.key]?.mana)return true;return false}
const flowOf=i=>(i===0?(typeof localStorage!=='undefined'&&localStorage.getItem('hc-flow'))||'arena':(G.p[i].flow||'arena'));
function autoPass(i=0){
  const yl=i===0?G.auto:G.auto1;if(yl&&yl===G.turn)return true;
  if(flowOf(i)==='mtgo')return false;
  if(G.active===i&&['upkeep','main1','main2'].includes(STEPS[G.step].id))return false;
  if(!hasActions(i))return true;
  if(G.active===i&&ASKSTEPS.includes(STEPS[G.step].id))return false;
  const st=i===0?stops:(G.p[i].stops?{y:new Set(G.p[i].stops.y),o:new Set(G.p[i].stops.o)}:stops);
  return !(G.active===i?st.y:st.o).has(STEPS[G.step].id);
}
function ackTop(i){if(!G.stack.length)return;G.ackSeen=G.ackSeen||{};(G.ackSeen[i]=G.ackSeen[i]||[]).push(ackKey(G.stack[G.stack.length-1]))}
function pass(i){
  if(G.over||G.prio!==i||G.ask||G.paying)return;
  clearTimeout(botT);G.autoP=false;G.passes++;
  if(G.passes>=2){
    if(G.stack.length){G.prio=null;return resolveTop(()=>{G.passes=0;give(G.active)})}
    return nextStep();
  }
  give(1-i);
}
function crabIn(c,i){enterBf(c,i,{});if(c.zone!=='bf')return;c.mods.push({k:'addtypes',v:['Creature']},{k:'setpt',v:[0,2]},{k:'addsub',v:'Crab'});addCounter(c,'finality');log(`${cname(c)} enters as a 0/2 Crab with a finality counter.`)}
function resolveTop(done0){
  const it=G.stack[G.stack.length-1];G.curCtrl=it?it.ctrl:null;let done=(...a)=>{G.curCtrl=null;done0&&done0(...a)};
  const ctx=mkCtx(it);
  const specs=targetSpecs(it);
  const removeIt=()=>{const k=G.stack.indexOf(it);if(k>=0)G.stack.splice(k,1)};
  if(it.overload){removeIt();return resolveOverload(it,done)}
  if(it.targets&&it.targets.filter(Boolean).length&&specs.length){
    const ok=it.targets.map((o,k)=>!o||stillLegal(o,specs[k]||specs[0],ctx));
    if(!ok.some((v,k)=>v&&it.targets[k])){log(`<b class="cn">${esc(dname(it.name))}</b> is countered for having no legal targets.`);removeIt();if(it.kind==='spell'&&!it.copy)move(C(it.src),'gy');return done()}
    ctx.legal=ok;
  }
  log(`<b class="cn">${esc(dname(it.name))}</b> resolves.`);
  removeIt();
  if(it.scotland&&it.kind==='spell'&&!it.perm){log('<b>SCOTLAND FOREVER!</b>');const c=C(it.src);if(!it.copy&&c.zone==='stack')move(c,it.exileAfter?'ex':'gy');return done()}
  if(it.kind==='spell'){
    const c=C(it.src);
    if(it.perm){c.xPaid=it.x||0;
      if(it.copy){const t=tokenCopy(it.ctrl,c,{after:x=>{x.face=it.face||0}});return done()}
      const m=modeDef(c,it.mode);
      if(isAura(c)||m?.aura){const o=it.targets&&it.targets[0];enterBf(c,it.ctrl,{proto:it.mode==='proto',face:it.face,attach:o&&o.t==='card'?o.id:o&&o.t==='stack'?stackItem(o.sid)?.src:null,attachP:o&&o.t==='player'?o.p:null,kicked:it.kicked});return done()}
      if(sc(c).replaceEnter&&!it.replaced){return sc(c).replaceEnter(c,it.ctrl,ok=>{if(!ok){move(c,'gy');return done()}it.replaced=true;c.castEnter=true;enterBf(c,it.ctrl,{kicked:it.kicked});c.castEnter=false;done()})}
      if(/\+so/.test(it.mode||''))c.suspectedOffspring=true;
      if(it.crab&&!it.crabAfter){crabIn(c,it.ctrl);return done()}
      if(it.faceDown){c.became='Face-down 2/2';enterBf(c,it.ctrl,{});return done()}
      c.castEnter=true;c.castKey=it.mode;enterBf(c,it.ctrl,{proto:it.mode==='proto',face:it.face,kicked:it.kicked});c.castEnter=false;if(it.dino&&c.zone==='bf'&&is(c,'Creature')){c.mods.push({k:'kw',v:'trample'});log(`${cname(c)} enters with trample (dinosource).`)}c.suspectedOffspring=c.suspectedOffspring&&c.zone==='bf';return done();
    }
    const r=resolverOf(it);
    const after=()=>{if(it.crabAfter&&!it.copy&&c.zone==='stack'){crabIn(c,it.ctrl);return done()}if(!it.copy&&c.zone==='stack')move(c,it.exileAfter?'ex':'gy');done()};
    if(r)return r(ctx,after);
    log(`<i>${esc(dname(it.name))} has no scripted effect yet.</i>`);return after();
  }
  const r=it.fn||resolverOf(it);
  const nm=numModOf(it);if(nm){G.curNum=nm;const d0=done;done=()=>{G.curNum=null;d0()}}
  if(r)return r(ctx,done);
  done();
}
function resolveOverload(it,done){
  const specs=targetSpecs(it),r=resolverOf(it),c=C(it.src);
  log(`<b class="cn">${esc(dname(it.name))}</b> resolves, overloaded.`);
  const all=specs.length?legalTargets(specs[0],{ctrl:it.ctrl,sid:it.sid}):[];
  const run=k=>{if(k>=all.length||!r){if(it.kind==='spell'&&!it.copy&&c.zone==='stack')move(c,'gy');return done()}
    const ctx=mkCtx({...it,targets:[all[k],...(it.targets||[]).slice(1)]});r(ctx,()=>run(k+1))};
  run(0);
}
function mkCtx(it){return{it,ctrl:it.ctrl,src:C(it.src),card:C(it.src),targets:it.targets||[],data:it.data||{},opp:1-it.ctrl,mode:it.mode,kicked:it.kicked,x:it.x||0}}
function targetSpecs(it){
  if(it.kind==='trigger')return it.key==='delayed'?[]:SCRIPTS[it.sname||C(it.src).name].triggers[it.key].targets||[];
  if(it.kind==='ability')return abilityDef(C(it.src),it.key,it.zone)?.targets||[];
  const m=modeDef(C(it.src),it.mode);return m?.targets||[];
}
function resolverOf(it){
  const c=C(it.src);
  if(it.kind==='trigger')return SCRIPTS[it.sname||c.name].triggers[it.key].resolve;
  if(it.kind==='ability')return abilityDef(c,it.key,it.zone)?.resolve;
  return modeDef(c,it.mode)?.resolve;
}

/* ---------- casting ---------- */
function castModes(c){
  const s=sc(c),f=defOf(c.name).faces[0],ch=parseType(f.t);
  let modes;
  if(s.modes)modes=s.modes(c);
  else if(ch.types.includes('Land')||!f.m)modes=[];
  else{
    const perm=!ch.types.some(t=>t==='Instant'||t==='Sorcery');
    const aura=perm&&ch.sub.includes('Aura');
    modes=[{key:'main',label:'Cast '+f.n,cost:f.m,perm,aura,instant:ch.types.includes('Instant')||kwOf(f.o).includes('flash')||!!s.flash,targets:s.targets||(aura?[auraSpec(f.o)]:undefined),resolve:s.resolve,aiSkip:s.aiSkip,exileAfter:s.exileAfter,extraCost:s.extraCost}];
  }
  for(const s2 of G?perms():[]){const mm=sc(s2).modeMod;if(mm)modes=mm(s2,c,modes)}
  if(G&&G.p&&c.zone!=='bf')for(const id of [...(G.p[0].cmd||[]),...(G.p[1].cmd||[])]){const h=C(id);const hm=sc(h).cmdModeMod;if(hm)modes=hm(h,c,modes)}
  if(G&&c.zone==='hand')for(const id of [...G.p[c.owner].hand]){const h=C(id);if(h!==c){const hm=sc(h).handModeMod;if(hm)modes=hm(h,c,modes)}}
  const fb=f.o.match(/^Flashback ((?:\{[^}]+\})+)/m)||(s.flashback?[0,s.flashback]:null);
  if(fb)modes=modes.flatMap(m=>m.fromGy?[m]:[m,{...m,key:m.key+'+fb',label:m.label.replace(/ \{.*$/,'')+' with flashback '+fb[1],cost:fb[1],fromGy:true,exileAfter:true}]);
  const kick=f.o.match(/^Kicker ((?:\{[^}]+\})+)/m);
  if(kick&&!s.noKicker)modes=modes.flatMap(m=>[m,{...m,key:m.key+'+k',label:m.label+' with kicker '+kick[1],cost:(m.cost||'')+kick[1],kicked:true}]);
  return modes;
}
function auraSpec(o){
  const m=(o||'').match(/^Enchant ([^\n(]+)/m);const what=(m?m[1]:'creature').toLowerCase();
  if(/player/.test(what))return{desc:'target player to enchant',filter:o=>o.t==='player',harm:true};
  const kinds=['creature','land','planeswalker','artifact','enchantment','permanent'].filter(k=>what.includes(k));
  return{desc:'target '+what.trim(),filter:o=>o.t==='card'&&(kinds.includes('permanent')||kinds.some(k=>is(C(o.id),k[0].toUpperCase()+k.slice(1))))};
}
function modeDef(c,key){return castModes(c).find(m=>m.key===key)||(sc(c).copyModes||[]).find(m=>m.key===key)||(key==='prep'?prepMode(c):null)}
const sorcerySpeed=i=>G.active===i&&/main/.test(STEPS[G.step].id)&&!G.stack.length;
function canCastMode(i,c,m){
  if(G.stack.some(s=>s.splitSecond))return false;
  if(!(m.instant||sorcerySpeed(i)))return false;
  if(!allowed('cast',{pi:i,card:c,mode:m}))return false;
  if(G.p[i].noSpellsTurn===G.turn)return false;
  if(m.can&&!m.can(c,i))return false;
  if(!canPay(i,costOf(i,c,m.cost,m)))return false;
  if(m.targets&&m.targets.some(t=>!t.optional&&!legalTargets(t,{ctrl:i}).length))return false;
  return true;
}
function playable(i,c){
  const out=[];
  if(G.prio!==i||G.ask||G.over)return out;
  const fromEx=c.zone==='ex'&&(c.playEx===G.turn||c.castFromEx||(c.playUntil||0)>=G.turn)&&c.owner===i;
  const fromTop=c.zone==='lib'&&G.p[c.owner].lib[G.p[c.owner].lib.length-1]===c.id&&perms().some(s=>s.ctrl===i&&(sc(s).playTopAll||c.owner===i&&sc(s).playTop));
  const fromCmd=c.zone==='cmd'&&(c.commander||c.prepCopy)&&c.owner===i;
  if(c.zone==='hand'||fromEx||fromTop||fromCmd){
    const lf=landFaces(c);
    if((is(c,'Land')||lf.length)&&sorcerySpeed(i)&&G.landsPlayed<landLimit(i)&&allowed('land',{pi:i})){
      if(lf.length>1||!is(c,'Land'))lf.forEach(k=>out.push({kind:'land',face:k,label:'Play '+defOf(c.name).faces[k].n}));
      else out.push({kind:'land',label:'Play '+chars(c).name});
    }
    for(const m of castModes(c))if(!m.fromGy&&canCastMode(i,c,m))out.push({kind:'cast',mode:m,label:m.label});
  }
  if(c.zone==='bf'&&c.ctrl===i&&c.owner===i&&is(c,'Land')&&sorcerySpeed(i)&&G.landsPlayed<landLimit(i)&&allowed('land',{pi:i})&&perms().some(s=>s.ctrl===i&&sc(s).playLandsFromBf))out.push({kind:'land',label:'Play '+chars(c).name+' from the battlefield'});
  if(c.zone==='ex'&&c.owner===i&&is(c,'Land')&&!fromEx&&sorcerySpeed(i)&&G.landsPlayed<landLimit(i)&&allowed('land',{pi:i})&&perms().some(s=>s.ctrl===i&&sc(s).playLandsPublic))out.push({kind:'land',label:'Play '+chars(c).name+' from exile'});
  if(c.zone==='gy'&&c.owner===i&&is(c,'Land')&&sorcerySpeed(i)&&G.landsPlayed<landLimit(i)&&allowed('land',{pi:i})&&(perms().some(s=>s.ctrl===i&&(sc(s).crucible||sc(s).playLandsPublic))||G.p[i].gyLandsTurn===G.turn))out.push({kind:'land',label:'Play '+chars(c).name+' from your graveyard'});
  if(c.zone==='gy'&&c.owner===i&&G.p[i].gyCastTurn===G.turn&&!is(c,'Land')&&G.p[i].gy.filter(id=>id!==c.id).length>=3)for(const m of castModes(c))if(!m.fromGy&&canCastMode(i,c,m)){const ex0=m.extraCost;out.push({kind:'cast',mode:{...m,extraCost(cc,pi,cb){const g=G.p[pi].gy.filter(id=>id!==cc.id);chooseCards(pi,'Remove three other cards in your graveyard from the game.',g,3,3,()=>g.slice(0,3),ids=>{if(!ids||ids.length<3)return cb(false);ids.forEach(id=>{const k=C(id);move(k,'gone');log(`${cname(k)} is removed from the game.`)});if(ex0)return ex0(cc,pi,cb);cb(true)})}},label:m.label+' (from graveyard)'})}
  if(c.zone==='gy'&&c.owner===i)for(const m of castModes(c))if(m.fromGy&&canCastMode(i,c,m))out.push({kind:'cast',mode:m,label:m.label});
  for(const [k,a] of abilities(c).entries())if(canActivate(i,c,a))out.push({kind:'ability',key:k,label:a.label});
  return out;
}
function landFaces(c){const d=defOf(c.name);if(d.faces.length<2||sc(c).oneFace)return[];return d.faces.map((f,k)=>k).filter(k=>/Land/.test(d.faces[k].t))}
function playLand(i,c,faceK){
  G.landsPlayed++;if(c.zone==='bf')move(c,'rev');const go=()=>{log(`${PN(i)} plays ${cname(c)}.`);enterBf(c,i,{face:faceK,silent:true});G.passes=0;give(i)};
  if(sc(c).asEnters)return sc(c).asEnters(c,i,go);
  go();
}
function cast(i,c,m,cancel){
  const label=m.name||m.label.replace(/^Cast /,'');
  const go=tg=>{
    if(m.targets&&!tg){if(cancel)cancel();return}
    const cost=costOf(i,c,m.cost,m);
    const after=x=>humanPay(i,cost,x,null,ok=>{
      if(!ok){if(cancel)cancel();return}
      const fin=()=>{
        if(m.extraCost&&m.extraCostPaid===false){if(cancel)cancel();return}
        const fromZone=c.zone;if(fromZone==='cmd'&&c.commander)c.taxN=(c.taxN||0)+1;
        move(c,'stack');
        c.spentCols=G.lastPaidCols||[];G.lastPaidCols=[];const item={sid:++G.sidc,kind:'spell',src:c.id,ctrl:i,name:label,mode:m.key,modeLabel:m.key!=='main'?m.label:undefined,perm:m.perm,targets:tg||[],kicked:!!m.kicked,x,face:m.face,exileAfter:m.exileAfter,uncounterable:G.payGC||undefined,dino:G.payDino||undefined,baba:G.payBaba&&G.payBaba.length?G.payBaba:undefined};G.payGC=false;G.payDino=false;G.payBaba=null;
        G.spellsTurn++;G.p[i].spells=(G.p[i].spells||0)+1;G.p[i].gameSpells=(G.p[i].gameSpells||0)+1;G.gameSpellsAll=(G.gameSpellsAll||0)+1;
        pushStack(item,()=>{
          emit('cast',{card:c,ctrl:i,mode:m.key,types:parseType(defOf(c.name).faces[m.face||0].t).types,from:fromZone});
          stormCopies(i,c,item,()=>{G.passes=0;give(i)});
        });
      };
      if(m.extraCost){G.inCost=!G.p[i].bot;G.costAbort=()=>{if(cancel)cancel();render()};try{return m.extraCost(c,i,ok=>{G.inCost=false;if(!ok){if(cancel)cancel();return}fin()})}finally{G.inCost=false}}
      fin();
    });
    if(cost.x){const max=Math.max(0,maxX(i,cost));ask(i,{kind:'choice',prompt:`Choose X for ${esc(label)}.`,options:Array.from({length:max+1},(_,k)=>String(k)),ai:()=>max,cancel:true},k=>{if(k==null){if(cancel)cancel();return}after(k)})}
    else after(0);
  };
  if(m.targets)chooseTargets(i,m.targets,{ctrl:i,label,src:c.id,cancelable:true},go);else go(null);
}
function maxX(i,cost){let x=0;while(x<20&&canPay(i,cost,x+1))x++;return x}
function stormCopies(i,c,item,done){
  if(copiesBanned())return done();
  if(sc(c).noStorm&&!item.storm)return done();
  if(!item.storm&&!/^Storm\b/m.test(defOf(c.name).faces[item.face||0]?.o||''))return done();
  const n=G.spellsTurn-1;if(n<=0)return done();
  log(`Storm: ${cname(c)} is copied ${n} time${n>1?'s':''}.`);
  const specs=modeDef(c,item.mode)?.targets;
  const step=k=>{
    if(k>=n)return done();
    const fin=tg=>{G.stack.push({...item,sid:++G.sidc,copy:true,targets:tg||[],name:item.name+' (copy)'});step(k+1)};
    if(specs)chooseTargets(i,specs,{ctrl:i,label:item.name+' copy',src:c.id},tg=>fin(tg));else fin(null);
  };
  step(0);
}

/* ---------- activated abilities ---------- */
const COMPANION_AB={zone:'sb',label:'Companion — {3}: put it into your hand',cost:{mana:'{3}'},sorcery:true,ai:(c,i)=>G.p[i].hand.length<2,resolve(x,done){if(x.card.zone==='sb'){move(x.card,'hand');log(`${PN(x.ctrl)} puts their companion ${cname(x.card)} into their hand.`)}done()}};
function abilities(c){
  const out=[];const s=sc(c);
  {const t=c.zone==='bf'?1+3*intersects(c):1;for(const a of s.abilities||[])for(let q=0;q<t;q++)out.push(q?{...a,label:(typeof a.label==='string'?a.label:'')+` (copy ${q+1})`}:a)}
  if(c.zone==='sb'&&c.companion)out.push(COMPANION_AB);
  if(c.zone==='gy'&&G)for(const s of perms()){const g=sc(s).gyGrant;if(g)for(const a of g(s,c)||[])out.push(a)}
  if(c.zone==='bf')for(const m of (s.abilities?.some(a=>a.mana)?grantedMana(c):manaAbilities(c)))out.push({mana:true,label:m.opts.length===1?`Add {${m.opts[0]}}`:'Add mana',cost:{tap:m.tap,mana:m.cost},opts:m.opts,amount:m.amount,after:m.after,pre:m.pre,produce:m.produce});
  const o=face(c).o;
  const cyc=o.match(/^Cycling ((?:\{[^}]+\})+)/m);
  if(cyc&&!s.noCycling)out.push({zone:'hand',label:`Cycling ${cyc[1]}`,cost:{mana:cyc[1],discardSelf:true},cycling:true,aiCounter:s.cyclingAiCounter?(c,i)=>G.stack.length&&G.stack[G.stack.length-1].ctrl!==i&&curvingOut(1-i):null});
  for(const tm of o.matchAll(/^(\w+)cycling ((?:\{[^}]+\})+)/gm)){if(tm[1].toLowerCase()==='')continue;const ty=tm[1][0].toUpperCase()+tm[1].slice(1).toLowerCase();
    out.push({zone:'hand',label:`${ty}cycling ${tm[2]}`,cost:{mana:tm[2],discardSelf:true},typecycling:ty})}
  const eq=o.match(/^Equip ((?:\{[^}]+\})+)/m);
  if(eq&&!s.noEquip)out.push(equipAbility(eq[1]));
  if(c.prepared>0&&prepMode(c)){const pm=prepMode(c);out.push({zone:s.prepZone||'bf',label:`Cast ${pm.name} ${pm.cost} (prepared)`,cost:{mana:pm.cost},targets:pm.targets,timing:pm.instant?'instant':'sorcery',prep:true,aiCounter:pm.aiCounter,ai:pm.ai})}
  if(c.zone==='bf'){for(const sp of perms()){const g=sc(sp).grant;if(g)for(const a of g(sp,c)||[])out.push(a)}for(const sp of Object.values(G.cards))if(sp.zone==='cmd'){const g=sc(sp).cmdGrant;if(g)for(const a of g(sp,c)||[])out.push(a)}}
  return out;
}
function equipAbility(cost){return{label:`Equip ${cost}`,cost:{mana:cost},sorcery:true,targets:[{desc:'target creature you control',filter:(o,x)=>o.t==='card'&&is(C(o.id),'Creature')&&C(o.id).ctrl===x.ctrl,harm:false}],
  resolve(x,done){const t=C(x.targets[0].id);x.card.attached=t.id;log(`${cname(x.card)} is attached to ${cname(t)}.`);done()}}}
function prepMode(c){
  const s=sc(c);const d=defOf(c.name);if(d.faces.length<2&&!s.prep)return null;
  const f=d.faces[1]||d.faces[0];const t=parseType(f.t);const p=s.prep||{};
  return{key:'prep',name:f.n,cost:p.cost??f.m,instant:t.types.includes('Instant'),perm:!p.resolve&&!t.types.some(x=>x==='Instant'||x==='Sorcery'),targets:p.targets,resolve:p.resolve,aiCounter:p.aiCounter,ai:p.ai,extraCost:p.extraCost,face:1,aura:t.sub.includes('Aura')};
}
function abilityDef(c,key,zone){const a=abilities(c);return a[key]}
const abMana=(a,c,i)=>a.cost&&a.cost.manaFn?a.cost.manaFn(c,i):a.cost?.mana;
function abCost(i,c,a){let k=parseCost(abMana(a,c,i)||'');if(!a.mana)for(const s of perms()){const m=sc(s).abCostMod;if(m)k=m(s,i,c,a,k)||k}return k}
const costEmpty=k=>!k.g&&!k.c.length&&!k.h.length&&!k.x&&!(k.anti||[]).length&&!k.any&&!k.half;
function canActivate(i,c,a){
  const z=a.zone||'bf';if(c.zone!==z)return false;
  if(z==='bf'&&c.ctrl!==i&&!a.anyPlayer)return false;if(z!=='bf'&&c.owner!==i)return false;
  if(a.sorcery&&!sorcerySpeed(i))return false;
  if(a.timing==='sorcery'&&!sorcerySpeed(i))return false;
  if(z==='bf'&&!allowed('activate',{card:c,ab:a,mana:!!a.mana}))return false;
  if(!a.mana&&G.stack.some(s=>s.splitSecond))return false;
  if(a.cost?.tap){if(c.tapped||(is(c,'Creature')&&c.sick&&!hasKw(c,'haste'))){if(!(G.p[i].pool.T>0))return false}}
  if(a.cost?.life&&G.p[i].life<a.cost.life)return false;
  {const k=abCost(i,c,a);if(!costEmpty(k)&&!canPay(i,k,0,new Set(a.cost?.tap?[c.id]:[])))return false}
  if(a.targets&&a.targets.some(t=>!t.optional&&!legalTargets(t,{ctrl:i}).length))return false;
  if(a.can&&!a.can(c,i))return false;
  if(a.once&&c.usedTurn===G.turn)return false;
  return true;
}
function tapCost(c){if((c.cnt.unstun||0)>0){addCounter(c,'unstun',-1);log(`${cname(c)} removes an unstun counter instead of tapping.`);return true}if(c.tapped)return false;c.tapped=true;emit('tapped',{card:c});return true}
function payTap(i,c){if((c.cnt.unstun||0)>0&&!c.tapped){addCounter(c,'unstun',-1);log(`${cname(c)} removes an unstun counter instead of tapping.`);return}if(!c.tapped&&!(is(c,'Creature')&&c.sick&&!hasKw(c,'haste'))){c.tapped=true;emit('tapped',{card:c})}else{G.p[i].pool.T--;log(`${PN(i)} pays {T} with {T} mana.`)}}
function activate(i,c,key,cancel){
  const a=abilities(c)[key];
  if(a.mana){
    const fin0=col=>{const before={...G.p[i].pool},wasT=c.tapped,simple=!a.cost?.sac&&!a.cost?.mana&&!a.cost?.manaFn&&!a.cost?.life&&!a.cost?.extra&&!a.pre&&!a.after;G.manaUndo=G.manaUndo||{};if(chars(c).sub.includes('Dinosaur'))G.p[i].dinoPool=true;if(sc(c).babaSource)(G.p[i].babaPool=G.p[i].babaPool||[]).push(c.id);if((a.cost?.mana||a.cost?.manaFn)&&!pay(i,parseCost(abMana(a,c,i)),0,new Set([c.id]))){if(cancel)cancel();return}if(a.cost?.tap)payTap(i,c);if(a.cost?.sac)move(c,'gy');if(a.produce)a.produce(c,i,col);else addMana(i,col,a.amount||1);if(G.rain===G.turn&&is(c,'Land')&&chars(c).sub.includes('Island'))addMana(i,'U');log(`${PN(i)} ${a.cost?.tap?'taps':'uses'} ${cname(c)} for ${a.produceLabel||('{'+col+'}').repeat(a.amount||1)}.`);if(a.after)a.after(c,col);if(sc(c).onTapMana)sc(c).onTapMana(c,col);if(simple&&!wasT&&c.tapped&&!sc(c).onTapMana){const d={};for(const k in G.p[i].pool){const v=(G.p[i].pool[k]||0)-(before[k]||0);if(v>0)d[k]=v}G.manaUndo[c.id]={pi:i,d}}render();if(G.trig.length)give(i)};
    const fin=col=>{if(a.pre){G.inCost=!G.p[i].bot;G.costAbort=()=>render();try{return a.pre(c,i,ok=>{G.inCost=false;if(ok)fin0(col)})}finally{G.inCost=false}}fin0(col)};
    if(a.opts.length===1)fin(a.opts[0]);
    else ask(i,{kind:'choice',prompt:`Choose a color of mana to add with ${esc(dname(chars(c).name))}.`,options:a.opts.map(o=>`{${o}}`),ai:()=>0,cancel:true},k=>{if(k==null)return;fin(a.opts[k])});
    return;
  }
  const go=tg=>{
    if(a.targets&&!tg){if(cancel)cancel();return}
    let ax=0;
    const doIt=()=>{const k=abCost(i,c,a);if(costEmpty(k)){G.p[i].abilitiesN=(G.p[i].abilitiesN||0)+1;return doIt2()}
      const ex=new Set(a.cost?.tap?[c.id]:[]);
      const payX=x=>{ax=x;humanPay(i,k,x,ex,ok=>{if(!ok){if(cancel)cancel();return}G.p[i].abilitiesN=(G.p[i].abilitiesN||0)+1;doIt2()})};
      if(k.x){let mx=0;while(mx<40&&canPay(i,k,mx+1,ex))mx++;
        if(G.p[i].bot)return payX(mx);
        const opts=[];for(let n=0;n<=mx;n++)opts.push(String(n));
        return ask(i,{kind:'choice',prompt:`Choose X for ${esc(dname(chars(c).name))}.`,options:opts,cancel:true,ai:()=>mx},v=>{if(v==null){if(cancel)cancel();return}payX(v)})}
      payX(0)};
    const doIt2=()=>{
      if(a.cost?.tap)payTap(i,c);
      if(a.cost?.untap)c.tapped=false;
      if(a.cost?.life)payLife(i,a.cost.life);
      if(a.cost?.reveal)log(`${PN(i)} reveals ${cname(c)}.`);
      if(a.once)c.usedTurn=G.turn;
      if(a.cost?.discardSelf){log(`${PN(i)} ${a.cycling?'cycles':a.typecycling?a.label.split(' ')[0].toLowerCase()+'s':'discards'} ${cname(c)}.`);move(c,'gy');emit('discard',{card:c,pi:i})}
      if(a.cost?.sac){log(`${PN(i)} sacrifices ${cname(c)}.`);move(c,'gy')}
      if(a.cycling){draw(i,1);emit('cycle',{card:c,ctrl:i});G.passes=0;return give(i)}
      if(a.typecycling){emit('cycle',{card:c,ctrl:i});return searchLibrary(i,x=>{const t=parseType(defOf(x.name).faces[0].t);return a.typecycling==='Land'?t.types.includes('Land'):t.sub.includes(a.typecycling)||t.types.includes(a.typecycling)},'hand',()=>{G.passes=0;give(i)})}
      if(a.prep){
        const pm=prepMode(c);if(!sc(c).alwaysPrepared)c.prepared=Math.max(0,c.prepared-1);
        const goPrep=()=>{const item={sid:++G.sidc,kind:'spell',copy:true,src:c.id,ctrl:i,name:pm.name,mode:'prep',perm:pm.perm,face:1,targets:tg||[]};
        G.spellsTurn++;G.p[i].spells=(G.p[i].spells||0)+1;
        return pushStack(item,()=>{emit('cast',{card:c,ctrl:i,mode:'prep',prep:true,types:parseType(defOf(c.name).faces[1]?.t||'').types});stormCopies(i,c,item,()=>{G.passes=0;give(i)})})};
        return pm.extraCost?pm.extraCost(c,i,()=>goPrep()):goPrep();
      }
      if(a.instantEffect){a.instantEffect(c,i,tg,()=>{G.passes=0;give(i)});return}
      pushStack({sid:++G.sidc,kind:'ability',src:c.id,ctrl:i,name:chars(c).name,key,zone:c.zone,x:ax,text:typeof a.label==='string'?a.label:undefined,targets:tg||[]},()=>{G.passes=0;give(i)});
    };
    if(a.cost?.extra){G.inCost=!G.p[i].bot;G.costAbort=()=>{if(cancel)cancel()};try{return a.cost.extra(c,i,ok=>{G.inCost=false;if(ok)doIt();else if(cancel)cancel()},tg)}finally{G.inCost=false}}
    doIt();
  };
  if(a.targets)chooseTargets(i,a.targets,{ctrl:i,label:chars(c).name,src:c.id,cancelable:true},go);else go(null);
}

/* ---------- combat ---------- */
function canAttack(c,i){return c.zone==='bf'&&c.ctrl===i&&is(c,'Creature')&&!c.tapped&&!(c.sick&&!hasKw(c,'haste'))&&!hasKw(c,'defender')&&!sc(c).cantAttack&&allowed('attack',{card:c})&&!G.turnFlags?.polite}
function canBlock(b,a){
  if(!is(b,'Creature')||b.tapped)return false;
  if(sc(b).cantBlock||/can't block/i.test(face(b).o)&&!b.became)return false;
  if(b.suspected||hasKw(b,'decayed')||b.mods.some(m=>m.k==='cantBlock'))return false;
  if(!allowed('block',{card:b,attacker:a}))return false;
  if(hasKw(a,'flying')&&!hasKw(b,'flying')&&!hasKw(b,'reach'))return false;
  if(hasKw(a,'horsemanship')&&!hasKw(b,'horsemanship'))return false;
  if(a.mods.some(m=>m.k==='unblockable'))return false;
  if(a.atkTarget&&a.atkTarget.t==='card'&&C(a.atkTarget.id)&&sc(C(a.atkTarget.id)).attackersUnblockable)return false;
  if(protects(a,b))return false;
  return true;
}
/* attack targets: the defending player, battles they protect, and other attackable permanents */
function attackTargets(c,a){const out=[{t:'player',p:1-a}];for(const b of perms()){if(b.ctrl===a&&is(b,'Battle')&&b.protector!=null&&b.protector!==a)out.push({t:'card',id:b.id});else if(b.ctrl!==a&&is(b,'Battle')&&b.protector===a){}
  const at=sc(b).attackableBy;if(at&&b.ctrl!==a&&at(b,c))out.push({t:'card',id:b.id})}return out}
function chooseAttackTargets(a,ids,done){const step=k=>{if(k>=ids.length)return done();const c=C(ids[k]);const ts=attackTargets(c,a);if(ts.length<2){c.atkTarget=ts[0];return step(k+1)}
  ask(a,{kind:'choice',prompt:`${esc(dname(chars(c).name))} attacks…`,options:ts.map(o=>o.t==='player'?G.p[o.p].name:chars(C(o.id)).name+(is(C(o.id),'Battle')?` (defense ${C(o.id).cnt.defense||0})`:'')),
    ai:()=>{const k2=ts.findIndex(o=>o.t==='card'&&is(C(o.id),'Battle')&&(C(o.id).cnt.defense||0)<=chars(c).p);return k2>0?k2:ts.findIndex(o=>o.t==='card'&&sc(C(o.id)).attackableBy)>0&&Math.random()<.3?ts.findIndex(o=>o.t==='card'&&sc(C(o.id)).attackableBy):0}},
    k2=>{c.atkTarget=ts[k2??0];step(k+1)})};step(0)}
function startAttack(a,ids,done){
  G.attackers=[...ids];
  for(const id of ids){const c=C(id);c.att=true;if(!c.tapped&&!hasKw(c,'vigilance')){c.tapped=true;emit('tapped',{card:c})}}
  {const cnt=new Map();for(const id of ids){const k=cname(C(id));cnt.set(k,(cnt.get(k)||0)+1)}log(ids.length?`${PN(a)} attacks with ${[...cnt].map(([k,n])=>n>1?`${k} ×${n}`:k).join(', ')}.`:`${PN(a)} declares no attackers.`)}
  if(ids.length)G.p[a].attackedTurn=G.turn;
  chooseAttackTargets(a,ids,()=>{for(const id of ids){const c=C(id);if(c.atkTarget&&c.atkTarget.t==='card')log(`${cname(c)} attacks ${cname(C(c.atkTarget.id))}.`)}for(const id of ids)emit('attacks',{card:C(id)});done()});
}
function declareAttackers(done){
  const a=G.active,cands=G.p[a].bf.map(C).filter(c=>canAttack(c,a));
  if(!cands.length){log(`${PN(a)} declares no attackers.`);return done()}
  const forced=cands.filter(c=>c.mustAttack===G.turn||sc(c).alwaysAttacks).map(c=>c.id);
  ask(a,{kind:'attack',prompt:'Declare attackers.',cands:cands.map(c=>c.id),sel:[...forced],forced,ai:()=>botAttack(a,cands)},ids=>{
    ids=[...ids];for(const f of forced)if(!ids.includes(f)){ids.push(f);log(`${cname(C(f))} attacks if able.`)}
    // Ducks attack together
    if(ids.some(id=>chars(C(id)).sub.includes('Duck'))&&perms().some(s=>sc(s).ducksTogether&&s.ctrl===a))for(const d of G.p[a].bf.map(C))if(chars(d).sub.includes('Duck')&&is(d,'Creature')&&!ids.includes(d.id)&&!d.tapped)ids.push(d.id);
    startAttack(a,ids,done);
  });
}
function declareBlockers(done,d=1-G.active){
  if(G.timeStop!=null&&d!==G.timeStop){log(`${PN(d)} can't declare blockers while time is stopped.`);return done()}
  const cands=G.p[d].bf.map(C).filter(c=>is(c,'Creature')&&!c.tapped&&G.attackers.some(x=>C(x)&&canBlock(c,C(x))));
  if(!cands.length){log(`${PN(d)} declares no blockers.`);return done()}
  ask(d,{kind:'block',prompt:'Declare blockers: click one of your creatures, then the attacker it blocks.',cands:cands.map(c=>c.id),pairs:{},ai:()=>botBlock(d)},pairs=>{
    for(const aid of G.attackers){const at=C(aid),bs=Object.keys(pairs).filter(b=>pairs[b]===aid);if(at&&hasKw(at,'menace')&&bs.length===1)delete pairs[bs[0]]}
    // Ducks block together
    const duckB=Object.keys(pairs).find(b=>chars(C(b)).sub.includes('Duck'));
    if(duckB&&perms().some(s=>sc(s).ducksTogether&&s.ctrl===d))for(const k of G.p[d].bf.map(C))if(chars(k).sub.includes('Duck')&&is(k,'Creature')&&!k.tapped&&!pairs[k.id])pairs[k.id]=pairs[duckB];
    for(const b in {...pairs}){const at=C(pairs[b]);if(at&&at.mods.some(m=>m.k==='taxEvasion')){const k=parseCost('{2}');if(canPay(d,k)&&pay(d,k))log(`${PN(d)} pays {2} to block ${cname(at)} (tax evasion).`);else delete pairs[b]}}
    for(const b in pairs){C(b).blk=pairs[b]}
    const n=Object.keys(pairs).length;
    log(n?Object.keys(pairs).map(b=>`${cname(C(b))} blocks ${cname(C(pairs[b]))}.`).join(' '):`${PN(d)} declares no blockers.`);
    const many=Object.keys(pairs).map(C).filter(b=>sc(b).blockAny&&G.attackers.length>1);
    const extra=k=>{if(k>=many.length){for(const b in pairs){emit('blocks',{card:C(b),attacker:C(pairs[b])})}return done()}const b=many[k];const o=G.attackers.filter(x=>x!==b.blk&&C(x)&&canBlock(b,C(x)));
      chooseCards(d,`${chars(b).name} can block any number of creatures. Choose more attackers for it to block.`,o,0,o.length,()=>o,ids=>{b.blkAlso=ids;if(ids.length)log(`${cname(b)} also blocks ${ids.map(x=>cname(C(x))).join(', ')}.`);extra(k+1)})};
    extra(0);
  });
}
function combatDamage(first){
  const last=first==='last';if(last)first=false;
  const isLS=c=>hasKw(c,'last strike');
  const deals=c=>last?isLS(c):isLS(c)?false:first?(fsKw(c)||hasKw(c,'double strike')):(!fsKw(c)||hasKw(c,'double strike'))&&!(c.fsDone&&!hasKw(c,'double strike'));
  const ev=[],blockedBy=aid=>perms().filter(b=>b.blk===aid||(b.blkAlso||[]).includes(aid));
  for(const aid of G.attackers){
    const at=C(aid);if(!at||at.zone!=='bf'||!at.att)continue;
    const tgt=at.atkTarget&&(at.atkTarget.t==='player'||C(at.atkTarget.id)?.zone==='bf')?at.atkTarget:{t:'player',p:1-at.ctrl};
    const blockers=blockedBy(aid);
    if(deals(at)){
      let pw=Math.max(0,chars(at).p);
      if(!blockers.length&&!at.blocked)ev.push([at,tgt,pw]);
      else{
        for(const b of blockers){if(pw<=0)break;const need=Math.max(0,hasKw(at,'deathtouch')?1:Math.ceil(chars(b).tg-b.dmg));const n=b===blockers[blockers.length-1]&&!hasKw(at,'trample')?pw:Math.min(pw,need);ev.push([at,{t:'card',id:b.id},n]);pw-=n}
        if(pw>0&&hasKw(at,'trample'))ev.push([at,tgt,pw]);
      }
    }
    if(blockers.length)at.blocked=true;
  }
  for(const b of perms()){const as=[b.blk,...(b.blkAlso||[])].filter(Boolean).map(C).filter(a=>a&&a.zone==='bf'&&a.att);if(!as.length||!deals(b))continue;let pw=Math.max(0,chars(b).p);
    as.forEach((a,k)=>{if(pw<=0)return;const n=k===as.length-1?pw:Math.min(pw,Math.max(1,Math.ceil(chars(a).tg-a.dmg)));ev.push([b,{t:'card',id:a.id},n]);pw-=n})}
  for(const [src,o,n] of ev){
    if(o.t==='card'&&src.att&&C(o.id)&&sc(C(o.id)).attackableBy&&!is(C(o.id),'Battle')){const tc=C(o.id);if(tc.blocked!==true&&n>=0&&sc(tc).attackedHit)sc(tc).attackedHit(tc,src,n);continue}
    dealDamage(src,o,n,{combat:true});
    if(o.t==='player'&&n>0){emit('combatDamagePlayer',{card:src,player:o.p,n});if(G.monarch===o.p){G.monarch=src.ctrl;log(`${PN(src.ctrl)} becomes the monarch.`)}}
    if(first)src.fsDone=true;
  }
  if(last||(!first&&!combatants().some(c=>hasKw(c,'last strike'))))for(const c of Object.values(G.cards)){c.fsDone=false}
}
/* a separate combat with only the given attackers (Tilting, "attacks right now"), then the turn resumes */
function miniCombat(a,ids,done){
  ids=ids.filter(id=>C(id)&&C(id).zone==='bf'&&is(C(id),'Creature'));if(!ids.length)return done();
  const save={att:G.attackers,step:G.step};log('A separate combat begins.');
  for(const c of Object.values(G.cards)){if(c.att&&!ids.includes(c.id)){c.wasAtt=true}}
  startAttack(a,ids,()=>{const fin=()=>{for(const id of ids){const c=C(id);if(c){c.att=false;c.blocked=false;c.atkTarget=null}}for(const c of perms()){if(ids.includes(c.blk)){c.blk=null}c.blkAlso=null}
      G.attackers=save.att;for(const c of Object.values(G.cards))if(c.wasAtt){c.att=true;c.wasAtt=false}log('The separate combat ends; the turn resumes.');checkSBA();done()};
    declareBlockers(()=>{if(hasFirstStrike())combatDamage(true);checkSBA();combatDamage(false);checkSBA();if(combatants().some(c=>hasKw(c,'last strike')))combatDamage('last');fin()},1-a)});
}

/* ---------- shared blocks ---------- */
function counter(sid,by){const s=stackItem(sid);if(!s)return false;if(s.uncounterable||(s.kind==='spell'&&C(s.src)&&sc(C(s.src)).uncounterable)||(s.kind==='spell'&&C(s.src)&&/can't be countered/i.test(face(C(s.src)).o))){log(`<b class="cn">${esc(s.name)}</b> can't be countered.`);return false}G.stack.splice(G.stack.indexOf(s),1);if(s.kind==='spell'&&!s.copy)move(C(s.src),'gy');log(`<b class="cn">${esc(s.name)}</b> is countered${by?' by '+esc(by):''}.`);return true}
function retireGuests(){for(const c of Object.values(G.cards))if(c.guest&&c.zone==='bf'){c.guest=false;log(`${cname(c)} retires shamefully (exiled for the rest of the match).`);move(c,'gone')}}
function searchLibrary(i,filter,to,done,opts={}){
  if(!opts.snoop&&!opts.noReplace){const rs=Object.values(G.cards).find(k=>k.zone==='cmd'&&k.owner===i&&sc(k).replaceSearch&&!k.used);if(rs)return sc(rs).replaceSearch(rs,i,use=>{if(use)return done([]);searchLibrary(i,filter,to,done,{...opts,noReplace:true})})}
  if(G.p[i].looseSearch===G.turn){G.p[i].looseSearch=null;const f0=filter;filter=()=>true;log('The search criterion is removed.')}
  const lib=G.p[i].lib,ok0=lib.filter(id=>filter(C(id)));
  const alt=lib.filter(id=>!ok0.includes(id)&&sc(C(id)).findInstead&&sc(C(id)).findInstead(C(id),filter,lib,opts));const ok=[...ok0,...alt];
  chooseCards(i,opts.prompt||(ok.length?'Search your library for a card.':'No matching card in your library.'),ok,0,opts.max||1,()=>{const best=ok.map(C).sort((a,b)=>(opts.aiScore?opts.aiScore(b)-opts.aiScore(a):mvOf(b)-mvOf(a)))[0];return best?[best.id]:[]},ids=>{
    for(const id of ids){const c=C(id);if(alt.includes(id)&&sc(c).foundTo==='bf'){log(`${PN(i)} finds ${cname(c)} instead.`);enterBf(c,i);continue}if(to==='bf'){enterBf(c,i,{tapped:opts.tapped})}else{move(c,to);log(`${PN(i)} puts ${to==='hand'?'a card':cname(c)} into their ${to==='hand'?'hand':to==='gy'?'graveyard':'exile'}.`)}}
    shuffle(lib);log(`${PN(i)} shuffles their library.`);if(!opts.snoop){G.lastSearch={i,filter,to,opts};emit('search',{pi:i})}done(ids);
  });
}
function scry(i,n,done){n=N(n);
  const lib=G.p[i].lib,top=lib.slice(-n).reverse();if(!top.length)return done();
  chooseCards(i,`Scry ${n}: choose cards to put on the bottom of your library.`,top,0,top.length,()=>top.filter(id=>is(C(id),'Land')&&G.p[i].bf.length>6),bot=>{
    for(const id of bot){lib.splice(lib.indexOf(id),1);lib.unshift(id)}
    log(`${PN(i)} scries ${n}${bot.length?`, putting ${bot.length} on the bottom`:''}.`);done();
  });
}
function chooseMode(pi,prompt,options,ai,cb){ask(pi,{kind:'choice',prompt,options,ai:()=>ai??0},k=>cb(k))}
function learn(i,done){
  const isL=id=>/Lesson/.test(defOf(C(id).name).t)||C(id).sticker==='Lesson';const lessons=G.p[i].sb.filter(isL);const libL=perms().some(s=>s.ctrl===i&&sc(s).learnFromLib)?G.p[i].lib.filter(isL):[];
  const opts=[];if(lessons.length)opts.push('Lesson from sideboard');if(libL.length)opts.push('Lesson from library');if(G.p[i].hand.length)opts.push('Discard a card to draw a card');opts.push('Nothing');
  chooseMode(i,'Learn.',opts,0,k=>{
    const o=opts[k];
    if(o==='Lesson from sideboard')return chooseCards(i,'Choose a Lesson from your sideboard.',lessons,1,1,null,ids=>{move(C(ids[0]),'hand');log(`${PN(i)} learns ${cname(C(ids[0]))}.`);done()});
    if(o==='Lesson from library')return chooseCards(i,'Choose a Lesson from your library.',libL,1,1,null,ids=>{move(C(ids[0]),'hand');shuffle(G.p[i].lib);log(`${PN(i)} learns ${cname(C(ids[0]))} from their library and shuffles.`);done()});
    if(o==='Discard a card to draw a card')return chooseCards(i,'Discard a card.',[...G.p[i].hand],1,1,()=>botDiscard(i,1),ids=>{discard(C(ids[0]));draw(i,1);done()});
    done();
  });
}
function chooseOwnPerms(i,prompt,filter,min,max,ai,cb){chooseCards(i,prompt,G.p[i].bf.filter(id=>filter(C(id))),min,max,ai,cb)}

/* ---------- player choices on resolution helpers ---------- */
function ponder(i,done){
  const lib=G.p[i].lib,top=lib.slice(-3).reverse();
  if(!top.length){draw(i,1);return done()}
  ask(i,{kind:'order',prompt:'Ponder: put these cards back in any order. Click them from top to bottom.',cards:top,ai:()=>top},ord=>{
    lib.splice(lib.length-top.length,top.length,...ord.slice().reverse());
    ask(i,{kind:'choice',prompt:'Shuffle your library?',options:['Shuffle','Don’t shuffle'],ai:()=>1},k=>{
      if(k===0){shuffle(lib);log(`${PN(i)} shuffles their library.`)}
      draw(i,1);log(`${PN(i)} draws a card.`);done();
    });
  });
}

/* ---------- bot AI ---------- */
function botValue(c){const ch=chars(c);return (ch.p||0)+(ch.tg||0)+mvOf(c)}
function botPriority(i){
  if(G.prio!==i||G.over)return;
  if(G.stack.length){
    for(const c of [...G.p[i].bf,...G.p[i].hand,...G.p[i].gy].map(C))for(const o of playable(i,c)){const a=o.kind==='ability'&&abilities(c)[o.key];if(a&&a.aiCounter&&a.aiCounter(c,i))return activate(i,c,o.key,()=>pass(i));if(o.kind==='cast'&&o.mode.aiCounter&&o.mode.aiCounter(c,i))return cast(i,c,o.mode,()=>pass(i))}
    return pass(i);
  }
  if(!sorcerySpeed(i))return pass(i);
  const P=G.p[i];
  if(G.landsPlayed<landLimit(i)){const land=P.hand.map(C).find(c=>is(c,'Land')&&allowed('land',{pi:i}));if(land){const lf=landFaces(land);return playLand(i,land,lf.length?lf[Math.random()*lf.length|0]:undefined)}}
  const opts=[];
  for(const c of [...P.hand,...P.ex,...P.gy,...(P.lib.length?[P.lib[P.lib.length-1]]:[])].map(C))for(const o of playable(i,c))if((o.kind==='cast'&&(c.zone!=='gy'||true))||(o.kind==='ability'&&abilities(c)[o.key].ai))opts.push([c,o]);
  for(const c of P.bf.map(C))for(const o of playable(i,c))if(o.kind==='ability'&&abilities(c)[o.key].ai)opts.push([c,o]);
  opts.sort((a,b)=>mvOf(b[0])-mvOf(a[0]));
  const BF=G.botTried=G.botTried&&G.botTried.at===G.turn+':'+G.step?G.botTried:{at:G.turn+':'+G.step,n:{}};
  for(const [c,o] of opts){
    const key=c.id+':'+(o.kind==='cast'?'c:'+o.mode.key:'a:'+o.key);if((BF.n[key]||0)>=(o.kind==='cast'?1:4))continue;
    const fail=()=>{BF.n[key]=99;G.passes=0;give(i)};BF.n[key]=(BF.n[key]||0)+1;
    if(o.kind==='cast'){if(o.mode.aiSkip&&o.mode.aiSkip(c,i))continue;if(o.mode.kicked===false)continue;return cast(i,c,o.mode,fail)}
    const a=abilities(c)[o.key];if(typeof a.ai==='function'&&!a.ai(c,i))continue;
    return activate(i,c,o.key,fail);
  }
  pass(i);
}
function botAnswer(i,spec){
  if(spec.ai){const v=spec.ai({...spec,pi:i});if(v!==undefined&&v!==null)return v}
  switch(spec.kind){
    case 'target':{const harm=spec.spec?.harm!==false;const L=spec.legal;
      const sorted=[...L].sort((a,b)=>(b.t==='card'?botValue(C(b.id)):0)-(a.t==='card'?botValue(C(a.id)):0));
      const pick=sorted.find(o=>o.t==='card'?(C(o.id).ctrl!==i)===harm:o.t==='player'?(o.p!==i)===harm:o.t==='stack'?(stackItem(o.sid).ctrl!==i)===harm:false);
      return pick||L[0];}
    case 'choice':return 0;
    case 'cards':return spec.cards.slice(0,spec.min||0);
    case 'order':return spec.cards;
    case 'discard':return botDiscard(i,spec.n);
    case 'attack':return [];
    case 'block':return {};
  }
  return null;
}
function botDiscard(i,n){const h=G.p[i].hand.map(C);const lands=h.filter(c=>is(c,'Land'));const keepLands=Math.min(lands.length,4);
  const order=[...lands.slice(keepLands),...h.filter(c=>!is(c,'Land')).sort((a,b)=>mvOf(b)-mvOf(a)),...lands.slice(0,keepLands)];return order.slice(0,n).map(c=>c.id)}
function botAttack(i,cands){
  const opp=1-i,blockers=G.p[opp].bf.map(C).filter(c=>is(c,'Creature')&&!c.tapped);
  const total=cands.reduce((s,c)=>s+chars(c).p,0);
  if(total>=G.p[opp].life&&!blockers.length)return cands.map(c=>c.id);
  return cands.filter(c=>{const ch=chars(c);if(c.mustAttack===G.turn||sc(c).alwaysAttacks)return true;if(ch.p<=0)return false;
    const bs=blockers.filter(b=>canBlock(b,c));if(!bs.length)return true;
    return bs.every(b=>chars(b).p<ch.tg||hasKw(c,'indestructible'));}).map(c=>c.id);
}
function botBlock(d){
  const pairs={},used=new Set(),mine=G.p[d].bf.map(C).filter(c=>is(c,'Creature')&&!c.tapped);
  const atk=G.attackers.map(C).sort((a,b)=>chars(b).p-chars(a).p);
  let incoming=atk.reduce((s,a)=>s+chars(a).p,0);
  for(const a of atk){
    const ca=chars(a);const opts=mine.filter(b=>!used.has(b.id)&&canBlock(b,a));
    let pick=opts.find(b=>chars(b).p>=ca.tg&&chars(b).tg>ca.p)||opts.find(b=>chars(b).tg>ca.p);
    if(!pick&&ca.p>=3)pick=opts.find(b=>chars(b).p>=ca.tg);
    if(!pick&&incoming>=G.p[d].life)pick=opts.sort((x,y)=>botValue(x)-botValue(y))[0];
    if(pick){pairs[pick.id]=a.id;used.add(pick.id);incoming-=ca.p}
  }
  return pairs;
}
function botMulligan(i){const lands=G.p[i].hand.map(C).filter(c=>is(c,'Land')).length;return lands>=2&&lands<=5}

/* planeswalker loyalty abilities: one per planeswalker per turn, sorcery speed */
function pw(cost,label,resolve,targets){return{label:`${cost>0?'+':''}${cost}: ${label}`,sorcery:true,targets,loyalty:cost,can:(c,i)=>c.pwUsed!==G.turn&&(c.cnt.loyalty||0)+cost>=0,ai:true,
  cost:{extra(c,i,cb){c.pwUsed=G.turn;addCounter(c,'loyalty',cost);if(!c.cnt.loyalty)c.cnt.loyalty=0;cb(true)}},resolve}}
/* dungeons: a player enchanted by a dungeon aura */
function venture(i,aura,rooms,done){
  const at=aura.room;const nexts=at==null?[rooms[0]]:rooms.find(r=>r.n===at).next.map(n=>rooms.find(r=>r.n===n));
  const go=r=>{aura.room=r.n;log(`${PN(i)} ventures into <b>${esc(r.n)}</b>.`);emit('venture',{pi:i});r.fx(aura,done)};
  if(nexts.length===1)return go(nexts[0]);
  chooseMode(i,'Venture: choose the next room.',nexts.map(r=>r.n),0,k=>go(nexts[k]));
}
