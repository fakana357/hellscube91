/* ---------- Arena-style table: rows, piles, focus, menus, drag, animations ---------- */
const MEGA=8;
function rowOf(c){const ch=chars(c);if(ch.types.includes('Creature'))return 0;if(ch.types.includes('Land'))return 1;if(ch.types.includes('Artifact'))return 2;if(ch.types.includes('Enchantment'))return 3;if(ch.types.includes('Planeswalker'))return 4;return 5}
function grpKey(c,cls){
  if(G.p.some(p=>p.bf.some(id=>C(id).attached===c.id)))return 'u'+c.id;
  if(c.attached!=null||c.blk!=null||(G.ask&&G.ask.kind==='block'&&G.ask.pairs&&G.ask.pairs[c.id]))return 'u'+c.id;
  if(G.p.some(p=>p.bf.some(id=>C(id).blk===c.id)))return 'u'+c.id;
  return [c.became||c.name,c.tapped,c.flipped,c.dmg||0,JSON.stringify(c.cnt||{}),(c.mods||[]).map(m=>m.k+':'+JSON.stringify(m.v)).join('|'),c.sick&&is(c,'Creature'),c.faceDown||0,c.token||0,cls,ptStr(chars(c).p)+'/'+ptStr(chars(c).tg)].join('~');
}
function groupRow(cards){
  const out=[],m=new Map();
  for(const c of cards){const cls=cardCls(c),k=grpKey(c,cls);let g=m.get(k);if(!g){g={k,cls,cards:[]};m.set(k,g);out.push(g)}g.cards.push(c)}
  return out;
}
function grpHTML(g){
  const n=g.cards.length,c0=g.cards[0],tp=c0.tapped?' tp':'',u=c0.tapped?'calc(var(--cw)/.716)':'var(--cw)';
  if(n===1)return instHTML(c0,g.cls);
  if(n>=MEGA)return `<div class="mega${tp}" style="--u:${u}" data-grp="${g.cards.map(c=>c.id).join(',')}">${instHTML(c0,g.cls)}<b class="mgn">×${n}</b></div>`;
  return `<div class="pile" style="--n:${n};--u:${u}">${g.cards.map((c,k)=>instHTML(c,g.cls).replace('<div class="card','<div style="--k:'+k+'" class="card')).join('')}</div>`;
}
function combatState(){
  const a=G.ask&&G.ask.pi===0&&!G.p[0].bot?G.ask:null;
  const atk=a&&a.kind==='attack'?[...(a.sel||[])]:G.attackers.filter(id=>C(id)&&C(id).zone==='bf');
  const blk={};
  if(a&&a.kind==='block')for(const b in a.pairs)(blk[a.pairs[b]]=blk[a.pairs[b]]||[]).push(+b);
  else for(const c of [...G.p[0].bf,...G.p[1].bf].map(C)){if(c.blk!=null&&atk.includes(c.blk))(blk[c.blk]=blk[c.blk]||[]).push(c.id)}
  const on=!!(atk.length||(a&&a.kind==='attack'));
  return {on,atk,blk,ids:new Set([...atk,...Object.values(blk).flat()])};
}
let CS={on:false,atk:[],blk:{},ids:new Set()};
renderBf=function(i){
  if(i===0)CS=combatState();
  const ids=G.p[i].bf.map(C);
  const top=ids.filter(c=>rowOf(c)===0),bot=ids.filter(c=>rowOf(c)>0).sort((a,b)=>rowOf(a)-rowOf(b));
  const row=a=>`<div class="bfr">${groupRow(a).map(grpHTML).join('')}</div>`;
  const el=$(i?'bfOpp':'bfYou');el.innerHTML=i?row(bot)+row(top):row(top)+row(bot);
  for(const ce of el.querySelectorAll('.bfr .card[data-id]')){const c=C(+ce.dataset.id);if(!c)continue;let ch;try{ch=chars(c)}catch(e){continue}
    let h='';
    if(ch.types.includes('Creature')&&ch.p!=null){const d=c.dmg||0,base=defOf(c.became||c.name).faces[0];const num=s=>{s=String(s??'').trim();const m=s.match(/^(-?[\d.]+)\s*[x×*]\s*10\^(-?\d+)$/);if(m)return +m[1]*10**+m[2];return /^-?\d+(\.\d+)?$/.test(s)?+s:NaN};const bp=num(base.p),bt=num(base.tg);const mod=(!isNaN(bp)&&Math.abs(ch.p-bp)>1e-9*Math.max(1,Math.abs(bp)))||(!isNaN(bt)&&Math.abs(ch.tg-bt)>1e-9*Math.max(1,Math.abs(bt)));
      const tx=`${ptStr(ch.p)}/${ptStr(ch.tg-d)}`;h=`<b class="ptb${d?' dmg':''}${mod?' mod':''}${tx.length>6?' lg':''}">${tx.length>11?tx.slice(0,10)+'…':tx}</b>`}
    else if(ch.types.includes('Planeswalker'))h=`<b class="ptb lo">${(c.cnt&&c.cnt.loyalty)||0}</b>`;
    else if(ch.types.includes('Battle'))h=`<b class="ptb df">${(c.cnt&&c.cnt.defense)||0}</b>`;
    if(h){ce.querySelector('.ptx')?.remove();ce.insertAdjacentHTML('beforeend',h)}}
};
function renderCombat(){
  const z=$('combat'),on=CS.on&&document.body.dataset.s==='duel';
  z.classList.toggle('on',on);z.innerHTML='';
}
function layoutRows(){
  const mid=$('mid'),hh=$('hand').offsetHeight,avail=mid.clientHeight-39-hh,sOn=!!(G&&G.stack.length),cOn=!!CS.on,R=document.documentElement.style;
  document.body.classList.toggle('busy',false);document.body.classList.toggle('fxmin',sOn&&!!G.ask&&G.ask.pi===0||!!G.paying);
  R.setProperty('--czh',cOn?'34px':'0px');
}
function placeFocus(){const f=$('focus');if(!f.classList.contains('on'))return;const P=(f.offsetParent||document.body).getBoundingClientRect(),c=$('combat').getBoundingClientRect(),a=$('bfOpp').getBoundingClientRect(),b=$('bfYou').getBoundingClientRect();
  const mid=c.top+c.height/2-P.top,h=f.offsetHeight,lo=b.bottom-P.top-h-8;
  f.style.setProperty('top',Math.round(Math.max(8,Math.min(mid-h/2,lo)))+'px','important')}
