/* ---------- multiplayer: server connection, room lobby, online draft, duel relay ---------- */
const NET={ws:null,token:localStorage.getItem('hc-token')||'',room:null,err:'',info:'',match:null,pending:[],up:false,chal:[],pool:null,picked:false,
  url(){const q=new URLSearchParams(location.search).get('server');if(q)return q;if(/^https?:/.test(location.protocol))return (location.protocol==='https:'?'wss://':'ws://')+location.host;return localStorage.getItem('hc-server')||''},
  name(){return localStorage.getItem('hc-name')||'Player'},
  connect(){
    const u=this.url();if(!u){this.err='Enter the server address.';return renderMp()}
    if(this.ws&&this.ws.readyState<2)return;
    let ws;try{ws=new WebSocket(u)}catch(e){this.err='Could not reach the server.';return renderMp()}
    this.ws=ws;
    ws.onopen=()=>{this.up=true;this.err='';ws.send(JSON.stringify({t:'hello',token:this.token,name:this.name()}));for(const m of this.pending.splice(0))ws.send(JSON.stringify(m));renderMp()};
    ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}onNet(m)};
    ws.onclose=e=>{this.up=false;this.ws=null;if(this.replaced)return;if(e&&e.code===4000){this.replaced=true;this.err='This game is open in another tab.';this.room=null;if(document.body.dataset.s==='mp')renderMp();return}if(document.body.dataset.s==='mp')renderMp();if(this.room)setTimeout(()=>{if(!this.replaced)this.connect()},1500)};
    ws.onerror=()=>{this.err='Could not reach the server.';};
  },
  send(m){if(this.ws&&this.ws.readyState===1)this.ws.send(JSON.stringify(m));else{this.pending.push(m);this.connect()}},
  relay(d){this.send({t:'relay',d})},
  act(a){this.relay({op:'act',a})},
};
const MP={me:null};

/* ---------- incoming ---------- */
function onNet(m){
  switch(m.t){
    case 'welcome':NET.token=m.token;localStorage.setItem('hc-token',m.token);break;
    case 'rooms':NET.rooms=m.rooms;if(document.body.dataset.s==='mp'&&(!NET.room||NET.room.stage==='lobby'))renderMp();break;
    case 'state':{const was=NET.room&&NET.room.stage;NET.room=m;
      if(NET.match&&!NET.match.over&&m.seats[m.you]&&m.seats[m.you].status!=='match'&&Date.now()-(NET.match.t0||0)>3000)mpMatchEnd({winner:null,you:m.you,gone:true});localStorage.setItem('hc-inroom','1');if(!was&&document.body.dataset.s==='menu'){if(m.stage==='draft'){D={mp:true}}show(m.stage==='draft'?'mp':'mp')}
      if(m.stage==='draft'&&document.body.dataset.s!=='draft'&&D&&D.mp&&D.seats)show('draft');
      if(document.body.dataset.s==='draft'&&D&&D.mp)mpDraftSeats();
      if(document.body.dataset.s==='mp')renderMp();break}
    case 'err':NET.err=m.msg;NET.info='';if(document.body.dataset.s==='mp')renderMp();else modal('Multiplayer',m.msg,[['OK',()=>{}]]);break;
    case 'info':NET.info=m.msg;NET.err='';if(document.body.dataset.s==='mp')renderMp();break;
    case 'kicked':case 'left':NET.room=null;NET.match=null;D=null;localStorage.removeItem('hc-inroom');if(m.t==='kicked')NET.info='The host removed you from the room.';show('mp');break;
    case 'pool':NET.pool=m.pool.slice();break;
    case 'pack':mpPack(m);break;
    case 'picked':if(D&&D.mp){D.waiting=true;renderDraft()}break;
    case 'got':mpGot(m);break;
    case 'draftDone':mpDraftDone(m);break;
    case 'challenged':NET.chal.push(m);mpChallengePrompt();break;
    case 'match':mpMatch(m);break;
    case 'matchEnd':mpMatchEnd(m);break;
    case 'relay':onRelay(m.d);break;
  }
}

/* ---------- lobby screen ---------- */
function roomListHTML(curCode){const L=NET.rooms||[];return `<div class="rl">${L.map(r=>{const mine=curCode&&r.code===curCode;return `<div class="rli${mine?' you':''}"><div><b>${esc(r.name)}</b><span>${esc(r.host)} · ${r.players} player${r.players===1?'':'s'}${r.bots?` + ${r.bots} bot${r.bots>1?'s':''}`:''} · ${r.seats} seats · ${r.stage==='lobby'?'Waiting':'Drafting / playing'}</span></div><span class="lk${r.priv?'':' pub'}">${r.priv?'Private':'Open'}</span>${mine?'<span class="lk pub">You are here</span>':r.stage!=='lobby'||!r.open?'<span class="lk">'+(r.stage!=='lobby'?'In progress':'Full')+'</span>':r.priv?'<button class="btn sm" data-pj>Enter Code</button>':`<button class="btn sm pri" data-jc="${r.code}">Join</button>`}</div>`}).join('')}</div>`}
function bindRoomList(b){b.querySelectorAll('[data-jc]').forEach(x=>x.onclick=()=>{const go=()=>{NET.err='';NET.send({t:'join',code:x.dataset.jc,player:NET.name()})};if(NET.room)modal('Join Room','Leave this room and join the other one?',[['Join',go,1],['Stay',()=>{}]]);else go()});
  b.querySelectorAll('[data-pj]').forEach(x=>x.onclick=()=>{if($('mpCode'))return $('mpCode').focus();modal('Join Room','Enter the room code.',[['Join',()=>{const v=($('nkIn')&&$('nkIn').value||'').trim().toUpperCase();if(v){NET.err='';NET.send({t:'join',code:v,player:NET.name()})}},1],['Cancel',()=>{}]]);const i=document.createElement('input');i.className='fld nkin';i.id='nkIn';i.maxLength=4;i.style.textTransform='uppercase';i.style.letterSpacing='.3em';i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('mbtn').querySelector('button').click()}};$('mbody').appendChild(i);setTimeout(()=>i.focus(),30)})}
