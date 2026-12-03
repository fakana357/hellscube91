/* Hells Cube Online — diagnostics: card smoke checks, interaction scenarios and fast bot games.
   Results go into a text report you can copy or save and send back. */
'use strict';
const DIAG={running:false,lines:[],errors:[],ctx:''};
addEventListener('error',e=>{if(DIAG.running)DIAG.errors.push({ctx:DIAG.ctx,msg:String(e.message),at:(e.error&&e.error.stack||'').split('\n').slice(0,3).join(' | ')})});
addEventListener('unhandledrejection',e=>{if(DIAG.running)DIAG.errors.push({ctx:DIAG.ctx,msg:String(e.reason),at:''})});
const dLog=t=>{DIAG.lines.push(t);$('dgOut').value=DIAG.lines.join('\n');$('dgOut').scrollTop=1e9};
const dStat=t=>{$('dgStat').textContent=t};
const tick=()=>new Promise(r=>setTimeout(r,0));

function dSetup(o={}){
  newGameState({me:'P',opp:'B',deck:o.deck||[...Array(10).fill('Island'),...Array(10).fill('Swamp')],sb:o.sb||['Gruul Linguist','Undead Servant_','Undead Servant_','Nebula'],oppDeck:o.oppDeck||Array(20).fill('Mountain'),oppSb:['Gruul Linguist'],game:1,label:'diag'});
  G.diag=true;G.paused=true;G.p[0].bot=1;G.p[1].bot=1;G.turn=3;G.active=0;G.step=3;G.prio=0;G.first=0;
  const put=(names,i,zone)=>names.map(n=>{const c=mkCard(n,i,'hand');G.p[i].hand.push(c.id);if(zone==='bf'){enterBf(c,i,{silent:true});c.sick=false}else if(zone!=='hand')move(c,zone);return c});
  put(o.lands||['Plains','Plains','Plains','Island','Island','Island','Swamp','Swamp','Swamp','Mountain','Mountain','Mountain','Forest','Forest','Forest','Nebula','Nebula','Nebula'],0,'bf');
  put(['Mountain','Mountain','Mountain'],1,'bf');
  if(!o.bare){put(['Gruul Linguist','Your Moxther'],1,'bf');put(['A+ Bee'],0,'bf');put(['Gruul Linguist'],0,'gy');put(['A+ Bee'],1,'gy');put(['Island','Krenk That Soulja Boy'],0,'hand')}
  G.trig=[];
  return put;
}
function dSettle(limit=120){
  for(let k=0;k<limit;k++){
    if(G.over)return 'game over';
    if(G.ask){const a=G.ask;const v=botAnswer(a.pi,a);answer(v);continue}
    if(checkSBA())return 'game over';
    if(G.trig.length){putTriggers(()=>{});continue}
    if(G.stack.length){G.prio=null;resolveTop(()=>{});continue}
    return 'ok';
  }
  return 'STUCK (more than '+limit+' steps)';
}
function tryOpt(c,o){
  if(o.kind==='land'){G.landsPlayed=0;playLand(0,c,o.face)}
  else if(o.kind==='cast')cast(0,c,o.mode,()=>{});
  else activate(0,c,o.key,()=>{});
}
async function runCardChecks(names){
  const res={ok:0,none:0,fail:[],stuck:[],unscr:0};
  for(const [n,name] of names.entries()){
    if(!DIAG.running)break;
    DIAG.ctx=name;
    if(n%10===0){dStat(`Card checks · ${n} of ${names.length}`);await tick()}
    if(!isScripted(name))res.unscr++;
    let tried=0;
    try{
      const put=dSetup();const [c0]=put([name],0,'hand');
      const opts=playable(0,c0);
      if(!opts.length&&!/Land/.test(defOf(name).t)){res.none++}
      for(let k=0;k<Math.max(1,opts.length);k++){
        const put2=dSetup();const [c]=put2([name],0,'hand');const o=playable(0,c)[k];if(!o)continue;tried++;
        const errs0=DIAG.errors.length;
        tryOpt(c,o);let r=dSettle();
        if(r==='ok'&&c.zone==='bf'){for(const [j,a] of abilities(c).entries()){if(canActivate(0,c,a)){G.prio=0;activate(0,c,j,()=>{});r=dSettle();if(r!=='ok')break}}}
        if(r.startsWith('STUCK'))res.stuck.push(`${name} [${o.label}]`);
        if(DIAG.errors.length>errs0)res.fail.push(`${name} [${o.label}]: ${DIAG.errors[DIAG.errors.length-1].msg}`);
      }
      // also on the battlefield directly (abilities, statics, triggers)
      const put3=dSetup();const [b]=put3([name],0,'bf');G.trig=[];
      for(const [j,a] of abilities(b).entries()){if(canActivate(0,b,a)){G.prio=0;activate(0,b,j,()=>{});const r=dSettle();if(r.startsWith('STUCK'))res.stuck.push(`${name} [bf ability ${j}]`)}}
      G.active=1;nextTurnSmoke();dSettle();
      res.ok++;
    }catch(e){res.fail.push(`${name}: ${e.message} @ ${(e.stack||'').split('\n')[1]?.trim()}`)}
  }
  return res;
}
function nextTurnSmoke(){ // run upkeep/draw/combat/end triggers of a turn cycle without timers
  for(const st of ['upkeep','draw','main1','boc','end','cleanup']){G.step=STEPS.findIndex(s=>s.id===st);emit('step',{step:st,active:G.active});dSettle(60)}
}
/* scripted interaction scenarios for the trickiest cards */
const SCEN=[
  ['Bird That Is from hand',p=>{const [b]=p(['Bird That Is'],0,'hand');activate(0,b,0,()=>{});dSettle();return b.zone==='bf'}],
  ['Emeritus counters a spell while prepared',p=>{const [e]=p(['Emeritus of the Gamma // Gamma Counterspell'],0,'bf');const [s]=p(['Abstractify'],1,'hand');p(['Plains','Plains'],1,'bf');G.prio=1;cast(1,s,castModes(s)[0],()=>{});const k=abilities(e).findIndex(a=>a.prep);G.prio=0;activate(0,e,k,()=>{});dSettle();return s.zone==='gy'}],
  ['Curve OUT counters when opponent is tapped out',p=>{const [c]=p(['Curve OUT'],0,'hand');const [s]=p(['Abstractify'],1,'hand');p(['Plains','Plains'],1,'bf');for(const id of G.p[1].bf){const x=C(id);if(is(x,'Land')&&!['Plains'].includes(x.name))x.tapped=true}G.prio=1;cast(1,s,castModes(s)[0],()=>{});G.prio=0;activate(0,c,abilities(c).findIndex(a=>a.cycling),()=>{});dSettle();return s.zone==='gy'}],
  ['Glorp fused kills a nonpurple creature',p=>{const t=G.p[1].bf.map(C).find(c=>is(c,'Creature'));const [g]=p(["Glorp's Defeat // By Bucket of Purple Paint"],0,'hand');cast(0,g,castModes(g)[0],()=>{});dSettle();return t.zone!=='bf'}],
  ['Time Traveler prototype adds 5 red',p=>{const [t]=p(['Time Traveler of Gix'],0,'hand');cast(0,t,castModes(t)[1],()=>{});dSettle();return G.p[0].pool.R===5}],
  ['Omnath keeps mana between steps',p=>{const [o]=p(['Omnath, Locus of Eternity'],0,'hand');cast(0,o,castModes(o)[0],()=>{});dSettle();emptyPools();return poolCount(0)>=6}],
  ['Honestyface limits draws to one',p=>{p(['Honestyface'],0,'bf');G.p[0].drawn=0;const h=G.p[0].hand.length;draw(0,3);return G.p[0].hand.length===h+1}],
  ['Skullclamp Husk germ dies and draws two',p=>{const [k]=p(['Skullclamp Husk'],0,'hand');const h=G.p[0].hand.length;cast(0,k,castModes(k)[0],()=>{});dSettle();return G.p[0].hand.length===h+1}],
  ['Leadtwist casts from graveyard and returns',p=>{const [l]=p(['Leadtwist Chrononaut // put lead in ur breakfast'],0,'gy');activate(0,l,abilities(l).findIndex(a=>a.prep),()=>{});dSettle();return l.zone==='bf'}],
  ['Archmagus overloads Abstractify',p=>{const [a]=p(['THE GREAT ARCHMAGUS // OVERWHELMING POWER'],0,'bf');const [ab]=p(['Abstractify'],0,'hand');cast(0,ab,castModes(ab)[0],()=>{});G.prio=0;activate(0,a,abilities(a).findIndex(x=>x.prep),()=>{});dSettle();return perms().filter(c=>!is(c,'Emblem')).length===0}],
  ['Wrath of Thassa turns creatures into Islands',p=>{const [w]=p(['Wrath of Thassa'],0,'hand');cast(0,w,castModes(w)[0],()=>{});dSettle();return perms().every(c=>!is(c,'Creature'))}],
  ['Fear of Paparazzi suspected offspring',p=>{p(['Fear of Paparazzi'],0,'bf');const [c]=p(['Gruul Linguist'],0,'hand');cast(0,c,castModes(c).find(m=>/\+so/.test(m.key)),()=>{});dSettle();return G.p[0].bf.map(C).some(x=>x.token&&hasKw(x,'menace'))}],
  ['Chekhov’s Gun agenda enters with the named creature',p=>{const [g]=p(["Chekhov's Gun <HC9>"],0,'hand');sc(g).gameStart(g,()=>{});const name=g.agenda;const [c]=p([CUBE.list.find(n=>defOf(n).faces[0].n===name)||'Gruul Linguist'],0,'hand');cast(0,c,castModes(c)[0],()=>{});dSettle();return g.zone==='bf'||!name}],
  ['Emeritus of Emeriti copies itself',p=>{const [e]=p(['Emeritus of Emeriti // Emeritus of Emeriti'],0,'bf');activate(0,e,abilities(e).findIndex(a=>a.prep),()=>{});dSettle();return G.p[0].bf.map(C).some(x=>x.token&&x.prepared)}],
  ['Minecraft rotates after tapping',p=>{const [m]=p(['Minecraft (W) // Minecraft (U) // Minecraft (P) // Minecraft (B) // Minecraft (R) // Minecraft (G)'],0,'bf');const f=m.face;activate(0,m,abilities(m).findIndex(a=>a.mana),()=>{});dSettle();return m.face!==f}],
  ['Grapeshot Catapult storms off earlier spells',p=>{const [g]=p(['Actual Grapeshot Catapult'],0,'bf');g.sick=false;G.spellsTurn=2;const l=G.p[1].life;activate(0,g,0,()=>{});dSettle();return G.p[1].life<=l-2||G.p[1].bf.map(C).filter(c=>is(c,'Creature')).length===0}],
  ['Pseudoscience makes spells free',p=>{p(['Pseudoscience'],0,'bf');const [w]=p(['Wrath of Thassa'],0,'hand');for(const id of G.p[0].bf)C(id).tapped=true;cast(0,w,castModes(w)[0],()=>{});dSettle();return w.zone!=='hand'}],
  ['Elesh  orn: +0/+2 and flying for you, -0/-2 for them',p=>{const [m]=p(['Gruul Linguist'],0,'bf');const t=G.p[1].bf.map(C).find(c=>is(c,'Creature'));const a=chars(m).tg,b=chars(t).tg;p(['Elesh  orn'],0,'bf');checkSBA();return chars(m).tg===a+2&&hasKw(m,'flying')&&(t.zone!=='bf'||chars(t).tg===b-2)}],
  ['Mana Grain counters and makes Food',p=>{const [m]=p(['Mana Grain'],0,'hand');const [s]=p(['Abstractify'],1,'hand');p(['Plains','Plains'],1,'bf');G.prio=1;cast(1,s,castModes(s)[0],()=>{});G.prio=0;cast(0,m,castModes(m)[0],()=>{});dSettle();return s.zone==='gy'&&G.p[0].bf.map(C).filter(c=>c.name==='Food Token_').length===2}],
  ['Pump // Dump fused',p=>{const [m]=p(['Gruul Linguist'],0,'bf');const [d]=p(['Pump // Dump'],0,'hand');cast(0,d,castModes(d).find(x=>x.key==='fuse'),()=>{});dSettle();return (m.cnt['+1/+1']||0)===2}],
  ['Undead Servant counts Servants in graveyard',p=>{p(['Undead Servant_','Undead Servant_'],0,'gy');const [u]=p(['Undead Servant_'],0,'hand');cast(0,u,castModes(u)[0],()=>{});dSettle();return G.p[0].bf.map(C).filter(c=>c.name==='Zombie Token_').length===2}],
  ['Piru dies and hits both players for 7',p=>{const [r]=p(['Piru Wanted the Game to End Yesterday'],0,'bf');const a=G.p[0].life,b=G.p[1].life;destroy(r);dSettle();return G.p[0].life===a-7&&G.p[1].life===b-7}],
  ['Yawgmoth’s Hot Tub burns the graveyard at end of step',p=>{p(["Yawgmoth's Hot Tub"],0,'bf');const n=G.p[0].gy.length;const l=G.p[0].life;for(const s of perms()){const f=sc(s).stepEnd;if(f)f(s)}return G.p[0].gy.length===0&&G.p[0].life===l-n}],
  ['Mental Miscalculation counters a 3-drop (TREE(3))',p=>{const [m]=p(['Mental Miscalculation'],0,'hand');const [s]=p(['Abstractify'],1,'hand');p(['Plains','Plains','Plains'],1,'bf');G.prio=1;cast(1,s,castModes(s)[0],()=>{});G.prio=0;cast(0,m,castModes(m)[0],()=>{});dSettle();return s.zone==='gy'}],
  ['Alaran Lotus adds three shard mana',p=>{const [a]=p(['Alaran Lotus'],0,'bf');activate(0,a,abilities(a).findIndex(x=>x.mana),()=>{});dSettle();return poolCount(0)===3&&a.zone!=='bf'}],
];
async function runScenarios(){
  const out={pass:[],fail:[]};
  for(const [name,fn] of SCEN){
    DIAG.ctx='scenario: '+name;
    try{const p=dSetup();const ok=fn(p);(ok?out.pass:out.fail).push(name)}catch(e){out.fail.push(`${name}: ${e.message}`)}
    await tick();
  }
  return out;
}
/* fast bot-vs-bot games with random decks from the cube */
function runGame(n){
  return new Promise(res=>{
    const pool=shuffle(CUBE.list.filter(n=>n!=="Nebula"));const deck=()=>deckList(autoBuild(pool.splice(0,23)));
    newGameState({me:'Bot A',opp:'Bot B',deck:deck(),sb:pool.splice(0,8),oppDeck:deck(),oppSb:pool.splice(0,8),game:n,label:'diag'});
    G.diag=true;G.fast=true;G.p[0].bot=1;G.p[1].bot=1;G.first=Math.random()<.5?0:1;
    G.p.forEach((p,i)=>draw(i,7));
    const g=G,t0=Date.now();let lastSig='',same=0;
    const watch=setInterval(()=>{
      if(G!==g){clearInterval(watch);return}
      if(g.ask){const a=g.ask;try{answer(botAnswer(a.pi,a))}catch(e){DIAG.errors.push({ctx:DIAG.ctx,msg:e.message,at:''})}}
      const sig=[g.turn,g.step,g.stack.length,g.p[0].life,g.p[1].life,g.p[0].hand.length,g.p[1].hand.length].join();
      same=sig===lastSig?same+1:0;lastSig=sig;
      const done=g.over||g.turn>40||same>60||Date.now()-t0>60000;
      if(done){clearInterval(watch);g.over=true;res({turns:g.turn,winner:g.result??(g.turn>40?'turn limit':'none'),life:[g.p[0].life,g.p[1].life],stuck:same>60?`step ${STEPS[g.step]?.id}, stack ${g.stack.length}, prio ${g.prio}`:Date.now()-t0>60000&&!g.result?'time limit':null,tail:g.result?null:(g.logT||[]).slice(-14),cards:Object.values(g.cards).filter(c=>c.zone==='bf'||c.zone==='gy').length})}
    },50);
    try{startTurn(G.first)}catch(e){DIAG.errors.push({ctx:DIAG.ctx,msg:e.message,at:(e.stack||'').split('\n')[1]})}
  });
}
async function runDiagnostics(kind){
  if(DIAG.running)return;
  DIAG.running=true;DIAG.lines=[];DIAG.errors=[];
  const prevG=G;
  $('dgOut').value='';
  dLog(`Hells Cube Online diagnostics · ${new Date().toISOString()} · ${navigator.userAgent}`);
  dLog(`Cards in cube: ${new Set(CUBE.list).size} · scripted: ${[...new Set(CUBE.list)].filter(isScripted).length}`);
  try{
    if(kind==='all'||kind==='scen'){
      dStat('Interaction scenarios…');const s=await runScenarios();
      dLog(`\n== Interaction scenarios: ${s.pass.length} passed, ${s.fail.length} failed`);for(const f of s.fail)dLog('FAIL '+f);
    }
    if(kind==='all'||kind==='cards'){
      const names=[...new Set(CUBE.list)];
      const r=await runCardChecks(names);
      dLog(`\n== Card checks: ${names.length} cards · ${r.fail.length} errors · ${r.stuck.length} stuck · ${r.none} with nothing castable in the test setup · ${r.unscr} not scripted yet`);
      for(const f of r.fail)dLog('ERROR '+f);for(const f of r.stuck)dLog('STUCK '+f);
    }
    if(kind==='all'||kind==='games'){
      const n=kind==='all'?5:+$('dgN').value||10;
      dLog(`\n== Bot games: ${n}`);
      for(let k=1;k<=n&&DIAG.running;k++){DIAG.ctx='game '+k;dStat(`Bot game ${k} of ${n}…`);const e0=DIAG.errors.length;const r=await runGame(k);
        dLog(`game ${k}: ${r.turns} turns, life ${r.life.join(' / ')}, result ${r.winner}${r.stuck?' · STUCK at '+r.stuck:''}${DIAG.errors.length>e0?` · ${DIAG.errors.length-e0} errors`:''}`);if(r.tail&&r.winner!=='turn limit')for(const l of r.tail)dLog('    '+l)}
    }
  }catch(e){dLog('DIAGNOSTICS CRASHED: '+e.message+' '+(e.stack||'').split('\n')[1])}
  if(DIAG.errors.length){dLog(`\n== JavaScript errors (${DIAG.errors.length})`);const seen=new Set();for(const e of DIAG.errors){const k=e.ctx+e.msg;if(seen.has(k))continue;seen.add(k);dLog(`[${e.ctx}] ${e.msg} ${e.at||''}`)}}
  dLog('\nDone.');dStat('Finished. Copy or save the report and send it to Claude.');
  DIAG.running=false;G=prevG;
}
$('dgAll').onclick=()=>runDiagnostics('all');
$('dgCards').onclick=()=>runDiagnostics('cards');
$('dgScen').onclick=()=>runDiagnostics('scen');
$('dgGames').onclick=()=>runDiagnostics('games');
$('dgStop').onclick=()=>{DIAG.running=false;dStat('Stopping…')};
$('dgCopy').onclick=async()=>{try{await navigator.clipboard.writeText($('dgOut').value);dStat('Report copied.')}catch(e){$('dgOut').select();dStat('Select all and copy the report manually.')}};
$('dgSave').onclick=()=>{const b=new Blob([$('dgOut').value],{type:'text/plain'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='hells-cube-diagnostics.txt';a.click()};