function placePools(){
  for(const [pid,bid,top] of [['poolY','bfYou',0],['poolO','bfOpp',1]]){const p=$(pid),b=$(bid);const w=p.innerHTML?p.offsetWidth+14:0;b.style.setProperty('--plw',w+'px');
    p.style.top=(top?b.offsetTop+10:b.offsetTop+b.offsetHeight-p.offsetHeight-10)+'px';p.style.bottom='auto'}
}
function laneAlign(){
  const lane=$('combat'),on=lane.classList.contains('on');
  document.querySelectorAll('#bfYou .bfr .card.attk,#bfOpp .bfr .card.attk,#bfYou .bfr .card.blkr,#bfOpp .bfr .card.blkr').forEach(el=>el.style.setProperty('--ady','0px'));
  if(!on)return;const L=lane.getBoundingClientRect(),mid=(L.top+L.bottom)/2,hl=13;
  document.querySelectorAll('#bfYou .bfr .card.attk,#bfOpp .bfr .card.attk,#bfYou .bfr .card.blkr,#bfOpp .bfr .card.blkr').forEach(el=>{
    const r=el.getBoundingClientRect(),you=!!el.closest('#bfYou');
    const d=you?(mid+hl)-r.top:(mid-hl)-r.bottom;
    el.style.setProperty('--ady',Math.round(d)+'px');el.style.setProperty('--adx','0px')});
  for(const row of document.querySelectorAll('#bfYou .bfr,#bfOpp .bfr')){
    const items=[...row.children];items.forEach(el=>el.style.setProperty('--adx','0px'));
    if(!row.querySelector('.card.blkr'))continue;
    const R=row.getBoundingClientRect(),gap=8;
    const att={};for(const at in CS.blk)CS.blk[at].forEach((b,k)=>att[b]=[+at,k,CS.blk[at].length]);
    const L=items.map(el=>{const r=el.getBoundingClientRect(),id=el.classList.contains('card')?+el.dataset.id:null;let want=r.left+r.width/2;
      if(id!=null&&att[id]){const [at,k,n]=att[id];const ae=document.querySelector(`#bfYou .bfr .card[data-id="${at}"],#bfOpp .bfr .card[data-id="${at}"]`);if(ae){const ar=ae.getBoundingClientRect();want=ar.left+ar.width/2+(k-(n-1)/2)*(r.width+gap)}}
      return {el,w:r.width,cur:r.left,want}});
    L.sort((a,b)=>a.want-b.want);let x=-1e9;
    for(const it of L){it.left=Math.max(it.want-it.w/2,x+gap);x=it.left+it.w}
    const over=x-(R.right-4);if(over>0)for(const it of L)it.left-=over;
    const under=(R.left+4)-L[0].left;if(under>0)for(const it of L)it.left+=under;
    for(const it of L)it.el.style.setProperty('--adx',Math.round(it.left-it.cur)+'px');
  }
}
function fitBf(){
  for(const id of ['bfOpp','bfYou']){
    const bf=$(id);if(!bf)continue;const cs=getComputedStyle(bf);
    const W=bf.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight),Hh=bf.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom);
    const rows=[...bf.querySelectorAll(':scope>.bfr')].filter(r=>r.children.length);
    const nr=Math.max(1,rows.length),gap=8;let w=Math.min(150,(Hh-gap*(nr-1))/nr*.716);
    for(const r of rows){let units=0,items=0;
      for(const el of r.children){items++;const t=(el.classList.contains('tap')||el.classList.contains('tp')||el.querySelector(':scope>.card.tap'))?1/.716:1;
        if(el.classList.contains('pile'))units+=t+t*.16*(el.children.length-1);else if(el.classList.contains('mega'))units+=t+10/Math.max(w,1);else units+=t}
      if(units)w=Math.min(w,(W-gap*(items-1))/units)}
    bf.style.setProperty('--cw',Math.max(12,Math.floor(w))+'px');
  }
}
new ResizeObserver(()=>{if(G&&document.body.dataset.s==='duel'){layoutRows();placePools();fitBf();laneAlign();drawArrows()}}).observe($('mid'));