function renderMp(){
  const R=NET.room,b=$('mpBody');if(!b)return;
  $('mpConn').textContent=NET.up?'Connected':NET.ws?'Connecting…':'Offline';
  $('mpLeave').style.display=R?'':'none';
  const msg=`<div class="mperr">${esc(NET.err||'')}</div>${NET.info?`<div class="dgp">${esc(NET.info)}</div>`:''}`;
  if(!R){
    $('mpSub').textContent='Multiplayer';
    const needUrl=!/^https?:/.test(location.protocol)&&!new URLSearchParams(location.search).get('server');
    const L=NET.rooms||[];
    b.innerHTML=`<div class="h2">Multiplayer</div>${msg}${needUrl?`<form class="mpc" id="mpWho" style="margin-bottom:22px"><div><label class="lbl" for="mpUrl">Server</label><input class="fld" id="mpUrl" placeholder="wss://your-app.onrender.com" value="${esc(localStorage.getItem('hc-server')||'')}"></div><button class="btn">Connect</button></form>`:''}
    <div class="mpl"><div class="mpc mplr"><h3>Rooms</h3>${roomListHTML(null)}</div><div class="mplc">
      <form class="mpc" id="mpCreate"><h3>Create a room</h3>
        <div><label class="lbl" for="mpRName">Room name</label><input class="fld" id="mpRName" maxlength="40" value="${esc(NET.name())}'s Draft"></div>
        <div><label class="lbl" for="mpSeats">Seats</label><select class="fld" id="mpSeats">${[2,3,4,5,6,7,8].map(n=>`<option${n===8?' selected':''}>${n}</option>`).join('')}</select></div>
        <div><label class="lbl" for="mpTimer">Pick timer</label><select class="fld" id="mpTimer"><option value="0">Off</option><option value="30">30 s</option><option value="45">45 s</option><option value="60" selected>60 s</option><option value="75">75 s</option></select></div>
        <label class="chk"><input type="checkbox" id="mpPriv"> Private (join by code only)</label>
        <button class="btn pri">Create Room</button></form>
      <form class="mpc" id="mpJoin"><h3>Join by code</h3><div><label class="lbl" for="mpCode">Room code</label><input class="fld" id="mpCode" maxlength="4" style="text-transform:uppercase;letter-spacing:.3em;font-size:22px" autocomplete="off"></div><button class="btn pri">Join Room</button></form></div></div>
    </div>`;
    const who=()=>{if($('mpUrl'))localStorage.setItem('hc-server',$('mpUrl').value.trim());return NET.name()};
    if($('mpWho'))$('mpWho').onsubmit=e=>{e.preventDefault();who();NET.replaced=false;NET.connect()};
    $('mpCreate').onsubmit=e=>{e.preventDefault();const n=who();NET.err='';NET.replaced=false;NET.send({t:'create',name:$('mpRName').value.trim(),seats:+$('mpSeats').value,timer:+$('mpTimer').value,priv:$('mpPriv').checked,player:n})};
    $('mpJoin').onsubmit=e=>{e.preventDefault();const n=who();NET.err='';NET.replaced=false;NET.send({t:'join',code:$('mpCode').value.trim().toUpperCase(),player:n})};
    bindRoomList(b);
    if(!NET.ws&&NET.url()&&!NET.replaced)NET.connect();
    return;
  }
  $('mpSub').textContent=`${R.name} · Room ${R.code}`;
  const me=R.you,host=R.you===R.host;
  if(R.stage==='lobby'){
    const n=R.seats.length;
    b.innerHTML=`<div class="room"><div class="mpc"><h3>Room code</h3><div class="cpy"><div class="mpcode" id="mpCodeV">${R.code}</div><button class="btn sm" id="mpCopy">Copy</button></div>
      ${host?`<div><label class="lbl" for="mpSeats2">Seats</label><select class="fld" id="mpSeats2">${[2,3,4,5,6,7,8].map(k=>`<option${k===n?' selected':''}>${k}</option>`).join('')}</select></div>
      <div><label class="lbl" for="mpTimer2">Pick timer</label><select class="fld" id="mpTimer2">${[[0,'Off'],[30,'30 s'],[45,'45 s'],[60,'60 s'],[75,'75 s']].map(([v,t])=>`<option value="${v}"${v===R.timer?' selected':''}>${t}</option>`).join('')}</select></div>
      <button class="btn pri" id="mpStart" style="height:48px;font-size:14px"${R.seats.filter(Boolean).length<2?' disabled':''}>Start Draft</button>`:`<div class="ro">Waiting for the host to start the draft.</div><div class="ro">Pick timer · ${R.timer?R.timer+' s':'Off'}</div>`}
      ${msg}</div>
      <div><div class="h2">Seats · ${R.seats.filter(Boolean).length} of ${n}</div><div class="seats">${R.seats.map((s,i)=>!s?
        `<div class="seat empty"><span class="no">Seat ${i+1}</span><span class="nm">Open</span><div class="act">${host?`<button class="btn sm" data-ab="${i}">Add Bot</button>`:''}</div></div>`:
        `<div class="seat${i===me?' you':''}"><span class="no">Seat ${i+1}${s.bot?' · Bot':i===R.host?' · Host':''}</span><span class="nm"><span class="mpdot${s.connected?' on':''}"></span>${esc(s.name)}</span><div class="act">${host&&i!==R.host?`<button class="btn sm" data-kk="${i}">${s.bot?'Remove':'Kick'}</button>`:''}</div></div>`).join('')}</div></div></div><div class="sec"><div class="h2">All Rooms</div>${roomListHTML(R.code)}</div>`;bindRoomList(b);
    $('mpCopy').onclick=()=>{const done=()=>{$('mpCopy').textContent='Copied';setTimeout(()=>{if($('mpCopy'))$('mpCopy').textContent='Copy'},1500)};try{navigator.clipboard.writeText(R.code).then(done,()=>{const r=document.createRange();r.selectNodeContents($('mpCodeV'));const s=getSelection();s.removeAllRanges();s.addRange(r);document.execCommand('copy');done()})}catch(e){}};
    if(host){$('mpSeats2').onchange=e=>NET.send({t:'seats',n:+e.target.value});$('mpTimer2').onchange=e=>NET.send({t:'timer',v:+e.target.value});$('mpStart').onclick=()=>{D={mp:true};NET.send({t:'start'})}}
    b.querySelectorAll('[data-ab]').forEach(x=>x.onclick=()=>NET.send({t:'addBot',seat:+x.dataset.ab}));
    b.querySelectorAll('[data-kk]').forEach(x=>x.onclick=()=>NET.send({t:'kick',seat:+x.dataset.kk}));
    return;
  }
  if(R.stage==='draft'){b.innerHTML=`<div class="h2">Drafting</div>${msg}<button class="btn pri" id="mpToDraft">Back to the Draft</button>`;$('mpToDraft').onclick=()=>show('draft');return}
  // deck building / play lobby
  const S=R.seats[me],ready=S&&S.deck;
  const st=s=>s.status==='match'?(s.vs!=null&&R.seats[s.vs]?`Playing ${esc(R.seats[s.vs].name)}`:'In a match'):s.status==='searching'?'Looking for a match':s.status==='ready'?'Ready':s.status==='deck'?'Building a deck':s.status;
  const order=R.seats.map((s,i)=>i).sort((a,c)=>R.seats[c].w-R.seats[a].w||(R.seats[c].gw-R.seats[c].gl)-(R.seats[a].gw-R.seats[a].gl));
  b.innerHTML=`<div class="ev"><div class="ym"><span class="lbl">You</span><div class="vs"><div>${esc(S.name)}</div><div class="sc">${S.w}–${S.l}</div><div></div></div>
    <div class="mpbar">${ready?(S.status==='searching'?`<button class="btn pri" id="mpRand">Stop Searching</button>`:`<button class="btn pri" id="mpRand"${S.status!=='ready'?' disabled':''}>Random Opponent</button>`)+`<button class="btn" id="mpDeck"${S.status==='match'?' disabled':''}>Edit Deck</button>`:`<button class="btn pri" id="mpDeck">Build Your Deck</button>`}
    ${NET.match&&!NET.match.over?`<button class="btn pri" id="mpBack">Back to the Match</button>`:''}</div>${msg}</div>
    <div><span class="lbl">Players</span><table class="mpt"><thead><tr><th>Player</th><th>Matches</th><th>Games</th><th>Status</th><th></th></tr></thead><tbody>${order.map(i=>{const s=R.seats[i];
      const can=ready&&S.status==='ready'&&i!==me&&(s.bot||(s.status==='ready'&&s.connected));
      return `<tr${i===me?' class="you"':''}><td><span class="mpdot${s.connected?' on':''}"></span>${esc(s.name)}${s.bot?' <span class="st">Bot</span>':''}</td><td>${s.w}–${s.l}</td><td>${s.gw}–${s.gl}</td><td><span class="st${s.status==='ready'?' on':s.status==='match'?' busy':''}">${st(s)}</span></td><td>${can?`<button class="btn sm" data-ch="${i}">Challenge</button>`:''}</td></tr>`}).join('')}</tbody></table></div></div>`;
  if($('mpRand'))$('mpRand').onclick=()=>NET.send({t:'random',on:S.status!=='searching'});
  if($('mpDeck'))$('mpDeck').onclick=()=>{if(cur&&cur.mp)show('deck')};
  if($('mpBack'))$('mpBack').onclick=()=>{if(NET.match)NET.match.away=false;show('duel')};
  b.querySelectorAll('[data-ch]').forEach(x=>x.onclick=()=>NET.send({t:'challenge',seat:+x.dataset.ch}));
}
$('mMp').textContent='Play';$('mMp').onclick=()=>{NET.err='';NET.replaced=false;show('mp');NET.connect();NET.send({t:'list'})};
$('mpLeave').onclick=()=>modal('Leave Room','Leave this room? Bots will take over your seat.',[['Leave',()=>{NET.send({t:'leave'});NET.room=null;D=null;if(cur&&cur.mp)cur=null;renderMp()}],['Stay',()=>{}]]);
function mpChallengePrompt(){
  const c=NET.chal[0];if(!c||document.getElementById('modal').classList.contains('on'))return;
  modal('Challenge',`${c.name} challenges you to a best-of-three match.`,[['Accept',()=>{NET.chal.shift();NET.send({t:'accept',from:c.from});setTimeout(mpChallengePrompt,50)}],['Decline',()=>{NET.chal.shift();NET.send({t:'decline',from:c.from});setTimeout(mpChallengePrompt,50)}]]);
}

