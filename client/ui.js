/* Hells Cube Online — interface, menus, draft, deckbuilding, events */
'use strict';
const $=id=>document.getElementById(id);
const PTXT={upkeep:'upkeep step',draw:'draw step',main1:'first main phase',boc:'beginning of combat step',attack:'declare attackers step',block:'declare blockers step',fsdmg:'first strike damage step',dmg:'combat damage step',eoc:'end of combat step',main2:'second main phase',end:'end step'};
const stops={y:new Set(['upkeep','draw','main1','attack','main2','end']),o:new Set(['upkeep','attack','block','end'])};
let pbH=[],sel=new Set(),gameNo=0;
const sv=b=>`<svg class="i" viewBox="0 0 24 24">${b}</svg>`;
const ICON={
 lib:sv('<rect class="f" x="5" y="8.5" width="14" height="13" rx="1.5"/><path d="M6.5 6h11M8.5 3.5h7"/>'),
 hand:sv('<g class="f"><rect x="8" y="4" width="8" height="12" rx="1" transform="rotate(-24 12 21)"/><rect x="8" y="4" width="8" height="12" rx="1" transform="rotate(24 12 21)"/><rect x="8" y="3.5" width="8" height="12" rx="1"/></g>'),
 gy:sv('<path d="M6.5 20.5V10a5.5 5.5 0 0 1 11 0v10.5"/><path d="M4 20.5h16M12 8v6.5M9.5 10.5h5"/>'),
 ex:sv('<rect class="f" x="7" y="4" width="10" height="16" rx="1"/><path d="M4 5l16 14M20 5 4 19"/>'),
 rev:sv('<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="2.6"/>'),
 sb:sv('<rect class="f" x="4" y="6" width="9" height="13" rx="1"/><rect class="f" x="11" y="5" width="9" height="13" rx="1"/>'),
 cmd:sv('<path d="M4 18h16M5 18l-1-10 5 4 3-6 3 6 5-4-1 10"/>'),
 ikea:sv('<path d="M3 8l9-4 9 4-9 4z"/><path d="M3 8v8l9 4 9-4V8M12 12v8"/>')};
const POP=sv('<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>'),DOCK=sv('<path d="M4 4v16M20 12H9M13 8l-4 4 4 4"/>'),XI=sv('<path d="M6 6l12 12M18 6 6 18"/>');
const ZN={lib:'Library',hand:'Hand',gy:'Graveyard',ex:'Exile',rev:'Revealed',sb:'Sideboard',cmd:'Command zone',ikea:'IKEA'};
const zIds=(p,z)=>z==='ikea'?(p.ikea||[]).filter(id=>C(id).zone==='ikea'):(p[z]||[]);
const wins=new Map();
const words=['zero','one','two','three','four','five','six','seven','eight','nine','ten'];
const wd=n=>words[n]||String(n);
const fixTxt=s=>s.replace(/([A-Za-z0-9)])_+(?=[\s.,!?:;<)'"]|$)/g,'$1').replace(/\{[^}<>]{1,12}\}/g,m=>manaHTML(m));
function log(html){
  if(typeof G!=='undefined'&&G&&G.diag){(G.logT=G.logT||[]).push(String(html).replace(/<[^>]+>/g,''));if(G.logT.length>14)G.logT.shift()}
  const t=new Date().toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
  html=fixTxt(String(html));const p=document.createElement('p');p.innerHTML=`<span class="ts">${t}</span> &nbsp;${html}`;$('log').appendChild(p);$('log').scrollTop=1e9;
}

/* ---------- card faces ---------- */
const MCOL={W:'#f3ecc8',U:'#86b6e6',B:'#5b4f4d',R:'#ea7652',G:'#72b36c',P:'#ad86e6',C:'#cdc6ba',H:'#e2b8a8'};
const MWORD={Bear:['🐻','Bear'],Milk:['🥛','Milk'],Mummy:['','MUMMY'],E:['⚡','Energy'],Brown:['','Brown','#8a5a32'],Lime:['','Lime','#b6e34a'],Orange:['','Orange','#ff9a3a'],Pink:['','Pink','#ff9ccf'],Yellow:['','Yellow','#ffe14a'],Rainbow:['','Rainbow','linear-gradient(90deg,#ff5a5a,#ffb84a,#ffe14a,#7bd36c,#6ab0ff,#b48aff)'],TREEX:['🌳','TREE X'],J:['','J'],ReverseT:['','Reverse ⟳'],'90T':['','⟳ 90°'],'180T':['','⟳ 180°'],'270T':['','⟳ 270°']};
const manaSym=v=>{
  if(v==='HR')return '<i class="ms ms-R">½</i>';
  if(/^[WUBRGP]i$/.test(v))v=v[0];
  if(MWORD[v]){const [e,t,bg]=MWORD[v];return `<i class="ms mw"${bg?` style="--mw:${bg}"`:''} title="${t}">${e?`<span class="me">${e}</span>`:''}${e&&t.length<8?'':esc(t)}</i>`}
  if(/^[WUBRGPCT]$/.test(v))return `<i class="ms ms-${v}">${v==='T'?'⟳':v}</i>`;
  if(v==='Q')return '<i class="ms ms-T">⟲</i>';
  if(v==='1/2')return '<i class="ms ms-n">½</i>';
  if(v==='½/P')return '<i class="ms ms-n">½<b class="phy">Φ</b></i>';
  if(v==='H/P')v='P/PH';if(/^[WUBRGC]\/P$/.test(v))v=v[0]+'/PH';if(/\/H$/.test(v))v=v.slice(0,-2)+'/PH';
  const ph=/\/PH$/.test(v);if(ph){const c=v.replace(/\/PH$/,'');if(c.includes('/')){const ps=c.split('/');return `<i class="ms mh mh2" style="background:linear-gradient(135deg,${MCOL[ps[0]]} 50%,${MCOL[ps[1]]} 50%)"><b class="h0">Φ</b><b class="h1">Φ</b></i>`}return `<i class="ms ms-${MCOL[c]?c:'n'}">Φ</i>`}
  const an=v.match(/^A([WUBRGP])$/);if(an)return `<i class="ms ms-${an[1]}">¬${an[1]}</i>`;
  const parts=v.split('/');
  if(parts.length>1){const cs=parts.map(p=>MCOL[p]||'#cdc6ba'),n=parts.length;
    const bg=n===2?`linear-gradient(135deg,${cs[0]} 50%,${cs[1]} 50%)`:`conic-gradient(from -60deg,${cs.map((c,k)=>`${c} ${k*360/n}deg ${(k+1)*360/n}deg`).join(',')})`;
    return `<i class="ms mh mh${n}" style="background:${bg}">${parts.map((p,k)=>`<b class="h${k}${p==='B'?' lt':''}">${esc(p)}</b>`).join('')}</i>`}
  return `<i class="ms ms-n">${esc(v)}</i>`;
};
const manaHTML=m=>esc(m||'').replace(/\{([^}]+)\}/g,(_,v)=>manaSym(v.replace(/&amp;/g,'&')));
function frameCls(name,inst){
  const d=defOf(name),f=d.faces[0];const t=inst?chars(inst):parseType(f.t);
  const cols=inst?chars(inst).cols:(colorsOfCost(f.m).length?colorsOfCost(f.m):d.c||[]);
  if(t.types.includes('Land')&&!cols.length)return 'fl';
  if(cols.length>1)return 'fm';if(cols.length===1)return 'f'+cols[0];return 'fc';
}
function cardHTML(name,o={}){
  const id=o.id?` data-id="${o.id}"`:'';
  if(o.back){const bi=imgTag(CUBE.back,'Card Back',o.big);return `<div class="card back${bi?' ok':''}${o.cls||''}"${id}${bi?aspStyle('Card Back'):''}><div class="fr"></div>${bi}</div>`}
  if(o.inst&&o.inst.became)name=o.inst.became;
  const d=defOf(name),inst=o.inst;
  const fs=d.faces,ch=inst?chars(inst):null;
  const pt=ch?(ch.p!=null?`${ptStr(ch.p)}/${ptStr(ch.tg)}`:''):(fs[0].p!=null?`${fs[0].p}/${fs[0].tg}`:'')+(fs[0].l?` ⟐${fs[0].l}`:'');
  const txt=fs.map((f,k)=>(fs.length>1?`<b class="fn">${esc(f.n)} ${manaHTML(f.m)}</b><br>`:'')+manaHTML(f.o).replace(/\n/g,'<br>')).join('<hr>');
  const len=fs.reduce((s,f)=>s+f.o.length,0);
  const ptx=ch&&ch.p!=null&&(ptStr(ch.p)!==String(fs[0].p).replace('π','π')||ptStr(ch.tg)!==String(fs[0].tg)||inst.dmg)?`${ptStr(ch.p)}/${ptStr(ch.tg-(inst.dmg||0))}`:'';
  const badges=inst?[inst.dmg?`<span class="bd dm">${inst.dmg}</span>`:'',inst.prepared?`<span class="bd">Prepared${inst.prepared>1?' ×'+inst.prepared:''}</span>`:'',inst.guest?'<span class="bd">Guest</span>':'',ch.types.includes('Emblem')?'<span class="bd">Emblem</span>':'',inst.mods.some(m=>m.k==='color')?'<span class="bd pp">Purple</span>':'',inst.blk?'<span class="bd">Blocking</span>':''].join(''):'';
  const nl=(ch?ch.name:fs.length>1?d.n:fs[0].n).length;
  const it=imgTag(d.img,d.n,o.big);
  return `<div class="card face${it?' ok':''} ${frameCls(name,inst)}${len>420?' l2':len>230?' l1':''}${nl>40?' n2':nl>24?' n1':''}${o.cls||''}" data-nm="${esc(name)}"${id}${it?aspStyle(d.n):''}><div class="fr">
<div class="tl"><span class="cn">${esc(dname(ch?ch.name:fs.length>1?d.n:fs[0].n))}</span><span class="mc">${manaHTML(fs[0].m)}</span></div>
<div class="art"></div><div class="ty">${esc(inst&&ch.types.includes('Emblem')?'Emblem':fs.map(f=>f.t).filter((v,i,a)=>a.indexOf(v)===i).join(' // '))}</div>
<div class="tx">${txt}</div>${pt?`<div class="pt">${pt}</div>`:''}</div>${it}${badges&&!o.plain?`<div class="bds">${badges}</div>`:''}${ptx&&!o.plain?`<div class="ptx">${ptx}</div>`:''}</div>`;
}
const IMGFAIL=new Set();
const FULLURL={},FULLBYID={},FULLP={};
const hasFull0=n=>typeof FULLID!=='undefined'&&FULLID[n]!=null;
const FULLALIAS={"Beast 3/3": "_33 Beast", "Beast 4/4": "_44 Beast", "Black Lotus_": "Black Lotus Conjure", "Blood Token (Ramps)": "Blood Token_", "Canary_": "Canary", "Clown (Donald)": "Clown Token", "Clown Token_": "Clown Token", "Construct_": "Construct", "Crayon_": "Crayon", "Dinosaur Token (Sblorg)": "Dinosaur Token_____", "Ducky Offspring_": "Ducky Offspring", "Elder Arthropod_": "Elder Arthropod", "Horse (Horsemanship)": "Horse Token___", "Manifested Rat": "Manifest_", "Markiplier Token": "Markiplier", "Memories Army": "Memories", "Meteorite (Toggo)": "Meteorite_", "Mishra (token)": "Mishra, Also Good", "Monkey Pirate (face-down)": "Monkey Pirate", "Mouse_": "Mouse", "Mummy_": "Mummy", "Oscar Token_": "Oscar Token", "Over Dog_": "Over Dog", "Shorecomber Crab_": "Shorecomber Crab (Token)", "Snart_": "Snart", "Sol Ring (Toggo)": "Sol Ring___", "Somewhere_": "Somewhere", "Thought Vessel (Toggo)": "Thought Vessel_", "Updog (card)": "Updog", "Wurm (Worldspine)": "Worldspine Wurm_", "baby": "Baby Token", "Face-down 2/2": "Card Back", "Cloaked 2/2": "Card Back"};
const fullKey=n=>{if(n==null)return null;if(n in FULLALIAS){const v=FULLALIAS[n];return v&&hasFull0(v)?v:null}const b=n.replace(/ \((token|copy)\)$/i,'');return FULLALIAS[n]=[n,b+'_',b+'__',b,n+'_'].find(hasFull0)||null};
const hasFull=n=>!!fullKey(n);
function fullSync(n){
  if(!hasFull(n))return null;
  const id=FULLID[fullKey(n)];
  if(!FULLBYID[id]){
    const el=document.getElementById('F'+id);if(!el)return null;
    const b=atob(el.textContent.trim()),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);
    FULLBYID[id]=URL.createObjectURL(new Blob([a],{type:'image/webp'}));el.remove();
  }
  return FULLBYID[id];
}
function ensureFull(n){
  if(!hasFull(n))return Promise.resolve(null);
  if(FULLURL[n])return Promise.resolve(FULLURL[n]);
  if(FULLP[n])return FULLP[n];
  return FULLP[n]=(async()=>{
    let url=fullSync(n);
    if(!url&&document.readyState==='loading'){await new Promise(r=>document.addEventListener('DOMContentLoaded',r,{once:true}));url=fullSync(n)}
    if(!url){delete FULLP[n];return null}
    try{const im=new Image();im.src=url;await im.decode()}catch(e){}
    FULLURL[n]=url;
    document.querySelectorAll('img[data-full]').forEach(i=>{if(i.dataset.full===n){i.src=url;i.removeAttribute('data-full')}});
    return url;
  })();
}
const ONLINE=typeof HC_ONLINE!=='undefined';
const webUrl=u=>{if(!u)return null;const m=u.match(/lh3\.googleusercontent\.com\/d\/([^=?]+)/);return m?`https://lh3.googleusercontent.com/d/${m[1]}=s0`:u};
const WEBOK=new Set(),WEBP=new Set();
function webLoad(url){if(!url||WEBOK.has(url)||WEBP.has(url)||IMGFAIL.has(url))return;WEBP.add(url);const im=new Image();im.referrerPolicy='no-referrer';
  im.onload=()=>{WEBOK.add(url);WEBP.delete(url);document.querySelectorAll('img[data-web]').forEach(i=>{if(i.dataset.web===url){i.src=url;i.removeAttribute('data-web')}})};
  im.onerror=()=>{IMGFAIL.add(url);WEBP.delete(url)};im.src=url}