/* ---------- focus on the top of the stack ---------- */
function itemText(s){
  const c=C(s.src);let tx='';
  if(s.kind==='spell'){const d=defOf(c?c.name:s.name);const f=d.faces.find(f=>f.n===s.name)||d.faces[0];tx=(s.modeLabel?s.modeLabel+'\n':'')+(f.o||'')}
  else{const ab=s.key!=null&&c&&abilities(c)[s.key];tx=s.text||(ab&&typeof ab.label==='string'?ab.label:'')||(s.kind==='trigger'?'Triggered ability':'Activated ability')}
  return tx.charAt(0).toUpperCase()+tx.slice(1);
}
renderStack=function(){
  const on=G.stack.length>0;$('stackw').classList.toggle('on',on);
  const a=G.ask&&G.ask.pi===0&&G.ask.kind==='target'?G.ask:null;
  $('stackl').innerHTML='';if(0)G.stack.slice().reverse().map(s=>{
    const c=C(s.src),tg=a&&a.legal.some(o=>o.t==='stack'&&o.sid===s.sid)?' tgt':'';
    const lbl='';
    return `<div class="si${tg}" data-sid="${s.sid}">${cardHTML(c.name,{id:c.id})}<div><span class="sl">${lbl}${s.targets?.filter(Boolean).length?' → '+s.targets.filter(Boolean).map(objLabel).join(', '):''}</span><span class="sx">${manaHTML(s.kind==='spell'?'':itemText(s))}</span></div></div>`;
  }).join('');
  const f=$('focus'),top=G.stack[G.stack.length-1];
  f.classList.toggle('on',on);f.classList.toggle('hid',on&&(!!window.fxHidden||localStorage.getItem('hc-fx')==='off'));if(!on){f.innerHTML='';window.fxHidden=false;window.fxFade=false;return}
  if(!f.querySelector('.fitems')){f.innerHTML='<div class="fitems"></div><div class="ftw"></div><button class="fhide">Hide</button><button class="fshow">Stack · <span></span></button>'}
  const box=f.querySelector('.fitems'),live=new Set(G.stack.map(s=>String(s.sid)));
  for(const el of [...box.children])if(!live.has(el.dataset.sid))el.remove();
  G.stack.forEach((s,k)=>{const c=C(s.src),isTop=k===G.stack.length-1,tg=a&&a.legal.some(o=>o.t==='stack'&&o.sid===s.sid);
    let el=box.querySelector(`.si[data-sid="${s.sid}"]`);
    if(!el){el=document.createElement('div');el.className='si';el.dataset.sid=s.sid;el.innerHTML=`<b class="sn"></b><div class="fc">${cardHTML(c.name,{id:c.id,plain:1})}<span class="scap"></span></div>`;box.appendChild(el)}
    el.classList.toggle('top',isTop);el.classList.toggle('op',s.ctrl!==0);el.classList.toggle('tgt',!!tg);
    el.querySelector('.sn').textContent=k+1;
    const tgs=(s.targets||[]).filter(Boolean),cap=!isTop&&tgs.length?'→ '+tgs.map(objLabel).join(', '):'';const sc=el.querySelector('.scap');if(sc.innerHTML!==cap)sc.innerHTML=cap;sc.style.display=cap?'':'none';
  });
  const s=top,c=C(s.src),who=s.ctrl===0?'You':esc(G.p[1].name);
  const head=s.kind==='spell'?`${who} cast${s.ctrl===0?'':'s'}${s.copy?' a copy of':''}`:s.kind==='trigger'?`${esc(dname(chars(c).name||s.name))} triggers`:`${who} activate${s.ctrl===0?'':'s'} an ability`;
  const tgs=(s.targets||[]).filter(Boolean);
  const ft=`<div class="ft"><span class="fh">${head}</span><span class="fn">${esc(dname(s.name))}${s.x>0?` · X=${s.x}`:''}</span><span class="fx">${manaHTML(itemText(s)).replace(/\n/g,'<br>')}</span>${tgs.length?`<span class="fg">→ ${tgs.map(objLabel).join(', ')}</span>`:''}${G.prio===0&&!G.ask&&!G.paying&&!G.autoP?`<button class="btn pri fok">${hasActions(0)?'Resolve':'OK'}</button>`:''}</div>`;
  f.classList.toggle('fade',!!window.fxFade);f.querySelector('.fhide').textContent=window.fxFade?'Show':'Hide';const w=f.querySelector('.ftw');if(w.dataset.k!==ft){w.innerHTML=ft;w.dataset.k=ft}
  f.querySelector('.fshow span').textContent=G.stack.length;
};
$('focus').addEventListener('click',e=>{if(e.target.closest('.fok'))return ok();if(e.target.closest('.fhide')){const f=$('focus');window.fxFade=!f.classList.contains('fade');f.classList.toggle('fade',window.fxFade);e.target.closest('.fhide').textContent=window.fxFade?'Show':'Hide';return}if(e.target.closest('.fshow')){window.fxHidden=false;$('focus').classList.remove('hid');drawArrows()}});
function elFor(o){
  if(!o)return null;
  if(o.t==='player')return document.querySelector(`#${o.p?'pOpp':'pYou'} .av .lf`);
  if(o.t==='stack')return document.querySelector(`#focus .si[data-sid="${o.sid}"] .card`);
  const c=C(o.id);if(!c)return null;
  const g=c.zone==='bf'&&document.querySelector(`#combat .card[data-id="${o.id}"],#bfYou .card[data-id="${o.id}"],#bfOpp .card[data-id="${o.id}"]`);
  if(g)return g;
  const m=[...document.querySelectorAll('.mega[data-grp]')].find(x=>x.dataset.grp.split(',').includes(String(o.id)));
  return m||document.querySelector(`#hand .card[data-id="${o.id}"]`);
}
function drawArrows(){
  const sv=$('arrows');document.querySelectorAll('.tgd,.srcf').forEach(e=>e.classList.remove('tgd','srcf'));
  let bl='';
  if(G&&document.body.dataset.s==='duel'&&CS.on)for(const at in CS.blk)for(const b of CS.blk[at]){const e1=elFor({t:'card',id:b}),e2=elFor({t:'card',id:+at});if(!e1||!e2)continue;const r1=e1.getBoundingClientRect(),r2=e2.getBoundingClientRect();
    bl+=`<line x1="${r1.left+r1.width/2}" y1="${r1.top+r1.height/2}" x2="${r2.left+r2.width/2}" y2="${r2.top+r2.height/2}" class="bk"/><circle cx="${r2.left+r2.width/2}" cy="${r2.top+r2.height/2}" r="5" class="bkd"/>`}
  if(!G||document.body.dataset.s!=='duel'||!G.stack.length||window.fxHidden||localStorage.getItem('hc-fx')==='off'){sv.innerHTML=bl;return}
  const top=G.stack[G.stack.length-1],fc=document.querySelector('#focus .si.top .card');
  const src=C(top.src)&&C(top.src).zone==='bf'&&elFor({t:'card',id:top.src});if(src&&src.classList.contains('card'))src.classList.add('srcf');
  let p='';const col=top.ctrl===0?'#ffb066':'#ff5040';
  for(const s of G.stack.slice(0,-1)){const el=document.querySelector(`#focus .si[data-sid="${s.sid}"] .card`);if(!el)continue;const a=el.getBoundingClientRect(),x1=a.left+a.width/2,y1=a.top+a.height*.5,cl=s.ctrl===0?'rgba(255,176,102,.45)':'rgba(255,80,64,.45)';
    for(const o of (s.targets||[]).filter(Boolean)){const t2=elFor(o);if(!t2)continue;const b=t2.getBoundingClientRect(),x2=b.left+b.width/2,y2=b.top+b.height/2;p+=`<path d="M${x1} ${y1} Q${(x1+x2)/2} ${Math.min(y1,y2)-40} ${x2} ${y2}" style="color:${cl};stroke:${cl};stroke-width:2"/>`}}
  if(fc){const a=fc.getBoundingClientRect();const x1=a.left+a.width/2,y1=a.top+a.height*.5;
    for(const o of (top.targets||[]).filter(Boolean)){const el=elFor(o);if(!el)continue;
      (el.classList.contains('lf')?el.closest('.av'):el).classList.add('tgd');
      const b=el.getBoundingClientRect(),x2=b.left+b.width/2,y2=b.top+b.height/2;
      const mx=(x1+x2)/2,my=Math.min(y1,y2)-60;
      p+=`<path d="M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}" style="color:${col};stroke:${col}"/><circle cx="${x2}" cy="${y2}" r="6" fill="${col}"/>`}}
  sv.innerHTML=bl+p;
}