/* ---------- online draft ---------- */
function mpPack(m){
  const R=NET.room;
  if(!D||!D.mp||!D.seats)D={mp:true,name:R?R.name:'Draft',seats:[{name:NET.name(),pool:NET.pool||[]}],cur:[[]],round:0,pick:0,sel:null,base:0,left:0,timer:null};
  if(NET.pool){D.seats[0].pool=NET.pool;NET.pool=null}
  if(m.round!==D.round&&D.zeta)D.zeta.up=false;
  D.cur=[m.cards];D.round=m.round;D.pick=m.pick;D.sel=null;D.waiting=!!m.picked;D.dir=m.dir;
  D.deadline=m.deadline?Date.now()+(m.deadline-m.now):0;
  mpDraftSeats();
  if(document.body.dataset.s!=='draft')show('draft');else{runTimer();renderDraft()}
}
function mpDraftSeats(){
  const R=NET.room;if(!R||!D||!D.mp)return;
  const me=R.you,n=R.seats.length,mine=D.seats[0].pool;
  D.seats=R.seats.map((_,k)=>(me+k)%n).map((i,k)=>k===0?{name:R.seats[i].name,pool:mine}:{name:R.seats[i].name,pool:{length:R.seats[i].poolN},wait:R.draft&&R.draft.waiting[i]});
  if(document.body.dataset.s==='draft')renderDraft();
}
function mpGot(m){
  if(!D||!D.mp)return;const s=D.seats[0];
  const nm=SCRIPTS[m.name]?.draftReplace||m.name;
  if(m.reveal&&D.zeta&&D.zeta.up){MP.zeta=nm;D.zeta.up=false}
  if(nm==='Glorpian Zetaglorph'&&!MP.zeta)D.zeta={round:D.round,up:true};
  s.pool.push(nm);const da=SCRIPTS[nm]&&SCRIPTS[nm].draftAdd;if(da)s.pool.push(...da);
}
function mpDraftDone(m){
  if(m.resume&&cur&&cur.mp){if(m.deck&&!cur.build.main.length){const bs={W:0,U:0,B:0,R:0,G:0,P:0};const main=[];for(const x of m.deck){const b=BASICS.find(y=>y[0]===x);if(b)bs[b[1]]++;else main.push(x)}cur.build={main,side:m.sb||[],basics:bs}}if(document.body.dataset.s==='mp')renderMp();return}
  const pool=D&&D.mp&&D.seats?D.seats[0].pool.slice():m.pool.map(n=>SCRIPTS[n]?.draftReplace||n);
  clearInterval(D&&D.timer);D=null;
  const R=NET.room;
  cur={id:'mp',mp:true,name:R?R.name:'Online Draft',stage:'deck',pool,build:{main:[],side:pool.slice(),basics:{W:0,U:0,B:0,R:0,G:0,P:0}}};
  if(m.deck){const bs={W:0,U:0,B:0,R:0,G:0,P:0};const main=[];for(const n of m.deck){const b=BASICS.find(x=>x[0]===n);if(b)bs[b[1]]++;else main.push(n)}cur.build={main,side:m.sb||[],basics:bs}}
  show(m.deck?'mp':'deck');
}
const _doPick=doPick;
doPick=function(k,reveal){if(!D||!D.mp)return _doPick(k,reveal);if(k==null||D.waiting)return;NET.send({t:'pick',k,reveal:!!reveal});D.waiting=true;renderDraft()};
const _runTimer=runTimer;
runTimer=function(){if(!D||!D.mp)return _runTimer();clearInterval(D.timer);D.timer=null;D.base=D.deadline?1:0;
  const tick=()=>{D.left=Math.max(0,Math.ceil((D.deadline-Date.now())/1000));renderTimer()};if(D.deadline){tick();D.timer=setInterval(tick,500)}};