const aspOf=n=>typeof ASP!=='undefined'?(ASP[FULLALIAS[n]||n]||ASP[n]||null):null;
const aspStyle=n=>{const a=aspOf(n);return a&&Math.abs(a-63/88)>0.01?` style="aspect-ratio:${a}"`:''};
const smallOf=n=>typeof FB!=='undefined'?(FB[safeName(FULLALIAS[n]||n)]||FB[safeName(n)]||null):null;
const imgTag=(u,n,big)=>{
  if(ONLINE){const url=webUrl(u),fb=smallOf(n);
    if(url&&WEBOK.has(url))return `<img class="ci" src="${esc(url)}" alt="" referrerpolicy="no-referrer">`;
    if(url&&!IMGFAIL.has(url)&&(big||document.body.dataset.s!=='lib'))webLoad(url);
    if(fb)return `<img class="ci" src="${fb}"${url&&!IMGFAIL.has(url)?` data-web="${esc(url)}"`:''} alt="">`;
    return url&&!IMGFAIL.has(url)?`<img class="ci" src="${esc(url)}" alt="" referrerpolicy="no-referrer">`:''}
  const url=fullSync(n);
  if(url)return `<img class="ci" src="${url}" alt="" decoding="async">`;
  if(hasFull(n)){ensureFull(n);return `<img class="ci" data-full="${esc(n)}" alt="">`}
  return ''};
document.addEventListener('load',e=>{const t=e.target;if(t.tagName==='IMG'&&t.classList.contains('ci'))t.parentElement.classList.add('ok')},true);
document.addEventListener('error',e=>{const t=e.target;if(t.tagName==='IMG'&&t.classList.contains('ci')){const fb=null;IMGFAIL.add(t.getAttribute('src'));if(fb&&t.getAttribute('src')!==fb){t.removeAttribute('data-fb');t.src=fb}else{t.parentElement.classList.remove('ok');t.remove()}}},true);
/* info panel shown beside the zoomed card */
function infoHTML(name,c){
  const d=defOf(name),ch=c&&c.zone==='bf'?chars(c):null,fs=d.faces;
  const st=[];
  if(c&&c.zone==='bf'){
    st.push(c.tapped?'Tapped':'<span class="w">Untapped</span>');
    if(ch.types.includes('Creature')&&c.sick&&!ch.kw.has('haste'))st.push('Summoning sick');
    if(c.dmg)st.push(`${c.dmg} damage`);
    for(const k in c.cnt)if(c.cnt[k]&&k!=='loyalty')st.push(`${c.cnt[k]} ${k} counter${c.cnt[k]>1?'s':''}`);
    if(c.cnt.loyalty!=null)st.push(`Loyalty ${c.cnt.loyalty}`);
    if(c.prepared)st.push(c.prepared>1?`Prepared ×${c.prepared}`:'Prepared');
    if(c.flipped)st.push('Flipped');if(c.became)st.push(`Face down, an ${esc(c.became)}`);if(c.playEx)st.push('Playable from exile this turn');
    if(ch.types.includes('Emblem'))st.push('Emblem');
    if(c.mods.some(m=>m.k==='color'))st.push('Purple until end of turn');
    for(const m of c.mods)if(m.k==='kw')st.push(`${m.v[0].toUpperCase()+m.v.slice(1)}${m.eot?' until end of turn':''}`);
    if(c.att)st.push('Attacking');
    if(c.blk)st.push(`Blocking ${esc(dname(chars(C(c.blk)).name))}`);
    if(c.guest)st.push('Special guest');
    if(c.ctrl!==c.owner)st.push(`Controlled by ${esc(G.p[c.ctrl].name)}`);
  }
  if(WIP[name])st.push(`<span class="w">Not exactly as written: ${esc(WIP[name])}</span>`);else if(!isScripted(name))st.push('<span class="w">Not scripted yet</span>');
  const pt=ch&&ch.p!=null?`${ptStr(ch.p)}/${ptStr(ch.tg)}`:fs[0].p!=null?`${fs[0].p}/${fs[0].tg}`:fs[0].l?`Loyalty ${fs[0].l}`:'';
  return fs.map((f,k)=>`${k?'<hr>':''}<div class="zn2"><span>${esc(dname(f.n))}</span><span>${manaHTML(f.m)}</span></div><div class="zt2">${esc(k===0&&ch&&ch.types.includes('Emblem')?'Emblem':f.t)}</div><div class="zo">${f.o.trim()?f.o.split('\n').filter(l=>l.trim()).map(l=>`<p>${manaHTML(l)}</p>`).join(''):'<p class="nr">No rules text.</p>'}</div>`).join('')
    +(pt?`<div class="zp">${pt}</div>`:'')+(st.length?`<div class="zs">${st.map(x=>x.startsWith('<span')?x:`<span>${x}</span>`).join('')}</div>`:'');
}
const instHTML=(c,cls='')=>cardHTML(c.name,{inst:c.zone==='bf'?c:null,id:c.id,cls});