/* ---------- action menu ---------- */
let mPt={x:innerWidth/2,y:innerHeight/2};
document.addEventListener('pointerdown',e=>{mPt={x:e.clientX,y:e.clientY};if(!e.target.closest('#amenu'))hideMenu()},true);
function hideMenu(){$('amenu').classList.remove('on')}
function showMenu(title,items,pt=mPt){
  const m=$('amenu');m.innerHTML=(title?`<div class="mh">${fixTxt(String(title))}</div>`:'')+items.map((it,k)=>it.nums?`<div class="nums">${it.nums.map(n=>`<button data-n="${n}">${n}</button>`).join('')}</div>`:`<button data-k="${k}">${fixTxt(manaHTML(it[0]))}</button>`).join('');
  m.classList.add('on');const w=m.offsetWidth,h=m.offsetHeight;
  m.style.left=Math.max(8,Math.min(innerWidth-w-8,pt.x+10))+'px';m.style.top=Math.max(8,Math.min(innerHeight-h-8,pt.y-h-10))+'px';
  m.onclick=e=>{const b=e.target.closest('button');if(!b)return;hideMenu();window.zBlock=Date.now()+1200;zHide();if(b.dataset.n){const it=items.find(x=>x.nums);it.pick(+b.dataset.n)}else items[+b.dataset.k][1]()};
}
function runOpt(c,o){if(o.kind==='land')return playLand(0,c,o.face);if(o.kind==='cast')return cast(0,c,o.mode,render);activate(0,c,o.key,render)}
const isManaOpt=(c,o)=>o.mana!=null?o.mana:o.kind==='ability'&&!!abilities(c)[o.key]?.mana;
const isSacOpt=(c,o)=>o.sac!=null?o.sac:!!(abilities(c)[o.key].cost?.sac||abilities(c)[o.key].pre);
humanUse=function(c){
  if(c.ctrl===0&&canUndoMana(c)&&!G.ask){undoMana(c);return render()}
  const opts=playable(0,c);if(!opts.length)return;
  if(opts.length===1&&(c.zone==='hand'||(isManaOpt(c,opts[0])&&(G.paying||!isSacOpt(c,opts[0])))))return runOpt(c,opts[0]);
  showMenu(esc(dname(chars(c).name)),opts.map(o=>[o.label,()=>runOpt(c,o)]));
};
function countMenu(title,max,cb){const nums=[];for(let k=1;k<=Math.min(max,40);k++)nums.push(k);showMenu(title,[{nums,pick:cb}])}
function megaClick(ids){
  const cs=ids.map(C).filter(Boolean),a=G.ask&&G.ask.pi===0?G.ask:null;
  if(a){
    if(a.kind==='target'){const c=cs.find(c=>a.legal.some(o=>o.t==='card'&&o.id===c.id));if(c)answer({t:'card',id:c.id});return}
    if(a.kind==='attack'){const cand=cs.filter(c=>a.cands.includes(c.id));if(!cand.length)return;const on=cand.filter(c=>a.sel.includes(c.id)).length;
      return countMenu(`Attack with how many? (${on} now)`,cand.length,n=>{cHist(a);a.sel=a.sel.filter(id=>!cand.some(c=>c.id===id));a.sel.push(...cand.slice(0,n).map(c=>c.id));render()})}
    if(a.kind==='block'){if(a.pick){const at=cs.find(c=>G.attackers.includes(c.id)&&canBlock(C(a.pick),c));if(at){cHist(a);a.pairs[a.pick]=at.id;a.pick=null;render()}return}const c=cs.find(c=>a.cands.includes(c.id)&&!a.pairs[c.id]);if(c){a.pick=c.id;render()}return}
    return;
  }
  if(G.paying||G.prio===0){
    const und=cs.filter(c=>canUndoMana(c));if(und.length&&!G.ask){return countMenu('Untap how many?',und.length,n=>{und.slice(0,n).forEach(undoMana);render()})}
    const use=cs.filter(c=>playable(0,c).length);if(!use.length)return;
    const opts=playable(0,use[0]);
    const go=o=>{const same=use.filter(c=>playable(0,c).some(p=>p.label===o.label));
      if(!isManaOpt(use[0],o)||same.length<2)return runOpt(use[0],o);
      countMenu(`${esc(o.label)} — how many?`,same.length,n=>{for(const c of same.slice(0,n)){const p=playable(0,c).find(p=>p.label===o.label);if(p)runOpt(c,p)}render()})};
    if(opts.length===1)return go(opts[0]);
    showMenu(esc(dname(chars(use[0]).name)),opts.map(o=>[o.label,()=>go(o)]));
  }
}
document.addEventListener('click',e=>{
  if(document.body.dataset.s!=='duel'||!G||G.over)return;
  const mg=e.target.closest('.mega[data-grp]');if(!mg)return;
  e.stopImmediatePropagation();megaClick(mg.dataset.grp.split(',').map(Number));
},true);