const _renderDraft=renderDraft;
renderDraft=function(){_renderDraft();if(!D||!D.mp)return;
  if(D.waiting)$('dInfo').textContent+=' · Waiting for the other drafters…';$('dPack').classList.toggle('wait',!!D.waiting);
  $('dPick').disabled=D.sel==null||D.waiting;$('dDir').textContent=D.dir===-1?'Passing right':'Passing left';
  $('dSeats').querySelectorAll('.dr').forEach((el,k)=>{const s=D.seats[k];if(s&&s.wait&&k)el.querySelector('.c').textContent=s.pool.length+' · picking'});
};
$('dPack').addEventListener('click',e=>{if(D&&D.mp&&D.waiting){e.stopImmediatePropagation()}},true);
const _kStart=$('kStart').onclick;
$('kStart').onclick=()=>{if(!cur||!cur.mp)return _kStart();const b=cur.build;
  if(cur.sbMode){const mode=cur.sbMode;cur.sbMode=null;if(mode==='host'){show('duel');return mpNextGame()}NET.relay({op:'deck',deck:deckList(b),sb:b.side.slice(),zeta:MP.zeta||null,name:NET.room.seats[NET.room.you].name,stops:{y:[...stops.y],o:[...stops.o]}});return show('duel')}NET.send({t:'deck',deck:deckList(b),sb:b.side.slice(),zeta:MP.zeta||null});show('mp')};
const _show=show;
show=function(s){const was=document.body.dataset.s;_show(s);if(NET.match&&!NET.match.over&&!NET.match.bot&&was!==s&&(was==='duel'||s==='duel')&&(s==='duel'||s==='mp'))NET.relay({op:'note',t:s==='duel'?'is back at the table.':'went to the lobby.'});if(s==='mp')renderMp();if(s==='deck'&&cur&&cur.mp)$('kStart').textContent=cur.sbMode?'Done':'Submit Deck';else if(s==='deck')$('kStart').textContent='Start Event'};