/* ---------- duel rendering ---------- */
function fmt(s){s=Math.max(0,s);return `${s/60|0}:${String(s%60).padStart(2,'0')}`}
function panel(i){
  const p=G.p[i],run=(G.prio===i||G.dec===i||(G.ask&&G.ask.pi===i))&&!G.over;
  const zt=z=>`<button class="zt${wins.has(i+':'+z)?' open':''}" data-p="${i}" data-z="${z}" title="${ZN[z]}">${ICON[z]}<b>${zIds(p,z).length}</b></button>`;
  const tg=G.ask&&G.ask.kind==='target'&&G.ask.legal.some(o=>o.t==='player'&&o.p===i);
  const pool=poolStr(i);
  const top=p.lib.length&&canSeeTop(0,i)?C(p.lib[p.lib.length-1]):null;
  return `<div class="row"><div class="clk${run?' run':''}${p.clock<120?' low':''}" title="Time remaining">${fmt(p.clock)}</div>${zt('lib')}${zt('hand')}</div>${top?`<div class="toplib">${cardHTML(top.name,{id:top.id})}</div>`:''}
  <div class="av${i?' opp':''}${G.active===i&&G.turn&&!G.over?' act':''}${tg?' tgt':''}" data-p="${i}"><div class="lf">${p.life}</div><div class="nm">${esc(p.name)}</div></div>
  ${pool?`<div class="mp" title="Mana pool">${manaHTML(pool).replace(/<i class="ms mw" title="(Milk|Bear|MUMMY)">.*?<\/i>/g,(m,k)=>(k=k==='MUMMY'?'Mummy':k,i===0?m.replace('class="ms mw"',`data-act="${k}" class="ms mw pa"`).replace(/ title="[^"]*"/,` title="${k==='Milk'?'Drink: gain 2 life':k==='Mummy'?'Create a 2/2 Mummy with decayed':'Create a 2/2 Bear'}"`):m))}</div>`:''}${G.monarch===i||p.cnt.time?`<div class="zs2">${G.monarch===i?'<span>Monarch</span>':''}${p.cnt.time?`<span>Time ${p.cnt.time}</span>`:''}</div>`:''}
  <div class="row">${['gy','ex','rev','sb','cmd',...(zIds(p,'ikea').length?['ikea']:[])].map(zt).join('')}</div>`;
}
function renderBar(){
  const cur=G&&G.turn&&!G.over?G.step:-1;
  $('steps').innerHTML=STEPS.map((s,i)=>{
    if(s.hide)return '';
    const on=cur===i||(s.id==='dmg'&&cur===i-1);
    return `<div class="stp${on?' cur':''}" title="${s.n}"><div class="mk t${s.pr?'':' na'}${stops.o.has(s.id)?' on':''}" data-st="o" data-id="${s.id}" title="Stop on opponent's ${s.n}"></div><div class="lb">${s.l}</div><div class="mk b${s.pr?'':' na'}${stops.y.has(s.id)?' on':''}" data-st="y" data-id="${s.id}" title="Stop on your ${s.n}"></div></div>`;
  }).join('');
  $('turn').textContent=G&&G.turn?(G.active===0?`YOUR TURN · ${G.turn}`:`${G.p[1].name}'s turn · ${G.turn}`):'';document.body.classList.toggle('myturn',!!(G&&G.turn&&G.active===0&&!G.over));document.body.classList.toggle('oppturn',!!(G&&G.turn&&G.active===1&&!G.over));
}
function setPrompt(t,btns){
  $('ptext').innerHTML=fixTxt(String(t));pbH=btns.map(b=>b[1]);
  $('pbtns').innerHTML=btns.map((b,i)=>`<button class="btn${b[2]?' pri':''}" data-k="${i}"${b[2]?' data-pri="1"':''}${b[3]?' disabled':''}>${b[0]}</button>`).join('');
}
function cardCls(c){
  const a=G.ask;let k='';
  if(sc(c).phasesOut&&!c.att)k+=' phased';
  if(c.tapped)k+=' tap';
  if(c.flipped)k+=' flip';
  if(c.att)k+=' attk';
  if(c.blk!=null||(a&&a.pi===0&&a.kind==='block'&&a.pairs&&a.pairs[c.id]))k+=' blkr';
  if(a&&a.pi===0){
    if(a.kind==='target'&&a.legal.some(o=>o.t==='card'&&o.id===c.id))k+=' tgt';
    if(a.kind==='attack'&&a.cands.includes(c.id))k+=(a.sel||[]).includes(c.id)?' sel attk'+(!c.tapped&&!hasKw(c,'vigilance')?' tap':''):' can';
    if(a.kind==='block'){if(a.cands.includes(c.id))k+=a.pairs[c.id]?' sel':a.pick===c.id?' sel':' can';if(G.attackers.includes(c.id)&&a.pick)k+=' tgt'}
  }else if(c.ctrl===0&&G.prio===0&&!a){const pl=playable(0,c);if(G.paying?pl.length:pl.some(o=>!isManaOpt(c,o)))k+=' can'}
  return k;
}
function renderBf(i){
  const ids=G.p[i].bf.map(C);
  const lands=ids.filter(c=>is(c,'Land')&&!is(c,'Creature')),rest=ids.filter(c=>!(is(c,'Land')&&!is(c,'Creature')));
  const row=a=>`<div class="bfr">${a.map(c=>instHTML(c,cardCls(c))).join('')}</div>`;
  $(i?'bfOpp':'bfYou').innerHTML=i?row(lands)+row(rest):row(rest)+row(lands);
}
function render(){
  if(!G||G.diag)return;
  $('pOpp').innerHTML=panel(1);$('pYou').innerHTML=panel(0);
  const a=G.ask&&G.ask.pi===0?G.ask:null;
  const pick=a&&a.kind==='discard'||G.mode==='bottom';
  $('hand').className=pick?'pick':'';
  $('hand').innerHTML=G.p[0].hand.map(id=>{const c=C(id);let k=sel.has(id)?' sel':'';if(!pick&&G.prio===0&&!a&&playable(0,c).length)k+=' can';return instHTML(c,k)}).join('');
  renderBf(0);renderBf(1);
  renderBar();fitHand();renderWins();renderStack();
  const s=STEPS[G.step];
  $('prompt').className=(G.dec===0||G.prio===0||a)&&!G.over?'act':'';
  renderPick();
  if(G.over)return setPrompt('The game is over.',[]);
  if(G.mode==='playdraw')return setPrompt(G.opts.lostPrev&&G.opts.lostPrev[0]?'You lost the previous game. Would you like to play or draw?':'You won the die roll. Would you like to play or draw?',[['Play',()=>choose(1),1],['Draw',()=>choose(0)]]);
  if(G.mode==='mull'){const b=[['Keep',keep,1],['Mulligan',mulligan,0,G.mull>=7&&!freeMull(0)]];if(hasConsp(0,'Hand Down Under'))b.push(['Melbourne mulligan',()=>mulligan(true),0,G.mull>=7&&!freeMull(0)]);const six=consp(0,SIXMTN);if(six&&!six.exhausted&&G.p[0].hand.length&&G.p[0].hand.every(id=>is(C(id),'Land')))b.push(['Reveal your lands',sixMountains,0]);return setPrompt(`Keep this hand of ${wd(G.p[0].hand.length)}?`,b)}
  if(G.mode==='bottom')return setPrompt(`Choose ${wd(G.mull)} card${G.mull>1?'s':''} to put on the ${G.melb?'top or bottom':'bottom'} of your library. (${sel.size}/${G.mull})`,G.melb?[['Bottom',()=>bottomDone(false),1,sel.size!==G.mull],['Top',()=>bottomDone(true),0,sel.size!==G.mull]]:[['OK',()=>bottomDone(false),1,sel.size!==G.mull]]);
  if(a){
    const cancel=a.cancel?[['Cancel',()=>answer(null)]]:[];
    if(a.kind==='target')return setPrompt(a.prompt,cancel);
    if(a.kind==='choice')return setPrompt(a.prompt,[...a.options.map((o,k)=>[manaHTML(o),()=>answer(k),k===0]),...cancel]);
    if(a.kind==='discard')return setPrompt(`${a.prompt} (${sel.size}/${a.n})`,[['OK',()=>{const v=[...sel];sel.clear();answer(v)},1,sel.size!==a.n]]);
    if(a.kind==='attack'){a.sel=a.sel||[];return setPrompt(`Drag attackers onto the red lane.${a.sel.length?` (${a.sel.length} attacking)`:''}`,[[a.sel.length?`Confirm attack (${a.sel.length})`:'No Attack',()=>answer(a.sel),1],['All',()=>{cHist(a);a.sel=[...a.cands];render()},0,a.sel.length===a.cands.length],['Undo',()=>{a.sel=a.hist.pop();render()},0,!(a.hist&&a.hist.length)]])}
    if(a.kind==='block'){const n=Object.keys(a.pairs).length;return setPrompt(`${a.note&&!n?a.note+' ':''}Drag your creatures onto the attackers to block.${n?` (${n} blocking)`:''}`,[[n?`Confirm blocks (${n})`:'No Blocks',()=>answer(a.pairs),1],['Auto-block',()=>{cHist(a);a.pairs={...(botBlock(0)||{})};a.note=Object.keys(a.pairs).length?'':'No good blocks found.';a.pick=null;render()}],['Undo',()=>{a.pairs=a.hist.pop();a.pick=null;render()},0,!(a.hist&&a.hist.length)]])}
    if(a.kind==='cards'||a.kind==='order')return setPrompt(a.prompt,[]);
  }
  if(G.paying&&!a&&G.paying.i===0){const P=G.paying;const pool=new Set([...(P.ex||[]),...G.p[0].bf]);const ready=canPay(0,P.cost,P.x,pool);
    return setPrompt(`Remaining to pay: ${manaHTML(remainingCost(0,P.cost,P.x))}<br><span style="color:var(--mute);font-size:12.5px">Tap your lands; click a tapped land to untap it.</span>`,[['Auto-pay',()=>payFromPool(true),1],['Cancel',cancelPay]])}
  if(G.prio===0&&!G.autoP){
    const own=G.active===0,main=/main/.test(s.id)&&own&&!G.stack.length;
    if(own&&!G.stack.length&&ASKSTEPS.includes(s.id)&&hasActions(0)){const sk={upkeep:'Skip upkeep',main1:'Skip main phase',boc:'Skip to attacks',main2:'Skip main phase'}[s.id];
      return setPrompt('',[[sk,ok,1]])}
    if(G.stack.length){const can=hasActions(0);return setPrompt(can?'You can respond.':'',[[can?'Resolve':'OK',ok,1]])}
    return setPrompt('',[[flowOf(0)==='mtgo'&&!hasActions(0)?'OK':'Pass',ok,1]]);
  }
  setPrompt('',[]);
}
function renderStack(){
  const on=G.stack.length>0;$('stackw').classList.toggle('on',on);if(!on)return;
  const a=G.ask&&G.ask.pi===0&&G.ask.kind==='target'?G.ask:null;
  $('stackl').innerHTML=G.stack.slice().reverse().map(s=>{
    const c=C(s.src),tg=a&&a.legal.some(o=>o.t==='stack'&&o.sid===s.sid)?' tgt':'';
    const lbl=s.kind==='spell'?(s.copy?'Copy · ':'')+esc(s.name):`${s.kind==='trigger'?'Trigger':'Ability'} · ${esc(s.name)}`;
    let tx='';if(s.kind!=='spell'){const ab=s.key!=null&&c&&abilities(c)[s.key];tx=s.text||(ab&&typeof ab.label==='string'?ab.label:'')||(s.kind==='trigger'?'Triggered ability':'Activated ability');tx=tx.charAt(0).toUpperCase()+tx.slice(1)}
    return `<div class="si${tg}" data-sid="${s.sid}"><span class="sl">${lbl}${s.targets?.length?' → '+s.targets.map(objLabel).join(', '):''}</span>${tx?`<span class="sx">${manaHTML(tx)}</span>`:''}${cardHTML(c.name,{id:c.id})}</div>`;
  }).join('');
}
/* card picker dialog for choose / order asks */
function renderPick(){
  const ta=G&&G.ask&&G.ask.pi===0&&G.ask.kind==='target'?G.ask:null;
  const off=ta?ta.legal.filter(o=>o.t==='card'&&C(o.id).zone!=='bf').map(o=>o.id):[];
  if(ta&&off.length){$('pick').classList.add('on');$('pkT').textContent=ta.prompt+(ta.legal.length>off.length?' (or click a target on the battlefield)':'');
    $('pkL').innerHTML=off.map(id=>`<div class="pki" data-tg="1">${cardHTML(C(id).name,{id})}<div class="pkz">${ZN[C(id).zone]||C(id).zone}${C(id).owner===1?' · '+esc(G.p[1].name):''}</div></div>`).join('');
    $('pkB').innerHTML=ta.cancel?'<button class="btn" id="pkCn">Cancel</button>':'';if(ta.cancel)$('pkCn').onclick=()=>answer(null);return}
  const a=G&&G.ask&&G.ask.pi===0&&(G.ask.kind==='cards'||G.ask.kind==='order')?G.ask:null;
  $('pick').classList.toggle('on',!!a);if(!a)return;
  a.sel=a.sel||[];
  $('pkT').textContent=a.prompt;
  $('pkL').innerHTML=a.cards.map(id=>{const k=a.sel.indexOf(id);return `<div class="pki">${k>=0?`<b class="pkn">${a.kind==='order'?k+1:'✓'}</b>`:''}${cardHTML(C(id).name,{id,cls:k>=0?' sel':''})}</div>`}).join('');
  const okd=a.kind==='order'?a.sel.length!==a.cards.length:(a.sel.length<(a.min||0)||a.sel.length>(a.max??99));
  $('pkB').innerHTML=`<button class="btn pri" id="pkOk"${okd?' disabled':''}>OK</button><button class="btn" id="pkClr">Clear</button>${a.costCancel?'<button class="btn" id="pkCx">Cancel</button>':''}`;if(a.costCancel)$('pkCx').onclick=()=>{a.sel=[];answer(null)};
  $('pkOk').onclick=()=>{const v=a.sel;a.sel=[];answer(v)};$('pkClr').onclick=()=>{a.sel=[];render()};
}
$('pkL').addEventListener('click',e=>{const el=e.target.closest('.card');const a=G&&G.ask;if(!el||!a)return;if(a.kind==='target'){const id=+el.dataset.id;if(a.legal.some(o=>o.t==='card'&&o.id===id))answer({t:'card',id});return}const id=+el.dataset.id,k=a.sel.indexOf(id);
  if(k>=0)a.sel.splice(k,1);else if(a.kind==='order'||a.sel.length<(a.max??99))a.sel.push(id);else if(a.max===1)a.sel=[id];render()});

/* ---------- player input ---------- */
function humanUse(c){
  if(c.ctrl===0&&canUndoMana(c)&&!G.ask){undoMana(c);return render()}
  const opts=playable(0,c);if(!opts.length)return;
  const run=o=>{if(o.kind==='land')return playLand(0,c,o.face);if(o.kind==='cast')return cast(0,c,o.mode,render);activate(0,c,o.key,render)};
  if(opts.length===1)return run(opts[0]);
  ask(0,{kind:'choice',prompt:`${esc(dname(chars(c).name))}: choose what to do.`,options:opts.map(o=>o.label),cancel:true},k=>{if(k!=null)run(opts[k])});
}
function cHist(a){(a.hist=a.hist||[]).push(a.kind==='attack'?[...(a.sel||[])]:{...a.pairs})}
function clickCard(c){
  if(!G||G.over)return;const a=G.ask&&G.ask.pi===0?G.ask:null;
  if(a){
    if(a.kind==='target'){if(a.legal.some(o=>o.t==='card'&&o.id===c.id))answer({t:'card',id:c.id});return}
    if(a.kind==='attack'&&a.cands.includes(c.id)){cHist(a);const k=a.sel.indexOf(c.id);k>=0?a.sel.splice(k,1):a.sel.push(c.id);return render()}
    if(a.kind==='block'){
      if(a.cands.includes(c.id)){if(a.pairs[c.id]){cHist(a);delete a.pairs[c.id];a.pick=null}else a.pick=c.id;return render()}
      if(a.pick&&G.attackers.includes(c.id)){if(canBlock(C(a.pick),c)){cHist(a);a.pairs[a.pick]=c.id;a.pick=null}return render()}
      return;
    }
    if(a.kind==='discard'&&c.zone==='hand'){sel.has(c.id)?sel.delete(c.id):sel.size<a.n&&sel.add(c.id);return render()}
    return;
  }
  if(G.mode==='bottom'&&c.zone==='hand'){sel.has(c.id)?sel.delete(c.id):sel.size<G.mull&&sel.add(c.id);return render()}
  if(G.paying&&G.paying.i!==0)return;
  if(G.view&&G.paying&&c.ctrl===0&&c.zone==='bf'){if(canUndoMana(c))return undoMana(c);const ms=playable(0,c).filter(o=>o.mana);if(!ms.length)return;if(ms.length===1)return runOpt(c,ms[0]);return showMenu(esc(dname(chars(c).name)),ms.map(o=>[o.label,()=>runOpt(c,o)]))}
  if(G.paying&&c.ctrl===0&&c.zone==='bf'){if(canUndoMana(c)){undoMana(c);return render()}const ms=abilities(c).map((ab,k)=>[ab,k]).filter(([ab])=>ab.mana&&canActivate(0,c,ab));if(!ms.length)return;
    if(ms.length===1)return activate(0,c,ms[0][1],render);return ask(0,{kind:'choice',prompt:`${esc(dname(chars(c).name))}: which mana ability?`,options:ms.map(([ab])=>ab.label),cancel:true},k=>{if(k!=null)activate(0,c,ms[k][1],render);else render()})}
  if(G.prio===0)humanUse(c);
}
document.addEventListener('click',e=>{
  if(document.body.dataset.s!=='duel'||!G)return;
  const pa=e.target.closest('.pa[data-act]');
  if(pa&&!G.over&&(G.p[0].pool[pa.dataset.act]||0)>0){if(pa.dataset.act==='Milk'){G.p[0].pool.Milk--;log(`${PN(0)} drinks {Milk}.`);lifeChange(0,2)}else if(G.prio===0&&pa.dataset.act==='Mummy'){G.p[0].pool.Mummy--;log(`${PN(0)} turns {Mummy} into a Mummy.`);createToken(0,'Mummy_')}else if(G.prio===0){G.p[0].pool.Bear--;log(`${PN(0)} turns {Bear} into a Bear.`);createToken(0,'Bear Token___')}checkSBA();render();return}
  const av=e.target.closest('.av[data-p]');
  if(av&&G.ask&&G.ask.pi===0&&G.ask.kind==='target'){const p=+av.dataset.p;if(G.ask.legal.some(o=>o.t==='player'&&o.p===p))answer({t:'player',p});return}
  const si=e.target.closest('.si[data-sid]');
  if(si&&G.ask&&G.ask.pi===0&&G.ask.kind==='target'){const sid=+si.dataset.sid;if(G.ask.legal.some(o=>o.t==='stack'&&o.sid===sid))answer({t:'stack',sid});return}
  const el=e.target.closest('.win .wl .card,#combat .card,#hand .card,#bfYou .card,#bfOpp .card,.toplib .card');
  if(el&&el.dataset.id)clickCard(C(+el.dataset.id));
});
const ok=()=>{if(G&&G.view)return NET.act({a:'ok'});if(G&&G.prio===0&&!G.over&&!G.ask&&!G.paying){ackTop(0);pass(0)}};
const yieldTurn=()=>{if(G&&G.view)return NET.act({a:'yield'});if(G&&!G.over&&G.turn){G.auto=G.turn;if(G.prio===0&&!G.ask&&!G.paying)pass(0)}};

/* ---------- game start ---------- */
function newGame(o){
  clearTimeout(botT);$('log').innerHTML='';sel.clear();for(const w of wins.values())w.el.remove();wins.clear();
  $('tinfo').textContent=o.label;$('minfo').textContent=`Game ${o.game}`;
  show('duel');
  newGameState(o);
  if(o.lostPrev&&(o.lostPrev[0]||o.lostPrev[1])){const L=o.lostPrev[0]?0:1;log(`${PN(L)} lost the previous game and chooses who plays first.`);
    if(L===0){G.dec=0;G.mode='playdraw';return render()}
    if(G.p[1].remote)return ask(1,{kind:'choice',prompt:'You lost the previous game. Play or draw?',options:['Play','Draw'],ai:()=>0},v=>{G.first=v===1?0:1;log(`${PN(1)} chooses to ${v===1?'draw':'play'} first.`);deal()});
    log(`${PN(1)} chooses to play first.`);G.first=1;return deal()}
  let a,b;do{a=1+(Math.random()*20|0);b=1+(Math.random()*20|0)}while(a===b);
  log(`${PN(0)} rolled a ${a}.`);log(`${PN(1)} rolled a ${b}.`);
  if(a>b){G.dec=0;G.mode='playdraw';render()}
  else if(G.p[1].remote)ask(1,{kind:'choice',prompt:'You won the roll. Play or draw?',options:['Play','Draw'],ai:()=>0},v=>{G.first=v===1?0:1;log(`${PN(1)} chooses to ${v===1?'draw':'play'} first.`);deal()});
  else{log(`${PN(1)} chooses to play first.`);G.first=1;deal()}
}
function choose(play){G.first=play?0:1;log(`${PN(0)} chooses to ${play?'play':'draw'} first.`);deal()}
function questIn(i){const q=G.p[i].lib.map(C).find(c=>/\bQuest\b/i.test(defOf(c.name).faces[0].t));if(q){move(q,'hand');q.questRevealed=true;log(`${PN(i)} starts with ${cname(q)} revealed in hand.`)}}
const mullBack=i=>{const p=G.p[i];for(const id of [...p.hand])if(!C(id).questRevealed)move(C(id),'lib');shuffle(p.lib);return 7-p.hand.length};
function deal(){
  G.p.forEach((p,i)=>{questIn(i);draw(i,7-p.hand.length)});
  if(G.p[1].remote){G.p[1].mullN=0;log('Both players are deciding on mulligans.');G.dec=0;G.mode='mull';render();return}
  if(!botMulligan(1)&&freeMull(1)){const p=G.p[1];p.freeMullUsed=true;draw(1,mullBack(1));log(`${PN(1)} takes a free mulligan.`)}
  if(!botMulligan(1)){const p=G.p[1];draw(1,mullBack(1));const w=G.p[1].hand.map(C).filter(c=>!c.questRevealed).sort((x,y)=>mv(face(y).m)-mv(face(x).m))[0];move(w,'lib',null,false);log(`${PN(1)} mulligans to six cards.`)}
  else log(`${PN(1)} begins the game with seven cards in hand.`);
  G.dec=0;G.mode='mull';render();
}
const consp=(i,n)=>Object.values(G.cards).find(c=>c.owner===i&&c.name===n&&['sb','cmd','lib','hand'].includes(c.zone));
const hasConsp=(i,n)=>!!consp(i,n);
const freeMull=i=>!G.p[i].freeMullUsed&&G.opts.lostPrev&&G.opts.lostPrev[i]&&hasConsp(i,"My Opponents Think I'm New To Magic");
function drawBottom(i,n){for(let k=0;k<n&&G.p[i].lib.length;k++)move(C(G.p[i].lib[0]),'hand')}
function mulligan(melb){const p=G.p[0];const n=mullBack(0);if(melb)drawBottom(0,n);else draw(0,n);
  if(freeMull(0)){p.freeMullUsed=true;log(`${PN(0)} takes a free mulligan.`)}else{G.mull++;log(`${PN(0)} takes a ${melb?'Melbourne ':''}mulligan to ${wd(7-G.mull)} cards.`)}if(melb)G.melb=true;render()}
function sixMountains(){const c=consp(0,SIXMTN),p=G.p[0],n=p.hand.length;c.exhausted=true;log(`${PN(0)} reveals a hand of only lands and shuffles it away.`);for(const id of [...p.hand])move(C(id),'lib');shuffle(p.lib);draw(0,n);render()}
function keep(){if(G.mull){G.mode='bottom';sel.clear();render()}else{log(`${PN(0)} begins the game with seven cards in hand.`);start()}}
function bottomDone(top){const p=G.p[0];for(const id of sel)move(C(id),'lib',null,!!top);
  log(`${PN(0)} puts ${sel.size===1?'a card':wd(sel.size)+' cards'} on the ${top?'top':'bottom'} of their library and begins the game with ${wd(p.hand.length)} cards in hand.`);sel.clear();start()}
function remoteMull(cb){
  const p=G.p[1],n=p.hand.length;
  ask(1,{kind:'choice',prompt:p.mullN?`Keep this hand? (you will put ${wd(p.mullN)} card${p.mullN>1?'s':''} on the bottom)`:'Keep this hand?',options:['Keep','Mulligan'],ai:()=>0},v=>{
    if(v===1&&p.mullN<6){draw(1,mullBack(1));p.mullN++;log(`${PN(1)} takes a mulligan to ${wd(7-p.mullN)} cards.`);return remoteMull(cb)}
    if(!p.mullN){log(`${PN(1)} begins the game with seven cards in hand.`);return cb()}
    const hs=p.hand.filter(id=>!C(id).questRevealed);
    chooseCards(1,`Put ${wd(p.mullN)} card${p.mullN>1?'s':''} on the bottom of your library.`,hs,p.mullN,p.mullN,()=>hs.slice(0,p.mullN),ids=>{for(const id of ids)move(C(id),'lib',null,false);log(`${PN(1)} puts ${p.mullN===1?'a card':wd(p.mullN)+' cards'} on the bottom and begins the game with ${wd(p.hand.length)} cards in hand.`);cb()});
  });
}
function start(){
  if(G.p[1].remote&&!G.p[1].mullDone){G.p[1].mullDone=true;G.mode=null;G.dec=null;return remoteMull(start)}
  G.mode=null;G.dec=null;
  const gs=Object.values(G.cards).filter(c=>(c.zone==='lib'||c.zone==='hand'||c.zone==='sb')&&sc(c).gameStart);
  const runGs=k=>{if(k>=gs.length)return start2();sc(gs[k]).gameStart(gs[k],()=>runGs(k+1))};
  runGs(0);
}
function start2(){
  const order=[G.first,1-G.first],q=[];
  for(const i of order)for(const id of G.p[i].hand){const c=C(id);const op=sc(c).opening;if(op&&(typeof op!=='function'||op(c)))q.push(c)}
  const step=k=>{
    if(k>=q.length)return startTurn(G.first);
    const c=q[k],i=c.owner;
    ask(i,{kind:'choice',prompt:`Begin the game with ${esc(dname(chars(c).name))} on the battlefield?`,options:['Yes','No'],ai:()=>0},v=>{if(v===0){enterBf(c,i,{why:'from the opening hand'});c.sick=false;if(sc(c).onOpening)sc(c).onOpening(c,i)}step(k+1)});
  };
  step(0);
}
function end(msg,w){if(G.diag){G.over=true;G.result=w===0?G.p[0].name:w===1?G.p[1].name:'draw';G.prio=null;G.ask=null;return true}
  G.over=true;G.prio=null;G.dec=null;G.mode=null;G.ask=null;clearTimeout(botT);log(msg);render();
  save();modal('Game Over',msg,[['Continue',()=>gameEnded(w),1]]);return true}

/* ---------- zone windows ---------- */
function toggleZone(p,z){
  const k=p+':'+z;
  if(wins.has(k)){wins.get(k).el.remove();wins.delete(k)}
  else{const el=document.createElement('div');el.className='win docked';el.dataset.k=k;wins.set(k,{p,z,dock:true,el,pos:null})}
  render();
}
function setDock(w,dock){
  w.dock=dock;
  if(dock){w.el.removeAttribute('style')}
  else{const n=[...wins.values()].filter(x=>!x.dock).length;w.pos=w.pos||{x:40+n*26,y:30+n*26,w:470,h:300};Object.assign(w.el.style,{left:w.pos.x+'px',top:w.pos.y+'px',width:w.pos.w+'px',height:w.pos.h+'px'})}
  renderWins();
}
function renderWins(){
  if(!G)return;let docked=0;
  for(const w of wins.values()){
    const p=G.p[w.p],ids=zIds(p,w.z),hidden=w.z==='lib'||w.p===1&&(w.z==='hand'||w.z==='sb'),title=`${p.name}'s ${ZN[w.z]}`;
    const par=w.dock?$(w.p?'dockO':'dockY'):$('mid');
    if(w.el.parentElement!==par)par.appendChild(w.el);
    if(w.dock)docked++;
    w.el.classList.toggle('docked',w.dock);w.el.title=w.dock?title:'';
    const old=w.el.querySelector('.wl'),st=old?old.scrollTop:0;
    const list=(w.z==='lib'?ids.slice().reverse():ids).map(id=>hidden||(w.p===1&&w.z==='cmd'&&C(id).name==="It's Always Willbender")?cardHTML('',{back:1}):instHTML(C(id))).join('');
    w.el.innerHTML=`<div class="wh"><span class="wi">${ICON[w.z]}</span>${w.dock?'':`<span class="wt">${esc(title)}</span>`}<span class="wc">${ids.length}</span>`+
      (w.dock?`<button class="hb" data-a="float" title="Pop out">${POP}</button>`:`<button class="hb" data-a="dock" title="Dock to the left">${DOCK}</button>`)+
      `<button class="hb" data-a="x" title="Close">${XI}</button></div><div class="wl">${list}</div>`;
    w.el.querySelector('.wl').scrollTop=st;
  }
  $('dock').classList.toggle('empty',!docked);
}
document.addEventListener('click',e=>{
  const b=e.target.closest('.win .hb[data-a]');if(!b)return;
  const w=wins.get(b.closest('.win').dataset.k);if(!w)return;
  if(b.dataset.a==='x'){w.el.remove();wins.delete(w.el.dataset.k);render()}
  else setDock(w,b.dataset.a==='dock');
});
document.addEventListener('pointerdown',e=>{
  const h=e.target.closest('.wh');if(!h||e.target.closest('button'))return;
  const el=h.parentElement;if(el.classList.contains('docked'))return;
  e.preventDefault();h.setPointerCapture(e.pointerId);
  const P=$('mid'),x0=e.clientX-el.offsetLeft,y0=e.clientY-el.offsetTop,w=wins.get(el.dataset.k);let snap=false;
  const mvf=ev=>{
    const x=Math.max(0,Math.min(P.clientWidth-60,ev.clientX-x0)),y=Math.max(0,Math.min(P.clientHeight-34,ev.clientY-y0));
    el.style.left=x+'px';el.style.top=y+'px';
    snap=!!w&&ev.clientX-P.getBoundingClientRect().left<36;$('snap').style.display=snap?'block':'none';
  };
  const up=()=>{h.removeEventListener('pointermove',mvf);h.removeEventListener('pointerup',up);$('snap').style.display='none';
    if(w){w.pos={x:el.offsetLeft,y:el.offsetTop,w:el.offsetWidth,h:el.offsetHeight};if(snap)setDock(w,true)}};
  h.addEventListener('pointermove',mvf);h.addEventListener('pointerup',up);
});
function fitHand(){
  const h=$('hand'),cs=h.querySelectorAll('.card'),n=cs.length;h.style.setProperty('--ov','0px');
  if(n<2)return;
  const w=cs[0].getBoundingClientRect().width,avail=h.clientWidth-20,need=cs.length*w+(cs.length-1)*4;
  if(need>avail)h.style.setProperty('--ov',(-(need-avail)/(cs.length-1))+'px');
}
new ResizeObserver(()=>fitHand()).observe($('hand'));
function modal(t,body,btns){
  $('mtitle').textContent=t;$('mbody').textContent=body;
  $('mbtn').innerHTML='';btns.forEach((b,i)=>{const e=document.createElement('button');e.className='btn'+(i===0?' pri':'');e.textContent=b[0];e.onclick=()=>{$('modal').classList.remove('on');b[1]()};$('mbtn').appendChild(e)});
  $('modal').classList.add('on');
}
/* splitters */
const root=document.documentElement;
try{const s=JSON.parse(localStorage.getItem('mtgo-panes3')||'{}');for(const k in s)root.style.setProperty(k,s[k])}catch(e){}
document.querySelectorAll('.sp[data-v]').forEach(sp=>{
  sp.addEventListener('pointerdown',e=>{
    e.preventDefault();sp.setPointerCapture(e.pointerId);sp.classList.add('drag');
    const v=sp.dataset.v,d=+sp.dataset.d,h=sp.classList.contains('h'),min=+sp.dataset.min,max=+sp.dataset.max;
    const target=sp.dataset.t?$(sp.dataset.t):d>0?sp.previousElementSibling:sp.nextElementSibling;
    const r=target.getBoundingClientRect(),start0=h?r.height:r.width,p0=h?e.clientY:e.clientX;
    const mvf=ev=>{const val=Math.min(max,Math.max(min,start0+((h?ev.clientY:ev.clientX)-p0)*d));root.style.setProperty(v,val+'px')};
    const up=()=>{sp.classList.remove('drag');sp.removeEventListener('pointermove',mvf);sp.removeEventListener('pointerup',up);fitHand();
      try{const s=JSON.parse(localStorage.getItem('mtgo-panes3')||'{}');s[v]=root.style.getPropertyValue(v);localStorage.setItem('mtgo-panes3',JSON.stringify(s))}catch(e){}};
    sp.addEventListener('pointermove',mvf);sp.addEventListener('pointerup',up);
  });
});
/* full-size pre-buffer: draft and games */
let pbBusy=false;
setInterval(async()=>{
  if(pbBusy||!['draft','duel'].includes(document.body.dataset.s))return;
  const want=[];
  for(const el of document.querySelectorAll('.card.face[data-nm]')){if(el.closest('#zoom,#prev'))continue;const id=+el.dataset.id,c=id&&typeof G!=='undefined'&&G&&G.cards[id];const n=c?(c.became||c.name):el.dataset.nm;const d=defOf(n);if(d&&hasFull(d.n)&&!FULLURL[d.n]&&!want.includes(d.n))want.push(d.n)}
  if(hasFull('Card Back')&&!FULLURL['Card Back'])want.push('Card Back');
  if(!want.length)return;
  pbBusy=true;try{for(const n of want.slice(0,12))await ensureFull(n)}finally{pbBusy=false}
},400);
/* hover zoom + preview */
const SIDEWAYS=new Set(['Atraxa, Gr // Unifier','Mass of Will // Acceleration of Will','Pump // Dump','Squimch // Squomch','The H on the HELLSCUBE Logo Looks Like A Pterodactyl // And a Squirrel Kissing.','You Gotta Do the Cooking by the Book! // Break It Down, Bitch!','One Battle After Another','Stealing Candy from a Baby','Unlock Your Chakras','YOU HAVE WON SECOND PRIZE IN A BEAUTY CONTEST']);
const CCW=new Set(['YOU HAVE WON SECOND PRIZE IN A BEAUTY CONTEST']);
function bigHTML(el,info){
  if(el.classList.contains('back'))return info?`<div class="zc">${cardHTML('',{back:1,big:1})}</div>`:cardHTML('',{back:1,big:1});
  const id=+el.dataset.id;const c=id&&G&&G.cards[id];
  const nm=c?c.name:el.dataset.nm;
  const card=cardHTML(nm,{inst:c&&c.zone==='bf'?c:null,plain:info,big:1});
  const rel=info?[...new Set((CUBE.cards[nm]?.rel||[]).filter(r=>CUBE.cards[r]&&CUBE.cards[r].img))].slice(0,4):[];
  const relH=rel.length?`<div class="zr">${rel.map(r=>`<div class="zrc">${cardHTML(r,{plain:1,big:1})}</div>`).join('')}</div>`:'';
  return info?`<div class="zcol"><div class="zc${SIDEWAYS.has(nm)?' sw':''}${CCW.has(nm)?' ccw':''}">${card}</div>${relH}</div><div class="zi">${infoHTML(nm,c)}</div>`:card;
}
let zT=null,zEl=null,zE=null;const zHide=()=>{clearTimeout(zT);zT=null;zEl=null;$('zoom').classList.remove('on')};
document.addEventListener('mouseover',e=>{const c=e.target.closest('.card');if(!c||c.closest('#prev,#zoom,#drag'))return;if(Date.now()<(window.zBlock||0))return;
  if(c===zEl&&(zT||$('zoom').classList.contains('on')))return;
  if(document.body.dataset.s==='duel')$('prev').innerHTML=bigHTML(c,false);
  clearTimeout(zT);zEl=c;zE=e;$('zoom').classList.remove('on');
  zT=setTimeout(()=>{zT=null;if(!zEl||!document.contains(zEl)||!zEl.matches(':hover'))return;const z=$('zoom');z.innerHTML=bigHTML(zEl,true);z.classList.add('on');moveZoom(zE)},400)});
document.addEventListener('mousemove',e=>{zE=e;if(!$('zoom').classList.contains('on'))return;if(!zEl||!document.contains(zEl)||!zEl.matches(':hover'))return zHide();moveZoom(e)});
document.addEventListener('mouseout',e=>{const c=e.target.closest('.card');if(c&&!c.contains(e.relatedTarget))zHide()});
document.addEventListener('mousedown',zHide,true);document.addEventListener('dblclick',zHide,true);
function moveZoom(e){const z=$('zoom'),w=z.offsetWidth,h=z.offsetHeight,g=22;
  let x=e.clientX+g;const lf=x+w>innerWidth-8;if(lf)x=e.clientX-g-w;z.classList.toggle('lft',lf);x=Math.max(8,x);
  let y=e.clientY-h/2;y=Math.max(8,Math.min(innerHeight-h-8,y));z.style.left=x+'px';z.style.top=y+'px'}
$('app').addEventListener('click',e=>{const b=e.target.closest('.zt');if(b&&G)toggleZone(+b.dataset.p,b.dataset.z)});
$('pbtns').addEventListener('click',e=>{const b=e.target.closest('button');if(b&&!b.disabled)pbH[+b.dataset.k]()});
$('steps').addEventListener('click',e=>{const d=e.target.closest('.mk');if(!d)return;const set=stops[d.dataset.st];set.has(d.dataset.id)?set.delete(d.dataset.id):set.add(d.dataset.id);renderBar();if(G&&G.view&&typeof NET!=='undefined')NET.relay({op:'stops',stops:{y:[...stops.y],o:[...stops.o]}})});
$('bMenu').onclick=()=>{if(G&&(G.view||G.opts&&G.opts.mp))return modal('Game','The match keeps running while you are in the lobby.',[['Back to Lobby',()=>{if(typeof NET!=='undefined'&&NET.match)NET.match.away=true;show('mp')},1],['Close',()=>{}]]);modal('Game','The game is kept and can be resumed.',[['Back to Event',()=>show('event'),1],['Main Menu',()=>show('menu')],['Close',()=>{}]])};
$('bCon').onclick=()=>{if(G&&!G.over)modal('Concede','Concede this game?',[['Concede',()=>{log(`${PN(0)} has conceded from the game.`);end(`${G.p[1].name} has won the game.`,1)}],['Cancel',()=>{}]])};
$('bChat').onclick=()=>$('app').classList.toggle('nochat');
$('bClose').onclick=()=>$('app').classList.add('nochat');
$('cform').addEventListener('submit',e=>{e.preventDefault();const v=$('cin').value.trim();if(!v||!G)return;if(G.view){_chatSend(v);$('cin').value='';return}log(`${PN(0)}: ${esc(v)}`);$('cin').value=''});
function _chatSend(v){NET.relay({op:'chat',t:v});log(`<span class="n">${esc(G.p[0].name)}</span>: ${esc(v)}`)}
document.addEventListener('keydown',e=>{
  if($('modal').classList.contains('on')||e.target.tagName==='INPUT')return;
  if(document.body.dataset.s!=='duel')return;
  if((e.key===' '||e.key==='1')&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||'')&&G&&(G.prio===0||G.view&&G.prio===0)&&!G.ask&&!G.paying&&!G.mode&&!G.over){e.preventDefault();ok();return}
  if(e.key==='F2'||e.key==='Enter'){e.preventDefault();const b=$('pbtns').querySelector('button[data-pri]:not(:disabled)');if(b)b.click()}
  else if(e.key==='F4'||e.key==='F6'){e.preventDefault();yieldTurn()}
  else if(e.key==='Escape'&&G&&G.ask&&(G.ask.cancel||G.ask.costCancel))answer(null);
  else if(e.key==='Escape'&&G&&G.paying)cancelPay();
});
setInterval(()=>{
  if(!G||G.over||G.paused||(document.body.dataset.s!=='duel'&&!G.view&&!(G.opts&&G.opts.mp)))return;
  const h=G.view?G._clk:G.ask?G.ask.pi:G.dec!=null?G.dec:G.prio;if(h==null)return;
  const p=G.p[h];p.clock--;if(G.view){p.clock=Math.max(0,p.clock);const k=$(h?'pOpp':'pYou').querySelector('.clk');if(k)k.textContent=fmt(p.clock);return}
  if(p.clock<=0){log(`${PN(h)} has run out of time.`);end(`${G.p[h?0:1].name} has won the game.`,h?0:1)}else{const k=$(h?'pOpp':'pYou').querySelector('.clk');if(k){k.textContent=fmt(p.clock);k.classList.toggle('low',p.clock<120)}}
},1000);
renderBar();

/* ---------- sessions ---------- */
let SS=[],cur=null,R=null,D=null,E=null;const SKEY='hco-sessions-v2';
function save(){try{if(G&&cur&&cur.G===G&&document.body.dataset.s==='duel')G.logHtml=$('log').innerHTML;
  localStorage.setItem(SKEY,JSON.stringify(SS.map(x=>({...x,D:x.D&&{...x.D,timer:null},G:x.G&&{...x.G,ask:null}}))))}catch(e){}}
function loadSS(){try{SS=JSON.parse(localStorage.getItem(SKEY)||'[]');SS.forEach(x=>{if(x.G)x.G.paused=true})}catch(e){SS=[]}}
function useSession(x){cur=x;D=x.D;E=x.E}
function show(s){
  const was=document.body.dataset.s;
  if(was==='duel'&&s!=='duel'&&G&&!G.paused&&!G.view&&!(G.opts&&G.opts.mp)){G.logHtml=$('log').innerHTML;G.paused=true;clearTimeout(botT)}
  if(was==='draft'&&s!=='draft'&&D&&D.timer){clearInterval(D.timer);D.timer=null}
  document.body.dataset.s=s;$('zoom').classList.remove('on');save();
  if(s==='duel')requestAnimationFrame(fitHand);if(s==='event')renderEvent();if(s==='room')renderRoom();if(s==='menu')renderMenu();if(s==='deck')renderDeck();if(s==='lib')renderLib();
  if(s==='draft'){runTimer();renderDraft()}
}
const stageText=x=>x.stage==='draft'?`Drafting · Pack ${x.D.round+1}, pick ${x.D.pick+1}`:x.stage==='deck'?'Building a deck':x.E.over?'Finished':`Round ${x.E.round} of ${x.E.rounds}${x.G&&!x.G.over?' · game in progress':''}`;
function menuBg(){
  const bg=$('mbg');if(!bg||bg.dataset.on)return;bg.dataset.on=1;
  const names=shuffle(CUBE.list.filter(n=>!/^(Plains|Island|Swamp|Mountain|Forest|Nebula)$/.test(n))).slice(0,120);
  const cols=Math.ceil((innerWidth+80)/204)+1,per=Math.ceil(names.length/cols);
  let h='';for(let k=0;k<cols;k++){const ns=names.slice(k*per,(k+1)*per);if(!ns.length)break;const one=ns.map(n=>cardHTML(n)).join('');h+=`<div class="mcol${k%2?' up':''}" style="left:${k*204}px;--d:${90+(k*37)%60}s">${one}${one}</div>`}
  bg.innerHTML=h;
}
function renderMenu(){setTimeout(menuBg,0);
  $('mSess').innerHTML=SS.length?`<span class="lbl">Running sessions</span>`+SS.map((x,i)=>`<div class="ss"><div class="t"><b>${esc(x.name)}</b><span>${stageText(x)} · ${x.seats} players</span></div><button class="btn pri sm" data-res="${i}">Resume</button><button class="btn sm" data-del="${i}">Leave</button></div>`).join(''):'';
}
$('mSess').addEventListener('click',e=>{
  const r=e.target.closest('[data-res]'),d=e.target.closest('[data-del]');
  if(r){const x=SS[+r.dataset.res];useSession(x);show(x.stage==='draft'?'draft':x.stage==='deck'?'deck':'event')}
  if(d){const x=SS[+d.dataset.del];modal('Leave Session',`Leave "${x.name}"? It will be removed.`,[['Leave',()=>{SS.splice(SS.indexOf(x),1);if(cur===x){cur=null;D=null;E=null;if(G&&x.G===G)G=null}save();renderMenu()}],['Keep',()=>{}]])}
});
addEventListener('beforeunload',save);
document.addEventListener('visibilitychange',save);
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b)show(b.dataset.go)});