/* ---------- drag a card from hand onto the table ---------- */
let drg=null,dragEnd=0;
document.addEventListener('pointerdown',e=>{
  if(e.button!==0||document.body.dataset.s!=='duel'||!G)return;
  const el=e.target.closest('#hand .card[data-id]');if(!el)return;
  drg={el,id:+el.dataset.id,x:e.clientX,y:e.clientY,on:false,w:el.getBoundingClientRect().width};
});
document.addEventListener('pointermove',e=>{
  if(!drg)return;
  if(!drg.on){if(Math.hypot(e.clientX-drg.x,e.clientY-drg.y)<10)return;
    const c=C(drg.id);if(!c||!playable(0,c).length||G.ask||G.mode){drg=null;return}
    drg.on=true;zHide();const d=$('drag');d.innerHTML=cardHTML(c.name,{id:c.id});d.style.width=drg.w+'px';d.classList.add('on');drg.el.classList.add('drg');document.body.classList.add('dragging')}
  const d=$('drag');d.style.left=e.clientX+'px';d.style.top=e.clientY+'px';
});
document.addEventListener('pointerup',e=>{
  if(!drg)return;const d=drg;drg=null;if(!d.on)return;
  dragEnd=Date.now();window.zBlock=dragEnd+1200;$('drag').classList.remove('on');$('drag').innerHTML='';document.body.classList.remove('dragging');d.el.classList.remove('drg');
  const h=$('hand').getBoundingClientRect(),m=$('mid').getBoundingClientRect();
  if(e.clientY<h.top-10&&e.clientX>m.left&&e.clientX<m.right){const c=C(d.id);if(c&&c.zone==='hand'){mPt={x:e.clientX,y:e.clientY};flySrc={id:c.id,x:e.clientX,y:e.clientY,w:d.w};flagCC({x:e.clientX,y:e.clientY});humanUse(c)}}
});
document.addEventListener('click',e=>{if(Date.now()-dragEnd<250&&e.target.closest('#hand')){e.stopImmediatePropagation();e.preventDefault()}},true);