/* ---------- matches ---------- */
function mpMatch(m){
  if(NET.match&&NET.match.id===m.id){if(m.host&&G&&G.opts&&G.opts.mp&&!G.over)snapNow();else if(!m.host)NET.relay({op:'needSnap'});return}
  const saved=(()=>{try{const x=JSON.parse(localStorage.getItem('hc-match')||'null');return x&&x.id===m.id?x:null}catch(e){return null}})();
  NET.match={t0:Date.now(),id:m.id,host:m.host,bot:!!m.bot,oppSeat:m.oppSeat,oppName:m.oppName,wins:saved?saved.wins:[0,0],game:saved?saved.game-1:0,resumed:!!saved,over:false,oppPool:m.oppPool};NET.info='';
  const R=NET.room,me=R.seats[R.you];
  if(m.bot){const b=autoBuild(m.oppPool);NET.match.opp={deck:deckList(b),sb:m.oppPool.filter(n=>!b.main.includes(n)),name:m.oppName};return mpNextGame()}
  if(m.host){NET.match.waitDeck=true;modal('Match',`Starting your match against ${m.oppName}…`,[['OK',()=>{}]]);if(m.resume)NET.relay({op:'needDeck'})}
  else{const b=cur.build;NET.relay({op:'deck',deck:deckList(b),sb:b.side.slice(),zeta:MP.zeta||null,name:me.name,flow:localStorage.getItem('hc-flow')||'arena',stops:{y:[...stops.y],o:[...stops.o]}});modal('Match',`Starting your match against ${m.oppName}…`,[['OK',()=>{}]])}
}
function mpNextGame(){
  const M=NET.match,R=NET.room,me=R.seats[R.you],b=cur.build;M.game++;try{localStorage.setItem('hc-match',JSON.stringify({id:M.id,wins:M.wins,game:M.game}))}catch(e){}
  $('modal').classList.remove('on');
  if(!M.bot)NET.relay({op:'newGame'});
  const restarted=!!M.resumed;M.resumed=false;
  newGame({me:me.name,opp:M.oppName,deck:deckList(b),sb:b.side.slice(),oppDeck:M.opp.deck,oppSb:M.opp.sb,zeta:MP.zeta||null,oppZeta:M.opp.zeta||null,remote:!M.bot,mp:true,game:M.game,
    gid:Math.random().toString(36).slice(2),lostPrev:M.game>1&&M.lastLoser!=null?[M.lastLoser===0,M.lastLoser===1]:null,label:`${R.name} · Vs. ${M.oppName}`});
  if(!M.bot&&M.opp.stops)G.p[1].stops=M.opp.stops;if(!M.bot&&M.opp.flow)G.p[1].flow=M.opp.flow;
  if(restarted){log('<i>You reconnected; this game restarted. The match score is kept.</i>');NET.relay({op:'restarted'})}
  snapNow();
}
function mpMatchEnd(m){
  const wasLive=NET.match&&!NET.match.over&&document.body.dataset.s==='duel';try{localStorage.removeItem('hc-match')}catch(e){}
  if(NET.match)NET.match.over=true;
  if(G&&(G.view||G.opts&&G.opts.mp)){G.over=true}
  NET.match=null;
  if(wasLive&&!$('modal').classList.contains('on')){modal('Match Over',m.winner===m.you?'Your opponent left the match. You win.':'The match has ended.',[['Back to Lobby',()=>show('mp'),1]]);return}
  if(document.body.dataset.s==='duel'&&!$('modal').classList.contains('on'))show('mp');else if(document.body.dataset.s!=='duel')renderMp();
}
const _end=end;
end=function(msg,w){
  if(!G||!G.opts||!G.opts.mp||G.diag)return _end(msg,w);
  if(G.over)return true;
  G.over=true;G.prio=null;G.dec=null;G.mode=null;G.ask=null;G.paying=null;G.winner=w;clearTimeout(botT);log(msg);render();
  const M=NET.match;if(!M)return true;
  if(w===0||w===1){M.wins[w]++;M.lastLoser=1-w}
  const done=M.wins[0]>=2||M.wins[1]>=2,sc=`${M.wins[0]}–${M.wins[1]}`;
  NET.relay({op:'gameOver',w:w==null?null:1-w,score:[M.wins[1],M.wins[0]],done});snapNow();
  const R=NET.room;
  if(done){const win=M.wins[0]>M.wins[1]?R.you:M.oppSeat;NET.send({t:'result',id:M.id,winner:win,score:[M.wins[0],M.wins[1]]});M.over=true;
    modal('Match Over',`${msg}\n${M.wins[0]>M.wins[1]?'You win the match':'You lose the match'} ${sc}.`,[['Back to Lobby',()=>show('mp'),1]])}
  else modal('Game Over',`${msg}\nMatch score ${sc}.`,[['Next Game',()=>mpNextGame(),1],['Sideboard',()=>{cur.sbMode='host';show('deck')}]]);
  return true;
};
const _con=$('bCon').onclick;
$('bCon').onclick=()=>{if(G&&G.view){if(!G.over)modal('Concede','Concede this game?',[['Concede',()=>NET.act({a:'concede'})],['Cancel',()=>{}]]);return}_con()};