/* ---------- room ---------- */
const DEMONS=shuffle(['Azazel','Belial','Moloch','Lilith','Mammon','Asmodeus','Baal','Abaddon','Astaroth','Beelzebub','Leviathan','Mephisto','Paimon','Furfur','Andras','Vepar']);
const NC=(n,x='')=>cardHTML(n,{cls:x});
$('mBots').onclick=()=>{let k=0;R={seats:[{name:localStorage.getItem('hc-name')||'Player',bot:0}].concat(Array.from({length:7},()=>({name:DEMONS[k++%DEMONS.length],bot:1})))};$('rSeats').value='8';show('room')};
$('mLib').onclick=()=>show('lib');
function renderRoom(){
  const n=+$('rSeats').value;
  while(R.seats.length<n)R.seats.push(null);
  R.seats.length=n;
  const used=new Set(R.seats.filter(Boolean).map(s=>s.name));
  $('rTitle').textContent=`Seats · ${R.seats.filter(Boolean).length} of ${n}`;
  $('rSeatList').innerHTML=R.seats.map((s,i)=>!s?
    `<div class="seat empty"><span class="no">Seat ${i+1}</span><span class="nm">Empty</span><div class="act"><button class="btn sm" data-add="${i}">Add Bot</button><button class="btn sm" disabled title="Server not available yet">Open Seat</button></div></div>`:
    `<div class="seat${s.bot?'':' you'}"><span class="no">Seat ${i+1}${s.bot?' · Bot':' · Host'}</span><span class="nm">${esc(s.name)}</span><div class="act">${s.bot?`<button class="btn sm" data-kick="${i}">Kick</button>`:''}</div></div>`).join('');
  $('rStart').disabled=R.seats.filter(Boolean).length<2;
  R.used=used;
}
$('rSeats').onchange=renderRoom;
$('rSeatList').addEventListener('click',e=>{
  const a=e.target.closest('[data-add]'),k=e.target.closest('[data-kick]');
  if(a){const nm=DEMONS.find(d=>!R.used.has(d))||'Bot '+(+a.dataset.add+1);R.seats[+a.dataset.add]={name:nm,bot:1};renderRoom()}
  if(k){R.seats[+k.dataset.kick]=null;renderRoom()}
});
$('rForm').addEventListener('submit',e=>{e.preventDefault();startDraft()});