/* ---------- animations: cards fly between hand, stack and table ---------- */
let menuAsk=null,inCC=false,lastCC=0,lastPt={x:0,y:0},arT=null,flySrc=null,lastTurnKey='',prevDmg={},prevLife=[null,null];
const FLYSEL='#focus .card[data-id],#combat .card[data-id],#hand .card[data-id],#bfYou .card[data-id],#bfOpp .card[data-id]';
const contOf=el=>{const c=el.closest('#hand,#bfYou,#bfOpp,#focus,#combat');return c?c.id:''};
function snap(){const m=new Map();for(const el of document.querySelectorAll(FLYSEL)){const r=el.getBoundingClientRect();if(r.width)m.set(el.dataset.id,{x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,c:contOf(el)})}return m}
function flyClone(el,r,dx,dy,s){
  const cl=el.cloneNode(true);cl.removeAttribute('data-id');cl.querySelectorAll('[data-id]').forEach(x=>x.removeAttribute('data-id'));
  const cs=getComputedStyle(el);
  Object.assign(cl.style,{position:'fixed',left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',margin:'0',zIndex:60,pointerEvents:'none',transform:'none',translate:'0px 0px',rotate:el.classList.contains('tap')?'90deg':'0deg'});
  if(el.classList.contains('tap')){const w=el.offsetWidth,h=el.offsetHeight;Object.assign(cl.style,{width:w+'px',height:h+'px',left:(r.left+r.width/2-w/2)+'px',top:(r.top+r.height/2-h/2)+'px'})}
  cl.classList.add('flying');document.body.appendChild(cl);el.style.visibility='hidden';
  const an=cl.animate([{translate:`${dx}px ${dy}px`,scale:String(s)},{translate:'0px 0px',scale:'1'}],{duration:420,easing:'cubic-bezier(.2,.8,.2,1)'});
  const done=()=>{cl.remove();el.style.visibility=''};an.onfinish=done;an.oncancel=done;setTimeout(done,700);
}
function flip(old){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return 0;
  let nf=0;const oppR=$('pOpp').getBoundingClientRect(),seen=new Set();
  for(const el of document.querySelectorAll(FLYSEL)){
    const id=el.dataset.id;if(seen.has(id))continue;seen.add(id);
    const r=el.getBoundingClientRect();if(!r.width)continue;
    const nx=r.left+r.width/2,ny=r.top+r.height/2;let o=old.get(id);
    if(!o&&flySrc&&String(flySrc.id)===id)o={x:flySrc.x,y:flySrc.y,w:flySrc.w};
    if(!o){const c=C(+id);if(c&&c.ctrl===1&&!el.closest('#hand')&&old.size)o={x:oppR.left+oppR.width/2,y:oppR.top+oppR.height/2,w:r.width*.4};else continue}
    const dx=o.x-nx,dy=o.y-ny;if(Math.abs(dx)<3&&Math.abs(dy)<3)continue;
    nf++;if(o.c!==contOf(el))flyClone(el,r,dx,dy,Math.max(.2,Math.min(3,o.w/r.width)));else el.animate([{translate:`${dx}px ${dy}px`},{translate:'0px 0px'}],{duration:300,easing:'cubic-bezier(.2,.8,.2,1)'});
  }
  flySrc=null;return nf;
}
function fxAfter(){
  for(const c of [...G.p[0].bf,...G.p[1].bf].map(C)){const p=prevDmg[c.id]||0;if((c.dmg||0)>p){const el=elFor({t:'card',id:c.id});if(el){el.classList.remove('hit');void el.offsetWidth;el.classList.add('hit')}}prevDmg[c.id]=c.dmg||0}
  G.p.forEach((p,i)=>{if(prevLife[i]!=null&&prevLife[i]!==p.life){const el=document.querySelector(`#${i?'pOpp':'pYou'} .av .lf`);if(el)el.classList.add('bump')}prevLife[i]=p.life});
  const tk=G.turn&&!G.over?G.turn+':'+G.active:'';
  if(tk&&tk!==lastTurnKey&&G.active===0){const b=$('banner');b.className='me';b.innerHTML='<span>Your Turn!</span>';void b.offsetWidth;b.classList.add('go')}
  for(const i of [0,1]){const m=$(i?'pOpp':'pYou').querySelector('.mp'),el=$(i?'poolO':'poolY'),h=m?m.innerHTML:'';if(el.dataset.h!==h){el.innerHTML=h;el.dataset.h=h}}
  lastTurnKey=tk||lastTurnKey;
}
const render0=render;
render=function(){
  if(!G||G.diag)return render0();
  const old=document.body.dataset.s==='duel'?snap():new Map();
  render0();
  if(document.body.dataset.s!=='duel')return;
  const A=G.ask;if(A&&A.pi===0&&A.kind==='choice'&&A!==menuAsk&&inCC){menuAsk=A;showMenu(A.prompt,[...A.options.map((o,k)=>[o,()=>{if(G.ask===A)answer(k)}]),...(A.cancel?[['Cancel',()=>{if(G.ask===A)answer(null)}]]:[])],lastPt)}
  document.body.classList.toggle('hascan',!!document.querySelector('#hand .card.can'));
  if(G.paying&&!G.view){const P=G.paying;if(poolCovers(P.i,P.cost,P.x,P.ex))setTimeout(()=>{if(G.paying===P)payFromPool(false)},0)}
  layoutRows();renderCombat();fxAfter();placePools();fitBf();laneAlign();placeFocus();const nFly=flip(old);
  const pr=$('prompt');pr.classList.toggle('hid',!$('ptext').innerHTML.trim()&&!$('pbtns').children.length);
  if(nFly){$('arrows').innerHTML=''}else requestAnimationFrame(drawArrows);clearTimeout(arT);arT=setTimeout(drawArrows,nFly?440:480);
};
addEventListener('resize',()=>{if(G&&document.body.dataset.s==='duel'){fitBf();drawArrows()}});

/* ---------- combat drag & drop ---------- */
let cdg=null,cdEnd=0;
document.addEventListener('pointerdown',e=>{
  if(e.button!==0||document.body.dataset.s!=='duel'||!G)return;
  const a=G.ask&&G.ask.pi===0?G.ask:null;if(!a||(a.kind!=='attack'&&a.kind!=='block'))return;
  const el=e.target.closest('#bfYou .card[data-id]');if(!el)return;
  const id=+el.dataset.id;if(!a.cands.includes(id))return;
  cdg={el,id,x:e.clientX,y:e.clientY,on:false,w:el.getBoundingClientRect().width};
});
function cdTarget(x,y){
  const a=G.ask;const els=document.elementsFromPoint(x,y);
  const inR=(el,x,y)=>{const r=el.getBoundingClientRect();return r.height>0&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom};
  if(a.kind==='attack'){if(inR($('combat'),x,y)||inR($('bfOpp'),x,y))return {k:'in'};if(els.some(e=>e.id==='bfYou'||e.closest&&e.closest('#bfYou')))return {k:'out'};return null}
  const ac=els.map(e=>e.closest&&e.closest('.card[data-id]')).find(el=>el&&G.attackers.includes(+el.dataset.id)&&!el.closest('#drag'));if(ac)return {k:'blk',at:+ac.dataset.id,el:ac};
  const mg=els.map(e=>e.closest&&e.closest('.mega[data-grp]')).find(Boolean);if(mg){const id=mg.dataset.grp.split(',').map(Number).find(id=>G.attackers.includes(id));if(id)return {k:'blk',at:id,el:mg}}
  if(els.some(e=>e.id==='bfYou'||e.closest&&e.closest('#bfYou')))return {k:'out'};return null;
}
document.addEventListener('pointermove',e=>{
  if(!cdg)return;
  if(!cdg.on){if(Math.hypot(e.clientX-cdg.x,e.clientY-cdg.y)<10)return;cdg.on=true;zHide();const d=$('drag');d.innerHTML=instHTML(C(cdg.id));d.style.width=cdg.w+'px';d.classList.add('on','cd');cdg.el.style.opacity='.25';
    if(G.ask.kind==='block')document.querySelectorAll('#bfOpp .card[data-id],#bfYou .card[data-id]').forEach(c=>{const id=+c.dataset.id;if(G.attackers.includes(id)&&canBlock(C(cdg.id),C(id)))c.classList.add('dt')});else $('combat').classList.add('drop')}
  const d=$('drag');d.style.left=e.clientX+'px';d.style.top=e.clientY+'px';
  document.querySelectorAll('.dh').forEach(c=>c.classList.remove('dh'));const t=cdTarget(e.clientX,e.clientY);if(t&&t.el&&t.el.classList.contains('dt'))t.el.classList.add('dh');
});
document.addEventListener('pointerup',e=>{
  if(!cdg)return;const g=cdg;cdg=null;if(!g.on)return;
  cdEnd=Date.now();window.zBlock=cdEnd+1200;const d=$('drag');d.classList.remove('on','cd');d.innerHTML='';g.el.style.opacity='';
  document.querySelectorAll('.dt,.dh').forEach(c=>c.classList.remove('dt','dh'));$('combat').classList.remove('drop');
  const a=G.ask;if(!a||a.pi!==0)return;const t=cdTarget(e.clientX,e.clientY);if(!t)return render();
  const r=$('drag');flySrc={id:g.id,x:e.clientX,y:e.clientY,w:g.w};
  if(a.kind==='attack'){a.sel=a.sel||[];const has=a.sel.includes(g.id);
    if(t.k==='in'&&!has){cHist(a);a.sel.push(g.id)}else if(t.k==='out'&&has){cHist(a);a.sel.splice(a.sel.indexOf(g.id),1)}}
  else{if(t.k==='blk'&&canBlock(C(g.id),C(t.at))){cHist(a);a.pairs[g.id]=t.at;a.pick=null}else if(t.k==='out'&&a.pairs[g.id]){cHist(a);delete a.pairs[g.id]}}
  render();
});
document.addEventListener('click',e=>{if(Date.now()-cdEnd<250&&e.target.closest('#bfYou,#combat')){e.stopImmediatePropagation();e.preventDefault()}},true);

document.addEventListener('dragstart',e=>{if(e.target.closest&&e.target.closest('.card'))e.preventDefault()});

document.addEventListener('click',e=>{if(e.target.closest('#bfYou .card,#hand .card,#combat .card')){lastCC=Date.now();lastPt={x:e.clientX,y:e.clientY};inCC=true;setTimeout(()=>{inCC=false},0)}},true);
function flagCC(pt){lastPt=pt;inCC=true;setTimeout(()=>{inCC=false},0)}

document.addEventListener('click',e=>{if(G&&G.ask&&G.ask.pi===0&&G.ask.kind==='target'&&e.target.closest('.card,.av,.si')){window.zBlock=Date.now()+1500;zHide()}},true);

/* clicks on a pile always act on its front card */
document.addEventListener('click',e=>{
  const p=e.target.closest('.bfr>.pile');if(!p||document.body.dataset.s!=='duel'||!G)return;
  const front=p.lastElementChild,el=e.target.closest('.card[data-id]');if(!front||!el||el===front)return;
  if(G.ask&&G.ask.pi===0&&G.ask.kind==='target')return;
  e.stopImmediatePropagation();e.preventDefault();clickCard(C(+front.dataset.id));
},true);

function fxBtn(){const off=localStorage.getItem('hc-fx')==='off';const b=$('bFx');if(b){b.classList.toggle('off',off);b.title=off?'Show the spell preview':'Hide the spell preview'}}
$('bFx').onclick=()=>{const off=localStorage.getItem('hc-fx')==='off';localStorage.setItem('hc-fx',off?'on':'off');if(off)window.fxHidden=false;fxBtn();render()};
fxBtn();