/* ---------- host: stream the game to the guest ---------- */
const SWAPK=new Set(['_clk','ctrl','owner','pi','prio','active','dec','first','monarch','winner','timeStop','initiative']);
function swapIdx(v){return v===0?1:v===1?0:v}
function swapDeep(o){
  if(Array.isArray(o))return o.map(swapDeep);
  if(!o||typeof o!=='object')return o;
  const r={};for(const k in o){const v=o[k];if(typeof v==='function')continue;
    if(SWAPK.has(k)&&(v===0||v===1))r[k]=swapIdx(v);
    else if(k==='p'&&o.t==='player')r[k]=swapIdx(v);
    else r[k]=swapDeep(v)}
  return r;
}
let snapT=null,snapLast=0;
function snapNow(){clearTimeout(snapT);snapT=null;sendSnap()}
function queueSnap(){if(snapT)return;const d=Math.max(0,90-(Date.now()-snapLast));snapT=setTimeout(()=>{snapT=null;sendSnap()},d)}
function sendSnap(){
  if(!G||!G.opts||!G.opts.remote||G.view||!NET.match)return;snapLast=Date.now();
  const me=1,cards={};
  const fd=c=>c.ctrl!==me&&c.owner!==me&&((c.zone==='bf'&&(c.faceDown||/^Face-down/.test(c.became||'')))||(c.zone==='ex'&&c.faceDownEx));
  const askIds=new Set(G.ask&&G.ask.pi===me?[...(G.ask.cards||[]),...((G.ask.legal||[]).filter(o=>o.t==='card').map(o=>o.id))]:[]);
  const vis=c=>askIds.has(c.id)||(c.zone!=='lib'&&!(c.zone==='sb'&&c.owner!==me)&&!(c.zone==='hand'&&c.owner!==me&&!c.questRevealed&&!c.revealed)&&!(c.zone==='ex'&&c.faceDownEx&&c.owner!==me));
  for(const c of Object.values(G.cards)){
    if(!vis(c)){cards[c.id]={id:c.id,zone:c.zone,owner:c.owner,ctrl:c.ctrl,name:'',hidden:1};continue}
    if(fd(c)){let ch;try{ch=chars(c)}catch(e){ch={types:['Creature'],sub:[],kw:[],cols:[],p:2,tg:2}}cards[c.id]={id:c.id,zone:c.zone,owner:c.owner,ctrl:c.ctrl,name:'',became:'Face-down 2/2',faceDown:1,tapped:c.tapped,att:c.att,blk:c.blk,dmg:c.dmg,cnt:c.cnt,sick:c.sick,mods:[],_ch:{...ch,name:'Face-down 2/2',kw:[...(ch.kw||[])]}};continue}
    let ch;try{ch=chars(c)}catch(e){ch=null}
    const o={};for(const k in c){const v=c[k];if(typeof v!=='function'&&k!=='base'&&k!=='yoinked'&&!(c.owner!==me&&c.ctrl!==me&&/^(agenda|secret|named|noteName)$/.test(k)))o[k]=v}
    if(ch)o._ch={...ch,kw:[...(ch.kw||[])],sub:ch.sub,types:ch.types,cols:ch.cols};
    if(c.ctrl===me||c.owner===me){try{o._pl=(G.prio===me||G.paying&&G.paying.i===me||G.ask&&G.ask.pi===me)?playable(me,c).map(p=>({label:p.label,kind:p.kind,key:p.key,mode:p.mode,face:p.face,mana:p.kind==='ability'&&!!abilities(c)[p.key]?.mana,sac:p.kind==='ability'&&!!(abilities(c)[p.key]?.cost?.sac||abilities(c)[p.key]?.pre)})):[]}catch(e){o._pl=[]}
      try{o._cu=canUndoMana(c)}catch(e){}}
    cards[c.id]=o;
  }
  const opq=new Map(),hid=[];for(const id in cards)if(cards[id].hidden)hid.push(+id);shuffle(hid).forEach((id,k)=>opq.set(id,'x'+k));
  for(const [id,o] of opq){const c=cards[id];delete cards[id];cards[o]={id:o,zone:c.zone,owner:c.owner,ctrl:c.ctrl,name:'',hidden:1}}
  const mapIds=a=>a.map(id=>opq.get(id)||id);
  const P=G.p.map((p,pi)=>{const o={};for(const k in p){const v=p[k];if(typeof v!=='function')o[k]=v}o.lib=mapIds(p.lib);o.hand=pi===me?p.hand.slice():shuffle(mapIds(p.hand));o.sb=pi===me?p.sb:mapIds(p.sb);return o});
  const ask=G.ask&&G.ask.pi===me?G.ask:null;
  let cbk=null;if(ask&&ask.kind==='block'){cbk={};for(const b of ask.cands){cbk[b]=G.attackers.filter(a=>{try{return canBlock(C(b),C(a))}catch(e){return false}})}}
  const base={turn:G.turn,active:G.active,step:G.step,prio:G.prio,dec:null,mode:null,over:G.over,winner:G.winner,first:G.first,stack:G.stack,attackers:G.attackers,monarch:G.monarch,
    ask:ask&&{...ask,cb:undefined,ai:undefined},paying:G.paying&&G.paying.i===me?{i:G.paying.i,cost:G.paying.cost,x:G.paying.x}:null,autoP:G.prio===me&&G.autoP,
    _ha:G.prio===me&&!G.ask&&!G.paying?(()=>{try{return hasActions(me)}catch(e){return false}})():false,_cbk:cbk,_wait:G.mode||G.dec===0?'opp':null,opts:{label:G.opts.label,game:G.opts.game,mp:true,gid:G.opts.gid},extra:G.extra,turnFlags:G.turnFlags,_clk:G.ask?G.ask.pi:G.dec!=null?G.dec:G.prio,gid:G.opts.gid};
  const s=swapDeep(base);s.p=[P[1],P[0]].map(swapDeep);s.cards={};for(const id in cards)s.cards[id]=swapDeep(cards[id]);
  if(s._cbk)s._cbk=base._cbk;
  if(s.paying)s.paying.i=0;
  NET.relay({op:'snap',s,uid});
}
const _logNet=log;
logP=function(i,m){if(G&&G.opts&&G.opts.remote&&!G.view&&NET.match){if(i===1)return NET.relay({op:'log',h:String(m)});return _logNet(m)}log(m)};
log=function(html){_logNet(html);if(G&&G.opts&&G.opts.remote&&!G.view&&NET.match)NET.relay({op:'log',h:String(html)})};
const _renderNet=render;
render=function(){_renderNet();if(G&&G.opts&&G.opts.remote&&!G.view)queueSnap()};