/* ---------- draft: synchronous picks, pack 1 left, 2 right, 3 left ---------- */
function startDraft(){
  const seats=R.seats.filter(Boolean).map(s=>({...s,pool:[]})),n=seats.length,cube=shuffle(CUBE.list.filter(n=>n!=="Nebula"));
  const packs=[0,1,2].map(r=>seats.map(()=>cube.splice(0,15)));
  D={name:$('rName').value.trim()||"Player's Draft",seats,packs,round:0,pick:0,cur:packs[0],sel:null,base:+$('rTimer').value,left:0,timer:null};
  const x={id:Date.now(),name:D.name,seats:n,stage:'draft',D,E:null,G:null};SS.unshift(x);useSession(x);
  beginPick();show('draft');
}
function runTimer(){
  clearInterval(D.timer);D.timer=null;if(!D.base)return;
  D.timer=setInterval(()=>{if(document.body.dataset.s!=='draft')return;D.left--;if(D.left<=0){clearInterval(D.timer);D.timer=null;doPick(D.sel??0)}else renderTimer()},1000);
}
function beginPick(){D.sel=null;if(D.base)D.left=Math.max(10,D.base-5*D.pick);if(document.body.dataset.s==='draft'){runTimer();renderDraft()}save()}
function botPick(pack){
  // prefer cards with scripted / creature value, mild randomness
  return pack.map((n,k)=>[k,(isScripted(n)?2:0)+Math.random()*3+(/Creature/.test(defOf(n).t)?1:0)]).sort((a,b)=>b[1]-a[1])[0][0];
}
function doPick(k,reveal){
  if(k==null)return;clearInterval(D.timer);D.timer=null;
  const n=D.seats.length,dir=D.round===1?-1:1;
  D.seats.forEach((s,i)=>{const p=D.cur[i];const j=i===0?k:botPick(p);const nm0=p.splice(j,1)[0];const nm=SCRIPTS[nm0]?.draftReplace||nm0;if(i===0&&reveal&&D.zeta&&D.zeta.up){s.zetaCopy=nm;D.zeta.up=false}if(i===0&&nm==='Glorpian Zetaglorph'&&!s.zetaCopy)D.zeta={round:D.round,up:true};s.pool.push(nm);const da=SCRIPTS[nm]&&SCRIPTS[nm].draftAdd;if(da)s.pool.push(...da)});
  const next=[];D.cur.forEach((p,i)=>next[(i+dir+n)%n]=p);D.cur=next;D.pick++;
  if(!D.cur[0].length){if(D.zeta)D.zeta.up=false;D.round++;D.pick=0;if(D.round>2)return startDeck();D.cur=D.packs[D.round]}
  beginPick();
}
function renderTimer(){$('dTm').textContent=D.base?`${D.left}s`:'';$('dTm').className='tm'+(D.base&&D.left<=10?' low':'')}
function renderDraft(){
  $('dInfo').textContent=`${D.name} · Pack ${D.round+1} of 3 · Pick ${D.pick+1} of 15`;
  $('dDir').textContent=D.round===1?'Passing right':'Passing left';
  renderTimer();
  $('dPack').innerHTML=D.cur[0].map((c,k)=>cardHTML(c,{cls:k===D.sel?' on':''}).replace('class="card','data-k="'+k+'" class="card')).join('');
  $('dPick').disabled=D.sel==null;$('dReveal').style.display=D.zeta&&D.zeta.up?'':'none';$('dReveal').disabled=D.sel==null;
  $('dSeats').innerHTML=D.seats.map((s,i)=>`<div class="dr${i?'':' you'}"><span class="i">${i+1}</span><span class="n">${esc(s.name)}</span><span class="c">${s.pool.length}</span></div>`).join('');
  const pool=D.seats[0].pool;$('dPoolN').textContent=`Your picks · ${pool.length} of 45`;
  $('dPool').innerHTML=pool.map(c=>NC(c)).join('');$('dPool').scrollLeft=1e9;
}
$('dPack').addEventListener('click',e=>{const c=e.target.closest('.card');if(!c)return;const k=+c.dataset.k;if(D.sel===k)return doPick(k);D.sel=k;renderDraft()});
$('dPick').onclick=()=>doPick(D.sel);
$('dReveal').onclick=()=>doPick(D.sel,true);

/* ---------- deckbuilding ---------- */
const BASICS=[['Plains','W'],['Island','U'],['Swamp','B'],['Mountain','R'],['Forest','G'],['Nebula','P']];
function autoBuild(pool){
  const cnt={};for(const n of pool)for(const c of colorsOfCost(defOf(n).faces[0].m))cnt[c]=(cnt[c]||0)+1;
  const top=Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]).slice(0,2);
  const fits=n=>{const cs=colorsOfCost(defOf(n).faces.map(f=>f.m).join(''));return cs.every(c=>top.includes(c))};
  const spells=pool.filter(n=>!/Land/.test(defOf(n).faces[0].t)&&fits(n)).sort((a,b)=>(isScripted(b)-isScripted(a))||mv(defOf(a).faces[0].m)-mv(defOf(b).faces[0].m));
  const main=spells.slice(0,23);
  for(const n of pool)if(main.length<23&&!main.includes(n)&&!/Land/.test(defOf(n).faces[0].t))main.push(n);
  const lands=pool.filter(n=>/Land/.test(defOf(n).faces[0].t)&&!main.includes(n)).slice(0,3);main.push(...lands);
  const basics={};const tot=top.reduce((s,c)=>s+cnt[c],0)||1;let left=40-main.length;
  top.forEach((c,k)=>{const v=k===top.length-1?left:Math.round((40-main.length)*cnt[c]/tot);basics[c]=v;left-=v});
  if(!top.length)basics.W=left;
  return{main,basics};
}
function deckList(b){const out=[...b.main];for(const [n,c] of BASICS)for(let k=0;k<(b.basics[c]||0);k++)out.push(n);return out}
function startDeck(){
  cur.stage='deck';cur.build={main:[],side:[...D.seats[0].pool],basics:{W:0,U:0,B:0,R:0,G:0,P:0}};
  cur.bots=D.seats.slice(1).map(s=>{const b=autoBuild(s.pool);return{deck:deckList(b),sb:s.pool.filter(n=>!b.main.includes(n))}});
  show('deck');
}
function renderDeck(){
  const b=cur.build,nb=Object.values(b.basics).reduce((s,v)=>s+v,0),tot=b.main.length+nb;
  $('kInfo').textContent=cur.name;
  $('kCount').textContent=`Deck · ${tot} cards (${b.main.length} + ${nb} basic lands)`;
  $('kStart').disabled=tot<40;
  const sortN=a=>[...a].sort((x,y)=>mv(defOf(x).faces[0].m)-mv(defOf(y).faces[0].m)||x.localeCompare(y));
  $('kMain').innerHTML=sortN(b.main).map(n=>cardHTML(n).replace('class="card','data-n="'+esc(n)+'" data-from="main" class="card')).join('');
  $('kSide').innerHTML=sortN(b.side).map(n=>cardHTML(n).replace('class="card','data-n="'+esc(n)+'" data-from="side" class="card')).join('');
  $('kSideN').textContent=`Pool · ${b.side.length}`;
  $('kBasics').innerHTML=BASICS.map(([n,c])=>`<div class="bs"><i class="ms ms-${c}">${c}</i><span>${n}</span><button class="btn sm" data-bm="${c}" aria-label="Remove ${n}">−</button><b>${b.basics[c]}</b><button class="btn sm" data-bp="${c}" aria-label="Add ${n}">+</button></div>`).join('')+'<button class="btn pri sm" id="kAuto">Auto-fix lands</button>';
}
$('sDeck').addEventListener('click',e=>{
  const b=cur&&cur.build;if(!b)return;
  const c=e.target.closest('.card[data-from]');
  if(c){const n=c.dataset.nm,from=c.dataset.from==='main'?b.main:b.side,to=from===b.main?b.side:b.main;from.splice(from.indexOf(n),1);to.push(n);save();return renderDeck()}
  const p=e.target.closest('[data-bp]'),m=e.target.closest('[data-bm]');
  if(e.target.closest('#kAuto')){autoLands(b);save();return renderDeck()}
  if(p){b.basics[p.dataset.bp]++;save();renderDeck()}
  if(m&&b.basics[m.dataset.bm]>0){b.basics[m.dataset.bm]--;save();renderDeck()}
});
$('kStart').onclick=()=>startEvent();
function autoLands(b){
  const isL=n=>defOf(n).faces.some(f=>/\bLand\b/.test(f.t)),spells=b.main.filter(n=>!isL(n)),nonbasic=b.main.length-spells.length;
  const avg=spells.length?spells.reduce((s,n)=>s+mv(defOf(n).faces[0].m),0)/spells.length:3;
  const want=Math.max(0,(avg<=2.4?16:avg>=3.6?18:17)-nonbasic,40-b.main.length);
  const pip={};for(const [,c] of BASICS)pip[c]=0;
  for(const n of spells)for(const f of defOf(n).faces)for(const x of (f.m||'').match(/\{[^}]+\}/g)||[]){const p=x.slice(1,-1).split('/').filter(k=>k in pip);for(const k of p)pip[k]+=1/p.length}
  const tot=Object.values(pip).reduce((s,v)=>s+v,0),cols=BASICS.map(x=>x[1]);
  for(const c of cols)b.basics[c]=0;
  if(!tot){const k=Math.floor(want/2);b.basics.R=k;b.basics.B=want-k;return}
  const used=cols.filter(c=>pip[c]>0);let left=want;
  for(const c of used){b.basics[c]=Math.max(1,Math.floor(want*pip[c]/tot));left-=b.basics[c]}
  const rem=used.map(c=>[c,want*pip[c]/tot-Math.floor(want*pip[c]/tot)]).sort((x,y)=>y[1]-x[1]);
  for(let k=0;left>0;k++){b.basics[rem[k%rem.length][0]]++;left--}
  while(left<0){const c=used.filter(c=>b.basics[c]>1).sort((x,y)=>b.basics[y]-b.basics[x])[0];if(!c)break;b.basics[c]--;left++}
}