/* ---------- relay messages ---------- */
function onRelay(d){
  if(!d)return;const M=NET.match;
  switch(d.op){
    case 'deck':if(M&&M.host){M.opp={deck:d.deck,sb:d.sb,zeta:d.zeta,name:d.name,stops:d.stops,flow:d.flow};M.waitDeck=false;if(G&&G.opts&&G.opts.mp&&M.game){if(!G.over)snapNow()}else mpNextGame()}break;
    case 'needSnap':if(M&&M.host)snapNow();break;
    case 'note':if(M)_logNet(`<span class="n">${esc(M.oppName)}</span> ${esc(String(d.t).slice(0,80))}`);break;
    case 'flow':if(M&&M.host&&G&&G.p&&G.p[1]&&G.opts&&G.opts.remote){G.p[1].flow=d.v;if(M.opp)M.opp.flow=d.v;if(G.prio===1&&!G.ask&&!G.paying&&!G.stack.length&&d.v==='arena')give(1)}break;
    case 'stops':if(M&&M.host&&M.opp){M.opp.stops=d.stops;if(G&&G.p&&G.p[1]&&G.opts&&G.opts.remote)G.p[1].stops=d.stops}break;
    case 'chat':if(G&&!G.view&&M)_logNet(`<span class="n">${esc(M.oppName)}</span>: ${esc(String(d.t).slice(0,300))}`);break;
    case 'newGame':if(G&&G.view||!G||!G.opts||!G.opts.mp){$('log').innerHTML=''}break;
    case 'restarted':_logNet('<i>The host reconnected; this game restarted. The match score is kept.</i>');break;
    case 'needDeck':if(M&&!M.host){const b=cur.build;NET.relay({op:'deck',deck:deckList(b),sb:b.side.slice(),zeta:MP.zeta||null,name:NET.room.seats[NET.room.you].name,stops:{y:[...stops.y],o:[...stops.o]}})}break;
    case 'peerBack':if(M&&M.host)snapNow();if(M&&document.body.dataset.s==='duel')_logNet(`<span class="n">${esc(M.oppName)}</span> reconnected.`);break;
    case 'peerGone':if(document.body.dataset.s==='duel')log(`<span class="n">${esc(M?M.oppName:'Your opponent')}</span> lost connection. Waiting for them to come back…`);break;
    case 'snap':guestSnap(d.s);break;
    case 'log':if(!G||G.view||!G.opts||!G.opts.mp)_logNet(d.h);break;
    case 'gameOver':if(G&&G.view){const won=d.w===0;modal(d.done?'Match Over':'Game Over',`${won?'You won the game.':d.w==null?'The game is a draw.':'You lost the game.'}\n${d.done?(d.score[0]>d.score[1]?'You win the match':'You lose the match')+' ':'Match score '}${d.score[0]}–${d.score[1]}.`,d.done?[['Back to Lobby',()=>show('mp'),1]]:[['OK',()=>{},1],['Sideboard',()=>{cur.sbMode='guest';NET.relay({op:'note',t:'is sideboarding.'});show('deck')}],['Leave Match',()=>{NET.send({t:'abort'});show('mp')}]])}break;
    case 'act':if(M&&M.host)hostAct(d.a);break;
    case 'ab':if(G&&G.view&&G.ask&&G.ask.kind==='block'){G.ask.pairs=d.pairs||{};G.ask.note=Object.keys(G.ask.pairs).length?'':'No good blocks found.';render()}break;
  }
}