/* ---------- event: swiss, best of three ---------- */
function startEvent(){
  const n=D.seats.length,b=cur.build;
  E={name:D.name,pool:D.seats[0].pool.slice(),players:D.seats.map((s,i)=>({name:s.name,bot:s.bot,zetaCopy:s.zetaCopy,deck:i?cur.bots[i-1].deck:deckList(b),sb:i?cur.bots[i-1].sb:[...b.side],pts:0,mw:0,ml:0,gw:0,gl:0,opps:[]})),round:1,rounds:Math.max(1,Math.ceil(Math.log2(n))),pairs:[],bye:null,over:false};
  cur.E=E;cur.D=null;cur.stage='event';D=null;
  pair();show('event');
}
function pair(){
  const P=E.players,ids=P.map((_,i)=>i).sort((a,b)=>P[b].pts-P[a].pts||Math.random()-.5);
  E.bye=null;
  if(ids.length%2){for(let k=ids.length-1;k>=0;k--)if(!P[ids[k]].hadBye){E.bye=ids.splice(k,1)[0];break}}
  E.pairs=[];
  while(ids.length){const a=ids.shift();let j=ids.findIndex(b=>!P[a].opps.includes(b));if(j<0)j=0;let b=ids.splice(j,1)[0],x=a;if(b===0){b=a;x=0}E.pairs.push({a:x,b,wa:0,wb:0,done:false,g:0})}
  if(E.bye!=null){const p=P[E.bye];p.hadBye=1;p.pts+=3;p.mw++;p.gw+=2}
  if(E.bye===0)resolveBots();
}
const mine=()=>E.pairs.find(m=>m.a===0);
function finish(m){
  m.done=true;const A=E.players[m.a],B=E.players[m.b];
  A.gw+=m.wa;A.gl+=m.wb;B.gw+=m.wb;B.gl+=m.wa;A.opps.push(m.b);B.opps.push(m.a);
  if(m.wa>m.wb){A.pts+=3;A.mw++;B.ml++}else{B.pts+=3;B.mw++;A.ml++}
}
function resolveBots(){for(const m of E.pairs)if(!m.done&&m.a!==0){const w=Math.random()<.5,l=Math.random()<.5?1:0;m.wa=w?2:l;m.wb=w?l:2;finish(m)}}
function playGame(){
  if(cur.G&&!cur.G.over)return resumeGame();
  const m=mine();m.g++;const me=E.players[0],op=E.players[m.b];
  newGame({me:me.name,opp:op.name,deck:me.deck,sb:me.sb,oppDeck:op.deck,oppSb:op.sb,zeta:me.zetaCopy,game:m.g,lostPrev:m.g>1&&m.lastLoser!=null?[m.lastLoser===0,m.lastLoser===1]:null,sid:cur.id,label:`${E.name} · Round ${E.round} · Vs. ${op.name}`});
  cur.G=G;save();
}
function resumeGame(){
  G=cur.G;uid=Math.max(uid,...Object.keys(G.cards).map(Number));sel.clear();for(const w of wins.values())w.el.remove();wins.clear();
  $('log').innerHTML=G.logHtml||'';$('tinfo').textContent=G.opts.label;$('minfo').textContent=`Game ${G.opts.game}`;
  show('duel');G.paused=false;
  if(G.ask&&!G.ask.cb)G.ask=null;
  if(G.ask||G.mode)render();else if(G.prio!=null)give(G.prio);else if(G.turn)nextStep();else render();
}
function gameEnded(w){
  const x=SS.find(y=>y.id===G.opts.sid);if(!x){show('menu');return}
  useSession(x);const m=mine();
  if(w===0)m.wa++;else if(w===1)m.wb++;m.lastLoser=w===0?1:w===1?0:null;
  x.G=null;
  if(m.wa===2||m.wb===2){finish(m);resolveBots()}
  show('event');
}
function nextRound(){if(E.round<E.rounds){E.round++;pair()}else E.over=true;save();renderEvent()}
function renderEvent(){
  if(!E)return;
  const P=E.players,m=mine();
  $('eInfo').textContent=E.name;
  $('eTitle').textContent=E.over?'Final standings':`Round ${E.round} of ${E.rounds}`;
  let you;
  if(E.over){const rank=standing().indexOf(0)+1;you=`<span class="lbl">Event complete</span><div class="vs"><div>${esc(P[0].name)}</div><div class="sc">#${rank}</div><div>${P[0].mw}–${P[0].ml}</div></div><div><button class="btn pri" data-go="menu">Main Menu</button></div>`}
  else if(!m)you=`<span class="lbl">Your match</span><div class="vs"><div>${esc(P[0].name)}</div><div class="sc">Bye</div><div></div></div><div><button class="btn pri" id="eNext">${E.round<E.rounds?'Next Round':'Final Standings'}</button></div>`;
  else you=`<span class="lbl">Your match · Best of three</span><div class="vs"><div>${esc(P[0].name)}</div><div class="sc">${m.wa}–${m.wb}</div><div>${esc(P[m.b].name)}</div></div><div>${m.done?
    `<button class="btn pri" id="eNext">${E.round<E.rounds?'Next Round':'Final Standings'}</button>`:`<button class="btn pri" id="ePlay">${cur.G&&!cur.G.over?'Resume':'Play'} Game ${m.wa+m.wb+1}</button>`}</div>`;
  $('eYou').innerHTML=you;
  const others=E.over?[]:E.pairs.filter(x=>x.a!==0);
  $('eOther').innerHTML=(others.map(x=>`<div><span>${esc(P[x.a].name)}</span><span>${x.done?x.wa+'–'+x.wb:'Playing'}</span><span>${esc(P[x.b].name)}</span></div>`).join('')+(E.bye!=null&&E.bye!==0&&!E.over?`<div><span>${esc(P[E.bye].name)}</span><span>Bye</span><span></span></div>`:''))||'<div><span>None</span><span></span><span></span></div>';
  $('eStand').innerHTML=`<thead><tr><th>#</th><th>Player</th><th class="r">Points</th><th class="r">Matches</th><th class="r">Games</th></tr></thead><tbody>${standing().map((i,r)=>{const p=P[i];return `<tr${i?'':' class="you"'}><td>${r+1}</td><td>${esc(p.name)}</td><td class="r">${p.pts}</td><td class="r">${p.mw}–${p.ml}</td><td class="r">${p.gw}–${p.gl}</td></tr>`}).join('')}</tbody>`;
  $('ePoolN').textContent=`Your deck · ${P[0].deck.length} cards`;
  $('ePool').innerHTML=[...P[0].deck].sort().map(c=>NC(c)).join('');
  if($('ePlay'))$('ePlay').onclick=playGame;
  if($('eNext'))$('eNext').onclick=nextRound;
}
function standing(){const P=E.players;const gp=p=>(p.gw+p.gl)?p.gw/(p.gw+p.gl):0;return P.map((_,i)=>i).sort((a,b)=>P[b].pts-P[a].pts||gp(P[b])-gp(P[a])||a-b)}

/* ---------- card library ---------- */
const LIBF={q:'',col:'',type:'',scripted:false,wip:false};
function renderLib(){
  const names=[...new Set(CUBE.list)].sort((a,b)=>a.localeCompare(b));
  const q=LIBF.q.toLowerCase();
  const hit=names.filter(n=>{const d=defOf(n);
    if(q&&!(d.n+' '+d.t+' '+d.o).toLowerCase().includes(q))return false;
    const cols=colorsOfCost(d.faces.map(f=>f.m).join(''));
    if(LIBF.col==='C'&&cols.length)return false;if(LIBF.col==='M'&&cols.length<2)return false;if(LIBF.col&&LIBF.col.length===1&&LIBF.col!=='C'&&!cols.includes(LIBF.col))return false;
    if(LIBF.type&&!d.t.includes(LIBF.type))return false;
    if(LIBF.scripted&&!isScripted(n))return false;
    if(LIBF.wip&&!WIP[n]&&isScripted(n))return false;
    return true;});
  $('lCount').textContent=`${hit.length} of ${names.length} cards · ${names.filter(n=>isScripted(n)&&!WIP[n]).length} fully scripted`;
  $('lGrid').innerHTML=hit.map(n=>{const h=cardHTML(n,{cls:isScripted(n)&&!WIP[n]?'':' unscr'});return SIDEWAYS.has(n)?`<div class="swb${CCW.has(n)?' ccw':''}">${h}</div>`:h}).join('');
}
$('lQ').addEventListener('input',e=>{LIBF.q=e.target.value;renderLib()});
$('lCol').addEventListener('change',e=>{LIBF.col=e.target.value;renderLib()});
$('lType').addEventListener('change',e=>{LIBF.type=e.target.value;renderLib()});
$('lScr').addEventListener('change',e=>{LIBF.scripted=e.target.checked;renderLib()});
$('lWip').addEventListener('change',e=>{LIBF.wip=e.target.checked;renderLib()});

loadSS();show('menu');
const safeName=n=>(n.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/^[ .]+|[ .]+$/g,'').slice(0,120))||'card';
$('mSet').onclick=()=>show('set');

function flowBtn(){const m=(localStorage.getItem('hc-flow')||'arena')==='mtgo';const b=$('bFlow');if(b)b.textContent=m?'MTGO':'ARENA';document.body.classList.toggle('flow-arena',!m)}
$('bFlow').onclick=()=>{const v=(localStorage.getItem('hc-flow')||'arena')==='arena'?'mtgo':'arena';localStorage.setItem('hc-flow',v);flowBtn();
  if(G&&G.view&&typeof NET!=='undefined')NET.relay({op:'flow',v});
  else if(G&&G.prio===0&&!G.ask&&!G.paying&&!G.mode&&!G.over&&!G.stack.length&&v==='arena'&&!G.diag)give(0);else if(G)render()};
flowBtn();