/* ---------- guest: a view of the host's game ---------- */
function guestSnap(s){
  const keep=G&&G.view?G:null;
  for(const id in s.cards){const c=s.cards[id];if(c._ch)c._ch.kw=new Set(c._ch.kw||[])}
  if(keep&&keep.ask&&s.ask&&keep.ask.kind===s.ask.kind&&(s.ask.kind==='attack'||s.ask.kind==='block')&&keep.ask.local){s.ask.sel=keep.ask.sel;s.ask.pairs=keep.ask.pairs;s.ask.pick=keep.ask.pick;s.ask.hist=keep.ask.hist;s.ask.local=true;s.ask.note=keep.ask.note}
  if(keep&&keep.ask&&s.ask&&keep.ask.kind===s.ask.kind&&keep.ask.prompt===s.ask.prompt&&JSON.stringify(keep.ask.cards||keep.ask.legal||[])===JSON.stringify(s.ask.cards||s.ask.legal||[])&&keep.ask.sel&&!(s.ask.kind==='attack'||s.ask.kind==='block'))s.ask.sel=keep.ask.sel;
  G={...s,view:true,cards:s.cards,trig:[],delayed:[],ask:s.ask?{...s.ask,cb:()=>{}}:null};
  if(!keep||keep.gid!==s.gid){if(keep&&keep.gid!==s.gid)$('modal').classList.remove('on');$('tinfo').textContent=`${NET.room?NET.room.name:''} · Vs. ${NET.match?NET.match.oppName:''}`;$('minfo').textContent=`Game ${s.opts.game}`}
  if(document.body.dataset.s!=='duel'&&!(cur&&cur.sbMode)&&!(NET.match&&NET.match.away)){$('modal').classList.remove('on');show('duel')}
  render();
}
const VIEWF={chars,playable,hasActions,canUndoMana,canBlock,botBlock,answer,undoMana,payFromPool,cancelPay,pass};
chars=function(c){if(G&&G.view){const h=c&&c._ch;if(h)return h;return {name:c?.name||'',types:[],sub:[],super:[],kw:new Set(),cols:[],p:0,tg:0}}return VIEWF.chars.apply(this,arguments)};
playable=function(i,c){if(G&&G.view)return i===0&&c&&c._pl?c._pl:[];return VIEWF.playable.apply(this,arguments)};
hasActions=function(i){if(G&&G.view)return i===0&&!!G._ha;return VIEWF.hasActions.apply(this,arguments)};
canUndoMana=function(c){if(G&&G.view)return !!(c&&c._cu);return VIEWF.canUndoMana.apply(this,arguments)};
canBlock=function(b,a){if(G&&G.view)return !!(G._cbk&&G._cbk[b.id]&&G._cbk[b.id].includes(a.id));return VIEWF.canBlock.apply(this,arguments)};
botBlock=function(i){if(G&&G.view){NET.act({a:'autoblock'});return null}return VIEWF.botBlock.apply(this,arguments)};
answer=function(v){if(G&&G.view){const a=G.ask;if(!a)return;NET.act({a:'answer',v:swapDeep(v),kind:a.kind});G.ask=null;render();return}return VIEWF.answer.apply(this,arguments)};
undoMana=function(c){if(G&&G.view)return NET.act({a:'undo',id:c.id});return VIEWF.undoMana.apply(this,arguments)};
payFromPool=function(auto){if(G&&G.view)return NET.act({a:'pay',auto:!!auto});return VIEWF.payFromPool.apply(this,arguments)};
cancelPay=function(){if(G&&G.view)return NET.act({a:'cancelPay'});return VIEWF.cancelPay.apply(this,arguments)};
pass=function(i){if(G&&G.view)return;return VIEWF.pass.apply(this,arguments)};
const _runOpt=runOpt;
runOpt=function(c,o){if(G&&G.view)return NET.act({a:'use',id:c.id,label:o.label});return _runOpt(c,o)};
// local edits of attack/block declarations on the guest are kept across snapshots
const _cHist=cHist;
cHist=function(a){if(G&&G.view)a.local=true;return _cHist(a)};

/* ---------- host: apply the guest's actions as player 1 ---------- */
function hostAct(a){
  if(!G||G.over||G.view||!G.opts.remote)return;
  const me=1;
  try{
    switch(a.a){
      case 'ok':if(G.prio===me&&!G.ask&&!G.paying){ackTop(me);pass(me)}break;
      case 'yield':G.auto1=G.turn;if(G.prio===me&&!G.ask&&!G.paying)pass(me);break;
      case 'answer':if(G.ask&&G.ask.pi===me&&G.ask.kind===a.kind)VIEWF.answer(a.v);break;
      case 'use':{const c=C(a.id);if(!c)break;const o=VIEWF.playable(me,c).find(p=>p.label===a.label);if(!o)break;
        if(c.ctrl===me&&VIEWF.canUndoMana(c)&&!G.ask&&false)break;
        if(o.kind==='land')playLand(me,c,o.face);else if(o.kind==='cast')cast(me,c,o.mode,render);else activate(me,c,o.key,render);break}
      case 'undo':{const c=C(a.id);if(c&&c.ctrl===me&&VIEWF.canUndoMana(c)){VIEWF.undoMana(c);render()}break}
      case 'pay':if(G.paying&&G.paying.i===me)VIEWF.payFromPool(a.auto);break;
      case 'cancelPay':if(G.paying&&G.paying.i===me)VIEWF.cancelPay();break;
      case 'autoblock':if(G.ask&&G.ask.pi===me&&G.ask.kind==='block'){const pr=VIEWF.botBlock(me)||{};NET.relay({op:'ab',pairs:pr})}break;
      case 'concede':log(`${PN(me)} has conceded from the game.`);end(`${G.p[0].name} has won the game.`,0);break;
    }
  }catch(e){console.error(e)}
  render();
}

$('dPack').addEventListener('click',e=>{if(!D||!D.mp||D.waiting)return;const c=e.target.closest('.card');if(c)NET.send({t:'sel',k:+c.dataset.k})});
setInterval(()=>{if(NET.chal.length&&!$('modal').classList.contains('on'))mpChallengePrompt()},1000);
if(localStorage.getItem('hc-inroom')&&NET.token)setTimeout(()=>NET.connect(),300);

/* ---------- nickname ---------- */
function nickLabel(){const b=$('mNick');if(b)b.innerHTML=`Nickname <b>${esc(localStorage.getItem('hc-name')||'')}</b>`}
function nickDialog(first){
  const save=()=>{const v=($('nkIn')&&$('nkIn').value||'').trim().slice(0,24);if(v){localStorage.setItem('hc-name',v);if(NET.room)NET.send({t:'rename',name:v})}else if(first&&!localStorage.getItem('hc-name'))localStorage.setItem('hc-name','Player');nickLabel()};
  modal('Nickname',first?'Choose a nickname.':'Change your nickname.',first?[['Save',save,1]]:[['Save',save,1],['Cancel',()=>{}]]);
  const i=document.createElement('input');i.className='fld nkin';i.id='nkIn';i.maxLength=24;i.value=localStorage.getItem('hc-name')||'';i.autocomplete='off';
  i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();const b=$('mbtn').querySelector('button');if(b)b.click()}};
  $('mbody').appendChild(i);setTimeout(()=>i.focus(),30);
}
$('mNick').onclick=()=>nickDialog(false);
nickLabel();
if(!localStorage.getItem('hc-name'))setTimeout(()=>nickDialog(true),400);
