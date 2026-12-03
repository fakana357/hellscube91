/* Hells Cube Online — card scripts, in cube list order.
   Each entry: modes / targets / resolve (spells), abilities, triggers, charMod, restrict, costMod, grant,
   prep (prepared spell), note (shown when a card is simplified). */
'use strict';

/* card data corrections (read from the card images) */
(()=>{const F={
  'Antimatter Sable':{m:'{-2}',t:'Artifact Creature — Weird Sable'},
  'Bear Ritual':{m:'{4/Bear}'},
  'Icetill Exploder':{p:'4',tg:'2'},
  'Tendril of the Purple One':{m:'{2/P}'},
  "Glorp's Defeat // By Bucket of Purple Paint":{m:'{P} // {2/P}'},
  'Antimatter Counterspell':{m:'{AU}{U}'},
  'Fibonacci':{m:'{8/U}{5/U}{3/U}{2/U}{1/U}{1/U}{0/U}'},
  'Dogs if they were purple':{m:'{2/P}{W}'},
  'The Black Knight':{p:'2'},
  'Ranma':{m:'{1/2}'},
  'Siege Rhino from Reality Fracture':{m:'{4/P}{U}{B}{R}'},
  'Disciple of Sblorg':{m:'{P/G}'},
  'Vin Diesel Wheelman':{p:'3',tg:'3'},
  'Blightsteel Colossus Hammer':{m:'{1/13}'},
  'Mana Crypt Balanced for EDH':{t:'Artifact'},
  'Once In A Lifetime':{m:'{1}{W/R/B}'},
  'Sneep-Snorp Nephilim':{m:'{?}{?}{?}{?}'},
  "Harnessing the Unlimited Power of Mirrodin's Secret Pink Sun":{m:'{2}{Pink/G}'},
  'The Man in the Yellow Hat':{m:'{1}{U}{Yellow/R}'},
  'Deep Anal':{m:'{U/PH}{U/PH}{U/PH}'},
  'Jin-Gitaxias Helps you Scam Amazon Returns':{m:'{U/PH}{U/PH}{U/PH}'},
  'Datmember':{m:'{2}{B/PH}{B/PH}'},
  'Twisted Hamburger Helper':{m:'{3}{B}{B/PH}'},
  'Nut Shot':{m:'{R/PH}{R/PH}',c:['R']},
  'Crayon':{o:'{T}, Sacrifice Crayon: You may cast target permanent card from your sideboard, and you may spend mana as though it were mana of any color to do so. (Ignore timing restrictions.)'},
};for(const n in F)if(CUBE.cards[n])Object.assign(CUBE.cards[n],F[n])})();
const bestOpp=(L,i,f=()=>true)=>L.filter(o=>o.t==='card'&&C(o.id).ctrl!==i&&f(C(o.id))).sort((a,b)=>botValue(C(b.id))-botValue(C(a.id)))[0];
const bestOwn=(L,i,f=()=>true)=>L.filter(o=>o.t==='card'&&C(o.id).ctrl===i&&f(C(o.id))).sort((a,b)=>botValue(C(b.id))-botValue(C(a.id)))[0];
const oppSpellOnStack=i=>G.stack.length&&G.stack[G.stack.length-1].ctrl!==i;
const tg=(x,k=0)=>x.targets[k]&&x.targets[k].t==='card'?C(x.targets[k].id):null;
const curvingOut=p=>G.p[p].bf.map(C).filter(c=>is(c,'Land')).every(c=>c.tapped);
const ownCreatures=i=>G.p[i].bf.map(C).filter(c=>is(c,'Creature'));
const S=(name,def)=>{SCRIPTS[name]=def};

/* 1 · Bird That Is */
S('Bird That Is',{abilities:[{zone:'hand',label:'*I think* — {2}{U}{U}, reveal: Ponder, then put it onto the battlefield',cost:{mana:'{2}{U}{U}',reveal:true},ai:true,
  resolve(x,done){ponder(x.ctrl,()=>{if(x.card.zone==='hand')enterBf(x.card,x.ctrl);done()})}}]});

/* 2 · Leyline of the Glorp */
S('Leyline of the Glorp',{opening:true});

/* 3 · Abstractify */
S('Abstractify',{targets:[{...T.perm,ai:s=>bestOpp(s.legal,s.pi)}],
  resolve(x,done){const t=tg(x);t.mods.push({k:'types',v:['Emblem']});log(`${cname(t)} becomes an emblem.`);done()}});

/* 4 · Emeritus of the Gamma // Gamma Counterspell */
const gammaSpec={desc:'target spell or enchantment',filter:o=>(o.t==='stack'&&stackItem(o.sid)?.kind==='spell')||(o.t==='card'&&is(C(o.id),'Enchantment')),ai:s=>s.legal.find(o=>o.t==='stack'&&stackItem(o.sid).ctrl!==s.pi)||bestOpp(s.legal,s.pi)};
S('Emeritus of the Gamma // Gamma Counterspell',{entersPrepared:true,
  triggers:[{on:'targeted',self:true,text:'becomes prepared',resolve(x,done){if(x.card.zone==='bf'&&!x.card.prepared){x.card.prepared=1;log(`${cname(x.card)} becomes prepared.`)}done()}}],
  prep:{targets:[gammaSpec],aiCounter:(c,i)=>oppSpellOnStack(i),resolve(x,done){const o=x.targets[0];
    if(o.t==='stack')counter(o.sid,'Gamma Counterspell');else{const t=C(o.id);log(`${cname(t)} is cancelled.`);move(t,'gy')}done()}}});

/* 5 · Glorp's Defeat // By Bucket of Purple Paint */
const defeatSpec={desc:'target conspiracy, emblem, or nonland permanent',filter:o=>o.t==='card'&&(!is(C(o.id),'Land')||is(C(o.id),'Emblem')),ai:s=>bestOpp(s.legal,s.pi)};
const bucketSpec={desc:'target conspiracy, emblem or permanent',filter:o=>o.t==='card',ai:s=>bestOpp(s.legal,s.pi,c=>!is(c,'Land'))||bestOpp(s.legal,s.pi)};
function glorpDefeat(x,o,done){
  const t=C(o.id);
  if(!chars(t).cols.includes('P')){log(`${cname(t)} isn't purple, so Glorp's Defeat does nothing to it.`);return done()}
  const glorpPW=is(t,'Planeswalker')&&chars(t).sub.includes('Glorp');
  destroy(t);
  if(!glorpPW||!G.p[x.ctrl].sb.length)return done();
  chooseCards(x.ctrl,'Put a card from your sideboard into your hand.',[...G.p[x.ctrl].sb],1,1,null,ids=>{move(C(ids[0]),'hand');log(`${PN(x.ctrl)} puts a card from their sideboard into their hand.`);done()});
}
function bucket(o){const t=C(o.id);t.mods.push({k:'color',v:['P'],eot:true});log(`${cname(t)} becomes purple until end of turn.`)}
S("Glorp's Defeat // By Bucket of Purple Paint",{modes:c=>[
  {key:'fuse',label:'Cast both halves, fused {P}{2/P}',name:"Glorp's Defeat // By Bucket of Purple Paint",cost:'{P}{2/P}',instant:true,targets:[bucketSpec,defeatSpec],
    resolve(x,done){const [b,d]=x.targets,ok=x.legal||[true,true];if(ok[0])bucket(b);if(ok[1])return glorpDefeat(x,d,done);done()}},
  {key:'left',label:"Cast Glorp's Defeat {P}",name:"Glorp's Defeat",cost:'{P}',instant:true,targets:[defeatSpec],aiSkip:(c,i)=>!G.p[1-i].bf.map(C).some(t=>chars(t).cols.includes('P')&&!is(t,'Land')),resolve:(x,done)=>glorpDefeat(x,x.targets[0],done)},
  {key:'right',label:'Cast By Bucket of Purple Paint {2/P}',name:'By Bucket of Purple Paint',cost:'{2/P}',instant:true,targets:[bucketSpec],aiSkip:()=>true,resolve(x,done){bucket(x.targets[0]);done()}}]});

/* 6 · Time Traveler of Gix */
S('Time Traveler of Gix',{proto:{p:5,tg:0,colors:['R']},
  modes:c=>[{key:'main',label:'Cast Time Traveler of Gix {6}{B}',name:'Time Traveler of Gix',cost:'{6}{B}',perm:true},
            {key:'proto',label:'Cast prototyped {1}{R}{R} (5/0)',name:'Time Traveler of Gix (prototyped)',cost:'{1}{R}{R}',perm:true,aiSkip:()=>true}],
  triggers:[{on:'etb',self:true,text:'add mana of its color equal to its power',resolve(x,done){const l=x.data.card.lki||{p:0,cols:['B']};const col=l.cols[0]||'C',n=Math.max(0,l.p||0);addMana(x.ctrl,col,n);log(`${PN(x.ctrl)} adds ${('{'+col+'}').repeat(n)||'no mana'}.`);done()}}]});

/* 7 · Special Guest */
S('Special Guest',{resolve(x,done){
  const opts=G.p[x.ctrl].sb.filter(id=>parseType(defOf(C(id).name).faces[0].t).types.includes('Creature'));
  if(!opts.length){log('There is no creature card in the sideboard to invite.');return done()}
  chooseCards(x.ctrl,'Reveal up to one creature card from your sideboard.',opts,0,1,()=>[opts.map(C).sort((a,b)=>botValue(b)-botValue(a))[0].id],ids=>{
    if(!ids.length)return done();
    const c=C(ids[0]);c.guest=true;log(`${PN(x.ctrl)} reveals ${cname(c)} from their sideboard.`);enterBf(c,x.ctrl,{why:'as a special guest',noEtb:true});c.mods.push({k:'kw',v:'haste',eot:true});const id=c.id,i=x.ctrl;
    delayed(x.card,i,'Special Guest','step',(y,d)=>{const k=C(id);if(k.guest&&k.zone==='bf'){k.guest=false;log(`${cname(k)} retires shamefully.`);move(k,'gone');k.zone='gone'}d()},d=>d.step==='eoc');
    delayed(x.card,i,'Special Guest','step',(y,d)=>{const k=C(id);if(k.guest&&k.zone==='bf'){k.guest=false;move(k,'sb');log(`${cname(k)} is no longer on the battlefield.`)}d()},d=>d.step==='cleanup');done();
  });
}});

/* 8 · Curve OUT */
S('Curve OUT',{cyclingAiCounter:true,
  triggers:[{on:'cycle',zone:'gy',self:true,text:'counter target spell or activated ability from an opponent curving out',
    targets:[{desc:'target spell or activated ability from an opponent curving out',filter:(o,ctx)=>{if(o.t!=='stack')return false;const s=stackItem(o.sid);return s&&s.ctrl!==ctx.ctrl&&(s.kind==='spell'||s.kind==='ability')&&curvingOut(s.ctrl)}}],
    resolve(x,done){counter(x.targets[0].sid,'Curve OUT');done()}}]});

/* 9 · Mutavault Arbor — land creature with every land type */
S('Mutavault Arbor',{kws:['changeling'],charMod(s,c,ch){if(s===c)for(const t of Object.keys(LANDCOL))if(!ch.sub.includes(t))ch.sub.push(t)}});

/* 10 · Your Moxther */
S('Your Moxther',{mana:c=>c.zone==='bf'?[{tap:true,opts:['T']}]:[]});

/* 11 · Paul Blartist, Fetch Mall */
S('Paul Blartist, Fetch Mall',{
  triggers:[{on:'landDies',text:'target player loses 1 life and you gain 1 life',targets:[{...T.player,ai:s=>({t:'player',p:1-s.pi})}],resolve(x,done){lifeChange(x.targets[0].p,-1);lifeChange(x.ctrl,1);done()}}],
  abilities:[{label:'{T}, Pay 3 life, Kill Paul Blart: search for a Swamp or Nebula card',cost:{tap:true,life:3,sac:true},ai:(c,i)=>G.p[i].life>8,
    resolve(x,done){searchLibrary(x.ctrl,c=>/Swamp|Nebula/.test(defOf(c.name).faces[0].t),'bf',()=>done())}}]});

/* 12 · Sokenzan // Drownyard Temple // Stomping Ground — a different land in each zone */
S('Sokenzan, Crucible of Defiance <HC> // Drownyard Temple // Stomping Ground',{oneFace:true,
  asEnters(c,i,go){if(G.p[i].life>2)yesno(i,'Stomping Ground: pay 2 life? If you don’t, it enters tapped.',G.p[i].life>10,y=>{if(y)lifeChange(i,-2);else c.enterTapped=true;go()});else{c.enterTapped=true;go()}},
  onEnter(c){if(c.enterTapped){c.tapped=true;c.enterTapped=false}},
  abilities:[
    {zone:'hand',label:'Channel — {3}{R}, discard: create two 1/1 Spirit tokens with haste (costs {1} less per legendary creature you control)',cost:{manaFn:(c,i)=>{const n=G.p[i].bf.filter(id=>is(C(id),'Creature')&&chars(C(id)).sup.includes('Legendary')).length;return `{${Math.max(0,3-n)}}{R}`},discardSelf:true},
      resolve(x,done){createToken(x.ctrl,'Spirit Token_',2,{haste:true});done()}},
    {zone:'gy',label:'Drownyard Temple — {3}: return to the battlefield tapped',cost:{mana:'{3}'},ai:true,
      resolve(x,done){if(x.card.zone==='gy')enterBf(x.card,x.ctrl,{tapped:true});done()}}],
});

/* 13 · George, PhD // Curiosity */
S('George, PhD // Curiosity',{
  triggers:[{on:'cast',cond:(c,d)=>d.ctrl===c.ctrl&&(d.types||[]).some(t=>t==='Instant'||t==='Sorcery'),text:'George becomes prepared',resolve(x,done){if(x.card.zone==='bf'&&!x.card.prepared){x.card.prepared=1;log(`${cname(x.card)} becomes prepared.`)}done()}}],
  prep:{targets:[{desc:'target creature to enchant',filter:o=>o.t==='card'&&is(C(o.id),'Creature'),harm:false}],
    resolve(x,done){const t=tg(x);createToken(x.ctrl,'Curiousity',1,{attach:t.id});done()}}});
S('Curiousity',{triggers:[{on:'damage',cond:(c,d)=>c.attached&&d.src&&d.src.id===c.attached&&d.target.t==='player'&&d.target.p!==c.ctrl,text:'you may draw a card',
  resolve(x,done){yesno(x.ctrl,'Curiosity: draw a card?',true,y=>{if(y)draw(x.ctrl,1);done()})}}]});

/* 14 · Super Smash Bros Brawl */
S('Super Smash Bros Brawl',{triggers:[{on:'etb',cond:(c,d)=>is(C(d.card.id),'Creature'),text:'its controller draws a card (cantrip)',resolve(x,done){const p=x.data.card.ctrl??x.data.ctrl;draw(p,1);log(`${PN(p)} draws a card.`);done()}}]});

/* 15 · Reclaimed by Nature */
S('Reclaimed by Nature',{targets:[{...T.nonland,ai:s=>bestOpp(s.legal,s.pi)}],
  resolve(x,done){const t=tg(x);log(`${cname(t)} becomes {G} in ${PN(x.ctrl)}'s mana pool.`);move(t,'rev');(G.p[x.ctrl].reclaim=G.p[x.ctrl].reclaim||[]).push(t.id);addMana(x.ctrl,'G');done()}});

/* 16 · Minecraft — modal six-faced cube land */
const MC_ADJ={W:['P','R','G','U'],U:['W','G','B','P'],P:['R','W','U','B'],B:['P','U','G','R'],R:['W','P','B','G'],G:['R','B','U','W']};
const MC_FACE={W:0,U:1,P:2,B:3,R:4,G:5},MC_COL=['W','U','P','B','R','G'];
S('Minecraft (W) // Minecraft (U) // Minecraft (P) // Minecraft (B) // Minecraft (R) // Minecraft (G)',{oneFace:true,
  asEnters(c,i,go){chooseMode(i,'Minecraft enters on which face?',MC_COL.map(k=>`{${k}}`),0,k=>{c.face=k;go()})},
  mana:c=>c.zone==='bf'?[{tap:true,opts:[MC_COL[c.face||0]]}]:[],
  onTapMana(c,col){const adj=MC_ADJ[MC_COL[c.face||0]];chooseMode(c.ctrl,'Rotate Minecraft to an adjacent face.',adj.map(k=>`{${k}}`),0,k=>{c.face=MC_FACE[adj[k]];log(`${cname(c)} rotates to {${adj[k]}}.`);render()})}});

/* 17 · Colossal Dreadmaw in 2027 — trample + landcycling (engine) */
S('Colossal Dreadmaw in 2027',{});

/* 18 · Guarded Temple */
S('Guarded Temple',{
  triggers:[{on:'etb',self:true,text:'it deals 2 damage to you',resolve(x,done){dealDamage(x.card,{t:'player',p:x.ctrl},2);done()}}],
  abilities:[{label:'{T}: gains lifelink until end of turn',cost:{tap:true},resolve(x,done){x.card.mods.push({k:'kw',v:'lifelink',eot:true});log(`${cname(x.card)} gains lifelink until end of turn.`);done()}}]});

/* 19 · Badland */
S('Badland',{mana:c=>c.zone==='bf'?[{tap:true,opts:['B','R']}]:[],note:'Taps for {B} or {R} (Swamp Mountain); the {0} it adds is worth {0}.'});

/* 20 · Blue Mana Group */
S('Blue Mana Group',{resolve(x,done){createToken(x.ctrl,'Man_______',3);done()}});
S('Man_______',{abilities:[{mana:true,label:'Sacrifice this creature: add {U}',cost:{sac:true},opts:['U']}]});

/* 21 · Pissmite */
S('Pissmite <HC9>',{abilities:[{mana:true,label:'{T}: Add {R}',cost:{tap:true},opts:['R']},{mana:true,label:'{2}: Add one mana of any color',cost:{mana:'{2}'},opts:COLORS}]});

/* 22 · Green Lightning Strike */
registerDef('Lightning Beast',{...CUBE.cards['Lightning Beast'],t:'Token Creature — Beast',p:'3',tg:'1',c:['G']});
S('Green Lightning Strike',{targets:[{...T.any,ai:s=>bestOpp(s.legal,s.pi,c=>chars(c).tg<=3)||s.legal.find(o=>o.t==='player'&&o.p!==s.pi)}],
  resolve(x,done){const b=createToken(x.ctrl,'Lightning Beast',1)[0];const o=x.targets[0];
    if(o.t==='player')dealDamage(b,o,chars(b).p);else fight(b,C(o.id));
    if(b.zone==='bf'){log(`${cname(b)} dies.`);move(b,'gy')}done()}});

/* 23 · Jasper Klarita, Mox Enthusiast // Flummox */
const MOXEN=[['Mox Pearl','W'],['Mox Sapphire','U'],['Mox Jet','B'],['Mox Ruby','R'],['Mox Emerald','G']];
for(const [n,c] of MOXEN)if(!CUBE.cards[n])registerDef(n,{m:'{0}',t:'Artifact',o:`{T}: Add {${c}}.`});
S('Jasper Klarita, Mox Enthusiast // Flummox',{
  triggers:[{on:'etb',cond:(c,d)=>{const e=C(d.card.id);return e.id===c.id||(e.ctrl===c.ctrl&&!e.token&&is(e,'Artifact')&&mvOf(e)<=1)},text:'Jasper becomes prepared',resolve(x,done){if(x.card.zone==='bf'&&!x.card.prepared){x.card.prepared=1;log(`${cname(x.card)} becomes prepared.`)}done()}}],
  prep:{targets:[{...T.spell,ai:s=>s.legal.find(o=>stackItem(o.sid).ctrl!==s.pi)}],aiCounter:(c,i)=>oppSpellOnStack(i),
    resolve(x,done){const s=stackItem(x.targets[0].sid);const p=s.ctrl;counter(s.sid,'Flummox');
      chooseMode(p,'Choose an Alpha Mox to get a token copy of.',MOXEN.map(m=>m[0]),Math.random()*5|0,k=>{createToken(p,MOXEN[k][0],1);done()})}}});

/* 24 · ping Ground */
S('ping Ground',{
  onEnter(c){c.tapped=true},
  triggers:[
    {on:'etb',self:true,text:'you may pay 2 life; when you do, it deals 1 damage to any target',resolve(x,done){
      if(G.p[x.ctrl].life<=2)return done();
      yesno(x.ctrl,'ping Ground: pay 2 life to deal 1 damage to any target?',G.p[x.ctrl].life>12,y=>{if(!y)return done();lifeChange(x.ctrl,-2);
        chooseTargets(x.ctrl,[{...T.any,ai:s=>bestOpp(s.legal,s.pi,c=>chars(c).tg-c.dmg<=1)||s.legal.find(o=>o.t==='player'&&o.p!==s.pi)}],{ctrl:x.ctrl,label:'ping Ground'},t=>{if(t)dealDamage(x.card,t[0],1);done()})})}},
    {on:'damage',cond:(c,d)=>d.src&&d.src.id===c.id&&d.target.t==='player'&&d.target.p===c.ctrl,text:'untap it',resolve(x,done){if(x.card.zone==='bf'){x.card.tapped=false;log(`${cname(x.card)} untaps.`)}done()}}]});

/* 25 · You Gotta Do the Cooking by the Book! // Break It Down, Bitch! */
function cookingLeft(x){createToken(x.ctrl,'Food Token_',1);draw(x.ctrl,1)}
function breakItDown(x,done){
  chooseOwnPerms(x.ctrl,'Sacrifice up to two artifacts and/or creatures. Draw two cards for each.',c=>is(c,'Artifact')||is(c,'Creature'),0,2,()=>G.p[x.ctrl].bf.map(C).filter(c=>c.token&&(is(c,'Artifact')||is(c,'Creature'))).slice(0,2).map(c=>c.id),ids=>{
    for(const id of ids)sacrifice(C(id));if(ids.length)draw(x.ctrl,2*ids.length);done()});
}
S('You Gotta Do the Cooking by the Book! // Break It Down, Bitch!',{modes:c=>[
  {key:'fuse',label:'Cast both halves, fused {2}{G}{B}',name:'Cooking by the Book // Break It Down',cost:'{2}{G}{B}',instant:true,resolve(x,done){cookingLeft(x);breakItDown(x,done)}},
  {key:'left',label:'Cast You Gotta Do the Cooking by the Book! {G}',name:'You Gotta Do the Cooking by the Book!',cost:'{G}',instant:true,resolve(x,done){cookingLeft(x);done()}},
  {key:'right',label:'Cast Break It Down, Bitch! {2}{B}',name:'Break It Down, Bitch!',cost:'{2}{B}',instant:true,aiSkip:(c,i)=>!G.p[i].bf.some(id=>C(id).token),resolve:breakItDown}]});
S('Food Token_',{abilities:[{label:'{2}, {T}, Sacrifice: gain 3 life',cost:{mana:'{2}',tap:true,sac:true},ai:(c,i)=>G.p[i].life<10,resolve(x,done){lifeChange(x.ctrl,3);done()}}]});

/* 26 · Will Smith */
S('Will Smith',{flipOthers:true});

/* 27 · Zimone Pokes Around in Your Brain */
const PRIMES=new Set([2,3,5,7,11,13,17,19,23,29,31,37,41,43,47,53,59,61,67,71,73,79,83,89,97,101]);
S('Zimone Pokes Around in Your Brain',{targets:[{...T.opponent,ai:s=>({t:'player',p:1-s.pi})}],
  resolve(x,done){const p=x.targets[0].p,h=G.p[p].hand;log(`${PN(p)} reveals their hand: ${h.map(id=>cname(C(id))).join(', ')||'nothing'}.`);
    const ok=h.filter(id=>PRIMES.has(mvOf(C(id))));
    if(!ok.length){log('No card in it has a prime mana value.');return done()}
    chooseCards(x.ctrl,'Choose a card with a prime mana value to discard.',ok,1,1,()=>[ok.map(C).sort((a,b)=>mvOf(b)-mvOf(a))[0].id],ids=>{discard(C(ids[0]));done()})}});

/* 28 · Visit Jingzhou */
S('Visit Jingzhou',{resolve(x,done){G.extra.push({p:x.ctrl,polite:true});log(`${PN(x.ctrl)} will take a polite extra turn (no attacking).`);done()}});

/* 29 · Omnath, Locus of Eternity */
S('Omnath, Locus of Eternity',{keepMana:true,
  triggers:[{on:'etb',self:true,text:'add {W}{U}{P}{B}{R}{G}',resolve(x,done){for(const k of ['W','U','P','B','R','G'])addMana(x.ctrl,k);log(`${PN(x.ctrl)} adds {W}{U}{P}{B}{R}{G}.`);done()}}],
  charMod(s,c,ch){if(s===c&&ch.p!=null){const n=poolCount(s.ctrl);ch.p+=n;ch.tg+=n}}});

/* 30 · Undye */
S('Undye',{targets:[{desc:'target nonlegendary creature card in your graveyard',zone:'gy',filter:(o,x)=>{if(o.t!=='card')return false;const c=C(o.id);const t=parseType(defOf(c.name).faces[0].t);return c.owner===x.ctrl&&t.types.includes('Creature')&&!t.sup.includes('Legendary')},harm:false}],
  resolve(x,done){const c=tg(x);enterBf(c,x.ctrl);addCounter(c,'+1/+1');done()}});

/* 31 · Honestyface */
S('Honestyface',{oneLandPerTurn:true,restrict(s,kind,ctx){if(kind==='draw'&&G.p[ctx.pi].drawn>=1)return false;if(kind==='cast'&&ctx.card.zone!=='hand')return false}});

/* 32 · Emeritus of Two .42 LeMat Revolvers // Grapeshot */
S('Emeritus of Two .42 LeMat Revolvers // Grapeshot',{
  triggers:[{on:'cast',cond:(c,d)=>d.ctrl===c.ctrl&&G.p[c.ctrl].spells===3,text:'becomes prepared twice',resolve(x,done){if(x.card.zone==='bf'){x.card.prepared=2;log(`${cname(x.card)} becomes prepared twice.`)}done()}}],
  prep:{targets:[{...T.any,ai:s=>bestOpp(s.legal,s.pi,c=>chars(c).tg-c.dmg<=1)||s.legal.find(o=>o.t==='player'&&o.p!==s.pi)}],ai:()=>true,resolve(x,done){dealDamage(x.card,x.targets[0],1);done()}}});

/* 33 · Krenk That Soulja Boy */
S('Krenk That Soulja Boy',{resolve(x,done){createToken(x.ctrl,'Goblin Token_',2);if(x.kicked){const n=ownCreatures(x.ctrl).filter(c=>chars(c).sub.includes('Goblin')).length;log(`${PN(x.ctrl)} krenks.`);if(n)createToken(x.ctrl,'Goblin Token_',n)}done()}});

/* 34 · A+ Bee */
S('A+ Bee',{learnFromLib:true,
  gameStart(c,done){const i=c.owner;if(G.p[i].stickered)return done();G.p[i].stickered=true;const pool=Object.values(G.cards).filter(k=>k.owner===i&&['lib','hand','sb'].includes(k.zone)&&k!==c).map(k=>k.id);
    chooseCards(i,'A+ Bee: put a Lesson sticker on up to two cards you drafted.',pool,0,2,()=>[],ids=>{for(const id of ids){C(id).sticker='Lesson';log(`${cname(C(id))} gets a Lesson sticker.`)}done()})},
  triggers:[{on:'draw',cond:(c,d)=>d.pi===c.ctrl,text:'you may learn instead of drawing',resolve(x,done){const i=x.ctrl,d=C(x.data.card.id);if(!d||d.zone!=='hand')return done();
    yesno(i,`A+ Bee: learn instead of drawing ${chars(d).name}?`,false,y=>{if(!y)return done();undoDraw(i,d);learn(i,done)})}}]});

/* 35 · Shrimp Dimension Omenpath */
S('Shrimp Dimension Omenpath',{});

/* 36 · Imprisoned in the prison */
S('Imprisoned in the prison',{restrict(s,kind,ctx){if(s.attached&&ctx.card&&ctx.card.id===s.attached&&(kind==='attack'||kind==='block'||kind==='activate'))return false}});

/* 37 · Inspecting Ooze */
S('Inspecting Ooze',{
  abilities:[{label:'{G}: Exile target card from a graveyard',cost:{mana:'{G}'},targets:[{desc:'target card in a graveyard',zone:'gy',filter:o=>true}],ai:(c,i)=>G.p[1-i].gy.length>0,
    resolve(x,done){const t=tg(x);const wasC=parseType(defOf(t.name).faces[0].t).types.includes('Creature');exile(t);if(wasC&&x.card.zone==='bf'){addCounter(x.card,'+1/+1');lifeChange(x.ctrl,1)}done()}}],
  grant(s,c){if(c.ctrl!==s.ctrl||!Object.keys(c.cnt).some(k=>k!=='loyalty'&&c.cnt[k]>0))return[];
    return[{label:'{2}, remove a counter: draw a card (Inspecting Ooze)',cost:{mana:'{2}'},can:c=>Object.keys(c.cnt).some(k=>k!=='loyalty'&&c.cnt[k]>0),
      instantEffect(c,i,t,done){const k=Object.keys(c.cnt).find(k=>k!=='loyalty'&&c.cnt[k]>0);addCounter(c,k,-1);log(`${PN(i)} sacrifices a counter from ${cname(c)}.`);draw(i,1);done()}}]}});

/* 38 · Get Fucked */
S('Get Fucked',{modes:c=>[
  {key:'a',label:'Counter target spell {1}{U}{U}',name:'Get Fucked',cost:'{1}{U}{U}',instant:true,targets:[{...T.spell,ai:s=>s.legal.find(o=>stackItem(o.sid).ctrl!==s.pi)}],aiCounter:(c,i)=>oppSpellOnStack(i),resolve(x,done){counter(x.targets[0].sid,'Get Fucked');done()}},
  {key:'b',label:'Offspring target nonland permanent {1}{U}{U}',name:'Get Fucked',cost:'{1}{U}{U}',instant:true,targets:[{...T.nonland,harm:false,ai:s=>bestOwn(s.legal,s.pi)}],
    resolve(x,done){const t=tg(x);tokenCopy(x.ctrl,t,{mods:[{k:'addtypes',v:['Creature']},{k:'setpt',v:[1,1]}]});done()}}]});

/* 39 · Purple Draft Common — 6/π, Nebulacycling (engine) */
S('Purple Draft Common',{});

/* 40 · Switch */
S('Switch',{can:(c,i)=>true,
  resolve(x,done){const i=x.ctrl;const bf=ownCreatures(i).filter(c=>c.owner===i).map(c=>c.id),hand=G.p[i].hand.filter(id=>is(C(id),'Creature'));
    if(!bf.length||!hand.length){log('Switch needs a creature on the battlefield and one in hand.');return done()}
    chooseCards(i,'Return a creature you own to your hand.',bf,1,1,()=>[bf.map(C).sort((a,b)=>botValue(a)-botValue(b))[0].id],r=>{
      const back=C(r[0]);
      chooseCards(i,'Put a different creature card from your hand onto the battlefield.',hand,1,1,()=>[hand.map(C).sort((a,b)=>botValue(b)-botValue(a))[0].id],p=>{bounce(back);enterBf(C(p[0]),i);done()})})}});

/* 41 · Creating a F.A.T.A.L. Character */
const roll10d100=()=>{let s=0;for(let k=0;k<10;k++)s+=1+(Math.random()*100|0);return s-1};
function fatalChapter(c,done){
  addCounter(c,'lore');const n=c.cnt.lore;log(`${cname(c)} gets lore counter ${n}.`);
  if(n===1){const v=roll10d100();c.base={...(c.base||{}),tg:v};log(`Body Part Proportion: base toughness becomes ${v}.`)}
  if(n===2){const v=roll10d100();c.base={...(c.base||{}),p:v};log(`Strength: base power becomes ${v}.`)}
  if(n===3){log(`Anal Circumference Potential: ${roll10d100()}. (No rules effect.)`)}
  if(n>=4){log('…I don’t want to play this game anymore.');sacrifice(c)}
  done();
}
S('Creating a F.A.T.A.L. Character',{
  triggers:[{on:'etb',self:true,text:'add a lore counter',resolve:(x,done)=>fatalChapter(x.card,done)},
    {on:'step',cond:(c,d)=>d.step==='main1'&&d.active===c.ctrl,text:'add a lore counter',resolve:(x,done)=>x.card.zone==='bf'?fatalChapter(x.card,done):done()}]});

/* 42 · Skullclamp Husk */
S('Skullclamp Husk',{
  triggers:[{on:'etb',self:true,text:'living weapon',resolve(x,done){const g=createToken(x.ctrl,'Phyrexian Germ Token_',1)[0];if(x.card.zone==='bf')x.card.attached=g.id;log(`${cname(x.card)} is attached to the Germ.`);done()}},
    {on:'dies',cond:(c,d)=>c.attached===d.card.id,text:'draw two cards',resolve(x,done){draw(x.ctrl,2);done()}}],
  charMod(s,c,ch){if(s.attached===c.id&&ch.p!=null){ch.p+=1;ch.tg-=1}}});

/* 43 · Leadtwist Chrononaut // put lead in ur breakfast */
S('Leadtwist Chrononaut // put lead in ur breakfast',{gyPrepared:true,prepZone:'gy',keepPrepared:true,
  prep:{ai:(c,i)=>true,resolve(x,done){lifeChange(x.opp,-1,'they remember losing it');done()}},
  triggers:[{on:'cast',zone:'gy',cond:(c,d)=>d.card.id===c.id&&d.prep,text:'return this card to the battlefield tapped',resolve(x,done){if(x.card.zone==='gy')enterBf(x.card,x.ctrl,{tapped:true});done()}}]});

/* 44 · Replace Your Heart With a Baked Potato */
S('Replace Your Heart With a Baked Potato',{
  triggers:[{on:'etb',self:true,text:'enchanted player gets 3 time counters',resolve(x,done){const p=x.card.attachedP;if(p!=null){G.p[p].cnt.time=(G.p[p].cnt.time||0)+3;log(`${PN(p)} gets vanishing 3.`)}done()}},
    {on:'step',cond:(c,d)=>d.step==='upkeep'&&c.attachedP===d.active,text:'remove a time counter',resolve(x,done){const p=x.card.attachedP,P=G.p[p];if(P.cnt.time>0){P.cnt.time--;log(`${PN(p)} has ${P.cnt.time} time counter${P.cnt.time===1?'':'s'} left.`);if(!P.cnt.time){log(`${PN(p)} vanishes.`);P.lost=true}}done()}}]});

/* 45 · Emeritus of Emeriti // Emeritus of Emeriti */
S('Emeritus of Emeriti // Emeritus of Emeriti',{entersPrepared:true,cantBlock:true,oneFace:true,modes:c=>[{key:'main',label:'Cast Emeritus of Emeriti {W}',cost:'{W}',perm:true}],
  prep:{ai:()=>true}});
S('Emeritus of Emeriti // Emeritus of Emeriti_',{entersPrepared:true,cantBlock:true,oneFace:true,prep:{ai:()=>true}});

/* 46 · Devoted Channeler */
S('Devoted Channeler',{
  abilities:[{mana:true,label:'{T}: Add {G} (creature spells only; they can\'t be countered)',cost:{tap:true},opts:['GC']},{label:'Pay 1 life: Untap this creature',cost:{life:1},can:c=>c.tapped,instantEffect(c,i,t,done){c.tapped=false;log(`${cname(c)} untaps.`);done()}}]});

/* 47 · growtheR */
S('growtheR',{modes:c=>[{key:'main',label:'Cast growtheR (discard a card)',cost:'',name:'growtheR',can:(c,i)=>G.p[i].hand.length>1,
  extraCost(c,i,cb){const h=G.p[i].hand.filter(id=>id!==c.id);chooseCards(i,'Discard a card to cast growtheR.',h,1,1,()=>[h.map(C).sort((a,b)=>mvOf(a)-mvOf(b))[0].id],ids=>{if(!ids.length)return cb(false);discard(C(ids[0]));cb(true)})},
  aiSkip:()=>true,resolve(x,done){addMana(x.ctrl,'C');addMana(x.ctrl,'G');log(`${PN(x.ctrl)} adds {1}{G}.`);done()}}]});

/* 48 · Local Rock */
S('Local Rock',{mana:c=>c.zone==='bf'?[{tap:true,opts:COLORS,amount:2}]:[],
  selfCost(c,i,k){const n=G.p[i].bf.map(C).filter(x=>is(x,'Artifact')&&manaAbilities(x).length).length;return{...k,g:Math.max(0,k.g-n)}},
  ward:{custom(t,item,next){const p=item.ctrl;yesno(p,`Ward: gift a Mana Geode to ${G.p[t.ctrl].name}, or ${item.name} is countered.`,true,y=>{if(y){createToken(t.ctrl,'Mana Geode (Token)',1);next()}else counter(item.sid,'ward')})}}});
S('Mana Geode (Token)',{triggers:[{on:'etb',self:true,text:'scry 1',resolve(x,done){scry(x.ctrl,1,done)}}]});

/* 49 · Multiply by √(-1) */
S('Multiply by √(-1)',{targets:[{desc:'target creature or enchantment',filter:o=>o.t==='card'&&(is(C(o.id),'Creature')||is(C(o.id),'Enchantment')),ai:s=>bestOpp(s.legal,s.pi)}],
  resolve(x,done){const t=tg(x);if(t){log(`${cname(t)} becomes imaginary.`);exile(t)}learn(x.ctrl,done)}});

/* 50 · Hyperbolic Prairie // Peak // Station — choose a face as you play it */
S('Hyperbolic Prairie // Hyperbolic Peak // Hyperbolic Station',{});

/* 51 · Grapes Hot */
S('Grapes Hot',{targets:[{...T.player,ai:s=>({t:'player',p:1-s.pi})}],
  resolve(x,done){const foods=G.p[x.ctrl].bf.map(C).filter(c=>chars(c).sub.includes('Food'));
    const make=()=>{createToken(x.ctrl,'Food Token_',1);done()};
    if(!foods.length)return make();
    yesno(x.ctrl,`Have your ${foods.length} Food deal 1 damage each to ${G.p[x.targets[0].p].name}?`,foods.length>=2,y=>{if(!y)return make();for(const f of foods)dealDamage(f,x.targets[0],1);done()})}});

/* 52 · Charming Buccaneer */
S('Charming Buccaneer',{triggers:[{on:'etb',self:true,text:'choose one',resolve(x,done){
  const opts=['Marry the Noble — become the monarch','Forsake the Betrothal — destroy target creature','Rendezvous by Moonlight — populate'];
  chooseMode(x.ctrl,'Charming Buccaneer: choose one.',opts,G.p[1-x.ctrl].bf.some(id=>is(C(id),'Creature'))?1:0,k=>{
    if(k===0){G.monarch=x.ctrl;log(`${PN(x.ctrl)} becomes the monarch.`);return done()}
    if(k===1)return chooseTargets(x.ctrl,[{...T.creature,ai:s=>bestOpp(s.legal,s.pi)}],{ctrl:x.ctrl,label:'Charming Buccaneer'},t=>{if(t)destroy(C(t[0].id));done()});
    const toks=G.p[x.ctrl].bf.map(C).filter(c=>c.token&&is(c,'Creature'));
    if(!toks.length){log('There is no creature token to populate.');return done()}
    chooseCards(x.ctrl,'Populate: choose a creature token to copy.',toks.map(c=>c.id),1,1,null,ids=>{tokenCopy(x.ctrl,C(ids[0]));done()});
  })}}]});

/* 53 · Fields of Strawberry Vanilla rolls */
S('Fields of Strawberry Vanilla rolls',{asEnters(c,i,go){yesno(i,'Have each player create a Food token? If you don’t, this land enters tapped.',false,y=>{if(y){createToken(0,'Food Token_',1);createToken(1,'Food Token_',1)}else c.enterTapped=true;go()})},
  onEnter(c){if(c.enterTapped){c.tapped=true;c.enterTapped=false}}});

/* 54 · Fear of Paparazzi */
S('Fear of Paparazzi',{
  triggers:[{on:'etb',cond:(c,d)=>{const e=C(d.card.id);return e.ctrl===c.ctrl&&e!==c&&e.suspectedOffspring},text:'suspected offspring',resolve(x,done){const e=C(x.data.card.id);if(e.zone==='bf')tokenCopy(x.ctrl,e,{mods:[{k:'setpt',v:[1,1]},{k:'kw',v:'menace'}],after:t=>{t.suspect=true}});done()}}],
  restrict(s,kind,ctx){if(kind==='block'&&ctx.card.suspect)return false},
  modeMod(s,c,modes){if(c.owner!==s.ctrl||c.zone!=='hand')return modes;return modes.flatMap(m=>m.perm&&parseType(defOf(c.name).faces[0].t).types.includes('Creature')&&!/\+so/.test(m.key)?[m,{...m,key:m.key+'+so',label:m.label+' with suspected offspring {1}{P/R}',cost:(m.cost||'')+'{1}{P/R}',aiSkip:()=>true}]:[m])},
  abilities:[{label:'Sideboard three other creatures you control: put a creature card from your sideboard onto the battlefield and blitz it',
    can:(c,i)=>ownCreatures(i).filter(x=>x!==c&&!x.token).length>=3&&G.p[i].sb.some(id=>is(C(id),'Creature')),
    instantEffect(c,i,t,done){const pool=ownCreatures(i).filter(x=>x!==c&&!x.token).map(x=>x.id);
      chooseCards(i,'Choose three other creatures to put into your sideboard.',pool,3,3,()=>pool.map(C).sort((a,b)=>botValue(a)-botValue(b)).slice(0,3).map(x=>x.id),ids=>{
        for(const id of ids){const x=C(id);log(`${cname(x)} goes to the sideboard.`);move(x,'sb')}
        const sb=G.p[i].sb.filter(id=>is(C(id),'Creature'));
        chooseCards(i,'Put a creature card from your sideboard onto the battlefield (blitz).',sb,1,1,()=>[sb.map(C).sort((a,b)=>botValue(b)-botValue(a))[0].id],p=>{const b=C(p[0]);enterBf(b,i,{why:'with blitz'});b.mods.push({k:'kw',v:'haste',eot:true});b.blitz=G.turn;
          delayed(b,i,'Blitz','step',(x,d)=>{if(b.zone==='bf'&&b.blitz){sacrifice(b);draw(i,1)}d()},d=>d.step==='end',true);done()})})}}],
  note:'Suspected offspring: as you cast a creature spell you may pay {1}{P/R} more; when it enters you get a 1/1 copy with menace that can’t block.'});

/* 55 · Goated Memories */
S('Goated Memories',{resolve(x,done){
  const i=x.ctrl;
  searchLibrary(i,()=>true,'ex',ids=>{
    const c=ids[0]&&C(ids[0]);if(!c)return done();
    yesno(1-i,`Have ${G.p[i].name} put ${chars(c).name} into their graveyard instead?`,mvOf(c)>=3,y=>{
      const playable=[];
      if(y){move(c,'gy');log(`${cname(c)} goes to the graveyard.`);const top=G.p[i].lib.slice(-3);for(const id of top){exile(C(id));playable.push(C(id))}}
      else playable.push(c);
      for(const p of playable)p.playEx=G.turn;
      log(`${PN(i)} may play ${playable.map(cname).join(', ')} until end of turn.`);done();
    });
  },{prompt:'Search your library for a card to exile.'});
}});

/* 56 · Chekhov's Gun */
S("Chekhov's Gun <HC9>",{noEquip:true,note:'Agenda: at the start of the game you secretly name a creature card.',
  abilities:[{label:'Equip creature with the chosen name {3}',cost:{mana:'{3}'},sorcery:true,targets:[{desc:'target creature with the chosen name',filter:(o,x)=>o.t==='card'&&C(o.id).ctrl===x.ctrl&&chars(C(o.id)).name===C(x.src)?.agenda,harm:false}],resolve(x,done){x.card.attached=tg(x).id;log(`${cname(x.card)} is attached to ${cname(tg(x))}.`);done()}},
    equipAbility('{5}')],
  charMod(s,c,ch){if(s.attached===c.id&&ch.p!=null){ch.p+=3;ch.tg+=3;ch.kw.add('reach');ch.kw.add('indestructible')}},
  triggers:[{on:'etb',zone:'cmd',cond:(c,d)=>c.agenda&&chars(C(d.card.id)).name===c.agenda&&C(d.card.id).ctrl===c.owner,text:'put Chekhov’s Gun onto the battlefield',resolve(x,done){if(x.card.zone==='cmd')enterBf(x.card,x.card.owner);done()}}],
  gameStart(c,done){const i=c.owner;move(c,'cmd');const names=[...new Set([...G.p[i].lib,...G.p[i].hand].map(C).filter(x=>parseType(defOf(x.name).faces[0].t).types.includes('Creature')).map(x=>defOf(x.name).faces[0].n))];
    if(!names.length)return done();chooseMode(i,'Chekhov’s Gun: secretly name a creature card.',names,Math.random()*names.length|0,k=>{c.agenda=names[k];log(`${PN(i)} reveals Chekhov’s Gun as an agenda.`);done()})}});

/* 57 · Generous Offer */
S('Generous Offer',{resolve(x,done){
  const order=[G.active,1-G.active];
  const perP=k=>{if(k>=2)return done();const p=order[k];const cs=ownCreatures(p);
    const each=j=>{if(j>=cs.length)return perP(k+1);const c=cs[j];if(c.zone!=='bf')return each(j+1);
      if(G.p[p].life<=20)return(sacrifice(c),each(j+1));
      chooseMode(p,`${chars(c).name}: sacrifice it or pay 20 life?`,['Sacrifice it','Pay 20 life'],botValue(c)>10&&G.p[p].life>30?1:0,m=>{if(m===1)lifeChange(p,-20);else sacrifice(c);each(j+1)})};
    each(0)};
  perP(0);
}});

/* 58 · THE GREAT ARCHMAGUS // OVERWHELMING POWER */
S('THE GREAT ARCHMAGUS // OVERWHELMING POWER',{alwaysPrepared:true,keepPrepared:true,
  prep:{targets:[{...T.spell,harm:false,ai:s=>s.legal.find(o=>stackItem(o.sid).ctrl===s.pi)}],ai:()=>false,
    resolve(x,done){const s=stackItem(x.targets[0].sid);if(s){s.overload=true;log(`<b class="cn">${esc(s.name)}</b> is overloaded: "target" becomes "each".`)}done()}}});

/* 59 · Ent Tomb */
S('Ent Tomb',{onEnter(c){c.tapped=true},
  abilities:[{zone:'hand',label:'*Misread* — {B}, discard: search your library for a card and put it into your graveyard',cost:{mana:'{B}',discardSelf:true},
    resolve(x,done){searchLibrary(x.ctrl,()=>true,'gy',()=>done())}}]});

/* 60 · Wrath of Thassa */
S('Wrath of Thassa',{aiSkip:(c,i)=>ownCreatures(i).length>=ownCreatures(1-i).length,
  resolve(x,done){for(const c of perms().filter(c=>is(c,'Creature'))){c.became='Island';c.mods=[];c.cnt={};c.attached=null;log(`${cname(c)} is turned face down and becomes an Island.`)}done()}});


/* ===== 61–110 ===== */
/* 61 · Christian Baby Factory — Plains Nebula */
S('Christian Baby Factory',{});

/* 62 · Space Mountain */
S('Space Mountain',{abilities:[{label:'{T}, Crew 1 (pay 1 life): search for a Nebula or Mountain card',cost:{tap:true,life:1},ai:true,
  resolve(x,done){searchLibrary(x.ctrl,c=>/Nebula|Mountain/.test(defOf(c.name).faces[0].t),'bf',()=>done())}}]});

/* 63 · Actual Grapeshot Catapult */
registerDef('Grapeshot',{m:'{1}{R}',t:'Sorcery',o:'Grapeshot deals 1 damage to any target.\nStorm'});
const grapeshotSpec={...T.any,ai:s=>bestOpp(s.legal,s.pi,c=>chars(c).tg-c.dmg<=1)||s.legal.find(o=>o.t==='player'&&o.p!==s.pi)};
S('Actual Grapeshot Catapult',{abilities:[{label:'{T}: cast Grapeshot without paying its mana cost',cost:{tap:true},sorcery:true,ai:true,targets:[grapeshotSpec],
  instantEffect(c,i,tg,done){const item={sid:++G.sidc,kind:'spell',copy:true,src:c.id,ctrl:i,name:'Grapeshot',mode:'grapeshot',targets:tg,storm:true};G.spellsTurn++;G.p[i].spells=(G.p[i].spells||0)+1;pushStack(item,()=>{emit('cast',{card:c,ctrl:i,types:['Sorcery']});stormCopies(i,c,item,done)})}}],
  copyModes:[{key:'grapeshot',targets:[grapeshotSpec],resolve(x,done){dealDamage(x.card,x.targets[0],1);done()}}]});

/* 64 · Fuck You, I'm Sideboarding Now */
S("Fuck You, I'm Sideboarding Now",{aiSkip:()=>true,resolve(x,done){const i=x.ctrl,h=G.p[i].hand.filter(id=>id!==x.card.id);
  chooseCards(i,'Choose cards from your hand to exchange.',h,0,h.length,null,out=>{const sb=G.p[i].sb;const n=Math.min(sb.length,out.length+1);
    chooseCards(i,`Choose ${n} card${n===1?'':'s'} from your sideboard.`,[...sb],n,n,null,inn=>{for(const id of out)move(C(id),'sb');for(const id of inn)move(C(id),'hand');log(`${PN(i)} exchanges ${out.length} card${out.length===1?'':'s'} with ${inn.length} from the sideboard.`);
      delayed(x.card,i,"Fuck You, I'm Sideboarding Now",'step',(y,d)=>{const cost=parseCost('{2/P}{P}');if(canPay(i,cost))yesno(i,'Pay {2/P}{P} or lose the game?',true,ok=>{if(ok&&pay(i,cost))return d();G.p[i].lost=true;d()});else{log(`${PN(i)} can't pay and loses the game.`);G.p[i].lost=true;d()}},d=>d.step==='upkeep'&&d.active===i);done()})})}});

/* 65 · Reading Rainbow */
S('Reading Rainbow  *The printer is out of ink again!!!*',{});

/* 66 · Abyssal Specter & Blazing Specter & Blizzard Specter GX */
S('Abyssal Specter & Blazing Specter & Blizzard Specter GX',{
  triggers:[{on:'combatDamagePlayer',cond:(c,d)=>d.card.id===c.id,text:'choose three',resolve(x,done){const p=x.data.player;
    const step=k=>{if(k>=3)return done();chooseMode(x.ctrl,`Specter GX: choose mode ${k+1} of 3.`,['That player returns a permanent they control to hand','That player discards a card'],G.p[p].hand.length?1:0,m=>{
      if(m===0){const own=G.p[p].bf;if(!own.length)return step(k+1);return chooseCards(p,'Return a permanent you control to its owner’s hand.',[...own],1,1,()=>[own.map(C).sort((a,b)=>botValue(a)-botValue(b))[0].id],ids=>{bounce(C(ids[0]));step(k+1)})}
      const h=G.p[p].hand;if(!h.length)return step(k+1);chooseCards(p,'Discard a card.',[...h],1,1,()=>botDiscard(p,1),ids=>{discard(C(ids[0]));step(k+1)})})};step(0)}}],
  abilities:[{zone:'gy',label:'GX — Unearth {U}{B}{R} (once per game)',cost:{mana:'{U}{B}{R}'},sorcery:true,ai:true,can:(c,i)=>!G.p[i].gxUsed,
    resolve(x,done){G.p[x.ctrl].gxUsed=true;const c=x.card;if(c.zone!=='gy')return done();enterBf(c,x.ctrl,{why:'(unearthed)'});c.mods.push({k:'kw',v:'haste',eot:true});
      delayed(c,x.ctrl,'Unearth','step',(y,d)=>{if(c.zone==='bf')exile(c,'(unearth)');d()},d=>d.step==='end');done()}}]});

/* 67 · Undead Maid Cafe (conspiracy) */
S('Undead Maid Cafe',{conspiracy:true,draftAdd:['Undead Servant_','Undead Servant_','Undead Servant_','Undead Servant_'],
  gameStart(c,done){const i=c.owner;if(c.zone!=='sb')move(c,'sb');const us=G.p[i].sb.filter(id=>C(id).name==='Undead Servant_').slice(0,2);for(const id of us)move(C(id),'gy');if(us.length)log(`${PN(i)} puts ${us.length} Undead Servants into their graveyard (Undead Maid Cafe).`);done()}});
S('Undead Servant_',{triggers:[{on:'etb',self:true,text:'create a 2/2 Zombie for each Undead Servant in your graveyard',resolve(x,done){const n=G.p[x.ctrl].gy.filter(id=>C(id).name==='Undead Servant_').length;if(n)createToken(x.ctrl,'Zombie Token_',n);done()}}]});

/* 68 · Smallmox */
S('Smallmox',{
  triggers:[{on:'etb',self:true,cond:c=>c.kicked,text:'each player loses 1 life, discards, sacrifices a creature and a land',resolve(x,done){
    const ps=[G.active,1-G.active];const each=k=>{if(k>=2)return done();const p=ps[k];lifeChange(p,-1);
      const h=G.p[p].hand;const afterD=()=>{const cr=G.p[p].bf.filter(id=>is(C(id),'Creature'));chooseCards(p,'Sacrifice a creature.',cr,cr.length?1:0,1,()=>cr.length?[cr.map(C).sort((a,b)=>botValue(a)-botValue(b))[0].id]:[],a=>{a.forEach(id=>sacrifice(C(id)));
        const ld=G.p[p].bf.filter(id=>is(C(id),'Land'));chooseCards(p,'Sacrifice a land.',ld,ld.length?1:0,1,()=>ld.length?[ld[0]]:[],b=>{b.forEach(id=>sacrifice(C(id)));each(k+1)})})};
      if(h.length)chooseCards(p,'Discard a card.',[...h],1,1,()=>botDiscard(p,1),ids=>{discard(C(ids[0]));afterD()});else afterD()};each(0)}}],
  abilities:[{mana:true,label:'{T}, Blight 1: Add {B}',cost:{tap:true},opts:['B'],can:(c,i)=>ownCreatures(i).length>0,
    pre(c,i,cb){const cr=ownCreatures(i).map(x=>x.id);chooseCards(i,'Blight 1: put a -1/-1 counter on a creature you control.',cr,1,1,()=>[cr.map(C).sort((a,b)=>botValue(b)-botValue(a))[0].id],ids=>{if(!ids.length)return cb(false);addCounter(C(ids[0]),'-1/-1');log(`${cname(C(ids[0]))} gets a -1/-1 counter.`);cb(true)})}}]});

/* 69 · Blend */
S('Blend',{modes:c=>[{key:'main',label:'Cast Blend (choose targets, {2}{G} more per extra target)',name:'Blend',cost:'{1}{G}',instant:true,
  extraCost(c,i,cb){const pool=[...perms().filter(x=>is(x,'Artifact')||is(x,'Enchantment')).map(x=>x.id),...G.p[0].gy,...G.p[1].gy];
    chooseCards(i,'Choose any number of artifacts, enchantments and graveyard cards to exile.',pool,1,pool.length,()=>{const o=pool.filter(id=>C(id).zone==='bf'&&C(id).ctrl!==i).slice(0,1);return o.length?o:pool.filter(id=>C(id).zone==='gy'&&C(id).owner!==i).slice(0,1)},ids=>{
      if(!ids.length)return cb(false);const extra=ids.length-1;
      if(extra){const k={g:2*extra,c:Array(extra).fill('G'),h:[],x:0};if(!pay(i,k)){log('Not enough mana for Blend’s extra targets.');return cb(false)}}
      c.blendTargets=ids;cb(true)})},
  aiSkip:(c,i)=>!perms().some(x=>x.ctrl!==i&&(is(x,'Artifact')||is(x,'Enchantment')))&&!G.p[1-i].gy.length,
  resolve(x,done){const ids=(x.card.blendTargets||[]).filter(id=>C(id)&&(C(id).zone==='bf'||C(id).zone==='gy'));const names=[];for(const id of ids){names.push(C(id).name);exile(C(id))}
    createToken(x.ctrl,'Food Token_____',1,{after:t=>{t.blended=names}});done()}}]});
S('Food Token_____',{abilities:[{label:'{2}, {T}, Sacrifice: gain 3 life',cost:{mana:'{2}',tap:true,sac:true},ai:(c,i)=>G.p[i].life<10,resolve(x,done){lifeChange(x.ctrl,3);done()}}],
  grant(s,c){if(s!==c||!c.blended)return[];return c.blended.flatMap(n=>(SCRIPTS[n]?.abilities||[]).filter(a=>!a.zone||a.zone==='bf').map(a=>({...a,label:a.label+' ('+defOf(n).faces[0].n+')'})))}});

/* 70 · Griselbrand's Little Brother */
S("Griselbrand's Little Brother",{abilities:[{label:'Pay 1 life: Draw a card',cost:{life:1},ai:(c,i)=>G.p[i].life>12&&G.p[i].hand.length<5,resolve(x,done){draw(x.ctrl,1);done()}}]});

/* 71 · Sick-Ass Glorpian Moon Base */
S('Sick-Ass Glorpian Moon Base',{
  abilities:[{label:'Station: tap another untapped creature you control, add charge counters equal to its power',sorcery:true,can:(c,i)=>ownCreatures(i).some(x=>x!==c&&!x.tapped),ai:true,
    instantEffect(c,i,t,done){const cr=ownCreatures(i).filter(x=>x!==c&&!x.tapped).map(x=>x.id);chooseCards(i,'Station: tap a creature.',cr,1,1,()=>[cr.map(C).sort((a,b)=>chars(b).p-chars(a).p)[0].id],ids=>{const x=C(ids[0]);x.tapped=true;const n=Math.max(0,chars(x).p);addCounter(c,'charge',n);log(`${cname(c)} gets ${n} charge counter${n===1?'':'s'} (${c.cnt.charge||0}).`);done()})}}],
  triggers:[{on:'etb',cond:(c,d)=>(c.cnt.charge||0)>=4&&C(d.card.id).ctrl===c.ctrl&&is(C(d.card.id),'Land')&&manaAbilities(C(d.card.id)).some(a=>a.opts.includes('P')),text:'manifest the top life point of target opponent',
    targets:[{...T.opponent,ai:s=>({t:'player',p:1-s.pi})}],resolve(x,done){const p=x.targets[0].p;lifeChange(p,-1,'manifested');createToken(x.ctrl,'_1 Life (Manifested)',1);done()}}],
  grantMana(s,c){if((s.cnt.charge||0)>=12&&c.ctrl===s.ctrl&&is(c,'Land')&&c!==s)return[{tap:true,opts:['P']}]}});

/* 72 · My Mom Said We Can Hang Out If It's Cool With Your Mom */
const mmSpec=k=>({desc:`target creature or planeswalker ${k===0?'':'controlled by a different player'}`,filter:(o,x)=>o.t==='card'&&(is(C(o.id),'Creature')||is(C(o.id),'Planeswalker')),ai:s=>k===0?bestOwn(s.legal,s.pi,c=>c.token||botValue(c)<4)||bestOwn(s.legal,s.pi):bestOpp(s.legal,s.pi)});
S("My Mom Said We Can Hang Out If It's Cool With Your Mom",{targets:[mmSpec(0),mmSpec(1)],aiSkip:(c,i)=>!ownCreatures(i).length||!ownCreatures(1-i).length,
  resolve(x,done){const a=tg(x,0),b=tg(x,1);if(a&&b&&a.ctrl===b.ctrl){log('Both targets are controlled by the same player, so nothing happens.');return done()}
    for(const c of [a,b])if(c&&c.zone==='bf'){const tok=c.token;log(`${cname(c)} goes on an adventure.`);move(c,'ex');if(!tok)c.castFromEx=true}done()}});

/* 73 · The Map from DORA the EXPLORER */
function explore(c,done){const i=c.ctrl,lib=G.p[i].lib;if(!lib.length)return done();const top=C(lib[lib.length-1]);log(`${cname(c)} explores, revealing ${cname(top)}.`);
  if(is(top,'Land')){move(top,'hand');return done()}
  if(c.zone==='bf')addCounter(c,'+1/+1');yesno(i,`Put ${chars(top).name} into your graveyard?`,mvOf(top)<2,y=>{if(y)move(top,'gy');done()})}
S('The Map from DORA the EXPLORER, Washed Up and Peddling',{
  mana:c=>c.zone==='bf'?[{tap:true,opts:COLORS}]:[],
  replaceEnter(c,i,cb){const lands=G.p[i].hand.filter(id=>is(C(id),'Land'));if(!lands.length){log(`${cname(c)} goes to the graveyard (no land discarded).`);return cb(false)}
    yesno(i,'Mox Diamondlink: discard a land card to put this onto the battlefield?',true,y=>{if(!y)return cb(false);chooseCards(i,'Discard a land card.',lands,1,1,()=>[lands[0]],ids=>{discard(C(ids[0]));cb(true)})})},
  abilities:[{label:'Maptext — {1}, {T}, sacrifice: target creature you control explores',cost:{mana:'{1}',tap:true,sac:true},sorcery:true,targets:[{desc:'target creature you control',filter:(o,x)=>o.t==='card'&&C(o.id).ctrl===x.ctrl&&is(C(o.id),'Creature'),harm:false}],
    resolve(x,done){const t=tg(x);if(t)explore(t,done);else done()}}],
  triggers:[{on:'dies',self:true,text:'put all land cards from your graveyard onto the battlefield tapped',resolve(x,done){for(const id of [...G.p[x.ctrl].gy]){const c=C(id);if(is(c,'Land'))enterBf(c,x.ctrl,{tapped:true})}done()}}]});

/* 74 · RULES OF NATURE */
const ronArt={desc:'up to one target artifact',optional:true,filter:o=>o.t==='card'&&is(C(o.id),'Artifact')},ronLand={desc:'up to one target nonbasic land',optional:true,filter:o=>o.t==='card'&&is(C(o.id),'Land')&&!chars(C(o.id)).sup.includes('Basic')};
const ronAny={...T.any,ai:s=>bestOpp(s.legal,s.pi,c=>chars(c).tg-c.dmg<=3)||s.legal.find(o=>o.t==='player'&&o.p!==s.pi)};
const ronLoot=(x,done)=>{const h=G.p[x.ctrl].hand;if(!h.length){draw(x.ctrl,2);return done()}chooseCards(x.ctrl,'Discard a card.',[...h],1,1,()=>botDiscard(x.ctrl,1),ids=>{discard(C(ids[0]));draw(x.ctrl,2);done()})};
S('RULES OF NATURE',{modes:c=>[
  {key:'a',label:'Destroy up to one target artifact {2}{R}',name:'RULES OF NATURE',cost:'{2}{R}',instant:true,targets:[ronArt],aiSkip:()=>true,resolve(x,done){const t=tg(x);if(t)destroy(t);done()}},
  {key:'b',label:'Destroy up to one target nonbasic land {2}{R}',name:'RULES OF NATURE',cost:'{2}{R}',instant:true,targets:[ronLand],aiSkip:()=>true,resolve(x,done){const t=tg(x);if(t)destroy(t);done()}},
  {key:'c',label:'Deal 3 damage to any target {2}{R}',name:'RULES OF NATURE',cost:'{2}{R}',instant:true,targets:[ronAny],resolve(x,done){dealDamage(x.card,x.targets[0],3);done()}},
  {key:'d',label:'Discard a card, then draw two {2}{R}',name:'RULES OF NATURE',cost:'{2}{R}',instant:true,aiSkip:()=>true,resolve:ronLoot},
  {key:'cleave',label:'Cleave {3}{R}{R}: all four modes',name:'RULES OF NATURE (cleaved)',cost:'{3}{R}{R}',instant:true,targets:[ronArt,ronLand,ronAny],
    resolve(x,done){const a=tg(x,0),b=tg(x,1);if(a)destroy(a);if(b)destroy(b);if(x.targets[2])dealDamage(x.card,x.targets[2],3);ronLoot(x,done)}}]});

/* 75 · YOU HAVE WON SECOND PRIZE IN A BEAUTY CONTEST */
S('YOU HAVE WON SECOND PRIZE IN A BEAUTY CONTEST',{resolve(x,done){createToken(x.ctrl,'Treasure Token_',2);done()}});
S('Treasure Token_',{abilities:[{mana:true,label:'{T}, Sacrifice: Add one mana of any color',cost:{tap:true,sac:true},opts:COLORS}]});

/* 76 · Pseudoscience */
S('Pseudoscience',{costMod(s,i,c,k){if(i!==s.ctrl)return k;return{g:0,c:[],h:[],x:0}}});

/* 77 · Knickol Ballas */
S('Knickol Ballas',{
  triggers:[{on:'combatDamagePlayer',cond:(c,d)=>d.card.id===c.id&&d.player!==c.ctrl,text:'they sacrifice a creature and discard; you gain 3 and draw',resolve(x,done){const p=x.data.player;
    const cr=G.p[p].bf.filter(id=>is(C(id),'Creature'));chooseCards(p,'Sacrifice a creature.',cr,cr.length?1:0,1,()=>cr.length?[cr.map(C).sort((a,b)=>botValue(a)-botValue(b))[0].id]:[],a=>{a.forEach(id=>sacrifice(C(id)));
      const h=G.p[p].hand;const fin=()=>{lifeChange(x.ctrl,3);draw(x.ctrl,1);done()};if(h.length)chooseCards(p,'Discard a card.',[...h],1,1,()=>botDiscard(p,1),ids=>{discard(C(ids[0]));fin()});else fin()})}},
    {on:'step',cond:(c,d)=>d.step==='end'&&d.active===c.ctrl,text:'fouled out',resolve(x,done){if(x.card.zone==='bf'){log(`${cname(x.card)} fouls out.`);move(x.card,'gone')}done()}}]});

/* 78 · BESEECH THE ARCHMAGE */
const ARCH=CUBE.cards['BESEECH THE ARCHMAGE'].back;
if(ARCH)registerDef(ARCH.name,{m:'',t:ARCH.type,o:ARCH.oracle_text,p:ARCH.power,tg:ARCH.toughness,img:CUBE.cards['BESEECH THE ARCHMAGE'].img});
S('BESEECH THE ARCHMAGE',{triggers:[{on:'cast',cond:(c,d)=>d.ctrl===c.ctrl&&(d.types||[]).some(t=>t==='Instant'||t==='Sorcery'),text:'quest counter, may surveil 1',resolve(x,done){const c=x.card;if(c.zone!=='bf')return done();addCounter(c,'quest');log(`${cname(c)} has ${c.cnt.quest} quest counter${c.cnt.quest===1?'':'s'}.`);
  const lib=G.p[x.ctrl].lib;const fin=()=>{if(c.cnt.quest>=10){c.became=ARCH.name;log(`The quest transforms into ${cname(c)}!`)}done()};
  if(!lib.length)return fin();const top=C(lib[lib.length-1]);yesno(x.ctrl,`Surveil 1: put ${chars(top).name} into your graveyard?`,is(top,'Land'),y=>{if(y)move(top,'gy');fin()})}}]});
if(ARCH)S(ARCH.name,{kws:['shroud'],
  costMod(s,i,c,k){if(i!==s.ctrl)return k;const t=parseType(defOf(c.name).faces[0].t).types;if(!t.includes('Instant')&&!t.includes('Sorcery'))return k;return{...k,g:Math.max(0,k.g-20)}},
  triggers:[{on:'cast',cond:(c,d)=>d.ctrl===c.ctrl&&!(d.types||[]).includes('Creature'),text:'prowess',resolve(x,done){x.card.mods.push({k:'pt',v:[1,1],eot:true});done()}},
    {on:'attacks',self:true,text:'draft from his game-winning spellbook',resolve(x,done){const i=x.ctrl,opts=shuffle([...ARCHBOOK]).slice(0,3);
      chooseMode(i,'Draft from the Archmage’s spellbook.',opts.map(k=>`${defOf(k).faces[0].n} ${defOf(k).faces[0].m}`),0,k=>{const c=mkCard(opts[k],i,'hand');G.p[i].hand.push(c.id);log(`${PN(i)} drafts ${cname(c)}.`);done()})}}]});
const ARCHBOOK=[];{const cs=['W','U','B','R','G','P'],nm={WU:'Azorius',WB:'Orzhov',WR:'Boros',WG:'Selesnya',WP:'Lavender',UB:'Dimir',UR:'Izzet',UG:'Simic',UP:'Periwinkle',BR:'Rakdos',BG:'Golgari',BP:'Plum',RG:'Gruul',RP:'Magenta',GP:'Glorp'};
  for(let a=0;a<6;a++)for(let b=a+1;b<6;b++){const k=cs[a]+cs[b],key='Spellbook '+k;registerDef(key,{n:`${nm[k]} Victory`,m:`{${cs[a]}}{${cs[b]}}`,t:'Sorcery',o:'Target opponent loses the game.',c:[cs[a],cs[b]]});
    S(key,{targets:[{...T.player,ai:s=>({t:'player',p:1-s.pi})}],resolve(x,done){log(`${PN(x.targets[0].p)} loses the game.`);G.p[x.targets[0].p].lost=true;done()}});ARCHBOOK.push(key)}}

/* 79 · Bear Ritual */
S('Bear Ritual',{resolve(x,done){addMana(x.ctrl,'Bear',3);log(`${PN(x.ctrl)} adds {Bear}{Bear}{Bear}.`);done()}});

/* 80 · Warren Buffett */
S('Warren Buffett',{triggers:[{on:'etb',self:true,text:'each other creature Panics',resolve(x,done){const others=perms().filter(c=>c!==x.card&&is(c,'Creature'));
  for(const c of others)c.mods.push({k:'cantBlock',eot:true});log(`${others.length} creature${others.length===1?'':'s'} panic and can't block this turn.`);
  if(others.length)delayed(x.card,x.ctrl,'Panic','step',(y,d)=>{draw(x.ctrl,others.length);d()},d=>d.step==='upkeep');done()}}],
  restrict(s,kind,ctx){if(kind==='block'&&ctx.card.mods.some(m=>m.k==='cantBlock'))return false}});

/* 81 · Ogre barely even Literate */
S('Ogre barely even Literate',{kws:['trample'],protFrom:(c,src)=>chars(src).cols.some(k=>k==='P'||ODDCOL.includes(k)),
  triggers:[{on:'etb',self:true,text:'HELL target artifact or enchantment',targets:[{desc:'target artifact or enchantment',filter:o=>o.t==='card'&&(is(C(o.id),'Artifact')||is(C(o.id),'Enchantment')),ai:s=>bestOpp(s.legal,s.pi)||s.legal[0]}],resolve(x,done){const t=tg(x);if(t)destroy(t,'(HELLed)');done()}}],
});

/* 82 · Savannah Lion King // Fatal Push */
S('Savannah Lion King // Fatal Push',{
  triggers:[{on:'etb',cond:(c,d)=>{const e=C(d.card.id);return e.token&&e.ctrl===c.ctrl},text:'Be Prepared',resolve(x,done){if(x.card.zone==='bf'&&!x.card.prepared){x.card.prepared=1;log(`${cname(x.card)} becomes prepared.`)}done()}}],
  prep:{targets:[{...T.creature,ai:s=>bestOpp(s.legal,s.pi,c=>mvOf(c)<=(G.p[s.pi].leftTurn===G.turn?4:2))}],aiCounter:()=>false,
    resolve(x,done){const t=tg(x);const lim=G.p[x.ctrl].leftTurn===G.turn?4:2;if(mvOf(t)<=lim)destroy(t);else log(`${cname(t)} has mana value above ${lim}.`);done()}}});

/* 83 · Hide In Your Opponent's Food (dungeon curse) */
const FOOD_DUNGEON=[
  {n:'Mouth',next:['Windpipe','Stomach'],fx(a,d){G.p[a.attachedP].noSpellsTurn=G.turn;log(`${PN(a.attachedP)} can't cast spells this turn.`);d()}},
  {n:'Windpipe',next:['Bloodstream'],fx(a,d){for(const c of ownCreatures(a.attachedP))c.mods.push({k:'pt',v:[-1,-1],eot:true});d()}},
  {n:'Stomach',next:['Bloodstream'],fx(a,d){lifeChange(a.attachedP,-3);createToken(a.ctrl,'Food Token_',1);d()}},
  {n:'Bloodstream',next:['Brain','Spine'],fx(a,d){lifeChange(a.attachedP,-2);createToken(a.ctrl,'Blood Token_',1);d()}},
  {n:'Brain',next:['Rule 309.6'],fx(a,d){const p=a.attachedP,h=shuffle([...G.p[p].hand]).slice(0,3);for(const id of h){const c=C(id);G.p[p].hand.splice(G.p[p].hand.indexOf(id),1);c.owner=a.ctrl;G.p[a.ctrl].hand.push(id)}
    log(`${PN(a.ctrl)} takes ${h.length} card${h.length===1?'':'s'} at random from ${PN(p)}'s hand.`);const mine=G.p[a.ctrl].hand;chooseCards(a.ctrl,'Put two cards from your hand into this dungeon’s hand.',[...mine],Math.min(2,mine.length),2,null,ids=>{for(const id of ids){G.p[a.ctrl].hand.splice(G.p[a.ctrl].hand.indexOf(id),1);C(id).owner=p;G.p[p].hand.push(id)}d()})}},
  {n:'Spine',next:['Rule 309.6'],fx(a,d){G.p[a.attachedP].cantBlockAll=true;log(`${PN(a.attachedP)}'s creatures can't block.`);d()}},
  {n:'Rule 309.6',next:[],fx(a,d){log(`${PN(a.ctrl)} has completed the dungeon. ${PN(a.attachedP)} is removed from the game.`);G.p[a.attachedP].lost=true;d()}}];
S("Hide In Your Opponent's Food",{
  triggers:[{on:'attacks',cond:(c,d)=>c.attachedP!=null&&C(d.card.id).ctrl===c.ctrl&&!G.ventured?.[c.id+':'+G.turn],text:'venture into this dungeon',resolve(x,done){(G.ventured=G.ventured||{})[x.card.id+':'+G.turn]=1;const r=x.card.room;const cur=FOOD_DUNGEON.find(q=>q.n===r);if(cur&&!cur.next.length)return done();venture(x.ctrl,x.card,FOOD_DUNGEON,done)}}],
  restrict(s,kind,ctx){if(s.attachedP==null)return;if(kind==='cast'&&ctx.pi===s.attachedP&&G.p[ctx.pi].noSpellsTurn===G.turn)return false;if(kind==='block'&&ctx.card.ctrl===s.attachedP&&G.p[s.attachedP].cantBlockAll)return false}});
S('Blood Token_',{abilities:[{label:'{1}, {T}, Discard a card, Sacrifice: Draw a card',cost:{mana:'{1}',tap:true,sac:true,extra(c,i,cb){const h=G.p[i].hand;if(!h.length)return cb(false);chooseCards(i,'Discard a card.',[...h],1,1,()=>botDiscard(i,1),ids=>{discard(C(ids[0]));cb(true)})}},can:(c,i)=>G.p[i].hand.length>0,resolve(x,done){draw(x.ctrl,1);done()}}]});

/* 84 · Liverpool */
S('Liverpool',{abilities:[{label:'{1}{U}{B}, {T}: target artifact becomes bloody rubbish until end of turn',cost:{mana:'{1}{U}{B}',tap:true},targets:[{desc:'target artifact',filter:o=>o.t==='card'&&is(C(o.id),'Artifact'),harm:false}],
  resolve(x,done){const t=tg(x);t.rubbish=G.turn;log(`${cname(t)} becomes bloody rubbish until end of turn.`);done()}}],
  grant(s,c){if(c.rubbish!==G.turn)return[];return[{label:'Blood: {1}, {T}, discard, sacrifice: draw a card',cost:{mana:'{1}',tap:true,sac:true,extra(cc,i,cb){const h=G.p[i].hand;if(!h.length)return cb(false);chooseCards(i,'Discard a card.',[...h],1,1,()=>botDiscard(i,1),ids=>{discard(C(ids[0]));cb(true)})}},resolve(x,done){draw(x.ctrl,1);done()}},
    {label:'Junk: {T}, sacrifice: exile the top card of your library, you may play it this turn',cost:{tap:true,sac:true},sorcery:true,resolve(x,done){const lib=G.p[x.ctrl].lib;if(lib.length){const t=C(lib[lib.length-1]);exile(t);t.playEx=G.turn}done()}}]}});

/* 85 · PetSnart */
S('PetSnart',{});

/* 86 · Piru Wanted the Game to End Yesterday */
S('Piru Wanted the Game to End Yesterday',{
  triggers:[{on:'step',cond:(c,d)=>d.step==='upkeep'&&d.active===c.ctrl,text:'sacrifice unless you pay {R}{R}{R}',resolve(x,done){const k=parseCost('{R}{R}{R}');if(canPay(x.ctrl,k))yesno(x.ctrl,'Pay {R}{R}{R} to keep Piru?',true,y=>{if(y&&pay(x.ctrl,k))return done();sacrifice(x.card);done()});else{sacrifice(x.card);done()}}},
    {on:'dies',self:true,text:'7 damage to each nonlegendary player',resolve(x,done){for(const p of [0,1])dealDamage(x.card,{t:'player',p},7);done()}}]});

/* 87 · It's Always Willbender (hidden agenda) */
registerDef('Willbender',{m:'{1}{U}',t:'Creature — Human Wizard',o:'Whenever Willbender is turned face up, change the target of target spell or ability with a single target.',p:'1',tg:'2'});
S("It's Always Willbender",{conspiracy:true,
  gameStart(c,done){const i=c.owner;if(c.zone!=='cmd')move(c,'cmd');const names=[...new Set([...G.p[i].lib,...G.p[i].hand].map(C).filter(x=>parseType(defOf(x.name).faces[0].t).types.includes('Creature')).map(x=>defOf(x.name).faces[0].n))];
    if(!names.length)return done();chooseMode(i,'It\u2019s Always Willbender: secretly name a creature card.',names,Math.random()*names.length|0,k=>{c.agenda=names[k];done()})},
  cmdGrant(s,c){if(!s.agenda||c.ctrl!==s.owner||c.became||defOf(c.name).faces[0].n!==s.agenda)return[];
    return[{label:'{1}{U}: turn it face up as Willbender',cost:{mana:'{1}{U}'},can:()=>G.stack.some(t=>t.targets&&t.targets.filter(Boolean).length===1),ai:(cc,i)=>G.stack.some(t=>t.ctrl!==i&&t.targets&&t.targets.filter(Boolean).length===1&&t.targets.some(o=>o&&o.t==='card'&&C(o.id).ctrl===i)),
      instantEffect(cc,i,t,done){cc.became='Willbender';log(`${PN(i)} reveals it was always ${cname(cc)}!`);
        const single=G.stack.filter(s=>s.targets&&s.targets.filter(Boolean).length===1);if(!single.length)return done();
        chooseCards(i,'Change the target of a spell or ability with a single target.',single.map(s=>s.src),1,1,()=>[(single.find(s=>s.ctrl!==i)||single[0]).src],ids=>{const it=single.find(s=>s.src===ids[0]);const specs=targetSpecs(it);const spec=specs.find(Boolean)||T.any;
          const old=it.targets.find(Boolean);const legal=legalTargets(spec,{ctrl:it.ctrl,sid:it.sid}).filter(o=>objKey(o)!==objKey(old));if(!legal.length)return done();
          ask(i,{kind:'target',prompt:'Choose the new target.',legal,spec:{...spec,harm:it.ctrl!==i}},o=>{if(o){it.targets=it.targets.map(q=>q&&objKey(q)===objKey(old)?o:q);log(`${esc(it.name)} now targets ${objLabel(o)}.`)}done()})})}}]}});

/* 88 · Pump // Dump */
const pumpSpec={desc:'target creature you control',filter:(o,x)=>o.t==='card'&&is(C(o.id),'Creature')&&C(o.id).ctrl===x.ctrl,harm:false,ai:s=>bestOwn(s.legal,s.pi)};
const dumpSpec={...T.creature,ai:s=>bestOpp(s.legal,s.pi,c=>chars(c).tg<=2)||bestOpp(s.legal,s.pi)};
function dump(x,o){const t=C(o.id);addCounter(t,'-1/-1',2);log(`${cname(t)} gets two -1/-1 counters.`);delayed(x.card,x.ctrl,'Dump','dies',(y,d)=>{draw(x.ctrl,1);d()},d=>d.card.id===t.id)}
S('Pump // Dump',{modes:c=>[
  {key:'fuse',label:'Cast both halves, fused {2}{G}{B}',name:'Pump // Dump',cost:'{2}{G}{B}',instant:true,targets:[pumpSpec,dumpSpec],resolve(x,done){const ok=x.legal||[1,1];if(ok[0]){addCounter(tg(x,0),'+1/+1',2)}if(ok[1])dump(x,x.targets[1]);done()}},
  {key:'left',label:'Cast Pump {G}',name:'Pump',cost:'{G}',instant:true,targets:[pumpSpec],aiSkip:()=>true,resolve(x,done){addCounter(tg(x),'+1/+1',2);log(`${cname(tg(x))} gets two +1/+1 counters.`);done()}},
  {key:'right',label:'Cast Dump {2}{B}',name:'Dump',cost:'{2}{B}',instant:true,targets:[dumpSpec],resolve(x,done){dump(x,x.targets[0]);done()}}]});

/* 89 · Urza's Rave */
S("Urza's Rave",{asEnters(c,i,go){if(G.p[i].life>4)yesno(i,'Pay 4 life so Urza’s Rave enters untapped?',G.p[i].life>14,y=>{if(y)lifeChange(i,-4);else c.enterTapped=true;go()});else{c.enterTapped=true;go()}},
  onEnter(c){if(c.enterTapped){c.tapped=true;c.enterTapped=false}c.noted=c.noted||[]},
  abilities:[{mana:true,label:'{T}: Add {P}, {Lime}, {U} or {R} and note it',cost:{tap:true},opts:['P','Lime','U','R'],after(c,col){c.noted=[...new Set([...(c.noted||[]),col])]}},
    {mana:true,label:'{T}: Add {P}{Lime}{U}{R} (all four noted)',cost:{tap:true},opts:['P'],can:c=>(c.noted||[]).length>=4,produce(c,i){for(const k of ['P','Lime','U','R'])addMana(i,k)},produceLabel:'{P}{Lime}{U}{R}'}],
  note:'{Lime} mana can only pay generic costs.'});

/* 90 · Mana Grain */
S('Mana Grain',{targets:[{...T.spell,ai:s=>s.legal.find(o=>stackItem(o.sid).ctrl!==s.pi)}],aiCounter:(c,i)=>oppSpellOnStack(i),
  resolve(x,done){const s=stackItem(x.targets[0].sid);const n=s?mvOf(C(s.src)):0;if(counter(x.targets[0].sid,'Mana Grain')&&n)createToken(x.ctrl,'Food Token_',n);done()}});

/* 91 · Elesh  orn */
S('Elesh  orn',{charMod(s,c,ch){if(c===s||ch.p==null)return;if(c.ctrl===s.ctrl){ch.tg+=2;ch.kw.add('flying')}else{ch.tg-=2;ch.kw.delete('flying')}}});

/* 92 · Robert McFighterson */
S('Robert McFighterson',{triggers:[{on:'dies',self:true,cond:(c,d)=>!c.token,text:'his identical twin brother appears',resolve(x,done){createToken(x.ctrl,'________ McFighterson',1);done()}},
  {on:'etb',self:true,text:'take the initiative, then lose it',resolve(x,done){const i=x.ctrl;log(`${PN(i)} takes the initiative and ventures into Secret Entrance.`);searchLibrary(i,c=>is(c,'Land')&&chars(c).sup.includes('Basic'),'hand',()=>{log(`${PN(i)} loses the initiative.`);done()})}}]});

/* 93 · Time Twist */
S('Time Twist',{targets:[{...T.player,ai:s=>({t:'player',p:1-s.pi})}],
  resolve(x,done){const p=x.targets[0].p,n=Math.min(5,x.x);const ph=shuffle(['beginning','main1','combat','main2','ending']).slice(0,n);(G.twist=G.twist||{})[p]=ph;log(`${PN(p)} will skip ${n} phase${n===1?'':'s'} of their next turn.`);done()}});

/* 94 · Omenpath to the Graveyard // Omenpath to Exile */
S('Omenpath to the Graveyard // Omenpath to Exile',{oneFace:true,
  modes:c=>[{key:'omen',label:'Cast Omenpath to Exile {P}',name:'Omenpath to Exile',cost:'{P}',instant:true,targets:[{...T.creature,ai:s=>bestOpp(s.legal,s.pi)}],
    resolve(x,done){const t=tg(x);const p=t.ctrl;exile(t);const lands=G.p[p].sb.filter(id=>is(C(id),'Land'));const basics=['Plains','Island','Swamp','Mountain','Forest','Nebula'];
      const opts=[...lands.map(id=>chars(C(id)).name+' (sideboard)'),...basics.map(b=>b+' (land bin)'),'Nothing'];
      chooseMode(p,'Search your sideboard or the land bin for a land card to put onto the battlefield tapped.',opts,lands.length,k=>{
        if(k<lands.length)enterBf(C(lands[k]),p,{tapped:true});else if(k<lands.length+basics.length){const c=mkCard(basics[k-lands.length],p,'hand');G.p[p].hand.push(c.id);enterBf(c,p,{tapped:true})}
        const me=x.card;if(me.zone==='stack'){move(me,'lib');shuffle(G.p[me.owner].lib);log(`${cname(me)} is shuffled into its owner's library.`)}done()})}}],
  abilities:[{mana:true,label:'{T}: Add {C}',cost:{tap:true},opts:['C']},
    {mana:true,label:'{T}, Sacrifice a creature: Add one mana of any color',cost:{tap:true},opts:COLORS,can:(c,i)=>ownCreatures(i).length>0,pre(c,i,cb){const cr=ownCreatures(i).map(x=>x.id);chooseCards(i,'Sacrifice a creature.',cr,1,1,()=>[cr.map(C).sort((a,b)=>botValue(a)-botValue(b))[0].id],ids=>{if(!ids.length)return cb(false);sacrifice(C(ids[0]));cb(true)})}}]});

/* 95 · Swords to Dwards */
S('Swords to Dwards',{modes:c=>[{key:'main',label:'Cast Swords to Dwards {W}{W}',name:'Swords to Dwards',cost:'{W}{W}',instant:true,targets:SCRIPTS['Swords to Dwards'].targets,resolve:SCRIPTS['Swords to Dwards'].resolve},{key:'p',label:'Cast Swords to Dwards {P}',name:'Swords to Dwards',cost:'{P}',instant:true,targets:SCRIPTS['Swords to Dwards'].targets,resolve:SCRIPTS['Swords to Dwards'].resolve}],targets:[{...T.perm,ai:s=>bestOpp(s.legal,s.pi,c=>!is(c,'Land'))||bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);t.illegible=true;log(`${cname(t)} becomes illegible.`);done()}});

/* 96 · Bear Trap */
S('Bear Trap <HC>',{modes:c=>[{key:'main',label:'Cast Bear Trap {1}{G}',cost:'{1}{G}',instant:true,resolve:bearTrap},
  {key:'free',label:'Cast Bear Trap for {0} (trap condition)',cost:'',instant:true,can:(c,i)=>(G.entered||[]).some(e=>e.ctrl!==i&&e.tg!=null&&e.tg<=2),resolve:bearTrap}]});
function bearTrap(x,done){createToken(x.ctrl,'Bear Token_',1);done()}

/* 97 · Mister Feast */
S('Mister Feast',{triggers:[{on:'draw',cond:(c,d)=>d.pi!==c.ctrl,text:'they pay you 1 life',resolve(x,done){lifeChange(x.data.pi,-1);lifeChange(x.ctrl,1);done()}}],
  ward:{custom(t,item,next){yesno(item.ctrl,`Ward: draw a card, or ${item.name} is countered.`,true,y=>{if(y){draw(item.ctrl,1);next()}else counter(item.sid,'ward')})}}});

/* 98 · Eiganjo Uprising */
registerDef('Samurai',{...CUBE.cards['Samurai'],t:'Token Creature — Samurai',p:'2',tg:'2',c:['W'],o:'Vigilance, haste, flying'});
S('Eiganjo Uprising <HC>',{resolve(x,done){if(x.x)createToken(x.ctrl,'Samurai',x.x);done()}});

/* 99 · Mental Miscalculation */
const TREE=n=>n<=0?0:n===1?1:n===2?3:Infinity;
S('Mental Miscalculation',{targets:[{desc:'target noncreature spell',filter:o=>o.t==='stack'&&stackItem(o.sid)?.kind==='spell'&&!stackItem(o.sid).perm,ai:s=>s.legal.find(o=>stackItem(o.sid).ctrl!==s.pi)}],aiCounter:(c,i)=>oppSpellOnStack(i)&&!G.stack[G.stack.length-1].perm,
  resolve(x,done){const s=stackItem(x.targets[0].sid);if(!s)return done();const n=TREE(mvOf(C(s.src)));
    if(n===Infinity||!canPay(s.ctrl,{g:n,c:[],h:[],x:0})){log(`${PN(s.ctrl)} can't pay TREE(${mvOf(C(s.src))}).`);counter(s.sid,'Mental Miscalculation');return done()}
    yesno(s.ctrl,`Pay {${n}} (TREE(${mvOf(C(s.src))})) or ${s.name} is countered?`,true,y=>{if(y&&pay(s.ctrl,{g:n,c:[],h:[],x:0}))return done();counter(s.sid,'Mental Miscalculation');done()})}});

/* 100 · How to Keep a Simic Mage Busy */
S('How to Keep a Simic Mage Busy',{asEnters(c,i,go){if(G.p[i].life>3)yesno(i,'Pay 3 life so it enters untapped?',G.p[i].life>14,y=>{if(y)lifeChange(i,-3);else c.enterTapped=true;go()});else{c.enterTapped=true;go()}},
  onEnter(c){if(c.enterTapped){c.tapped=true;c.enterTapped=false}},
  abilities:[{label:'{U/G}: Return it to its owner’s hand; you may play an additional land this turn',cost:{mana:'{U/G}'},resolve(x,done){if(x.card.zone==='bf'){bounce(x.card);if(G.active===x.ctrl)G.extraLands=(G.extraLands||0)+1}done()}}]});

/* 101 · A horse planeswalks into a bar */
S('A horse planeswalks into a bar. The bartender asks, "Why the long Jace?"',{abilities:Array.from({length:8},()=>pw(1,'Draw a card.',(x,done)=>{draw(x.ctrl,1);done()}))});

/* 102 · Nicol Bolas If I Was There */
S('Nicol Bolas If I Was There',{triggers:[{on:'dies',self:true,text:'everyone claps; return all creatures from your graveyard tapped',resolve(x,done){log('Everyone claps. Liliana says yes.');for(const id of [...G.p[x.ctrl].gy]){const c=C(id);if(parseType(defOf(c.name).faces[0].t).types.includes('Creature'))enterBf(c,x.ctrl,{tapped:true})}done()}}]});

/* 103 · Ashnod's Altaria */
S("Ashnod's Altaria",{abilities:[{mana:true,label:'Sacrifice a creature: Add {2}',cost:{},opts:['C'],amount:2,can:(c,i)=>ownCreatures(i).length>0,
  pre(c,i,cb){const cr=ownCreatures(i).map(x=>x.id);chooseCards(i,'Sacrifice a creature.',cr,1,1,()=>[cr.map(C).sort((a,b)=>botValue(a)-botValue(b))[0].id],ids=>{if(!ids.length)return cb(false);sacrifice(C(ids[0]));cb(true)})}}]});

/* 104 · Hollowed Fountain */
S('Hollowed Fountain',{});

/* 105 · Thinking About Volleyballs */
S('Thinking About Volleyballs',{resolve(x,done){createToken(x.ctrl,'Volleyball',3);done()}});
S('Volleyball',{abilities:[{label:'{2}, {T}, Sacrifice: 2 damage to target creature or player',cost:{mana:'{2}',tap:true,sac:true},ai:true,
  targets:[{desc:'target creature or player',filter:o=>o.t==='player'||(o.t==='card'&&is(C(o.id),'Creature')),ai:s=>bestOpp(s.legal,s.pi,c=>chars(c).tg-c.dmg<=2)||s.legal.find(o=>o.t==='player'&&o.p!==s.pi)}],
  resolve(x,done){dealDamage(x.card,x.targets[0],2);done()}}]});

/* 106 · Alaran Lotus */
const SHARDS=[['W','U','B'],['U','B','R'],['B','R','G'],['R','G','W'],['G','W','U']];
S('Alaran Lotus',{charMod(s,c,ch){if(s===c)ch.cols=['W','U','B','R','G']},
  abilities:[{mana:true,label:'{T}, Sacrifice: Add three mana of one shard',cost:{tap:true,sac:true},opts:SHARDS.map(s=>s.join('')),produce(c,i,col){for(const k of col)addMana(i,k)},produceLabel:'three mana'}]});

/* 107 · GO TOUCH GRASS */
const BASIC_TOK=[['Plains','Plains Token'],['Island','Island Token'],['Swamp','Swamp (Token)'],['Mountain','Mountain Token'],['Forest','Forest Token'],['Nebula','Nebula Token']];
S('GO TOUCH GRASS',{splitSecond:true,resolve(x,done){const ps=[x.ctrl,1-x.ctrl];const each=k=>{if(k>=2){draw(x.ctrl,1);return done()}
  chooseMode(ps[k],'Name a basic land card.',BASIC_TOK.map(b=>b[0]),Math.random()*6|0,m=>{createToken(ps[k],BASIC_TOK[m][1],1);each(k+1)})};each(0)}});

/* 108 · Sandsteppe Cita */
S('Sandsteppe Cita',{abilities:[{mana:true,label:'{T}: Add {W} or {B}',cost:{tap:true},opts:['W','B']}]});

/* 109 · $0.20 */
S('$0.20',{exileAfter:true,resolve(x,done){createToken(x.ctrl,'Treasure Token_',1,{tapped:true});if(!x.card.token)x.card.paradigm=true;done()},
  triggers:[{on:'step',zone:'ex',cond:(c,d)=>c.paradigm&&d.step==='main1'&&d.active===c.owner,text:'Paradigm: cast a copy for free',resolve(x,done){paradigmCopy(x.card,x.card.owner,false,done)}}]});

/* 110 · Yawgmoth's Hot Tub */
S("Yawgmoth's Hot Tub",{gyMana:true,stepEnd(s){const gy=[...G.p[s.ctrl].gy];if(!gy.length)return;log(`${PN(s.ctrl)}'s graveyard mana burns.`);for(const id of gy)move(C(id),'ex');lifeChange(s.ctrl,-gy.length,'mana burn')},
  note:'Cards in your graveyard can be spent as mana of their colors (colorless cards as {C}); at the end of every step they burn.'});


/* ===== 111–135 ===== */
function saga(chapters,extra={}){const max=chapters.length;
  const lore=(x,done)=>{const c=x.card;if(c.zone!=='bf')return done();addCounter(c,'lore');const n=c.cnt.lore;log(`${cname(c)} gets a lore counter (${n}).`);
    const fin=()=>{if(c.zone==='bf'&&(c.cnt.lore||0)>=max){log(`${cname(c)} has finished its story.`);sacrifice(c)}done()};const f=chapters[n-1];if(f)f(x,fin);else fin()};
  return{...extra,triggers:[{on:'etb',self:true,text:'add a lore counter',resolve:lore},{on:'step',cond:(c,d)=>d.step==='main1'&&d.active===c.ctrl,text:'add a lore counter',resolve:lore},...(extra.triggers||[])]}}
const anyDmgSpec=n=>({...T.any,ai:s=>bestOpp(s.legal,s.pi,c=>chars(c).tg-c.dmg<=n)||s.legal.find(o=>o.t==='player'&&o.p!==s.pi)});
function pickOwn(i,prompt,ids,cb,worst=true){if(!ids.length)return cb(null);chooseCards(i,prompt,ids,1,1,()=>[[...ids].sort((a,b)=>worst?botValue(C(a))-botValue(C(b)):botValue(C(b))-botValue(C(a)))[0]],r=>cb(r.length?C(r[0]):null))}

/* 111 · Feed the Printers */
function feedPrinters(i,done){const cr=ownCreatures(i).filter(c=>!c.tapped).map(c=>c.id);const fo=G.p[i].bf.filter(id=>chars(C(id)).sub.includes('Forest'));
  pickOwn(i,'Tap an untapped creature you control.',cr,a=>{if(a)a.tapped=true;pickOwn(i,'Sacrifice a Forest.',fo,b=>{if(b)sacrifice(b);if(a&&b)draw(i,3);else log('Feed the Printers: nothing to feed them.');done()})})}
S('Feed the Printers',{exileAfter:true,aiSkip:(c,i)=>!ownCreatures(i).some(x=>!x.tapped)||!G.p[i].bf.some(id=>chars(C(id)).sub.includes('Forest')),
  resolve(x,done){if(!x.card.token)x.card.paradigm=true;feedPrinters(x.ctrl,done)},
  triggers:[{on:'step',zone:'ex',cond:(c,d)=>c.paradigm&&d.step==='main1'&&d.active===c.owner,text:'Paradigm (mandatory): cast a copy',resolve(x,done){paradigmCopy(x.card,x.card.owner,true,done)}}]});

/* 112 · Amaterasu */
S('Amaterasu',{charMod(s,c,ch){if(s===c&&G.active===c.ctrl)ch.kw.add('indestructible')},
  triggers:[{on:'draw',cond:(c,d)=>d.pi===c.ctrl,text:'Amaterasu attacks',resolve(x,done){x.card.mustAttack=G.turn;done()}}],
  note:'If you drew this turn, Amaterasu attacks this turn if able.'});

/* 113 · Burrower */
S('Burrower',{triggers:[{on:'etb',self:true,text:'bury target land',targets:[{desc:'target land',filter:o=>o.t==='card'&&is(C(o.id),'Land'),ai:s=>bestOpp(s.legal,s.pi)||s.legal[0]}],
  resolve(x,done){const t=tg(x);if(t)destroy(t,'(buried)',{noRegen:true});done()}}]});

/* 114 · Show Don't Tell */
registerDef('Face-down 2/2',{t:'Creature',p:'2',tg:'2',o:'(Face-down. Its owner may turn it face up at any time.)'});
S('Face-down 2/2',{abilities:[{label:'Turn this face up',cost:{},can:(c,i)=>c.owner===i,ai:(c,i)=>false,
  instantEffect(c,i,t,done){c.became=null;log(`${PN(i)} turns ${cname(c)} face up.`);done()}}]});
S("Show Don't Tell",{resolve(x,done){const ps=[x.ctrl,1-x.ctrl];const each=k=>{if(k>=2)return done();const p=ps[k];
  const ok=G.p[p].hand.filter(id=>['Artifact','Creature','Enchantment','Land'].some(t=>parseType(defOf(C(id).name).faces[0].t).types.includes(t)));
  chooseCards(p,'You may put an artifact, creature, enchantment or land card from your hand onto the battlefield face down.',ok,0,1,()=>ok.length?[ok.map(C).sort((a,b)=>mvOf(b)-mvOf(a))[0].id]:[],ids=>{
    if(ids.length){const c=C(ids[0]);enterBf(c,p,{silent:true});c.became='Face-down 2/2';log(`${PN(p)} puts a card onto the battlefield face down.`)}each(k+1)})};each(0)}});

/* 115 · The H on the HELLSCUBE Logo … // And a Squirrel Kissing. */
const ptSpec={desc:'target artifact or enchantment',filter:o=>o.t==='card'&&(is(C(o.id),'Artifact')||is(C(o.id),'Enchantment')),ai:s=>bestOpp(s.legal,s.pi)||s.legal[0]};
const sqSpec={desc:'target creature',filter:o=>o.t==='card'&&is(C(o.id),'Creature'),harm:false,ai:s=>bestOwn(s.legal,s.pi)||s.legal[0]};
const HNAME='The H on the HELLSCUBE Logo Looks Like A Pterodactyl // And a Squirrel Kissing.';
const hKiss=(s,c,ch)=>{if(s===c&&c.kissing&&!c.token&&ch.p!=null){ch.p+=1;ch.tg+=1}};
S(HNAME,{charMod:hKiss,oneFace:true,modes:c=>[
  {key:'a',label:'Cast the Pterodactyl {2}{W}',name:'The H on the HELLSCUBE Logo',cost:'{2}{W}',perm:true,face:0},
  {key:'b',label:'Cast the Squirrel {G}',name:'And a Squirrel Kissing.',cost:'{G}',perm:true,face:1},
  {key:'kiss',label:'Cast both, kissing {2}{W}{G}{G/W}{G/W}',name:'A Pterodactyl and a Squirrel',cost:'{2}{W}{G}{G/W}{G/W}',perm:true,face:0,extraCost(c,i,cb){c.kissing=true;cb(true)}}].map(m=>m.extraCost?m:{...m,extraCost(c,i,cb){c.kissing=false;cb(true)}}),
  triggers:[{on:'etb',self:true,cond:c=>c.face===0,text:'destroy target artifact or enchantment',targets:[ptSpec],resolve(x,done){const t=tg(x);if(t)destroy(t);done()}},
    {on:'etb',self:true,cond:c=>c.face===1||c.kissing,text:'put a +1/+1 counter on target creature',targets:[sqSpec],resolve(x,done){const t=tg(x);if(t)addCounter(t,'+1/+1');done()}},
    {on:'etb',self:true,cond:c=>c.kissing&&!c.token,text:'offspring',resolve(x,done){tokenCopy(x.ctrl,x.card,{mods:[{k:'setpt',v:[1,1]}],after:t=>{t.kissing=true}});done()}}],
});
S('A Pterodactyl and a Squirrel',{triggers:[{on:'etb',self:true,text:'destroy target artifact or enchantment',targets:[ptSpec],resolve(x,done){const t=tg(x);if(t)destroy(t);done()}},
  {on:'etb',self:true,text:'put a +1/+1 counter on target creature',targets:[sqSpec],resolve(x,done){const t=tg(x);if(t)addCounter(t,'+1/+1');done()}}]});

/* 116 · Interstate 80 East */
S('Interstate 80 East',{triggers:[{on:'etb',self:true,text:'sacrifice it, then search for a Plains or Nebula',resolve(x,done){sacrifice(x.card);
  searchLibrary(x.ctrl,c=>/Plains|Nebula/.test(defOf(c.name).faces[0].t),'bf',()=>done(),{tapped:true})}}]});

/* 117 · Toggo's TSA Screening */
registerDef('Sol Ring (Toggo)',{t:'Artifact',o:'{T}: Add {C}{C}.',img:CUBE.cards['Sol Ring___']?.img});
registerDef('Thought Vessel (Toggo)',{t:'Artifact',o:'You have no maximum hand size.\n{T}: Add {C}.',img:CUBE.cards['Thought Vessel_']?.img});
registerDef('Meteorite (Toggo)',{t:'Artifact',o:'When this enters, it deals 2 damage to any target.\n{T}: Add one mana of any color.',img:CUBE.cards['Meteorite_']?.img});
S('Sol Ring (Toggo)',{abilities:[{mana:true,label:'{T}: Add {C}{C}',cost:{tap:true},opts:['C'],amount:2}]});
S('Thought Vessel (Toggo)',{noMaxHand:true});
S('Meteorite (Toggo)',{triggers:[{on:'etb',self:true,text:'2 damage to any target',targets:[anyDmgSpec(2)],resolve(x,done){dealDamage(x.card,x.targets[0],2);done()}}]});
S("Toggo's TSA Screening",saga([
  (x,d)=>{createToken(x.ctrl,'Sol Ring (Toggo)');d()},(x,d)=>{createToken(x.ctrl,'Thought Vessel (Toggo)');d()},
  (x,d)=>{createToken(x.ctrl,'Meteorite (Toggo)');d()},(x,d)=>{createToken(x.ctrl,'Meteorite (Toggo)');d()}]));

/* 118 · Patrick Star Solos All of Fiction */
const PATIMG=CUBE.cards['Patrick Star Solos All of Fiction'].img;
registerDef("Spider-Man 2099, Miguel O'Hara",{m:'{4}',t:'Legendary Token Creature — Spider Human Hero',p:'4',tg:'4',o:'When Spidey enters, return up to one target creature to its owner’s hand.',img:PATIMG});
registerDef('Sauron, the Lidless Eye',{m:'{3}{B}{R}',t:'Legendary Token Creature — Avatar Horror',p:'4',tg:'4',o:'When Sauron enters, gain control of target creature until end of turn. Untap it. It gains haste until end of turn.',c:['B','R'],img:PATIMG});
registerDef('Shadow the Hedgehog',{m:'',t:'Legendary Token Creature — Hedgehog Mercenary',p:'4',tg:'2',o:'Flash, haste\nWhen Shadow or another flash/haste haver you control dies, draw a card.',img:PATIMG});
registerDef('Raphael, Ninja Destroyer',{m:'{2}{R}',t:'Legendary Token Creature — Mutant Ninja Turtle',p:'4',tg:'4',o:'Whenever Raphael is dealt damage, add that much {R}. It lasts until end of turn.',c:['R'],img:PATIMG});
S("Spider-Man 2099, Miguel O'Hara",{triggers:[{on:'etb',self:true,text:'return up to one target creature to hand',targets:[{...T.creature,optional:true,ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(t)move(t,'hand');done()}}]});
S('Sauron, the Lidless Eye',{triggers:[{on:'etb',self:true,text:'gain control of target creature until end of turn',targets:[{...T.creature,ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(t){gainControl(t,x.ctrl,true);t.tapped=false;t.mods.push({k:'kw',v:'haste',eot:true})}done()}}]});
S('Shadow the Hedgehog',{kws:['flash','haste'],triggers:[{on:'dies',cond:(c,d)=>{const k=C(d.card.id);return k&&(k===c||(d.ctrl??k.ctrl)===c.ctrl&&(hasKw(k,'flash')||hasKw(k,'haste')))},text:'draw a card',resolve(x,done){draw(x.ctrl,1);done()}}]});
S('Raphael, Ninja Destroyer',{triggers:[{on:'damage',cond:(c,d)=>d.target&&d.target.t==='card'&&d.target.id===c.id&&d.n>0,text:'add that much {R}',resolve(x,done){addMana(x.ctrl,'R',x.data.n);G.p[x.ctrl].keepR=G.turn;done()}}]});
const PATLIST=["Spider-Man 2099, Miguel O'Hara",'Sauron, the Lidless Eye','Shadow the Hedgehog','Raphael, Ninja Destroyer'];
function patrickHit(x,done){const c=x.card;if(c.zone!=='bf')return done();c.hitList=c.hitList||[];
  const opts=PATLIST.filter(n=>!c.hitList.includes(n));if(!opts.length)return done();
  chooseMode(x.ctrl,'Patrick’s hit list: choose who he fights next.',opts.map(n=>defOf(n).faces[0].n),0,k=>{c.hitList.push(opts[k]);const t=createToken(x.ctrl,opts[k])[0];log(`${cname(c)} fights ${cname(t)}.`);fight(c,t);done()})}
S('Patrick Star Solos All of Fiction',{triggers:[{on:'etb',self:true,text:'create a hit-list copy and fight it',resolve:patrickHit},
  {on:'step',cond:(c,d)=>d.step==='upkeep'&&d.active===c.ctrl,text:'create a hit-list copy and fight it',resolve:patrickHit}],
});

/* 119 · Lavindor Kingdom // Meet // Fuck */
S('Lavindor Kingdom // Meet // Fuck',{oneFace:true,
  asEnters(c,i,go){yesno(i,'Prepare Lavindor Kingdom? (It enters tapped.)',G.p[i].hand.length<3,y=>{if(y){c.prepared=1;c.enterTapped=true}go()})},
  onEnter(c){if(c.enterTapped){c.tapped=true;c.enterTapped=false}},
  abilities:[{mana:true,label:'{T}: Add {G} or {W}',cost:{tap:true},opts:['G','W']}],
  prep:{cost:'{G}',resolve(x,done){const i=x.ctrl;searchLibrary(i,c=>BASICS.some(b=>b[0]===c.name)||parseType(defOf(c.name).faces[0].t).sup.includes('Basic'),'hand',()=>{const k=parseCost('{W}');
    if(canPay(i,k))return yesno(i,'Fuse: pay {W} to also cast Fuck (populate)?',true,y=>{if(y&&pay(i,k))return populate(i,done);done()});done()})}},
  note:'Prepared Lavindor casts Meet; you may pay {W} as it resolves to fuse Fuck (populate).'});
function populate(i,done){const tk=G.p[i].bf.map(C).filter(c=>c.token&&is(c,'Creature'));if(!tk.length){log('Nothing to populate.');return done()}
  pickOwn(i,'Populate: choose a creature token to copy.',tk.map(c=>c.id),t=>{tokenCopy(i,t);done()},false)}

/* 120 · Yosh Gets Smashed By A Brick Into 300 Shards */
S('Shard Token_',{abilities:[{label:'{2}, Sacrifice: Scry 1, then draw a card',cost:{mana:'{2}',sac:true},ai:(c,i)=>G.p[i].hand.length<4,resolve(x,done){scry(x.ctrl,1,()=>{draw(x.ctrl,1);done()})}}]});
S('Yosh Gets Smashed By A Brick Into 300 Shards',{targets:[{...T.perm,ai:s=>bestOpp(s.legal,s.pi,c=>!is(c,'Land'))}],
  resolve(x,done){const t=tg(x);const p=t.ctrl;destroy(t);createToken(p,'Shard Token_',300);done()},note:'Yes, 300.'});

/* 121 · George W. Bush's Technique */
S("George W. Bush's Technique",{targets:[{desc:'target creature or planeswalker',filter:o=>o.t==='card'&&(is(C(o.id),'Creature')||is(C(o.id),'Planeswalker')),ai:s=>bestOpp(s.legal,s.pi,c=>chars(c).tg-c.dmg<=3)}],
  extraCost(c,i,cb){const b=G.p[i].bf.filter(id=>{const x=C(id);return is(x,'Artifact')||is(x,'Enchantment')||x.token});c.bargained=false;
    chooseCards(i,'Bargain: you may sacrifice an artifact, enchantment or token.',b,0,1,()=>b.filter(id=>C(id).token).slice(0,1),ids=>{if(ids.length){sacrifice(C(ids[0]));c.bargained=true}cb(true)})},
  resolve(x,done){const t=tg(x);const n=x.card.bargained?3:2;t.exileIfDies=G.turn;dealDamage(x.card,x.targets[0],n);if(x.card.bargained)scry(x.ctrl,1,done);else done()}});

/* 122 · The Black Knight */
S('The Black Knight',{kws:['first strike'],protFrom:(c,src)=>hasKw(src,'defender'),
  replaceDie(c){c.limbs=(c.limbs??4);if(c.limbs<=0)return false;c.limbs--;log(`${cname(c)} cleaves off a limb (${c.limbs} left). 'Tis but a scratch.`);return true},
  note:'He has four limbs to cleave off.'});

/* 123 · Seething Reef */
registerDef('Scream',{m:'',t:'Instant',o:'Split second\nAdd {R}.'});registerDef('Cry',{m:'',t:'Instant',o:'Split second\nAdd {U}.'});
S('Seething Reef',{abilities:[{mana:true,label:'{T}: Add {C}',cost:{tap:true},opts:['C']},
  {label:'{T}: Freecast a copy of Scream or Cry; 1 damage to you',cost:{tap:true},ai:false,instantEffect(c,i,t,done){chooseMode(i,'Freecast a copy of which?',['Scream (adds {R})','Cry (adds {U})'],0,k=>{dealDamage(c,{t:'player',p:i},1);const n=k?'Cry':'Scream';const s2=mkCard(n,i,'hand');s2.token=true;G.p[i].hand.push(s2.id);freeCast(i,s2,ok=>{if(!ok&&s2.zone==='hand'){G.p[i].hand.splice(G.p[i].hand.indexOf(s2.id),1);s2.zone='gone'}done()})})}}]});
for(const [n,col] of [['Scream','R'],['Cry','U']])S(n,{splitSecond:true,modes:c=>[{key:'main',label:`Cast ${n}`,name:n,cost:'',instant:true,resolve(x,done){addMana(x.ctrl,col);log(`${PN(x.ctrl)} adds {${col}}.`);done()}}]});

/* 124 · my card */
S('Grim Bauble_',{triggers:[{on:'etb',self:true,text:'target opponent’s creature gets -2/-2',targets:[{desc:'target creature an opponent controls',filter:(o,x)=>o.t==='card'&&is(C(o.id),'Creature')&&C(o.id).ctrl!==x.ctrl,ai:s=>bestOpp(s.legal,s.pi,c=>chars(c).tg<=2)||s.legal[0]}],
  resolve(x,done){const t=tg(x);if(t)t.mods.push({k:'pt',v:[-2,-2],eot:true});done()}}],
  abilities:[{label:'{2}{B}, {T}, Sacrifice: Surveil 2',cost:{mana:'{2}{B}',tap:true,sac:true},sorcery:true,ai:(c,i)=>G.p[i].hand.length<2,resolve(x,done){surveil(x.ctrl,2,done)}}]});
function surveil(i,n,done){const lib=G.p[i].lib;const top=lib.slice(-n).reverse();if(!top.length)return done();
  chooseCards(i,`Surveil ${n}: choose cards to put into your graveyard.`,top,0,top.length,()=>top.filter(id=>is(C(id),'Land')&&G.p[i].bf.length>5),ids=>{for(const id of ids)move(C(id),'gy');log(`${PN(i)} surveils ${n}, milling ${ids.length}.`);done()})}
S('my card',{resolve(x,done){createToken(x.ctrl,'Grim Bauble_');done()}});

/* 125 · Jonathan Blow's BRAID of Fire */
S("Jonathan Blow's BRAID of Fire",{...saga(Array.from({length:6},()=>(x,d)=>{const n=x.card.cnt.lore||0;addMana(x.ctrl,'R',n);(x.card.burn=x.card.burn||[]).push(G.turn);log(`${PN(x.ctrl)} adds ${'{R}'.repeat(n)}.`);d()})),
  manaBurn:true,note:'Mana burn: unspent mana empties at the end of each step and you lose that much life.'});

/* 126 · Protean Bruce Banner // Protean Hulk */
const HULK=CUBE.cards['Protean Bruce Banner'].back;
registerDef('Protean Hulk__',{m:HULK.mana_cost,t:HULK.type,o:HULK.oracle_text,p:HULK.power,tg:HULK.toughness,c:['G']});
S('Protean Hulk__',{triggers:[{on:'dies',self:true,text:'search for creatures with total mana value 6 or less',resolve(x,done){const i=x.ctrl;let left=6;
  const step=()=>{const ok=G.p[i].lib.filter(id=>is(C(id),'Creature')&&mvOf(C(id))<=left);if(!ok.length){shuffle(G.p[i].lib);return done()}
    chooseCards(i,`Choose a creature with mana value ${left} or less (or none to stop).`,ok,0,1,()=>[ok.map(C).sort((a,b)=>mvOf(b)-mvOf(a))[0].id],ids=>{if(!ids.length){shuffle(G.p[i].lib);return done()}const c=C(ids[0]);left-=mvOf(c);enterBf(c,i);step()})};step()}}]});
S('Protean Bruce Banner',{modes:c=>[{key:'main',label:'Cast Bruce Banner {U}',cost:'{U}',perm:true,extraCost(c,i,cb){c.castHulk=false;cb(true)}},{key:'hulk',label:'Cast Protean Hulk {5}{G}{G}',name:'Protean Hulk',cost:'{5}{G}{G}',perm:true,extraCost(c,i,cb){c.castHulk=true;cb(true)}}],
  abilities:[{label:'{X}{X}, {T}: Draw X cards',cost:{mana:'{X}{X}',tap:true},sorcery:true,ai:(c,i)=>poolCount(i)+G.p[i].bf.length>=6,resolve(x,done){draw(x.ctrl,x.x||0);done()}},
    {label:'{5}{G}{G}: Transform Bruce Banner',cost:{mana:'{5}{G}{G}'},sorcery:true,ai:true,resolve(x,done){if(x.card.zone==='bf'){x.card.became='Protean Hulk__';log(`Bruce Banner gets angry: ${cname(x.card)}!`)}done()}}],
  triggers:[{on:'etb',self:true,cond:c=>c.castHulk,text:'it was the Hulk all along',resolve(x,done){x.card.became='Protean Hulk__';x.card.castHulk=false;done()}}]});

/* 127 · Secret JO Sesh */
S('Secret JO Sesh',{resolve(x,done){draw(x.ctrl,3);done()}});

/* 128 · Fork of Tears */
S('Fork of Tears',{abilities:[{label:'{T}, Sacrifice: search for an Island (a Swamp if you played a land this turn)',cost:{tap:true,sac:true},ai:true,
  resolve(x,done){const sw=G.active===x.ctrl&&G.landsPlayed>0;searchLibrary(x.ctrl,c=>new RegExp(sw?'Swamp':'Island').test(defOf(c.name).faces[0].t),'bf',()=>done())}}]});

/* 129 · Sticking a Fork into an Outlet … */
S("Sticking a Fork into an Outlet as Soon as You're Born Until You Eventually Reincarnate as the Child of a Wealthy Orzhov Aristocrat",{
  targets:[{desc:'target creature you control',filter:(o,x)=>o.t==='card'&&is(C(o.id),'Creature')&&C(o.id).ctrl===x.ctrl,harm:false,ai:s=>bestOwn(s.legal,s.pi,c=>botValue(c)<4)||bestOwn(s.legal,s.pi)}],
  triggers:[{on:'step',cond:(c,d)=>d.step==='upkeep'&&d.active===c.ctrl&&c.attached!=null,text:'reincarnate',resolve(x,done){const a=x.card,t=C(a.attached);if(!t||t.zone!=='bf')return done();
    sacrifice(t);glorpLook(x.ctrl,revealUntil(x.ctrl,c=>is(c,'Creature')),()=>{const lib=G.p[x.ctrl].lib,rest=[];let hit=null;while(lib.length){const c=C(lib[lib.length-1]);if(is(c,'Creature')){hit=c;break}move(c,'rev');rest.push(c)}
    if(hit){log(`${PN(x.ctrl)} reveals ${cname(hit)}.`);enterBf(hit,x.ctrl)}for(const c of shuffle(rest))move(c,'lib',null,false);
    if(hit&&a.zone==='bf'){a.attached=hit.id;log(`${cname(a)} moves to ${cname(hit)}.`)}done()})}}]});

/* 130 · Fake Smiling and Checking Your Watch … */
const FAKE='Fake Smiling and Checking Your Watch as You Visit Your Ailing Parent (The King) in Hospital';
S(FAKE,{conspiracy:true,gameStart(c,done){if(c.zone!=='ex'){move(c,'ex');c.cnt.time=7;log(`${cname(c)} starts conspirasuspended with 7 time counters.`)}done()},
  triggers:[{on:'step',zone:'ex',cond:(c,d)=>d.step==='upkeep'&&d.active===c.owner&&c.cnt.time>0,text:'remove a time counter',resolve(x,done){const c=x.card;addCounter(c,'time',-1);
    log(`${cname(c)}: ${c.cnt.time||0} time counter${c.cnt.time===1?'':'s'} left.`);if(!c.cnt.time){move(c,'cmd');G.monarch=c.owner;log(`${PN(c.owner)} becomes the monarch.`)}done()}}]});

/* 131 · Little Freakers */
S('Little Freakers',{
  triggers:[{on:'loseLife',cond:(c,d)=>d.pi===c.ctrl&&G.active===c.ctrl&&G.p[c.ctrl].freakTurn!==G.turn&&(G.p[c.ctrl].freak||0)<4,text:'your freak increases',resolve(x,done){const p=G.p[x.ctrl];if(p.freakTurn===G.turn)return done();p.freakTurn=G.turn;p.freak=Math.min(4,(p.freak||0)+1);log(`${PN(x.ctrl)}'s freak is now ${p.freak}${p.freak===4?' (max freak!)':''}.`);done()}}],
  abilities:[{mana:true,label:'{T}: Add {B} or {R} (1 damage to you)',cost:{tap:true},opts:['B','R'],after(c){dealDamage(c,{t:'player',p:c.ctrl},1)}},
    {label:'Max freak — Exhaust — {0}, {T}: Create a Freaky Pizza',cost:{tap:true},ai:true,can:(c,i)=>(G.p[i].freak||0)>=4&&!c.exhausted,resolve(x,done){x.card.exhausted=true;createToken(x.ctrl,'Freaky Pizza Token_');done()}}]});

/* 132 · By Dr. Seuss */
S('By Dr. Seuss',{...saga([(x,d)=>{createToken(x.ctrl,'Fish Token________');d()},(x,d)=>{createToken(x.ctrl,'Fish Token________');d()}]),
  abilities:[{label:'{R}: fish',cost:{mana:'{R}'},ai:true,resolve(x,done){createToken(x.ctrl,'Fish Token________');done()}},{label:'{U}: fish',cost:{mana:'{U}'},ai:true,resolve(x,done){createToken(x.ctrl,'Fish Token________');done()}}]});
S('Fish Token________',{charMod(s,c,ch){if(s===c)ch.cols=['U']}});

/* 133 · The Aetherspark, Skewered On A Jitte */
const rmLoy=(c,i,cb)=>{addCounter(c,'loyalty',-1);if(!c.cnt.loyalty)c.cnt.loyalty=0;cb(true)};
const sparkEq=c=>c.attached!=null&&C(c.attached)&&C(c.attached).zone==='bf'?C(c.attached):null;
S('The Aetherspark, Skewered On A Jitte',{
  abilities:[pw(1,'Attach this to target creature you control',(x,done)=>{const t=tg(x);if(t&&x.card.zone==='bf'){x.card.attached=t.id;log(`${cname(x.card)} is attached to ${cname(t)}.`)}done()},[{desc:'target creature you control',filter:(o,x)=>o.t==='card'&&is(C(o.id),'Creature')&&C(o.id).ctrl===x.ctrl,harm:false,ai:s=>bestOwn(s.legal,s.pi)}]),
    {label:'-X: Draw X cards',sorcery:true,loyalty:0,can:(c,i)=>c.pwUsed!==G.turn&&(c.cnt.loyalty||0)>0,ai:(c,i)=>(c.cnt.loyalty||0)>=5,
      instantEffect(c,i,t,done){const L=c.cnt.loyalty||0;chooseMode(i,'Choose X.',Array.from({length:L},(_,k)=>String(k+1)),Math.max(0,L-2),k=>{c.pwUsed=G.turn;addCounter(c,'loyalty',-(k+1));const n=k+1;
        pushStack({sid:++G.sidc,kind:'ability',src:c.id,ctrl:i,name:chars(c).name,fn:(x,d)=>{draw(i,n);d()},targets:[]},done)})}},
    {label:'Remove a loyalty counter: equipped creature gets +2/+2',cost:{extra:rmLoy},can:c=>(c.cnt.loyalty||0)>0&&!!sparkEq(c),ai:c=>(G.attackers||[]).includes(c.attached),resolve(x,done){const e=sparkEq(x.card);if(e)e.mods.push({k:'pt',v:[2,2],eot:true});done()}},
    {label:'Remove a loyalty counter: target creature gets -1/-1',cost:{},can:c=>(c.cnt.loyalty||0)>0,ai:(c,i)=>ownCreatures(1-i).some(x=>chars(x).tg-x.dmg<=1),
      targets:[{...T.creature,ai:s=>bestOpp(s.legal,s.pi,c=>chars(c).tg-c.dmg<=1)}],cost:{extra:rmLoy},resolve(x,done){const t=tg(x);if(t)t.mods.push({k:'pt',v:[-1,-1],eot:true});done()}},
    {label:'Remove a loyalty counter: you gain 2 life',cost:{},can:c=>(c.cnt.loyalty||0)>0,ai:(c,i)=>G.p[i].life<6,cost:{extra:rmLoy},resolve(x,done){lifeChange(x.ctrl,2);done()}}],
  triggers:[{on:'damage',cond:(c,d)=>c.attached!=null&&d.src&&d.src.id===c.attached&&d.n>0,text:'loyaltylink',resolve(x,done){if(x.card.zone==='bf'){addCounter(x.card,'loyalty',x.data.n);log(`${cname(x.card)} gets ${x.data.n} loyalty.`)}done()}}]});

/* 134 · DIEa's CraDEATH */
S("DIEa's CraDEATH",{abilities:[{mana:true,label:'{T}: Add {B} for each creature card in your graveyard',cost:{tap:true},opts:['B'],can:(c,i)=>G.p[i].gy.some(id=>is(C(id),'Creature')),
  produce(c,i){addMana(i,'B',G.p[i].gy.filter(id=>is(C(id),'Creature')).length)},produceLabel:'{B} per creature card'}]});

/* 135 · FEEL MY RATH */
S('FEEL MY RATH',{resolve(x,done){G.furnace=true;log('Everyone planeswalks to Stronghold Furnace. Damage is doubled from now on.');
  const chaos=k=>{if(k>=3)return done();log('Chaos ensues!');chooseTargets(x.ctrl,[anyDmgSpec(2)],{ctrl:x.ctrl,label:'Stronghold Furnace'},t=>{if(t)dealDamage(null,t[0],1);chaos(k+1)})};chaos(0)}});


/* ===== 136–160 ===== */
function gainControl(c,i,eot){if(c.zone!=='bf'||c.ctrl===i)return;if(perms().some(s=>s.ctrl===c.ctrl&&sc(s).cantLoseControl)){log(`${PN(c.ctrl)} can't lose control of ${cname(c)}.`);return}const a=G.p[c.ctrl].bf;a.splice(a.indexOf(c.id),1);if(eot)c.ctrlBack={p:c.ctrl,turn:G.turn};c.ctrl=i;G.p[i].bf.push(c.id);c.sick=true;log(`${PN(i)} gains control of ${cname(c)}.`)}
function freeCast(i,c,done,opts={}){const ms=castModes(c).filter(m=>!m.fromGy);if(!ms.length){log(`${cname(c)} can't be cast.`);return done(false)}
  const go=m=>{const fin=tgts=>{const from=c.zone;move(c,'stack');const item={sid:++G.sidc,kind:'spell',src:c.id,ctrl:i,name:m.name||m.label.replace(/^Cast /,'').replace(/ \{.*$/,''),mode:m.key,perm:m.perm,targets:tgts||[],x:0,face:m.face,exileAfter:m.exileAfter||opts.exileAfter,numMod:opts.numMod};
      G.spellsTurn++;G.p[i].spells=(G.p[i].spells||0)+1;pushStack(item,()=>{emit('cast',{card:c,ctrl:i,mode:m.key,types:parseType(defOf(c.name).faces[m.face||0].t).types,from});done(true)})};
    if(m.targets)chooseTargets(i,m.targets,{ctrl:i,label:m.name||chars(c).name,src:c.id},t=>{if(!t){log('No legal targets.');return done(false)}fin(t)});else fin(null)};
  if(ms.length===1)return go(ms[0]);chooseMode(i,`Cast ${chars(c).name}: choose how.`,ms.map(m=>m.label),0,k=>go(ms[k]))}
const exhaust=(c,i,cb)=>{c.exhausted=true;cb(true)};
function undoDraw(i,c){if(c.zone!=='hand')return false;move(c,'lib');G.p[i].drawn=Math.max(0,(G.p[i].drawn||1)-1);return true}
function castTransformed(i,c,done){const f=defOf(c.name).faces[1];if(!f){log(`${cname(c)} has no back face.`);return done(false)}
  move(c,'stack');const item={sid:++G.sidc,kind:'spell',src:c.id,ctrl:i,name:f.n,mode:'back',perm:true,targets:[],x:0,face:1};
  G.spellsTurn++;G.p[i].spells=(G.p[i].spells||0)+1;log(`${PN(i)} casts ${esc(f.n)} transformed.`);pushStack(item,()=>{emit('cast',{card:c,ctrl:i,mode:'back',types:parseType(f.t).types,from:'ex'});done(true)})}
const playerOppSpec={...T.player,ai:s=>({t:'player',p:1-s.pi})};

/* 136 · Murders at Karlov Manor Wolf */
S('Clue Token_',{abilities:[{label:'{2}, Sacrifice: Draw a card',cost:{mana:'{2}',sac:true},ai:(c,i)=>G.p[i].hand.length<3,resolve(x,done){draw(x.ctrl,1);done()}}]});
S('Murders at Karlov Manor Wolf',{triggers:[{on:'dies',self:true,cond:(c,d)=>!G.p[d.card.ctrl].bf.some(id=>C(id).name==='Clue Token_'),text:'just one more thing…',
  resolve(x,done){const c=x.card;if(c.zone!=='gy')return done();enterBf(c,c.owner,{why:'suspected'});c.suspected=true;createToken(c.owner,'Clue Token_');done()}}]});

/* 137 · Joven's Attack Ferret */
S("Joven's Attack Ferret",{triggers:[{on:'etb',self:true,text:'fights target nonland permanent',targets:[{desc:'target nonland permanent',filter:o=>o.t==='card'&&!is(C(o.id),'Land'),ai:s=>bestOpp(s.legal,s.pi,c=>!is(c,'Creature')||chars(c).tg<=2)}],
  resolve(x,done){const t=tg(x),f=x.card;if(!t||f.zone!=='bf')return done();if(is(t,'Creature'))fight(f,t);else dealDamage(f,{t:'card',id:t.id},chars(f).p);done()}},
  {on:'damage',cond:(c,d)=>d.src&&d.src.id===c.id&&d.n>0&&d.target.t==='card'&&C(d.target.id)&&C(d.target.id).zone==='bf'&&!is(C(d.target.id),'Creature'),text:'deathtouch for noncreature permanents',resolve(x,done){const t=C(x.data.target.id);if(t&&t.zone==='bf'&&!is(t,'Creature'))destroy(t);done()}}]});

/* 138 · Ace Landing Space */
const isAce=c=>chars(c).sub.includes('Pilot')||hasKw(c,'flying')||numPT(face(c).p)===1||numPT(face(c).tg)===1;
S('Ace Landing Space',{asEnters(c,i,go){const aces=[...G.p[i].bf,...G.p[i].hand].map(C).filter(x=>x!==c&&parseType(face(x).t).types.includes('Creature')&&isAce(x));
  if(!aces.length){c.enterTapped=true;return go()}yesno(i,`Behold an ace creature (${chars(aces[0]).name}) so it enters untapped?`,true,y=>{if(!y)c.enterTapped=true;else log(`${PN(i)} beholds ${cname(aces[0])}.`);go()})},
  onEnter(c){if(c.enterTapped){c.tapped=true;c.enterTapped=false}},
  abilities:[{mana:true,label:'{T}: Add {P}, {W}, {C} or {B}',cost:{tap:true},opts:['P','W','C','B']}],modeMod(s,c,modes){if(c.owner!==s.ctrl||s.zone!=='bf')return modes;return modes.filter(m=>!/offspring/i.test(m.label))}});

/* 139 · Recorporealize */
S('Recorporealize',{targets:[{desc:'target nonland card you own',filter:(o,x)=>o.t==='card'&&C(o.id).owner===x.ctrl&&['gy','ex','bf','hand'].includes(C(o.id).zone)&&!is(C(o.id),'Land'),zone:'any',harm:false,ai:s=>s.legal.filter(o=>C(o.id).zone==='gy').sort((a,b)=>mvOf(C(b.id))-mvOf(C(a.id)))[0]||s.legal[0]}],
  aiSkip:(c,i)=>!G.p[i].gy.some(id=>!is(C(id),'Land')&&mvOf(C(id))>=3),
  resolve(x,done){const t=tg(x);if(!t)return done();log(`${cname(t)} goes back into a pack, gets drafted, shuffled in, drawn and cast.`);if(t.zone!=='hand')move(t,'hand');freeCast(x.ctrl,t,()=>done())}});

/* 140 · Winded Heath */
S('Winded Heath',{abilities:[{label:'Exhaust — Pay 1 life: search for a Forest or Plains card',cost:{life:1,extra:exhaust},can:c=>!c.exhausted,ai:true,
  resolve(x,done){searchLibrary(x.ctrl,c=>/Forest|Plains/.test(defOf(c.name).faces[0].t),'bf',()=>done())}}]});

/* 141 · Freak Attack */
S('Freak Attack',{abilities:[{label:'{0}{R}: put a creature card from your hand into play as a 1/1 flier with deathtouch',cost:{mana:'{0}{R}'},can:(c,i)=>G.p[i].hand.some(id=>is(C(id),'Creature')),ai:(c,i)=>sorcerySpeed(i),
  instantEffect(c,i,t,done){const cr=G.p[i].hand.filter(id=>is(C(id),'Creature'));pickOwn(i,'Choose a creature card from your hand.',cr,x=>{if(!x)return done();
    enterBf(x,i,{why:'(freak attack)'});x.base={p:1,tg:1};x.sick=false;x.mods.push({k:'kw',v:'flying'},{k:'kw',v:'deathtouch'});
    delayed(c,i,'Freak Attack','step',(y,d)=>{if(x.zone==='bf')sacrifice(x);d()},d=>d.step==='end');done()},false)}}]});

/* 142 · Carp DM */
S('Carp DM',{exileAfter:true,targets:[{...T.creature,harm:false,ai:s=>bestOwn(s.legal,s.pi)}],aiSkip:(c,i)=>!ownCreatures(i).length,
  resolve(x,done){const t=tg(x);if(t)t.tapped=false;G.extraCombat=(G.extraCombat||0)+1;if(!x.card.token)x.card.paradigm=true;log('There will be an additional combat and main phase.');done()},
  triggers:[{on:'step',zone:'ex',cond:(c,d)=>c.paradigm&&d.step==='main2'&&d.active===c.owner&&!G.carpUsed?.[G.turn+':'+c.id],text:'Delayed Paradigm: you may cast a copy',resolve(x,done){const i=x.card.owner;(G.carpUsed=G.carpUsed||{})[G.turn+':'+x.card.id]=1;paradigmCopy(x.card,i,false,done)}}]});

/* 143 · What's this? */
S("What's this? <HC9>",{targets:[{...T.spell,ai:s=>s.legal.find(o=>stackItem(o.sid).ctrl!==s.pi)}],aiCounter:(c,i)=>oppSpellOnStack(i),
  resolve(x,done){const s=stackItem(x.targets[0].sid);if(!s)return done();G.stack.splice(G.stack.indexOf(s),1);const c=C(s.src);if(!s.copy){move(c,'hand');log(`${cname(c)} is picked up and returned to its owner’s hand.`)}else log(`${esc(s.name)} is picked up and vanishes.`);done()}});

/* 144 · Ancestral Craving_ */
S('Ancestral Craving_',{targets:[{...T.player,harm:false,ai:s=>({t:'player',p:s.pi})}],aiSkip:(c,i)=>G.p[i].life<8,resolve(x,done){const p=x.targets[0].p;draw(p,3);lifeChange(p,-3);done()}});

/* 145 · Sneaky Lotus */
const unblockedAtk=i=>G.p[i].bf.map(C).filter(c=>c.att&&!c.blocked&&!G.p.some(p=>p.bf.some(id=>C(id).blk===c.id)));
S('Sneaky Lotus',{abilities:[{zone:'hand',label:'Ninjutsu {0}',cost:{},can:(c,i)=>G.active===i&&['block','fsdmg','dmg','eoc'].includes(STEPS[G.step]?.id)&&unblockedAtk(i).length>0,ai:true,
    instantEffect(c,i,t,done){pickOwn(i,'Return an unblocked attacker to hand.',unblockedAtk(i).map(x=>x.id),a=>{if(!a)return done();bounce(a);enterBf(c,i,{tapped:true,why:'(ninjutsu)'});done()})}},
  {mana:true,label:'{T}, Sacrifice: Add three mana of any one color',cost:{tap:true,sac:true},opts:COLORS,amount:3}]});

/* 146 · Parallax Dave */
S('Parallax Dave',{abilities:[pw(-1,'Exile target creature until Dave leaves the battlefield',(x,done)=>{const t=tg(x);if(t&&x.card.zone==='bf'){exile(t,'by Parallax Dave');(x.card.held=x.card.held||[]).push(t.id)}done()},[{...T.creature,ai:s=>bestOpp(s.legal,s.pi)}])],
  triggers:[{on:'ltb',self:true,text:'the exiled creatures return',resolve(x,done){const c=x.card;for(const id of c.held||[]){const t=C(id);if(t&&t.zone==='ex')enterBf(t,t.owner)}c.held=[];done()}}]});

/* 147 · Antimatter Counterspell */
S('Antimatter Counterspell',{targets:[{...T.spell,ai:s=>s.legal.find(o=>stackItem(o.sid).ctrl!==s.pi)}],aiCounter:(c,i)=>oppSpellOnStack(i),resolve(x,done){counter(x.targets[0].sid,'Antimatter Counterspell');done()}});

/* 148 · andscape Painter // Vibrant Idea // Scan the Clouds // Coil and Catch */
const PAINT='andscape Painter // Vibrant Idea // Scan the Clouds // Coil and Catch';
S(PAINT,{oneFace:true,entersPrepared:true,
  modes:c=>[{key:'main',label:'Cast andscape Painter {1}{U}',name:'andscape Painter',cost:'{1}{U}',perm:true},
    {key:'adv',label:'Cast Scan the Clouds {1}{U} (adventure)',name:'Scan the Clouds',cost:'{1}{U}',instant:true,exileAfter:true,aiSkip:()=>true,resolve(x,done){x.card.adventure=true;x.card.castFromEx=true;log(`${cname(x.card)} goes on an adventure.`);done()}},
    {key:'omen',label:'Cast Coil and Catch {3}{U} (omen)',name:'Coil and Catch',cost:'{3}{U}',instant:true,resolve(x,done){draw(x.ctrl,3);const h=G.p[x.ctrl].hand;chooseCards(x.ctrl,'Discard a card.',[...h],1,1,()=>botDiscard(x.ctrl,1),ids=>{if(ids[0])discard(C(ids[0]));
      const c=x.card;if(c.zone==='stack'){move(c,'lib');shuffle(G.p[c.owner].lib);log(`${cname(c)} is shuffled into its owner's library.`)}done()})}}],
  prep:{cost:'{4}{U}',resolve(x,done){draw(x.ctrl,2);done()}},
  abilities:[{zone:'ex',label:'Play Painted andscape (land) from adventure',cost:{},can:(c,i)=>c.adventure&&sorcerySpeed(i)&&G.landsPlayed<1+(G.extraLands||0),ai:true,
    instantEffect(c,i,t,done){G.landsPlayed++;c.adventure=false;c.became='Painted andscape_';enterBf(c,i,{tapped:true});done()}}],
  note:'Scan the Clouds sends it on an adventure: from exile you may cast the creature or Omen, or play the land (it enters tapped).'});
registerDef('Painted andscape_',{t:'Land',o:'{T}: Add {U}.'});
S('Painted andscape_',{abilities:[{mana:true,label:'{T}: Add {U}',cost:{tap:true},opts:['U']}]});
// spells cast from adventure exile
(()=>{const s=SCRIPTS[PAINT];const m0=s.modes;s.modes=c=>m0(c).filter(m=>c.zone!=='ex'||!c.adventure||m.key!=='adv')})();

/* 149 · Air Sable */
S('Air Sable',{triggers:[{on:'dies',self:true,text:'draw a card',resolve(x,done){draw(x.ctrl,1);done()}}]});

/* 150 · Fibonacci */
function fibMonster(x,done){const ts=x.targets.map(o=>o&&o.t==='card'?C(o.id):null).filter(c=>c&&c.zone==='bf');if(!ts.length)return done();
  const p=ts.reduce((s,c)=>s+(chars(c).p||0),0),tg=ts.reduce((s,c)=>s+(chars(c).tg||0),0);const types=[...new Set(ts.flatMap(c=>chars(c).types))];const sub=[...new Set(ts.flatMap(c=>chars(c).sub))];
  const kws=[...new Set(ts.flatMap(c=>[...chars(c).kw]))];
  createToken(x.ctrl,"Fibonacci's Monster",1,{base:{p,tg},mods:[{k:'types',v:types,sub},...kws.map(k=>({k:'kw',v:k}))],after:t=>{t.blended=ts.map(c=>c.became||c.name)}});done()}
const fibSpec={desc:'up to two other target creatures',filter:(o,x)=>o.t==='card'&&is(C(o.id),'Creature')&&C(o.id).name!=='Fibonacci',harm:false,optional:true,ai:s=>bestOwn(s.legal,s.pi)||bestOpp(s.legal,s.pi)};
S('Fibonacci',{triggers:[{on:'etb',self:true,text:"create Fibonacci's Monster",targets:[fibSpec,{...fibSpec,distinct:true}],resolve:fibMonster},{on:'attacks',self:true,text:"create Fibonacci's Monster",targets:[fibSpec,{...fibSpec,distinct:true}],resolve:fibMonster}]});
S("Fibonacci's Monster",{grant:SCRIPTS['Food Token_____'].grant});

/* 151 · Lions // Savannah_ */
S('Lions',{});

/* 152 · The Fire Swamp */
registerDef('Rat',{...CUBE.cards['Rat'],t:'Token Creature — Rat',p:'-3',tg:'5',c:['B'],o:'This creature can’t block.'});
S('The Fire Swamp',{asEnters(c,i,go){yesno(i,'Promise a gift: an opponent gets a -3/5 Rat that can’t block? (If not, this enters tapped.)',true,y=>{if(y){c.gift=true}else c.enterTapped=true;go()})},
  onEnter(c){if(c.enterTapped){c.tapped=true;c.enterTapped=false}if(c.gift){c.gift=false;createToken(1-c.ctrl,'Rat')}}});

/* 153 · This Goblin Took the Crown */
S("This Goblin Took the Crown (It's His Now)",{alwaysAttacks:true,
  triggers:[{on:'step',cond:(c,d)=>d.step==='end'&&d.active===c.ctrl,text:'the monarch draws a card',resolve(x,done){draw(x.ctrl,1);done()}},
    {on:'combatDamagePlayer',cond:(c,d)=>d.player===c.ctrl&&d.card&&C(d.card.id)?.ctrl!==c.ctrl,text:'the crown changes hands',resolve(x,done){const s=C(x.data.card.id);if(s)gainControl(x.card,s.ctrl);done()}}],
  onEnter(c){if(G.monarch!=null){log('All other monarch designations are removed.');G.monarch=null}}});

/* 154 · Fishing Through Time // Solve World Hunger */
S('Fishing Through Time // Solve World Hunger',{modes:c=>[
  {key:'main',label:'Cast Fishing Through Time {1}{W}',name:'Fishing Through Time',cost:'{1}{W}',instant:true,resolve(x,done){createToken(x.ctrl,'Fish Token________');createToken(x.ctrl,'Food Token_');createToken(x.ctrl,'Clue Token_');done()}},
  {key:'aft',label:'Cast Solve World Hunger {X}{X}{U} (aftermath)',name:'Solve World Hunger',cost:'{X}{X}{U}',fromGy:true,exileAfter:true,face:1,can:(c,i)=>c.zone==='gy',
    resolve(x,done){const n=x.x||0;for(let k=0;k<n;k++)G.extra.unshift({p:x.ctrl,yummy:true});log(`${PN(x.ctrl)} will take ${n} extra Yummy turn${n===1?'':'s'}.`);done()}}]});

/* 155 · Co(r)pse of Trees */
S('Co(r)pse of Trees',{
  onEnter(c){if(c.uncleaved){c.base={p:4,tg:2};c.mods.push({k:'addtypes',v:['Creature']},{k:'kw',v:'decayed'})}},
  abilities:[{zone:'gy',label:'Escape {2}{B/G}{B/G}, exile two other cards from your graveyard',cost:{mana:'{2}{B/G}{B/G}',extra(c,i,cb){const o=G.p[i].gy.filter(id=>id!==c.id);if(o.length<2)return cb(false);chooseCards(i,'Exile two other cards from your graveyard.',o,2,2,()=>o.slice(0,2),ids=>{ids.forEach(id=>exile(C(id)));cb(true)})}},
    sorcery:true,can:(c,i)=>G.p[i].gy.length>=3,ai:true,resolve(x,done){const c=x.card;if(c.zone!=='gy')return done();c.uncleaved=true;enterBf(c,x.ctrl,{why:'(escaped, uncleaved)'});done()}}],
  triggers:[{on:'attacks',self:true,cond:c=>hasKw(c,'decayed'),text:'decayed',resolve(x,done){const c=x.card;delayed(c,x.ctrl,'Decayed','step',(y,d)=>{if(c.zone==='bf')sacrifice(c);d()},d=>d.step==='eoc');done()}}]});

/* 156 · a patch of dirt with a black lotus growing on it */
S('a patch of dirt with a black lotus growing on it',{abilities:[{mana:true,label:'{T}, Sacrifice: Add three mana of any one color',cost:{tap:true,sac:true},opts:COLORS,amount:3}]});

/* 157 · The Grinch */
S('The Grinch',{triggers:[{on:'cast',cond:(c,d)=>d.ctrl===c.ctrl&&(d.types||[]).includes('Creature'),text:'steal the gift',resolve(x,done){log(`${cname(x.card)} steals the gift.`);draw(x.ctrl,1);done()}}]});

/* 158 · Down the Rabbit Hole … */
const RABBIT=[['Down the Rabbit Hole','{1}{W}'],['Through the Looking Glass','{1}{U}'],['Into the Woods','{1}{B}'],['Over the Hills','{1}{R}'],['Up the Beanstalk','{1}{G}'],['Out of this World','{1}{P}']];
const crime=(i)=>{const it=G.stack[G.stack.length-1];return it&&it.ctrl===i&&(it.targets||[]).some(o=>o&&(o.t==='player'?o.p!==i:o.t==='card'?C(o.id).ctrl!==i:false))};
const RABBIT_COND=[(c,d)=>mvOf(d.card)<=1&&once(c),(c,d)=>G.active!==c.ctrl,(c,d)=>crime(c.ctrl)&&once(c),(c,d)=>G.p[c.ctrl].hand.length===0&&once(c),(c,d)=>mvOf(d.card)>=5,(c,d)=>chars(d.card).cols.includes('P')];
function once(c){if(c.rabbitTurn===G.turn)return false;c.rabbitTurn=G.turn;return true}
S('Down the Rabbit Hole // Through the Looking Glass // Into the Woods',{oneFace:true,
  modes:c=>RABBIT.map(([n,m],k)=>({key:'r'+k,label:`Cast ${n} ${m}`,name:n,cost:m,perm:true,face:k<3?k:0,extraCost(c,i,cb){c.rabbit=k;cb(true)}})),
  onEnter(c){if(c.rabbit>=3)c.rabbitBack=RABBIT[c.rabbit][0]},
  triggers:[{on:'etb',self:true,text:'draw a card',resolve(x,done){draw(x.ctrl,1);done()}},
    {on:'cast',cond:(c,d)=>d.ctrl===c.ctrl&&RABBIT_COND[c.rabbit??0](c,d),text:'draw a card',resolve(x,done){draw(x.ctrl,1);done()}}],
  note:'Cast as any of its six enchantments (three on the back).'});

/* 159 · Unlock Your Chakras */
const DOORS=[['Crown','{1}','ward {2}'],['Third Eye','{U}','curiosity'],['Throat','{W}','lifelink'],['Heart','{B}','persist'],['Solar Plexus','{R}','menace'],['Sacral','{P}','offspring'],['Root','{G}','trample']];
S('Unlock Your Chakras',{
  charMod(s,c,ch){if(s.attached!==c.id)return;const d=s.doors||[];for(const k of d){const kw=DOORS[k][2];if(['lifelink','persist','menace','trample'].includes(kw))ch.kw.add(kw)}if(d.length>=7){ch.p=10;ch.tg=10;if(!ch.sub.includes('Avatar'))ch.sub.push('Avatar')}},
  abilities:DOORS.map(([n,m,kw],k)=>({label:`${n} — ${m}: unlock (${kw})`,cost:{mana:m},can:c=>c.attached!=null&&!(c.doors||[]).includes(k),ai:true,
    resolve(x,done){const a=x.card;(a.doors=a.doors||[]).push(k);const t=C(a.attached);log(`${n} door unlocked (${a.doors.length}/7).`);
      if(kw==='offspring'&&t&&t.zone==='bf')tokenCopy(t.ctrl,t,{mods:[{k:'setpt',v:[1,1]}]});done()}})),
  triggers:[{on:'damage',cond:(c,d)=>c.attached!=null&&(c.doors||[]).includes(1)&&d.src&&d.src.id===c.attached&&d.target.t==='player',text:'curiosity: draw a card',resolve(x,done){draw(x.ctrl,1);done()}}],
  ward:undefined});
(()=>{const w0=wardOf;wardOf=function(c){const a=perms().find(s=>s.name==='Unlock Your Chakras'&&s.attached===c.id&&(s.doors||[]).includes(0));return a?{cost:'{2}'}:w0(c)}})();

/* 160 · Glorpian Zetaglorph */
S('Glorpian Zetaglorph',{gameStart(c,done){const t=c.owner===0?G.opts.zeta:G.opts.oppZeta||null;if(t&&!c.zetaFrom){c.name=t;c.zetaFrom='Glorpian Zetaglorph';log(`${PN(c.owner)}'s Glorpian Zetaglorph is a copy of ${defOf(t).faces[0].n}.`)}done()}});
const ZETA=c=>c.zetaFrom==='Glorpian Zetaglorph';


/* ===== 161–185 ===== */
function crewAbility(n,after){return{label:`Crew ${n}`,cost:{},can:(c,i)=>ownCreatures(i).filter(x=>x!==c&&!x.tapped).reduce((t,x)=>t+Math.max(0,chars(x).p||0),0)>=n,ai:(c,i)=>sorcerySpeed(i)&&!is(c,'Creature'),
  instantEffect(c,i,t,done){const cr=ownCreatures(i).filter(x=>x!==c&&!x.tapped);const tot=cr.reduce((s,x)=>s+Math.max(0,chars(x).p||0),0);if(tot<n){log('Not enough untapped power to crew.');return done()}
    chooseCards(i,`Tap creatures with total power ${n} or more to crew.`,cr.map(x=>x.id),1,cr.length,()=>{const o=[];let s=0;for(const x of [...cr].sort((a,b)=>chars(a).p-chars(b).p)){if(s>=n)break;o.push(x.id);s+=chars(x).p}return o},ids=>{
      const s=ids.reduce((q,id)=>q+Math.max(0,chars(C(id)).p||0),0);if(s<n){log('Not enough power.');return done()}ids.forEach(id=>C(id).tapped=true);
      if(!is(c,'Creature'))c.mods.push({k:'addtypes',v:['Creature'],eot:true});c.crewedTurn=G.turn;log(`${cname(c)} is crewed.`);emit('crewed',{card:c});if(after)after(c,i);done()})}}}

/* 161 · Bass Pro Shop Pyramid Scheme */
S('Bass Pro Shop Pyramid Scheme',{abilities:[{mana:true,label:'{T}, gift a tapped Fish: Add {U} for each Fish',cost:{tap:true},opts:['U'],
  produce(c,i){createToken(1-i,'Fish Token_',1,{tapped:true});const n=perms().filter(x=>chars(x).sub.includes('Fish')).length;addMana(i,'U',n)},produceLabel:'{U} per Fish'}]});

/* 162 · The World Trade Center */
S('The World Trade Center',{onEnter(c){c.towers=2},abilities:[{mana:true,label:'{T}: Add {C}, lose 1 life per Tower',cost:{tap:true},opts:['C'],after(c){const n=c.towers??2;if(n)lifeChange(c.ctrl,-n)}}],
  attackableBy:(b,c)=>is(c,'Vehicle')&&hasKw(c,'flying'),attackedHit(b,src,n){b.towers=Math.max(0,(b.towers??2)-1);log(`${cname(b)} loses a Tower (${b.towers} left).`)}});

/* 163 · onehaven */
S('onehaven',{abilities:[{mana:true,label:'{T}: Add {1}',cost:{tap:true},opts:['C']},
  {label:'{T}: target 1 or one gets +1/+1 until end of turn',cost:{tap:true},targets:[{desc:'target creature with power or toughness 1',filter:o=>o.t==='card'&&is(C(o.id),'Creature')&&(chars(C(o.id)).p===1||chars(C(o.id)).tg===1),harm:false,ai:s=>bestOwn(s.legal,s.pi)}],
    resolve(x,done){const t=tg(x);if(t)t.mods.push({k:'pt',v:[1,1],eot:true});done()}}]});

/* 164 · Yoink! */
S('Yoink!',{targets:[{desc:'target activated or triggered ability',filter:o=>o.t==='stack'&&stackItem(o.sid)&&stackItem(o.sid).kind!=='spell',ai:s=>s.legal.find(o=>stackItem(o.sid).ctrl!==s.pi)}],aiCounter:(c,i)=>G.stack.some(s=>s.kind!=='spell'&&s.ctrl!==i),
  resolve(x,done){const s=stackItem(x.targets[0].sid);if(s){G.stack.splice(G.stack.indexOf(s),1);const a=mkCard('Ability_',x.ctrl,'hand');G.p[x.ctrl].hand.push(a.id);a.yoinked={...s};log(`${PN(x.ctrl)} yoinks ${esc(s.name)}'s ability into their hand.`)}draw(x.ctrl,1);done()}});
S('Ability_',{flash:true,resolve(x,done){const y=x.card.yoinked;if(!y){log('The Ability does nothing.');return done()}const r=y.fn||resolverOf(y);if(!r)return done();let sp=[];try{sp=targetSpecs(y)||[]}catch(e){sp=[]}
  if(sp.length&&(y.targets||[]).length)return chooseTargets(x.ctrl,sp,{ctrl:x.ctrl,label:dname(y.name),src:y.src},tg=>{if(!tg){log('The Ability has no legal targets.');return done()}r(mkCtx({...y,ctrl:x.ctrl,targets:tg}),done)});
  r(mkCtx({...y,ctrl:x.ctrl}),done)}});

/* 165 · Destroying Angel */
S('Food? Token',{abilities:[{label:'{2}, {T}, Sacrifice: gain 3 life. You lose the game.',cost:{mana:'{2}',tap:true,sac:true},ai:()=>false,resolve(x,done){lifeChange(x.ctrl,3);log(`${PN(x.ctrl)} loses the game. (It was not food.)`);G.p[x.ctrl].lost=true;done()}}]});
S('Destroying Angel',{triggers:[{on:'etb',self:true,text:'destroy target permanent',targets:[{...T.perm,ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(t){const p=t.ctrl;destroy(t);createToken(p,'Food? Token')}done()}},
  {on:'combatDamagePlayer',cond:(c,d)=>d.card.id===c.id,text:'toxic 3',resolve(x,done){const p=x.data.player;G.p[p].poison=(G.p[p].poison||0)+3;log(`${PN(p)} gets 3 poison counters (${G.p[p].poison}).`);done()}}]});

/* 166 · Loamhands */
S('Loamhands',{aiSkip:(c,i)=>G.p[i].bf.filter(id=>is(C(id),'Land')).length<3,resolve(x,done){const i=x.ctrl;const ld=G.p[i].bf.filter(id=>is(C(id),'Land'));
  pickOwn(i,'Sacrifice a land.',ld,l=>{if(!l)return done();const n=l.name;sacrifice(l);for(let k=0;k<7;k++){const c=mkCard(n,i,'hand');c.token=true;G.p[i].hand.push(c.id)}log(`${PN(i)} draws seven copies of ${esc(defOf(n).faces[0].n)}.`);done()},false)}});

/* 167 · Ginker */
S('Ginker',{extraCost(c,i,cb){const cr=ownCreatures(i).map(x=>x.id);if(!cr.length)return cb(false);pickOwn(i,'Sacrifice a creature to cast Ginker.',cr,x=>{if(!x)return cb(false);sacrifice(x);cb(true)})},
  aiSkip:(c,i)=>!ownCreatures(i).some(x=>x.token||botValue(x)<3),resolve(x,done){searchLibrary(x.ctrl,c=>is(c,'Creature'),'bf',()=>done())}});

/* 168 · Tarmonator 2 Casting Director */
registerDef('Crucible of Worlds_',{...CUBE.cards['Crucible of Worlds_'],m:'{3}',t:'Artifact',o:'You may play lands from your graveyard.'});
registerDef('Tarmogoyf__',{...CUBE.cards['Tarmogoyf__'],m:'{1}{G}',t:'Creature — Lhurgoyf',o:'Tarmogoyf’s power is equal to the number of card types among cards in all graveyards and its toughness is equal to that number plus 1.',p:'0',tg:'1',c:['G']});
registerDef("Regrowth_",{...CUBE.cards['Regrowth_'],m:'{1}{G}',t:'Sorcery',o:'Return target card from your graveyard to your hand.',c:['G']});
registerDef("Nature's Claim_",{...CUBE.cards["Nature's Claim_"],m:'{G}',t:'Instant',o:'Destroy target artifact or enchantment. Its controller gains 4 life.',c:['G']});
S('Crucible of Worlds_',{crucible:true});
registerDef('Exploration_',{n:'Exploration',m:'{G}',t:'Enchantment',o:'You may play an additional land on each of your turns.',c:['G']});
S('Exploration_',{extraLand:true});
S('Tarmogoyf__',{charMod(s,c,ch){if(s!==c)return;const t=new Set();for(const p of G.p)for(const id of p.gy)for(const x of parseType(defOf(C(id).name).faces[0].t).types)t.add(x);ch.p+=t.size;ch.tg+=t.size}});
const regrowthSpec={desc:'target card in your graveyard',zone:'gy',filter:(o,x)=>o.t==='card'&&C(o.id).zone==='gy'&&C(o.id).owner===x.ctrl,harm:false,ai:s=>s.legal.sort((a,b)=>mvOf(C(b.id))-mvOf(C(a.id)))[0]};
S('Regrowth_',{targets:[regrowthSpec],resolve(x,done){const t=tg(x);if(t)move(t,'hand');done()}});
const claimSpec={desc:'target artifact or enchantment',filter:o=>o.t==='card'&&(is(C(o.id),'Artifact')||is(C(o.id),'Enchantment')),ai:s=>bestOpp(s.legal,s.pi)};
S("Nature's Claim_",{targets:[claimSpec],resolve(x,done){const t=tg(x);if(t){const p=t.ctrl;destroy(t);lifeChange(p,4)}done()}});
const CASTLIST=['Tarmogoyf__','Crucible of Worlds_','Exploration_',"Nature's Claim_",'Regrowth_'];
S('Tarmonator 2 Casting Director',{modeMod(s,c,modes){if(c.zone!=='hand'||c.owner!==s.ctrl||s.zone!=='bf')return modes;const ts=parseType(defOf(c.name).faces[0].t).types;
  const extra=CASTLIST.filter(n=>parseType(defOf(n).t).types.some(t=>ts.includes(t))).map(n=>{const d=defOf(n).faces[0],sc2=SCRIPTS[n]||{},perm=!/Instant|Sorcery/.test(d.t);
    return{key:'tc:'+n,label:`Typecast as ${d.n} ${d.m}`,name:d.n,cost:d.m,perm,instant:/Instant/.test(d.t),targets:sc2.targets,extraCost(cc,i,cb){cc.typecast=n;cb(true)},
      resolve:perm?undefined:(x,done)=>sc2.resolve(x,done)}});return[...modes,...extra]},
  triggers:[{on:'etb',cond:(c,d)=>{const e=C(d.card.id);return e.typecast&&e.ctrl===c.ctrl},text:'typecast',resolve(x,done){const e=C(x.data.card.id);if(e&&e.zone==='bf'&&e.typecast){e.became=e.typecast;e.typecast=null}done()}}]});

/* 169 · Double Strike Men */
S('Double Strike Men',{});

/* 170 · Torment of Bobfire */
S('Dark Confidant (Token)',{triggers:[{on:'step',cond:(c,d)=>d.step==='upkeep'&&d.active===c.ctrl,text:'reveal the top card, lose life equal to its mana value',resolve(x,done){const lib=G.p[x.ctrl].lib;if(!lib.length)return done();const t=C(lib[lib.length-1]);move(t,'hand');log(`${PN(x.ctrl)} reveals ${cname(t)}.`);lifeChange(x.ctrl,-mvOf(t));done()}}]});
S('Torment of Bobfire',{targets:[{...T.player,ai:s=>({t:'player',p:G.p[1-s.pi].life<=G.p[s.pi].life?1-s.pi:s.pi})}],resolve(x,done){if(x.x)createToken(x.targets[0].p,'Dark Confidant (Token)',x.x);done()}});

/* 171 · Ranma */
S('Ranma',{abilities:[{label:'{T}: Halve the generic cost of the next spell you cast this turn',cost:{tap:true},ai:(c,i)=>sorcerySpeed(i)&&G.p[i].hand.some(id=>parseCost(face(C(id)).m).g>=3),resolve(x,done){x.card.ranma=G.turn;done()}}],
  costMod(s,i,c,k){if(s.ranma!==G.turn||i!==s.ctrl||c.zone==='bf')return k;return{...k,g:Math.floor(k.g/2),half:(k.half||0)+k.g%2}},
  triggers:[{on:'cast',cond:(c,d)=>c.ranma===G.turn&&d.ctrl===c.ctrl,text:'halving used',resolve(x,done){x.card.ranma=null;done()}}]});

/* 172 · Cosmic Glorp Treehouse */
S('Cosmic Glorp Treehouse',{});

/* 173 · Monastery Prowess */
S('Monk Token__',{triggers:[{on:'attacks',self:true,cond:c=>G.attackers.some(id=>id!==c.id&&C(id)&&chars(C(id)).p>chars(c).p),text:'training',resolve(x,done){addCounter(x.card,'+1/+1');done()}}]});
S('Monastery Prowess',{triggers:[{on:'cast',cond:(c,d)=>d.ctrl===c.ctrl&&(d.types||[]).includes('Creature'),text:'create a Monk',resolve(x,done){createToken(x.ctrl,'Monk Token__');done()}},
  {on:'attacks',self:true,text:'mentor',targets:[{desc:'target attacking creature with lesser power',filter:(o,x)=>o.t==='card'&&C(o.id).att&&chars(C(o.id)).p<(x.src&&C(x.src)?chars(C(x.src)).p:99),harm:false,optional:true,ai:s=>s.legal[0]}],
    resolve(x,done){const t=tg(x);if(t&&chars(t).p<chars(x.card).p)addCounter(t,'+1/+1');done()}}]});

/* 174 · Second Sun Quan */
S('Second Sun Quan',{triggers:[{on:'step',cond:(c,d)=>d.step==='block'&&d.active===c.ctrl&&G.attackers.length>0,text:'the declare blockers step is a beginning phase',resolve(x,done){const i=x.ctrl;G.quanTurn=G.turn;
  log('The declare blockers step becomes a beginning phase: untap, upkeep, draw.');for(const id of G.p[i].bf){const c=C(id);if(!sc(c).noUntap)c.tapped=false}emit('untap',{pi:i});emit('step',{step:'upkeep',active:i});draw(i,1);done()}}],
  restrict(s,kind,ctx){if(kind==='block'&&G.quanTurn===G.turn&&G.active===s.ctrl)return false}});

/* 175 · Valgavoth, Happiness Bringer */
S('Valgavoth, Happiness Bringer',{
  ward:{custom(t,item,next){const i=t.ctrl;const ok=G.p[i].gy.filter(id=>!is(C(id),'Land')&&['Artifact','Creature','Enchantment','Planeswalker','Battle'].some(k=>parseType(defOf(C(id).name).faces[0].t).types.includes(k)));
    log(`Ward: ${PN(i)} returns permanents from their graveyard.`);chooseCards(i,'Return up to three nonland permanent cards to the battlefield.',ok,0,3,()=>ok.slice(0,3),ids=>{ids.forEach(id=>enterBf(C(id),i));next()})}},
  replaceDieOther(s,c){if(c.ctrl!==s.ctrl||!is(c,'Creature'))return false;log(`${cname(c)} is exiled instead (Valgavoth).`);const id=c.id,p=s.ctrl;
    delayed(s,p,'Valgavoth','step',(y,d)=>{const x=C(id);if(x.zone==='ex')enterBf(x,p,{tapped:true});d()},d=>d.step==='end');return true},
  restrict(s,kind,ctx){if(kind==='cast'&&G.active===s.ctrl&&ctx.pi!==s.ctrl)return false}});

/* 176 · Chudbringer */
S('Chudbringer',{noTriggers:true,note:'While it is on the battlefield, no abilities trigger.'});

/* 177 · Verdant Catacombs Entrance */
S('Verdant Catacombs Entrance',{abilities:[{label:'{T}, Sacrifice: venture into the Verdant Catacombs',cost:{tap:true,sac:true},ai:true,resolve(x,done){log('Chamber Filled with Swamp or Forest.');
  searchLibrary(x.ctrl,c=>/Swamp|Forest/.test(defOf(c.name).faces[0].t),'bf',()=>{lifeChange(x.ctrl,-1);done()})}}]});

/* 178 · The Desert That Lava Dart Landed In */
S('The Desert That Lava Dart Landed In',{abilities:[{label:'{T}, Sacrifice: 1 damage to any target',cost:{tap:true,sac:true},targets:[{...T.any,ai:s=>bestOpp(s.legal,s.pi,c=>chars(c).tg-c.dmg<=1)||({t:'player',p:s.pi})}],ai:true,
  resolve(x,done){const o=x.targets[0];dealDamage(x.card,o,1);if(o.t==='player'&&o.p===x.ctrl)return yesno(x.ctrl,'Put the lava dart back: search for a Swamp or Mountain card?',true,y=>{if(!y)return done();searchLibrary(x.ctrl,c=>/Swamp|Mountain/.test(defOf(c.name).faces[0].t),'bf',()=>done())});done()}}]});

/* 179 · Super Speed */
S('Super Speed <HC>',{targets:[playerOppSpec],resolve(x,done){G.superSpeed={p:x.ctrl,opp:x.targets[0].p};log(`${PN(x.ctrl)} will take an extra turn between ${PN(x.targets[0].p)}'s next untap and upkeep.`);done()}});

/* 180 · _(R)evoke */
S('_(R)evoke',{modes:c=>[{key:'main',label:'Cast _(R)evoke {1}{B}',name:'(R)evoke',cost:'{1}{B}',targets:[playerOppSpec],resolve(x,done){const p=x.targets[0].p;const h=G.p[p].hand.filter(id=>is(C(id),'Creature'));
    log(`${PN(x.ctrl)} looks at ${PN(p)}'s hand.`);chooseCards(x.ctrl,'You may put a creature card from their hand onto the battlefield under your control. Then sacrifice it.',h,0,1,()=>h.length?[h.map(C).sort((a,b)=>mvOf(b)-mvOf(a))[0].id]:[],ids=>{if(ids.length){const c=C(ids[0]);enterBf(c,x.ctrl);sacrifice(c)}done()})}},
  {key:'cleave',label:'Cleave {2}{R}: put a creature from your hand onto the battlefield, then sacrifice it',name:'Revoke',cost:'{2}{R}',aiSkip:()=>true,resolve(x,done){const h=G.p[x.ctrl].hand.filter(id=>is(C(id),'Creature'));
    chooseCards(x.ctrl,'You may put a creature card from your hand onto the battlefield. Then sacrifice it.',h,0,1,null,ids=>{if(ids.length){const c=C(ids[0]);enterBf(c,x.ctrl);sacrifice(c)}done()})}}]});

/* 181 · The Thirteen Colonies */
S('The Thirteen Colonies',{onEnter(c){c.tapped=true},abilities:[{mana:true,label:'{T}: Add {R}, {W} or {U}',cost:{tap:true},opts:['R','W','U']},
  {label:'{1}, {T}, Sacrifice: target land declares independence',cost:{mana:'{1}',tap:true,sac:true},targets:[{desc:'target land',filter:o=>o.t==='card'&&is(C(o.id),'Land'),ai:s=>bestOpp(s.legal,s.pi)}],ai:(c,i)=>G.p[1-i].bf.filter(id=>is(C(id),'Land')).length>G.p[i].bf.filter(id=>is(C(id),'Land')).length+1,
    resolve(x,done){const t=tg(x);if(t){const a=G.p[t.ctrl].bf;a.splice(a.indexOf(t.id),1);t.zone='gone';log(`${cname(t)} declares independence and becomes a sovereign nation. No player controls it.`)}done()}}]});

/* 182 · Leper Colony */
S('Leper Colony',{
  triggers:[{on:'etb',self:true,text:'you lose 1 life',resolve(x,done){lifeChange(x.ctrl,-1);done()}},
    {on:'step',cond:(c,d)=>d.step==='upkeep'&&d.active===c.ctrl&&!c.noLepic,text:'lepic: copy this land',resolve(x,done){tokenCopy(x.ctrl,x.card,{after:t=>{t.noLepic=true}});done()}}],
  onEnter(c){if(!c.noLepic&&!c.token){G.p[c.ctrl].lepic=true;log(`${PN(c.ctrl)} can't play lands for the rest of the game (lepic).`)}},
  restrict(s,kind,ctx){if(kind==='land'&&G.p[ctx.pi].lepic)return false}});

/* 183 · Are You a Bad Enough Dude to Fuck a House */
const houseSpec={desc:'target land',filter:o=>o.t==='card'&&is(C(o.id),'Land'),harm:false,ai:s=>bestOwn(s.legal,s.pi)||s.legal[0]};
const houseRes=(x,done)=>{const t=tg(x);if(t)tokenCopy(x.ctrl,t,{after:c=>{c.base={p:1,tg:1};c.mods.push({k:'addtypes',v:['Creature']})}});done()};
S('Are You a Bad Enough Dude to Fuck a House',{modes:c=>[{key:'main',label:'Cast {1}{G}',name:'Bad Enough Dude',cost:'{1}{G}',targets:[houseSpec],resolve:houseRes},
  {key:'retrace',label:'Retrace {1}{G} (discard a land card)',name:'Bad Enough Dude',cost:'{1}{G}',fromGy:true,targets:[houseSpec],resolve:houseRes,can:(c,i)=>G.p[i].hand.some(id=>is(C(id),'Land')),
    extraCost(c,i,cb){const l=G.p[i].hand.filter(id=>is(C(id),'Land'));pickOwn(i,'Discard a land card (retrace).',l,x=>{if(!x)return cb(false);discard(x);cb(true)})}}]});

/* 184 · Tromboning Carnosaur */
S('Tromboning Carnosaur',{abilities:[{zone:'hand',label:'Nebulacycling {2}',cost:{mana:'{2}',extra(c,i,cb){discard(c,'(nebulacycling)');cb(true)}},ai:(c,i)=>G.p[i].bf.filter(id=>is(C(id),'Land')).length<4,
    resolve(x,done){searchLibrary(x.ctrl,c=>/Nebula/.test(defOf(c.name).faces[0].t),'hand',()=>done())}}],
  triggers:[{on:'etb',self:true,text:'zonescover 5',resolve(x,done){const i=x.ctrl;const Z=[];for(const p of [i,1-i])for(const [z,n] of [['lib','library'],['gy','graveyard'],['ex','exile'],['hand','hand']])if(G.p[p][z].length&&!(z==='hand'&&p!==i))Z.push([p,z,`${p===i?'Your':PN(p)+"'s"} ${n}`]);if(!Z.length)return done();
    chooseMode(i,'Zonescover 5: choose a zone.',Z.map(q=>q[2]),0,zk=>{const [p,z]=Z[zk];const arr=G.p[p][z];if(z==='ex'||z==='hand'){const sh=shuffle([...arr]);arr.length=0;arr.push(...sh)}
    const look=[];for(let k=arr.length-1;k>=0;k--){look.push(arr[k]);const c=C(arr[k]);if(!is(c,'Land')&&mvOf(c)<=5)break}glorpLook(i,look,()=>{const rest=[];let hit=null;for(let k=arr.length-1;k>=0;k--){const c=C(arr[k]);if(!is(c,'Land')&&mvOf(c)<=5){hit=c;break}rest.push(arr[k])}
    for(const id of rest)arr.splice(arr.indexOf(id),1);if(rest.length)log(`${PN(i)} reveals ${rest.map(id=>cname(C(id))).join(', ')}.`);arr.unshift(...shuffle(rest));if(!hit)return done();exile(hit,'(zonescover)');
    yesno(i,`Cast ${chars(hit).name} without paying its mana cost? (Otherwise it goes to your hand.)`,true,y=>{if(!y){move(hit,'hand');hit.generic=true;return done()}freeCast(i,hit,ok=>{if(!ok)move(hit,'hand');done()})})})})}}]});

/* 185 · Urza's Solution to Traffic */
registerDef("Urza's Highway",{...CUBE.cards["Urza's Highway"]});
S("Urza's Highway",{abilities:[{mana:true,label:'{T}: Add {C} ({C}{C} if all your lands could make {C})',cost:{tap:true},opts:['C'],produce(c,i){const all=G.p[i].bf.map(C).filter(x=>is(x,'Land')).every(x=>manaAbilities(x).some(m=>(m.opts||[]).includes('C')));addMana(i,'C',all?2:1)},produceLabel:'colorless mana'}]});
const highwaySpec={desc:'up to one target land you control that could produce colored mana',optional:true,filter:(o,x)=>o.t==='card'&&C(o.id).ctrl===x.ctrl&&is(C(o.id),'Land')&&manaAbilities(C(o.id)).some(m=>(m.opts||[]).some(k=>COLORS.includes(k))),harm:false,ai:s=>null};
const highway=(x,done)=>{const t=tg(x);if(t){addCounter(t,'construction');t.became="Urza's Highway";log(`${cname(t)} becomes Urza's Highway.`)}done()};
S("Urza's Solution to Traffic",{abilities:[crewAbility(1,(c,i)=>emit('crewedTraffic',{card:c}))],
  triggers:[{on:'etb',self:true,text:'construction counter',targets:[highwaySpec],resolve:highway},{on:'crewedTraffic',self:true,text:'construction counter',targets:[highwaySpec],resolve:highway}]});


/* ===== 186–210 ===== */
const permYouCtrl={desc:'target permanent you control',filter:(o,x)=>o.t==='card'&&C(o.id).ctrl===x.ctrl,harm:false,ai:s=>bestOwn(s.legal,s.pi,c=>c.token||botValue(c)<2)||null};

/* 186 · This // That */
S('This',{modes:c=>c.thatSide?[{key:'that',label:'Cast That {1}{U}',name:'That',cost:'{1}{U}',exileAfter:true,targets:[{...T.perm,ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(t)gainControl(t,x.ctrl);done()}}]
  :[{key:'this',label:'Cast This {R}',name:'This',cost:'{R}',instant:true,targets:[playerOppSpec,permYouCtrl],aiSkip:()=>true,resolve(x,done){const t=tg(x,1);if(t)gainControl(t,x.targets[0].p);const c=x.card;if(c.zone==='stack'){move(c,'hand');c.thatSide=true;log(`${cname(c)} returns to hand transformed into That.`)}done()}}],
  note:'This returns to your hand as That; That is exiled after it resolves.'});

/* 187 · Slay the Spine */
registerDef('Wurm (Worldspine)',{t:'Token Creature — Wurm',p:'5',tg:'5',c:['G'],o:'Trample'});
S('Worldspine Wurm_',{triggers:[{on:'dies',self:true,text:'create three 5/5 Wurms',resolve(x,done){createToken(x.ctrl,'Wurm (Worldspine)',3);done()}}]});
S('Slay the Spine',{resolve(x,done){const w=createToken(x.ctrl,'Worldspine Wurm_')[0];destroy(w);done()}});

/* 188 · The Hangover … */
const sagaT=(spec,fn)=>(x,d)=>chooseTargets(x.ctrl,[spec],{ctrl:x.ctrl,label:chars(x.card).name,src:x.card.id},t=>{if(!t||!t[0])return d();fn(x,t[0],d)});
S("The Hangover But It's Ajani Trying to Figure Out What He Did While He Was a Phyrexian Sleeper Agent",saga([
  sagaT({desc:'target creature with mana value 3 or less, or planeswalker',filter:o=>o.t==='card'&&((is(C(o.id),'Creature')&&mvOf(C(o.id))<=3)||is(C(o.id),'Planeswalker')),ai:s=>bestOpp(s.legal,s.pi)},(x,o,d)=>{destroy(C(o.id));d()}),
  sagaT({desc:'up to one target artifact',optional:true,filter:o=>o.t==='card'&&is(C(o.id),'Artifact'),ai:s=>bestOpp(s.legal,s.pi)},(x,o,d)=>{destroy(C(o.id));d()}),
  sagaT({desc:'up to one target enchantment',optional:true,filter:o=>o.t==='card'&&is(C(o.id),'Enchantment'),ai:s=>bestOpp(s.legal,s.pi)},(x,o,d)=>{gainControl(C(o.id),x.ctrl);d()}),
  (x,d)=>{createToken(x.ctrl,'Cat Token________',1,{mods:[{k:'color',v:['W']}]});d()}]));
S('Cat Token________',{kws:['lifelink']});

/* 189 · Fastest Blink in the West */
S('Fastest Blink in the West',{extraCost(c,i,cb){const cr=ownCreatures(i).map(x=>x.id);c.blinked=null;if(!cr.length)return cb(true);
  pickOwn(i,'Exile target creature you control until this spell leaves the stack.',cr,x=>{if(x){exile(x,'(blinked)');c.blinked=x.id}cb(true)},false)},
  aiSkip:()=>true,resolve(x,done){draw(x.ctrl,1);done()}});

/* 190 · Waterfall with Loot Behind It */
function hideaway(c){const lib=G.p[c.ctrl].lib;if(!lib.length)return;const t=C(lib[lib.length-1]);move(t,'ex');t.faceDownEx=true;c.hidden=t.id;log(`${PN(c.ctrl)} exiles the top card of their library face down (hideaway).`)}
S('Waterfall with Loot Behind It',{asEnters(c,i,go){const h=G.p[i].hand.filter(id=>id!==c.id);if(!h.length){c.enterTapped=true;return go()}
    yesno(i,'Discard a card so it enters untapped?',false,y=>{if(!y){c.enterTapped=true;return go()}chooseCards(i,'Discard a card.',h,1,1,()=>botDiscard(i,1),ids=>{discard(C(ids[0]));go()})})},
  onEnter(c){if(c.enterTapped){c.tapped=true;c.enterTapped=false}},
  triggers:[{on:'etb',self:true,text:'hideaway 1',resolve(x,done){hideaway(x.card);done()}}],
  abilities:[{label:'{2}, {T}: you may cast the hidden card; otherwise take it, discard, hideaway again',cost:{mana:'{2}',tap:true},can:c=>c.hidden&&C(c.hidden)?.zone==='ex',ai:true,
    resolve(x,done){const h=C(x.card.hidden),i=x.ctrl;if(!h||h.zone!=='ex')return done();h.faceDownEx=false;
      chooseMode(i,`Hidden card: ${chars(h).name}.`,['You may cast it this turn','Put it into your hand, discard a card, hideaway 1 again'],is(h,'Land')?1:0,k=>{if(k===0){h.playEx=G.turn;x.card.hidden=null;return done()}
        move(h,'hand');x.card.hidden=null;const hh=G.p[i].hand;chooseCards(i,'Discard a card.',[...hh],1,1,()=>botDiscard(i,1),ids=>{if(ids[0])discard(C(ids[0]));if(x.card.zone==='bf')hideaway(x.card);done()})})}}]});

/* 191 · A New Hand Touches the Beacon */
S('A New Hand Touches the Beacon',{targets:[playerOppSpec],selfCost(c,i,k){return{...k,g:k.g+(c.perp||0)}},
  resolve(x,done){const p=x.targets[0].p;const h=G.p[p].hand.filter(id=>!is(C(id),'Land'));log(`${PN(p)} reveals their hand.`);
    chooseCards(x.ctrl,'Choose a nonland card to take.',h,h.length?1:0,1,()=>h.length?[h.map(C).sort((a,b)=>mvOf(b)-mvOf(a))[0].id]:[],ids=>{const me=x.card;
      if(ids.length){const t=C(ids[0]);G.p[p].hand.splice(G.p[p].hand.indexOf(t.id),1);t.owner=x.ctrl;G.p[x.ctrl].hand.push(t.id);log(`${PN(x.ctrl)} takes ${cname(t)}.`)}
      if(me.zone==='stack'){me.owner=p;G.p[p].hand.push(me.id);me.zone='hand';me.perp=(me.perp||0)+1;log(`${cname(me)} goes into ${PN(p)}'s hand. It now costs {${me.perp}} more.`)}done()})},
  questItem:true});

/* 192 · Valgavoth Goes Go-Karting */
S('Valgavoth Goes Go-Karting',{
  onEnter(c){const p=G.p[c.ctrl];if(!p.speed)p.speed=1},
  triggers:[{on:'loseLife',cond:(c,d)=>d.pi!==c.ctrl&&G.active===c.ctrl&&G.p[c.ctrl].speedTurn!==G.turn&&(G.p[c.ctrl].speed||1)<4,text:'speed increases',resolve(x,done){const p=G.p[x.ctrl];if(p.speedTurn===G.turn)return done();p.speedTurn=G.turn;p.speed=Math.min(4,(p.speed||1)+1);log(`${PN(x.ctrl)}'s speed is now ${p.speed}.`);done()}},
    {on:'attacks',self:true,text:'manifest tread',resolve(x,done){const i=x.ctrl,lib=G.p[i].lib;const top=lib.slice(-2).reverse();if(!top.length)return done();
      chooseCards(i,'Manifest tread: choose a card to manifest (the other goes to your graveyard).',top,1,1,()=>[top[0]],ids=>{const m=C(ids[0]);for(const id of top)if(id!==m.id)move(C(id),'gy');
        enterBf(m,i,{tapped:true,silent:true});m.became='Face-down 2/2';m.att=true;m.sick=false;G.attackers.push(m.id);addCounter(m,'+1/+1',G.p[i].speed||1);log(`${PN(i)} manifests a card tapped and attacking with ${G.p[i].speed||1} +1/+1 counter(s).`);done()})}}]});

/* 193 · Urza, Planeswalker, Imprisoned … */
S("Urza, Planeswalker, Imprisoned in the Moon and Enchanted with Sea's Claim and Evil Presence",{abilities:[{mana:true,label:'{T}: Add {U}, {B} or {C}',cost:{tap:true},opts:['U','B','C']}]});

/* 194 · The guy from Demonic Tutor */
S('The guy from Demonic Tutor',{triggers:[{on:'etb',self:true,text:'target player may tutor any card',targets:[{...T.player,harm:false,ai:s=>({t:'player',p:s.pi})}],resolve(x,done){searchLibrary(x.targets[0].p,()=>true,'hand',()=>done())}}]});

/* 195 · Colossal Cliffs */
S('Colossal Cliffs',{abilities:[{mana:true,label:'{T}, Pay 1 life: Add {R} or {G}',cost:{tap:true},opts:['R','G'],after(c){lifeChange(c.ctrl,-1)}}]});

/* 196 · Elas Mil-Kor, Sadistic "Farmer" */
S('Elas Mil-Kor, Sadistic "Farmer"',{triggers:[
  {on:'etb',cond:(c,d)=>C(d.card.id).ctrl===c.ctrl&&is(C(d.card.id),'Creature'),text:'you gain {Milk}',resolve(x,done){milk(x.ctrl,1,done)}},
  {on:'etb',cond:(c,d)=>C(d.card.id).ctrl!==c.ctrl&&is(C(d.card.id),'Creature'),text:'they lose {Milk}',resolve(x,done){const p=1-x.ctrl,k=parseCost('{1}');if(canPay(p,k))return yesno(p,'Pay {1}, or lose 2 life?',G.p[p].life<8,y=>{if(y&&pay(p,k))return done();lifeChange(p,-2);done()});lifeChange(p,-2);done()}}],
});

/* 197 · Aboveground Sea */
S('Aboveground Sea',{onEnter(c){c.tapped=true},kws:['flying'],abilities:[{label:'Sacrifice a flying from a permanent you control: untap this land (sacrifice it at end of turn)',cost:{extra(c,i,cb){const f=G.p[i].bf.filter(id=>hasKw(C(id),'flying'));if(!f.length)return cb(false);pickOwn(i,'Sacrifice "flying" from which permanent?',f,x=>{if(!x)return cb(false);x.mods.push({k:'nokw',v:'flying'});log(`${PN(i)} sacrifices flying from ${cname(x)}.`);cb(true)})}},
  can:(c,i)=>c.tapped&&G.p[i].bf.some(id=>hasKw(C(id),'flying')),ai:false,instantEffect(c,i,t,done){c.tapped=false;log(`${cname(c)} untaps.`);if(!c.seaDoom){c.seaDoom=true;delayed(c,i,'Aboveground Sea','step',(x,d)=>{if(c.zone==='bf')sacrifice(c);c.seaDoom=false;d()},d=>d.step==='end')}done()}}]});

/* 198 · ACE Pokémon Trainer */
S('ACE Pokémon Trainer',{abilities:[{label:'{3}: put a creature card from your sideboard into your hand (companion)',cost:{mana:'{3}'},sorcery:true,can:(c,i)=>G.p[i].sb.some(id=>is(C(id),'Creature')),ai:(c,i)=>G.p[i].hand.length<2,
    resolve(x,done){const cr=G.p[x.ctrl].sb.filter(id=>is(C(id),'Creature'));pickOwn(x.ctrl,'Choose a companion.',cr,t=>{if(t){move(t,'hand');log(`${PN(x.ctrl)} reveals ${cname(t)} and puts it into their hand.`)}done()},false)}}],
  triggers:[{on:'etb',cond:(c,d)=>d.card.id!==c.id&&C(d.card.id).ctrl===c.ctrl&&is(C(d.card.id),'Creature'),text:'it fights up to one target creature you don’t control',
    targets:[{desc:'up to one target creature you don’t control',optional:true,filter:(o,x)=>o.t==='card'&&is(C(o.id),'Creature')&&C(o.id).ctrl!==x.ctrl,ai:s=>bestOpp(s.legal,s.pi,c=>chars(c).tg<=3)}],
    resolve(x,done){const a=C(x.data.card.id),t=tg(x);if(!a||!t||a.zone!=='bf')return done();fight(a,t);checkSBA();if(a.zone==='bf')createToken(x.ctrl,'Treasure Token_');done()}}]});

/* 199 · Llanowar Nebula */
S('Llanowar Nebula',{abilities:[{mana:true,label:'{T}: Add {P}',cost:{tap:true},opts:['P']},{mana:true,label:'{T}: Add {B} or {G}, get a rad counter',cost:{tap:true},opts:['B','G'],after(c){const p=G.p[c.ctrl];p.rad=(p.rad||0)+1;log(`${PN(c.ctrl)} gets a rad counter (${p.rad}).`)}}]});

/* 200 · Nationalize */
S('Nationalize',{targets:[{desc:'target artifact or enchantment',filter:o=>o.t==='card'&&(is(C(o.id),'Artifact')||is(C(o.id),'Enchantment')),ai:s=>bestOpp(s.legal,s.pi)}],aiSkip:(c,i)=>!G.p[1-i].bf.some(id=>is(C(id),'Artifact')||is(C(id),'Enchantment')),resolve(x,done){const t=tg(x);if(t)gainControl(t,x.ctrl);done()}});

/* 201 · Valhamster */
S("Valhamster (it's in space)",{onEnter(c){c.tapped=true},abilities:[{mana:true,label:'{T}: Add {G}, {P} or {R}',cost:{tap:true},opts:['G','P','R']}],
  triggers:[{on:'etb',self:true,text:'create a Hamster',resolve(x,done){createToken(x.ctrl,'Hamster Token_');done()}}]});

/* 202 · Glorpatog */
S('Glorpatog',{triggers:[{on:'step',cond:(c,d)=>d.step==='upkeep'&&d.active===c.ctrl,text:'scry 1',resolve(x,done){glorpScry(x,done)}},{on:'attacks',self:true,text:'scry 1',resolve(x,done){glorpScry(x,done)}}],
  note:'While scrying you may sacrifice the card you’re looking at: it goes to the graveyard and Glorpatog gets +2/+2.'});
function glorpScry(x,done){const i=x.ctrl,lib=G.p[i].lib;if(!lib.length)return done();const t=C(lib[lib.length-1]);
  chooseMode(i,`Scry 1: ${chars(t).name}.`,['Keep on top','Bottom','Sacrifice it: Glorpatog gets +2/+2'],is(t,'Land')&&G.p[i].bf.length>5?2:0,k=>{if(k===1)move(t,'lib',null,false);if(k===2){move(t,'gy');if(x.card.zone==='bf')x.card.mods.push({k:'pt',v:[2,2],eot:true})}done()})}

/* 203 · Gilliana of the Whale */
registerDef('Fish_',{...CUBE.cards['Fish_'],t:'Token Creature — Fish',p:'1',tg:'1',c:['U'],o:''});
S('Fish_',{triggers:[{on:'dies',self:true,zone:'any',text:'Gilliana loses a loyalty counter',resolve(x,done){const g=C(x.card.gilliana);if(g&&g.zone==='bf'){g.fish=(g.fish||[]).filter(id=>id!==x.card.id);addCounter(g,'loyalty',-1);if(!g.cnt.loyalty)g.cnt.loyalty=0;checkSBA()}done()}}]});
function syncFish(g){if(g.zone!=='bf')return;g.fish=(g.fish||[]).filter(id=>C(id)&&C(id).zone==='bf');const want=Math.max(0,g.cnt.loyalty||0);
  while(g.fish.length<want){const t=createToken(g.ctrl,'Fish_')[0];if(!t)break;t.gilliana=g.id;g.fish.push(t.id)}
  while(g.fish.length>want){const t=C(g.fish.pop());if(t&&t.zone==='bf'){t.gilliana=null;move(t,'gone')}}}
S('Gilliana of the Whale',{onEnter(c){syncFish(c)},abilities:[pw(1,'Each player discards a card',(x,done)=>{const ps=[G.active,1-G.active];const e=k=>{if(k>=2)return done();const p=ps[k],h=G.p[p].hand;if(!h.length)return e(k+1);chooseCards(p,'Discard a card.',[...h],1,1,()=>botDiscard(p,1),ids=>{discard(C(ids[0]));e(k+1)})};e(0)}),
  pw(-2,'Target player sacrifices a creature of their choice',(x,done)=>{const p=x.targets[0].p,cr=G.p[p].bf.filter(id=>is(C(id),'Creature'));pickOwn(p,'Sacrifice a creature.',cr,c=>{if(c)sacrifice(c);done()})},[playerOppSpec]),
  pw(-6,'Two piles: target player sacrifices the pile of their choice',(x,done)=>{const p=x.targets[0].p,all=G.p[p].bf.map(C);const a=all.filter((c,k)=>k%2===0),b=all.filter((c,k)=>k%2===1);
    return chooseCards(x.ctrl,'Choose the permanents for pile 1 (the rest are pile 2).',all.map(c=>c.id),0,all.length,()=>all.filter((c,k)=>k%2===0).map(c=>c.id),ids=>{const a=all.filter(c=>ids.includes(c.id)),b=all.filter(c=>!ids.includes(c.id));
    chooseMode(p,`Pile 1: ${a.map(c=>chars(c).name).join(', ')||'nothing'}. Pile 2: ${b.map(c=>chars(c).name).join(', ')||'nothing'}. Sacrifice which pile?`,['Pile 1','Pile 2'],a.reduce((s,c)=>s+botValue(c),0)<=b.reduce((s,c)=>s+botValue(c),0)?0:1,k=>{(k?b:a).forEach(c=>sacrifice(c));done()})})},[playerOppSpec])],
});
SCRIPTS['Gilliana of the Whale'].abilities=SCRIPTS['Gilliana of the Whale'].abilities.map(a=>({...a,cost:{extra(c,i,cb){a.cost.extra(c,i,ok=>{syncFish(c);cb(ok)})}}}));

/* 204 · Acid Mesa */
S('Acid Mesa',{abilities:[{label:'{T}, Sacrifice: search for a Mountain or Plains card',cost:{tap:true,sac:true},ai:true,resolve(x,done){searchLibrary(x.ctrl,c=>/Mountain|Plains/.test(defOf(c.name).faces[0].t),'bf',ids=>{
  const c=ids&&ids[0]&&C(ids[0]);if(!c||!chars(c).sup.includes('Basic')&&!BASICS.some(b=>b[0]===c.name))dealDamage(x.card,{t:'player',p:x.ctrl},2);done()})}}]});

/* 205 · Horsing Around */
registerDef('Horse (Horsemanship)',{t:'Token Creature — Horse',p:'2',tg:'2',c:['W'],o:'Horsemanship',img:CUBE.cards['Horse Token___']?.img});
S('Horsing Around',{aiSkip:(c,i)=>ownCreatures(i).length>=ownCreatures(1-i).length,resolve(x,done){const cr=perms().filter(c=>is(c,'Creature'));for(const c of cr)exile(c,'(sent to the glue factory)');createToken(x.ctrl,'Horse (Horsemanship)');done()}});

/* 206 · Mox Amethyst */
S('Mox Amethyst',{});

/* 207 · The World's Most Fanatical Mogg // Explode */
S("The World's Most Fanatical Mogg // Explode",{entersPrepared:true,prep:{cost:'{0}',targets:[anyDmgSpec(3)],ai:()=>true,extraCost(c,i,cb){for(const it of [...G.stack])if(it.kind==='spell'&&it.ctrl===i&&C(it.src)&&chars(C(it.src)).sub.includes('Goblin')){G.stack.splice(G.stack.indexOf(it),1);log(`${PN(i)} sacrifices ${esc(it.name)} (a Goblin spell).`);if(!it.copy)move(C(it.src),'gy')}cb(true)},resolve(x,done){dealDamage(x.card,x.targets[0],3);done()}}});

/* 208 · Horn of Green */
S('Horn of Green',{triggers:[{on:'draw',text:'that player may play a land',resolve(x,done){const p=x.data.pi;const l=G.p[p].hand.filter(id=>is(C(id),'Land'));if(!l.length)return done();
  chooseCards(p,'Horn of Green: you may put a land from your hand onto the battlefield.',l,0,1,()=>l.slice(0,1),ids=>{if(ids.length)enterBf(C(ids[0]),p);done()})}}]});

/* 209 · Hulk Hand */
S('Hulk Hand',{handMult:2,triggers:[{on:'draw',cond:(c,d)=>d.pi===c.ctrl,text:'draw any card you like instead',resolve(x,done){const i=x.ctrl,o=1-i,d=C(x.data.card.id);if(!d||d.zone!=='hand')return done();
  const vis=z=>[...G.p[i][z],...G.p[o][z]].filter(id=>C(id));const opts=[];
  if(vis('gy').length)opts.push(['A graveyard',()=>vis('gy')]);if(vis('ex').length)opts.push(['Exile',()=>vis('ex')]);if(vis('bf').length)opts.push(['The battlefield',()=>vis('bf')]);
  const blind=(lab,arr)=>{if(arr.length)opts.push([lab,null,arr])};blind('Your library (unseen)',G.p[i].lib.filter(id=>id!==d.id));blind("Opponent's library (unseen)",G.p[o].lib);blind("Opponent's hand (unseen)",G.p[o].hand);
  if(!opts.length)return done();
  chooseMode(i,`Hulk Hand: keep ${chars(d).name}, or draw from another zone instead?`,['Keep it',...opts.map(q=>q[0])],0,k=>{if(k===0)return done();const q=opts[k-1];undoDraw(i,d);
    const take=id=>{const c=C(id);const from=c.zone;move(c,'hand');if(c.owner!==i){const h=G.p[c.owner].hand;h.splice(h.indexOf(c.id),1);c.owner=i;G.p[i].hand.push(c.id)}log(`${PN(i)} draws ${from==='lib'||from==='hand'?'a card':cname(c)} from ${from==='bf'?'the battlefield':from==='gy'?'a graveyard':from==='ex'?'exile':from==='lib'?'a library':'a hand'}.`);done()};
    if(q[1]){const l=q[1]();return chooseCards(i,'Draw which card?',l,1,1,()=>[l.map(C).sort((a,b)=>botValue(b)-botValue(a))[0].id],ids=>take(ids[0]))}
    take(q[2][Math.random()*q[2].length|0])})}}]});

/* 210 · Misty, Rainforest */
S('Misty, Rainforest',{abilities:[{label:'{T}, Pay 1 life, Sacrifice: search for a Forest, Island or blue creature with mana value 1 or less',cost:{tap:true,life:1,sac:true},ai:true,
  resolve(x,done){searchLibrary(x.ctrl,c=>/Forest|Island/.test(defOf(c.name).faces[0].t)||(is(c,'Creature')&&chars(c).cols.includes('U')&&mvOf(c)<=1),'bf',()=>done())}}]});


/* ===== 211–235 ===== */
const asEntersPay=(n,prompt)=>(c,i,go)=>{if(G.p[i].life>n)yesno(i,prompt||`Pay ${n} life?`,G.p[i].life>12,y=>{if(y){lifeChange(i,-n);c.paid=true}else c.paid=false;go()});else{c.paid=false;go()}};
function discover(i,n,done,o={}){const lib=G.p[i].lib,rest=[];let hit=null;while(lib.length){const c=C(lib[lib.length-1]);if(!is(c,'Land')&&mvOf(c)<=n){hit=c;break}move(c,'rev');rest.push(c)}
  if(!o.exploit)for(const c of shuffle(rest))move(c,'lib',null,false);if(!hit){if(o.exploit)for(const c of shuffle(rest))move(c,'lib',null,false);log(`${PN(i)} discovers nothing.`);return done()}exile(hit,`(discover ${n})`);
  const bottom=()=>{for(const c of shuffle(rest))if(c.zone==='rev')move(c,'lib',null,false)};
  yesno(i,`Discover ${n}: cast ${chars(hit).name} without paying its mana cost? (Otherwise put it into your hand.)`,true,y=>{if(!y){move(hit,'hand');bottom();return done()}freeCast(i,hit,ok=>{if(!ok){move(hit,'hand');bottom();return done()}
    if(!o.exploit||!rest.length){bottom();return done()}const it=G.stack.find(s=>s.src===hit.id&&s.kind==='spell');
    yesno(i,`Counter ${chars(hit).name} to put the ${rest.length} exiled card${rest.length>1?'s':''} into your hand?`,rest.length>=2,y2=>{if(y2&&it&&counter(it.sid,'Out of Bounds Exploit')){for(const c of rest)if(c.zone==='rev')move(c,'hand');log(`${PN(i)} puts the exiled cards into their hand.`)}else bottom();done()})})})}

/* 211 · Tomb */
S('Tomb',{asEnters:asEntersPay(2,'Pay 2 life to overgrow Tomb (it gets a Forest counter)?'),onEnter(c){if(c.paid){addCounter(c,'Forest');c.paid=false}},
  abilities:[{mana:true,label:'{T}: Add {B}',cost:{tap:true},opts:['B']},{mana:true,label:'{T}: Add {G} (Forest counter)',cost:{tap:true},opts:['G'],can:c=>(c.cnt.Forest||0)>0}]});

/* 212 · Emeritus of Deckbuilding Consistency // Chromatic Startext */
S('Emeritus of Deckbuilding Consistency // Chromatic Startext',{entersPrepared:true,prep:{cost:'{1}',ai:()=>true,resolve(x,done){chooseMode(x.ctrl,'Add one mana of any color.',COLORS.map(k=>`{${k}}`),0,k=>{addMana(x.ctrl,COLORS[k]);draw(x.ctrl,1);done()})}}});

/* 213 · Sleeping Ground // WAKE UP */
S('Sleeping Ground // WAKE UP',{oneFace:true,noUntap:true,
  abilities:[{label:'Pay 1 life: Prepare this land (your turn, once per turn)',cost:{life:1},can:(c,i)=>G.active===i&&c.prepTurn!==G.turn&&!c.prepared,ai:(c,i)=>c.tapped,resolve(x,done){x.card.prepTurn=G.turn;x.card.prepared=1;log(`${cname(x.card)} becomes prepared.`);done()}}],
  prep:{cost:'{0}',ai:()=>true,resolve(x,done){x.card.tapped=false;log(`${cname(x.card)} WAKES UP and untaps.`);done()}}});

/* 214 · MMO Aspirant */
S('Sparring Construct_',{triggers:[{on:'dies',self:true,text:'+1/+1 counter on target creature you control',targets:[{desc:'target creature you control',filter:(o,x)=>o.t==='card'&&is(C(o.id),'Creature')&&C(o.id).ctrl===x.ctrl,harm:false,ai:s=>bestOwn(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(t)addCounter(t,'+1/+1');done()}}]});
S('MMO Aspirant',{triggers:[{on:'step',cond:(c,d)=>d.step==='boc'&&d.active===c.ctrl,text:'create a Sparring Construct and fight it',resolve(x,done){const t=createToken(x.ctrl,'Sparring Construct_')[0];if(x.card.zone==='bf')fight(x.card,t);done()}},
  {on:'step',cond:(c,d)=>d.step==='eoc'&&d.active===c.ctrl&&chars(c).p>=4&&G.p[c.ctrl].attackedTurn===G.turn,text:'Raid: create a Treasure',resolve(x,done){createToken(x.ctrl,'Treasure Token_');done()}},
  {on:'attacks',cond:(c,d)=>C(d.card.id)?.ctrl===c.ctrl,text:'',resolve(x,done){done()},silent:true}],
  onEnter(c){}});
(()=>{const s=SCRIPTS['MMO Aspirant'];s.triggers[2].cond=(c,d)=>{if(C(d.card.id)?.ctrl===c.ctrl)G.p[c.ctrl].attackedTurn=G.turn;return false}})();

/* 215 · Farthestseek */
S('Farthestseek',{resolve(x,done){const i=x.ctrl,lib=G.p[i].lib,got=[];for(const t of ['Plains','Island','Swamp','Mountain','Nebula']){const id=lib.find(id=>new RegExp(t).test(defOf(C(id).name).faces[0].t)&&!got.includes(id));if(id)got.push(id)}
  if(!got.length){shuffle(lib);log('Nothing found.');return done()}log(`${PN(i)} reveals ${got.map(id=>cname(C(id))).join(', ')}.`);
  chooseCards(i,'Choose one to put onto the battlefield tapped (the rest go to your hand).',got,1,1,()=>[got[0]],ids=>{for(const id of got){const c=C(id);if(id===ids[0])enterBf(c,i,{tapped:true});else move(c,'hand')}shuffle(lib);done()})}});

/* 216 · Dogs if they were purple */
S('Dogs if they were purple',{triggers:[{on:'etb',self:true,text:'create 5 Isamarus',resolve(x,done){createToken(x.ctrl,'Isamaru, Hound of Konda (Token)',5);done()}}],note:'Yes, the legend rule applies.'});

/* 217 · Venn-deta */
S('Venn-deta',{targets:[{...T.creature,ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(!t)return done();const p=t.ctrl,pw=Math.max(0,chars(t).p||0);sacrifice(t);if(pw)lifeChange(1-p,-pw);done()}});

/* 218 · Hardware Store */
S('Junk Token_',{abilities:[{label:'{T}, Sacrifice: exile the top card, you may play it this turn',cost:{tap:true,sac:true},sorcery:true,ai:(c,i)=>G.p[i].hand.length<3,resolve(x,done){const lib=G.p[x.ctrl].lib;if(lib.length){const t=C(lib[lib.length-1]);exile(t);t.playEx=G.turn}done()}}]});
S('Hardware Store',{onEnter(c){c.tapped=true},abilities:[{mana:true,label:'{T}: Add {C}',cost:{tap:true},opts:['C']},{label:'{2}, {T}: Create a Junk token',cost:{mana:'{2}',tap:true},sorcery:true,ai:(c,i)=>G.p[i].hand.length<2,resolve(x,done){createToken(x.ctrl,'Junk Token_');done()}}],
  note:'It has no mana ability of its own printed; {C} is not added. '});
SCRIPTS['Hardware Store'].abilities.shift();SCRIPTS['Hardware Store'].note='';

/* 219 · Torment of Actually Having to do Work at Your Job */
const gyCreatureSpec={desc:'up to one target creature card in a graveyard',zone:'gy',optional:true,filter:o=>o.t==='card'&&C(o.id).zone==='gy'&&is(C(o.id),'Creature'),harm:false,ai:s=>s.legal.sort((a,b)=>mvOf(C(b.id))-mvOf(C(a.id)))[0]};
function tormentPunish(c,i,n,cb){if(n<=0)return cb(true);const p=i;const h=G.p[p].hand,bf=G.p[p].bf;
  chooseMode(p,`Torment (${n} left): discard a card, sacrifice a permanent, or lose 3 life?`,['Lose 3 life','Discard a card','Sacrifice a permanent'],h.length?1:G.p[p].life>6?0:2,k=>{
    const next=()=>tormentPunish(c,i,n-1,cb);if(k===1&&h.length)return chooseCards(p,'Discard a card.',[...h],1,1,()=>botDiscard(p,1),ids=>{discard(C(ids[0]));next()});
    if(k===2&&bf.length)return pickOwn(p,'Sacrifice a permanent.',[...bf],x=>{if(x)sacrifice(x);next()});lifeChange(p,-3);next()})}
S('Torment of Actually Having to do Work at Your Job',{modes:c=>[0,1,2,3,4].map(n=>({key:'t'+n,label:n?`Cast for {${4-n}}{B}{B} (torment ${n} time${n>1?'s':''})`:'Cast {4}{B}{B}',name:'Torment of Work',cost:`{${4-n}}{B}{B}`,targets:[gyCreatureSpec,{...gyCreatureSpec,distinct:true}],
  extraCost(c,i,cb){tormentPunish(c,i,n,cb)},resolve(x,done){for(const o of x.targets){const t=o&&C(o.id);if(t&&t.zone==='gy')enterBf(t,x.ctrl)}done()}}))});

/* 220 · Pact of- */
S('Pact of-',{handModeMod(p,c,modes){if(c===p||!modes.length)return modes;const base=modes.find(m=>!m.fromGy&&m.cost);if(!base)return modes;
  return[...modes,{...base,key:base.key+'+pact',label:`${base.label} — splice Pact of- (pay later)`,cost:'',extraCost(cc,i,cb){if(p.zone!=='hand')return cb(false);discard(p,'(spliced)');const k=parseCost(base.cost+'{R}{R}');
    delayed(cc,i,'Pact of-','step',(y,d)=>{if(canPay(i,k))return yesno(i,`Pact: pay ${base.cost}{R}{R} or lose the game?`,true,ok=>{if(ok&&pay(i,k))return d();G.p[i].lost=true;d()});log(`${PN(i)} can't pay the pact and loses the game.`);G.p[i].lost=true;d()},d=>d.step==='upkeep'&&d.active===i);
    base.extraCost?base.extraCost(cc,i,cb):cb(true)},aiSkip:()=>true}]},
});

/* 221 · Tome of the Infinite Joke */
S('Tome of the Infinite Joke',{abilities:[{label:'{3}{G}, {T}, Discard a card: conjure a Colossal Dreadmaw onto the battlefield',cost:{mana:'{3}{G}',tap:true,extra(c,i,cb){const h=G.p[i].hand;if(!h.length)return cb(false);chooseCards(i,'Discard a card.',[...h],1,1,()=>botDiscard(i,1),ids=>{discard(C(ids[0]));cb(true)})}},can:(c,i)=>G.p[i].hand.length>0,ai:true,
  resolve(x,done){const d=mkCard('Colossal Dreadmaw__',x.ctrl,'hand');G.p[x.ctrl].hand.push(d.id);enterBf(d,x.ctrl,{why:'(conjured)'});done()}}]});

/* 222 · Memberberries */
S('Memberberries',{conspiracy:true,gameStart(c,done){if(c.zone!=='cmd')move(c,'cmd');done()},
  triggers:[{on:'cast',zone:'cmd',cond:(c,d)=>d.ctrl===c.owner&&!c.member&&!d.card.token,text:'member that spell?',resolve(x,done){const sp=C(x.data.card.id);if(!sp)return done();x.card.member=sp.name;log(`${PN(x.card.owner)} members ${esc(defOf(x.card.member).faces[0].n)}.`);done()}}],
  abilities:[{zone:'cmd',label:'{2}{P}{P}: cast a copy of the membered spell (once)',cost:{mana:'{2}{P}{P}'},can:c=>c.member&&!c.used,ai:true,
    instantEffect(c,i,t,done){c.used=true;const k=mkCard(c.member,i,'hand');k.token=true;G.p[i].hand.push(k.id);freeCast(i,k,ok=>{if(!ok){G.p[i].hand.splice(G.p[i].hand.indexOf(k.id),1);k.zone='gone'}done()})}}]});

/* 223 · Land Sex */
S('Land Sex',{triggers:[{on:'step',cond:(c,d)=>d.step==='upkeep'&&d.active===c.ctrl&&G.p[1-c.ctrl].bf.filter(id=>is(C(id),'Land')).length>G.p[c.ctrl].bf.filter(id=>is(C(id),'Land')).length,text:'offspring target land an opponent controls, twice',
  targets:[{desc:'target land an opponent controls',filter:(o,x)=>o.t==='card'&&is(C(o.id),'Land')&&C(o.id).ctrl!==x.ctrl,ai:s=>bestOpp(s.legal,s.pi)}],
  resolve(x,done){const t=tg(x);if(t)for(let k=0;k<2;k++)tokenCopy(x.ctrl,t,{after:c=>{c.base={p:1,tg:1};c.mods.push({k:'addtypes',v:['Creature']},{k:'cantBlock'})}});done()}}]});

/* 224 · Tinker Toys */
S('Tinker Toys',{abilities:[{label:'{4}, {T}, Sacrifice this and another artifact: search for an artifact card',cost:{mana:'{4}',tap:true,sac:true,extra(c,i,cb){const a=G.p[i].bf.filter(id=>id!==c.id&&is(C(id),'Artifact'));if(!a.length)return cb(false);pickOwn(i,'Sacrifice another artifact.',a,x=>{if(!x)return cb(false);sacrifice(x);cb(true)})}},
  can:(c,i)=>G.p[i].bf.some(id=>id!==c.id&&is(C(id),'Artifact')),ai:true,resolve(x,done){searchLibrary(x.ctrl,c=>is(c,'Artifact'),'bf',()=>done())}}]});

/* 225 · the ourple man */
S('the ourple man',{kws:['lifelink'],triggers:[{on:'loseLife',cond:(c,d)=>d.pi===c.ctrl&&d.n>0,text:'discover X (life lost)',resolve(x,done){discover(x.ctrl,x.data.n,done)}}]});

/* 226 · Purplex */
S('Purplex',{targets:[{...T.spell,ai:s=>s.legal.find(o=>stackItem(o.sid).ctrl!==s.pi)}],aiCounter:(c,i)=>oppSpellOnStack(i),
  resolve(x,done){const s=stackItem(x.targets[0].sid);if(!s)return done();const p=s.ctrl;const h=G.p[p].hand;
    yesno(p,`Put your hand (${h.length} card${h.length===1?'':'s'}) into your sideboard so ${s.name} isn't countered?`,h.length<=1,y=>{if(y){for(const id of [...h])move(C(id),'sb');log(`${PN(p)} puts their hand into their sideboard.`)}else counter(s.sid,'Purplex');done()})},
  abilities:[{zone:'hand',label:'Transmute {U}{P}: search for a card with the same mana value (any)',cost:{mana:'{U}{P}',extra(c,i,cb){discard(c,'(transmute)');cb(true)}},sorcery:true,ai:false,resolve(x,done){searchLibrary(x.ctrl,()=>true,'hand',()=>done())}}],
  note:'Its mana value is whatever you want, so transmute finds any card.'});

/* 227 · Landland :) */
function landlandIn(c){const i=c.ctrl;searchLibrary(i,x=>is(x,'Land')&&(chars(x).sup.includes('Basic')||BASICS.some(b=>b[0]===x.name)),'ex',ids=>{for(const id of ids||[]){(c.inside=c.inside||[]).push(id);C(id).inLand=c.id}log(`${cname(c)} now holds ${(c.inside||[]).length} land${(c.inside||[]).length===1?'':'s'}.`)},{prompt:'Search for a basic land card to put into Landland :).'})}
S('Landland :)',{
  mana:c=>{if(c.zone!=='bf')return[];const o=new Set();for(const id of c.inside||[])for(const st of chars(C(id)).sub)if(LANDCOL[st])o.add(LANDCOL[st]);return o.size?[{tap:true,opts:[...o]}]:[]},
  triggers:[{on:'etb',self:true,text:'search for a basic land and put it into this zone',resolve(x,done){landlandIn(x.card);done()}}],
  abilities:[{label:'Exhaust — Landland :) enters',cost:{extra:exhaust},can:c=>!c.exhausted,ai:true,resolve(x,done){log(`${cname(x.card)} enters (again).`);emit('etb',{card:x.card,ctrl:x.ctrl});done()}}]});

/* 228 · Scared Foundry */
S('Scared Foundry',{asEnters(c,i,go){yesno(i,'Skip your next combat phase? (If not, Scared Foundry enters tapped.)',ownCreatures(i).length===0,y=>{if(y){G.p[i].skipCombat=true}else c.enterTapped=true;go()})},
  onEnter(c){if(c.enterTapped){c.tapped=true;c.enterTapped=false}},
  triggers:[{on:'step',zone:'any',cond:(c,d)=>d.step==='boc'&&G.p[d.active].skipCombat,text:'skip this combat',resolve(x,done){const p=G.p[G.active];p.skipCombat=false;p.noAtkTurn=G.turn;log(`${PN(G.active)} skips this combat phase.`);done()}}],
  restrict(s,kind,ctx){if(kind==='attack'&&ctx.card&&G.p[ctx.card.ctrl].noAtkTurn===G.turn)return false}});

/* 229 · Thomas */
S('Thomas',{kws:['haste'],protFrom:(c,src)=>src.sick&&is(src,'Creature'),
  triggers:[{on:'attacks',cond:(c,d)=>{const a=C(d.card.id);return a&&a.ctrl===c.ctrl&&G.attackers.some(id=>id!==a.id&&C(id)&&chars(C(id)).p>chars(a).p)},text:'training',resolve(x,done){const a=C(x.data.card.id);if(a&&a.zone==='bf')addCounter(a,'+1/+1');done()}},
    {on:'attacks',cond:(c,d)=>{if(d.card.id===c.id)c.attackedTurn=G.turn;return false},text:'',resolve(x,done){done()}}],
  abilities:[{label:'Boast — Sacrifice another creature or artifact: Thomas deals damage equal to his power to any target',cost:{extra(c,i,cb){const o=G.p[i].bf.filter(id=>id!==c.id&&(is(C(id),'Creature')||is(C(id),'Artifact')));pickOwn(i,'Sacrifice another creature or artifact.',o,x=>{if(!x)return cb(false);c.boastTurn=G.turn;sacrifice(x);cb(true)})}},
    can:(c,i)=>c.attackedTurn===G.turn&&c.boastTurn!==G.turn&&G.p[i].bf.some(id=>id!==c.id&&(is(C(id),'Creature')||is(C(id),'Artifact'))),ai:true,targets:[anyDmgSpec(4)],resolve(x,done){dealDamage(x.card,x.targets[0],Math.max(0,chars(x.card).p||0));done()}}],
  note:'Protection from summoning sickness: it has haste and protection from creatures that are summoning sick.'});

/* 230 · Dark Cod */
S('Dark Cod',{triggers:[{on:'step',cond:(c,d)=>d.step==='upkeep'&&d.active===c.ctrl,text:'reveal the top card, lose life equal to its mana value',resolve(x,done){const lib=G.p[x.ctrl].lib;if(!lib.length)return done();const t=C(lib[lib.length-1]);log(`${PN(x.ctrl)} reveals ${cname(t)}.`);lifeChange(x.ctrl,-mvOf(t));done()}}]});

/* 231 · Fetching Land */
S('Fetching Land',{findInstead:()=>true,foundTo:'bf',onEnter(c){if(G.p[c.ctrl].bf.filter(id=>id!==c.id&&is(C(id),'Land')).length>2)c.tapped=true}});

/* 232 · Siege Rhino from Reality Fracture */
S('Siege Rhino from Reality Fracture',{triggers:[{on:'etb',self:true,text:'each opponent discards three, you draw three',resolve(x,done){const p=1-x.ctrl,h=G.p[p].hand;const n=Math.min(3,h.length);
  chooseCards(p,`Discard ${n} cards.`,[...h],n,n,()=>botDiscard(p,n),ids=>{ids.forEach(id=>discard(C(id)));draw(x.ctrl,3);done()})}}]});

/* 233 · Dramatic Crossroads */
S('Dramatic Crossroads',{abilities:[{label:'{T}, Pay 1 life, Sacrifice: search for a Swamp card',cost:{tap:true,life:1,sac:true},ai:true,resolve(x,done){searchLibrary(x.ctrl,c=>/Swamp/.test(defOf(c.name).faces[0].t),'bf',()=>done())}},
  {label:'{ReverseT}, Pay 1 life, Sacrifice: search for a Plains card',cost:{tap:true,life:1,sac:true},ai:true,resolve(x,done){searchLibrary(x.ctrl,c=>/Plains/.test(defOf(c.name).faces[0].t),'bf',()=>done())}}]});

/* 234 · The Snooper */
S('The Snooper',{flash:true,triggers:[{on:'search',cond:(c,d)=>d.pi!==c.ctrl,text:'you may also search',resolve(x,done){const s=G.lastSearch;if(!s)return done();
  yesno(x.ctrl,'Also search your library the same way?',true,y=>{if(!y)return done();searchLibrary(x.ctrl,s.filter,s.to,()=>done(),{...s.opts,snoop:true})})}}]});

/* 235 · If nobody got me, I know my skeleton got me */
const skelRes=(x,done)=>{const n=Math.max(0,G.p[x.ctrl].life);createToken(x.ctrl,'Skeleton Token______',1,{base:{p:n,tg:n}});done()};
S('If nobody got me, I know my skeleton got me',{modes:c=>[{key:'main',label:'Cast {5}{B}',name:'Skeleton',cost:'{5}{B}',instant:true,resolve:skelRes},{key:'fh',label:'Cast free (fateful hour)',name:'Skeleton',cost:'',instant:true,can:(c,i)=>G.p[i].life<=5,resolve:skelRes}]});


/* ===== 236–260 ===== */
function copySpell(i,item,done,extra={}){if(copiesBanned()){log('Copies can’t be created (everyone has to be original).');return done()}const specs=targetSpecs(item);const fin=tg=>{G.stack.push({...item,...extra,sid:++G.sidc,copy:true,ctrl:i,targets:tg||item.targets||[],name:item.name+' (copy)'});log(`${PN(i)} copies ${esc(item.name)}.`);done()};
  if(specs.length&&item.targets&&item.targets.length)return yesno(i,'Choose new targets for the copy?',true,y=>{if(!y)return fin(null);chooseTargets(i,specs,{ctrl:i,label:item.name+' copy',src:item.src},tg=>fin(tg))});fin(null)}
const speedUp=(c,d)=>d.pi!==c.ctrl&&G.active===c.ctrl&&G.p[c.ctrl].speedTurn!==G.turn;
const speedTrig=(max)=>({on:'loseLife',cond:(c,d)=>speedUp(c,d)&&(G.p[c.ctrl].speed||1)<max,text:'speed increases',resolve(x,done){const p=G.p[x.ctrl];if(p.speedTurn===G.turn)return done();p.speedTurn=G.turn;p.speed=Math.min(max,(p.speed||1)+1);log(`${PN(x.ctrl)}'s speed is now ${p.speed}.`);done()}});

/* 236 · Admiral City of Brass */
S('Admiral City of Brass',{charMod(s,c,ch){if(c!==s&&c.ctrl===s.ctrl&&ch.p!=null&&ch.sub.includes('Pirate')){ch.p++;ch.tg++}},
  abilities:[{mana:true,label:'Raid — {T}: Add one mana of any color (2 damage to you unless you attacked this turn)',cost:{tap:true},opts:COLORS,after(c){if(G.p[c.ctrl].attackedTurn!==G.turn)dealDamage(c,{t:'player',p:c.ctrl},2)}}]});

/* 237 · Stripping Explorer */
S('Strip Mine (Token)',{abilities:[{mana:true,label:'{T}: Add {C}',cost:{tap:true},opts:['C']},{label:'{T}, Sacrifice: Destroy target land',cost:{tap:true,sac:true},targets:[{desc:'target land',filter:o=>o.t==='card'&&is(C(o.id),'Land'),ai:s=>bestOpp(s.legal,s.pi)}],ai:(c,i)=>G.p[1-i].bf.filter(id=>is(C(id),'Land')).length>=G.p[i].bf.filter(id=>is(C(id),'Land')).length,resolve(x,done){const t=tg(x);if(t)destroy(t);done()}}]});
S('Stripping Explorer',{triggers:[{on:'etb',self:true,text:'create a tapped Strip Mine',resolve(x,done){createToken(x.ctrl,'Strip Mine (Token)',1,{tapped:true});done()}}]});

/* 238 · Pseudo Coup */
const DIGITS=['Digit Token','Digit Token_','Digit Token__','Digit Token___','Digit Token____','Digit Token_____','Digit Token______','Digit Token_______','Digit Token________','Digit Token_________'];
for(const d of DIGITS)S(d,{protFrom:(c,src)=>mvOf(src)===c.digit,restrict(s,kind,ctx){if(kind==='block'&&ctx.card===s&&ctx.attacker&&mvOf(ctx.attacker)===s.digit)return false}});
S('Pseudo Coup',{resolve(x,done){for(let n=1;n<=(x.x||0);n++)createToken(x.ctrl,DIGITS[(n-1)%10],1,{base:{p:n,tg:n},mods:[{k:'types',v:['Creature'],sub:['Digit']},{k:'color',v:['W']}],after:t=>{t.digit=n}});done()}});

/* 239 · Gullgifter */
S('Bird Token_',{});
const gullModes=c=>[{key:'main',label:'Cast Gullgifter {2}{U}',name:'Gullgifter',cost:'{2}{U}',perm:true,extraCost(cc,i,cb){yesno(i,'Promise a gift (an opponent gets two tapped 1/1 Birds)?',false,y=>{cc.gift=y;cc.evoked=false;cb(true)})}},
  {key:'evoke',label:'Evoke {U}',name:'Gullgifter (evoked)',cost:'{U}',perm:true,aiSkip:()=>true,extraCost(cc,i,cb){yesno(i,'Promise a gift?',false,y=>{cc.gift=y;cc.evoked=true;cb(true)})}}];
S('Gullgifter',{modes:gullModes,triggers:[{on:'etb',self:true,text:'draw two, then discard two unless the gift was promised',resolve(x,done){const c=x.card,i=x.ctrl;if(c.gift)createToken(1-i,'Bird Token_',2,{tapped:true});draw(i,2);
  const fin=()=>{if(c.evoked&&c.zone==='bf')sacrifice(c);c.gift=false;c.evoked=false;done()};if(c.gift)return fin();const h=G.p[i].hand;const n=Math.min(2,h.length);chooseCards(i,`Discard ${n} cards.`,[...h],n,n,()=>botDiscard(i,n),ids=>{ids.forEach(id=>discard(C(id)));fin()})}}]});

/* 240 · Milk Ritual */
function milk(i,n,done){if(n>0){addMana(i,'Milk',n);log(`${PN(i)} adds ${'{Milk}'.repeat(n)}.`)}done()}
S('Milk Ritual',{aiSkip:()=>true,resolve(x,done){milk(x.ctrl,3,()=>milk(1-x.ctrl,3,done))}});

/* 241 · Fourth Year Lingus */
S('Fourth Year Lingus',{modes:c=>[0,1,2,3].map(n=>({key:'sq'+n,label:n?`Cast with squad ×${n} {${1+n}}{R}{W}`:'Cast Fourth Year Lingus {1}{R}{W}',name:'Fourth Year Lingus',cost:`{${1+n}}{R}{W}`,perm:true,extraCost(cc,i,cb){cc.squad=n;cb(true)}})),
  triggers:[{on:'etb',self:true,cond:c=>c.squad>0&&!c.token,text:'squad',resolve(x,done){const n=x.card.squad;x.card.squad=0;for(let k=0;k<n;k++)tokenCopy(x.ctrl,x.card);done()}},
    {on:'combatDamagePlayer',cond:(c,d)=>{const s=C(d.card.id);return s&&s.ctrl===c.ctrl&&chars(s).sub.includes('Lingus')&&(c.token||!G.p[c.ctrl].bf.some(id=>C(id).name==='Fourth Year Lingus'&&!C(id).token&&C(id)!==c))&&d.card.id===c.id},text:'you become the Valedictorian',resolve(x,done){G.monarch=x.ctrl;log(`${PN(x.ctrl)} becomes the Valedictorian.`);done()}}],
  note:'The Valedictorian works like the monarch.'});

/* 242 · Master Ball */
S('Master Ball',{exileAfter:true,targets:[{...T.creature,ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(!t)return done();log(`${PN(x.ctrl)} catches ${cname(t)}!`);
  if(t.token){move(t,'gone');return done()}move(t,'gy');const a=G.p[t.owner].gy;a.splice(a.indexOf(t.id),1);t.owner=x.ctrl;t.zone='sb';G.p[x.ctrl].sb.push(t.id);t.companion=true;done()},
  note:'The caught creature becomes a companion in your sideboard (you may pay {3} at sorcery speed to put it into your hand).'});

/* 243 · Regigigas */
S('Regigigas',{onEnter(c){if(c.fromHand){addCounter(c,'slow',4);c.fromHand=false}},
  charMod(s,c,ch){if(s===c&&(c.cnt.slow||0)>0){ch.p-=4;ch.tg-=4;ch.kw.add('last strike')}},
  triggers:[{on:'cast',self:true,zone:'any',cond:(c,d)=>d.card.id===c.id&&d.from==='hand',text:'',resolve(x,done){done()}},
    {on:'step',cond:(c,d)=>d.step==='upkeep'&&d.active===c.ctrl&&(c.cnt.slow||0)>0,text:'remove a slow counter',resolve(x,done){addCounter(x.card,'slow',-1);done()}}],});
(()=>{const s=SCRIPTS['Regigigas'];s.triggers[0].cond=(c,d)=>{if(d.card.id===c.id&&d.from==='hand')c.fromHand=true;return false}})();

/* 244 · Crumble Beginnings */
S('Crumble Beginnings',{resolve(x,done){const i=x.ctrl;chooseMode(i,'A little bit of a beginning phase: choose one.',['Untap','Upkeep','Draw'],2,k=>{
  if(k===0){for(const id of G.p[i].bf){const c=C(id);if(!sc(c).noUntap)c.tapped=false}emit('untap',{pi:i});log(`${PN(i)} untaps.`)}else if(k===1){emit('step',{step:'upkeep',active:i});log(`${PN(i)} has a little upkeep.`)}else draw(i,1);done()})},
  note:'The bit of beginning phase happens as it resolves.'});

/* 245 · DJ Gaak's Sick-Ass Warehouse Rave */
S("DJ Gaak's Sick-Ass Warehouse Rave",{abilities:[{label:'{T}, Pay 2 life, Sacrifice: search for a Forest or Nebula card',cost:{tap:true,life:2,sac:true},ai:true,resolve(x,done){searchLibrary(x.ctrl,c=>/Forest|Nebula/.test(defOf(c.name).faces[0].t),'bf',()=>done())}},
  {zone:'gy',label:'{3}{G/P} (convoke and delve only): return it to the battlefield tapped',sorcery:true,ai:true,can:(c,i)=>{const cr=ownCreatures(i).filter(x=>!x.tapped),n=cr.length+G.p[i].gy.length-1;return (n>=4&&cr.some(x=>chars(x).cols.includes('G')))||(n>=3&&G.p[i].life>2)},
    cost:{extra(c,i,cb){const cr=ownCreatures(i).filter(x=>!x.tapped).map(x=>x.id),gy=G.p[i].gy.filter(id=>id!==c.id);const pool=[...cr,...gy];
      const isG=id=>cr.includes(id)&&chars(C(id)).cols.includes('G');const canG=pool.length>=4&&cr.some(isG),canL=pool.length>=3&&G.p[i].life>2;
      const go=life=>chooseCards(i,life?'Convoke and delve: tap creatures you control and exile cards from your graveyard for {3} (you pay 2 life for {G/P}).':'Convoke and delve: tap creatures you control and exile cards from your graveyard (4 total, one of them a green creature for {G/P}).',pool,life?3:4,life?3:4,()=>{if(life)return pool.slice(0,3);const g=cr.find(isG);return [g,...pool.filter(id=>id!==g)].slice(0,4)},ids=>{
        if(!life&&!ids.some(isG)){log('One of them must be a green creature.');return cb(false)}if(life)lifeChange(i,-2);for(const id of ids){const x=C(id);if(x.zone==='bf')x.tapped=true;else exile(x,'(delve)')}cb(true)});
      if(canG&&canL)return ask(i,{kind:'choice',prompt:'Pay {G/P} with a green creature or 2 life?',options:['Green creature','2 life'],ai:()=>0},k=>go(k===1));
      go(!canG)}},
    resolve(x,done){if(x.card.zone==='gy')enterBf(x.card,x.ctrl,{tapped:true});done()}}]});

/* 246 · The Venture Bros */
const BROS=[['Evil Bro','Trapped Entry',(i)=>{lifeChange(0,-1);lifeChange(1,-1)}],['Good Bro','Yawning Portal',(i)=>lifeChange(i,1)]];
S('The Venture Bros',{triggers:[{on:'venture',cond:(c,d)=>d.pi===c.ctrl,text:'+1/+1 counter',resolve(x,done){addCounter(x.card,'+1/+1');done()}},
  {on:'attacks',cond:(c,d)=>C(d.card.id)?.ctrl===c.ctrl&&c.broTurn!==G.turn,text:'venture into one of The Venture Bros',resolve(x,done){const c=x.card;if(c.broTurn===G.turn)return done();c.broTurn=G.turn;c.bro=c.bro||[0,0];
    chooseMode(x.ctrl,'Venture into which Bro?',BROS.map((b,k)=>`${b[0]} (${b[1]} ${c.bro[k]+1}/5)`),G.p[1-x.ctrl].life<G.p[x.ctrl].life?0:1,k=>{c.bro[k]++;log(`${PN(x.ctrl)} ventures into ${BROS[k][1]} (${BROS[k][0]}).`);BROS[k][2](x.ctrl);emit('venture',{pi:x.ctrl});if(c.bro[k]>=5){c.bro[k]=0;log(`${BROS[k][0]} is completed.`)}done()})}}]});

/* 247 · Thran Dynamo … */
S("Thran Dynamo That I Siphon Free Power with from My Neighbor's OutDoor Charge Port",{abilities:[{mana:true,label:'{T}: Add {C}{C}, get {E}, stun a tapped land',cost:{tap:true},opts:['C'],amount:2,
  after(c){const p=G.p[c.ctrl],i=c.ctrl;p.energy=(p.energy||0)+1;G.trig.push({src:c.id,ctrl:i,key:'delayed',name:'Thran Dynamo',data:{},fn:(x,d)=>{const l=perms().filter(k=>is(k,'Land')&&k.tapped).map(k=>k.id);if(!l.length)return d();
    chooseCards(i,'Put a stun counter on up to one tapped land.',l,0,1,()=>{const o=l.map(C).filter(k=>k.ctrl!==i);return o.length?[o[0].id]:[]},ids=>{const t=C(ids[0]);if(t){addCounter(t,'stun');log(`${cname(t)} gets a stun counter.`)}d()})}})}}]});

/* 248 · One Battle After Another */
registerDef('Oscar Token_',{...CUBE.cards['Oscar Token'],t:'Token Artifact Creature — Oscar',p:'1',tg:'1',o:'This creature can’t block.\n{T}, Sacrifice this artifact: Add one mana of any color.'});
S('Oscar Token_',{abilities:[{mana:true,label:'{T}, Sacrifice: Add one mana of any color',cost:{tap:true,sac:true},opts:COLORS}]});
S('One Battle After Another',{onEnter(c){c.cnt.defense=1},triggers:[{on:'etb',self:true,text:'create an Oscar',resolve(x,done){createToken(x.ctrl,'Oscar Token_');done()}}],
  defeated(c,own,done){castTransformed(own,c,()=>done())}});

/* 249 · Venser, Shape Savant */
S('Venser, Shape Savant <HC9>',{triggers:[{on:'etb',self:true,text:'return target spell or permanent to the SQUARE HOLE',targets:[{desc:'target spell or permanent',filter:o=>o.t==='card'||(o.t==='stack'&&stackItem(o.sid)?.kind==='spell'),ai:s=>s.legal.find(o=>o.t==='stack'&&stackItem(o.sid).ctrl!==s.pi)||bestOpp(s.legal,s.pi)}],
  resolve(x,done){const o=x.targets[0];if(o.t==='stack'){const s=stackItem(o.sid);if(s){G.stack.splice(G.stack.indexOf(s),1);if(!s.copy)exile(C(s.src),'into the SQUARE HOLE');}}else{const t=C(o.id);if(t)exile(t,'into the SQUARE HOLE')}done()}}]});

/* 250 · Mox Pachinko */
const PACHINKO=[['C'],['C','C'],['C','B','C'],['C','U','R','C'],['0','W','P','G','0']];
S('Mox Pachinko',{abilities:[{mana:true,label:'{T}: Randomly venture into Pachinko',cost:{tap:true},opts:['C'],produce(c,i){if(c.prow==null){c.prow=0;c.ppos=0}else{c.prow++;c.ppos+=Math.random()*2|0}
  const k=PACHINKO[c.prow][c.ppos];if(k!=='0')addMana(i,k);log(`The ball drops into row ${c.prow+1}: ${k==='0'?'{0}':'{'+k+'}'}.`);
  if(c.prow>=PACHINKO.length-1){log('Pachinko is complete.');sacrifice(c)}},produceLabel:'Pachinko mana'}]});

/* 251 · Rakdos's Awesome Ramp */
S("Rakdos's Awesome Ramp",{oneFace:true,modes:c=>[{key:'spec',label:'Cast for spectacle {B/R} (no land drop)',name:"Rakdos's Awesome Ramp",cost:'{B/R}',perm:true,can:(c,i)=>G.p[1-i].lostTurn===G.turn}],
  onEnter(c){if(G.p[c.ctrl].attackedTurn!==G.turn)c.tapped=true},abilities:[{mana:true,label:'{T}: Add {B} or {R}',cost:{tap:true},opts:['B','R']}]});

/* 252 · Pitchfork */
const pitchRes=(x,done)=>{const s=stackItem(x.targets[0].sid);if(!s)return done();copySpell(x.ctrl,s,done,{red:true})};
const pitchSpec={...T.spell,harm:false,ai:s=>s.legal.find(o=>stackItem(o.sid).ctrl===s.pi)};
S('Pitchfork',{modes:c=>[{key:'main',label:'Cast Pitchfork {1}{R}{R}',cost:'{1}{R}{R}',instant:true,targets:[pitchSpec],resolve:pitchRes,aiSkip:()=>true},
  {key:'alt',label:'Cast Pitchfork: pay 1 life and exile a red card from your hand',name:'Pitchfork',cost:'',instant:true,targets:[pitchSpec],resolve:pitchRes,aiSkip:()=>true,can:(c,i)=>G.p[i].hand.some(id=>id!==c.id&&chars(C(id)).cols.includes('R')),
    extraCost(c,i,cb){const r=G.p[i].hand.filter(id=>id!==c.id&&chars(C(id)).cols.includes('R'));pickOwn(i,'Exile a red card from your hand.',r,x=>{if(!x)return cb(false);exile(x);lifeChange(i,-1);cb(true)})}}]});

/* 253 · Snake Attack */
S('Snake Attack',{abilities:[{label:'{R}: put a creature card from your hand onto the battlefield as a 1/1 green Snake with haste',cost:{mana:'{R}'},can:(c,i)=>G.p[i].hand.some(id=>is(C(id),'Creature')),ai:(c,i)=>sorcerySpeed(i),
  instantEffect(c,i,t,done){const cr=G.p[i].hand.filter(id=>is(C(id),'Creature'));pickOwn(i,'Choose a creature card.',cr,x=>{if(!x)return done();enterBf(x,i,{why:'as a Snake'});x.base={p:1,tg:1};x.mods.push({k:'types',v:['Creature'],sub:['Snake']},{k:'color',v:['G']},{k:'kw',v:'haste'});done()},false)}}]});

/* 254 · Pool of Peanut Butter */
S('Pool of Peanut Butter',{});

/* 255 · Izzet Raceway */
S('Izzet Raceway',{onEnter(c){if(!G.p[c.ctrl].speed)G.p[c.ctrl].speed=1},triggers:[speedTrig(1e9)],
  abilities:[{mana:true,label:'{T}: Add X {U} or {R} (X = speed), X damage to you',cost:{tap:true},opts:['U','R'],produce(c,i,col){const n=G.p[i].speed||1;dealDamage(c,{t:'player',p:i},n);comboMana(i,['U','R'],n,col)},produceLabel:'X mana'}]});

/* 256 · Verdant Force, Shoving Saprolings … */
S('Verdant Force, Shoving Saprolings Through Your Mail Slot',{triggers:[{on:'step',cond:(c,d)=>d.step==='cleanup',text:'create a Saproling',resolve(x,done){createToken(x.ctrl,'Saproling Token_');done()}}]});

/* 257 · Disciple of Sblorg */
const sbSpec=(f,desc)=>({desc,zone:'any',filter:o=>o.t==='card'&&C(o.id).zone==='sb'&&f(C(o.id)),ai:s=>s.legal.find(o=>C(o.id).owner!==s.pi)||s.legal[0]});
const sbObjs=(f)=>[...G.p[0].sb,...G.p[1].sb].filter(id=>f(C(id)));
registerDef('Clown Token_',{...CUBE.cards['Clown Token'],t:'Token Creature — Clown',p:'1',tg:'1',c:['P']});
registerDef('Dinosaur Token (Sblorg)',{...CUBE.cards['Dinosaur Token_____'],t:'Token Creature — Dinosaur',p:'6',tg:'6',c:['G'],o:'Trample'});
function sblorg(i,f,prompt,cb){const ids=sbObjs(f);chooseCards(i,prompt,ids,1,1,()=>[ids.find(id=>C(id).owner!==i)||ids[0]],r=>{if(!r.length)return cb(false);exile(C(r[0]),'from a sideboard');cb(true)})}
S('Disciple of Sblorg',{abilities:[
  {mana:true,label:'{T}, exile a nonbasic land card from a sideboard: Add one mana of any color',cost:{tap:true},opts:COLORS,can:()=>sbObjs(c=>is(c,'Land')&&!chars(c).sup.includes('Basic')).length>0,pre(c,i,cb){sblorg(i,x=>is(x,'Land')&&!chars(x).sup.includes('Basic'),'Exile a nonbasic land card from a sideboard.',cb)}},
  {label:'{1}{P}, {T}: exile an instant or sorcery from a sideboard, create a tapped Clown',cost:{mana:'{1}{P}',tap:true,extra(c,i,cb){sblorg(i,x=>is(x,'Instant')||is(x,'Sorcery'),'Exile an instant or sorcery card from a sideboard.',cb)}},can:()=>sbObjs(x=>is(x,'Instant')||is(x,'Sorcery')).length>0,ai:true,resolve(x,done){createToken(x.ctrl,'Clown Token_',1,{tapped:true});done()}},
  {label:'{4}{G}{G}, {T}: exile a creature from a sideboard, create a 6/6 Dinosaur',cost:{mana:'{4}{G}{G}',tap:true,extra(c,i,cb){sblorg(i,x=>is(x,'Creature'),'Exile a creature card from a sideboard.',cb)}},can:()=>sbObjs(x=>is(x,'Creature')).length>0,ai:true,resolve(x,done){createToken(x.ctrl,'Dinosaur Token (Sblorg)');done()}}]});

/* 258 · Sucks // Suck */
S('Sucks // Suck',{modes:c=>[{key:'main',label:'Cast Sucks {1}{W}{B}',name:'Sucks',cost:'{1}{W}{B}',targets:[{...T.perm,ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(t)destroy(t);done()}},
  {key:'aft',label:'Cast Suck {2}{W} (aftermath)',name:'Suck',cost:'{2}{W}',fromGy:true,exileAfter:true,face:1,targets:[claimSpec],resolve(x,done){const t=tg(x);if(t)destroy(t);done()}}]});

/* 259 · Nahiri Aligns the Cryptoliths … */
registerDef('Monkey Pirate (face-down)',{...CUBE.cards['Monkey Pirate'],t:'Legendary Creature — Monkey Pirate',p:'2',tg:'1',o:'Haste (dashed)'});
S('Nahiri Aligns the Cryptoliths to Channel Every Single Leyline on Innistrad into This One Monkey',{conspiracy:true,gameStart(c,done){if(c.zone!=='cmd')move(c,'cmd');done()},
  triggers:[{on:'step',zone:'cmd',cond:(c,d)=>d.step==='upkeep'&&d.active===c.owner&&!c.used,text:'reveal a red card: it becomes a dashed Monkey Pirate',resolve(x,done){const c=x.card,i=c.owner;c.used=true;const r=G.p[i].hand.filter(id=>chars(C(id)).cols.includes('R'));
    chooseCards(i,'You may reveal a red card and put it onto the battlefield face down as a legendary 2/1 Monkey Pirate (dashed).',r,0,1,()=>r.slice(0,1),ids=>{if(!ids.length)return done();const m=C(ids[0]);enterBf(m,i,{why:'face down'});m.became='Monkey Pirate (face-down)';m.mods.push({k:'kw',v:'haste'});
      delayed(c,i,'Dash','step',(y,d)=>{if(m.zone==='bf')bounce(m);d()},d=>d.step==='end');done()})}}]});

/* 260 · Nay */
S('Nay',{targets:[{...T.spell,ai:s=>s.legal.find(o=>stackItem(o.sid).ctrl!==s.pi)}],aiCounter:(c,i)=>oppSpellOnStack(i),resolve(x,done){const s=stackItem(x.targets[0].sid);if(!s)return done();createToken(s.ctrl,'Horse Token___');counter(s.sid,'Nay');done()}});


/* ===== 261–285 ===== */
function blitz(c,i){c.mods.push({k:'kw',v:'haste'});c.blitzed=true;const id=c.id;
  delayed(c,i,'Blitz','dies',(y,d)=>{draw(i,1);d()},d=>d.card.id===id);
  delayed(c,i,'Blitz','step',(y,d)=>{const x=C(id);if(x&&x.zone==='bf')sacrifice(x);d()},d=>d.step==='end')}

/* 261 · Bluegrowth */
S('Bluegrowth',{targets:[{desc:'target card in your graveyard',zone:'gy',filter:(o,x)=>o.t==='card'&&C(o.id).zone==='gy'&&C(o.id).owner===x.ctrl,harm:false,ai:s=>s.legal.sort((a,b)=>mvOf(C(b.id))-mvOf(C(a.id)))[0]}],
  resolve(x,done){const t=tg(x);if(t&&t.zone==='gy'){move(t,'lib');log(`${cname(t)} is unmilled onto the top of the library.`)}draw(x.ctrl,1);done()}});

/* 262 · Jace's Beach House */
S("Jace's Beach House",{asEnters(c,i,go){const n=Math.max(0,3-(G.spellsTurn||0));if(!n)return go();if(G.p[i].life<=n){c.enterTapped=true;return go()}
  yesno(i,`Pay ${n} life (3 minus the storm count) so it enters untapped?`,G.p[i].life>12,y=>{if(y)lifeChange(i,-n);else c.enterTapped=true;go()})},onEnter(c){if(c.enterTapped){c.tapped=true;c.enterTapped=false}}});

/* 263 · SCOTLAND MENTIONED */
S('SCOTLAND MENTIONED',{targets:[{...T.spell,ai:s=>s.legal.find(o=>stackItem(o.sid).ctrl!==s.pi)}],aiCounter:(c,i)=>oppSpellOnStack(i),
  resolve(x,done){const s=stackItem(x.targets[0].sid);if(!s)return done();s.scotland=true;if(s.perm)C(s.src).scotland=true;log(`Every line of ${esc(s.name)} now reads <b>SCOTLAND FOREVER!</b>`);done()}});

/* 264 · Battle Pass */
S('Battle Pass',{modes:c=>[{key:'free',label:'Cast Battle Pass {1}{B}',name:'Battle Pass',cost:'{1}{B}',perm:true,extraCost(cc,i,cb){cc.premium=false;cb(true)}},{key:'prem',label:'Cast with the premium pass {4}{B}{B}',name:'Battle Pass (premium)',cost:'{4}{B}{B}',perm:true,extraCost(cc,i,cb){cc.premium=true;cb(true)}}],
  ...saga([sagaT({desc:'target creature an opponent controls',filter:(o,x)=>o.t==='card'&&is(C(o.id),'Creature')&&C(o.id).ctrl!==x.ctrl,ai:s=>bestOpp(s.legal,s.pi)},(x,o,d)=>{const t=C(o.id);t.mods.push({k:'pt',v:[-3,-3],eot:true});
      if(x.card.premium)for(const c of ownCreatures(t.ctrl))if(c!==t)c.mods.push({k:'pt',v:[-3,-3],eot:true});d()}),
    (x,d)=>surveil(x.ctrl,3,()=>{if(x.card.premium){draw(x.ctrl,3);lifeChange(x.ctrl,-3)}d()}),
    (x,d)=>{if(!x.card.premium){log('No more rewards for freeloaders.');return d()}chooseTargets(x.ctrl,[{...T.player,ai:s=>({t:'player',p:G.p[0].gy.filter(id=>is(C(id),'Creature')).length>G.p[1].gy.filter(id=>is(C(id),'Creature')).length?0:1})}],{ctrl:x.ctrl,label:'Battle Pass'},t=>{
      if(t)for(const id of [...G.p[t[0].p].gy])if(is(C(id),'Creature'))enterBf(C(id),x.ctrl);d()})}])});

/* 265 · Sylvan Library Overdue Book Recall */
S('Sylvan Library Overdue Book Recall',{resolve(x,done){const i=x.ctrl;draw(i,1);yesno(i,'Draw two additional cards?',G.p[i].life>12,y=>{if(!y)return done();const before=new Set(G.p[i].hand);draw(i,2);const got=G.p[i].hand.filter(id=>!before.has(id));
  const each=k=>{if(k>=got.length)return done();const c=C(got[k]);yesno(i,`Pay 4 life to keep ${chars(c).name}? (Otherwise it goes back on top.)`,G.p[i].life>10,p=>{if(p)lifeChange(i,-4);else move(c,'lib');each(k+1)})};each(0)})}});

/* 266 · Karn Marx */
S('Karn Marx',{triggers:[{on:'etb',self:true,text:'seize the means of mana production',resolve(x,done){const i=x.ctrl;const got=perms().filter(c=>c.ctrl!==i&&manaAbilities(c).length);
  for(const c of got){gainControl(c,i);c.tapped=false;c.sick=false}log(`${PN(i)} seizes ${got.length} means of production.`);
  if(got.length)delayed(x.card,i,'Karn Marx','step',(y,d)=>{for(const c of got)if(c.zone==='bf'&&c.ctrl===i){const a=G.p[i].bf;a.splice(a.indexOf(c.id),1);c.ctrl=c.owner;G.p[c.owner].bf.push(c.id)}log('The means of production return.');d()},d=>d.step==='cleanup');done()}}]});

/* 267 · Around the World */
S('Around the World',{exileAfter:true,resolve(x,done){if(!x.card.token)x.card.paradigm=true;searchLibrary(x.ctrl,c=>is(c,'Land'),'hand',()=>done())},
  triggers:[{on:'step',zone:'ex',cond:(c,d)=>c.paradigm&&d.step==='main1'&&d.active===c.owner,text:'Paradigm: you may cast a copy',resolve(x,done){paradigmCopy(x.card,x.card.owner,false,done)}}]});

/* 268 · Run Into Your Ex */
S('Run Into Your Ex',{modes:c=>[
  {key:'a',label:'Reminisce — destroy target noncreature artifact {1}{R}',name:'Run Into Your Ex',cost:'{1}{R}',instant:true,targets:[{desc:'target noncreature artifact',filter:o=>o.t==='card'&&is(C(o.id),'Artifact')&&!is(C(o.id),'Creature'),ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(t)destroy(t);done()}},
  {key:'b',label:'Flee — target creature gains haste {1}{R}',name:'Run Into Your Ex',cost:'{1}{R}',instant:true,aiSkip:()=>true,targets:[{...T.creature,harm:false}],resolve(x,done){const t=tg(x);if(t)t.mods.push({k:'kw',v:'haste',eot:true});done()}},
  {key:'c',label:'Friendly Chat — 3 damage to target creature {1}{R}',name:'Run Into Your Ex',cost:'{1}{R}',instant:true,targets:[{...T.creature,ai:s=>bestOpp(s.legal,s.pi,c=>chars(c).tg-c.dmg<=3)}],resolve(x,done){dealDamage(x.card,x.targets[0],3);done()}}]});

/* 269 · Spalding™ Tarn */
S('Spalding™ Tarn',{abilities:[{label:'{T}, Pay 1 life, Sacrifice: search for an Island or Mountain; it bounces twice',cost:{tap:true,life:1,sac:true},ai:true,
  resolve(x,done){searchLibrary(x.ctrl,c=>/Island|Mountain/.test(defOf(c.name).faces[0].t),'bf',ids=>{const c=ids&&ids[0]&&C(ids[0]);if(c)for(let k=0;k<2;k++){if(c.zone!=='bf')break;bounce(c);enterBf(c,x.ctrl,{why:'(it bounces)'})}done()})}}]});

/* 270 · Tibalt's Resolve */
S("Tibalt's Resolve",{resolve(x,done){const i=x.ctrl,lib=G.p[i].lib;for(let k=0;k<4&&lib.length;k++){const c=C(lib[lib.length-1]);exile(c,'(sent to HELL)');c.playUntil=G.turn+2}done()}});

/* 271 · Masterclass: Learn Planeswalking with Jace */
const lvlPw=(lv,cost,label,res,targets)=>{const a=pw(cost,label,res,targets);const c0=a.can;return{...a,can:(c,i)=>(c.level||1)>=lv&&c0(c,i)}};
S('Masterclass: Learn Planeswalking with Jace',{
  charMod(s,c,ch){if(s===c&&(c.level||1)>=3){if(!ch.types.includes('Planeswalker'))ch.types.push('Planeswalker');if(!ch.sup.includes('Legendary'))ch.sup.push('Legendary');if(!ch.sub.includes('Jace'))ch.sub.push('Jace')}},
  abilities:[lvlPw(1,1,'Draw a card, then discard a card',(x,done)=>{draw(x.ctrl,1);const h=G.p[x.ctrl].hand;if(!h.length)return done();chooseCards(x.ctrl,'Discard a card.',[...h],1,1,()=>botDiscard(x.ctrl,1),ids=>{discard(C(ids[0]));done()})}),
    {label:'{1}{U}: Level 2',cost:{mana:'{1}{U}'},sorcery:true,can:c=>(c.level||1)===1,ai:true,resolve(x,done){x.card.level=2;log(`${cname(x.card)} is now level 2.`);done()}},
    lvlPw(2,2,'+1/+1 counter on target creature for each card you’ve drawn this turn',(x,done)=>{const t=tg(x);if(t)addCounter(t,'+1/+1',G.p[x.ctrl].drawn||0);done()},[{...T.creature,harm:false,ai:s=>bestOwn(s.legal,s.pi)}]),
    {label:'{2}{U}{U}: Level 3',cost:{mana:'{2}{U}{U}'},sorcery:true,can:c=>(c.level||1)===2,ai:true,resolve(x,done){x.card.level=3;log(`${cname(x.card)} becomes a legendary Jace planeswalker.`);done()}},
    lvlPw(3,-10,'Target player mills 20 cards',(x,done)=>{const p=x.targets[0].p,lib=G.p[p].lib;for(let k=0;k<20&&lib.length;k++)move(C(lib[lib.length-1]),'gy');log(`${PN(p)} mills 20.`);done()},[playerOppSpec])]});

/* 272 · Blasted Vandal // Vandalblast */
const vandalSpec={desc:'target artifact you don’t control',optional:true,filter:(o,x)=>o.t==='card'&&is(C(o.id),'Artifact')&&C(o.id).ctrl!==x.ctrl,ai:s=>bestOpp(s.legal,s.pi)};
S('Blasted Vandal // Vandalblast',{entersPrepared:true,
  modes:c=>[{key:'main',label:'Cast Blasted Vandal {1}{R}',name:'Blasted Vandal',cost:'{1}{R}',perm:true,extraCost(cc,i,cb){cc.blitzCast=false;cb(true)}},{key:'blitz',label:'Blitz {3}{R}',name:'Blasted Vandal (blitzed)',cost:'{3}{R}',perm:true,aiSkip:()=>true,extraCost(cc,i,cb){cc.blitzCast=true;cb(true)}}],
  onEnter(c){if(c.blitzCast){c.blitzCast=false;c.overprep=true;blitz(c,c.ctrl)}},
  prep:{targets:[vandalSpec],ai:(c,i)=>G.p[1-i].bf.some(id=>is(C(id),'Artifact')),resolve(x,done){if(x.card.overprep){for(const c of perms().filter(c=>c.ctrl!==x.ctrl&&is(c,'Artifact')))destroy(c)}else{const t=tg(x);if(t)destroy(t)}done()}}});

/* 273 · Every Ikea Is The Same Building */
S('Every Ikea Is The Same Building',{conspiracy:true,gameStart(c,done){if(c.zone!=='cmd')move(c,'cmd');done()},
  abilities:[{zone:'cmd',label:'{W}{W}, sideboard a card from your hand: put a card from IKEA (your exile) into your hand',cost:{mana:'{W}{W}',extra(c,i,cb){const h=G.p[i].hand;if(!h.length)return cb(false);chooseCards(i,'Sideboard a card from your hand.',[...h],1,1,()=>botDiscard(i,1),ids=>{move(C(ids[0]),'sb');cb(true)})}},
    can:(c,i)=>(G.p[i].ikea||[]).some(id=>C(id).zone==='ikea')&&G.p[i].hand.length>0,ai:(c,i)=>(G.p[i].ikea||[]).some(id=>mvOf(C(id))>=3),resolve(x,done){const i=x.ctrl,e=G.p[i].ikea||[];pickOwn(i,'Choose a card from IKEA.',e.filter(id=>C(id).zone==='ikea'),t=>{if(t){e.splice(e.indexOf(t.id),1);t.owner=i;t.zone='hand';G.p[i].hand.push(t.id);log(`${PN(i)} takes ${cname(t)} out of IKEA.`)}done()},false)}}]});

/* 274 · Final Forcetune */
S('Final Forcetune',{resolve(x,done){const i=x.ctrl;G.extra.unshift({p:i,forcetune:true});log(`${PN(i)} will take another turn.`);done()},
  triggers:[{on:'step',zone:'any',cond:(c,d)=>d.step==='end'&&G.turnFlags?.forcetune&&d.active===c.owner&&G.turnFlags.ftDone!==true,text:'pay 1 life and exile a red card, or lose the game',resolve(x,done){const i=x.card.owner;G.turnFlags.ftDone=true;const r=G.p[i].hand.filter(id=>chars(C(id)).cols.includes('R'));
    if(!r.length){log(`${PN(i)} has no red card to exile and loses the game.`);G.p[i].lost=true;return done()}pickOwn(i,'Exile a red card from your hand (and pay 1 life) or lose the game.',r,c=>{if(!c){G.p[i].lost=true;return done()}exile(c);lifeChange(i,-1);done()})}}]});

/* 275 · To Shreds You Say? */
S('To Shreds You Say?',{flashback:'{3}{B}{R}',targets:[{...T.creature,ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(t){const n=Math.max(0,chars(t).tg);addCounter(t,'-1/-1',n);log(`${cname(t)} gets ${n} -1/-1 counters. Well, how's his wife holding up?`)}done()}});

/* 276 · Thraben Precinct */
S('Thraben Precinct',{triggers:[{on:'etb',self:true,text:'investigate three times',resolve(x,done){createToken(x.ctrl,'Clue Token_',3);done()}}]});

/* 277 · Shark Double */
S('Shark Double',{triggers:[{on:'etb',self:true,text:'you may have it enter as a copy',resolve(x,done){const c=x.card,i=x.ctrl;const o=G.p[i].bf.filter(id=>id!==c.id);if(!o.length)return done();
  chooseCards(i,'Shark Double: choose a permanent you control to copy (or none).',o,0,1,()=>{const b=o.map(C).sort((a,b)=>botValue(b)-botValue(a))[0];return botValue(b)>5?[b.id]:[]},ids=>{if(!ids.length)return done();const t=C(ids[0]);
    c.became=t.became||t.name;c.face=t.face||0;c.base={p:5,tg:5};c.mods.push({k:'addtypes',v:['Creature']},{k:'color',v:['U']},{k:'kw',v:'flying'},{k:'nolegend'});log(`Shark Double becomes a copy of ${cname(t)} (a 5/5 blue flying Shark).`);done()})}}]});

/* 278 · Exotic Dorkard */
S('Exotic Dorkard',{mana:c=>{if(c.zone!=='bf')return[];const o=new Set();for(const l of G.p[1-c.ctrl].bf.map(C).filter(x=>is(x,'Land')))for(const m of (sc(l).mana?[]:manaAbilitiesRaw(l)))for(const k of m.opts||[])if(COLORS.includes(k))o.add(k);return o.size?[{tap:true,opts:[...o]}]:[]}});
function manaAbilitiesRaw(c){const s=sc(c);if(s.abilities&&s.abilities.some(a=>a.mana))return s.abilities.filter(a=>a.mana);const ch=chars(c),o=new Set();for(const st of ch.sub)if(LANDCOL[st])o.add(LANDCOL[st]);for(const line of face(c).o.split('\n')){const m=line.match(/\{T\}: Add (.+?)\.?\)?$/);if(m){if(/any color/i.test(m[1]))COLORS.forEach(x=>o.add(x));for(const x of m[1].match(/\{([WUBRGCP])\}/g)||[])o.add(x[1])}}return[{opts:[...o]}]}

/* 279 · Haste Horsemanship Hexproof */
S('Haste Horsemanship Hexproof',{modes:c=>[{key:'main',label:'Cast Haste Horsemanship Hexproof {P}',name:'Haste Horsemanship Hexproof',cost:'{P}',instant:true,resolve(x,done){const all=G.p[x.ctrl].bf.concat(G.p[1-x.ctrl].bf);
  chooseCards(x.ctrl,'Put these counters on any permanent.',all,1,1,()=>[ownCreatures(x.ctrl).sort((a,b)=>botValue(b)-botValue(a))[0]?.id].filter(Boolean),ids=>{const t=ids[0]&&C(ids[0]);if(t){for(const k of ['haste','horsemanship','hexproof'])t.mods.push({k:'kw',v:k});addCounter(t,'HHH');log(`${cname(t)} gets haste, horsemanship and hexproof counters.`)}done()})}}],
  note:'It is a counter card: the counters stay on the permanent; the card goes to the graveyard.'});

/* 280 · The Juggling Labs Guy */
function juggle(c,done){const i=c.ctrl,p=G.p[i];const fin=h=>{const got=[];if(h)got.push(h);if(p.lib.length)got.push(C(p.lib[p.lib.length-1]));if(p.lib.length>1)got.push(C(p.lib[0]));
  for(const x of got){exile(x,'(juggled)');x.castFromEx=true;x.juggledBy=c.id}c.juggling=got.map(x=>x.id);log(`${cname(c)} juggles ${got.length} card${got.length===1?'':'s'}.`);done&&done()};
  if(!p.hand.length)return fin(null);chooseCards(i,'Juggle: exile a card from your hand.',[...p.hand],1,1,()=>[p.hand.map(C).sort((a,b)=>mvOf(b)-mvOf(a))[0].id],ids=>fin(C(ids[0])))}
S('The Juggling Labs Guy',{triggers:[{on:'etb',self:true,text:'he juggles',resolve(x,done){if(x.card.zone==='bf')return juggle(x.card,done);done()}},
  {on:'dies',self:true,text:'the cards spill into your graveyard',resolve(x,done){for(const id of x.card.juggling||[]){const c=C(id);if(c.zone==='ex'){c.castFromEx=false;move(c,'gy')}}x.card.juggling=[];done()}},
  {on:'cast',cond:(c,d)=>(c.juggling||[]).includes(d.card.id)&&(c.juggling||[]).every(id=>C(id).zone!=='ex'||id===d.card.id),text:'he juggles again',resolve(x,done){if(x.card.zone==='bf')return juggle(x.card,done);done()}},
  {on:'etb',cond:(c,d)=>(c.juggling||[]).includes(d.card.id)&&(c.juggling||[]).every(id=>C(id).zone!=='ex'),text:'he juggles again',resolve(x,done){if(x.card.zone==='bf')return juggle(x.card,done);done()}}],
});

/* 281 · Wind-Up Canyon */
S('Wind-Up Canyon',{abilities:[{mana:true,label:'{T}, Pay 1 life: Add {R} or {W}',cost:{tap:true},opts:['R','W'],after(c){lifeChange(c.ctrl,-1)}},
  {label:'{T}, {T}, {T}: becomes a 5/5 Robot with trample until end of turn',cost:{extra(c,i,cb){for(let k=0;k<3;k++)if(!tapCost(c))return cb(false);cb(true)}},can:c=>(c.tapped?0:1)+(c.cnt.unstun||0)>=3,ai:false,resolve(x,done){const c=x.card;c.mods.push({k:'addtypes',v:['Creature'],eot:true},{k:'setpt',v:[5,5],eot:true},{k:'kw',v:'trample',eot:true});log(`${cname(c)} winds up into a 5/5 Robot.`);done()}}],
  unstunOnUntap:true});

/* 282 · Maize */
const maizeRes=(x,done)=>{const s=stackItem(x.targets[0].sid);if(!s)return done();const k=parseCost('{1}');if(canPay(s.ctrl,k))return yesno(s.ctrl,`Pay {1} so ${s.name} isn't countered?`,true,y=>{if(y&&pay(s.ctrl,k))return done();counter(s.sid,'Maize');done()});counter(s.sid,'Maize');done()};
const maizeSpec={...T.spell,ai:s=>s.legal.find(o=>stackItem(o.sid).ctrl!==s.pi)};
S('Maize',{modes:c=>[{key:'main',label:'Cast Maize {1}{W}',cost:'{1}{W}',instant:true,targets:[maizeSpec],aiCounter:(c,i)=>oppSpellOnStack(i),resolve:maizeRes},
  {key:'alt',label:'Cast Maize: return a Plains you control to hand',name:'Maize',cost:'',instant:true,targets:[maizeSpec],can:(c,i)=>G.p[i].bf.some(id=>chars(C(id)).sub.includes('Plains')),aiCounter:(c,i)=>oppSpellOnStack(i),
    extraCost(c,i,cb){const p=G.p[i].bf.filter(id=>chars(C(id)).sub.includes('Plains'));pickOwn(i,'Return a Plains you control to its owner’s hand.',p,x=>{if(!x)return cb(false);bounce(x);cb(true)})}}]});

/* 283 · Vin Diesel Wheelman */
S('Vin Diesel Wheelman',{alwaysAttacks:true,triggers:[{on:'attacks',self:true,text:'you wheel',resolve(x,done){const i=x.ctrl;for(const id of [...G.p[i].hand])discard(C(id));draw(i,7);done()}}]});

/* 284 · One in a Krillion */
registerDef('Shorecomber Crab_',{...CUBE.cards['Shorecomber Crab (Token)'],m:'{U}',t:'Creature — Crab',p:'0',tg:'4',c:['U'],o:''});
S('One in a Krillion',{targets:[{desc:'target creature or planeswalker',filter:o=>o.t==='card'&&(is(C(o.id),'Creature')||is(C(o.id),'Planeswalker')),ai:s=>bestOpp(s.legal,s.pi)}],
  resolve(x,done){const t=tg(x);if(!t)return done();const p=t.ctrl;log(`${cname(t)} goes into the spellbook.`);move(t,'gone');const k=mkCard('Shorecomber Crab_',p,'hand');G.p[p].hand.push(k.id);log(`${PN(p)} conjures a Shorecomber Crab.`);done()}});

/* 285 · Kiki-Jiki gets Kiki-freaky … */
S('Goblin Shaman Token_',{triggers:[{on:'attacks',self:true,text:'create a Treasure',resolve(x,done){createToken(x.ctrl,'Treasure Token_');done()}}]});
S('Kiki-Jiki gets Kiki-*freaky* on The STREETS OF NEW CAPENNA',{
  triggers:[{on:'step',cond:(c,d)=>d.step==='boc'&&d.active===c.ctrl,text:'discard a card, then create a blitzed Goblin Shaman',resolve(x,done){const i=x.ctrl,h=G.p[i].hand;const go=()=>{const t=createToken(i,'Goblin Shaman Token_')[0];blitz(t,i);done()};
    if(!h.length)return go();chooseCards(i,'Discard a card.',[...h],1,1,()=>botDiscard(i,1),ids=>{discard(C(ids[0]));go()})}}],
  abilities:[{label:'Sacrifice three artifacts: token copy of target nonlegendary creature you control, blitzed',cost:{extra(c,i,cb){const a=G.p[i].bf.filter(id=>is(C(id),'Artifact'));if(a.length<3)return cb(false);chooseCards(i,'Sacrifice three artifacts.',a,3,3,()=>a.map(C).sort((x,y)=>botValue(x)-botValue(y)).slice(0,3).map(x=>x.id),ids=>{ids.forEach(id=>sacrifice(C(id)));cb(true)})}},
    can:(c,i)=>G.p[i].bf.filter(id=>is(C(id),'Artifact')).length>=3,ai:(c,i)=>sorcerySpeed(i),targets:[{desc:'target nonlegendary creature you control',filter:(o,x)=>o.t==='card'&&is(C(o.id),'Creature')&&C(o.id).ctrl===x.ctrl&&!chars(C(o.id)).sup.includes('Legendary'),harm:false,ai:s=>bestOwn(s.legal,s.pi)}],
    resolve(x,done){const t=tg(x);if(t){const k=tokenCopy(x.ctrl,t);if(k)blitz(k,x.ctrl)}done()}}]});


/* ===== 286–310 ===== */
/* 286 · Inigo Montoya // Die */
S('Inigo Montoya // Die',{triggers:[{on:'etb',self:true,text:'target creature is now prepared to Die',targets:[{...T.creature,ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(!t)return done();t.preparedToDie=true;log(`"Hello. My name is Inigo Montoya. You killed my father. Prepare to die." ${cname(t)} is prepared to Die.`);
  const id=t.id;delayed(x.card,t.ctrl,'Die','step',(y,d)=>{const c=C(id);if(c&&c.zone==='bf'&&c.preparedToDie){log(`${PN(c.ctrl)} must cast Die.`);sacrifice(c)}d()},d=>d.step==='main1'&&C(id)&&d.active===C(id).ctrl);done()}}],
  note:'The prepared creature’s controller must cast Die (sacrificing it) in their next main phase.'});

/* 287 · One with Nutting */
S('One with Nutting',{aiSkip:(c,i)=>G.p[i].hand.length<4,resolve(x,done){const i=x.ctrl,h=[...G.p[i].hand].map(C);for(const c of h)discard(c);
  for(const c of h){const spell=is(c,'Instant')||is(c,'Sorcery');createToken(i,c.name,1,{base:{p:1,tg:1},mods:spell?[{k:'types',v:['Creature']}]:[{k:'addtypes',v:['Creature']}],after:t=>{t.face=c.face||0;if(spell)t.illegible=true}})}done()}});

/* 288 · Gaea's Bunkbed */
S("Gaea's Bunkbed",{abilities:[{mana:true,label:'{T}: Add {G}',cost:{tap:true},opts:['G']},{mana:true,label:'{T}: Add {G}{G} (exactly two creatures)',cost:{tap:true},opts:['G'],amount:2,can:(c,i)=>ownCreatures(i).length===2}]});

/* 289 · Thassa's Moray */
S("Thassa's Moray",{modes:c=>[{key:'main',label:"Cast Thassa's Moray {2}{U}",cost:'{2}{U}',perm:true},{key:'land',label:'Play it like a land',name:"Thassa's Moray",cost:'',perm:true,can:(c,i)=>c.zone==='hand'&&sorcerySpeed(i)&&G.landsPlayed<1+(G.extraLands||0)&&allowed('land',{pi:i}),extraCost(cc,i,cb){G.landsPlayed++;cb(true)}}]});

/* 290 · Goblin Spirit Guide */
const gsgReveal=(i,done)=>{const p=1-i,lib=G.p[p].lib;if(!lib.length)return done();const t=C(lib[lib.length-1]);log(`${PN(p)} reveals ${cname(t)}.`);if(is(t,'Land'))move(t,'hand');done()};
S('Goblin Spirit Guide',{abilities:[{zone:'hand',label:'Exile this from your hand: Add {R}',cost:{},ai:false,instantEffect(c,i,t,done){exile(c);addMana(i,'R');log(`${PN(i)} adds {R}.`);emit('gsgExiled',{card:c,pi:i});done()}}],
  triggers:[{on:'attacks',self:true,text:'an opponent may get a land',resolve(x,done){gsgReveal(x.ctrl,done)}},{on:'gsgExiled',zone:'ex',self:true,text:'an opponent may get a land',resolve(x,done){gsgReveal(x.card.owner,done)}}]});

/* 291 · Would you rather */
S('Would you rather',{resolve(x,done){chooseMode(x.ctrl,'Would you rather…',['create $1 Treasure token','or $2 Treasure tokens'],1,k=>{createToken(x.ctrl,'Treasure Token_',k+1);done()})}});

/* 292 · Meng Huo's Elf Husband */
registerDef('Meng Huo, Barbarian King_',{...CUBE.cards['Meng Huo, Barbarian King_'],m:'{3}{G}{G}',t:'Legendary Creature — Human Barbarian Soldier',p:'4',tg:'4',c:['G'],o:'Other green creatures you control get +1/+1.'});
S('Meng Huo, Barbarian King_',{charMod(s,c,ch){if(c!==s&&c.ctrl===s.ctrl&&ch.p!=null&&ch.cols.includes('G')){ch.p++;ch.tg++}}});
S("Meng Huo's Elf Husband",{triggers:[{on:'draw',zone:'hand',self:true,text:'reveal it: put a Meng Huo into your hand',resolve(x,done){const i=x.card.owner;log(`${PN(i)} reveals ${cname(x.card)}.`);const m=mkCard('Meng Huo, Barbarian King_',i,'hand');G.p[i].hand.push(m.id);done()}}]});

/* 293 · Pikmin 2 */
S('Pikmin 2',{onEnter(c){const n=[...G.p[c.ctrl].bf,...G.p[c.ctrl].hand].filter(id=>id!==c.id&&is(C(id),'Artifact')).length;if(n<2)c.tapped=true;else log(`${PN(c.ctrl)} beholds two artifacts.`)}});

/* 294 · Deep Anal */
S('Deep Anal',{targets:[playerOppSpec],resolve(x,done){const p=x.targets[0].p;for(let k=0;k<3;k++){log(`GITAXIAN PROBE: ${PN(x.ctrl)} looks at ${PN(p)}'s hand (${G.p[p].hand.map(id=>cname(C(id))).join(', ')||'empty'}).`);draw(x.ctrl,1)}done()}});

/* 295 · Dwardish Bazaar */
S('Dwardish Bazaar',{onEnter(c){if(!c.cleaved)c.tapped=true},abilities:[{zone:'hand',label:'Play it for its cleave cost {5}{P}{P}{P}',cost:{mana:'{5}{P}{P}{P}'},sorcery:true,can:(c,i)=>G.landsPlayed<landLimit(i)&&allowed('land',{pi:i}),ai:false,instantEffect(c,i,t,done){G.landsPlayed++;c.cleaved=true;log(`${PN(i)} plays ${cname(c)} for its cleave cost.`);enterBf(c,i,{});done()}},{mana:true,label:'{T}: Add {P}',cost:{tap:true},opts:['P']},
  {label:'{T}: Draw two, then put three cards from your hand into another zone',cost:{tap:true},ai:(c,i)=>sorcerySpeed(i),resolve(x,done){const i=x.ctrl;draw(i,2);const h=G.p[i].hand;const n=Math.min(3,h.length);
    chooseCards(i,`Put ${n} cards from your hand into another zone.`,[...h],n,n,()=>botDiscard(i,n),ids=>{if(!ids.length)return done();const zs=['Graveyard','Exile','Bottom of library','Sideboard',...(x.card.cleaved?['Battlefield','Stack']:[])];chooseMode(i,'Which zone?',zs,0,k=>{const go=j=>{if(j>=ids.length)return done();const c=C(ids[j]);if(k===4&&!is(c,'Instant')&&!is(c,'Sorcery')){enterBf(c,i,{});return go(j+1)}if(k>=4)return freeCast(i,c,ok=>{if(!ok&&c.zone==='hand')move(c,'gy');go(j+1)});k===0?move(c,'gy'):k===1?move(c,'ex'):k===2?move(c,'lib',null,false):move(c,'sb');go(j+1)};go(0)})})}}]});

/* 296 · Llanowar Community Events Center */
S('Llanowar Community Events Center',{onEnter(c){c.tapped=true},grantMana(s,c){if(c.ctrl===s.ctrl&&c!==s&&!is(c,'Artifact'))return[{tap:true,opts:['G']}]}});

/* 297 · Knives Chau */
S('Knives Chau',{alwaysAttacks:true});

/* 298 · Chandra's Bolt */
function chandraTarget(i){const all=perms();const pick=L=>L.length?L[Math.random()*L.length|0]:null;
  const wu=all.filter(c=>is(c,'Creature')&&chars(c).cols.some(k=>k==='W'||k==='U'));if(wu.length){const m=Math.max(...wu.map(c=>c.ts));return{t:'card',id:pick(wu.filter(c=>c.ts===m)).id}}
  const pw=all.filter(c=>is(c,'Planeswalker')&&!chars(c).cols.includes('R'));if(pw.length){const k=c=>CUBE.list.indexOf(c.name);const m=Math.min(...pw.map(k));return{t:'card',id:pick(pw.filter(c=>k(c)===m)).id}}
  const bt=all.filter(c=>is(c,'Battle'));if(bt.length)return{t:'card',id:pick(bt).id};
  const cr=all.filter(c=>is(c,'Creature'));if(cr.length){const m=Math.max(...cr.map(c=>chars(c).p+chars(c).tg));return{t:'card',id:pick(cr.filter(c=>chars(c).p+chars(c).tg===m)).id}}
  const pw2=all.filter(c=>is(c,'Planeswalker')&&!chars(c).sub.includes('Chandra'));if(pw2.length)return{t:'card',id:pick(pw2).id};
  return{t:'player',p:1-i}}
S("Chandra's Bolt",{aiSkip:(c,i)=>{const t=chandraTarget(i);return t.t==='card'&&C(t.id).ctrl===i},extraCost(c,i,cb){c.boltT=chandraTarget(i);log(`Chandra's Bolt targets ${objLabel(c.boltT)}.`);cb(true)},
  resolve(x,done){const t=x.card.boltT;x.card.boltT=null;if(!t||(t.t==='card'&&(!C(t.id)||C(t.id).zone!=='bf'))){log("Chandra's Bolt's target is gone.");return done()}dealDamage(x.card,t,5);done()}});

/* 299 · Quandrix Academy */
const isPrime=n=>{if(n<2)return false;for(let k=2;k*k<=n;k++)if(n%k===0)return false;return true};
S('Quandrix Academy',{triggers:[{on:'etb',self:true,text:'target permanent’s mana cost becomes {G}{U}',targets:[{...T.perm,harm:false,ai:s=>s.legal[0]}],resolve(x,done){const t=tg(x);if(t){t.costGU=G.turn;log(`${cname(t)}'s mana cost is {G}{U} until end of turn.`)}done()}}],
  abilities:[{mana:true,label:'{T}: Add {G} or {U} per permanent with prime mana value',cost:{tap:true},opts:['G','U'],can:(c,i)=>G.p[i].bf.some(id=>isPrime(mvOf(C(id)))),produce(c,i,col){comboMana(i,['G','U'],G.p[i].bf.filter(id=>isPrime(C(id).costGU===G.turn?2:mvOf(C(id)))).length,col)},produceLabel:'mana'}]});

/* 300 · Abrade Two */
const two=(f,desc)=>({desc,filter:o=>o.t==='card'&&f(C(o.id)),ai:s=>bestOpp(s.legal,s.pi)||s.legal[0]});
const abCr=two(c=>is(c,'Creature'),'target creature'),abAr=two(c=>is(c,'Artifact'),'target artifact');
S('Abrade Two',{modes:c=>[
  {key:'a',label:'2 damage to two target creatures {2}{R}',name:'Abrade Two',cost:'{2}{R}',instant:true,targets:[abCr,{...abCr,distinct:true}],resolve(x,done){for(const o of x.targets)if(o)dealDamage(x.card,o,2);done()}},
  {key:'b',label:'Destroy two target artifacts {2}{R}',name:'Abrade Two',cost:'{2}{R}',instant:true,targets:[abAr,{...abAr,distinct:true}],resolve(x,done){for(const o of x.targets){const t=o&&C(o.id);if(t)destroy(t)}done()}},
  {key:'ab',label:'Both {2}{R}',name:'Abrade Two',cost:'{2}{R}',instant:true,targets:[abCr,{...abCr,distinct:true},abAr,{...abAr,distinct:true}],resolve(x,done){x.targets.slice(0,2).forEach(o=>o&&dealDamage(x.card,o,2));x.targets.slice(2).forEach(o=>{const t=o&&C(o.id);if(t)destroy(t)});done()}}]});

/* 301 · The Victimless Criminal */
S('The Victimless Criminal',{triggers:[{on:'etb',self:true,text:'pirate an instant or sorcery from a graveyard',targets:[{desc:'target instant or sorcery card in a graveyard',zone:'gy',filter:o=>o.t==='card'&&C(o.id).zone==='gy'&&(is(C(o.id),'Instant')||is(C(o.id),'Sorcery')),ai:s=>s.legal.sort((a,b)=>mvOf(C(b.id))-mvOf(C(a.id)))[0]}],
    resolve(x,done){const t=tg(x);if(t&&t.zone==='gy'){exile(t,'(encoded)');x.card.encoded=t.name}done()}},
  {on:'combatDamagePlayer',cond:(c,d)=>d.card.id===c.id&&c.encoded,text:'cast a copy of the encoded card',resolve(x,done){const i=x.ctrl;yesno(i,`Cast a copy of ${defOf(x.card.encoded).faces[0].n}?`,true,y=>{if(!y)return done();const k=mkCard(x.card.encoded,i,'hand');k.token=true;G.p[i].hand.push(k.id);freeCast(i,k,ok=>{if(!ok){G.p[i].hand.splice(G.p[i].hand.indexOf(k.id),1);k.zone='gone'}done()})})}}]});

/* 302 · Shrimp Mine */
S('Shrimp Mine',{triggers:[{on:'etb',self:true,text:'you may pay {4} and tap it to destroy target land',resolve(x,done){const i=x.ctrl,k=parseCost('{4}');if(!canPay(i,k)||x.card.tapped)return done();
    yesno(i,'Pay {4} and tap Shrimp Mine to destroy target land?',false,y=>{if(!y||!pay(i,k))return done();x.card.tapped=true;chooseTargets(i,[{desc:'target land',filter:o=>o.t==='card'&&is(C(o.id),'Land'),ai:s=>bestOpp(s.legal,s.pi)}],{ctrl:i,label:'Shrimp Mine'},t=>{if(t&&t[0])destroy(C(t[0].id));done()})})}}],
  abilities:[{label:'{T}, Pay 2 life, Sacrifice: search for an Island or Nebula',cost:{tap:true,life:2,sac:true},ai:true,resolve(x,done){searchLibrary(x.ctrl,c=>/Island|Nebula/.test(defOf(c.name).faces[0].t),'bf',()=>done())}}]});

/* 303 · Swidden of the Burnwillows */
S('Swidden of the Burnwillows',{abilities:[{label:'{T}, Sacrifice: search for a Mountain or Forest; each opponent gains 1 life',cost:{tap:true,sac:true},ai:true,resolve(x,done){searchLibrary(x.ctrl,c=>/Mountain|Forest/.test(defOf(c.name).faces[0].t),'bf',()=>{lifeChange(1-x.ctrl,1);done()})}}]});

/* 304 · Dumb Ass Cerberus from *Inferno* */
S('Dumb Ass Cerberus from *Inferno*',{abilities:[{label:'Feed Mud — Sacrifice a land: it can’t attack this turn',anyPlayer:true,cost:{extra(c,i,cb){const l=G.p[i].bf.filter(id=>is(C(id),'Land'));pickOwn(i,'Sacrifice a land.',l,x=>{if(!x)return cb(false);sacrifice(x);cb(true)})}},ai:false,resolve(x,done){x.card.mods.push({k:'cantAttack',eot:true});done()}}],
  restrict(s,kind,ctx){if(kind==='attack'&&ctx.card===s&&s.mods.some(m=>m.k==='cantAttack'))return false}});

/* 305 · Charmify */
const charmSpec={desc:'target nonland, nontoken permanent or spell',filter:o=>(o.t==='card'&&!is(C(o.id),'Land')&&!C(o.id).token)||(o.t==='stack'&&stackItem(o.sid)?.kind==='spell'&&!stackItem(o.sid).copy),ai:s=>s.legal.find(o=>o.t==='card'&&C(o.id).ctrl!==s.pi)||s.legal[0]};
S('Charmify',{targets:[charmSpec,{...charmSpec,distinct:true},{...charmSpec,distinct:true},playerOppSpec],aiSkip:()=>true,
  resolve(x,done){const cards=[];for(const o of x.targets.slice(0,3)){if(!o)continue;if(o.t==='stack'){const s=stackItem(o.sid);if(s){G.stack.splice(G.stack.indexOf(s),1);cards.push(C(s.src))}}else{const c=C(o.id);if(c&&c.zone==='bf'){move(c,'ex');cards.push(c)}}}
    const p=x.targets[3].p;if(!cards.length)return done();for(const c of cards)if(c.zone==='stack'){c.zone='ex';G.p[c.owner].ex.push(c.id)}
    chooseMode(p,'Charmify: choose which card the merged instant is.',cards.map(c=>chars(c).name),0,k=>{const c=cards[k];const a=G.p[c.owner].ex;a.splice(a.indexOf(c.id),1);c.zone='hand';G.p[p].hand.push(c.id);
      freeCast(p,c,ok=>{if(!ok&&c.zone==='hand'){G.p[p].hand.splice(G.p[p].hand.indexOf(c.id),1);c.zone='ex';G.p[c.owner].ex.push(c.id)}done()})})}});

/* 306 · Professor Mephistopheles */
S('Professor Mephistopheles',{replaceDraw(s,i,o){if(o.drawStep||G.learning)return false;log(`${PN(i)} learns instead of drawing (Professor Mephistopheles).`);
  G.trig.push({src:s.id,ctrl:i,key:'delayed',name:'Professor Mephistopheles',data:{},fn:(x,d)=>{G.learning=true;learn(i,()=>{G.learning=false;d()})}});return true}});

/* 307 · $800.00 */
S('$800.00',{draftReplace:'Plateau_',note:'It is exchanged for Plateau_ as you draft it.'});

/* 308 · Mother of Babies // The baby is involved */
registerDef('baby',{...CUBE.cards['Baby Token'],t:'Token Creature — Baby',p:'0',tg:'1',c:['W'],o:'He is now involved.'});
S('Mother of Babies // The baby is involved',{abilities:[{label:'{T}: becomes prepared (no babies)',cost:{tap:true},sorcery:true,can:(c,i)=>!c.prepared&&!G.p[i].bf.some(id=>C(id).name==='baby'),ai:true,resolve(x,done){x.card.prepared=1;log(`${cname(x.card)} becomes prepared.`);done()}}],
  prep:{cost:'{W}',ai:()=>true,resolve(x,done){createToken(x.ctrl,'baby');done()}},});
S('baby',{mustTarget:()=>true});

/* 309 · Rainbow Energy */
S('Rainbow Energy',{abilities:[{mana:true,label:'{T}, Pay 1 life: Add {Rainbow}',cost:{tap:true},opts:['Rainbow'],after(c){lifeChange(c.ctrl,-1)}}]});

/* 310 · Trendsetting */
S('Trendsetting',{targets:[{desc:'target nontoken creature',filter:o=>o.t==='card'&&is(C(o.id),'Creature')&&!C(o.id).token,harm:false,ai:s=>s.legal.map(o=>C(o.id)).sort((a,b)=>botValue(b)-botValue(a)).map(c=>({t:'card',id:c.id}))[0]}],
  onEnter(c){c.cnt.time=2},
  modeMod(s,c,modes){const e=s.attached!=null&&C(s.attached);if(!e||e.zone!=='bf'||c.zone==='bf'||is(c,'Land')&&!c.trendy)return modes;const d=face(e);
    const gm=(d.m||'').replace(/\{([WUBRGP])\}/g,'{1}').replace(/\{[WUBRGP2]\/[WUBRGP]\}/g,'{1}');return[{key:'trend',label:`Cast as a generic copy of ${d.n} ${gm}`,name:d.n,cost:gm,perm:true,extraCost(cc,i,cb){cc.trendCopy=e.became||e.name;cb(true)}}]},
  triggers:[{on:'step',cond:(c,d)=>d.step==='upkeep'&&d.active===c.ctrl,text:'vanishing: remove a time counter',resolve(x,done){const c=x.card;addCounter(c,'time',-1);if(!c.cnt.time){log(`${cname(c)} vanishes.`);sacrifice(c)}done()}},
    {on:'etb',cond:(c,d)=>!!C(d.card.id).trendCopy,text:'it remains a copy',resolve(x,done){const e=C(x.data.card.id);if(e&&e.zone==='bf'){e.became=e.trendCopy;e.trendCopy=null}done()}}]});


/* ===== 311–335 ===== */
const eqOf=(s,c)=>s.attached===c.id;
const goyfN=()=>{const t=new Set();for(const p of G.p)for(const id of p.gy)for(const x of parseType(defOf(C(id).name).faces[0].t).types)t.add(x);return t.size};
function loot(i,n,done){draw(i,n);const h=G.p[i].hand;const k=Math.min(n,h.length);if(!k)return done();chooseCards(i,`Discard ${k} card${k>1?'s':''}.`,[...h],k,k,()=>botDiscard(i,k),ids=>{ids.forEach(id=>discard(C(id)));done()})}

/* 311 · Ali from Atlantis */
const aliCheck=(c,d)=>G.p[c.ctrl].hand.length===0;
S('Ali from Atlantis',{triggers:['cast','discard','etb','ltb'].map(ev=>({on:ev,cond:aliCheck,text:'lower you to 1 card in hand',resolve(x,done){if(!G.p[x.ctrl].hand.length)draw(x.ctrl,1);done()}}))});

/* 312 · Mildfire */
S('Mildfire',{targets:[playerOppSpec,{...T.creature,optional:true,ai:s=>bestOpp(s.legal,s.pi,c=>chars(c).tg-c.dmg<=4)}],resolve(x,done){const p=x.targets[0].p,l=G.p[p].bf.filter(id=>is(C(id),'Land'));const n=Math.min(4,l.length);
  chooseCards(p,`Sacrifice ${n} lands.`,l,n,n,()=>l.slice(0,n),ids=>{ids.forEach(id=>sacrifice(C(id)));if(x.targets[1])dealDamage(x.card,x.targets[1],4);done()})}});

/* 313 · Urborg Dumpster */
S('Urborg Dumpster',{onEnter(c){const t=new Set();for(const id of G.p[c.ctrl].gy)for(const x of parseType(defOf(C(id).name).faces[0].t).types)t.add(x);if(t.size<4)c.tapped=true},
  charMod(s,c,ch){if(s===c&&c.goyf){if(!ch.types.includes('Creature'))ch.types.push('Creature');const n=goyfN();ch.p=n;ch.tg=n+1}},
  abilities:[{label:'{2}{B}{G}: becomes a creature with tarmogoyftext',cost:{mana:'{2}{B}{G}'},can:c=>!c.goyf,ai:(c,i)=>goyfN()>=3,resolve(x,done){x.card.goyf=true;log(`${cname(x.card)} becomes a Lhurgoyf creature.`);done()}}]});

/* 314 · Tempest Phoenix */
S('Tempest Phoenix',{modes:c=>[{key:'main',label:'Cast Tempest Phoenix {1}{U}{R}',cost:'{1}{U}{R}',perm:true,instant:true},
  {key:'gy',label:'Cast from graveyard (unstormcount 3) {1}{U}{R}',name:'Tempest Phoenix',cost:'{1}{U}{R}',perm:true,instant:true,fromGy:true,can:c=>G.spellsTurn>=3,extraCost(cc,i,cb){G.spellsTurn-=3;log('The storm count is reduced by three.');cb(true)}}]});

/* 315 · Indebted Sprubland */
S('Plains Swamp Token',{kws:['flying']});
S('Indebted Sprubland',{triggers:[{on:'dies',self:true,text:'AfterLand 1',resolve(x,done){createToken(x.ctrl,'Plains Swamp Token');done()}}]});

/* 316 · Blightsteel Colossus Hammer */
S('Blightsteel Colossus Hammer',{modes:c=>[{key:'big',label:'Cast Blightsteel Colossus Hammer for {13}',cost:'{13}',perm:true},{key:'small',label:'Cast Blightsteel Colossus Hammer for {1} (not a creature)',cost:'{1}',perm:true}],
  onEnter(c){c.hammer=!!(c.castEnter&&c.castKey==='small')},
  charMod(s,c,ch){if(s===c&&c.hammer&&c.attached==null&&!c.reconf){ch.types=ch.types.filter(t=>t!=='Creature')}if(s.attached===c.id&&ch.p!=null){ch.p+=11;ch.tg+=11;ch.kw.add('trample');ch.kw.add('infect');ch.kw.add('indestructible')}},
  noEquip:true,
  abilities:[{label:'Reconfigure {10}: attach to target creature you control',cost:{mana:'{10}'},sorcery:true,can:c=>c.attached==null,targets:[{desc:'target creature you control',filter:(o,x)=>o.t==='card'&&is(C(o.id),'Creature')&&C(o.id).ctrl===x.ctrl&&o.id!==x.src,harm:false,ai:s=>bestOwn(s.legal,s.pi)}],ai:true,
    resolve(x,done){const t=tg(x);if(t){x.card.attached=t.id;x.card.reconf=false;log(`${cname(x.card)} is attached to ${cname(t)}.`)}done()}},
    {label:'Reconfigure {10}: unattach (it becomes a creature)',cost:{mana:'{10}'},sorcery:true,can:c=>c.attached!=null||c.hammer&&!c.reconf,ai:true,resolve(x,done){x.card.attached=null;x.card.reconf=true;log(`${cname(x.card)} becomes an 11/11 creature.`);done()}}]});

/* 317 · Quartz */
S('Quartz',{modeMod(s,c,modes){if(c.zone!=='hand'||c.owner!==s.ctrl||!parseType(defOf(c.name).faces[0].t).types.includes('Artifact'))return modes;
  return[...modes,{key:'quartz',label:'Cast as Quartz {1}',name:'Quartz',cost:'{1}',perm:true,extraCost(cc,i,cb){cc.asQuartz=true;cb(true)}}]},
  triggers:[{on:'etb',cond:(c,d)=>C(d.card.id).asQuartz,text:'it is Quartz',resolve(x,done){const e=C(x.data.card.id);if(e&&e.zone==='bf'){e.became='Quartz_';e.asQuartz=false}done()}}]});
S('Quartz_',{});

/* 318 · The Purple One */
const devotion=(i,col)=>G.p[i].bf.reduce((s,id)=>s+((face(C(id)).m||'').match(new RegExp(`\\{[^}]*${col}[^}]*\\}`,'g'))||[]).length,0);
S('The Purple One',{charMod(s,c,ch){if(s===c){const d=devotion(c.ctrl,'P');ch.p+=d*d;ch.tg+=d*d}},
  gameStart(c,done){if(c.zone!=='lib'&&c.zone!=='hand')return done();const i=c.owner;chooseMode(i,'The Purple One: turn how many of its {P} pips into Tendrils of the Purple One?',['0','1','2','3','4','5','6'],0,k=>{if(!k)return done();
    c.pipsOut=k;for(let n=0;n<k;n++){const t=mkCard('Tendril of the Purple One',i,'lib');G.p[i].lib.push(t.id)}shuffle(G.p[i].lib);log(`${PN(i)} turns ${k} pip${k>1?'s':''} of The Purple One into Tendrils.`);done()})},
  selfCost(c,i,k){if(!c.pipsOut)return k;const cc=[...k.c];for(let n=0;n<c.pipsOut;n++){const j=cc.indexOf('P');if(j>=0)cc.splice(j,1)}return{...k,c:cc}}});
S('Tendril of the Purple One',{abilities:[{mana:true,label:'Sacrifice: Add {P}',cost:{sac:true},opts:['P']}]});

/* 319 · Questing Priest */
S('Questing Priest',{exileUncast:true,
  triggers:[{on:'etb',self:true,text:'exile target creature an opponent controls until it leaves',targets:[{desc:'target creature an opponent controls',filter:(o,x)=>o.t==='card'&&is(C(o.id),'Creature')&&C(o.id).ctrl!==x.ctrl,ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(t&&x.card.zone==='bf'){exile(t);(x.card.held=x.card.held||[]).push(t.id)}done()}},
    {on:'etb',self:true,text:'gain 1 life and draw a card',resolve(x,done){lifeChange(x.ctrl,1);draw(x.ctrl,1);done()}},
    {on:'ltb',self:true,text:'the exiled creature returns',resolve(x,done){for(const id of x.card.held||[]){const t=C(id);if(t.zone==='ex'){t.castEnter=true;enterBf(t,t.owner);t.castEnter=false}}x.card.held=[];done()}}]});

/* 320 · Inside Out_ */
S('Inside Out_',{kws:['shroud'],
  triggers:[{on:'etb',self:true,text:'search for up to X creature cards and exile them into this zone',resolve(x,done){const c=x.card,n=c.xPaid||0;if(!n)return done();
    searchLibrary(x.ctrl,k=>is(k,'Creature'),'ex',ids=>{c.inside=[...new Set([...(c.inside||[]),...(ids||[])])];done()},{max:n,prompt:`Search for up to ${n} creature cards.`})}}],
  charMod(s,c,ch){if(s.attached!==c.id)return;for(const id of (s.inside||[]).filter(id=>['ex','insideOut'].includes(C(id).zone)))for(const k of kwOf(defOf(C(id).name).faces[0].o))ch.kw.add(k)},
  grant(s,c){if(s.attached!==c.id)return[];return(s.inside||[]).filter(id=>['ex','insideOut'].includes(C(id).zone)).flatMap(id=>{const n=C(id).name;return(SCRIPTS[n]?.abilities||[]).filter(a=>!a.zone||a.zone==='bf').map(a=>({...a,label:a.label+' ('+defOf(n).faces[0].n+')'}))})}});
(()=>{const o=SCRIPTS['Inside Out_'];o.modes=c=>[{key:'main',label:'Cast Inside Out {X}{2}{P}',name:'Inside Out',cost:'{X}{2}{P}',perm:true,aura:true,targets:[{desc:'target creature',filter:o=>o.t==='card'&&is(C(o.id),'Creature'),harm:false,ai:s=>bestOwn(s.legal,s.pi)}],extraCost(cc,i,cb){cb(true)}}];})();

/* 321 · Supermassive Terrormaw */
S('Supermassive Terrormaw',{modes:c=>[{key:'main',label:'Cast Supermassive Terrormaw {4}{G}{G}',cost:'{4}{G}{G}',perm:true,extraCost(cc,i,cb){cc.warped=false;cb(true)}},
    {key:'warp',label:'Warp {3}{G}',name:'Supermassive Terrormaw (warped)',cost:'{3}{G}',perm:true,can:c=>c.zone==='hand',extraCost(cc,i,cb){cc.warped=true;cb(true)}}],
  onEnter(c){if(c.warped){c.warped=false;const id=c.id;delayed(c,c.ctrl,'Warp','step',(y,d)=>{const x=C(id);if(x.zone==='bf'){exile(x,'(warp)');x.castFromExLater=G.turn}d()},d=>d.step==='end')}},
  abilities:[{zone:'hand',label:'Forestcycling {1}',cost:{mana:'{1}',extra(c,i,cb){discard(c,'(forestcycling)');cb(true)}},ai:(c,i)=>G.p[i].bf.filter(id=>is(C(id),'Land')).length<4,resolve(x,done){searchLibrary(x.ctrl,k=>/Forest/.test(defOf(k.name).faces[0].t),'hand',()=>done())}}]});

/* 322 · Demure Guildgate */
S('Demure Guildgate',{note:'It enters mindful (no effect).'});

/* 323 · Careful Study_ */
S('Careful Study_',{onEnter(c){c.tapped=true},abilities:[{label:'{4}, {T}: draw two, then discard two',cost:{mana:'{4}',tap:true},sorcery:true,ai:true,resolve(x,done){loot(x.ctrl,2,done)}}]});

/* 324 · Loot Dips Your Balls … */
S('Loot Dips Your Balls into the Deep Fryer at KFC',{targets:[anyDmgSpec(4)],resolve(x,done){dealDamage(x.card,x.targets[0],4);dealDamage(x.card,{t:'player',p:x.ctrl},2);done()}});

/* 325 · Fblthp's Evil Brother, Tplfyb */
S("Fblthp's Evil Brother, Tplfyb, Who Is Very Easy to Find",{conspiracy:true,gameStart(c,done){if(c.zone!=='cmd')move(c,'cmd');done()},
  abilities:[{zone:'cmd',label:'Put Tplfyb from your command zone on top of your library',cost:{},ai:(c,i)=>G.active===i&&STEPS[G.step]?.id==='upkeep',instantEffect(c,i,t,done){move(c,'lib');log(`${PN(i)} puts ${cname(c)} on top of their library.`);done()}}]});

/* 326 · Temp Garden */
S('Temp Garden',{asEnters:asEntersPay(2,'Pay 2 life? (If not, it gains vanishing 4.)'),onEnter(c){if(c.paid===false){c.cnt.time=4;c.vanishing=true}c.paid=null},
  triggers:[{on:'step',cond:(c,d)=>c.vanishing&&d.step==='upkeep'&&d.active===c.ctrl,text:'vanishing',resolve(x,done){const c=x.card;addCounter(c,'time',-1);if(!c.cnt.time){log(`${cname(c)} vanishes.`);sacrifice(c)}done()}}]});

/* 327 · Spell████er Weird */
S('Spell████er Weird',{triggers:[{on:'cast',cond:(c,d)=>d.ctrl===c.ctrl&&(d.types||[]).some(t=>t==='Instant'||t==='Sorcery'),text:'offshoot {2}',resolve(x,done){const i=x.ctrl,k=parseCost('{2}');const it=G.stack.find(s=>s.src===x.data.card.id&&!s.copy);if(!it||!canPay(i,k))return done();
  yesno(i,`Offshoot: pay {2} to copy ${it.name} (numbers become 1)?`,true,y=>{if(!y||!pay(i,k))return done();copySpell(i,it,done,{offshoot:true,numMod:n=>n>0?1:n})})}},
  {on:'cast',cond:(c,d)=>d.ctrl===c.ctrl&&!(d.types||[]).includes('Creature'),text:'prowess',resolve(x,done){x.card.mods.push({k:'pt',v:[1,1],eot:true});done()}}],
});

/* 328 · Bear Tutu */
S('Bear Tutu',{noEquip:true,charMod(s,c,ch){if(s.attached===c.id&&ch.p!=null){ch.p=2;ch.tg=2;if(!ch.sub.includes('Bear'))ch.sub.push('Bear')}},
  abilities:[{label:'Equip anyone’s creature {0}',cost:{},sorcery:true,targets:[{...T.creature,ai:s=>bestOpp(s.legal,s.pi,c=>chars(c).p>2)||bestOwn(s.legal,s.pi,c=>chars(c).p<2)}],ai:true,resolve(x,done){const t=tg(x);if(t){x.card.attached=t.id;log(`${cname(t)} is now a Tutu Bear.`)}done()}}]});

/* 329 · Credit Card Frog */
S('Credit Card Frog',{triggers:[{on:'combatDamagePlayer',cond:(c,d)=>d.card.id===c.id,text:'draw a card',resolve(x,done){draw(x.ctrl,1);done()}},{on:'damage',cond:(c,d)=>d.combat&&d.src&&d.src.id===c.id&&d.target.t==='card'&&C(d.target.id)&&is(C(d.target.id),'Planeswalker'),text:'draw a card',resolve(x,done){draw(x.ctrl,1);done()}}],
  abilities:[{label:'Discard a card: +1/+1 counter',cost:{extra(c,i,cb){const h=G.p[i].hand;if(!h.length)return cb(false);chooseCards(i,'Discard a card.',[...h],1,1,()=>botDiscard(i,1),ids=>{discard(C(ids[0]));cb(true)})}},can:(c,i)=>G.p[i].hand.length>0,ai:(c,i)=>G.p[i].hand.length>4,resolve(x,done){addCounter(x.card,'+1/+1');done()}},
    {label:'{U/B}{U/B}: tax evasion {2}, untap it (once per turn)',cost:{mana:'{U/B}{U/B}'},can:c=>c.taxTurn!==G.turn,ai:false,resolve(x,done){const c=x.card;c.taxTurn=G.turn;c.tapped=false;c.mods.push({k:'taxEvasion',eot:true});log(`${cname(c)} gains tax evasion.`);done()}}],
  restrict(s,kind,ctx){if(kind==='block'&&ctx.attacker===s&&s.mods.some(m=>m.k==='taxEvasion')){const k=parseCost('{2}');const p=ctx.card.ctrl;if(!canPay(p,k))return false;if(ctx.commit)pay(p,k)}}});

/* 330 · Dr. Penis, PhD */
S('Dr. Penis, PhD',{replaceDraw(s,i){if(i!==s.ctrl||G.p[i].lib.length)return false;log(`${PN(i)} would draw from an empty library and wins the game instead!`);G.p[1-i].lost=true;return true},
  triggers:[{on:'etb',self:true,text:'loot 2, scry 2, draw, loot 1, draw 2',resolve(x,done){const i=x.ctrl;loot(i,2,()=>scry(i,2,()=>{draw(i,1);loot(i,1,()=>{draw(i,2);done()})}))}}]});

/* 331 · Underwater Breach */
S('Underwater Breach',{triggers:[{on:'etb',cond:(c,d)=>{const e=C(d.card.id);return e.ctrl===c.ctrl&&is(e,'Land')},text:'landfall: target player mills until a permanent',targets:[playerOppSpec],
    resolve(x,done){const p=x.targets[0].p,lib=G.p[p].lib;let n=0;while(lib.length){const c=C(lib[lib.length-1]);move(c,'gy');n++;if(['Artifact','Creature','Enchantment','Land','Planeswalker','Battle'].some(t=>parseType(defOf(c.name).faces[0].t).types.includes(t)))break}log(`${PN(p)} mills ${n}.`);done()}}],
  abilities:[{label:'Exhaust — {1}{U}{B}: this turn you may cast spells from your graveyard',cost:{mana:'{1}{U}{B}',extra:exhaust},can:c=>!c.exhausted,ai:(c,i)=>G.p[i].gy.filter(id=>!is(C(id),'Land')).length>=3,resolve(x,done){G.p[x.ctrl].gyCastTurn=G.turn;G.p[x.ctrl].crabTurn=G.turn;log(`${PN(x.ctrl)} may cast spells from their graveyard this turn.`);done()}}],
  triggers:[{on:'cast',cond:(c,d)=>d.from==='gy'&&d.ctrl===c.ctrl&&G.p[c.ctrl].crabTurn===G.turn,text:'it’s a 0/2 Crab with a finality counter',resolve(x,done){const sp=C(x.data.card.id);if(!sp)return done();const it=G.stack.find(s=>s.src===sp.id&&s.kind==='spell');if(it){it.crab=true;if(!it.perm){it.perm=true;it.crabAfter=true}}done()}}]});

/* 332 · Uncle Nutbags */
S('Uncle Nutbags',{triggers:[{on:'dies',self:true,text:'choose one',resolve(x,done){const i=x.ctrl;const heir=ownCreatures(i).some(c=>chars(c).p===1&&chars(c).tg===1);
  chooseMode(i,'Uncle Nutbags dies. Choose one.',['Create three tapped Treasures (if you control an heir)','Draw a card'],heir?0:1,k=>{if(k===0){if(heir)createToken(i,'Treasure Token_',3,{tapped:true});else log('No heir.')}else draw(i,1);done()})}}]});

/* 333 · WHAT'S THIS? IT'S VENSER WITH A STEEL CHAIR! */
S('Steel Chair',{charMod(s,c,ch){if(s.attached===c.id&&ch.p!=null){ch.p++;ch.tg++}}});
S("WHAT'S THIS? IT'S VENSER WITH A STEEL CHAIR!",{targets:[{desc:'target creature or planeswalker card in your graveyard',zone:'gy',filter:(o,x)=>o.t==='card'&&C(o.id).zone==='gy'&&C(o.id).owner===x.ctrl&&(is(C(o.id),'Creature')||is(C(o.id),'Planeswalker')),harm:false,ai:s=>s.legal.sort((a,b)=>mvOf(C(b.id))-mvOf(C(a.id)))[0]}],
  resolve(x,done){const t=tg(x);if(!t||t.zone!=='gy')return done();enterBf(t,x.ctrl);if(t.zone==='bf')createToken(x.ctrl,'Steel Chair',1,{attach:t.id});done()}});

/* 334 · Mana Tit */
S('Mana Tit',{onEnter(c){c.enteredTurn=G.turn},abilities:[{label:'Sacrifice: counter target spell unless its controller pays {1}',cost:{sac:true},can:c=>c.enteredTurn===G.turn,targets:[maizeSpec],aiCounter:(c,i)=>oppSpellOnStack(i)&&c.enteredTurn===G.turn,resolve:maizeRes}]});

/* 335 · *Dollocaris* */
S('*Dollocaris*',{triggers:[{on:'etb',self:true,text:'look at everything, then draw',targets:[playerOppSpec],resolve(x,done){const p=x.targets[0].p,P=G.p[p];
  log(`${PN(x.ctrl)} looks at ${PN(p)}'s hand: ${P.hand.map(id=>cname(C(id))).join(', ')||'empty'}.`);if(P.lib.length)log(`Top of their library: ${cname(C(P.lib[P.lib.length-1]))}.`);
  log(`Their sideboard: ${P.sb.map(id=>cname(C(id))).join(', ')||'empty'}.`);log(`${PN(x.ctrl)} looks at ${PN(p)}.`);draw(x.ctrl,1);done()}}]});


/* ===== 336–360 ===== */
const typecycle=(type,cost)=>({zone:'hand',label:`${type}cycling ${cost}`,cost:{mana:cost,extra(c,i,cb){discard(c,`(${type.toLowerCase()}cycling)`);cb(true)}},ai:(c,i)=>G.p[i].bf.filter(id=>is(C(id),'Land')).length<4,resolve(x,done){searchLibrary(x.ctrl,k=>new RegExp(type).test(defOf(k.name).faces[0].t),'hand',()=>done())}});
const fetchAb=(re,life,label)=>({label:`{T}${life?`, Pay ${life} life`:''}, Sacrifice: ${label}`,cost:{tap:true,life,sac:true},ai:true,resolve(x,done){searchLibrary(x.ctrl,c=>re.test(defOf(c.name).faces[0].t),'bf',()=>done())}});

/* 336 · what the fuck is that */
S('what the fuck is that',{triggers:[{on:'etb',self:true,text:'investigate three times',resolve(x,done){createToken(x.ctrl,'Clue Token_',3);done()}}],abilities:[typecycle('Swamp','{1}')]});

/* 337 · The Only Mechanic */
const mechSpec={...T.creature,harm:false,ai:s=>bestOwn(s.legal,s.pi)};
S('The Only Mechanic',{modes:c=>[{key:'main',label:'Cast The Only Mechanic {0}',cost:'{0}',instant:true,targets:[mechSpec],resolve(x,done){const t=tg(x);if(t)addCounter(t,'+1/+1');done()}},
  {key:'hk',label:'Cast with horsemankicker {W}',name:'The Only Mechanic',cost:'{W}',instant:true,targets:[mechSpec],resolve(x,done){const t=tg(x);if(t){addCounter(t,'+1/+1');addCounter(t,'horsemanship');t.mods.push({k:'kw',v:'horsemanship'})}done()}}]});

/* 338 · Dora, All Grown Up */
S('Bosque tropical brumoso (Token)',{abilities:[fetchAb(/Forest|Island/,1,'busca un Bosque o una Isla')]});
S('Map Token_',{abilities:[{label:'{1}, {T}, Sacrifice: target creature you control explores',cost:{mana:'{1}',tap:true,sac:true},sorcery:true,targets:[{desc:'target creature you control',filter:(o,x)=>o.t==='card'&&is(C(o.id),'Creature')&&C(o.id).ctrl===x.ctrl,harm:false,ai:s=>bestOwn(s.legal,s.pi)}],ai:true,resolve(x,done){const t=tg(x);if(t)explore(t,done);else done()}}]});
S('Dora, All Grown Up',{triggers:[{on:'etb',self:true,text:'create a Bosque tropical brumoso',resolve(x,done){createToken(x.ctrl,'Bosque tropical brumoso (Token)');done()}},
  {on:'etb',cond:(c,d)=>{const e=C(d.card.id);return e.ctrl===c.ctrl&&is(e,'Land')},text:'Aterrizaje',resolve(x,done){const e=C(x.data.card.id);const nm=chars(e).name;const dup=G.p[x.ctrl].bf.some(id=>id!==e.id&&is(C(id),'Land')&&chars(C(id)).name===nm);
    if(dup)createToken(x.ctrl,'Map Token_',1,{tapped:true});else draw(x.ctrl,1);done()}}]});

/* 339 · Jim Teacher */
S('Jim Teacher',{triggers:[{on:'gains',text:'something gains: +1/+1 counter',resolve(x,done){addCounter(x.card,'+1/+1');done()}},{on:'cast',text:'it gains (a +1/+1 counter)',resolve(x,done){addCounter(x.card,'+1/+1');done()}},{on:'gainLife',text:'something gains: +1/+1 counter',resolve(x,done){addCounter(x.card,'+1/+1');done()}}]});

/* 340 · Temple of the Real God */
S('Temple of the Real God',{abilities:[{mana:true,label:'{T}: Add {C}{C} (four or fewer lands)',cost:{tap:true},opts:['C'],amount:2,can:(c,i)=>G.p[i].bf.filter(id=>is(C(id),'Land')).length<=4}]});

/* 341 · i was challenged to find exactly where this misty rainforest was */
S('i was challenged to find exactly where this misty rainforest was',{oneFace:true,abilities:[{label:'{T}, Pay 1 life, Sacrifice: search the back of this card',cost:{tap:true,life:1,sac:true},can:c=>c.face!==1,ai:true,
  resolve(x,done){const c=x.card;if(c.zone==='gy'){enterBf(c,x.ctrl,{face:1,why:'transformed'})}done()}}]});

/* 342 · Bejeweled Golem */
S('Bejeweled Golem',{wardIf:(c,item)=>{const src=C(item.src);return !!src&&chars(src).cols.length===1},triggers:[{on:'damage',cond:(c,d)=>d.src&&d.src.id===c.id&&d.n>0,text:'moxlink',resolve(x,done){for(let k=0;k<x.data.n;k++)createToken(x.ctrl,MOXEN[Math.random()*5|0][0]);done()}},
  {on:'etb',cond:(c,d)=>C(d.card.id).ctrl===c.ctrl&&MOXEN.some(m=>m[0]===C(d.card.id).name),text:'three of the same Mox are sacrificed',resolve(x,done){for(const [m] of MOXEN){const l=G.p[x.ctrl].bf.filter(id=>C(id).name===m);if(l.length>=3)l.forEach(id=>sacrifice(C(id)))}done()}}],
});

/* 343 · Mox Titan */
S('Mox Titan',{triggers:[{on:'damage',cond:(c,d)=>d.src&&d.src.id===c.id&&d.n>0,text:'taplink',resolve(x,done){addMana(x.ctrl,'T',x.data.n);log(`${PN(x.ctrl)} adds ${'{T}'.repeat(x.data.n)}.`);done()}},
  ...['etb','attacks'].map(ev=>({on:ev,self:true,text:'target permanent becomes an Alpha Mox',targets:[{...T.perm,ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(!t)return done();chooseMode(x.ctrl,'Which Alpha Mox?',MOXEN.map(m=>m[0]),0,k=>{t.became=MOXEN[k][0];t.base=null;t.mods=[];log(`${cname(t)} it is now.`);done()})}}))],
  keepT:true});

/* 344 · Motivation */
S('Motivation',{cantLose:true,cantLoseLife:true,keepMana:true,cantLoseControl:true,winsFlips:true});

/* 345 · Noclip // The Backrooms */
S('Noclip // The Backrooms',{oneFace:true,modes:c=>[{key:'main',label:'Cast Noclip {W}',name:'Noclip',cost:'{W}',instant:true,targets:[{...T.creature,ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(t){exile(t,'into the Backrooms');t.backrooms=true}done()}}]});
SCRIPTS['Noclip // The Backrooms'].triggers=[{on:'step',zone:'any',cond:(c,d)=>d.step==='upkeep'&&Object.values(G.cards).some(k=>k.backrooms&&k.zone==='ex'&&k.owner===d.active)&&c.zone!=='stack'&&c.noclipRunner!==G.turn,text:'creatures venture into the Backrooms',
  resolve(x,done){x.card.noclipRunner=G.turn;for(const k of Object.values(G.cards).filter(k=>k.backrooms&&k.zone==='ex'&&k.owner===G.active)){lifeChange(1-k.owner,1);const r=1+(Math.random()*8|0);log(`${cname(k)} rolls a ${r} in the Backrooms.`);if(r===8){k.backrooms=false;enterBf(k,k.owner,{why:'(escaped the Backrooms)'})}}done()}}];

/* 346 · Force Strangle */
const strangleSpec={desc:'target creature or planeswalker',filter:o=>o.t==='card'&&(is(C(o.id),'Creature')||is(C(o.id),'Planeswalker')),ai:s=>bestOpp(s.legal,s.pi,c=>chars(c).tg-c.dmg<=3)};
const strangleRes=(x,done)=>{dealDamage(x.card,x.targets[0],3);done()};
S('Force Strangle',{modes:c=>[{key:'main',label:'Cast Force Strangle {1}{R}',cost:'{1}{R}',instant:true,targets:[strangleSpec],resolve:strangleRes},
  {key:'alt',label:'Cast by exiling a red card (not your turn)',name:'Force Strangle',cost:'',instant:true,targets:[strangleSpec],resolve:strangleRes,can:(c,i)=>G.active!==i&&G.p[i].hand.some(id=>id!==c.id&&chars(C(id)).cols.includes('R')),
    extraCost(c,i,cb){const r=G.p[i].hand.filter(id=>id!==c.id&&chars(C(id)).cols.includes('R'));pickOwn(i,'Exile a red card from your hand.',r,x=>{if(!x)return cb(false);exile(x);cb(true)})}}]});

/* 347 · GUPPY */
S('GUPPY',{abilities:[{mana:true,label:'{T}: Add {G}, {U}, {P} or {Yellow}',cost:{tap:true},opts:['G','U','P','Yellow']}]});

/* 348 · Krenko, Gob Ross */
S('Forest Token__',{});
S('Krenko, Gob Ross',{abilities:[{label:'{T}: a happy little Goblin, and a Forest friend for each Goblin',cost:{tap:true},ai:true,resolve(x,done){const i=x.ctrl;createToken(i,'Goblin Token_');const n=ownCreatures(i).filter(c=>chars(c).sub.includes('Goblin')).length;
  createToken(i,'Forest Token__',n,{base:{p:1,tg:1},mods:[{k:'addtypes',v:['Creature']}]});done()}}]});

/* 349 · Squimch // Squomch */
const sqSpec2={desc:'target permanent or spell',filter:o=>o.t==='card'||o.t==='stack',ai:s=>bestOpp(s.legal,s.pi,c=>is(c,'Creature'))||s.legal[0]};
S('Squimch // Squomch',{modes:c=>[{key:'a',label:'Cast Squimch {1}{U}',name:'Squimch',cost:'{1}{U}',instant:true,targets:[sqSpec2],resolve(x,done){sqHit(x.targets[0],'squimch');done()}},
  {key:'b',label:'Cast Squomch {1}{G}',name:'Squomch',cost:'{1}{G}',instant:true,targets:[{...sqSpec2,harm:false,ai:s=>bestOwn(s.legal,s.pi,c=>is(c,'Creature'))}],resolve(x,done){sqHit(x.targets[0],'squomch');done()}},
  {key:'fuse',label:'Fuse {2}{U}{G}',name:'Squimch // Squomch',cost:'{2}{U}{G}',instant:true,targets:[sqSpec2,{...sqSpec2,harm:false,ai:s=>bestOwn(s.legal,s.pi,c=>is(c,'Creature'))}],resolve(x,done){sqHit(x.targets[0],'squimch');sqHit(x.targets[1],'squomch');done()}}]});
function sqHit(o,k){if(!o)return;if(o.t==='stack'){const it=stackItem(o.sid);if(!it)return;const f0=it.numMod,g=k==='squimch'?n=>Math.floor(n/2):n=>n*2;it.numMod=f0?n=>g(f0(n)):g;log(`A ${k} counter is put on ${esc(it.name)}.`);return}const t=C(o.id);if(t&&t.zone==='bf')addCounter(t,k)}

/* 350 · Plutonian Tundra */
S('Plutonian Tundra',{});

/* 351 · Grounter spell */
const groundSpec={...T.spell,ai:s=>s.legal.find(o=>stackItem(o.sid).ctrl!==s.pi)};
S('Grounter spell',{modes:c=>[{key:'main',label:'Cast Grounter spell {G}{G}{G}{G}',cost:'{G}{G}{G}{G}',instant:true,targets:[groundSpec],aiCounter:(c,i)=>oppSpellOnStack(i),resolve(x,done){counter(x.targets[0].sid,'Grounter spell');done()}},
  {key:'trap',label:'Cast for {G} (your turn)',name:'Grounter spell',cost:'{G}',instant:true,can:(c,i)=>G.active===i,targets:[groundSpec],aiCounter:(c,i)=>oppSpellOnStack(i),resolve(x,done){counter(x.targets[0].sid,'Grounter spell');done()}}],convoke:true});

/* 352 · Wasted Land */
S('Wasted Land',{abilities:[{mana:true,label:'{T}: Add {C}',cost:{tap:true},opts:['C']},{label:'{1}, {T}, blitz: destroy a random nonbasic land target player controls',cost:{mana:'{1}',tap:true,sac:true},targets:[playerOppSpec],ai:(c,i)=>G.p[1-i].bf.some(id=>is(C(id),'Land')&&!chars(C(id)).sup.includes('Basic')),
  resolve(x,done){const l=G.p[x.targets[0].p].bf.map(C).filter(c=>is(c,'Land')&&!chars(c).sup.includes('Basic')&&!BASICS.some(b=>b[0]===c.name));if(l.length)destroy(l[Math.random()*l.length|0]);done()}}],note:'Blitzing it sacrifices it.'});

/* 353 · Goyf's Best Friend */
S("Goyf's Best Friend",{});

/* 354 · So The First Night … */
const nightSpec={...T.creature,ai:s=>bestOpp(s.legal,s.pi)};
S('So The First Night Is Never Usually That Bad In Any Of The Games',{modes:c=>[{key:'main',label:'Cast {1}{B}{B}',name:'First Night',cost:'{1}{B}{B}',instant:true,targets:[nightSpec],resolve(x,done){const t=tg(x);if(t)destroy(t);done()}},
  {key:'free',label:'Cast free (first spell this game)',name:'First Night',cost:'',instant:true,can:(c,i)=>!G.p[i].gameSpells,targets:[nightSpec],resolve(x,done){const t=tg(x);if(t)destroy(t);done()}}]});

/* 355 · Technical Fowl */
S('Birds of Paradise (Token)',{});
S('Technical Fowl',{aiSkip:()=>true,resolve(x,done){G.fowl={turn:G.turn,p:x.ctrl};log('This turn, each instance of damage becomes a Birds of Paradise.');done()}});

/* 356 · Baba is Land */
S('Baba is Land',{babaSource:true,onEnter(c){c.tapped=true},
  triggers:[{on:'cast',cond:(c,d)=>{const it=G.stack.find(s=>s.src===d.card.id&&s.kind==='spell');return !!(it&&it.perm&&it.baba&&it.baba.includes(c.id))},text:'you may pay {1}: become a copy of that permanent until end of turn and untap',resolve(x,done){const c=x.card,i=x.ctrl,sp=C(x.data.card.id),k=parseCost('{1}');if(c.zone!=='bf'||!sp)return done();
    if(!canPay(i,k))return done();yesno(i,`Pay {1} so Baba is Land becomes a copy of ${chars(sp).name} until end of turn?`,true,y=>{if(!y||!pay(i,k))return done();c.became=sp.name;c.tapped=false;log(`${cname(c)} becomes a copy of ${esc(defOf(sp.name).faces[0].n)} until end of turn and untaps.`);
      delayed(c,i,'Baba is Land','step',(y2,d)=>{if(c.became===sp.name)c.became=null;d()},d=>d.step==='cleanup');done()})}}]});

/* 357 · MY CHILD WILL */
const wrathNoRegen=(x,done)=>{for(const c of perms().filter(c=>is(c,'Creature')))destroy(c,'',{noRegen:true});done()};
S('MY CHILD WILL',{modes:c=>[{key:'a',label:'Cast {2}{B}{B}',name:'MY CHILD WILL',cost:'{2}{B}{B}',resolve:wrathNoRegen,aiSkip:(c,i)=>ownCreatures(i).length>=ownCreatures(1-i).length},{key:'b',label:'Cast {2}{W}{W}',name:'MY CHILD WILL',cost:'{2}{W}{W}',resolve:wrathNoRegen,aiSkip:(c,i)=>ownCreatures(i).length>=ownCreatures(1-i).length}]});

/* 358 · Plutonium Microdoser */
S('Plutonium Microdoser',{abilities:[{mana:true,label:'{T}, +1/-1 counter: Add one rad mana of any color',cost:{tap:true},opts:COLORS,can:c=>chars(c).tg>1,after(c){c.mods.push({k:'pt',v:[1,-1]});addCounter(c,'+1/-1');const p=G.p[c.ctrl];p.rad=(p.rad||0)+1;p.radPool=(p.radPool||0)+1}}]});

/* 359 · Really Shitty Archaeologist */
registerDef('Wastes_',{...CUBE.cards['Wastes_'],t:'Basic Land',o:'{T}: Add {C}.'});
S('Really Shitty Archaeologist',{triggers:[{on:'etb',self:true,text:'conjure three Wastes into your graveyard',resolve(x,done){for(let k=0;k<3;k++){const w=mkCard('Wastes_',x.ctrl,'gy');G.p[x.ctrl].gy.push(w.id)}log(`${PN(x.ctrl)} conjures three Wastes into their graveyard.`);done()}}],
  gyGrant(s,c){if(!is(c,'Land'))return[];return[{zone:'gy',label:'Reassembling Skeleton — {1}{B}: return it to the battlefield tapped',cost:{mana:'{1}{B}'},ai:true,resolve(x,done){if(x.card.zone==='gy')enterBf(x.card,x.card.owner,{tapped:true});done()}}]},
  note:'Land cards in graveyards have Reassembling Skeleton’s {1}{B} return ability.'});

/* 360 · Icetill Explore */
S('Icetill Explore',{resolve(x,done){const i=x.ctrl,t=G.turn;G.extraLands=(G.extraLands||0)+2;draw(i,1);G.p[i].gyLandsTurn=t;
  delayed(x.card,i,'Icetill Explore','etb',(y,d)=>{const lib=G.p[i].lib;if(lib.length)move(C(lib[lib.length-1]),'gy');d()},d=>G.turn===t&&C(d.card.id).ctrl===i&&is(C(d.card.id),'Land'),false);done()}});


/* ===== 361–385 ===== */
/* 361 · U.N. Headquarters */
S('U.N. Headquarters',{abilities:[{mana:true,label:'{T}: Add {W} or {U}',cost:{tap:true},opts:['W','U']},
  {label:'{T}: target permanent gains protection from a player of your choice until end of turn',cost:{tap:true},targets:[{...T.perm,harm:false,ai:s=>bestOwn(s.legal,s.pi)}],ai:(c,i)=>G.stack.some(s=>s.ctrl!==i&&(s.targets||[]).some(o=>o&&o.t==='card'&&C(o.id).ctrl===i)),
    resolve(x,done){const t=tg(x);if(!t)return done();chooseMode(x.ctrl,'Protection from which player?',G.p.map(p=>p.name),1-x.ctrl,k=>{t.mods.push({k:'protPlayer',p:k,eot:true});log(`${cname(t)} gains protection from ${PN(k)}.`);done()})}}]});

/* 362 · Angelfire */
S('Angelfire',{targets:[anyDmgSpec(4)],resolve(x,done){const i=x.ctrl,n=2+(x.x||0),t=G.turn;
  delayed(x.card,i,'Hyperlink','damage',(y,d)=>{surveil(i,y.data.n,d)},d=>G.turn===t&&d.srcCtrl===i&&d.n>0,false);
  dealDamage(x.card,x.targets[0],n);lifeChange(i,n);done()}});

/* 363 · Polymerization */
S('Polymerization',{aiSkip:(c,i)=>G.p[i].sb.filter(id=>is(C(id),'Creature')).length<2,resolve(x,done){const i=x.ctrl,cr=G.p[i].sb.filter(id=>is(C(id),'Creature'));if(cr.length<2){log('Not enough creature cards in your sideboard.');return done()}
  chooseCards(i,'Combine two creature cards from your sideboard.',cr,2,2,()=>cr.map(C).sort((a,b)=>chars(b).p-chars(a).p).slice(0,2).map(c=>c.id),ids=>{const [a,b]=ids.map(C);const ca=chars(a),cb=chars(b);
    move(b,'gone');enterBf(a,i,{why:`fused with ${chars(b).name}`});a.base={p:(ca.p||0)+(cb.p||0),tg:(ca.tg||0)+(cb.tg||0)};a.mods.push({k:'types',v:[...new Set([...ca.types,...cb.types])],sub:[...new Set([...ca.sub,...cb.sub])]},...[...cb.kw].map(k=>({k:'kw',v:k})));a.blended=[b.name];done()})}});

/* 364 · Hidden Mox Tantalite */
const clues=i=>G.p[i].bf.filter(id=>chars(C(id)).sub.includes('Clue')).length;
S('Hidden Mox Tantalite',{abilities:[{mana:true,label:'{T}: Add one mana of any color (three or more Clues)',cost:{tap:true},opts:COLORS,can:(c,i)=>clues(i)>=3},
  {label:'{T}: Investigate (fewer than three Clues)',cost:{tap:true},can:(c,i)=>clues(i)<3,ai:true,resolve(x,done){createToken(x.ctrl,'Clue Token_');done()}}]});

/* 365 · Hypothetical Baseball Park */
S('Christian Baby Token',{kws:['lifelink']});
S('Hypothetical Baseball Park',{abilities:[{mana:true,label:'{T}: Add {W} or {B}',cost:{tap:true},opts:['W','B']}],
  triggers:[{on:'etb',self:true,text:'create a Christian Baby; villainous choice',resolve(x,done){const i=x.ctrl,p=1-i;createToken(i,'Christian Baby Token',1,{mods:[{k:'color',v:['W']}]});
    chooseMode(p,'Villainous choice:',['Destroy a Christian Baby','Tap Hypothetical Baseball Park'],1,k=>{if(k===0){const b=perms().filter(c=>/Christian Baby/.test(c.name));if(b.length)destroy(b[0])}else x.card.tapped=true;done()})}}]});

/* 366 · Mechtitan */
S('Mechtitan <HC>',{charMod(s,c,ch){if(s===c)ch.cols=['W','U','B','R','G','P']},triggers:[{on:'dies',self:true,text:'create four random artifact creatures and/or vehicles',resolve(x,done){
  const pool=[...new Set(CUBE.list)].filter(n=>{const t=defOf(n).faces[0].t;return /Artifact/.test(t)&&(/Creature/.test(t)||/Vehicle/.test(t))&&n!=='Mechtitan <HC>'});for(let k=0;k<4&&pool.length;k++)createToken(x.ctrl,pool[Math.random()*pool.length|0]);done()}}],
  note:'The four random artifacts are drawn from this cube.'});

/* 367 · Be Prepared */
const slipSpec={...T.creature,ai:s=>bestOpp(s.legal,s.pi)};
S('Be Prepared',{resolve(x,done){for(const c of perms().filter(c=>is(c,'Creature'))){c.slip=true;c.prepared=Math.max(1,c.prepared||0)}G.monarch=x.ctrl;G.lionKing=true;log(`Each creature becomes prepared with Tragic Slip. ${PN(x.ctrl)} becomes Disney's The Lion King.`);done()},
  grant(s,c){return[]}});
const slipAb={label:'Cast Tragic Slip {B} (prepared)',cost:{mana:'{B}'},instant:true,can:c=>c.slip&&c.prepared>0,targets:[slipSpec],ai:(c,i)=>ownCreatures(1-i).length>0,
  instantEffect:undefined,resolve(x,done){const t=tg(x);x.card.prepared=Math.max(0,x.card.prepared-1);if(t){const n=G.diedTurn===G.turn?13:1;t.mods.push({k:'pt',v:[-n,-n],eot:true});log(`${cname(t)} gets -${n}/-${n}.`)}done()}};
(()=>{const ab0=abilities;abilities=function(c){const o=ab0(c);if(c.zone==='bf'&&c.slip&&c.prepared>0)o.push(slipAb);return o}})();

/* 368 · MANA!!! Free 4 Pickup */
S('MANA!!! Free 4 Pickup',{onEnter(c){c.tags=['G','G','U','R','P']},abilities:[{mana:true,label:'{T}, Tear off a tag: Add that tag’s color',cost:{tap:true},opts:['G','U','R','P'],can:c=>(c.tags||[]).length>0,
  produce(c,i,col){const t=c.tags||[];let k=t.indexOf(col);if(k<0)k=0;const m=t.splice(k,1)[0];addMana(i,m)},produceLabel:'a tag'}],note:'Tags: {G}, {G}, {U}, {R}, {P}.'});

/* 369 · DONALD IS COMING */
registerDef('Clown (Donald)',{...CUBE.cards['Clown Token'],t:'Token Creature — Clown',p:'1',tg:'1',c:['P']});
S('DONALD IS COMING',{abilities:[pw(2,'Create a 1/1 purple Clown creature token',(x,done)=>{createToken(x.ctrl,'Clown (Donald)');done()}),
  pw(0,'Donald becomes a Clown creature with indestructible and haste until end of turn',(x,done)=>{const c=x.card,l=c.cnt.loyalty||0;c.mods.push({k:'types',v:['Creature'],sub:['Clown'],eot:true},{k:'setpt',v:[l,l],eot:true},{k:'kw',v:'indestructible',eot:true},{k:'kw',v:'haste',eot:true});log(`${cname(c)} becomes a ${l}/${l} Clown.`);done()}),
  {label:'Junk Food: {2}, {T}, sacrifice a loyalty counter: gain 3 life',cost:{mana:'{2}',extra(c,i,cb){c.cnt.loyalty=(c.cnt.loyalty||0)-1;cb(true)}},can:c=>(c.cnt.loyalty||0)>0,ai:(c,i)=>G.p[i].life<6&&(c.cnt.loyalty||0)>1,resolve(x,done){lifeChange(x.ctrl,3);done()}},
  {label:'Junk Food: {T}, sacrifice a loyalty counter: exile the top card, you may play it this turn',cost:{extra(c,i,cb){c.cnt.loyalty=(c.cnt.loyalty||0)-1;cb(true)}},sorcery:true,can:c=>(c.cnt.loyalty||0)>0,ai:(c,i)=>G.p[i].hand.length<2&&(c.cnt.loyalty||0)>2,resolve(x,done){const lib=G.p[x.ctrl].lib;if(lib.length){const t=C(lib[lib.length-1]);exile(t);t.playEx=G.turn}done()}}]});

/* 370 · Blooded Strand */
S('Blooded Strand',{abilities:[{label:'{T}, Pay 2 life, Discard a card, Draw a card, Sacrifice: search for a Plains or Island (it’s red)',cost:{tap:true,life:2,sac:true,extra(c,i,cb){const h=G.p[i].hand;if(!h.length)return cb(false);chooseCards(i,'Discard a card.',[...h],1,1,()=>botDiscard(i,1),ids=>{discard(C(ids[0]));draw(i,1);cb(true)})}},
  can:(c,i)=>G.p[i].hand.length>0,ai:true,resolve(x,done){searchLibrary(x.ctrl,c=>/Plains|Island/.test(defOf(c.name).faces[0].t),'bf',ids=>{const c=ids&&ids[0]&&C(ids[0]);if(c)c.mods.push({k:'color',v:['R']});done()})}}]});

/* 371 · Dig through Time Walk */
registerDef('Time Walk_',{...CUBE.cards['Time Walk_'],m:'{1}{U}',t:'Sorcery',o:'Take an extra turn after this one.',c:['U']});
S('Time Walk_',{exileAfter:true,resolve(x,done){log('Time Walk goes to the timeyard.');G.extra.unshift({p:x.ctrl});log(`${PN(x.ctrl)} will take an extra turn.`);done()}});
S('Dig through Time Walk',{modes:c=>Array.from({length:8},(_,n)=>({key:'d'+n,label:n?`Cast, delving ${n} {${7-n}}{U}{U}{U}`:'Cast {7}{U}{U}{U}',name:'Dig through Time Walk',cost:`{${7-n}}{U}{U}{U}`,exileAfter:true,can:(cc,i)=>G.p[i].gy.length>=n,
  extraCost(cc,i,cb){if(!n)return cb(true);const g=G.p[i].gy;chooseCards(i,`Delve: exile ${n} cards from your graveyard.`,[...g],n,n,()=>g.slice(0,n),ids=>{ids.forEach(id=>exile(C(id)));cb(true)})},
  resolve(x,done){const i=x.ctrl;for(let k=0;k<2;k++){const t=mkCard('Time Walk_',i,'hand');G.p[i].hand.push(t.id)}log(`${PN(i)} looks at seven Time Walks and puts two into their hand.`);done()}}))});

/* 372 · The original Starwalker */
S('The original   Starwalker',{noCopies:true,charMod(s,c,ch){if(!ch.types.includes('Land')&&!ch.sup.includes('Legendary'))ch.sup.push('Legendary')}});

/* 373 · McGlorpald's */
const foodAb={label:'{2}, {T}, Sacrifice: gain 3 life',cost:{mana:'{2}',tap:true,sac:true},ai:(c,i)=>G.p[i].life<10,resolve(x,done){lifeChange(x.ctrl,3);done()}};
const junkAb={label:'{T}, Sacrifice: exile the top card, you may play it this turn',cost:{tap:true,sac:true},sorcery:true,ai:(c,i)=>G.p[i].hand.length<2,resolve(x,done){const lib=G.p[x.ctrl].lib;if(lib.length){const t=C(lib[lib.length-1]);exile(t);t.playEx=G.turn}done()}};
S('Junk Food Token',{abilities:[foodAb,junkAb]});
S("McGlorpald's",{onEnter(c){c.tapped=true},abilities:[{zone:'hand',label:'Drive-Thru {3}: discard, create a Junk Food token',cost:{mana:'{3}',extra(c,i,cb){discard(c,'(drive-thru)');cb(true)}},ai:false,resolve(x,done){createToken(x.ctrl,'Junk Food Token');done()}}]});

/* 374 · Pegasus */
function pegasusLook(c){const p=1-c.ctrl;c.seen=[...new Set([...(c.seen||[]),...G.p[p].hand.map(id=>C(id).name)])];log(`${cname(c)} looks at ${PN(p)}'s hand with the Millennium Eye: ${G.p[p].hand.map(id=>cname(C(id))).join(', ')||'empty'}.`)}
S('Pegasus',{onEnter(c){pegasusLook(c)},
  abilities:[pw(2,'Create a 3/3 Toon copy of an opponent’s creature card I can see (unblockable)',(x,done)=>{const c=x.card;pegasusLook(c);const opts=(c.seen||[]).filter(n=>/Creature/.test(defOf(n).faces[0].t));if(!opts.length)return done();
    chooseMode(x.ctrl,'Toon World: choose a creature card.',opts.map(n=>defOf(n).faces[0].n),0,k=>{createToken(x.ctrl,opts[k],1,{base:{p:3,tg:3},mods:[{k:'unblockable'},{k:'addtypes',v:['Creature']}],after:t=>{if(!chars(t).sub.includes('Toon'))t.mods.push({k:'types',v:chars(t).types,sub:[...chars(t).sub,'Toon']})}});done()})})]});

/* 375 · Rewrite History // Change the Timeline */
S('Rewrite History // Change the Timeline',{modes:c=>[{key:'main',label:'Cast Rewrite History',name:'Rewrite History',cost:'{1}{U}{U}',instant:true,targets:[groundSpec],aiCounter:(c,i)=>oppSpellOnStack(i),resolve(x,done){const s=stackItem(x.targets[0].sid);if(s){G.stack.splice(G.stack.indexOf(s),1);if(!s.copy)exile(C(s.src))}done()}},
  {key:'omen',label:'Cast Change the Timeline {U} (omen)',name:'Change the Timeline',cost:'{U}',instant:true,face:1,resolve(x,done){G.p[x.ctrl].timeline=true;draw(x.ctrl,1);scry(x.ctrl,2,()=>{const c=x.card;if(c.zone==='stack'){move(c,'lib');shuffle(G.p[c.owner].lib)}done()})}}],
  selfCost(c,i,k){return G.p[i].timeline?{g:0,c:[],h:[],x:0}:k}});
(()=>{const s=SCRIPTS['Rewrite History // Change the Timeline'];const m0=s.modes;s.modes=c=>{const m=m0(c);if(G&&G.p&&G.p[c.owner]?.timeline)m[0]={...m[0],cost:'',label:'Cast Rewrite History for {0}'};return m};delete s.selfCost})();

/* 376 · Doodle Hierarch */
S('Doodle Hierarch',{abilities:[{mana:true,label:'{T}: Add {G}{P}',cost:{tap:true},opts:['G'],produce(c,i){addMana(i,'G');addMana(i,'P')},produceLabel:'{G}{P}'}],
  triggers:[{on:'attacks',cond:(c,d)=>C(d.card.id)?.ctrl===c.ctrl&&G.attackers.length===1,text:'draw from your whammy deck',resolve(x,done){const p=G.p[x.ctrl];if(!p.whammy)p.whammy=['Plains','Island','Swamp','Mountain','Forest'];if(!p.whammy.length)return done();
    yesno(x.ctrl,'Draw a random card from your whammy deck?',true,y=>{if(!y)return done();const k=Math.random()*p.whammy.length|0;const n=p.whammy.splice(k,1)[0];const c=mkCard(n,x.ctrl,'hand');p.hand.push(c.id);log(`${PN(x.ctrl)} draws ${n} from the whammy deck.`);done()})}}]});

/* 377 · No Time // Lose */
S('No Time // Lose',{modes:c=>[{key:'main',label:'Cast No Time {1}{R}',name:'No Time',cost:'{1}{R}',instant:true,aiSkip:()=>true,resolve(x,done){const c=x.card;if(c.zone==='stack')move(c,'gy');
    for(const s of [...G.stack]){if(!s.copy&&s.kind==='spell'&&C(s.src).zone==='stack')exile(C(s.src))}G.stack=[];G.trig=[];log('The turn ends.');G.step=STEPS.findIndex(s=>s.id==='end');done()}},
  {key:'aft',label:'Cast Lose {2}{U} (aftermath)',name:'Lose',cost:'{2}{U}',fromGy:true,exileAfter:true,face:1,aiSkip:()=>true,resolve(x,done){done()}}],
  triggers:[{on:'step',zone:'gy',cond:(c,d)=>d.step==='end'&&d.active===c.owner,text:'you lose the game (this card is in your graveyard)',resolve(x,done){if(x.card.zone==='gy'){log(`${PN(x.card.owner)} loses the game.`);G.p[x.card.owner].lost=true}done()}}]});

/* 378 · QUIVER BEFORE THE UNFATHOMABLE POWER OF THE SEA */
S('QUIVER BEFORE THE UNFATHOMABLE POWER OF THE SEA',{modes:c=>[{key:'main',label:'Cast {2}{U}{U}',name:'QUIVER',cost:'{2}{U}{U}',instant:true,targets:[groundSpec],aiCounter:(c,i)=>oppSpellOnStack(i),resolve(x,done){counter(x.targets[0].sid,'THE SEA');done()}},
  {key:'alt',label:'Return two Islands or a Fish instead',name:'QUIVER',cost:'',instant:true,targets:[groundSpec],aiCounter:(c,i)=>oppSpellOnStack(i),can:(c,i)=>G.p[i].bf.filter(id=>chars(C(id)).sub.includes('Island')).length>=2||G.p[i].bf.some(id=>chars(C(id)).sub.includes('Fish')),
    extraCost(c,i,cb){const fish=G.p[i].bf.filter(id=>chars(C(id)).sub.includes('Fish')),isl=G.p[i].bf.filter(id=>chars(C(id)).sub.includes('Island'));const opts=[...fish,...isl];
      chooseCards(i,'Return two Islands or a Fish you control to hand.',opts,1,2,()=>fish.length?[fish[0]]:isl.slice(0,2),ids=>{const ok=(ids.length===1&&fish.includes(ids[0]))||(ids.length===2&&ids.every(id=>isl.includes(id)));if(!ok)return cb(false);ids.forEach(id=>bounce(C(id)));cb(true)})},
    resolve(x,done){counter(x.targets[0].sid,'THE SEA');done()}}]});

/* 379 · Destroy Evil According to Immanuel Kant … */
const kant='Destroy Evil According to Immanuel Kant\'s Religion Within the Bounds of Bare Reason';
S(kant,{modes:c=>[
  {key:'a',label:'Frailty — destroy target creature with power 3 or less',name:'Destroy Evil',cost:'{1}{W}',instant:true,targets:[{desc:'target creature with power 3 or less',filter:o=>o.t==='card'&&is(C(o.id),'Creature')&&chars(C(o.id)).p<=3,ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(t)destroy(t);done()}},
  {key:'b',label:'Impurity — destroy target creature with a keyword ability',name:'Destroy Evil',cost:'{1}{W}',instant:true,targets:[{desc:'target creature with a keyword',filter:o=>o.t==='card'&&is(C(o.id),'Creature')&&chars(C(o.id)).kw.size>0,ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(t&&chars(t).kw.size)destroy(t);done()}},
  {key:'c',label:'Wickedness — destroy target enchantment',name:'Destroy Evil',cost:'{1}{W}',instant:true,targets:[{desc:'target enchantment',filter:o=>o.t==='card'&&is(C(o.id),'Enchantment'),ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(t)destroy(t);done()}}]});

/* 380 · Twisted Hamburger Helper */
const hamburgerEtb={on:'etb',self:true,text:'target opponent discards at random for each life spent',targets:[playerOppSpec],resolve(x,done){const c=x.card,n=c.lifeSpent||0,p=x.targets[0].p;for(let k=0;k<n&&G.p[p].hand.length;k++){const h=G.p[p].hand;discard(C(h[Math.random()*h.length|0]),'(at random)')}
  if(c.evoked&&c.zone==='bf')sacrifice(c);c.evoked=false;done()}};
S('Twisted Hamburger Helper',{modes:c=>[{key:'main',label:'Cast {3}{B}{B}',name:'Twisted Hamburger Helper',cost:'{3}{B}{B}',perm:true,extraCost(cc,i,cb){cc.lifeSpent=0;cb(true)}},
  {key:'phy',label:'Cast {3}{B}, pay 2 life for {B/P}',name:'Twisted Hamburger Helper',cost:'{3}{B}',perm:true,can:(cc,i)=>G.p[i].life>2,extraCost(cc,i,cb){lifeChange(i,-2);cc.lifeSpent=2;cb(true)}},
  {key:'evoke',label:'Evoke — pay 1 life, behold a Swamp',name:'Twisted Hamburger Helper (evoked)',cost:'',perm:true,aiSkip:()=>true,can:(cc,i)=>[...G.p[i].bf,...G.p[i].hand].some(id=>chars(C(id)).sub.includes('Swamp')),extraCost(cc,i,cb){lifeChange(i,-1);cc.lifeSpent=1;cc.evoked=true;cb(true)}}],
  triggers:[hamburgerEtb]});

/* 381 · Transdimensional Loot Daycare */
S('Transdimensional Loot Daycare',{onEnter(c){c.tapped=true},abilities:[{mana:true,label:'{T}: Add {G}, {U} or {R}',cost:{tap:true},opts:['G','U','R']},
  {label:'Exhaust — {G}{U}{R}, {T}: remove a criterion from your next search this turn',cost:{mana:'{G}{U}{R}',tap:true,extra:exhaust},can:c=>!c.exhausted,ai:false,resolve(x,done){G.p[x.ctrl].looseSearch=G.turn;log(`${PN(x.ctrl)}'s next search this turn can find any card.`);done()}}]});

/* 382 · Bilbo's Deadly Slice */
S("Bilbo's Deadly Slice <HC>",{abilities:[foodAb],triggers:[{on:'ltb',self:true,text:'destroy target creature',targets:[{...T.creature,ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(t)destroy(t);done()}}]});

/* 383 · Rakdos Defense Attorney // Shrapnel Blast */
S('Rakdos Defense Attorney // Shrapnel Blast',{abilities:[{label:'{T}, Collect evidence 3: becomes prepared, create a Treasure',cost:{tap:true,extra(c,i,cb){const g=G.p[i].gy;if(g.reduce((s,id)=>s+mvOf(C(id)),0)<3)return cb(false);
    chooseCards(i,'Collect evidence 3: exile cards with total mana value 3 or more.',[...g],1,g.length,()=>{const o=[];let s=0;for(const id of [...g].sort((a,b)=>mvOf(C(b))-mvOf(C(a)))){if(s>=3)break;o.push(id);s+=mvOf(C(id))}return o},ids=>{if(ids.reduce((s,id)=>s+mvOf(C(id)),0)<3)return cb(false);ids.forEach(id=>exile(C(id)));cb(true)})}},
    can:(c,i)=>!c.prepared&&G.p[i].gy.reduce((s,id)=>s+mvOf(C(id)),0)>=3,ai:true,resolve(x,done){x.card.prepared=1;createToken(x.ctrl,'Treasure Token_');done()}}],
  prep:{targets:[anyDmgSpec(5)],ai:(c,i)=>G.p[i].bf.some(id=>is(C(id),'Artifact')),extraCost(c,i,cb){const a=G.p[i].bf.filter(id=>is(C(id),'Artifact'));pickOwn(i,'Sacrifice an artifact.',a,x=>{if(x)sacrifice(x);c.blastOk=!!x;cb(true)})},
    resolve(x,done){if(x.card.blastOk===false){log('No artifact was sacrificed.');return done()}dealDamage(x.card,x.targets[0],5);done()}}});

/* 384 · Kar */
S('Kar',{abilities:[{label:'{T}: Kar explores',cost:{tap:true},ai:true,resolve(x,done){explore(x.card,done)}},crewAbility(1)]});

/* 385 · Washing Machine Left On the Curb */
S('Washing Machine Left On the Curb',{modes:c=>[{key:'main',label:'Cast {2}{W}',name:'Washing Machine',cost:'{2}{W}',perm:true,extraCost(cc,i,cb){cc.broke=false;cb(true)}},{key:'broke',label:'Broke {0}',name:'Washing Machine (broke)',cost:'{0}',perm:true,extraCost(cc,i,cb){cc.broke=true;cb(true)}}],
  onEnter(c){if(c.broke){c.tapped=true;c.noUntap=true}},
  abilities:[{label:'{T}: exile target nonland permanent until this untaps',cost:{tap:true},targets:[{...T.nonland,ai:s=>bestOpp(s.legal,s.pi)}],ai:true,resolve(x,done){const t=tg(x);if(t&&x.card.zone==='bf'){exile(t,'(in the washing machine)');(x.card.held=x.card.held||[]).push(t.id)}done()}}],
  triggers:[{on:'untapped',self:true,text:'the washed permanents return',resolve(x,done){for(const id of x.card.held||[]){const t=C(id);if(t.zone==='ex')enterBf(t,t.owner)}x.card.held=[];done()}},
    {on:'ltb',self:true,text:'the washed permanents return',resolve(x,done){for(const id of x.card.held||[]){const t=C(id);if(t.zone==='ex')enterBf(t,t.owner)}x.card.held=[];done()}}]});
SCRIPTS['Washing Machine Left On the Curb'].abilities.push({label:'Exile a white card from your hand, {Q}',sorcery:true,can:(c,i)=>c.tapped&&G.p[i].hand.some(id=>id!==c.id&&chars(C(id)).cols.includes('W')),ai:false,
  cost:{extra(c,i,cb){const w=G.p[i].hand.filter(id=>chars(C(id)).cols.includes('W'));pickOwn(i,'Exile a white card from your hand.',w,k=>{if(!k||!c.tapped)return cb(false);exile(k);c.tapped=false;log(`${cname(c)} untaps.`);emit('untapped',{card:c});cb(true)})}},resolve(x,done){done()}});


/* ===== 386–410 ===== */
/* 386 · Indiana Junds, The Champ */
function junds(x,done){const i=x.ctrl;const l=G.p[i].bf.filter(id=>is(C(id),'Land'));pickOwn(i,'Sacrifice a land.',l,s=>{if(s)sacrifice(s);
  const gl=G.p[i].gy.filter(id=>is(C(id),'Land')&&(!s||id!==s.id));chooseMode(i,'Indiana Junds: choose one.',['Return another land card from your graveyard','Search for a land card onto the battlefield','Draw a card'],gl.length?0:1,k=>{
    if(k===0){if(!gl.length)return done();return pickOwn(i,'Return a land card.',gl,t=>{if(t)enterBf(t,i);done()},false)}if(k===1)return searchLibrary(i,c=>is(c,'Land'),'bf',()=>done());draw(i,1);done()})})}
S('Indiana Junds, The Champ',{triggers:[{on:'etb',self:true,text:'sacrifice a land, then choose one',resolve:junds},{on:'attacks',self:true,text:'sacrifice a land, then choose one',resolve:junds}]});

/* 387 · Hand Down Under */
S('Hand Down Under',{conspiracy:true});

/* 388 · NIMBYism */
S('NIMBYism',{modes:c=>[{key:'main',label:'Cast NIMBYism {P}',name:'NIMBYism',cost:'{P}',perm:true,targets:[playerOppSpec],extraCost(cc,i,cb){cb(true)}}],
  triggers:[{on:'etb',self:true,text:'look at their hand and enchant a nonland card in it',resolve(x,done){const p=1-x.ctrl,h=G.p[p].hand.filter(id=>!is(C(id),'Land'));log(`${PN(x.ctrl)} looks at ${PN(p)}'s hand.`);
    chooseCards(x.ctrl,'Enchant a nonland card. It can’t change zones.',h,h.length?1:0,1,()=>h.length?[h.map(C).sort((a,b)=>mvOf(b)-mvOf(a))[0].id]:[],ids=>{if(ids.length){x.card.nimby=ids[0];log(`${cname(C(ids[0]))} is enchanted and can't change zones.`)}done()})}}],
  restrict(s,kind,ctx){if(kind==='cast'&&ctx.card&&ctx.card.id===s.nimby&&ctx.card.zone==='hand')return false}});

/* 389 · Young Copper Dragon */
S('Young Copper Dragon',{triggers:[{on:'combatDamagePlayer',cond:(c,d)=>d.card.id===c.id,text:'roll a d1',resolve(x,done){log('Rolled a 1 on a d1.');createToken(x.ctrl,'Treasure Token_');done()}}]});

/* 390 · Tilting_ */
function tiltIn(c,done){c.tapped=true;if(!is(c,'Creature'))return done();const st=STEPS[G.step]?.id;if(['attack','block'].includes(st)&&G.active===c.ctrl){c.att=true;c.atkTarget={t:'player',p:1-c.ctrl};G.attackers.push(c.id);log(`${cname(c)} enters attacking.`);return done()}
  log(`${cname(c)} enters attacking.`);miniCombat(c.ctrl,[c.id],done)}
S('Tilting_',{triggers:[{on:'etb',text:'enters tapped and attacking',resolve(x,done){const e=C(x.data.card.id);if(e&&e.zone==='bf')return tiltIn(e,done);done()}}]});

/* 391 · Weighted Scale */
S('Weighted Scale',{onEnter(c){c.tapped=true},triggers:[{on:'etb',self:true,text:'weigh the top two cards',resolve(x,done){const i=x.ctrl,top=G.p[i].lib.slice(-2);if(!top.length)return done();
  chooseCards(i,'Exile the lesser card.',top,1,1,()=>[[...top].sort((a,b)=>mvOf(C(a))-mvOf(C(b)))[0]],ids=>{exile(C(ids[0]),'(damned)');done()})}}]});

/* 392 · Sketchland */
S('Sketchland',{abilities:[{label:'{T}, Pay 1 life, Sacrifice: token copy of target land',cost:{tap:true,life:1,sac:true},targets:[{desc:'target land',filter:o=>o.t==='card'&&is(C(o.id),'Land')&&o.id!==undefined,harm:false,ai:s=>s.legal.map(o=>C(o.id)).sort((a,b)=>botValue(b)-botValue(a)).map(c=>({t:'card',id:c.id})).find(o=>C(o.id).name!=='Sketchland')}],ai:true,
  resolve(x,done){const t=tg(x);if(t)tokenCopy(x.ctrl,t);done()}}]});

/* 393 · Transhumanist Elves */
const mutateLand=(x,done)=>{chooseMode(x.ctrl,'Mutate a basic land token under it.',BASICS.map(b=>b[0]),0,k=>{(x.card.mutated=x.card.mutated||[]).push(BASICS[k][0]);log(`${cname(x.card)} mutates over a ${BASICS[k][0]}.`);done()})};
S('Transhumanist Elves',{charMod(s,c,ch){if(s===c&&(c.mutated||[]).length){if(!ch.types.includes('Land'))ch.types.push('Land');for(const m of c.mutated)if(!ch.sub.includes(m))ch.sub.push(m)}},
  triggers:[{on:'etb',self:true,text:'mutate a basic land token under it',resolve:mutateLand},{on:'attacks',self:true,text:'mutate a basic land token under it',resolve:mutateLand}]});

/* 394 · Tinkerbell */
S('Tinkerbell',{triggers:[{on:'etb',self:true,text:'you may sacrifice an artifact to tinker',resolve(x,done){const i=x.ctrl,a=G.p[i].bf.filter(id=>is(C(id),'Artifact'));if(!a.length)return done();
  chooseCards(i,'You may sacrifice an artifact.',a,0,1,()=>a.filter(id=>C(id).token).slice(0,1),ids=>{if(!ids.length)return done();sacrifice(C(ids[0]));searchLibrary(i,c=>is(c,'Artifact'),'bf',got=>{const t=got&&got[0]&&C(got[0]);
    if(t&&!is(t,'Creature')){t.base={p:1,tg:1};t.mods.push({k:'addtypes',v:['Creature']},{k:'color',v:['U']},{k:'kw',v:'flying'})}done()})})}}]});

/* 395 · The Three Bugs from Pull from Eternity */
S('The Three Bugs from Pull from Eternity',{triggers:[{on:'etb',self:true,text:'explore target exiled card',targets:[{desc:'target exiled card',zone:'ex',filter:o=>o.t==='card'&&C(o.id).zone==='ex',harm:false,ai:s=>s.legal.find(o=>is(C(o.id),'Land'))||s.legal[0]}],
  resolve(x,done){const t=tg(x),c=x.card;if(!t||t.zone!=='ex')return done();log(`${PN(x.ctrl)} reveals ${cname(t)}.`);if(is(t,'Land')){t.owner=x.ctrl;move(t,'hand');return done()}
    if(c.zone==='bf')addCounter(c,'+1/+1');chooseMode(x.ctrl,`Put ${chars(t).name} on top of your library or into your graveyard?`,['Top of library','Graveyard'],1,k=>{t.owner=x.ctrl;move(t,k?'gy':'lib');done()})}}]});

/* 396 · My Opponents Think I'm New To Magic */
S("My Opponents Think I'm New To Magic",{conspiracy:true});

/* 397 · The Cambrian Explosion */
registerDef('Elder Arthropod_',{...CUBE.cards['Elder Arthropod'],t:'Token Creature — Elder Arthropod Shrimp',p:'1',tg:'1',c:['U','G']});
S('The Cambrian Explosion',{triggers:[{on:'etb',self:true,text:'create a 1/1 Elder Arthropod Shrimp',resolve(x,done){createToken(x.ctrl,'Elder Arthropod_');done()}},
  {on:'etb',cond:(c,d)=>{const e=C(d.card.id);return e.ctrl===c.ctrl&&is(e,'Creature')},text:'evolve',resolve(x,done){const e=C(x.data.card.id);if(!e||e.zone!=='bf')return done();const ep=chars(e);
    for(const o of ownCreatures(x.ctrl))if(o!==e){const op=chars(o);if(ep.p>op.p||ep.tg>op.tg)addCounter(o,'+1/+1')}done()}}],
  abilities:[{zone:'hand',label:'Misinterpret — {1}{R}{R}, Discard: 3 damage to each creature and planeswalker',cost:{mana:'{1}{R}{R}',extra(c,i,cb){discard(c,'(misinterpret)');cb(true)}},sorcery:true,ai:(c,i)=>ownCreatures(1-i).length>ownCreatures(i).length+1,
    resolve(x,done){for(const c of perms().filter(c=>is(c,'Creature')||is(c,'Planeswalker')))dealDamage(x.card,{t:'card',id:c.id},3);done()}}]});

/* 398 · Spyrokinesis */
registerDef('Spyro',{t:'Legendary Token Creature — Dragon',p:'1',tg:'2',c:['P'],o:'Flying'});
const flingSpec={...T.creature,ai:s=>bestOpp(s.legal,s.pi,c=>chars(c).tg-c.dmg<=1)||bestOpp(s.legal,s.pi)};
const spyroRes=(x,done)=>{const s=createToken(x.ctrl,'Spyro')[0];for(const o of x.targets){if(!o)continue;log(`${PN(x.ctrl)} flings Spyro!`);dealDamage(s,o,1)}if(s.zone==='bf')sacrifice(s);done()};
S('Spyrokinesis',{modes:c=>[{key:'main',label:'Cast Spyrokinesis {4}{R}{R}',cost:'{4}{R}{R}',instant:true,targets:[flingSpec,flingSpec,flingSpec],resolve:spyroRes},
  {key:'alt',label:'Discard a red card or a Dragon card instead',name:'Spyrokinesis',cost:'',instant:true,targets:[flingSpec,flingSpec,flingSpec],resolve:spyroRes,can:(c,i)=>G.p[i].hand.some(id=>id!==c.id&&(chars(C(id)).cols.includes('R')||chars(C(id)).sub.includes('Dragon'))),
    extraCost(c,i,cb){const r=G.p[i].hand.filter(id=>id!==c.id&&(chars(C(id)).cols.includes('R')||chars(C(id)).sub.includes('Dragon')));pickOwn(i,'Discard a red card or a Dragon card.',r,x=>{if(!x)return cb(false);discard(x);cb(true)})}}],
  note:'Spyro is flung three times (1 damage each).'});

/* 399 · Force of Portals */
const portalSpec={...T.creature,harm:false,ai:s=>bestOwn(s.legal,s.pi)};
const portal=(t,i)=>{if(!t||t.zone!=='bf')return;const o=t.owner;exile(t);enterBf(t,o,{why:'(through a portal)'})};
const portalRes=(x,done)=>{portal(tg(x),x.ctrl);const c=x.card;if(c.fromHand&&c.zone==='stack'){c.fromHand=false;move(c,'ex');const i=x.ctrl;
  delayed(c,i,'Rebound','step',(y,d)=>{if(c.zone!=='ex')return d();yesno(i,'Rebound: cast Force of Portals for free?',ownCreatures(i).length>0,ok=>{if(!ok){move(c,'gy');return d()}chooseTargets(i,[portalSpec],{ctrl:i,label:'Force of Portals'},t=>{if(t&&t[0])portal(C(t[0].id),i);move(c,'gy');d()})})},d=>d.step==='upkeep'&&d.active===i)}done()};
S('Force of Portals',{modes:c=>[{key:'main',label:'Cast Force of Portals {W}{U}',cost:'{W}{U}',instant:true,targets:[portalSpec],aiSkip:()=>true,extraCost(cc,i,cb){cc.fromHand=cc.zone==='hand';cb(true)},resolve:portalRes},
  {key:'alt',label:'Pay 1 life and exile a white or blue card instead',name:'Force of Portals',cost:'',instant:true,targets:[portalSpec],aiSkip:()=>true,resolve:portalRes,can:(c,i)=>G.p[i].hand.some(id=>id!==c.id&&chars(C(id)).cols.some(k=>k==='W'||k==='U')),
    extraCost(cc,i,cb){cc.fromHand=cc.zone==='hand';const r=G.p[i].hand.filter(id=>id!==cc.id&&chars(C(id)).cols.some(k=>k==='W'||k==='U'));pickOwn(i,'Exile a white or blue card.',r,x=>{if(!x)return cb(false);exile(x);lifeChange(i,-1);cb(true)})}}]});

/* 400 · Skelion */
S('Skelion',{onEnter(c){if(c.xPaid)addCounter(c,'+1/+1',c.xPaid)},
  restrict(s,kind,ctx){if(kind==='block'&&ctx.attacker===s&&!is(ctx.card,'Artifact')&&!chars(ctx.card).cols.includes('B'))return false},
  abilities:[{label:'Remove a +1/+1 counter: 1 damage to target player',cost:{extra(c,i,cb){if(!(c.cnt['+1/+1']>0))return cb(false);addCounter(c,'+1/+1',-1);cb(true)}},can:c=>(c.cnt['+1/+1']||0)>0,targets:[playerOppSpec],ai:(c,i)=>G.p[1-i].life<=(c.cnt['+1/+1']||0),resolve(x,done){dealDamage(x.card,x.targets[0],1);done()}}]});

/* 401 · Imprisoned in the Son */
S('Imprisoned in the Son',{targets:[{desc:'target creature or planeswalker',filter:o=>o.t==='card'&&(is(C(o.id),'Creature')||is(C(o.id),'Planeswalker')),ai:s=>bestOpp(s.legal,s.pi)}],
  resolve(x,done){const t=tg(x);if(!t)return done();const b=tokenCopy(x.ctrl,t,{after:k=>{k.base={p:1,tg:1};k.mods.push({k:'addtypes',v:['Creature']})}});exile(t,'(imprisoned in the Son)');const id=t.id;
    delayed(x.card,x.ctrl,'Imprisoned in the Son','ltb',(y,d)=>{const c=C(id);if(c.zone==='ex')enterBf(c,c.owner);d()},d=>d.card.id===b.id);done()}});

/* 402 · Menstrual Ramps */
registerDef('Blood Token (Ramps)',{...CUBE.cards['Blood Token_'],o:'When this token is sacrificed, search your library for a basic land card, put it onto the battlefield tapped, then shuffle.\n{1}, {T}, Discard a card, Sacrifice this token: Draw a card.'});
S('Blood Token (Ramps)',{abilities:SCRIPTS['Blood Token_'].abilities,triggers:[{on:'dies',self:true,text:'search for a basic land',resolve(x,done){searchLibrary(x.ctrl,c=>BASICS.some(b=>b[0]===c.name)||chars(c).sup.includes('Basic'),'bf',()=>done(),{tapped:true})}}]});
S('Menstrual Ramps',{resolve(x,done){createToken(x.ctrl,'Blood Token (Ramps)');done()}});

/* 403 · EVERYTHING but the BIRD */
S('EVERYTHING but the BIRD',{targets:[{...T.any,desc:'any target without a mana ability',filter:o=>o.t==='player'||(o.t==='card'&&(is(C(o.id),'Creature')||is(C(o.id),'Planeswalker'))&&!manaAbilities(C(o.id)).length&&!(sc(C(o.id)).abilities||[]).some(a=>a.mana)),ai:s=>bestOpp(s.legal,s.pi,c=>chars(c).tg-c.dmg<=3)||s.legal.find(o=>o.t==='player'&&o.p!==s.pi)}],
  resolve(x,done){dealDamage(x.card,x.targets[0],3);done()}});

/* 404 · Pyromantic Shorthand */
S('Pyromantic Shorthand',{targets:[anyDmgSpec(1),anyDmgSpec(2),anyDmgSpec(3)],resolve(x,done){[1,2,3].forEach((n,k)=>{if(x.targets[k])dealDamage(x.card,x.targets[k],n)});done()}});

/* 405 · Pie Break */
S('Pie Break',{targets:[playerOppSpec],resolve(x,done){const p=x.targets[0].p,i=x.ctrl;G.p[p].pieBreak=true;log(`${PN(p)}'s next turn is a pie break.`);
  delayed(x.card,i,'Pie Break','step',(y,d)=>{draw(i,1);d()},d=>d.step==='upkeep'&&d.active===i&&G.turn>0);done()}});

/* 406 · Nut Shot */
S('Nut Shot',{targets:[anyDmgSpec(2)],resolve(x,done){dealDamage(x.card,x.targets[0],2);done()}});

/* 407 · Tropical */
S('Tropical',{onEnter(c){const l=G.p[c.ctrl].bf.filter(id=>id!==c.id&&is(C(id),'Land'));if(l.length){c.attached=l[0];log(`${cname(c)} enchants ${cname(C(l[0]))}.`)}}});

/* 408 · Murmuring Menace */
S('Murmuring Menace',{triggers:[{on:'cast',cond:(c,d)=>d.ctrl===c.ctrl,text:'1 damage to any target',targets:[anyDmgSpec(1)],resolve(x,done){dealDamage(x.card,x.targets[0],1);done()}}]});

/* 409 · Mystical Youtor */
S('Mystical Youtor',{resolve(x,done){const i=x.ctrl;searchLibrary(i,c=>is(c,'Instant')||is(c,'Sorcery'),'lib',ids=>{const c=ids&&ids[0]&&C(ids[0]);if(c){log(`${PN(i)} reveals ${cname(c)} and becomes prepared with a copy.`);const k=mkCard(c.name,i,'cmd');k.token=true;k.prepCopy=true;G.p[i].cmd.push(k.id)}done()},{prompt:'Search for an instant or sorcery card to reveal.'})}});

/* 410 · Blizzard Is Hiring */
registerDef('Snart_',{...CUBE.cards['Snart'],m:'{2}',t:'Creature — Orc Worker',p:'2',tg:'3',o:'Vigilance'});
S('Blizzard Is Hiring',{conspiracy:true,gameStart(c,done){if(c.zone!=='cmd')move(c,'cmd');done()},
  replaceSearch(c,i,cb){yesno(i,'Blizzard Is Hiring: instead of searching, find and cast Snart?',true,y=>{if(!y)return cb(false);c.used=true;const k=mkCard('Snart_',i,'hand');G.p[i].hand.push(k.id);log(`${PN(i)} finds Snart.`);freeCast(i,k,()=>cb(true))})},
  note:'Snart is a 4/4 legendary creature here.'});


/* ===== 411–435 ===== */
const domainOf=i=>{const t=new Set();for(const id of G.p[i].bf){const c=C(id);if(is(c,'Land'))for(const s of chars(c).sub)if(LANDCOL[s])t.add(s)}return t.size};
function endTurnNow(){for(const s of [...G.stack]){if(!s.copy&&s.kind==='spell'&&C(s.src).zone==='stack')exile(C(s.src))}G.stack=[];G.trig=[];log('The turn ends.');G.step=STEPS.findIndex(s=>s.id==='end')}

/* 411 · RECEIPT */
const RECEIPT=[['+1/+1 counter on a creature',5,'{W}'],['Draw a card',2,'{U}'],['Remove a typeline',1,'{1}{P}'],['Creature from yard to field',1,'{1}{B}'],['2 damage to any target',2,'{R}'],['Exile a graveyard',1,'{G}']];
S('RECEIPT',{aiSkip:()=>true,extraCost(c,i,cb){c.bought=RECEIPT.map(()=>0);c.rt=[];const step=k=>{if(k>=RECEIPT.length)return pickT();const [n,q,m]=RECEIPT[k];
    chooseMode(i,`Shopping Spree: ${n} (${m} each). How many?`,Array.from({length:q+1},(_,j)=>String(j)),0,j=>{for(let t=0;t<j;t++){if(!pay(i,parseCost(m))){log('Not enough mana for that.');break}c.bought[k]++}step(k+1)})};
    const b=()=>c.bought,specs=[];
    const pickT=()=>{for(let k=0;k<b()[0];k++)specs.push(['ctr',{...T.creature,harm:false,ai:s=>bestOwn(s.legal,s.pi)}]);if(b()[2])specs.push(['type',{...T.perm,ai:s=>bestOpp(s.legal,s.pi)}]);for(let k=0;k<b()[4];k++)specs.push(['dmg',anyDmgSpec(2)]);if(b()[5])specs.push(['gy',playerOppSpec]);
      const go=j=>{if(j>=specs.length)return cb(true);chooseTargets(i,[specs[j][1]],{ctrl:i,label:'RECEIPT',src:c.id},t=>{c.rt.push([specs[j][0],t&&t[0]]);go(j+1)})};go(0)};step(0)},
  resolve(x,done){const i=x.ctrl,b=x.card.bought||[],rt=x.card.rt||[];
    for(const [k,o] of rt){if(!o)continue;if(o.t==='card'&&(!C(o.id)||C(o.id).zone!=='bf'))continue;
      if(k==='ctr')addCounter(C(o.id),'+1/+1');else if(k==='type'){const c=C(o.id);c.mods.push({k:'types',v:[]});log(`${cname(c)} loses its typeline.`)}else if(k==='dmg')dealDamage(x.card,o,2);else if(k==='gy')for(const id of [...G.p[o.p].gy])exile(C(id))}
    if(b[1])draw(i,b[1]);
    if(b[3]){const g=[...G.p[0].gy,...G.p[1].gy].filter(id=>is(C(id),'Creature'));return pickOwn(i,'Return a creature card from a graveyard to the battlefield.',g,t=>{if(t)enterBf(t,i);done()},false)}
    done()}});

/* 412 · Atraxa, Gr // Unifier */
function unifier(i,n,done){const lib=G.p[i].lib,top=lib.slice(-n).reverse();if(!top.length)return done();log(`${PN(i)} reveals ${top.map(id=>cname(C(id))).join(', ')}.`);const got=new Set(),keep=[];
  for(const id of top){const ts=parseType(defOf(C(id).name).faces[0].t).types.filter(t=>!got.has(t));if(ts.length){keep.push(id);ts.forEach(t=>got.add(t))}}
  for(const id of keep)move(C(id),'hand');for(const id of shuffle(top.filter(id=>!keep.includes(id))))move(C(id),'lib',null,false);log(`${PN(i)} puts ${keep.length} into their hand.`);done()}
S('Atraxa, Gr // Unifier',{modes:c=>[{key:'main',label:'Cast Atraxa, Gr {G}{W}{U}{B}',name:'Atraxa, Gr',cost:'{G}{W}{U}{B}',perm:true,extraCost(cc,i,cb){cc.fused=false;cb(true)}},
    {key:'uni',label:'Cast Unifier {3}',name:'Unifier',cost:'{3}',face:1,resolve(x,done){unifier(x.ctrl,3,done)}},
    {key:'fuse',label:'True Fuse {3}{G}{W}{U}{B}',name:'Atraxa, Gr // Unifier',cost:'{3}{G}{W}{U}{B}',perm:true,extraCost(cc,i,cb){cc.fused=true;cb(true)}}],
  onEnter(c){if(!c.castEnter&&!c.token)c.fused=true},
  triggers:[{on:'etb',self:true,cond:c=>c.fused,text:'Unifier (fused)',resolve(x,done){x.card.fused=false;unifier(x.ctrl,7,done)}}]});

/* 413 · Norreen */
S("Norreen, Garth One-Eye's Wife from the 1994 Arena Novel",{triggers:[{on:'etb',self:true,text:'freecast Romantic Rendezvous',resolve(x,done){const i=x.ctrl,h=G.p[i].hand;const go=()=>{draw(i,2);done()};
  if(!h.length)return go();chooseCards(i,'Romantic Rendezvous: discard a card.',[...h],1,1,()=>botDiscard(i,1),ids=>{discard(C(ids[0]));go()})}}]});

/* 414 · My Pet Mole … */
S('My Pet Mole, Infused With Every Mana Source On Zendikar',{charMod(s,c,ch){if(s===c){const d=domainOf(c.ctrl);ch.p+=2*d;ch.tg+=2*d}},
  restrict(s,kind,ctx){if(kind==='block'&&ctx.attacker===s&&(hasKw(ctx.card,'flying')||hasKw(ctx.card,'reach')||is(ctx.card,'Land')))return false}});

/* 415 · Fortune */
S('Fortune',{resolve(x,done){draw(x.ctrl,7);draw(1-x.ctrl,7);done()}});

/* 416 · Claustrophobia_ */
S('Claustrophobia_',{modes:c=>[{key:'main',label:'Cast Claustrophobia {B}',name:'Claustrophobia',cost:'{B}',perm:true,extraCost(cc,i,cb){yesno(i,'Promise a gift (the opponent sacrifices a creature)? If so, you also sacrifice one.',ownCreatures(1-i).length>0&&ownCreatures(i).some(k=>k.token),y=>{cc.gift=y;cb(true)})}}],
  triggers:[{on:'etb',self:true,cond:c=>c.gift,text:'the gift: each player sacrifices a creature',resolve(x,done){const i=x.ctrl;x.card.gift=false;const o=G.p[1-i].bf.filter(id=>is(C(id),'Creature'));pickOwn(1-i,'Sacrifice a creature.',o,a=>{if(a)sacrifice(a);
    const m=G.p[i].bf.filter(id=>is(C(id),'Creature'));pickOwn(i,'Sacrifice a creature.',m,b=>{if(b)sacrifice(b);done()})})}}]});

/* 417 · Reorient */
S('Reorient',{targets:[{...T.nonland,harm:false,ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(!t)return done();const twoFaced=defOf(t.name).faces.length>1;
  const opts=['Tap it','Untap it','Turn it face down (2/2, no abilities)','Turn it face up',...(twoFaced?['Transform it']:[])];
  chooseMode(x.ctrl,`Reorient ${chars(t).name}:`,opts,t.ctrl===x.ctrl?1:2,k=>{if(k===0)t.tapped=true;else if(k===1)t.tapped=false;else if(k===2)t.became='Face-down 2/2';else if(k===3){if(t.became==='Face-down 2/2')t.became=null}else t.face=t.face?0:1;log(`${cname(t)} is reoriented.`);done()})}});

/* 418 · Dakmor Beautiful Environment */
S('Dakmor Beautiful Environment',{asEnters:asEntersPay(2,'Pay 2 life so it enters untapped?'),onEnter(c){if(c.paid===false)c.tapped=true;c.paid=null},
  triggers:[{on:'draw',zone:'gy',cond:(c,d)=>d.pi===c.owner,text:'dredge drawacard',resolve(x,done){const c=x.card;if(c.zone!=='gy')return done();yesno(c.owner,'Dredge drawacard: return Dakmor Beautiful Environment to your hand?',true,y=>{if(y)move(c,'hand');done()})}}]});

/* 419 · Drunken Purchase */
const drunkRes=(x,done)=>{const t=tg(x),i=x.ctrl;if(t){const id=t.id;delayed(x.card,i,'Drunken Purchase','step',(y,d)=>{const k=C(id);if(k&&k.zone==='bf'&&k.ctrl!==i){const p=k.ctrl;gainControl(k,i);createToken(p,'Treasure Token_',3);log(`${PN(i)} now controls ${cname(k)}.`)}d()},d=>d.step==='untap')}endTurnNow();done()};
S('Drunken Purchase',{modes:c=>[{key:'main',label:'Cast Drunken Purchase {3}{U}{U}',cost:'{3}{U}{U}',targets:[{...T.perm,ai:s=>bestOpp(s.legal,s.pi)}],resolve:drunkRes},
  {key:'alt',label:'Exile a blue card instead',name:'Drunken Purchase',cost:'',targets:[{...T.perm,ai:s=>bestOpp(s.legal,s.pi)}],resolve:drunkRes,can:(c,i)=>G.p[i].hand.some(id=>id!==c.id&&chars(C(id)).cols.includes('U')),
    extraCost(c,i,cb){const r=G.p[i].hand.filter(id=>id!==c.id&&chars(C(id)).cols.includes('U'));pickOwn(i,'Exile a blue card from your hand.',r,x=>{if(!x)return cb(false);exile(x);cb(true)})}}]});

/* 420 · Ances tral Re call */
S('Ances        tral Re      call <HC>',{targets:[{...T.player,harm:false,ai:s=>({t:'player',p:s.pi})}],resolve(x,done){draw(x.targets[0].p,1);done()},
  abilities:[{zone:'ex',label:'Flashbacker {P}: put it into your sideboard',cost:{mana:'{P}'},ai:false,resolve(x,done){if(x.card.zone==='ex')move(x.card,'sb');done()}}]});

/* 421 · Karn's Temporal Zoning */
S("Karn's Temporal Zoning",{resolve(x,done){const i=x.ctrl,n=domainOf(i);if(!n)return done();const ph=['beginning','main','combat','ending'];const step=k=>{if(k>=n)return done();
  chooseMode(i,`Additional phase ${k+1} of ${n}:`,['Beginning','Main','Combat','Ending'],2,m=>{queuePhase(ph[m],m===1?{land:true}:{});step(k+1)})};step(0)}});

/* 422 · Recommendation Sage */
S('Recommendation Sage',{triggers:[{on:'etb',self:true,text:'suggest an artifact or enchantment',targets:[{desc:'artifact or enchantment an opponent controls',filter:(o,x)=>o.t==='card'&&C(o.id).ctrl!==x.ctrl&&(is(C(o.id),'Artifact')||is(C(o.id),'Enchantment')),ai:s=>bestOpp(s.legal,s.pi)}],
  resolve(x,done){const t=tg(x);if(t){log(`${PN(t.ctrl)} graciously accepts.`);sacrifice(t)}done()}}]});

/* 423 · Quantum Oubliette */
S('Quantum Oubliette',{onEnter(c){c.tapped=true},triggers:[{on:'etb',self:true,text:'the top card phases out',resolve(x,done){const lib=G.p[x.ctrl].lib;if(!lib.length)return done();const t=C(lib[lib.length-1]);move(t,'gone');t.phasedOut=true;x.card.phased=t.id;log(`${PN(x.ctrl)} looks at the top card; it phases out.`);done()}}],
  abilities:[{label:'Phase the card back in on top of your library',cost:{},sorcery:true,can:c=>c.phased!=null,ai:false,resolve(x,done){const t=C(x.card.phased);if(t&&t.zone==='gone'){t.zone='lib';G.p[t.owner].lib.push(t.id);t.phasedOut=false}x.card.phased=null;done()}}]});

/* 424 · But Here's the Kicker */
S("But Here's the Kicker",{targets:[groundSpec],aiCounter:(c,i)=>oppSpellOnStack(i),resolve(x,done){const s=stackItem(x.targets[0].sid);if(!s)return done();const k=parseCost('{3}');
  const ex=()=>{G.stack.splice(G.stack.indexOf(s),1);if(!s.copy)exile(C(s.src));log(`${esc(s.name)} is exiled.`);done()};
  if(!canPay(s.ctrl,k))return ex();yesno(s.ctrl,`Kick ${s.name} for {3} right now, or it's exiled?`,true,y=>{if(y&&pay(s.ctrl,k)){s.kicked=true;log(`${esc(s.name)} is kicked.`);return done()}ex()})}});

/* 425 · Esika's Sick Ass Hot Rod */
registerDef('Cool Cat',{t:'Token Creature — Cat',p:'2',tg:'2',c:['G'],o:'Cool'});
S("Esika's Sick Ass Hot Rod",{triggers:[{on:'etb',self:true,text:'create two 2/2 Cool Cats',resolve(x,done){createToken(x.ctrl,'Cool Cat',2);done()}},
  {on:'attacks',cond:(c,d)=>{const a=C(d.card.id);return a&&a.ctrl===c.ctrl&&(a.name==='Cool Cat'||a===c||(a.became||a.name)==="Esika's Sick Ass Hot Rod")&&c.rodTurn!==G.turn},text:'populate, blitzed and attacking',resolve(x,done){const c=x.card,i=x.ctrl;if(c.rodTurn===G.turn)return done();c.rodTurn=G.turn;
    const tk=G.p[i].bf.map(C).filter(k=>k.token&&is(k,'Creature'));if(!tk.length)return done();pickOwn(i,'Populate: choose a creature token.',tk.map(k=>k.id),t=>{const n=tokenCopy(i,t);if(n)blitz(n,i);n.att=true;n.tapped=true;G.attackers.push(n.id);done()},false)}}],
  abilities:[crewAbility(4)]});

/* 426 · BLOOD PETCO */
S('Blood Pet_',{abilities:[{mana:true,label:'Sacrifice: Add {B}',cost:{sac:true},opts:['B']}]});
S('BLOOD PETCO',{triggers:[{on:'step',cond:(c,d)=>d.step==='upkeep'&&d.active===c.ctrl,text:'lose 1 life, create a Blood Pet',resolve(x,done){lifeChange(x.ctrl,-1);createToken(x.ctrl,'Blood Pet_');done()}}]});

/* 427 · Llanowar Bodybuilder */
S('Llanowar Bodybuilder',{ctrMana:true,grantMana(s,c){if(c.ctrl!==s.ctrl||!ctrAvail(c))return;return[{tap:false,opts:['G'],after(k){ctrUse(k)}}]},
  abilities:[{label:'{T}: +1/+1 counter on this creature',cost:{tap:true},ai:(c,i)=>!c.cnt['+1/+1'],resolve(x,done){addCounter(x.card,'+1/+1');done()}}]});

/* 428 · Koble Hierarch */
S('Koble Hierarch',{charMod(s,c,ch){if(s===c)ch.cols=['R']},abilities:[{mana:true,label:'{T}: Add {R} (if you control a Mountain)',cost:{tap:true},opts:['R'],can:(c,i)=>G.p[i].bf.some(id=>chars(C(id)).sub.includes('Mountain'))}],
  triggers:[{on:'attacks',cond:(c,d)=>d.card.id!==c.id&&C(d.card.id)?.ctrl===c.ctrl&&G.attackers.length===1,text:'+1/+1 for the lone attacker',resolve(x,done){const a=C(x.data.card.id);if(a)a.mods.push({k:'pt',v:[1,1],eot:true});done()}}]});

/* 429 · Trip Advisor // Tragic Slip */
S('Trip Advisor // Tragic Slip',{triggers:[{on:'etb',cond:(c,d)=>{const e=C(d.card.id);return e.ctrl===c.ctrl&&is(e,'Land')&&!G.p[c.ctrl].bf.some(id=>id!==e.id&&is(C(id),'Land')&&chars(C(id)).name===chars(e).name)},text:'becomes prepared',resolve(x,done){if(x.card.zone==='bf'&&!x.card.prepared){x.card.prepared=1;log(`${cname(x.card)} becomes prepared.`)}done()}}],
  prep:{targets:[slipSpec],aiCounter:()=>false,ai:(c,i)=>ownCreatures(1-i).length>0,resolve(x,done){const t=tg(x);if(t){const n=G.diedTurn===G.turn?13:1;t.mods.push({k:'pt',v:[-n,-n],eot:true});log(`${cname(t)} gets -${n}/-${n}.`)}done()}}});

/* 430 · Horse I'd Trade My Kingdom For */
const HORSE="Horse I'd Trade My Kingdom For";
S(HORSE,{modes:c=>Array.from({length:6},(_,n)=>({key:'h'+n,label:n?`Cast, offering ${n} land${n>1?'s':''} {${5-n}}{G}{G}`:'Cast {5}{G}{G}',name:HORSE,cost:`{${5-n}}{G}{G}`,perm:true,instant:true,can:(cc,i)=>G.p[i].bf.filter(id=>is(C(id),'Land')).length>=n,
  extraCost(cc,i,cb){if(!n)return cb(true);const l=G.p[i].bf.filter(id=>is(C(id),'Land'));chooseCards(i,`Domain offering: sacrifice ${n} lands.`,l,n,n,()=>l.slice(0,n),ids=>{ids.forEach(id=>sacrifice(C(id)));cb(true)})}})),
  charMod(s,c,ch){if(c.ctrl===s.ctrl&&ch.p!=null){const d=domainOf(s.ctrl),pc=(c.cnt['+1/+1']||0)-(c.cnt['-1/-1']||0);ch.p=d+pc;ch.tg=d+pc}},
  ward:{custom(t,item,next){const p=item.ctrl,l=G.p[p].bf.filter(id=>is(C(id),'Land'));if(l.length<4){log('Ward: they can’t sacrifice four lands.');return counter(item.sid,'ward')}
    yesno(p,'Ward: sacrifice four lands, or your spell is countered?',false,y=>{if(!y)return counter(item.sid,'ward');chooseCards(p,'Sacrifice four lands.',l,4,4,()=>l.slice(0,4),ids=>{ids.forEach(id=>sacrifice(C(id)));next()})})}},
  triggers:[{on:'attacks',self:true,text:'return a land card from your graveyard',resolve(x,done){const g=G.p[x.ctrl].gy.filter(id=>is(C(id),'Land'));pickOwn(x.ctrl,'Return a land card to the battlefield.',g,t=>{if(t)enterBf(t,x.ctrl);done()},false)}}],
  note:'Domain offering reduces the generic cost by {1} per land sacrificed.'});

/* 431 · Dimir Secret Hideout */
S('Dimir Secret Hideout',{findInstead:(c,f,lib)=>lib.some(id=>{const k=C(id);return k!==c&&f(k)&&(is(k,'Land')||chars(k).sub.some(t=>LANDCOL[t]))}),abilities:[{mana:true,label:'{T}: Add {U} or {B}',cost:{tap:true},opts:['U','B']}]});

/* 432 · Ramunap Hoarder */
S('Ramunap Hoarder',{playLandsPublic:true,playLandsFromBf:true});

/* 433 · Underling of the Hauntwoods */
registerDef('Somewhere_',{...CUBE.cards['Somewhere'],t:'Land',o:'As Somewhere enters, choose a basic land type. It is that type.'});
S('Somewhere_',{asEnters(c,i,go){chooseMode(i,'Somewhere: choose a basic land type.',BASICS.map(b=>b[0]),Math.random()*6|0,k=>{c.someType=BASICS[k][0];go()})},
  charMod(s,c,ch){if(s===c&&c.someType&&!ch.sub.includes(c.someType))ch.sub.push(c.someType)}});
S('Underling of the Hauntwoods',{modes:c=>[{key:'main',label:'Cast {1}{G}',name:'Underling of the Hauntwoods',cost:'{1}{G}',perm:true,extraCost(cc,i,cb){cc.impending=false;cb(true)}},{key:'imp',label:'Impending 1 — {G}',name:'Underling of the Hauntwoods',cost:'{G}',perm:true,extraCost(cc,i,cb){cc.impending=true;cb(true)}}],
  onEnter(c){if(c.impending){c.impending=false;c.cnt.time=1}},
  charMod(s,c,ch){if(s===c&&(c.cnt.time||0)>0)ch.types=ch.types.filter(t=>t!=='Creature')},
  triggers:[{on:'etb',self:true,text:'conjure Somewhere into your hand',resolve(x,done){const k=mkCard('Somewhere_',x.ctrl,'hand');G.p[x.ctrl].hand.push(k.id);log(`${PN(x.ctrl)} conjures Somewhere.`);done()}},
    {on:'step',cond:(c,d)=>d.step==='end'&&d.active===c.ctrl&&(c.cnt.time||0)>0,text:'remove a time counter',resolve(x,done){addCounter(x.card,'time',-1);done()}}]});

/* 434 · Purple Piker */
S('Purple Piker',{onEnter(c){c.tapped=true},
  charMod(s,c,ch){if(s===c&&!c.att){ch.kw.add('shroud')}},
  restrict(s,kind,ctx){if(kind==='block'&&ctx.card===s)return false;if(kind==='attack'&&ctx.card===s)return false},
  phasesOut:true,
  triggers:[{on:'attacks',cond:(c,d)=>d.card.id!==c.id&&!c.att,text:'phases in tapped and attacking',resolve(x,done){const c=x.card;if(c.zone!=='bf'||c.att)return done();const def=G.active===c.ctrl?1-c.ctrl:G.active;
    const ts=[{t:'player',p:def},...G.p[def].bf.map(C).filter(k=>is(k,'Planeswalker')||is(k,'Battle')).map(k=>({t:'card',id:k.id}))];
    chooseMode(c.ctrl,'Purple Piker phases in. Where is it attacking?',ts.map(o=>o.t==='player'?PN(o.p):chars(C(o.id)).name),0,k=>{c.tapped=true;c.att=true;c.atkTarget=ts[k];G.attackers.push(c.id);log(`${cname(c)} phases in, attacking.`);done()})}}]});

/* 435 · Eate~~n~~ */
S('Eate~~n~~',{modes:c=>[{key:'a',label:'Target creature’s rules text becomes flavor text {1}{W}',name:'Eaten',cost:'{1}{W}',instant:true,targets:[{...T.creature,ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(t){t.illegible=true;log(`${cname(t)}'s rules text is now flavor text.`)}done()}},
  {key:'b',label:'Target spell’s controller eats it unless they pay {2}',name:'Eaten',cost:'{1}{W}',instant:true,targets:[groundSpec],aiCounter:(c,i)=>oppSpellOnStack(i),resolve(x,done){const s=stackItem(x.targets[0].sid);if(!s)return done();const k=parseCost('{2}');
    const eat=()=>{G.stack.splice(G.stack.indexOf(s),1);if(!s.copy)move(C(s.src),'gy');lifeChange(s.ctrl,3);log(`${PN(s.ctrl)} eats ${esc(s.name)}.`);done()};if(!canPay(s.ctrl,k))return eat();yesno(s.ctrl,`Pay {2} or eat ${s.name}?`,true,y=>{if(y&&pay(s.ctrl,k))return done();eat()})}}]});


/* ===== 436–460 ===== */
/* 436 · Zimone, Your Math Tutor */
S('Zimone, Your Math Tutor',{gameStart(c,done){if(c.zone==='sb'){const deck=Object.values(G.cards).filter(k=>k.owner===c.owner&&(k.zone==='lib'||k.zone==='hand'));if(deck.every(k=>is(k,'Land')||isPrime(mvOf(k)))){c.companion=true;log(`${PN(c.owner)} has Zimone as a companion.`)}}done()},costMod(s,i,c,k){if(c.zone==='bf')return k;const tot=k.g+k.c.length+k.h.length;if(isPrime(tot))return k;let n=tot+1;while(!isPrime(n))n++;return{...k,g:k.g+(n-tot)}},
});

/* 437 · Phyrexian Confidant */
S('Phyrexian Confidant',{triggers:[{on:'step',cond:(c,d)=>d.step==='upkeep'&&d.active===c.ctrl,text:'reveal, draw, lose 1 life',resolve(x,done){draw(x.ctrl,1);lifeChange(x.ctrl,-1);done()}}],note:'It has no power or toughness.'});

/* 438 · Courier Out Of Space */
S('Courier Out Of Space',{resolve(x,done){const i=x.ctrl,o=1-i;const Z=[['Your library',i,'lib'],["Opponent's library",o,'lib'],['Your graveyard',i,'gy'],["Opponent's graveyard",o,'gy'],['Your exile',i,'ex'],["Opponent's exile",o,'ex'],["Opponent's hand",o,'hand'],['Your sideboard',i,'sb'],["Opponent's sideboard",o,'sb']].filter(z=>G.p[z[1]][z[2]].length);
  if(!Z.length)return done();chooseMode(i,'Search which zone?',Z.map(z=>z[0]),0,k=>{const [,p,zn]=Z[k];const ids=[...G.p[p][zn]];chooseCards(i,'Choose a card to put into your hand.',ids,1,1,()=>[ids.map(C).sort((a,b)=>mvOf(b)-mvOf(a))[0].id],r=>{const c=C(r[0]);
    const a=G.p[p][zn];a.splice(a.indexOf(c.id),1);c.owner=i;c.zone='hand';G.p[i].hand.push(c.id);log(`${PN(i)} takes ${zn==='hand'||zn==='lib'?'a card':cname(c)}.`);if(zn==='lib')shuffle(G.p[p].lib);if(zn==='hand')draw(p,1);done()})})}});

/* 439 · Still Life */
S('Still Life <HC>',{triggers:[{on:'etb',self:true,text:'you may have it enter as a copy of another creature',resolve(x,done){const c=x.card,o=perms().filter(k=>k!==c&&is(k,'Creature'));if(!o.length)return done();
  chooseCards(x.ctrl,'Still Life: copy which creature (or none)?',o.map(k=>k.id),0,1,()=>[o.sort((a,b)=>botValue(b)-botValue(a))[0].id],ids=>{if(!ids.length)return done();const t=C(ids[0]);
    c.became=t.became||t.name;c.face=t.face||0;c.base=t.base?{...t.base}:null;c.mods=t.mods.filter(m=>!m.eot).map(m=>({...m}));c.cnt={...t.cnt};c.stillOf=t.id;log(`${cname(c)} becomes an exact copy of ${cname(t)}.`);done()})}}]});

/* 440 · *Formidable* — Speaker */
S('*Formidable* — Speaker',{triggers:[{on:'attacks',cond:(c,d)=>C(d.card.id)?.ctrl===c.ctrl&&c.formTurn!==G.turn+':'+G.step,text:'attackers have total power 8 or greater',resolve(x,done){const c=x.card;c.formTurn=G.turn+':'+G.step;
  const at=G.attackers.map(C).filter(k=>k&&k.zone==='bf');const tot=at.reduce((s,k)=>s+Math.max(0,chars(k).p),0);if(tot>=8||!at.length)return done();const need=8-tot;
  const step=k=>{if(k>=need)return done();pickOwn(x.ctrl,`Distribute +1/+0 (${need-k} left).`,at.map(a=>a.id),t=>{if(t)t.mods.push({k:'pt',v:[1,0],eot:true});step(k+1)},false)};step(0)}}]});

/* 441 · Azorius Bouncy Castle */
S('Azorius Bouncy Castle',{onEnter(c){c.tapped=true},abilities:[{mana:true,label:'{T}: Add {W}{U}',cost:{tap:true},opts:['W'],produce(c,i){addMana(i,'W');addMana(i,'U')},produceLabel:'{W}{U}'}],
  triggers:[{on:'etb',self:true,text:'return a permanent you control to its owner’s hand',resolve(x,done){const o=G.p[x.ctrl].bf;pickOwn(x.ctrl,'Return a permanent you control to hand.',[...o],t=>{if(t)bounce(t);done()})}}]});

/* 442 · No Hierarch */
const exalted={on:'attacks',cond:(c,d)=>C(d.card.id)?.ctrl===c.ctrl&&G.attackers.length===1,text:'exalted',resolve(x,done){const a=C(x.data.card.id);if(a)a.mods.push({k:'pt',v:[1,1],eot:true});done()}};
S('No Hierarch',{onEnter(c){c.tapped=true},triggers:[exalted]});

/* 443 · Time Marathon */
const extraBeginning=i=>{for(const id of G.p[i].bf){const c=C(id);if(!sc(c).noUntap&&!c.noUntap&&!c.cnt.stun)c.tapped=false}emit('untap',{pi:i});log(`${PN(i)} takes an extra beginning phase.`);emit('step',{step:'upkeep',active:i});draw(i,1)};
S('Time Marathon',saga([(x,d)=>{queuePhase('beginning');d()},(x,d)=>{queuePhase('main',{land:true});d()},(x,d)=>{queuePhase('combat');d()},(x,d)=>{queuePhase('main',{land:true});d()},(x,d)=>{queuePhase('ending');d()}]));

/* 444 · Extremely Exotic Orchard */
S('Extremely Exotic Orchard',{abilities:[{label:'{T}, Pay 3 life, Sacrifice: search target opponent’s library for a land',cost:{tap:true,life:3,sac:true},targets:[playerOppSpec],ai:true,
  resolve(x,done){const p=x.targets[0].p,l=G.p[p].lib.filter(id=>is(C(id),'Land'));chooseCards(x.ctrl,'Choose a land from their library.',l,l.length?1:0,1,()=>l.slice(0,1),ids=>{if(ids.length)enterBf(C(ids[0]),x.ctrl);shuffle(G.p[p].lib);done()})}}]});

/* 445 · Time Wok */
S('Time Wok',{onEnter(c){c.tapped=true},abilities:[{label:'{2}, {T}, Sacrifice: gain 3 life, take an extra turn',cost:{mana:'{2}',tap:true,sac:true},sorcery:true,ai:true,resolve(x,done){lifeChange(x.ctrl,3);G.extra.unshift({p:x.ctrl});log(`${PN(x.ctrl)} will take an extra turn.`);done()}}]});

/* 446 · Island and Mountain Tag Team GX */
S('Island and Mountain Tag Team GX',{onEnter(c){c.tapped=true},abilities:[{label:'Vent Steam GX — Pay 2 life: untap it (one GX per game)',cost:{life:2},can:(c,i)=>c.tapped&&!G.p[i].gxUsed,ai:false,resolve(x,done){G.p[x.ctrl].gxUsed=true;x.card.tapped=false;done()}}]});

/* 447 · Plateau_ */
CUBE.cards['Plateau_'].t='Kraj Land — Góra Równiny';delete DEFC['Plateau_'];
S('Plateau_',{abilities:[{mana:true,label:'{T}: Dodaj {W/R}',cost:{tap:true},opts:['W','R']}]});

/* 448 · Watched Wolf // Wererhino's Bite */
S("Watched Wolf // Wererhino's Bite",{entersPrepared:true,charMod(s,c,ch){if(s===c&&!c.prepared&&ch.p!=null){ch.p+=1;ch.tg+=2;ch.kw.add('trample')}},
  prep:{ai:()=>true,resolve(x,done){lifeChange(1-x.ctrl,-3);lifeChange(x.ctrl,3);done()}}});

/* 449 · Jace Rewrites 911 */
S('Jace Rewrites 911',{targets:[{...T.spell,optional:true,ai:s=>s.legal.find(o=>stackItem(o.sid).ctrl!==s.pi)}],aiCounter:(c,i)=>oppSpellOnStack(i),
  resolve(x,done){if(x.targets[0])counter(x.targets[0].sid,'Jace Rewrites 911');const i=x.ctrl,g=[...G.p[0].gy,...G.p[1].gy].filter(id=>!is(C(id),'Land')&&id!==x.card.id);if(!g.length)return done();
    chooseCards(i,'You may cast a card from a graveyard without paying its mana cost.',g,0,1,()=>[g.map(C).sort((a,b)=>mvOf(b)-mvOf(a))[0].id],ids=>{if(!ids.length)return done();const c=C(ids[0]);const a=G.p[c.owner].gy;a.splice(a.indexOf(c.id),1);c.zone='hand';G.p[i].hand.push(c.id);c.owner=i;freeCast(i,c,()=>done(),{numMod:n=>n+1})})},});

/* 450 · Flying Crow */
S('Flying Crow',{noStorm:true,note:'"Storm" here is its name for flying-but-not-really: it can be blocked normally.'});

/* 451 · Old-Timey Photographer */
S('Old-Timey Photographer',{triggers:[{on:'etb',self:true,text:'tap and stun another nontoken permanent, make a black and white copy',targets:[{desc:'another target nontoken permanent',filter:(o,x)=>o.t==='card'&&!C(o.id).token&&o.id!==x.src,ai:s=>bestOpp(s.legal,s.pi)}],
  resolve(x,done){const t=tg(x);if(!t)return done();t.tapped=true;addCounter(t,'stun');tokenCopy(x.ctrl,t,{mods:[{k:'color',v:['W','B']}]});done()}}]});

/* 452 · Steamboat Wolfie */
S('Steamboat Wolfie',{charMod(s,c,ch){if(s!==c)return;const t=new Set();for(const k of perms())if(is(k,'Land'))for(const st of chars(k).sub)if(LANDCOL[st])t.add(st);ch.p+=t.size;ch.tg+=t.size}});

/* 453 · Panda */
S('Panda',{triggers:[{on:'etb',self:true,text:'eats, shoots and leaves',targets:[{desc:'target creature or planeswalker',optional:true,filter:o=>o.t==='card'&&(is(C(o.id),'Creature')||is(C(o.id),'Planeswalker')),ai:s=>bestOpp(s.legal,s.pi)}],
  resolve(x,done){lifeChange(x.ctrl,3);const t=tg(x);if(t)destroy(t);if(x.card.zone==='bf'){log(`${cname(x.card)} leaves.`);move(x.card,'gy')}done()}}]});

/* 454 · Bongus Greenwhite */
S('Bongus Greenwhite',{selfCost(c,i,k){const n=new Set(G.p[i].bf.map(C).filter(x=>is(x,'Land')).map(x=>chars(x).name)).size;return{...k,g:Math.max(0,k.g-n)}},
  triggers:[{on:'etb',cond:(c,d)=>{const e=C(d.card.id);return e.ctrl===c.ctrl&&is(e,'Land')},text:'landfall: draw three cards',resolve(x,done){draw(x.ctrl,3);done()}}]});

/* 455 · Icetill Exploder */
S('Icetill Exploder',{extraLand:true,playLandsFromBf:true,triggers:[{on:'etb',cond:(c,d)=>{const e=C(d.card.id);return e.ctrl===c.ctrl&&is(e,'Land')},text:'landfall: sacrifice it, 2 damage to any target',targets:[anyDmgSpec(2)],resolve(x,done){const l=C(x.data.card.id);if(l&&l.zone==='bf'){sacrifice(l);dealDamage(l,x.targets[0],2)}done()}}]});

/* 456 · Mana Crypt Balanced for EDH */
S('Mana Crypt Balanced for EDH',{abilities:[{mana:true,label:'{T}: Add {C}{C}',cost:{tap:true},opts:['C'],amount:2}],
  triggers:[{on:'step',cond:(c,d)=>d.step==='upkeep'&&d.active!==c.ctrl,text:'flip a coin',resolve(x,done){if(Math.random()<.5&&!perms().some(s=>s.ctrl===x.ctrl&&sc(s).winsFlips)){log('Lost the flip.');dealDamage(x.card,{t:'player',p:x.ctrl},3)}else log('Won the flip.');done()}}]});

/* 457 · Afrade */
S('Afrade',{modes:c=>[{key:'a',label:'Target creature gets -3/-3 {1}{B}',name:'Afrade',cost:'{1}{B}',instant:true,targets:[{...T.creature,ai:s=>bestOpp(s.legal,s.pi,c=>chars(c).tg<=3)}],resolve(x,done){const t=tg(x);if(t)t.mods.push({k:'pt',v:[-3,-3],eot:true});done()}},
  {key:'b',label:'Destroy target enchantment {1}{B}',name:'Afrade',cost:'{1}{B}',instant:true,targets:[{desc:'target enchantment',filter:o=>o.t==='card'&&is(C(o.id),'Enchantment'),ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(t)destroy(t);done()}}]});

/* 458 · Self Intersect */
S('Self Intersect',{flash:true,intersect:true,targets:[{desc:'target permanent or permanent spell',filter:o=>o.t==='card'||(o.t==='stack'&&stackItem(o.sid)?.kind==='spell'&&!!stackItem(o.sid).perm),harm:false,ai:s=>bestOwn(s.legal,s.pi)||s.legal[0]}],
  triggers:[{on:'dies',self:true,text:'draw a card',resolve(x,done){draw(x.ctrl,1);done()}}]});

/* 459 · Sun Bear */
const sunSpec={desc:'target permanent card with mana value 1 or less in your graveyard',zone:'gy',optional:true,filter:(o,x)=>o.t==='card'&&C(o.id).zone==='gy'&&C(o.id).owner===x.ctrl&&mvOf(C(o.id))<=1&&!is(C(o.id),'Instant')&&!is(C(o.id),'Sorcery'),harm:false,ai:s=>s.legal[0]};
const sunRes=(x,done)=>{const t=tg(x);if(t&&t.zone==='gy')enterBf(t,x.ctrl);done()};
S('Sun Bear',{triggers:[{on:'etb',self:true,text:'return a permanent card with mana value 1 or less',targets:[sunSpec],resolve:sunRes},{on:'attacks',self:true,text:'return a permanent card with mana value 1 or less',targets:[sunSpec],resolve:sunRes}]});

/* 460 · Echo Beach */
S('Echo Beach',{onEnter(c){c.echo=true},triggers:[{on:'step',cond:(c,d)=>c.echo&&d.step==='upkeep'&&d.active===c.ctrl,text:'echo {G/U/B}',resolve(x,done){const c=x.card,k=parseCost('{G/U/B}');c.echo=false;
  if(!canPay(x.ctrl,k))return(sacrifice(c),done());yesno(x.ctrl,'Pay echo {G/U/B}?',true,y=>{if(y&&pay(x.ctrl,k))return done();sacrifice(c);done()})}}]});


/* ===== 461–485 ===== */
function cascade(i,c,done){const n=mvOf(c),lib=G.p[i].lib,rest=[];let hit=null;while(lib.length){const k=C(lib[lib.length-1]);move(k,'ex');if(!is(k,'Land')&&mvOf(k)<n){hit=k;break}rest.push(k)}
  const fin=()=>{for(const k of shuffle(rest))if(k.zone==='ex')move(k,'lib',null,false);done()};if(!hit){log('Cascade finds nothing.');return fin()}log(`Cascade reveals ${cname(hit)}.`);
  yesno(i,`Cascade: cast ${chars(hit).name} without paying its mana cost?`,true,y=>{if(!y){rest.push(hit);return fin()}const a=G.p[i].ex;a.splice(a.indexOf(hit.id),1);hit.zone='hand';G.p[i].hand.push(hit.id);freeCast(i,hit,ok=>{if(!ok&&hit.zone==='hand'){move(hit,'lib',null,false)}fin()})})}

/* 461 · ELFBALL */
S('ELFBALL <HC9>',{mana:c=>{if(c.zone!=='bf')return[];const o=new Set();for(const id of G.p[c.ctrl].bf)for(const k of colorsOfCost(face(C(id)).m))o.add(k);return o.size?[{tap:true,opts:[...o]}]:[]}});

/* 462 · Jirds of Paradise */
S('Jirds of Paradise',{abilities:[{label:'{T}: Target player adds one mana of any color (sorcery speed, ignores summoning sickness)',cost:{},sorcery:true,can:c=>!c.tapped&&c.jirdTurn!==G.turn,targets:[{...T.player,harm:false,ai:s=>({t:'player',p:s.pi})}],ai:false,
  instantEffect:undefined,resolve(x,done){const c=x.card;c.tapped=true;c.jirdTurn=G.turn;const p=x.targets[0].p;chooseMode(p,'Add one mana of any color.',COLORS.map(k=>`{${k}}`),0,k=>{addMana(p,COLORS[k]);done()})}}]});

/* 463 · Depthrite Salmon */
const gyCardSpec=(f,desc)=>({desc,zone:'gy',filter:o=>o.t==='card'&&C(o.id).zone==='gy'&&f(C(o.id)),ai:s=>s.legal.find(o=>C(o.id).owner!==s.pi)||s.legal[0]});
S('Depthrite Salmon',{abilities:[
  {label:'{T}: Exile target instant or sorcery card from a graveyard. Add {U} or {R}',cost:{tap:true},targets:[gyCardSpec(c=>is(c,'Instant')||is(c,'Sorcery'),'target instant or sorcery card in a graveyard')],ai:false,resolve(x,done){const t=tg(x);if(t)exile(t);chooseMode(x.ctrl,'Add {U} or {R}?',['{U}','{R}'],0,k=>{addMana(x.ctrl,k?'Ri':'Ui');done()})}},
  {label:'{U}, {T}: Exile target creature card from a graveyard. Loot 1',cost:{mana:'{U}',tap:true},targets:[gyCardSpec(c=>is(c,'Creature'),'target creature card in a graveyard')],ai:true,resolve(x,done){const t=tg(x);if(t)exile(t);loot(x.ctrl,1,done)}},
  {label:'{R}, {T}: Exile target land card from a graveyard. 1 damage to any target',cost:{mana:'{R}',tap:true},targets:[gyCardSpec(c=>is(c,'Land'),'target land card in a graveyard'),anyDmgSpec(1)],ai:true,resolve(x,done){const t=tg(x);if(t)exile(t);if(x.targets[1])dealDamage(x.card,x.targets[1],1);done()}}],
});

/* 464 · i think i fucked up the fetch land */
S('i think i fucked up the fetch land',{abilities:[{label:'{T}, Pay 2 life: search for a basic land card',cost:{tap:true,life:2},ai:(c,i)=>G.p[i].life>10,resolve(x,done){searchLibrary(x.ctrl,c=>BASICS.some(b=>b[0]===c.name)||chars(c).sup.includes('Basic'),'bf',()=>done())}}]});

/* 465 · Space Bar */
S('Space Bar',{abilities:[{zone:'hand',label:'Misclick — {P}, Discard: target player can’t spell until end of turn',cost:{mana:'{P}',extra(c,i,cb){discard(c,'(misclick)');cb(true)}},targets:[playerOppSpec],ai:false,resolve(x,done){G.p[x.targets[0].p].noSpellsTurn=G.turn;log(`${PN(x.targets[0].p)} can't cast spells this turn.`);done()}}]});

/* 466 · Village Lefts */
S('Village Lefts',{targets:[{desc:'target creature card in your graveyard',zone:'gy',filter:(o,x)=>o.t==='card'&&C(o.id).zone==='gy'&&C(o.id).owner===x.ctrl&&is(C(o.id),'Creature'),harm:false,ai:s=>s.legal.sort((a,b)=>mvOf(C(b.id))-mvOf(C(a.id)))[0]}],
  extraCost(c,i,cb){const h=G.p[i].hand.filter(id=>id!==c.id);if(h.length<2)return cb(false);chooseCards(i,'Discard two cards.',h,2,2,()=>botDiscard(i,2).filter(id=>id!==c.id).slice(0,2),ids=>{if(ids.length<2)return cb(false);ids.forEach(id=>discard(C(id)));cb(true)})},
  aiSkip:(c,i)=>G.p[i].hand.length<4,resolve(x,done){const t=tg(x);if(t&&t.zone==='gy')enterBf(t,x.ctrl);done()}});

/* 467 · Possibility */
S('Possibility',{modes:c=>[{key:'main',label:'Cast Possibility {1}{P}{P}',cost:'{1}{P}{P}',perm:true,extraCost(cc,i,cb){cc.evoked=false;cb(true)}},
  {key:'evoke',label:'Evoke — exile a purple card from your hand',name:'Possibility (evoked)',cost:'',perm:true,can:(cc,i)=>G.p[i].hand.some(id=>id!==cc.id&&chars(C(id)).cols.includes('P')),extraCost(cc,i,cb){const r=G.p[i].hand.filter(id=>id!==cc.id&&chars(C(id)).cols.includes('P'));pickOwn(i,'Exile a purple card from your hand.',r,x=>{if(!x)return cb(false);exile(x);cc.evoked=true;cb(true)})}}],
  triggers:[{on:'etb',self:true,text:'put a card from outside the game into your hand',resolve(x,done){const i=x.ctrl,sb=G.p[i].sb;const fin=()=>{if(x.card.evoked&&x.card.zone==='bf')sacrifice(x.card);x.card.evoked=false;done()};
      chooseCards(i,'You may put a card you own from outside the game (your sideboard) into your hand.',[...sb],0,1,()=>sb.length?[sb.map(C).sort((a,b)=>mvOf(b)-mvOf(a))[0].id]:[],ids=>{if(ids.length)move(C(ids[0]),'hand');fin()})}},
    {on:'damage',cond:(c,d)=>d.src&&d.src.id===c.id&&d.n>0,text:'scrylink',resolve(x,done){scry(x.ctrl,x.data.n,done)}}]});

/* 468 · Recall It Yourself If You're So Smart */
S("Recall It Yourself If You're So Smart",{targets:[playerOppSpec],aiSkip:()=>true,resolve(x,done){draw(x.targets[0].p,3);done()}});

/* 469 · Meditation Realm UNDER NEW MANAGEMENT */
registerDef('Jace Army',{t:'Token Creature — Jace Army',p:'0',tg:'0',c:['U'],o:''});
S('Meditation Realm UNDER NEW MANAGEMENT',{onEnter(c){if(!G.p[c.ctrl].bf.some(id=>id!==c.id&&(C(id).cnt.loyalty||0)>0))c.tapped=true},
  abilities:[{label:'{1}{U}{B}{R}, {T}: Amass Jaces 2',cost:{mana:'{1}{U}{B}{R}',tap:true},sorcery:true,ai:true,resolve(x,done){let a=G.p[x.ctrl].bf.map(C).find(c=>c.name==='Jace Army');if(!a)a=createToken(x.ctrl,'Jace Army')[0];addCounter(a,'+1/+1',2);log(`${PN(x.ctrl)} amasses Jaces 2.`);done()}}]});

/* 470 · Benedict Cumberbatch TAG TEAM */
S('Benedict Cumberbatch & Benedict Cumberbatch & Benedict Cumberbatch TAG TEAM',{triggers:[{on:'step',cond:(c,d)=>d.step==='upkeep'&&d.active===c.ctrl,text:'create a Treasure',resolve(x,done){createToken(x.ctrl,'Treasure Token_');done()}},
  {on:'draw',cond:(c,d)=>d.pi===c.ctrl,text:'gain 4 life',resolve(x,done){lifeChange(x.ctrl,4);done()}}]});

/* 471 · White Hole */
S('White Hole',{onEnter(c){c.tapped=true},triggers:[{on:'etb',self:true,text:'scryveil -1',resolve(x,done){const lib=G.p[x.ctrl].lib;if(!lib.length)return done();const b=C(lib[0]);
  chooseMode(x.ctrl,`The bottom card is ${chars(b).name}.`,['Put it on top','Put it into your graveyard','Leave it'],is(b,'Land')?1:0,k=>{if(k===0){lib.shift();lib.push(b.id)}else if(k===1)move(b,'gy');done()})}}]});

/* 472 · The Old Psychic Lady … */
S('The Old Psychic Lady with the Evil Eye Who Reads Fortunes and Knows Everything Before It Happens',{playTopAll:true,
  triggers:[{on:'step',cond:(c,d)=>d.step==='main1'&&d.active===c.ctrl,text:'she knows',resolve(x,done){for(const p of [0,1]){const l=G.p[p].lib;if(l.length)log(`The top of ${PN(p)}'s library: ${cname(C(l[l.length-1]))}.`)}done()}}],});

/* 473 · Ursa Major */
S('Ursa Major <HC9>',{charMod(s,c,ch){if(c.ctrl!==s.ctrl)return;if(!s.toggled){if(ch.p===2&&ch.tg===2){if(!ch.types.includes('Land'))ch.types.push('Land');if(!ch.sub.includes('Nebula'))ch.sub.push('Nebula')}}
    else if(ch.types.includes('Land')&&ch.sub.includes('Nebula')&&c!==s){if(!ch.types.includes('Creature')){ch.types.push('Creature');ch.p=2;ch.tg=2}}},
  abilities:[{label:'{2}{P}, {T}: Toggle',cost:{mana:'{2}{P}',tap:true},ai:false,resolve(x,done){x.card.toggled=!x.card.toggled;log(`${cname(x.card)} toggles.`);done()}}]});

/* 474 · The Honorable Judge Penis */
S('The Honorable Judge Penis',{costMod(s,i,c,k){if(c.zone==='bf')return k;return{...k,g:Math.max(0,k.g+(i===s.ctrl?-1:2))}},note:'Net: your spells cost {1} less, others cost {2} more.'});

/* 475 · Strangler-Root Geist // Strangle_ */
S('Strangler-Root Geist // Strangle_',{onEnter(c){if(c.prevZone==='gy')c.prepared=Math.max(1,c.prepared||0)},
  prep:{targets:[strangleSpec],ai:(c,i)=>ownCreatures(1-i).length>0,resolve(x,done){dealDamage(x.card,x.targets[0],3);done()}}});

/* 476 · Comet Charm GX */
const COMET=[['Two 1/1 Squirrels with haste',(x,d)=>{createToken(x.ctrl,'Squirrel Token_',2,{haste:true});d()}],
  ['Return a card with mana value 2 or less from your graveyard',(x,d)=>{const g=G.p[x.ctrl].gy.filter(id=>mvOf(C(id))<=2&&id!==x.card.id);pickOwn(x.ctrl,'Return a card to hand.',g,t=>{if(t)move(t,'hand');d()},false)}],
  ['3 damage to any target',(x,d)=>chooseTargets(x.ctrl,[anyDmgSpec(3)],{ctrl:x.ctrl,label:'Comet Charm'},t=>{if(t&&t[0])dealDamage(x.card,t[0],3);d()})]];
S('Comet Charm GX',{modes:c=>[{key:'one',label:'Cast Comet Charm {R}{W}',name:'Comet Charm',cost:'{R}{W}',instant:true,resolve(x,done){chooseMode(x.ctrl,'Choose one.',COMET.map(m=>m[0]),2,k=>COMET[k][1](x,done))}},
  {key:'gx',label:'ROLL A 6 GX {2}{R}{W} (choose two)',name:'Comet Charm GX',cost:'{2}{R}{W}',instant:true,can:(c,i)=>!G.p[i].gxUsed,extraCost(cc,i,cb){G.p[i].gxUsed=true;cb(true)},resolve(x,done){chooseMode(x.ctrl,'Choose the first mode.',COMET.map(m=>m[0]),2,a=>{const rest=COMET.map((m,k)=>k).filter(k=>k!==a);
    chooseMode(x.ctrl,'Choose the second mode.',rest.map(k=>COMET[k][0]),0,b=>COMET[a][1](x,()=>COMET[rest[b]][1](x,done)))})}}]});

/* 477 · _:urabrask_hit:adel */
S('_:urabrask_hit:adel',{playTop:true,costMod(s,i,c,k){if(c.zone!=='lib'||s.ctrl!==i||c.owner!==i)return k;const h=[...(k.h||[]).map(x=>[...x,'PH']),...k.c.map(x=>[x,'PH'])];if(k.g>0)h.push(['C','PH']);return{...k,g:0,c:[],h}},abilities:[{label:'{T}, Sacrifice ten nonland permanents: 10 damage to each opponent',cost:{tap:true,extra(c,i,cb){const n=G.p[i].bf.filter(id=>!is(C(id),'Land'));if(n.length<10)return cb(false);chooseCards(i,'Sacrifice ten nonland permanents.',n,10,10,()=>n.slice(0,10),ids=>{ids.forEach(id=>sacrifice(C(id)));cb(true)})}},
  can:(c,i)=>G.p[i].bf.filter(id=>!is(C(id),'Land')).length>=10,ai:true,resolve(x,done){dealDamage(x.card,{t:'player',p:1-x.ctrl},10);done()}}],});

/* 478 · Demonic Tooter */
registerDef('Manifested Rat',{t:'Creature — Rat',p:'2',tg:'2',o:'(Manifested. Turn it face up any time for its mana cost.)'});
S('Manifested Rat',{abilities:[{label:'Turn it face up (pay its mana cost)',cost:{},can:(c,i)=>c.owner===i&&canPay(i,parseCost(defOf(c.name).faces[0].m)),ai:false,
  instantEffect(c,i,t,done){const k=parseCost(defOf(c.name).faces[0].m);if(!pay(i,k))return done();const perm=['Artifact','Creature','Enchantment','Land','Planeswalker','Battle'].some(x=>parseType(defOf(c.name).faces[0].t).types.includes(x));
    if(perm){c.became=null;log(`${PN(i)} turns ${cname(c)} face up.`);return done()}log(`${PN(i)} unmanifests a nonpermanent; it goes on the stack.`);bounce(c);freeCast(i,c,()=>done())}}]});
S('Demonic Tooter',{triggers:[{on:'etb',self:true,text:'search for a card and manifest it',resolve(x,done){const i=x.ctrl;searchLibrary(i,()=>true,'lib',ids=>{const c=ids&&ids[0]&&C(ids[0]);if(c){c.castEnter=true;enterBf(c,i,{silent:true});c.castEnter=false;c.became='Manifested Rat';log(`${PN(i)} manifests a card (a Rat).`)}done()},{prompt:'Search for a card to manifest.'})}}]});

/* 479 · Hello, hellscube developer. */
S('Hello, hellscube developer.',{resolve(x,done){const o=1-x.ctrl;chooseMode(o,'Villainous choice for your opponent:',['Leave the Room — they destroy target artifact','Reinvent the Wheel — each player discards and draws seven'],G.p[o].hand.length<3?1:0,k=>{
  if(k===1){for(const p of [0,1]){for(const id of [...G.p[p].hand])discard(C(id));draw(p,7)}return done()}
  chooseTargets(x.ctrl,[{desc:'target artifact',filter:o=>o.t==='card'&&is(C(o.id),'Artifact'),ai:s=>bestOpp(s.legal,s.pi)}],{ctrl:x.ctrl,label:'Leave the Room'},t=>{if(t&&t[0])destroy(C(t[0].id));done()})})},
  note:'Your opponent makes the villainous choice.'});

/* 480 · Nameless City */
S('Nameless City',{onEnter(c){c.tapped=true},abilities:[{mana:true,label:'{T}: Add {G} or {U}',cost:{tap:true},opts:['G','U']}],triggers:[{on:'etb',self:true,text:'create a Map token',resolve(x,done){createToken(x.ctrl,'Map Token_');done()}}]});

/* 481 · June D. Emout */
S('June D. Emout',{charMod(s,c,ch){if(s===c){const n=goyfN();ch.p+=n;ch.tg+=n}},
  triggers:[{on:'cast',zone:'any',cond:(c,d)=>d.card.id===c.id,text:'cascade',resolve(x,done){cascade(x.ctrl,x.card,done)}},
    {on:'step',cond:(c,d)=>d.step==='upkeep'&&d.active===c.ctrl,text:'reveal the top card, lose life',resolve(x,done){const lib=G.p[x.ctrl].lib;if(!lib.length)return done();const t=C(lib[lib.length-1]);move(t,'hand');log(`${PN(x.ctrl)} reveals ${cname(t)}.`);lifeChange(x.ctrl,-mvOf(t));done()}}]});

/* 482 · Alpha Duel */
registerDef('Badlands_',{...CUBE.cards['Badlands_'],t:'Land — Swamp Mountain',o:'({T}: Add {B} or {R}.)'});
S('Alpha Duel',{targets:[{...T.creature,ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(!t)return done();const i=x.ctrl;dealDamage(x.card,{t:'card',id:t.id},Math.max(0,G.p[i].life));dealDamage(t,{t:'player',p:i},Math.max(0,chars(t).p||0));done()},
  abilities:[{zone:'hand',label:'Misread — Pay 1 life, Discard: conjure a Badlands into your hand',cost:{life:1,extra(c,i,cb){discard(c,'(misread)');cb(true)}},ai:(c,i)=>G.p[i].hand.filter(id=>is(C(id),'Land')).length===0,resolve(x,done){const b=mkCard('Badlands_',x.ctrl,'hand');G.p[x.ctrl].hand.push(b.id);done()}}]});

/* 483 · The Under Dog */
registerDef('Over Dog_',{...CUBE.cards['Over Dog'],t:'Token Creature — Dog',p:'1',tg:'1',c:['W'],o:'Flying'});
const underdog=(c,i)=>{const o=1-i;let n=0;const cnt=(p,f)=>G.p[p].bf.filter(id=>f(C(id))).length;if(cnt(o,k=>is(k,'Land'))>cnt(i,k=>is(k,'Land')))n++;if(cnt(o,k=>is(k,'Creature'))>cnt(i,k=>is(k,'Creature')))n++;if(G.p[o].life>G.p[i].life)n++;if(G.p[o].hand.length>G.p[i].hand.length)n++;return n>=3};
S('The Under Dog',{modes:c=>[{key:'main',label:'Cast The Under Dog {2}{W}{W}',cost:'{2}{W}{W}',perm:true},{key:'alt',label:'Behold a Plains instead (you’re the underdog)',name:'The Under Dog',cost:'',perm:true,can:(cc,i)=>underdog(cc,i)&&[...G.p[i].bf,...G.p[i].hand].some(id=>chars(C(id)).sub.includes('Plains'))}],
  triggers:[{on:'attacks',self:true,text:'create two Over Dogs tapped and attacking',resolve(x,done){for(const t of createToken(x.ctrl,'Over Dog_',2,{tapped:true})){t.att=true;G.attackers.push(t.id)}done()}}]});

/* 484 · Enshittification */
S('Enshittification',{flash:true,costMod(s,i,c,k){if(c.zone==='bf'||(G.p[i].spells||0)>0)return k;return{...k,h:[...k.h,['1','PH']]}},abCostMod(s,i,c,a,k){if((G.p[i].abilitiesN||0)>0)return k;return{...k,h:[...k.h,['1','PH']]}},
  triggers:[{on:'draw',cond:(c,d)=>G.p[d.pi].drawn===1,text:'the first draw costs {C/P}',resolve(x,done){const p=x.data.pi,k=parseCost('{1}');if(canPay(p,k))return yesno(p,'Enshittification: pay {1}, or 2 life, for your first draw?',G.p[p].life<8,y=>{if(y&&pay(p,k))return done();lifeChange(p,-2);done()});lifeChange(p,-2);done()}}],});

/* 485 · Citadel */
S('Citadel',{onEnter(c){c.tapped=true;c.enteredTurn=G.turn},abilities:[{label:'Exhaust — Pay 1 life: Mill a card',cost:{life:1,extra:exhaust},can:c=>!c.exhausted,ai:false,resolve(x,done){const l=G.p[x.ctrl].lib;if(l.length)move(C(l[l.length-1]),'gy');done()}}],
  triggers:[{on:'etb',self:true,text:'look at the top card',resolve(x,done){const l=G.p[x.ctrl].lib;if(l.length&&!G.p[x.ctrl].bot)logP(x.ctrl,`Top of your library: ${cname(C(l[l.length-1]))}.`);done()}}]});


/* ===== 486–510 ===== */
/* 486 · Robert Frost // Fire // Ice */
S('Robert Frost // Fire // Ice',{oneFace:true,entersPrepared:true,
  modes:c=>[{key:'main',label:'Cast Robert Frost {W}',name:'Robert Frost',cost:'{W}',perm:true},
    {key:'fire',label:'Cast Fire {1}{R} (adventure)',name:'Fire',cost:'{1}{R}',instant:true,exileAfter:true,can:c=>c.zone==='hand',targets:[anyDmgSpec(2),{...anyDmgSpec(1),optional:true}],
      resolve(x,done){const [a,b]=x.targets;if(a&&b&&objKey(a)!==objKey(b)){dealDamage(x.card,a,1);dealDamage(x.card,b,1)}else if(a)dealDamage(x.card,a,2);x.card.castFromEx=true;log(`${cname(x.card)} goes on an adventure.`);done()}}].filter(m=>c.zone!=='ex'||m.key==='main'),
  prep:{cost:'{1}{U}',targets:[{...T.perm,ai:s=>bestOpp(s.legal,s.pi)}],ai:(c,i)=>G.active!==i,resolve(x,done){const t=tg(x);if(t)t.tapped=true;draw(x.ctrl,1);done()}},
  note:'Fire’s 2 damage: one target takes 2, or two targets take 1 each.'});

/* 487 · Attention All ScuBers … */
const SCUB=CUBE.list.find(n=>n.startsWith('Attention All ScuBers'));
S(SCUB,{onEnter(c){c.shackles=4;log(`${cname(c)} enters with 4 Dead Weights attached.`)},charMod(s,c,ch){if(s===c&&ch.p!=null){const n=c.shackles||0;ch.p-=2*n;ch.tg-=2*n}},
  triggers:['attacks','blocks'].map(ev=>({on:ev,self:true,text:'destroy a shackle',resolve(x,done){const c=x.card;if((c.shackles||0)>0){c.shackles--;log(`A shackle breaks (${c.shackles} left).`)}done()}})),
  abilities:[{zone:'gy',label:'Escape — {2}{B}{B}{B}, exile four other cards from your graveyard',cost:{mana:'{2}{B}{B}{B}',extra(c,i,cb){const o=G.p[i].gy.filter(id=>id!==c.id);if(o.length<4)return cb(false);chooseCards(i,'Exile four other cards.',o,4,4,()=>o.slice(0,4),ids=>{ids.forEach(id=>exile(C(id)));cb(true)})}},
    sorcery:true,can:(c,i)=>G.p[i].gy.length>=5,ai:true,resolve(x,done){if(x.card.zone==='gy'){x.card.castEnter=true;enterBf(x.card,x.ctrl,{why:'(escaped)'});x.card.castEnter=false}done()}}],
  note:'The 4 Dead Weights are -2/-2 shackles; any shackle breaking removes one.'});

/* 488 · Zombrarian */
S('Zombrarian',{triggers:[{on:'step',cond:(c,d)=>d.step==='boc'&&d.active===c.ctrl,text:'draw from a library you haven’t drawn from',resolve(x,done){const i=x.ctrl,o=1-i;const opts=[];
  if(G.p[i].lib.length&&!(G.p[i].drawn>0))opts.push(['Your library',()=>draw(i,1)]);if(G.p[i].gy.length)opts.push(['Your graveyard (random)',()=>{const g=G.p[i].gy;const c=C(g[Math.random()*g.length|0]);move(c,'hand');log(`${PN(i)} draws ${cname(c)} from their graveyard.`)}]);
  if(G.p[o].lib.length)opts.push(["Opponent's library",()=>{const l=G.p[o].lib;const c=C(l[l.length-1]);l.pop();c.owner=i;c.zone='hand';G.p[i].hand.push(c.id);log(`${PN(i)} draws from ${PN(o)}'s library.`)}]);
  if(!opts.length)return done();chooseMode(i,'Draw a card from which library?',opts.map(q=>q[0]),opts.length>1?1:0,k=>{opts[k][1]();done()})}}],
  note:'Your graveyard counts as a library: draws from it are random.'});

/* 489 · Manuel Dexterity */
S('Manuel Dexterity',{triggers:[{on:'etb',self:true,text:'flip a nonland card twenty thousand feet up',resolve(x,done){const i=x.ctrl;const pool=[...perms().filter(c=>!is(c,'Land')&&c!==x.card).map(c=>c.id),...G.p[0].gy,...G.p[1].gy,...G.p[0].ex,...G.p[1].ex,...G.p[1-i].hand].filter(id=>!is(C(id),'Land'));
  chooseCards(i,'Choose a nonland card in any zone. It’s gone.',pool,pool.length?1:0,1,()=>{const b=pool.map(C).filter(c=>c.zone==='bf'&&c.ctrl!==i).sort((a,b)=>botValue(b)-botValue(a))[0];return b?[b.id]:pool.slice(0,1)},ids=>{if(ids.length){const c=C(ids[0]);log(`${cname(c)} is flipped twenty thousand feet into the air. It's gone.`);move(c,'gone');c.zone='gone'}done()})}}]});

/* 490 · Mother of Roons */
S('Mother of Roons',{abilities:[{label:'{2}, {T}: exile target creature you control; return it at the next end step',cost:{mana:'{2}',tap:true},targets:[{desc:'target creature you control',filter:(o,x)=>o.t==='card'&&is(C(o.id),'Creature')&&C(o.id).ctrl===x.ctrl,harm:false,ai:s=>bestOwn(s.legal,s.pi,c=>c.dmg>0)||null}],ai:false,
  resolve(x,done){const t=tg(x);if(!t)return done();exile(t);const id=t.id;delayed(x.card,x.ctrl,'Mother of Roons','step',(y,d)=>{const c=C(id);if(c.zone==='ex')enterBf(c,c.owner);d()},d=>d.step==='end');done()}}]});

/* 491 · Charlie // Bite */
S('Charlie // Bite',{entersPrepared:true,abilities:[{mana:true,label:'{T}, Sacrifice another creature: Add {G}; Charlie becomes prepared',cost:{tap:true},opts:['G'],can:(c,i)=>ownCreatures(i).some(k=>k!==c),
    pre(c,i,cb){const o=ownCreatures(i).filter(k=>k!==c).map(k=>k.id);pickOwn(i,'Sacrifice another creature.',o,x=>{if(!x)return cb(false);sacrifice(x);c.prepared=Math.max(1,c.prepared||0);cb(true)})}}],
  prep:{targets:[{desc:'target creature you control',filter:(o,x)=>o.t==='card'&&is(C(o.id),'Creature')&&C(o.id).ctrl===x.ctrl,harm:false,ai:s=>bestOwn(s.legal,s.pi)},{desc:'target creature you don’t control',filter:(o,x)=>o.t==='card'&&is(C(o.id),'Creature')&&C(o.id).ctrl!==x.ctrl,ai:s=>bestOpp(s.legal,s.pi)}],
    ai:(c,i)=>ownCreatures(1-i).length>0,resolve(x,done){const a=tg(x,0),b=tg(x,1);if(a&&b)dealDamage(a,{t:'card',id:b.id},Math.max(0,chars(a).p));done()}}});

/* 492 · Introduction to Pauper */
S('Sneaky Snacker_',{triggers:[{on:'draw',zone:'gy',cond:(c,d)=>d.pi===c.owner&&G.p[c.owner].drawn===3,text:'return it to the battlefield tapped',resolve(x,done){if(x.card.zone==='gy')enterBf(x.card,x.card.owner,{tapped:true});done()}}]});
S('Introduction to Pauper',{conspiracy:true,gameStart(c,done){if(c.zone!=='cmd')move(c,'cmd');for(const p of [0,1]){const s=mkCard('Sneaky Snacker_',p,'gy');G.p[p].gy.push(s.id)}log('Each player starts with a Sneaky Snacker in their graveyard.');done()}});

/* 493 · Elder Dragon Highlander */
S('Elder Dragon Highlander',{aiSkip:(c,i)=>ownCreatures(i).length>=ownCreatures(1-i).length,resolve(x,done){const keep=new Set();const ps=[x.ctrl,1-x.ctrl];const step=k=>{if(k>=2){for(const c of perms().filter(c=>is(c,'Creature')&&!keep.has(c.id)))destroy(c);return done()}
  const p=ps[k],ed=ownCreatures(p).filter(c=>chars(c).sub.includes('Elder')&&chars(c).sub.includes('Dragon')).map(c=>c.id);chooseCards(p,'Choose up to one Elder Dragon you control.',ed,0,1,()=>ed.slice(0,1),ids=>{ids.forEach(id=>keep.add(id));step(k+1)})};step(0)}});

/* 494 · raptor */
registerDef('raptor (token)',{...CUBE.cards['raptor'],m:'',img:CUBE.cards['raptor_']?.img,t:'Token Creature — Dinosaur'});
const raptorS={triggers:[{on:'damage',cond:(c,d)=>d.src&&d.src.id===c.id&&d.n>0,text:'rage: create a raptor',resolve(x,done){createToken(x.ctrl,'raptor (token)');done()}}]};
S('raptor',raptorS);S('raptor (token)',raptorS);

/* 495 · Moxidize */
const moxSpec={desc:'target artifact or enchantment',filter:o=>o.t==='card'&&(is(C(o.id),'Artifact')||is(C(o.id),'Enchantment')),ai:s=>bestOpp(s.legal,s.pi)};
const moxRes=(x,done)=>{const t=tg(x);if(t)destroy(t);draw(x.ctrl,1);done()};
S('Moxidize',{modes:c=>[{key:'main',label:'Cast Moxidize {2}{G}',cost:'{2}{G}',instant:true,targets:[moxSpec],resolve:moxRes},
  {key:'gift',label:'Gift an Alpha Mox instead (you control a Forest)',name:'Moxidize',cost:'',instant:true,targets:[moxSpec],resolve:moxRes,can:(cc,i)=>G.p[i].bf.some(id=>chars(C(id)).sub.includes('Forest')),
    extraCost(cc,i,cb){const p=1-i;chooseMode(p,'Gift: choose an Alpha Mox token.',MOXEN.map(m=>m[0]),0,k=>{createToken(p,MOXEN[k][0]);cb(true)})}}]});

/* 496 · Wheel of the Bus */
const busRes=(x,done)=>{for(const p of [0,1]){for(const id of [...G.p[p].hand])discard(C(id));draw(p,7)}done()};
S('Wheel of the Bus',{modes:c=>{const m=[{key:'main',label:'Cast Wheel of the Bus {2}{U}',cost:'{2}{U}',resolve:busRes,aiSkip:(cc,i)=>G.p[i].hand.length>3}];
  const pw=G&&G.p&&c.zone==='gy'?[...new Set(ownCreatures(c.owner).filter(k=>!k.tapped).map(k=>Math.min(5,Math.max(0,chars(k).p))))]:[1,2,3,4,5];
  m.push({key:'h',label:'Harmonize {5}{U}',name:'Wheel of the Bus',cost:'{5}{U}',fromGy:true,exileAfter:true,resolve:busRes,aiSkip:(cc,i)=>G.p[i].hand.length>3});
  for(const p of pw)if(p>0)m.push({key:'h'+p,label:`Harmonize, tapping a creature with power ${p} {${5-p}}{U}`,name:'Wheel of the Bus',cost:`{${5-p}}{U}`,fromGy:true,exileAfter:true,resolve:busRes,aiSkip:(cc,i)=>G.p[i].hand.length>3,
    extraCost(cc,i,cb){const t=ownCreatures(i).find(k=>!k.tapped&&Math.min(5,chars(k).p)===p);if(!t)return cb(false);t.tapped=true;cb(true)}});return m}});

/* 497 · Elvish Rhystic */
S('Elvish Rhystic',{abilities:[{mana:true,label:'{T}: Add {U}',cost:{tap:true},opts:['U']},{label:'{T}: Draw a card unless a player pays {1}',cost:{tap:true},ai:true,resolve(x,done){const p=1-x.ctrl,k=parseCost('{1}');
  if(canPay(p,k))return yesno(p,'Pay {1} so they don’t draw?',false,y=>{if(y&&pay(p,k))return done();draw(x.ctrl,1);done()});draw(x.ctrl,1);done()}}]});

/* 498 · Mox Explore */
S('Mox Explore',{abilities:[{label:'{T}: Add an Explore to the stack, then sacrifice this',cost:{tap:true,sac:true},sorcery:false,ai:(c,i)=>sorcerySpeed(i),resolve(x,done){G.extraLands=(G.extraLands||0)+(G.active===x.ctrl?1:0);draw(x.ctrl,1);log('Explore resolves.');done()}}]});

/* 499 · Ducky */
registerDef('Ducky Offspring_',{...CUBE.cards['Ducky Offspring'],m:'{1}{W}',t:'Token Creature — Duck',p:'1',tg:'1',c:['W']});
S('Ducky',{modes:c=>[0,1,2,3].map(n=>({key:'o'+n,label:n?`Cast with offspring ×${n} {${1+n}}{W}`:'Cast Ducky {1}{W}',name:'Ducky',cost:`{${1+n}}{W}`,perm:true,extraCost(cc,i,cb){cc.off=n;cb(true)}})),
  triggers:[{on:'etb',self:true,cond:c=>c.off>0,text:'offspring',resolve(x,done){createToken(x.ctrl,'Ducky Offspring_',x.card.off);x.card.off=0;done()}}],ducksTogether:true});

/* 500 · Physical Frog */
S('Physical Frog',{triggers:[{on:'combatDamagePlayer',cond:(c,d)=>d.card.id===c.id,text:'+1/+1 counter',resolve(x,done){addCounter(x.card,'+1/+1');done()}},{on:'damage',cond:(c,d)=>d.combat&&d.src&&d.src.id===c.id&&d.target.t==='card'&&C(d.target.id)&&is(C(d.target.id),'Planeswalker'),text:'+1/+1 counter',resolve(x,done){addCounter(x.card,'+1/+1');done()}}],
  abilities:[{label:'Discard a card: +1/+1 counter',cost:{extra(c,i,cb){const h=G.p[i].hand;if(!h.length)return cb(false);chooseCards(i,'Discard a card.',[...h],1,1,()=>botDiscard(i,1),ids=>{discard(C(ids[0]));cb(true)})}},can:(c,i)=>G.p[i].hand.length>0,ai:(c,i)=>G.p[i].hand.length>5,resolve(x,done){addCounter(x.card,'+1/+1');done()}},
    {label:'Exile three cards from your graveyard: +1/+1 counter',cost:{extra(c,i,cb){const g=G.p[i].gy;if(g.length<3)return cb(false);chooseCards(i,'Exile three cards from your graveyard.',[...g],3,3,()=>g.slice(0,3),ids=>{ids.forEach(id=>exile(C(id)));cb(true)})}},can:(c,i)=>G.p[i].gy.length>=3,ai:true,resolve(x,done){addCounter(x.card,'+1/+1');done()}}]});

/* 501 · Stealing Candy from a Baby */
S('Stealing Candy from a Baby',{oneFace:true,onEnter(c){if(c.face!==1)c.cnt.defense=1},attackersUnblockable:true,
  defeated(c,own,done){castTransformed(own,c,()=>done())},
  mana:c=>c.zone==='bf'&&c.face===1?[{tap:true,opts:['Pink']}]:[],
  abilities:[{label:'{2}, {T}, Sacrifice Candy: You gain 3 life',cost:{mana:'{2}',tap:true,sac:true},can:c=>c.face===1,ai:(c,i)=>G.p[i].life<8,resolve(x,done){lifeChange(x.ctrl,3);done()}}]});

/* 502 · Moon // Dark Side of the Moon */
S('Moon',{oneFace:true,abilities:[{mana:true,label:'{T}: Add {C}',cost:{tap:true},opts:['C'],can:c=>c.face!==1},
  {label:'Imprison — {4}: transform, then exile target nonland permanent until this leaves',cost:{mana:'{4}'},can:c=>c.face!==1,targets:[{...T.nonland,ai:s=>bestOpp(s.legal,s.pi)}],ai:true,
    resolve(x,done){const c=x.card,t=tg(x);if(c.zone!=='bf')return done();c.face=1;log(`${cname(c)} transforms.`);if(t){exile(t);(c.held=c.held||[]).push(t.id)}done()}}],
  triggers:[{on:'ltb',self:true,text:'the imprisoned permanent returns',resolve(x,done){for(const id of x.card.held||[]){const t=C(id);if(t.zone==='ex')enterBf(t,t.owner)}x.card.held=[];done()}}]});

/* 503 · Free Cow */
S('Free Cow',{triggers:[{on:'etb',self:true,text:'add {Milk}',resolve(x,done){milk(x.ctrl,1,done)}}]});

/* 504 · Your Little Brother */
S('Your Little Brother',{triggers:[{on:'attacks',cond:(c,d)=>C(d.card.id)?.ctrl===c.ctrl&&c.supTurn!==G.turn+':'+G.step,text:'support the attackers',resolve(x,done){x.card.supTurn=G.turn+':'+G.step;for(const id of G.attackers){const a=C(id);if(a&&a.zone==='bf')addCounter(a,'+1/+1')}log('Good job!');done()}}]});

/* 505 · Wild Nacatl Conservation Area */
S('Wild Nacatl_',{charMod(s,c,ch){if(s!==c)return;const mine=G.p[c.ctrl].bf.map(C);if(mine.some(k=>chars(k).sub.includes('Mountain'))){ch.p++;ch.tg++}if(mine.some(k=>chars(k).sub.includes('Plains'))){ch.p++;ch.tg++}}});
S('Wild Nacatl Conservation Area',{onEnter(c){c.tapped=true},abilities:[{label:'{R}{G}{W}, {T}, Sacrifice: a Wild Nacatl tapped and attacking (declare attackers step)',cost:{mana:'{R}{G}{W}',tap:true,sac:true},can:(c,i)=>G.active===i&&['attack','block'].includes(STEPS[G.step]?.id),ai:true,
  resolve(x,done){const t=createToken(x.ctrl,'Wild Nacatl_',1,{tapped:true})[0];t.att=true;G.attackers.push(t.id);done()}}]});

/* 506 · Kozilek’ seal */
S('Kozilek’ seal',{charMod(s,c,ch){if(s===c)ch.cols=[]},
  triggers:[{on:'cast',zone:'any',cond:(c,d)=>d.card.id===c.id,text:'draw three cards',resolve(x,done){draw(x.ctrl,3);done()}}],
  abilities:[{label:'Discard a card with mana value X: counter target spell with mana value X',cost:{extra(c,i,cb,tg){const t=tg&&tg[0]&&stackItem(tg[0].sid);const n=t?mvOf(C(t.src)):-1;const h=G.p[i].hand.filter(id=>mvOf(C(id))===n);if(!h.length)return cb(false);pickOwn(i,`Discard a card with mana value ${n}.`,h,x=>{if(!x)return cb(false);discard(x);cb(true)})}},
    can:(c,i)=>G.stack.some(t=>t.kind==='spell'&&G.p[i].hand.some(id=>mvOf(C(id))===mvOf(C(t.src)))),targets:[{...T.spell,filter:(o,x)=>o.t==='stack'&&stackItem(o.sid)?.kind==='spell'&&G.p[x.ctrl].hand.some(id=>mvOf(C(id))===mvOf(C(stackItem(o.sid).src))),ai:s=>s.legal.find(o=>stackItem(o.sid).ctrl!==s.pi)}],aiCounter:(c,i)=>oppSpellOnStack(i),
    resolve(x,done){counter(x.targets[0].sid,'Kozilek’ seal');done()}}]});

/* 507 · Nebulibrary */
S('Nebulibrary',{onEnter(c){c.tapped=true},triggers:[{on:'etb',self:true,text:'you may put the top card into your Nebulibrary',resolve(x,done){const l=G.p[x.ctrl].lib;if(!l.length)return done();const t=C(l[l.length-1]);
  yesno(x.ctrl,`Shuffle ${chars(t).name} face down into your Nebulibrary?`,mvOf(t)>=3,y=>{if(y){move(t,'gone');(G.p[x.ctrl].neb=G.p[x.ctrl].neb||[]).push(t.id)}done()})}}],
  replaceDraw(s,i,o){if(o.drawStep||i!==s.ctrl||!(G.p[i].neb||[]).length)return false;const n=G.p[i].neb;const id=n.splice(Math.random()*n.length|0,1)[0];const c=C(id);c.zone='hand';G.p[i].hand.push(id);log(`${PN(i)} draws from their Nebulibrary.`);return true},
  note:'Draws outside your draw step come from the Nebulibrary while it has cards.'});

/* 508 · GRRR! */
S('GRRR!',{asEnters(c,i,go){yesno(i,'Have GRRR! enter tapped (it deals 1 damage to each player)?',G.p[1-i].life<G.p[i].life,y=>{c.grrr=y;go()})},onEnter(c){if(c.grrr){c.tapped=true;c.grrr=false;dealDamage(c,{t:'player',p:0},1);dealDamage(c,{t:'player',p:1},1)}}});

/* 509 · Lake */
S('Lake',{abilities:[{mana:true,label:'{T}: Add {U} or {B}',cost:{tap:true},opts:['U','B']}],triggers:[{on:'etb',cond:(c,d)=>{const e=C(d.card.id);return e.ctrl===c.ctrl&&is(e,'Enchantment')&&c.tapped},text:'eerie: untap this land',resolve(x,done){x.card.tapped=false;done()}}]});

/* 510 · Windows Vista */
S('Windows Vista',{abilities:[{label:'{T}, Pay 2 life, Sacrifice: search for a basic land; maybe surveil 2',cost:{tap:true,life:2,sac:true},ai:true,resolve(x,done){searchLibrary(x.ctrl,c=>BASICS.some(b=>b[0]===c.name)||chars(c).sup.includes('Basic'),'bf',()=>{
  const cols=new Set();for(const id of G.p[x.ctrl].bf){const c=C(id);if(is(c,'Land'))for(const m of manaAbilities(c))(m.opts||[]).forEach(k=>cols.add(k))}if(['R','G','U','W'].every(k=>cols.has(k)))return surveil(x.ctrl,2,done);done()})}}]});


/* ===== 511–535 ===== */
function spree(base,opts,extra={}){const out=[];const n=opts.length;for(let m=1;m<(1<<n);m++){const pick=opts.filter((o,k)=>m&(1<<k));
  out.push({key:'s'+m,label:`Spree: ${pick.map(o=>o.name).join(' + ')} ${base}${pick.map(o=>o.cost).join('')}`,name:extra.name,cost:base+pick.map(o=>o.cost).join(''),instant:extra.instant!==false,
    targets:pick.flatMap(o=>o.targets||[]),aiSkip:extra.aiSkip?(c,i)=>extra.aiSkip(c,i,pick):undefined,
    resolve(x,done){let ti=0;const run=k=>{if(k>=pick.length)return done();const o=pick[k];const nt=(o.targets||[]).length;const sub={...x,targets:x.targets.slice(ti,ti+nt)};ti+=nt;o.fx(sub,()=>run(k+1))};run(0)}})}return out}
function toCommand(c,tax){if(c.token){move(c,'gone');return}move(c,'cmd');c.commander=true;c.taxN=tax||0;log(`${cname(c)} is now a commander in its owner's command zone.`)}

/* 511 · Secret MURDER Sesh */
S('Secret MURDER Sesh',{targets:[{...T.creature,ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(t){log(`${cname(t)} tries to draw three cards from an empty library and loses the game.`);exile(t,'(removed from the game)')}done()}});

/* 512 · POV: WOTC Just Dropped The B&R Announcement … */
S('POV: WOTC Just Dropped The B&R Announcement In The Middle Of FNM',{targets:[playerOppSpec],resolve(x,done){const p=x.targets[0].p,h=G.p[p].hand;log(`${PN(p)} reveals their hand.`);if(!h.length)return done();
  chooseCards(x.ctrl,'Choose a card to ban.',[...h],1,1,()=>[h.map(C).sort((a,b)=>mvOf(b)-mvOf(a))[0].id],ids=>{exile(C(ids[0]),'(banned)');chooseMode(p,'Choose a basic land to replace it.',BASICS.map(b=>b[0]),0,k=>{const b=mkCard(BASICS[k][0],p,'hand');G.p[p].hand.push(b.id);done()})})}});

/* 513 · Too Late, I've Already Drawn... */
S("Too Late, I've Already Drawn...",{modes:c=>spree('{U}{U}',[
  {name:'You as the Soyjack',cost:'{2}',fx(x,d){for(const k of ownCreatures(1-x.ctrl)){k.mods.push({k:'setpt',v:[0,1],eot:true},{k:'nokwAll',eot:true});k.soy=G.turn}log('Their creatures become 0/1 Cowards.');d()}},
  {name:'Me as the Chad',cost:'{2}',fx(x,d){for(const k of ownCreatures(x.ctrl))k.mods.push({k:'setpt',v:[4,4],eot:true},{k:'kw',v:'hexproof',eot:true});d()}},
  {name:'Two cards',cost:'{1}',fx(x,d){draw(x.ctrl,2);d()}}],{name:"Too Late, I've Already Drawn...",aiSkip:(c,i,p)=>p.length!==1||p[0].name!=='Two cards'})});

/* 514 · Liliana of the Chicken Wing */
registerDef('Bird Skeleton',{t:'Token Creature — Bird Skeleton',p:'2',tg:'1',c:['W'],o:''});
const gyCount=()=>G.p[0].gy.length+G.p[1].gy.length;
S('Liliana of the Chicken Wing',{charMod(s,c,ch){if(s===c&&c.zone==='bf')c.cnt.loyalty=gyCount()},
  abilities:[{label:'+2: Create a 2/1 Bird Skeleton (mills a player 2)',sorcery:true,cost:{},can:c=>c.pwUsed!==G.turn,ai:true,resolve(x,done){const c=x.card;c.pwUsed=G.turn;chooseMode(x.ctrl,'Gained loyalty: mill which player 2?',G.p.map(p=>p.name),1-x.ctrl,k=>{const l=G.p[k].lib;for(let j=0;j<2&&l.length;j++)move(C(l[l.length-1]),'gy');createToken(x.ctrl,'Bird Skeleton');done()})}},
    {label:'-20: Put all creatures exiled by Liliana onto the battlefield',sorcery:true,cost:{},can:c=>c.pwUsed!==G.turn&&gyCount()>=20,ai:true,resolve(x,done){const c=x.card;c.pwUsed=G.turn;const all=[...G.p[0].gy,...G.p[1].gy];
      chooseCards(x.ctrl,'Lost loyalty: exile 20 cards from graveyards.',all,20,20,()=>all.map(C).sort((a,b)=>(is(b,'Creature')?1:0)-(is(a,'Creature')?1:0)).slice(0,20).map(k=>k.id),ids=>{for(const id of ids){const k=C(id);exile(k);if(is(k,'Creature'))(c.lilEx=c.lilEx||[]).push(id)}
        for(const id of c.lilEx||[]){const k=C(id);if(k.zone==='ex')enterBf(k,x.ctrl)}c.lilEx=[];done()})}}],
  note:'Her loyalty is the number of cards in all graveyards.'});

/* 515 · The Ground Upon Which the Cheese Stands */
S('The Ground Upon Which the Cheese Stands',{onEnter(c){c.tapped=true},triggers:[{on:'etb',self:true,text:'look at the top card',resolve(x,done){const i=x.ctrl,l=G.p[i].lib;if(!l.length)return done();const t=C(l[l.length-1]);
  const Z=[['graveyard','gy'],['exile','ex'],['hand','hand']].filter(z=>!G.p[i][z[1]].length);const opts=[...Z.map(z=>'Put it into your '+z[0]),'Put it into the cheese zone (it ceases to exist)','Leave it on top'];
  chooseMode(i,`Top card: ${chars(t).name}.`,opts,Z.findIndex(z=>z[1]==='hand')>=0?Z.findIndex(z=>z[1]==='hand'):opts.length-1,k=>{if(k<Z.length)move(t,Z[k][1]);else if(k===Z.length){move(t,'gone');log(`${cname(t)} goes into the cheese zone.`)}done()})}}]});

/* 516 · Optigate */
S('Clue',{abilities:[{label:'{2}, Sacrifice: Draw a card',cost:{mana:'{2}',sac:true},ai:(c,i)=>G.p[i].hand.length<3,resolve(x,done){draw(x.ctrl,1);done()}}]});
S('Optigate',{resolve(x,done){const i=x.ctrl,l=G.p[i].lib;const fin=()=>{draw(i,1);done()};if(!l.length)return fin();const t=C(l[l.length-1]);
  yesno(i,`Put ${chars(t).name} onto the battlefield face down as a Clue?`,!is(t,'Land')||G.p[i].bf.length>6,y=>{if(y){t.castEnter=true;enterBf(t,i,{silent:true});t.castEnter=false;t.became='Clue';log(`${PN(i)} puts a face-down Clue onto the battlefield.`)}fin()})}});

/* 517 · You Are A Saga */
registerDef('Memories Army',{...CUBE.cards['Memories'],t:'Token Creature — Memories Army',p:'0',tg:'0',o:''});
S('You Are A Saga',{triggers:[{on:'etb',self:true,text:'gain 1 life',resolve(x,done){lifeChange(x.ctrl,1);done()}},{on:'step',cond:(c,d)=>d.step==='main1'&&d.active===c.ctrl,text:'gain 1 life',resolve(x,done){lifeChange(x.ctrl,1);done()}},
  {on:'gainLife',cond:(c,d)=>d.pi===c.ctrl,text:'your life is your lore',resolve(x,done){const i=x.ctrl,n=x.data.n,L=G.p[i].life;const lives=Array.from({length:n},(_,k)=>L-n+1+k);
    const step=k=>{if(k>=lives.length)return done();if(lives[k]%2)return discover(i,4,()=>step(k+1));let a=G.p[i].bf.map(C).find(c=>c.name==='Memories Army');if(!a)a=createToken(i,'Memories Army')[0];addCounter(a,'+1/+1',2);log(`${PN(i)} amasses Memories 2.`);step(k+1)};step(0)}}]});

/* 518 · Once In A Lifetime */
S('Once In A Lifetime',{modes:c=>spree('{1}{W/B}',[
  {name:'This is not my beautiful house',cost:'{R}',targets:[{desc:'target land',filter:o=>o.t==='card'&&is(C(o.id),'Land'),ai:s=>bestOpp(s.legal,s.pi)}],fx(x,d){const t=tg(x);if(t)destroy(t);d()}},
  {name:'This is not my beautiful wife',cost:'{B}',targets:[{...T.creature,ai:s=>bestOpp(s.legal,s.pi)}],fx(x,d){const t=tg(x);if(t)destroy(t);d()}},
  {name:'Same as it ever was',cost:'{W}',fx(x,d){G.p[x.ctrl].lifeLock=G.turn;log(`${PN(x.ctrl)}'s life total can't change this turn.`);d()}}],{name:'Once In A Lifetime',aiSkip:(c,i,p)=>!(p.length===1&&p[0].cost==='{B}')})});

/* 519 · Sticking Your Hand In The Deep Fryer … */
S('Sticking Your Hand In The Deep Fryer to See If You Get Super Powers',{resolve(x,done){for(const p of [0,1]){for(const id of [...G.p[p].hand])discard(C(id));}G.handSeven=G.turn;log("Until end of turn, each player's hand size is seven.");checkSBA();done()}});

/* 520 · Strip Mall */
S('Strip Mall',{abilities:[{mana:true,label:'{T}: Add {C}',cost:{tap:true},opts:['C']},{label:'{T}, Sacrifice: destroy target land; both players get a Junk token',cost:{tap:true,sac:true},targets:[{desc:'target land',filter:o=>o.t==='card'&&is(C(o.id),'Land'),ai:s=>bestOpp(s.legal,s.pi)}],ai:(c,i)=>G.p[1-i].bf.filter(id=>is(C(id),'Land')).length>G.p[i].bf.filter(id=>is(C(id),'Land')).length,
  resolve(x,done){const t=tg(x);if(t){const p=t.ctrl;destroy(t);createToken(p,'Junk Token_')}createToken(x.ctrl,'Junk Token_');done()}}]});

/* 521 · Most Decrepit Old Kird // Speak with Spirits */
S('Most Decrepit Old Kird // Speak with Spirits',{oneFace:true,charMod(s,c,ch){if(s===c&&ch.p!=null&&G.p[c.ctrl].bf.some(id=>chars(C(id)).sub.includes('Forest'))){ch.p+=1;ch.tg+=2}},
  modes:c=>[{key:'main',label:'Cast Most Decrepit Old Kird {R}',name:'Most Decrepit Old Kird',cost:'{R}',perm:true},
    {key:'adv',label:'Cast Speak with Spirits {1}{G} (adventure)',name:'Speak with Spirits',cost:'{1}{G}',exileAfter:true,can:c=>c.zone==='hand',resolve(x,done){const i=x.ctrl,l=G.p[i].lib,got=[];for(let k=0;k<4&&l.length;k++){const t=C(l[l.length-1]);move(t,'gy');got.push(t.id)}
      const lands=got.filter(id=>is(C(id),'Land'));pickOwn(i,'Put a land card from among them onto the battlefield tapped.',lands,t=>{if(t)enterBf(t,i,{tapped:true});x.card.castFromEx=true;done()},false)}}].filter(m=>c.zone!=='ex'||m.key==='main')});

/* 522 · Grenzo's Dungeon */
S("Grenzo's Dungeon",{onEnter(c){c.tapped=true},triggers:SCRIPTS['White Hole'].triggers});

/* 523 · Computer Chucker */
S('Computer Chucker',{modes:c=>[{key:'main',label:'Cast Computer Chucker {2}{R}',cost:'{2}{R}',perm:true},{key:'web',label:'Web-slinging {1}{R} (return a tapped creature you control)',name:'Computer Chucker',cost:'{1}{R}',perm:true,can:(cc,i)=>ownCreatures(i).some(k=>k.tapped),
    extraCost(cc,i,cb){const t=ownCreatures(i).filter(k=>k.tapped).map(k=>k.id);pickOwn(i,'Return a tapped creature you control to hand.',t,x=>{if(!x)return cb(false);bounce(x);cb(true)})}}],
  triggers:[{on:'etb',self:true,text:'destroy up to two target artifacts',targets:[{...abAr,optional:true},{...abAr,optional:true,distinct:true}],resolve(x,done){let mine=false;for(const o of x.targets){const t=o&&C(o.id);if(t){if(t.ctrl===x.ctrl)mine=true;destroy(t)}}if(mine)draw(x.ctrl,1);done()}}]});

/* 524 · Surprise Promotion with Relocation and No Raise */
S('Surprise Promotion with Relocation and No Raise',{targets:[{...T.creature,ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(t)toCommand(t,0);draw(x.ctrl,1);done()},
  note:'A commander can be cast from the command zone for its cost plus {2} for each previous time.'});

/* 525 · Spells To Timeshares */
S('Plains Token',{triggers:[{on:'step',cond:(c,d)=>c.fading&&d.step==='upkeep'&&d.active===c.ctrl,text:'fading',resolve(x,done){const c=x.card;if((c.cnt.fade||0)>0)addCounter(c,'fade',-1);else sacrifice(c);done()}}]});
S('Spells To Timeshares',{targets:[groundSpec],aiCounter:(c,i)=>oppSpellOnStack(i),resolve(x,done){const s=stackItem(x.targets[0].sid);if(s){const c=C(s.src),n=mvOf(c);G.stack.splice(G.stack.indexOf(s),1);if(!s.copy)move(c,'hand');
  createToken(s.ctrl,'Plains Token',1,{after:t=>{t.fading=true;t.cnt.fade=n}});log(`${PN(s.ctrl)} gets a timeshare Plains with fading ${n}.`)}draw(x.ctrl,1);done()}});

/* 526 · Seal of Approval */
S('Seal of Approval',{abilities:[{label:'Sacrifice: target spell or ability resolves',cost:{sac:true},targets:[{desc:'target spell or ability',filter:o=>o.t==='stack'&&!!stackItem(o.sid),harm:false,ai:s=>s.legal.find(o=>stackItem(o.sid).ctrl===s.pi)}],ai:false,
  resolve(x,done){const s=stackItem(x.targets[0].sid);if(!s)return done();G.stack.splice(G.stack.indexOf(s),1);G.stack.push(s);log(`${esc(s.name)} is approved and resolves.`);resolveTop(done)}}]});

/* 527 · Urza, Decent Person */
registerDef('Mishra (token)',{...CUBE.cards['Mishra, Also Good'],t:'Legendary Token Creature — Human Artificer',p:'2',tg:'1',c:['W'],o:''});
S('Urza, Decent Person',{triggers:[{on:'etb',self:true,text:'you may destroy target artifact or enchantment',targets:[{...moxSpec,optional:true}],resolve(x,done){const t=tg(x);if(t&&destroy(t))createToken(x.ctrl,'Mishra (token)');done()}}]});

/* 528 · Rorschach Test */
registerDef('Mom',{t:'Token Creature — Mom',p:'2',tg:'4',o:'Menace'});registerDef('Dad',{t:'Token Creature — Dad',p:'2',tg:'4',o:'Menace'});
S('Rorschach Test',{abilities:[{label:'{2}, Sacrifice: Draw a card',cost:{mana:'{2}',sac:true},ai:(c,i)=>G.p[i].hand.length<3,resolve(x,done){draw(x.ctrl,1);done()}},
  {zone:'hand',label:'Misinterpret — {4}, Discard: create Mom and Dad; they fight',cost:{mana:'{4}',extra(c,i,cb){discard(c,'(misinterpret)');cb(true)}},sorcery:false,ai:false,resolve(x,done){const m=createToken(x.ctrl,'Mom')[0],d=createToken(x.ctrl,'Dad')[0];fight(m,d);log('Mom and Dad fight.');done()}}]});

/* 529 · Rusty Metal Pipe Spellbomb */
S('Rusty Metal Pipe Spellbomb',{abilities:[{label:'{1}, Sacrifice: Destroy target permanent',cost:{mana:'{1}',sac:true},targets:[{...T.perm,ai:s=>bestOpp(s.legal,s.pi)}],ai:true,resolve(x,done){const t=tg(x);if(t)destroy(t);done()}},
  {label:'{1}, Sacrifice: Draw a card',cost:{mana:'{1}',sac:true},ai:false,resolve(x,done){draw(x.ctrl,1);done()}}]});

/* 530 · Fear of Playing a Real Fucking Format */
S('Fear of Playing a Real Fucking Format',{triggers:[{on:'etb',self:true,text:'look at their hand; command zone a card',targets:[playerOppSpec],resolve(x,done){const p=x.targets[0].p,h=G.p[p].hand.filter(id=>!is(C(id),'Land'));log(`${PN(x.ctrl)} looks at ${PN(p)}'s hand.`);
  chooseCards(x.ctrl,'You may put a nonland card into its owner’s command zone ({2} commander tax).',h,0,1,()=>h.length?[h.map(C).sort((a,b)=>mvOf(b)-mvOf(a))[0].id]:[],ids=>{if(ids.length)toCommand(C(ids[0]),1);done()})}}]});

/* 531 · Card Trick of Kozilek */
S('Card Trick of Kozilek',{targets:[playerOppSpec],resolve(x,done){const p=x.targets[0].p,h=G.p[p].hand.filter(id=>!is(C(id),'Land'));if(!h.length)return done();
  chooseCards(x.ctrl,'Pick a card, any nonland card.',h,1,1,()=>[h[0]],ids=>{const c=C(ids[0]);move(c,'lib');shuffle(G.p[p].lib);const top=C(G.p[p].lib[G.p[p].lib.length-1]);log(`The top card is ${cname(top)}.`);
    if(top===c){log('Is this your card?');return yesno(p,`Cast ${chars(c).name} without paying its mana cost?`,true,y=>{if(!y)return done();move(c,'hand');freeCast(p,c,()=>done())})}lifeChange(x.ctrl,-2,'disappeared');done()})}});

/* 532 · The Metamorphosis */
S('The Metamorphosis',{targets:[{desc:'target nontoken creature or nontoken creature spell',filter:o=>(o.t==='card'&&is(C(o.id),'Creature')&&!C(o.id).token)||(o.t==='stack'&&stackItem(o.sid)?.kind==='spell'&&!stackItem(o.sid).copy&&parseType(defOf(C(stackItem(o.sid).src).name).faces[stackItem(o.sid).face||0].t).types.includes('Creature')),ai:s=>bestOpp(s.legal,s.pi)}],
  resolve(x,done){const o=x.targets[0];if(o&&o.t==='stack'){const it=stackItem(o.sid);if(it){it.faceDown=true;it.name='Face-down 2/2 spell';log('The creature spell turns face down.')}return done()}const t=tg(x);if(t){t.became='Face-down 2/2';log(`${PN(t.ctrl)}'s creature turns face down.`)}done()}});

/* 533 · Feel the _ain */
S('Feel the _ain',{modes:c=>spree('{U}',[
  {name:'Br',cost:'{1}{U}',targets:[playerOppSpec],fx(x,d){const p=x.targets[0].p,l=G.p[p].lib;const n=3*(1+Math.max(0,(G.spellsTurn||1)-1));for(let k=0;k<n&&l.length;k++)move(C(l[l.length-1]),'gy');log(`${PN(p)} mills ${n} (with storm).`);d()}},
  {name:'R',cost:'{U}',fx(x,d){G.rain=G.turn;log('Islands tap for an additional {U} this turn.');d()}},
  {name:'Dr',cost:'{U}{U}',targets:[groundSpec],fx(x,d){const s=stackItem(x.targets[0].sid);if(!s)return d();const n=mvOf(C(s.src)),i=x.ctrl;counter(s.sid,'Feel the _ain');delayed(x.card,i,'Feel the _ain','step',(y,dd)=>{addMana(i,'C',n);dd()},q=>q.active===i&&/main/.test(q.step));d()}}],
  {name:'Feel the _ain',aiSkip:(c,i,p)=>!(p.length===1&&p[0].name==='Dr'&&oppSpellOnStack(i))}),
  note:'Storm on Br multiplies the mill by the storm count.'});

/* 534 · Gruul Linguist */
S('Gruul Linguist',{triggers:[{on:'attacks',cond:(c,d)=>C(d.card.id)?.ctrl===c.ctrl,text:'it may fight target creature instead',targets:[{...T.creature,optional:true,ai:s=>bestOpp(s.legal,s.pi,k=>chars(k).tg<=2)||null}],
  resolve(x,done){const a=C(x.data.card.id),t=tg(x);if(!a||!t||a.zone!=='bf')return done();a.att=false;if(!hasKw(a,'vigilance'))a.tapped=false;G.attackers=G.attackers.filter(id=>id!==a.id);log(`${cname(a)} fights instead of attacking.`);fight(a,t);done()}}]});

/* 535 · Talisman of Hierarch */
S('Talisman of Hierarch',{abilities:[{mana:true,label:'{T}: Add {G}, {W} or {U} (1 damage to you)',cost:{tap:true},opts:['G','W','U'],after(c){dealDamage(c,{t:'player',p:c.ctrl},1)}}],triggers:[exalted]});


/* ===== 536–560 ===== */
/* 536 · Princess Bubblegum */
S('Princess Bubblegum',{evilDictator:true,abilities:[{label:'{T}, Pay 2 life: You gain 2 life',cost:{tap:true,extra(c,i,cb){chooseMode(i,'Pay 2 life from whose life total?',['Your own','Your opponent’s (Evil Dictator)'],1,k=>{lifeChange(k?1-i:i,-2);cb(true)})}},ai:true,resolve(x,done){lifeChange(x.ctrl,2);done()}}]});

/* 537 · Garruk, Completely in Pie */
registerDef('Beast 3/3',{...CUBE.cards['_33 Beast'],t:'Token Creature — Beast',p:'3',tg:'3',c:['G'],o:''});registerDef('Beast 4/4',{...CUBE.cards['_44 Beast'],t:'Token Creature — Beast',p:'4',tg:'4',c:['G'],o:''});
S('Garruk, Completely in Pie',{abilities:[pw(1,'Destroy target permanent; its controller creates a 3/3 Beast',(x,done)=>{const t=tg(x);if(t){const p=t.ctrl;destroy(t);createToken(p,'Beast 3/3')}done()},[{...T.perm,ai:s=>bestOpp(s.legal,s.pi,c=>!is(c,'Land'))||bestOpp(s.legal,s.pi)}]),
  pw(-3,'Draw three cards',(x,done)=>{draw(x.ctrl,3);done()}),
  pw(-6,'A 4/4 Beast for each opposing creature; each fights one',(x,done)=>{for(const c of ownCreatures(1-x.ctrl)){const b=createToken(x.ctrl,'Beast 4/4')[0];fight(b,c)}done()})]});

/* 538 · Dackula */
S('Dackula',{kws:['undying'],abilities:[pw(1,'Target player draws two, then discards two',(x,done)=>{const p=x.targets[0].p;loot(p,2,done)},[{...T.player,harm:false,ai:s=>({t:'player',p:s.pi})}]),
  pw(-2,'Gain control of target creature until end of turn; untap it; it’s a Vampire with haste',(x,done)=>{const t=tg(x);if(t){gainControl(t,x.ctrl);t.tapped=false;t.mods.push({k:'kw',v:'haste',eot:true},{k:'types',v:chars(t).types,sub:[...new Set([...chars(t).sub,'Vampire'])],eot:true});const id=t.id,o=1-x.ctrl;
    delayed(x.card,x.ctrl,'Dackula','step',(y,d)=>{const c=C(id);if(c.zone==='bf'&&c.ctrl!==c.owner){const a=G.p[c.ctrl].bf;a.splice(a.indexOf(c.id),1);c.ctrl=c.owner;G.p[c.owner].bf.push(c.id);log(`${cname(c)} returns to its owner.`)}d()},d=>d.step==='cleanup')}done()},[{...T.creature,ai:s=>bestOpp(s.legal,s.pi)}])]});

/* 539 · Aven Mind Goblin */
S('Aven Mind Goblin',{flash:true,note:'Opponents’ searches are replaced: they reveal from the top until they hit a matching card.'});
(()=>{const s0=searchLibrary;searchLibrary=function(i,filter,to,done,opts={}){if(!opts.aven&&perms().some(s=>s.name==='Aven Mind Goblin'&&s.ctrl!==i&&!s.illegible)){const lib=G.p[i].lib,rest=[];let hit=null;
  while(lib.length){const c=C(lib[lib.length-1]);if(filter(c)){hit=c;break}move(c,'rev');rest.push(c)}log(`${PN(i)} reveals cards from the top instead of searching (Aven Mind Goblin).`);
  if(hit){if(to==='bf')enterBf(hit,i,{tapped:opts.tapped});else move(hit,to)}for(const c of rest)move(c,'lib');shuffle(lib);return done(hit?[hit.id]:[])}return s0(i,filter,to,done,opts)}})();

/* 540 · Hungry Hungry Hippos */
S('Hungry Hungry Hippos',{charMod(s,c,ch){if(s===c){const n=(c.ingested||0);ch.p+=n;ch.tg+=n}},
  triggers:[{on:'combatDamagePlayer',cond:(c,d)=>d.card.id===c.id,text:'ingest',resolve(x,done){const l=G.p[x.data.player].lib;if(l.length){exile(C(l[l.length-1]),'(ingested)');x.card.ingested=(x.card.ingested||0)+1}done()}}],
  note:'Cards going to an opponent’s graveyard are exiled instead and also grow the Hippos.'});
(()=>{const m0=move;move=function(c,zone,pi,top){const hip=zone==='gy'&&!c.token&&perms().find(s=>s.name==='Hungry Hungry Hippos'&&s.ctrl!==c.owner&&!s.illegible&&s!==c);if(hip){hip.ingested=(hip.ingested||0)+1;return m0(c,'ex',pi,top)}return m0(c,zone,pi,top)}})();

/* 541 · Datmember */
S('Datmember',{targets:[{...T.creature,ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(t){t.mods.push({k:'pt',v:[-5000,-5000],eot:true});log(`${cname(t)} gets -5000/-5000.`)}done()}});

/* 542 · Heartbreak */
S('Heartbreak',{targets:[{desc:'target spell with mana value less than 3',filter:o=>o.t==='stack'&&stackItem(o.sid)?.kind==='spell'&&mvOf(C(stackItem(o.sid).src))<3,ai:s=>s.legal.find(o=>stackItem(o.sid).ctrl!==s.pi)}],aiCounter:(c,i)=>oppSpellOnStack(i),resolve(x,done){counter(x.targets[0].sid,'Heartbreak');done()}});

/* 543 · Chaos Orb (Vintage Legal) */
S('Chaos Orb (Vintage Legal)',{abilities:[{label:'{1}, {T}, {90T}, {180T}, {270T}, Sacrifice: Destroy target nonland permanent',cost:{mana:'{1}',tap:true,sac:true},targets:[{...T.nonland,ai:s=>bestOpp(s.legal,s.pi)}],ai:true,resolve(x,done){const t=tg(x);if(t)destroy(t);done()}}],note:'The extra rotation symbols are paid along with {T}.'});

/* 544 · ADDRESS ME */
const addressCanTarget=(it,c)=>{const sp=targetSpecs(it).find(Boolean);if(!sp)return false;return legalTargets(sp,{ctrl:it.ctrl,sid:it.sid}).some(o=>o.t==='card'&&o.id===c.id)};
const addressMe=(x,done)=>{const c=x.card;const its=G.stack.filter(s=>s.targets&&s.targets.filter(Boolean).length&&addressCanTarget(s,c));if(!its.length)return done();
  chooseCards(x.ctrl,'You may change the target of a spell or ability to ADDRESS ME.',its.map(s=>s.src),0,1,()=>[(its.find(s=>s.ctrl!==x.ctrl)||{}).src].filter(Boolean),ids=>{if(!ids.length)return done();const it=its.find(s=>s.src===ids[0]);it.targets=[{t:'card',id:c.id},...it.targets.slice(1)];log(`${esc(it.name)} now targets ${cname(c)}.`);done()})};
S('ADDRESS ME',{modes:c=>[{key:'main',label:'Cast ADDRESS ME {2}{R}{R}',cost:'{2}{R}{R}',perm:true,instant:true,extraCost(cc,i,cb){cc.evoked=false;cb(true)}},
  {key:'evoke',label:'Evoke — exile a red card',name:'ADDRESS ME (evoked)',cost:'',perm:true,instant:true,can:(cc,i)=>G.p[i].hand.some(id=>id!==cc.id&&chars(C(id)).cols.includes('R')),extraCost(cc,i,cb){const r=G.p[i].hand.filter(id=>id!==cc.id&&chars(C(id)).cols.includes('R'));pickOwn(i,'Exile a red card.',r,x=>{if(!x)return cb(false);exile(x);cc.evoked=true;cb(true)})}}],
  triggers:[{on:'etb',self:true,text:'change the target to ADDRESS ME',resolve(x,done){addressMe(x,()=>{if(x.card.evoked&&x.card.zone==='bf')sacrifice(x.card);x.card.evoked=false;done()})}}],
  mustTarget:(c,ctx)=>ctx.ctrl!==c.ctrl});

/* 545 · Jorcish Jirdmasters */
registerDef('Jace Birds Army',{t:'Token Creature — Jace Bird Army',p:'0',tg:'0',c:['U'],o:'Flying'});
const jirdmaster=(x,done)=>scry(x.ctrl,1,()=>{let a=G.p[x.ctrl].bf.map(C).find(c=>c.name==='Jace Birds Army');if(!a)a=createToken(x.ctrl,'Jace Birds Army')[0];addCounter(a,'+1/+1');done()});
S('Jorcish Jirdmasters',{flash:true,triggers:[{on:'etb',self:true,text:'scry 1, amass Jace Birds 1',resolve:jirdmaster},{on:'draw',cond:(c,d)=>d.pi===c.ctrl&&!(G.drawStepNow&&G.p[c.ctrl].drawn===1),text:'scry 1, amass Jace Birds 1',resolve:jirdmaster}]});

/* 546 · At the Mountains of Madness */
S('At the Mountains of Madness',{onEnter(c){c.tapped=true},triggers:[{on:'etb',self:true,text:'you may discard a card; if you do, draw a card',resolve(x,done){const i=x.ctrl,h=G.p[i].hand;if(!h.length)return done();
  chooseCards(i,'You may discard a card (then draw a card).',[...h],0,1,()=>[],ids=>{if(!ids.length)return done();discard(C(ids[0]));draw(i,1);done()})}}],
  abilities:[{zone:'hand',label:'MADNESS! {P/R}: play it right now',cost:{mana:'{P/R}'},ai:false,resolve(x,done){if(x.card.zone==='hand')enterBf(x.card,x.ctrl);done()}}],note:'Madness works from your hand at any time (it doesn’t use your land drop).'});

/* 547 · Channel the Progress Pride Flag */
S('Channel the Progress Pride Flag',{aiSkip:()=>true,resolve(x,done){const i=x.ctrl;for(const k of ['W','Pink','U','Brown','B','R','Orange','Yellow','G','U','P'])addMana(i,k);log(`${PN(i)} adds {W}{Pink}{U}{Brown}{B}{R}{Orange}{Yellow}{G}{U}{P}.`);done()}});

/* 548 · Felidar Kitten */
S('Felidar Kitten',{triggers:[{on:'etb',self:true,text:'blink another permanent you control',targets:[{desc:'another target permanent you control',optional:true,filter:(o,x)=>o.t==='card'&&C(o.id).ctrl===x.ctrl&&o.id!==x.src,harm:false,ai:s=>bestOwn(s.legal,s.pi,c=>!is(c,'Land'))||null}],resolve(x,done){const t=tg(x);if(t){const o=t.owner;exile(t);enterBf(t,o)}done()}}]});

/* 549 · Big Ass Isochron Scepter */
const imprint=(x,done)=>{const i=x.ctrl;const pool=[...G.p[i].hand,...G.p[0].gy,...G.p[1].gy].filter(id=>is(C(id),'Instant')||is(C(id),'Sorcery'));chooseCards(i,'Imprint: you may exile an instant or sorcery card.',pool,0,1,()=>pool.length?[pool.map(C).sort((a,b)=>mvOf(b)-mvOf(a))[0].id]:[],ids=>{if(ids.length){const c=C(ids[0]);exile(c,'(imprinted)');(x.card.imprinted=x.card.imprinted||[]).push(c.name)}done()})};
S('Big Ass Isochron Scepter',{triggers:[{on:'etb',self:true,text:'imprint',resolve:imprint},{on:'step',cond:(c,d)=>d.step==='upkeep'&&d.active===c.ctrl,text:'imprint',resolve:imprint}],
  abilities:[{label:'{T}: copy the imprinted cards and cast any number free',cost:{tap:true},can:c=>(c.imprinted||[]).length>0,ai:true,resolve(x,done){const i=x.ctrl,names=[...x.card.imprinted];const step=k=>{if(k>=names.length)return done();
    yesno(i,`Cast a copy of ${defOf(names[k]).faces[0].n}?`,true,y=>{if(!y)return step(k+1);const c=mkCard(names[k],i,'hand');c.token=true;G.p[i].hand.push(c.id);freeCast(i,c,ok=>{if(!ok){G.p[i].hand.splice(G.p[i].hand.indexOf(c.id),1);c.zone='gone'}step(k+1)})})};step(0)}}]});

/* 550 · Order Warp */
S('Order Warp',{targets:[{...T.perm,ai:s=>bestOpp(s.legal,s.pi,c=>c.token)||bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(!t)return done();const o=t.owner;move(t,'lib');const l=G.p[o].lib;if(!l.length)return done();const top=C(l[l.length-1]);log(`${PN(o)} reveals ${cname(top)}.`);
  if(['Artifact','Creature','Enchantment','Land','Planeswalker','Battle'].some(k=>parseType(defOf(top.name).faces[0].t).types.includes(k)))enterBf(top,o);done()}});

/* 551 · Stock Down */
S('Stock Down',{targets:[playerOppSpec],resolve(x,done){const p=x.targets[0].p,h=G.p[p].hand;const m=Math.min(5,h.length);chooseCards(p,'Choose five cards from your hand to show.',[...h],m,m,()=>h.slice(0,m),five=>{log(`${PN(x.ctrl)} looks at five cards of ${PN(p)}'s hand.`);
  const nl=five.filter(id=>!is(C(id),'Land'));const n=Math.min(2,nl.length);chooseCards(x.ctrl,'Put two nonland cards into their discard.',nl,n,n,()=>nl.map(C).sort((a,b)=>mvOf(b)-mvOf(a)).slice(0,n).map(c=>c.id),ids=>{ids.forEach(id=>discard(C(id)));done()})})}});

/* 552 · If the cards in your hand Represent … */
const SIXMTN=CUBE.list.find(n=>n.startsWith('If the cards in your hand Represent'));
S(SIXMTN,{conspiracy:true,gameStart(c,done){if(c.zone!=='cmd')move(c,'cmd');done()},abilities:[{zone:'cmd',label:'Exhaust — reveal a hand of only lands: shuffle it in and draw that many',cost:{extra:exhaust},can:(c,i)=>!c.exhausted&&G.p[i].hand.length>0&&G.p[i].hand.every(id=>is(C(id),'Land')),ai:(c,i)=>G.p[i].hand.length>=3,
  resolve(x,done){const i=x.ctrl,h=[...G.p[i].hand];log(`${PN(i)} reveals a hand of only lands.`);for(const id of h)move(C(id),'lib');shuffle(G.p[i].lib);draw(i,h.length);done()}}]});

/* 553 · Slowpoke */
S('Slowpoke',{kws:['last strike'],triggers:[{on:'etb',self:true,text:'add {P}',resolve(x,done){addMana(x.ctrl,'P');done()}}]});

/* 554 · Fightsteel Colossus */
const fightOther={...T.creature,desc:'another target creature',filter:(o,x)=>o.t==='card'&&is(C(o.id),'Creature')&&o.id!==x.src,ai:s=>bestOpp(s.legal,s.pi)||s.legal[0]};
S('Fightsteel Colossus',{triggers:['etb','attacks'].map(ev=>({on:ev,self:true,text:'fights another target creature',targets:[fightOther],resolve(x,done){const t=tg(x);if(t)fight(x.card,t);done()}}))});

/* 555 · i need a hobby … */
S("i need a hobby where i can break every bone in my body as quickly as possible what's everyone's top suggestion?",{abilities:[typecycle('Mountain','{R}')]});

/* 556 · Blood Cryptic Command */
S('Blood Cryptic Command',{asEnters(c,i,go){chooseMode(i,'Choose two:',['Lose 2 life','Lose 1 life and enter tapped','Enter tapped'],G.p[i].life>10?0:2,k=>{if(k===0)lifeChange(i,-2);else if(k===1){lifeChange(i,-1);c.enterTapped=true}else c.enterTapped=true;go()})},
  onEnter(c){if(c.enterTapped){c.tapped=true;c.enterTapped=false}}});

/* 557 · Jin-Gitaxias Helps you Scam Amazon Returns */
S('Jin-Gitaxias Helps you Scam Amazon Returns',{resolve(x,done){const i=x.ctrl,l=G.p[i].bf.filter(id=>is(C(id),'Land')&&C(id).tapped);chooseCards(i,'Untap up to three lands.',l,0,3,()=>l.slice(0,3),ids=>{ids.forEach(id=>C(id).tapped=false);draw(i,1);done()})}});

/* 558 · Fish Tank */
S('Fish Tank',{restrict(s,kind,ctx){if(kind==='block'&&ctx.attacker===s&&G.p[ctx.card.ctrl].bf.some(id=>is(C(id),'Land')))return false},
  abilities:[{zone:'hand',label:'Fishcycling {1}',cost:{mana:'{1}',extra(c,i,cb){discard(c,'(fishcycling)');cb(true)}},ai:true,resolve(x,done){searchLibrary(x.ctrl,c=>/Fish/i.test(defOf(c.name).faces[0].t)||/Fish/.test(defOf(c.name).faces[0].o),'hand',()=>done())}},crewAbility(0)]});

/* 559 · Sneep-Snorp Nephilim */
S('Sneep-Snorp Nephilim',{domainNumbers:true,charMod(s,c,ch){if(c.ctrl!==s.ctrl||ch.p==null)return;const f=face(c),d=domainOf(s.ctrl);const pp=parseFloat(f.p),pt=parseFloat(f.tg);if(!isNaN(pp))ch.p+=d-pp;if(!isNaN(pt))ch.tg+=d-pt}});

/* 560 · Miraculous Transportation Invention */
S('Miraculous Transportation Invention',{abilities:[{zone:'hand',label:'{1}, Discard: Draw a card',cost:{mana:'{1}',extra(c,i,cb){discard(c,'(cycled)');cb(true)}},ai:false,resolve(x,done){draw(x.ctrl,1);done()}},
  {zone:'hand',label:'Automotoring {4}{W}{W}: draw a card and put it onto the battlefield',cost:{mana:'{4}{W}{W}'},sorcery:true,ai:true,resolve(x,done){draw(x.ctrl,1);if(x.card.zone==='hand'){x.card.castEnter=true;enterBf(x.card,x.ctrl);x.card.castEnter=false}done()}}]});


/* ===== 561–585 ===== */
function extraPhase(i,done,o={}){const ph=['beginning','main','combat'];chooseMode(i,'Take an extra phase of your choice.',['Beginning','Main','Combat'],1,k=>{if(o.timeStop!=null)G.timeStop=o.timeStop;queuePhase(ph[k],{now:!!o.now,timeStop:o.timeStop,land:ph[k]==='main'});done()})}

/* 561 · Dual Wield */
S('Dual Wield',{onEnter(c){c.tapped=true},charMod(s,c,ch){if(s.attached===c.id&&ch.p!=null)ch.p+=2},
  triggers:[{on:'etb',self:true,text:'you may attach it to target creature you control',targets:[{desc:'target creature you control',optional:true,filter:(o,x)=>o.t==='card'&&is(C(o.id),'Creature')&&C(o.id).ctrl===x.ctrl,harm:false,ai:s=>bestOwn(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(t){x.card.attached=t.id;log(`${cname(x.card)} is attached to ${cname(t)}.`)}done()}}]});

/* 562 · GGGaaahhh */
S('GGGaaahhh',{resolve(x,done){const i=x.ctrl;G.p[i].exalted=(G.p[i].exalted||0)+3;log(`${PN(i)} becomes exalted three times.`);
  if(!G.p[i].exaltHook){G.p[i].exaltHook=true;delayed(x.card,i,'Exalted','attacks',(y,d)=>{const a=C(y.data.card.id);if(a&&G.attackers.length===1){const n=G.p[i].exalted||0;a.mods.push({k:'pt',v:[n,n],eot:true})}d()},d=>{const a=C(d.card.id);return a&&a.ctrl===i&&G.attackers.length===1},false)}
  draw(i,1);done()}});

/* 563 · Jace's Dream House */
registerDef('Jace (token)',{...CUBE.cards['Jace_'],t:'Legendary Token Planeswalker — Jace',o:'-1: Surveil 1.\n-3: Draw a card.'});
S('Jace (token)',{abilities:[pw(-1,'Surveil 1',(x,done)=>surveil(x.ctrl,1,done)),pw(-3,'Draw a card',(x,done)=>{draw(x.ctrl,1);done()})]});
S("Jace's Dream House",{onEnter(c){c.tapped=true},triggers:[{on:'etb',self:true,text:'empower Jace 2',resolve(x,done){let j=G.p[x.ctrl].bf.map(C).find(c=>c.name==='Jace (token)');if(!j){j=createToken(x.ctrl,'Jace (token)',1,{after:t=>{t.cnt.loyalty=2}})[0]}else addCounter(j,'loyalty',2);log(`${PN(x.ctrl)} empowers Jace 2.`);done()}}]});

/* 564 · Fear of Initiative */
S('Fear of Initiative',saga([(x,d)=>searchLibrary(x.ctrl,c=>BASICS.some(b=>b[0]===c.name)||chars(c).sup.includes('Basic'),'hand',()=>d()),
  sagaT({...T.creature,harm:false,ai:s=>bestOwn(s.legal,s.pi)},(x,o,d)=>{addCounter(C(o.id),'+1/+1',2);d()}),(x,d)=>{lifeChange(1-x.ctrl,-5);d()},(x,d)=>{draw(x.ctrl,1);d()}]));

/* 565 · Sit */
S('Sit',{targets:[{...T.creature,ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(t){t.tapped=true;t.noUntap=true;log(`${cname(t)} sits. It doesn't ever untap.`)}done()}});

/* 566 · Mind Rat */
S('Mind Rat',{triggers:[{on:'etb',self:true,text:'each opponent discards two cards',resolve(x,done){const p=1-x.ctrl,h=G.p[p].hand,n=Math.min(2,h.length);chooseCards(p,`Discard ${n} cards.`,[...h],n,n,()=>botDiscard(p,n),ids=>{ids.forEach(id=>discard(C(id)));done()})}}]});

/* 567 · Reflecting Pool_ */
S('Reflecting Pool_',{mana:c=>{if(c.zone!=='bf')return[];if(c.face===1)return[{tap:true,opts:['P']}];const o=new Set();for(const id of G.p[c.ctrl].bf){const l=C(id);if(l!==c&&is(l,'Land')&&l.name!=='Reflecting Pool_')for(const m of manaAbilitiesRaw(l))(m.opts||[]).forEach(k=>o.add(k))}return o.size?[{tap:true,opts:[...o]}]:[]}});

/* 568 · ZA WARUDO */
S('ZA WARUDO',{resolve(x,done){log('ZA WARUDO! Time stops.');extraPhase(x.ctrl,done,{now:true,timeStop:x.ctrl})}});

/* 569 · "Can you check in the back?" */
S('"Can you check in the back?"',{modes:c=>[{key:'a',label:'Actually check — scry 3, then draw',name:'Can you check in the back?',cost:'{2}{U}',instant:true,resolve(x,done){scry(x.ctrl,3,()=>{draw(x.ctrl,1);done()})}},
  {key:'b',label:'Hit that shit crazy style — put a creature from your hand onto the battlefield',name:'Can you check in the back?',cost:'{2}{U}',instant:true,aiSkip:()=>true,resolve(x,done){const i=x.ctrl,h=G.p[i].hand.filter(id=>is(C(id),'Creature'));
    pickOwn(i,'You may put a creature card from your hand onto the battlefield.',h,t=>{if(!t)return done();enterBf(t,i);const k=parseCost(face(t).m);k.g=Math.max(0,k.g-2);if(canPay(i,k))return yesno(i,`Pay ${face(t).m} reduced by {2} to keep it?`,true,y=>{if(y&&pay(i,k))return done();sacrifice(t);done()});sacrifice(t);done()},false)}}]});

/* 570 · Urza's Miner */
S("Urza's Miner",{abilities:[{mana:true,label:'{T}: Add {C} ({P} if a land you control could produce {C})',cost:{tap:true},opts:['C'],produce(c,i){const p=G.p[i].bf.some(id=>is(C(id),'Land')&&manaAbilitiesRaw(C(id)).some(m=>(m.opts||[]).includes('C')));addMana(i,p?'P':'C')},produceLabel:'mana'}],note:'It has no power or toughness.'});

/* 571 · Flick // ER */
const flickSpec={desc:'target nonland, nontoken permanent',filter:o=>o.t==='card'&&!is(C(o.id),'Land')&&!C(o.id).token,ai:s=>bestOpp(s.legal,s.pi)};
const erRes=(x,done)=>{const ex=[...G.p[0].ex,...G.p[1].ex].filter(id=>['Artifact','Creature','Enchantment','Land','Planeswalker','Battle'].some(k=>parseType(defOf(C(id).name).faces[0].t).types.includes(k))&&!C(id).faceDownEx);
  chooseCards(x.ctrl,'Put a face-up exiled permanent card onto the battlefield under its owner’s control.',ex,ex.length?1:0,1,()=>{const m=ex.filter(id=>C(id).owner===x.ctrl);return(m.length?m:ex).slice(0,1)},ids=>{if(ids.length){const c=C(ids[0]);enterBf(c,c.owner)}done()})};
S('Flick',{modes:c=>[{key:'flick',label:'Cast Flick {1}{W}{W}',name:'Flick',cost:'{1}{W}{W}',targets:[flickSpec],resolve(x,done){const t=tg(x);if(t)exile(t);done()}},
  {key:'er',label:'Cast ER {1}{W}',name:'ER',cost:'{1}{W}',face:1,resolve:erRes,aiSkip:(cc,i)=>![...G.p[i].ex].some(id=>is(C(id),'Creature'))},
  {key:'fuse',label:'Fuse: Flick // ER {2}{W}{W}{W}',name:'Flick // ER',cost:'{2}{W}{W}{W}',targets:[flickSpec],resolve(x,done){const t=tg(x);if(t)exile(t);erRes(x,done)}}]});

/* 572 · Dyes // Doom Blade */
S('Dyes // Doom Blade',{modes:c=>[{key:'dyes',label:'Cast Dyes {1}',name:'Dyes',cost:'{1}',targets:[{...T.perm,harm:false,ai:s=>s.legal[0]}],aiSkip:()=>true,resolve(x,done){const t=tg(x),cs=COLORS.filter(k=>k!=='B');chooseMode(x.ctrl,'Choose a nonblack color.',cs.map(k=>`{${k}}`),0,k=>{addMana(x.ctrl,cs[k]);if(t)t.mods.push({k:'color',v:[cs[k]]});done()})}},
  {key:'doom',label:'Cast Doom Blade {1}{B} (aftermath)',name:'Doom Blade',cost:'{1}{B}',instant:true,fromGy:true,exileAfter:true,face:1,targets:[{desc:'target nonblack creature',filter:o=>o.t==='card'&&is(C(o.id),'Creature')&&!chars(C(o.id)).cols.includes('B'),ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(t)destroy(t);done()}}]});

/* 573 · Raid Shadow Legend */
S('Raid Shadow Legend',{onEnter(c){if(G.p[c.ctrl].attackedTurn!==G.turn)c.tapped=true}});

/* 574 · ABSOLUTE SAGE MENTUS */
S('ABSOLUTE SAGE MENTUS',{abilities:[{label:'{4}: Learn',cost:{mana:'{4}'},ai:(c,i)=>sorcerySpeed(i),resolve(x,done){learn(x.ctrl,done)}},
  {label:'Draw cards onto the stack: on/off',cost:{},ai:false,instantEffect(c,i,t,done){c.stackDraw=!c.stackDraw;log(`${PN(i)} ${c.stackDraw?'will draw cards onto the stack':'draws cards normally again'}.`);done()}}],
  replaceDraw(s,i){if(i!==s.ctrl||!s.stackDraw||!G.p[i].lib.length)return false;const c=C(G.p[i].lib[G.p[i].lib.length-1]);move(c,'rev');G.p[i].drawn=(G.p[i].drawn||0)+1;log(`${PN(i)} draws ${cname(c)} onto the stack.`);
    G.trig.push({src:s.id,ctrl:i,key:'delayed',name:'ABSOLUTE SAGE MENTUS',data:{},fn:(x,d)=>{if(c.zone!=='rev')return d();
      if(is(c,'Land')){move(c,'stack');pushStack({sid:++G.sidc,kind:'spell',src:c.id,ctrl:i,name:chars(c).name,perm:true,targets:[],x:0},()=>d());return}
      freeCast(i,c,ok=>{if(!ok&&c.zone==='rev')move(c,'hand');d()})}});return true}});

/* 575 · Cardlossus */
S('Cardlossus',{triggers:[{on:'etb',self:true,text:'attach the top four cards as limbs',resolve(x,done){const l=G.p[x.ctrl].lib;x.card.limbs=[];for(let k=0;k<4&&l.length;k++){const t=C(l[l.length-1]);move(t,'ex');t.faceDownEx=true;x.card.limbs.push(t.id)}log(`${cname(x.card)} gets ${x.card.limbs.length} limbs.`);done()}},
  {on:'damage',cond:(c,d)=>d.target.t==='card'&&d.target.id===c.id&&d.n>0,text:'detach a limb',resolve(x,done){const c=x.card,i=x.ctrl;if(c.zone!=='bf')return done();if(!(c.limbs||[]).length){log(`${cname(c)} has no limbs left.`);sacrifice(c);return done()}
    const id=c.limbs.shift(),t=C(id);t.faceDownEx=false;log(`A limb comes off: ${cname(t)}.`);if(is(t,'Land'))return done();yesno(i,`Freecast ${chars(t).name}?`,true,y=>{if(!y)return done();const a=G.p[t.owner].ex;a.splice(a.indexOf(t.id),1);t.zone='hand';G.p[i].hand.push(t.id);freeCast(i,t,ok=>{if(!ok&&t.zone==='hand')move(t,'ex');done()})})}}]});

/* 576 · FlashBlack */
S('FlashBlack',{aiSkip:(c,i)=>!G.p[i].gy.some(id=>is(C(id),'Creature')),resolve(x,done){const i=x.ctrl,g=G.p[i].gy.filter(id=>is(C(id),'Creature'));pickOwn(i,'You may put a creature card from your graveyard onto the battlefield.',g,t=>{if(!t)return done();enterBf(t,i);const n=Math.max(0,mvOf(t)-2);
  if(G.p[i].life>n)return yesno(i,`Pay ${n} life to keep it?`,true,y=>{if(y)lifeChange(i,-n);else sacrifice(t);done()});sacrifice(t);done()},false)}});

/* 577 · Mire // Mice */
registerDef('Mouse_',{...CUBE.cards['Mouse'],t:'Token Creature — Mouse',p:'1',tg:'1',c:['W'],o:''});
S('Mire',{oneFace:true,modes:c=>[{key:'mire',label:'Cast Mire {1}{B}',name:'Mire',cost:'{1}{B}',instant:true,resolve(x,done){createToken(x.ctrl,'Swamp (Token)');done()}},{key:'mice',label:'Cast Mice {1}{W}',name:'Mice',cost:'{1}{W}',instant:true,face:1,resolve(x,done){createToken(x.ctrl,'Mouse_',2);done()}}]});

/* 578 · Awesome Knife Dragon */
S('Awesome Knife Dragon',{abilities:[{label:'{R}{R}: another knife',cost:{mana:'{R}{R}'},ai:(c,i)=>c.att,resolve(x,done){addCounter(x.card,'knife');log(`${cname(x.card)} gets another knife.`);done()}}],
  triggers:[{on:'step',cond:(c,d)=>d.step==='lsdmg'&&c.att&&(c.cnt.knife||0)>0,text:'another knife strikes',resolve(x,done){const c=x.card;for(let k=0;k<(c.cnt.knife||0)&&c.zone==='bf'&&c.att;k++)knifeStrike(c);checkSBA();done()}}]});
function knifeStrike(c){let p=Math.max(0,chars(c).p);if(!p)return;const bl=perms().filter(b=>b.blk===c.id||(b.blkAlso||[]).includes(c.id));
  if(c.blocked||bl.length){for(const b of bl){if(p<=0)break;const need=hasKw(c,'deathtouch')?1:Math.max(1,chars(b).tg-b.dmg);const n=Math.min(p,need);dealDamage(c,{t:'card',id:b.id},n,{combat:true});p-=n}if(p>0&&hasKw(c,'trample'))dealDamage(c,c.atkTarget||{t:'player',p:1-c.ctrl},p,{combat:true});return}
  dealDamage(c,c.atkTarget||{t:'player',p:1-c.ctrl},p,{combat:true})}

/* 579 · Antimatter Sable */
S('Antimatter Sable',{});

/* 580 · Harming Prince */
S('Harming Prince',{triggers:[{on:'etb',self:true,text:'an opponent chooses one',resolve(x,done){const i=x.ctrl,p=1-i;const others=G.p[p].bf.filter(id=>is(C(id),'Creature')&&C(id).owner===p);
  const opts=['Scry 2 from their hand','You gain 3 life from their life total',...(others.length?['Exile one of their creatures until the end step (then to their graveyard)']:[])];
  chooseMode(p,'Harming Prince: choose one.',opts,1,k=>{if(k===0){const h=G.p[p].hand;const m=Math.min(2,h.length);if(!m)return done();return chooseCards(p,'Show two cards from your hand.',[...h],m,m,()=>botDiscard(p,m),two=>{log(`${PN(p)} shows ${two.map(id=>cname(C(id))).join(' and ')}.`);
      const step=j=>{if(j>=two.length)return done();const c=C(two[j]);chooseMode(i,`Put ${chars(c).name} on top or bottom of their library?`,['Top','Bottom'],1,b=>{move(c,'lib',null,!b);step(j+1)})};step(0)})}
    if(k===1){lifeChange(p,-3);lifeChange(i,3);return done()}
    pickOwn(i,'Exile one of their creatures.',others,t=>{if(!t)return done();exile(t);const id=t.id;delayed(x.card,i,'Harming Prince','step',(y,d)=>{const c=C(id);if(c.zone==='ex')move(c,'gy');d()},d=>d.step==='end');done()},false)})}}]});

/* 581 · Pasture */
S('Pasture',{abilities:[{mana:true,label:'{T}, Pay 1 life: Add {Milk}',cost:{tap:true},opts:['Milk'],can:c=>G.p[c.ctrl].life>=1,after(c){lifeChange(c.ctrl,-1)}},
  {label:'{2}, {T}, Sacrifice a Forest: create a tapped token copy of Pasture',cost:{mana:'{2}',tap:true,extra(c,i,cb){const f=G.p[i].bf.filter(id=>chars(C(id)).sub.includes('Forest'));pickOwn(i,'Sacrifice a Forest.',f,x=>{if(!x)return cb(false);sacrifice(x);cb(true)})}},can:(c,i)=>G.p[i].bf.some(id=>chars(C(id)).sub.includes('Forest')),ai:false,resolve(x,done){tokenCopy(x.ctrl,x.card,{after:t=>{t.tapped=true}});done()}}],
  note:'Milk is used (as mana or 2 life) when the ability resolves.'});

/* 582 · Two Birds */
S('Two Birds',{onEnter(c){const i=c.ctrl;const bs=createToken(i,'Bird Token_',2);c.birds=bs.map(b=>b.id);const a=G.p[i].bf;a.splice(a.indexOf(c.id),1);c.zone='gone';log(`${cname(c)} is replaced by two Birds.`)},
  triggers:[{on:'ltb',zone:'any',cond:(c,d)=>(c.birds||[]).includes(d.card.id)&&c.zone==='gone',text:'two birds',resolve(x,done){const c=x.card;const alive=(c.birds||[]).filter(id=>C(id).zone==='bf');
    if(!alive.length){c.zone='gy';G.p[c.owner].gy.push(c.id);log(`Both Birds are gone; ${cname(c)} goes to the graveyard.`)}else if(alive.length===1){const b=createToken(c.owner,'Bird Token_')[0];c.birds=[alive[0],b.id];log('The other Bird reappears.')}done()}}],
  note:'While on the battlefield it is two 1/1 white flying Bird tokens.'});

/* 583 · Hanweir Inspector */
registerDef('eulC',{t:'Token Artifact — eulC',o:'Discard a card, sacrifice this token: Add {C}{C}.'});
S('eulC',{abilities:[{mana:true,label:'Discard a card, Sacrifice: Add {C}{C}',cost:{sac:true},opts:['C'],amount:2,can:(c,i)=>G.p[i].hand.length>0,pre(c,i,cb){const h=G.p[i].hand;chooseCards(i,'Discard a card.',[...h],1,1,()=>botDiscard(i,1),ids=>{if(!ids.length)return cb(false);discard(C(ids[0]));cb(true)})}}]});
S('Hanweir Inspector',{charMod(s,c,ch){if(s===c)ch.cols=[]},triggers:[{on:'etb',self:true,text:'create an eulC',resolve(x,done){createToken(x.ctrl,'eulC');done()}}]});

/* 584 · My Friends */
S('My Friends',{triggers:[{on:'etb',self:true,text:'support 1000000000',resolve(x,done){const o=perms().filter(c=>c!==x.card&&is(c,'Creature')).map(c=>c.id);chooseCards(x.ctrl,'Put a +1/+1 counter on any number of other creatures.',o,0,o.length,()=>o.filter(id=>C(id).ctrl===x.ctrl),ids=>{ids.forEach(id=>addCounter(C(id),'+1/+1'));done()})}}]});

/* 585 · The One Piece */
S('The One Piece',{abilities:[{label:'{T}: filler counter, then draw a card for each',cost:{tap:true},ai:(c,i)=>(c.cnt.filler||0)<3&&G.p[i].lib.length>10,resolve(x,done){addCounter(x.card,'filler');draw(x.ctrl,x.card.cnt.filler);done()}}],
  triggers:[{on:'step',cond:(c,d)=>d.step==='upkeep'&&d.active===c.ctrl&&(c.cnt.filler||0)>0,text:'mill for each filler counter',resolve(x,done){const l=G.p[x.ctrl].lib;for(let k=0;k<(x.card.cnt.filler||0)&&l.length;k++)move(C(l[l.length-1]),'gy');done()}}],note:'The One Piece is real.'});


/* ===== 586–610 ===== */
/* 586 · What If Otters Were Green */
S('What If Otters Were Green',{triggers:[{on:'etb',cond:(c,d)=>d.card.id!==c.id&&C(d.card.id).ctrl===c.ctrl&&is(C(d.card.id),'Creature'),text:'growess',resolve(x,done){addCounter(x.card,'+1/+1');done()}}]});

/* 587 · Hurting Salve */
S('Hurting Salve',{modes:c=>[{key:'a',label:'Target player loses 3 life {B}',name:'Hurting Salve',cost:'{B}',instant:true,targets:[playerOppSpec],resolve(x,done){lifeChange(x.targets[0].p,-3);done()}},
  {key:'b',label:'Deal 3 damage to any target {B}',name:'Hurting Salve',cost:'{B}',instant:true,targets:[anyDmgSpec(3)],resolve(x,done){dealDamage(x.card,x.targets[0],3);done()}}]});

/* 588 · The Charm of Afternoon Cable TV … */
const cableN='The Charm of Afternoon Cable TV When I Was In Middle School';
S(cableN,{modes:c=>[
  {key:'a',label:'Mythbusters — destroy target enchantment',name:'Cable TV',cost:'{1}{G}',instant:true,targets:[{desc:'target enchantment',filter:o=>o.t==='card'&&is(C(o.id),'Enchantment'),ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(t)destroy(t);done()}},
  {key:'b',label:'BattleBots — destroy target artifact',name:'Cable TV',cost:'{1}{G}',instant:true,targets:[abAr],resolve(x,done){const t=tg(x);if(t)destroy(t);done()}},
  {key:'c',label:'Shark Week — your creature bites another creature',name:'Cable TV',cost:'{1}{G}',instant:true,targets:[{desc:'target creature you control',filter:(o,x)=>o.t==='card'&&is(C(o.id),'Creature')&&C(o.id).ctrl===x.ctrl,harm:false,ai:s=>bestOwn(s.legal,s.pi)},{...fightOther,ai:s=>bestOpp(s.legal,s.pi)}],
    resolve(x,done){const a=tg(x,0),b=tg(x,1);if(a&&b)dealDamage(a,{t:'card',id:b.id},Math.max(0,chars(a).p));done()}}],
  abilities:[{zone:'hand',label:'Channel — {X}{G}, Discard: Discover X',cost:{mana:'{X}{G}',extra(c,i,cb){discard(c,'(channel)');cb(true)}},ai:false,resolve(x,done){discover(x.ctrl,x.x||0,done)}}]});

/* 589 · Prunch */
S('Prunch',{onEnter(c){c.base={p:1+(Math.random()*6|0),tg:1+(Math.random()*6|0)}},triggers:[{on:'etb',self:true,text:'prunch',resolve(x,done){log(`${cname(x.card)} prunches. It is a ${chars(x.card).p}/${chars(x.card).tg}.`);done()}}],note:'Its ?/? is rolled when it enters.'});

/* 590 · It Bears Repeating */
S('It Bears Repeating',{charMod(s,c,ch){if(s.bestowedOn===c.id&&ch.p!=null){ch.p+=2;ch.tg+=2}},
  abilities:[{label:'{1}{G}: cast a copy of this bestowed onto it',cost:{mana:'{1}{G}'},sorcery:true,can:c=>!c.token,ai:true,resolve(x,done){const t=createToken(x.ctrl,'It Bears Repeating',1,{after:k=>{k.bestowedOn=x.card.id;k.mods.push({k:'types',v:['Enchantment'],sub:['Aura']})}})[0];log(`A copy of ${cname(x.card)} is bestowed onto it.`);done()}}],
  triggers:[{on:'ltb',zone:'any',cond:(c,d)=>c.zone==='bf'&&c.bestowedOn===d.card.id,text:'it falls off and becomes a creature',resolve(x,done){const c=x.card;c.bestowedOn=null;c.mods=c.mods.filter(m=>m.k!=='types');log(`${cname(c)} falls off and becomes a creature.`);done()}}]});

/* 591 · The Elk from Maelstrom Wanderer */
S('The Elk from Maelstrom Wanderer',{triggers:[0,1].map(()=>({on:'cast',zone:'any',cond:(c,d)=>d.card.id===c.id,text:'cascade',resolve(x,done){cascade(x.ctrl,x.card,done)}}))});

/* 592 · Fear of Identity Fraud */
S('Fear of Identity Fraud',{nameling:true,abilities:[{label:'Exhaust — {P/B}, {T}: target player gains control of this until end of turn; this and target creature become legendary',cost:{mana:'{P/B}',tap:true,extra:exhaust},can:c=>!c.exhausted,targets:[{...T.player,ai:s=>({t:'player',p:1-s.pi})},{...T.creature,ai:s=>bestOpp(s.legal,s.pi)}],ai:true,
  resolve(x,done){const c=x.card,p=x.targets[0].p,t=tg(x,1);if(t)t.mods.push({k:'addsup',v:'Legendary',eot:true});c.mods.push({k:'addsup',v:'Legendary',eot:true});if(p!==c.ctrl){const was=c.ctrl;gainControl(c,p);delayed(c,was,'Fear of Identity Fraud','step',(y,d)=>{if(c.zone==='bf'&&c.ctrl!==was){const a=G.p[c.ctrl].bf;a.splice(a.indexOf(c.id),1);c.ctrl=was;G.p[was].bf.push(c.id)}d()},d=>d.step==='cleanup')}checkSBA();done()}}]});

/* 593 · Good in Tron */
S('Good in Tron',{conspiracy:true,gameStart(c,done){if(c.zone!=='cmd')move(c,'cmd');done()},
  cmdModeMod(s,c,modes){if(c.owner!==s.owner||c.zone!=='hand')return modes;const b=modes.find(m=>!m.fromGy);if(!b||parseCost(b.cost).g+parseCost(b.cost).c.length+parseCost(b.cost).h.length<=7)return modes;return[...modes,{...b,key:b.key+'+tron',label:b.label.replace(/ \{.*$/,'')+' for {7} (Good in Tron)',cost:'{7}'}]}});

/* 594 · Mummyr */
registerDef('Mummy_',{...CUBE.cards['Mummy'],t:'Token Creature — Mummy',p:'2',tg:'2',c:['B'],o:'Decayed'});
S('Mummy_',{triggers:SCRIPTS['Co(r)pse of Trees'].triggers});
S('Mummyr',{abilities:[{mana:true,label:'{T}: Add {Mummy}',cost:{tap:true},opts:['Mummy']},{label:'{T}: Add {Mummy}',cost:{tap:true},can:(c,i)=>G.p[i].bot,ai:(c,i)=>sorcerySpeed(i),resolve(x,done){createToken(x.ctrl,'Mummy_');done()}}]});

/* 595 · Out of Bounds Exploit */
S('Out of Bounds Exploit',{flashback:'{P}',resolve(x,done){discover(x.ctrl,2,done,{exploit:true})}});

/* 596 · Primeval Tiny */
const tinyRamp=(x,done)=>searchLibrary(x.ctrl,c=>is(c,'Land'),'bf',()=>done(),{tapped:true});
S('Primeval Tiny',{kws:['trample'],triggers:[{on:'etb',self:true,text:'search for a land, tapped',resolve:tinyRamp},{on:'attacks',self:true,text:'search for a land, tapped',resolve:tinyRamp}]});

/* 597 · Wrenn & Christmas Tree */
S('Wrenn & Christmas Tree',{abilities:[{label:'{T}, Gift a card: activate loyalty abilities an additional time this turn',cost:{tap:true},ai:false,resolve(x,done){draw(1-x.ctrl,1);x.card.pwUsed=null;log(`${PN(1-x.ctrl)} gets a gift card.`);done()}},
  pw(1,'You may play an additional land this turn',(x,done)=>{G.extraLands=(G.extraLands||0)+1;done()}),pw(-1,'You may play lands from your graveyard this turn',(x,done)=>{G.p[x.ctrl].gyLandsTurn=G.turn;done()})]});

/* 598 · Parkour Civilization */
S('Parkour Civilization',{onEnter(c){c.tapped=true},triggers:[{on:'etb',self:true,text:'Chicken or Beef',resolve(x,done){chooseMode(x.ctrl,'Choose one.',['Go for the Chicken — a Food','Go for the Beef — flip a coin'],1,k=>{if(k===0){createToken(x.ctrl,'Food Token_');return done()}
  if(Math.random()<.5||perms().some(s=>s.ctrl===x.ctrl&&sc(s).winsFlips)){log('Won the flip.');createToken(x.ctrl,'Food Token_',2);x.card.tapped=false}else log('Lost the flip.');done()})}}]});

/* 599 · Thalia, Guardian of Both Sides */
S('Thalia, Guardian of Both Sides',{costMod(s,i,c,k){if(c.zone==='bf')return k;return{...k,g:k.g+1}}});

/* 600 · Two Manaliths */
S('Two Manaliths',{abilities:[{mana:true,label:'{T}: Add two mana in any combination of colors',cost:{tap:true},opts:COLORS,amount:2,combo:true,produce(c,i,col){comboMana(i,COLORS,2,col)},produceLabel:'two mana'}]});

/* 601 · Carnophage if it Locked In */
S('Carnophage if it Locked In',{triggers:[{on:'step',cond:(c,d)=>d.step==='upkeep'&&d.active===c.ctrl,text:'target opponent pays 1 life',targets:[playerOppSpec],resolve(x,done){lifeChange(x.targets[0].p,-1);done()}}]});

/* 602 · Killing Spree */
S('Killing Spree',{modes:c=>{const o=Array.from({length:5},(_,k)=>({name:'Destroy target creature',cost:'{1}{B}',targets:[{...T.creature,distinct:true,ai:s=>bestOpp(s.legal,s.pi)}],fx(x,d){const t=tg(x);if(t)destroy(t);d()}}));
  return[1,2,3,4,5].map(n=>({key:'k'+n,label:`Spree ×${n} {B}${'{1}{B}'.repeat(n)}`,name:'Killing Spree',cost:'{B}'+'{1}{B}'.repeat(n),instant:true,targets:Array.from({length:n},()=>({...T.creature,distinct:true,ai:s=>bestOpp(s.legal,s.pi)})),aiSkip:(cc,i)=>n>ownCreatures(1-i).length,
    resolve(x,done){for(const o2 of x.targets){const t=o2&&C(o2.id);if(t)destroy(t)}done()}}))}});

/* 603 · Jace Makes a Straight Echoverse Version of You */
S('Jace Makes a Straight Echoverse Version of You',{targets:[{...T.creature,ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(!t)return done();exile(t);enterBf(t,x.ctrl,{why:'(echoverse)'});if(t.zone==='bf')t.mods.push({k:'color',v:[]});done()}});

/* 604 · Strixhaven Speedrunner // Frame Perfect Trick */
S('Strixhaven Speedrunner // Frame Perfect Trick',{entersPrepared:true,triggers:[{on:'cast',cond:(c,d)=>d.ctrl===c.ctrl&&!(d.types||[]).includes('Creature'),text:'prowess',resolve(x,done){x.card.mods.push({k:'pt',v:[1,1],eot:true});done()}}],
  prep:{cost:'{0}',ai:()=>true,resolve(x,done){const ms=[...MOXEN.map(m=>m[0]),'Mox Amethyst (Token)'];chooseMode(x.ctrl,'Choose an Alpha Mox.',ms,5,k=>{createToken(x.ctrl,ms[k]);done()})}},
  abCostMod(s,i,c,a,k){if(i===s.ctrl&&(a.prep||/\(prepared\)/.test(a.label||'')))return parseCost('')}});

/* 605 · Sensei's Awesome Fucking Beyblade */
S("Sensei's Awesome Fucking Beyblade",{charMod(s,c,ch){if(s===c&&!c.spinning){ch.types=ch.types.filter(t=>t!=='Creature')}else if(s===c&&!ch.types.includes('Creature'))ch.types.push('Creature')},
  abilities:[{label:'{T}{90T}{Q}{270T}{T}: becomes a creature attacking (combat only)',cost:{tap:true},can:(c,i)=>G.active===i&&['boc','attack','block'].includes(STEPS[G.step]?.id),ai:true,resolve(x,done){const c=x.card;c.spinning=true;c.att=true;if(!G.attackers.includes(c.id))G.attackers.push(c.id);log(`${cname(c)} LET IT RIP!`);if(STEPS[G.step]?.id==='attack')draw(x.ctrl,1);done()}},
    {label:'Spin Out — {1}: it stops being a creature',cost:{mana:'{1}'},can:c=>c.spinning,ai:false,resolve(x,done){x.card.spinning=false;x.card.att=false;G.attackers=G.attackers.filter(id=>id!==x.card.id);done()}}],
  triggers:[{on:'step',cond:(c,d)=>{if(d.step==='cleanup'&&c.spinning)c.spinning=false;return false},text:'',resolve(x,done){done()}}]});

/* 606 · Ghost Quarter but You Already drew Your one of Basics */
S('Ghost Quarter but You Already drew Your one of Basics',{abilities:[{mana:true,label:'{T}: Add {C}',cost:{tap:true},opts:['C']},{label:'{T}, Sacrifice: destroy target land; its controller fails to find',cost:{tap:true,sac:true},targets:[{desc:'target land',filter:o=>o.t==='card'&&is(C(o.id),'Land'),ai:s=>bestOpp(s.legal,s.pi,c=>!chars(c).sup.includes('Basic'))}],ai:(c,i)=>G.p[1-i].bf.some(id=>is(C(id),'Land')&&!chars(C(id)).sup.includes('Basic')),
  resolve(x,done){const t=tg(x);if(t){const p=t.ctrl;destroy(t);log(`${PN(p)} fails to find.`);shuffle(G.p[p].lib)}done()}}]});

/* 607 · Lying Guard & Truthing Guard Tag Team GX */
registerDef('Cloaked 2/2',{...CUBE.cards['A Mysterious Creature_'],t:'Creature',p:'2',tg:'2',o:'Ward {2}'});
S('Cloaked 2/2',{abilities:SCRIPTS['Manifested Rat'].abilities});
const faceDownSpec={desc:'up to one target face-down creature',optional:true,filter:o=>o.t==='card'&&['Cloaked 2/2','Face-down 2/2','Manifested Rat'].includes(C(o.id).became),harm:false,ai:s=>bestOwn(s.legal,s.pi)};
const faceUpSpec={desc:'up to one target face-up creature',optional:true,filter:o=>o.t==='card'&&is(C(o.id),'Creature')&&!C(o.id).became&&!C(o.id).token,ai:s=>bestOpp(s.legal,s.pi)};
const turnUp=x=>{for(const o of x.targets){const t=o&&C(o.id);if(t&&['Cloaked 2/2','Face-down 2/2','Manifested Rat'].includes(t.became)){t.became=null;log(`${cname(t)} is turned face up.`)}}};
const turnDown=x=>{for(const o of x.targets){const t=o&&C(o.id);if(t&&!t.became){t.became='Face-down 2/2';log('A creature is turned face down.')}}};
S('Lying Guard & Truthing Guard Tag Team GX',{triggers:[{on:'etb',self:true,text:'cloak the top two cards',resolve(x,done){const l=G.p[x.ctrl].lib;for(let k=0;k<2&&l.length;k++){const t=C(l[l.length-1]);t.castEnter=true;enterBf(t,x.ctrl,{silent:true});t.castEnter=false;t.became='Cloaked 2/2'}log(`${PN(x.ctrl)} cloaks two cards.`);done()}}],
  abilities:[{label:'Truth GX — {1}{G}{G}: turn up to two face-down creatures face up',cost:{mana:'{1}{G}{G}'},can:(c,i)=>!G.p[i].gxUsed,targets:[faceDownSpec,{...faceDownSpec,distinct:true}],ai:false,resolve(x,done){G.p[x.ctrl].gxUsed=true;turnUp(x);done()}},
    {label:'Lie GX — {1}{U}{U}: turn up to two face-up creatures face down',cost:{mana:'{1}{U}{U}'},can:(c,i)=>!G.p[i].gxUsed,targets:[faceUpSpec,{...faceUpSpec,distinct:true}],ai:true,resolve(x,done){G.p[x.ctrl].gxUsed=true;turnDown(x);done()}},
    {label:'Secret Third Thing GX — {1}{P}{P}: do both',cost:{mana:'{1}{P}{P}'},can:(c,i)=>!G.p[i].gxUsed,targets:[faceDownSpec,{...faceDownSpec,distinct:true},faceUpSpec,{...faceUpSpec,distinct:true}],ai:false,resolve(x,done){G.p[x.ctrl].gxUsed=true;turnUp({targets:x.targets.slice(0,2)});turnDown({targets:x.targets.slice(2)});done()}}]});

/* 608 · Flicker of- Oh God Oh Fuck_ */
S('Flicker of- Oh God Oh Fuck_',{targets:[{desc:'target nontoken creature you control',filter:(o,x)=>o.t==='card'&&is(C(o.id),'Creature')&&!C(o.id).token&&C(o.id).ctrl===x.ctrl,harm:false,ai:s=>bestOwn(s.legal,s.pi)},{desc:'target creature an opponent controls',filter:(o,x)=>o.t==='card'&&is(C(o.id),'Creature')&&C(o.id).ctrl!==x.ctrl,ai:s=>bestOpp(s.legal,s.pi)}],
  resolve(x,done){const a=tg(x,0),b=tg(x,1);if(!a)return done();exile(a);if(b&&b.zone==='bf'){log(`${cname(a)} emerges from ${cname(b)}!`);sacrifice(b)}enterBf(a,a.owner);done()}});

/* 609 · Summon the Entire Cast of **Iron Lung** */
registerDef('Markiplier Token',{...CUBE.cards['Markiplier'],t:'Token Creature — Markiplier',p:'5',tg:'5',c:['R'],o:'Haste, trample'});
S('Markiplier Token',{triggers:[{on:'attacks',cond:(c,d)=>C(d.card.id)?.ctrl===c.ctrl&&c.markTurn!==G.turn+':'+G.step,text:'Blood tokens to the hospital',resolve(x,done){x.card.markTurn=G.turn+':'+G.step;createToken(x.ctrl,'Blood Token_',2);done()}}]});
S('Summon the Entire Cast of **Iron Lung**',saga([(x,d)=>{createToken(x.ctrl,'Markiplier Token');d()}]));

/* 610 · Milk Stone */
S('Milk Stone',{onEnter(c){c.cnt.charge=2},abilities:[{mana:true,label:'{T}, Remoove a charge cownter: Add {C}{C}',cost:{tap:true},opts:['C'],amount:2,can:c=>(c.cnt.charge||0)>0,after(c){addCounter(c,'charge',-1)}},
  {label:'{2}, {T}, Snackrifice: Add {Milk} and draw a card',cost:{mana:'{2}',tap:true,sac:true},ai:(c,i)=>!(c.cnt.charge>0),resolve(x,done){milk(x.ctrl,1,()=>{draw(x.ctrl,1);done()})}}]});


/* ===== 611–635 ===== */
/* 611 · Skamonkhet */
S('Skamonkhet',{asEnters(c,i,go){const o=G.p[i].bf.filter(id=>id!==c.id&&C(id).owner===i);if(!o.length){c.enterTapped=true;return go()}
  chooseCards(i,'Return another permanent you own to your hand, or it enters tapped.',o,0,1,()=>o.filter(id=>C(id).token===false&&is(C(id),'Land')&&C(id).tapped).slice(0,0),ids=>{if(ids.length)bounce(C(ids[0]));else c.enterTapped=true;go()})},
  onEnter(c){if(c.enterTapped){c.tapped=true;c.enterTapped=false}}});

/* 612 · Temple of Hmmm... // Epiphany */
S('Temple of Hmmm... // Epiphany',{oneFace:true,entersPrepared:true,onEnter(c){c.tapped=true},prep:{cost:'{0}',ai:()=>true,resolve(x,done){scry(x.ctrl,1,done)}}});

/* 613 · Inevitability */
S('Inevitability',{triggers:[{on:'step',zone:'any',cond:(c,d)=>(c.zone==='bf'||c.zone==='cmd'&&c.emblem)&&d.step==='end'&&d.active===(c.zone==='bf'?c.ctrl:c.owner),text:'1 damage to each opponent',resolve(x,done){dealDamage(x.card,{t:'player',p:1-x.ctrl},1);done()}}]});
(()=>{const m0=move;move=function(c,zone,pi,top){if(c.name==='Inevitability'&&zone==='gy'&&!c.token){const r=m0(c,'cmd',pi,top);c.emblem=true;log(`${cname(c)} becomes an emblem in the command zone.`);return r}return m0(c,zone,pi,top)}})();

/* 614 · Mox Basalt */
S('Mox Basalt',{noUntap:true,abilities:[{mana:true,label:'{T}: Add {C}',cost:{tap:true},opts:['C']},{label:'{1}: Untap Mox Basalt',cost:{mana:'{1}'},can:c=>c.tapped,ai:false,resolve(x,done){x.card.tapped=false;done()}}]});

/* 615 · Mega Sable Eye ex */
S('Mega Sable Eye ex',{restrict(s,kind,ctx){if(kind==='block'&&ctx.attacker===s&&!hasKw(ctx.card,'shadow'))return false;if(kind==='block'&&ctx.card===s&&!hasKw(ctx.attacker,'shadow'))return false},kws:['shadow'],
  triggers:[{on:'cast',cond:(c,d)=>d.ctrl===c.ctrl&&!(d.types||[]).includes('Creature'),text:'prowess',resolve(x,done){x.card.mods.push({k:'pt',v:[1,1],eot:true});done()}}],
  stackTreasure:true});

/* 616 · Pip */
S('Pip',{pipMana:true});

/* 617 · Tinybones, Osteologist // Read the Bones */
const readBonesAb={label:'Cast Read the Bones {2}{B} (prepared)',cost:{mana:'{2}{B}'},sorcery:true,can:c=>c.readBones&&c.prepared>0,ai:true,resolve(x,done){const c=x.card;c.prepared=Math.max(0,c.prepared-1);c.readBones=false;const i=x.ctrl;
  scry(i,2,()=>{draw(i,2);lifeChange(i,-2);emit('readBones',{pi:i});done()})}};
(()=>{const ab0=abilities;abilities=function(c){const o=ab0(c);if(c.zone==='bf'&&c.readBones&&c.prepared>0&&!o.includes(readBonesAb))o.push(readBonesAb);return o}})();
S('Tinybones, Osteologist // Read the Bones',{prep:{cost:'{2}{B}',ai:()=>true,resolve(x,done){const i=x.ctrl;scry(i,2,()=>{draw(i,2);lifeChange(i,-2);emit('readBones',{pi:i});done()})}},
  triggers:[{on:'dies',self:true,text:'another creature prepares Read the Bones',resolve(x,done){const o=ownCreatures(x.ctrl).map(c=>c.id);pickOwn(x.ctrl,'Another creature you control prepares Read the Bones.',o,t=>{if(t){t.readBones=true;t.prepared=Math.max(1,t.prepared||0)}done()},false)}},
    {on:'readBones',zone:'gy',cond:(c,d)=>d.pi===c.owner,text:'return it to the battlefield tapped',resolve(x,done){if(x.card.zone==='gy')enterBf(x.card,x.card.owner,{tapped:true});done()}}]});

/* 618 · DJ Jin-Gitaxias's Sick-Ass Set */
S("DJ Jin-Gitaxias's Sick-Ass Set",{resolve(x,done){for(const p of [0,1]){for(const id of [...G.p[p].hand])discard(C(id));draw(p,7)}done()}});

/* 619 · Colorblindness Test Any % TAS */
S('Colorblindness Test Any % TAS',{conspiracy:true,gameStart(c,done){if(c.zone!=='cmd')move(c,'cmd');done()},
  cmdModeMod(s,c,modes){if((G.gameSpellsAll||0)>=4)return modes;return modes.map(m=>m.cost?{...m,cost:m.cost.replace(/\{([WUBRGP])\}/g,'{1}').replace(/\{[WUBRGP2]\/[WUBRGP]\}/g,'{1}')}:m)},
  note:'The first four spells each game (any player) have generic costs.'});

/* 620 · Glorpian Nature Preserve */
S('Glorpian Nature Preserve',{onEnter(c){c.tapped=true},triggers:[{on:'etb',self:true,text:'scryveil 1 from your whammy deck',resolve(x,done){const p=G.p[x.ctrl];if(!p.whammy)p.whammy=shuffle(['Plains','Island','Swamp','Mountain','Forest']);if(!p.whammy.length)return done();
  const n=p.whammy[p.whammy.length-1];chooseMode(x.ctrl,`Whammy deck top: ${n}.`,['Put it on top of your library','Put it into your graveyard','Leave it'],0,k=>{if(k<2){p.whammy.pop();const c=mkCard(n,x.ctrl,k?'gy':'lib');(k?p.gy:p.lib).push(c.id)}done()})}}]});

/* 621 · Man Too Angry to Die */
S('Man Too Angry to Die',{alwaysAttacks:true,cantSac:true,replaceDie(c){c.dmg=0;c.dtd=false;addCounter(c,'+1/+1');log(`${cname(c)} just gets angrier.`);
  if(!c.att)G.trig.push({src:c.id,ctrl:c.ctrl,key:'delayed',name:'Man Too Angry to Die',data:{},fn:(x,d)=>{if(c.zone!=='bf'||chars(c).tg<=0)return d();log(`${cname(c)} attacks RIGHT FUCKING NOW!`);miniCombat(c.ctrl,[c.id],d)}});return true}});

/* 622 · The Squirrel from Inscryption … */
S('The Squirrel from Inscryption Blesses Your Mana Screw',{triggers:[{on:'draw',cond:(c,d)=>d.pi===c.ctrl&&G.drawStepNow,text:'conjure a basic land instead?',resolve(x,done){const i=x.ctrl,d=C(x.data.card.id);if(!d||d.zone!=='hand')return done();
  yesno(i,`Conjure a basic land instead of drawing ${chars(d).name}?`,G.p[i].hand.filter(id=>is(C(id),'Land')).length===0&&!is(d,'Land'),y=>{if(!y)return done();move(d,'lib');chooseMode(i,'Conjure which basic land?',BASICS.map(b=>b[0]),0,k=>{const b=mkCard(BASICS[k][0],i,'hand');G.p[i].hand.push(b.id);done()})})}}]});

/* 623 · Harnessing the Unlimited Power of Mirrodin's Secret Pink Sun */
S("Harnessing the Unlimited Power of Mirrodin's Secret Pink Sun",{onEnter(c){c.tapped=true},abilities:[{mana:true,label:'{T}: Add {Pink}{G}',cost:{tap:true},opts:['G'],produce(c,i){addMana(i,'Pink');addMana(i,'G')},produceLabel:'{Pink}{G}'}],
  triggers:[{on:'etb',cond:(c,d)=>{const e=C(d.card.id);return e.ctrl===c.ctrl&&is(e,'Creature')&&e.castEnter},text:'sunburst',resolve(x,done){const e=C(x.data.card.id);const n=(e.spentCols||[]).length;if(n)addCounter(e,'+1/+1',n);done()}}]});

/* 624 · The Man in the Yellow Hat */
registerDef('George (token)',{t:'Legendary Token Creature — Monkey',p:'2',tg:'1',c:[],o:'Haste'});
const georgeTok=(x,done)=>{createToken(x.ctrl,'George (token)');done()};
S('The Man in the Yellow Hat',{triggers:[{on:'etb',self:true,text:'create George',resolve:georgeTok},{on:'step',cond:(c,d)=>d.step==='upkeep'&&d.active===c.ctrl,text:'create George',resolve:georgeTok},
  {on:'damage',cond:(c,d)=>d.target.t==='player'&&d.src&&C(d.src.id)&&C(d.src.id).ctrl===c.ctrl&&is(C(d.src.id),'Creature'),text:'curiosity: draw a card',resolve(x,done){draw(x.ctrl,1);done()}}]});

/* 625 · Phelia Goes to the Vet */
S('Phelia Goes to the Vet',{triggers:[{on:'attacks',self:true,text:'destroy target artifact or enchantment',targets:[{...moxSpec,optional:true}],resolve(x,done){const t=tg(x);if(t)destroy(t);done()}}]});

/* 626 · Take The Mr. Ping Challenge! */
S('Take The Mr. Ping Challenge!',{aiSkip:(c,i)=>ownCreatures(i).length>=ownCreatures(1-i).length,resolve(x,done){for(let k=0;k<19;k++)for(const c of perms().filter(c=>is(c,'Creature')))dealDamage(x.card,{t:'card',id:c.id},1);done()}});

/* 627 · Ultimate Fishing Simulator */
S('Ultimate Fishing Simulator',{triggers:[{on:'cast',cond:(c,d)=>d.ctrl===c.ctrl,text:'create a tapped Fish',resolve(x,done){createToken(x.ctrl,'Fish Token_',1,{tapped:true});done()}}]});

/* 628 · Occurring Nightmare */
S('Occurring Nightmare',{abilities:[{label:'Sacrifice a creature and this: return target creature card from your graveyard',cost:{sac:true,extra(c,i,cb){const cr=ownCreatures(i).map(k=>k.id);pickOwn(i,'Sacrifice a creature.',cr,x=>{if(!x)return cb(false);sacrifice(x);cb(true)})}},sorcery:true,can:(c,i)=>ownCreatures(i).length>0,
  targets:[{desc:'target creature card in your graveyard',zone:'gy',filter:(o,x)=>o.t==='card'&&C(o.id).zone==='gy'&&C(o.id).owner===x.ctrl&&is(C(o.id),'Creature'),harm:false,ai:s=>s.legal.sort((a,b)=>mvOf(C(b.id))-mvOf(C(a.id)))[0]}],ai:true,resolve(x,done){const t=tg(x);if(t&&t.zone==='gy')enterBf(t,x.ctrl);done()}}]});

/* 629 · Starlight Bauble */
S('Starlight Bauble',{abilities:[{label:'{T}, Sacrifice: Add {P} and draw a card',cost:{tap:true,sac:true},ai:(c,i)=>G.p[i].hand.length<3,resolve(x,done){addMana(x.ctrl,'P');draw(x.ctrl,1);done()}}]});

/* 630 · Lot of Greed */
S('Lot of Greed',{triggers:[{on:'etb',self:true,text:'draw two cards',resolve(x,done){draw(x.ctrl,2);done()}}]});

/* 631 · Morphose */
S('Morphose',{onEnter(c){c.tapped=true},triggers:[{on:'cycle',zone:'any',cond:(c,d)=>d.card.id===c.id,text:'add two mana in any combination of colors',resolve(x,done){chooseMode(x.ctrl,'Choose the color of the first mana.',COLORS.map(k=>`{${k}}`),0,k=>{comboMana(x.ctrl,COLORS,2,COLORS[k]);done()})}}]});

/* 632 · Golgari Grave */
S('Golgari Grave',{abilities:[{mana:true,label:'{T}: Add {B} or {G}',cost:{tap:true},opts:['B','G']}],triggers:[{on:'draw',zone:'gy',cond:(c,d)=>d.pi===c.owner&&G.p[c.owner].lib.length>=6,text:'dredge 6',resolve(x,done){const c=x.card,i=c.owner;if(c.zone!=='gy')return done();
  const d=C(x.data.card.id);yesno(i,'Dredge 6 instead of that draw: mill six and return Golgari Grave to your hand?',false,y=>{if(!y)return done();if(d&&d.zone==='hand'){undoDraw(i,d);log(`${PN(i)} dredges instead of drawing.`)}const l=G.p[i].lib;for(let k=0;k<6&&l.length;k++)move(C(l[l.length-1]),'gy');move(c,'hand');done()})}}]});

/* 633 · Physics Frog */
S('Physics Frog',{triggers:[{on:'combatDamagePlayer',cond:(c,d)=>d.card.id===c.id,text:'draw a card',resolve(x,done){draw(x.ctrl,1);done()}},{on:'damage',cond:(c,d)=>d.combat&&d.src&&d.src.id===c.id&&d.target.t==='card'&&C(d.target.id)&&is(C(d.target.id),'Planeswalker'),text:'draw a card',resolve(x,done){draw(x.ctrl,1);done()}}],
  abilities:[{label:'Discard a card: gains flying until end of turn',cost:{extra(c,i,cb){const h=G.p[i].hand;if(!h.length)return cb(false);chooseCards(i,'Discard a card.',[...h],1,1,()=>botDiscard(i,1),ids=>{discard(C(ids[0]));cb(true)})}},can:(c,i)=>G.p[i].hand.length>0,ai:false,resolve(x,done){x.card.mods.push({k:'kw',v:'flying',eot:true});done()}},
    {label:'Exile three cards from your graveyard: target flier loses flying; destroy it',cost:{extra(c,i,cb){const g=G.p[i].gy;if(g.length<3)return cb(false);chooseCards(i,'Exile three cards.',[...g],3,3,()=>g.slice(0,3),ids=>{ids.forEach(id=>exile(C(id)));cb(true)})}},can:(c,i)=>G.p[i].gy.length>=3,
      targets:[{desc:'target creature with flying',filter:o=>o.t==='card'&&is(C(o.id),'Creature')&&hasKw(C(o.id),'flying'),ai:s=>bestOpp(s.legal,s.pi)}],ai:true,resolve(x,done){const t=tg(x);if(t){t.mods.push({k:'nokw',v:'flying',eot:true});destroy(t)}done()}}]});

/* 634 · Time Breach */
S('Time Breach',{resolve(x,done){const i=x.ctrl;G.extra.unshift({p:i,breach:true});log(`${PN(i)} will take an extra turn.`);const c=x.card;if(c.zone==='stack'){c.zone='gone';log(`${cname(c)} is removed from the timeline.`)}done()},
  triggers:[{on:'step',zone:'any',cond:(c,d)=>d.step==='upkeep'&&G.turnFlags?.breach&&d.active===c.owner&&!G.turnFlags.breachSet,text:'cast from your graveyard this turn',resolve(x,done){G.turnFlags.breachSet=true;G.p[x.card.owner].gyCastTurn=G.turn;done()}}],});

/* 635 · Barry */
S('Barry',{charMod(s,c,ch){if(s===c){const d=domainOf(c.ctrl)+G.p[c.ctrl].bf.filter(id=>C(id).invented).length;ch.p+=d;ch.tg+=d}},
  triggers:[{on:'etb',self:true,text:'invent a new color and basic land type',resolve(x,done){const names=['Barrylands','Sprawl','Bog of Barry','Barryon'];const n=names[Math.random()*names.length|0];const t=createToken(x.ctrl,'Wastes_',1,{tapped:true,after:k=>{k.invented=n}})[0];log(`${PN(x.ctrl)} invents the color Barry and the basic land type ${n}.`);done()}}],
  note:'The invented land is a colorless basic land token that counts toward Barry’s domain.'});


/* ===== 636–660 ===== */
/* 636 · Fetch // Doggy!!! */
S('Fetch // Doggy!!!',{modes:c=>[{key:'fetch',label:'Cast Fetch {2}{W} (you control a legendary creature or planeswalker)',name:'Fetch',cost:'{2}{W}',can:(cc,i)=>G.p[i].bf.some(id=>{const k=C(id);return chars(k).sup.includes('Legendary')&&(is(k,'Creature')||is(k,'Planeswalker'))}),
    resolve(x,done){searchLibrary(x.ctrl,k=>['Artifact','Creature','Enchantment','Land','Planeswalker','Battle'].some(t=>parseType(defOf(k.name).faces[0].t).types.includes(t))&&mvOf(k)<=3,'bf',()=>done(),{tapped:true})}},
  {key:'doggy',label:'Cast Doggy!!! {W} (omen)',name:'Doggy!!!',cost:'{W}',face:1,resolve(x,done){createToken(x.ctrl,'Isamaru, Hound of Konda (Token)');log('petpetpet');const c=x.card;if(c.zone==='stack'){move(c,'lib');shuffle(G.p[c.owner].lib)}done()}}]});

/* 637 · Bloodborne */
S('Bloodborne',{triggers:[{on:'loseLife',cond:(c,d)=>d.pi===c.ctrl,text:'create a Blood token',resolve(x,done){createToken(x.ctrl,'Blood Token_');done()}},
  {on:'attacks',cond:(c,d)=>C(d.card.id)?.ctrl===c.ctrl&&G.attackers.length===1,text:'Blood is exalted',resolve(x,done){const a=C(x.data.card.id);const n=G.p[x.ctrl].bf.filter(id=>/Blood/.test(C(id).name)).length;if(a&&n)a.mods.push({k:'pt',v:[n,n],eot:true});done()}}]});

/* 638 · _50 Shades of Orzhov */
S('_50 Shades of Orzhov',{});

/* 639 · Repurposed Welder */
registerDef('Ballista Army',{t:'Token Artifact Creature — Construct Army',p:'0',tg:'0',o:'Remove a +1/+1 counter from this creature: It deals 1 damage to any target.'});
S('Ballista Army',{abilities:[{label:'Remove a +1/+1 counter: 1 damage to any target',cost:{extra(c,i,cb){if(!(c.cnt['+1/+1']>0))return cb(false);addCounter(c,'+1/+1',-1);cb(true)}},can:c=>(c.cnt['+1/+1']||0)>0,targets:[anyDmgSpec(1)],ai:(c,i)=>(c.cnt['+1/+1']||0)>2,resolve(x,done){dealDamage(x.card,x.targets[0],1);done()}}]});
S('Repurposed Welder',{triggers:[{on:'attacks',self:true,text:'amass Ballista X',resolve(x,done){const n=G.attackers.filter(id=>C(id)&&C(id).ctrl===x.ctrl).length;let a=G.p[x.ctrl].bf.map(C).find(c=>c.name==='Ballista Army');if(!a)a=createToken(x.ctrl,'Ballista Army')[0];addCounter(a,'+1/+1',n);log(`${PN(x.ctrl)} amasses Ballista ${n}.`);done()}}]});

/* 640 · Urza's Saga in a Nutshell */
S("Urza's Saga in a Nutshell",{resolve(x,done){const i=x.ctrl;draw(i,2);const l=G.p[i].bf.filter(id=>is(C(id),'Land')&&C(id).tapped);chooseCards(i,'Untap up to four lands.',l,0,4,()=>l.slice(0,4),ids=>{ids.forEach(id=>C(id).tapped=false);done()})}});

/* 641 · Agnostic Looting */
S('Agnostic Looting',{resolve(x,done){const i=x.ctrl;yesno(i,'Draw two cards?',true,y=>{if(y)draw(i,2);const h=G.p[i].hand;chooseCards(i,'You may discard two cards.',[...h],0,Math.min(2,h.length),()=>botDiscard(i,Math.min(2,h.length)),ids=>{ids.forEach(id=>discard(C(id)));done()})})}});

/* 642 · Funk Dancing for Self-Defense */
S('Funk Dancing for Self-Defense',{targets:[{desc:'target untapped creature you control',filter:(o,x)=>o.t==='card'&&is(C(o.id),'Creature')&&C(o.id).ctrl===x.ctrl&&!C(o.id).tapped,harm:false,ai:s=>bestOwn(s.legal,s.pi)}],
  resolve(x,done){const t=tg(x);if(!t)return done();const i=x.ctrl;const step=k=>{if(k>=3){t.tapped=false;return done()}chooseTargets(i,[anyDmgSpec(1)],{ctrl:i,label:'Funk Dancing'},o=>{if(o&&o[0])dealDamage(t,o[0],1);step(k+1)})};log(`${cname(t)} funk dances: tap, untap, tap, untap, tap, untap.`);step(0)}});

/* 643 · Panopticon */
S('Panopticon <HC>',{onEnter(c){const i=c.ctrl,z=new Set();if(G.p[i].bf.some(id=>id!==c.id&&C(id).owner===i))z.add('bf');for(const k of ['gy','ex','cmd'])if((G.p[i][k]||[]).length)z.add(k);if(G.stack.some(s=>C(s.src)?.owner===i))z.add('stack');if(z.size<4)c.tapped=true}});

/* 644 · Inquisition of Updog */
registerDef('Updog (card)',{...CUBE.cards['Updog'],m:'{0}',t:'Instant',o:'"What’s Updog?" Nothing much. What’s up with you?'});
S('Updog (card)',{resolve(x,done){log('Nothing much. What’s up with you?');done()}});
S('Inquisition of Updog',{targets:[playerOppSpec],resolve(x,done){const p=x.targets[0].p,h=G.p[p].hand.filter(id=>!is(C(id),'Land')&&mvOf(C(id))<=4);log(`${PN(p)} reveals their hand.`);
  chooseCards(x.ctrl,'Choose a nonland card with mana value 4 or less.',h,h.length?1:0,1,()=>h.length?[h.map(C).sort((a,b)=>mvOf(b)-mvOf(a))[0].id]:[],ids=>{if(ids.length){move(C(ids[0]),'sb');const u=mkCard('Updog (card)',p,'hand');G.p[p].hand.push(u.id);log(`${PN(p)} sideboards it for Updog.`)}done()})}});

/* 645 · The Hurgler */
S('The Hurgler',{charMod(s,c,ch){if(c!==s&&c.ctrl===s.ctrl&&c.att&&ch.p!=null)ch.p+=(s.cry||0)},triggers:[{on:'attacks',self:true,text:'battle cry grows',resolve(x,done){x.card.cry=(x.card.cry||0)+1;log(`The Hurgler's battle cry is now +${x.card.cry}/+0.`);done()}}]});

/* 646 · Mogg Fantastic */
S('Mogg Fantastic',{abilities:[{label:'Sacrifice: 4 damage to target creature or player',cost:{sac:true},targets:[{desc:'target creature or player',filter:o=>o.t==='player'||(o.t==='card'&&is(C(o.id),'Creature')),ai:s=>bestOpp(s.legal,s.pi,c=>chars(c).tg-c.dmg<=4&&botValue(c)>=4)||(G.p[1-s.pi].life<=4?{t:'player',p:1-s.pi}:null)}],ai:(c,i)=>G.p[1-i].life<=4||ownCreatures(1-i).some(k=>chars(k).tg-k.dmg<=4&&botValue(k)>=5),
  resolve(x,done){dealDamage(x.card,x.targets[0],4);done()}}]});

/* 647 · Counterfeit Trading Glorp */
S('Counterfeit Trading Glorp',{onEnter(c){c.cnt.time=1},triggers:[{on:'step',cond:(c,d)=>d.step==='upkeep'&&d.active===c.ctrl,text:'vanishing',resolve(x,done){const c=x.card;addCounter(c,'time',-1);if(!c.cnt.time)sacrifice(c);done()}},
  {on:'etb',self:true,text:'exchange it with a permanent card in a public zone',targets:[{desc:'target permanent card in a public zone',zone:'any',filter:(o,x)=>o.t==='card'&&o.id!==x.src&&['bf','gy','ex'].includes(C(o.id).zone)&&['Artifact','Creature','Enchantment','Land','Planeswalker','Battle'].some(t=>parseType(defOf(C(o.id).name).faces[0].t).types.includes(t)),ai:s=>bestOpp(s.legal,s.pi)||s.legal.find(o=>C(o.id).zone!=='bf')}],
    resolve(x,done){const g=x.card,t=tg(x);if(!t||g.zone!=='bf')return done();const tz=t.zone,tc=t.zone==='bf'?t.ctrl:t.owner,gc=g.ctrl;
      if(tz==='bf'){gainControl(t,gc);if(g.zone==='bf'){const a=G.p[gc].bf;a.splice(a.indexOf(g.id),1);g.ctrl=tc;G.p[tc].bf.push(g.id)}log('They swap controllers.')}else{move(g,tz);t.castEnter=true;enterBf(t,gc);t.castEnter=false;log(`${cname(t)} and the Glorp swap places.`)}done()}}]});

/* 648 · Baby Achilles */
S('Baby Achilles',{protFrom:(c,src)=>!(chars(src).cols.length===1&&chars(src).cols[0]==='B'&&is(src,'Instant')&&mvOf(src)===2)});

/* 649 · The Tree Falling in the Forest … */
const TREEN='The Tree Falling in the Forest That Makes Sure No One is Around to Hear';
S(TREEN,{modes:c=>[{key:'main',label:'Cast {1}{G}{G}',name:'The Tree',cost:'{1}{G}{G}',perm:true},{key:'free',label:'Cast free (a Forest and no witnesses)',name:'The Tree',cost:'',perm:true,can:(cc,i)=>G.p[i].bf.some(id=>chars(C(id)).sub.includes('Forest'))&&!perms().some(k=>is(k,'Creature'))}],
  blockAny:true});

/* 650 · Can We Pretend That Airplanes … */
S('Can We Pretend That Airplanes In The Night Sky Are Like Shooting Stars',{resolve(x,done){const i=x.ctrl;const step=k=>{if(k>=3)return done();const sb=G.p[i].sb;if(!sb.length)return done();
  chooseCards(i,`Wish ${k+1} of 3: choose a card from outside the game (it goes to your hand; you still pay its costs).`,[...sb],0,1,()=>[sb.map(C).sort((a,b)=>mvOf(b)-mvOf(a))[0].id],ids=>{if(ids.length)move(C(ids[0]),'hand');step(k+1)})};step(0)},
  note:'Wished cards go into your hand for you to play normally.'});

/* 651 · Calvin */
S('Calvin',{abilities:[{mana:true,label:'{T}, Pay 1 life: Add {C}',cost:{tap:true},opts:['C'],after(c){lifeChange(c.ctrl,-1)}}],triggers:[{on:'etb',self:true,text:'you may draw a card',resolve(x,done){yesno(x.ctrl,'Draw a card?',true,y=>{if(y)draw(x.ctrl,1);done()})}}]});

/* 652 · Attention */
registerDef('Black Lotus_',{...CUBE.cards['Black Lotus Conjure'],m:'{0}',t:'Artifact',o:'{T}, Sacrifice Black Lotus: Add three mana of any one color.'});
S('Black Lotus_',{abilities:[{mana:true,label:'{T}, Sacrifice: Add three mana of any one color',cost:{tap:true,sac:true},opts:COLORS,amount:3}]});
S('Attention',{resolve(x,done){const i=x.ctrl,l=G.p[i].lib,n=x.x||0,got=[];for(let k=0;k<n&&l.length;k++){const t=C(l[l.length-1]);move(t,'gy');got.push(t)}
  const cc={};for(const c of got)for(const k of chars(c).cols)cc[k]=(cc[k]||0)+1;if(Object.values(cc).some(v=>v>=3)){log('THREE OF A KIND! You win a Black Lotus!');const b=mkCard('Black Lotus_',i,'hand');G.p[i].hand.push(b.id)}
  yesno(i,'Click YES to return a milled card to hand, NO to scry 2.',got.length>0,y=>{if(y&&got.length)return pickOwn(i,'Return a milled card to hand.',got.map(c=>c.id),t=>{if(t)move(t,'hand');done()},false);scry(i,2,done)})}});

/* 653 · fixed him :) */
S('fixed him :)',{triggers:[{on:'etb',self:true,text:'name a nonland card; it says :)',targets:[playerOppSpec],resolve(x,done){const p=x.targets[0].p,h=G.p[p].hand.filter(id=>!is(C(id),'Land'));log(`${PN(x.ctrl)} looks at ${PN(p)}'s hand.`);
  const names=[...new Set([...h.map(id=>C(id).name),...perms().filter(c=>c.ctrl===p&&!is(c,'Land')).map(c=>c.name)])];if(!names.length)return done();
  chooseMode(x.ctrl,'Name a nonland card.',names.map(n=>defOf(n).faces[0].n),0,k=>{(G.smiley=G.smiley||[]).push(names[k]);for(const c of Object.values(G.cards))if(c.name===names[k])c.illegible=true;log(`Cards named ${esc(defOf(names[k]).faces[0].n)} now have ":)" instead of their rules text.`);done()})}}]});

/* 654 · The Illusion of Free Choice */
const illusionSpec={desc:'target creature card with mana value 3 or less in your graveyard',zone:'gy',filter:(o,x)=>o.t==='card'&&C(o.id).zone==='gy'&&C(o.id).owner===x.ctrl&&is(C(o.id),'Creature')&&mvOf(C(o.id))<=3,harm:false,ai:s=>s.legal[0]};
S('The Illusion of Free Choice',{modes:c=>spree('{0}',[{name:'{W}',cost:'{W}',targets:[illusionSpec],fx(x,d){const t=tg(x);if(t&&t.zone==='gy')enterBf(t,x.ctrl,{tapped:true});d()}},{name:'{B}',cost:'{B}',targets:[{...illusionSpec,distinct:true}],fx(x,d){const t=tg(x);if(t&&t.zone==='gy')enterBf(t,x.ctrl,{tapped:true});d()}}],{name:'The Illusion of Free Choice',instant:false})});

/* 655 · Azorius Exclusion Zone */
S('Azorius Exclusion Zone',{onEnter(c){c.tapped=true},abilities:[{mana:true,label:'{T}: Add {B}, {R} or {G}',cost:{tap:true},opts:['B','R','G']},
  {label:'{B/R/G}{B/R/G}, {T}: your opponent can’t cast spells this turn (your turn only)',cost:{mana:'{B/R/G}{B/R/G}',tap:true},can:(c,i)=>G.active===i,ai:false,resolve(x,done){G.p[1-x.ctrl].noSpellsTurn=G.turn;log(`${PN(1-x.ctrl)} can't cast spells this turn.`);done()}}]});

/* 656 · the guy who died and made you king */
S('the guy who died and made you king',{triggers:[{on:'dies',self:true,text:'you become the monarch',resolve(x,done){G.monarch=x.ctrl;G.lionKing=false;log(`${PN(x.ctrl)} becomes the monarch.`);done()}}]});

/* 657 · Your Phyrexiankin Boyfriend … */
const BFN=CUBE.list.find(n=>n.startsWith('Your Phyrexiankin Boyfriend'));
S(BFN,{costMod(s,i,c,k){if(c.zone==='bf')return k;return{...k,h:[...k.h,['W','PH']]}}});

/* 658 · GOT THAT JONG IN ME */
S('GOT THAT JONG IN ME',{resolve(x,done){const i=x.ctrl;for(let k=0;k<13;k++){const o=mkCard('Orphan',i,'hand');G.p[i].hand.push(o.id)}log(`${PN(i)} draws the heavenly hand: thirteen Orphans.`);done()}});

/* 659 · Rushbringer */
S('Rushbringer',{charMod(s,c,ch){if(ch.types.includes('Creature'))ch.kw.add('haste')},note:'All creatures have haste.'});

/* 660 · Ancestral Triceratops */
S('Ancestral Triceratops',{triggers:['attacks','blocks'].map(ev=>({on:ev,self:true,text:'draw three cards',resolve(x,done){draw(x.ctrl,3);done()}}))});


/* ===== 661–685 ===== */
/* 661 · J */
S('J',{abilities:[{zone:'hand',label:'Augment {1}{U}: combine it with target creature you control',cost:{mana:'{1}{U}'},sorcery:true,targets:[{desc:'target creature you control',filter:(o,x)=>o.t==='card'&&is(C(o.id),'Creature')&&C(o.id).ctrl===x.ctrl,harm:false,ai:s=>bestOwn(s.legal,s.pi)}],ai:true,
  resolve(x,done){const t=tg(x),j=x.card;if(!t||j.zone!=='hand')return done();move(j,'gone');t.mods.push({k:'pt',v:[1,1]});log(`${cname(j)} combines with ${cname(t)}.`);draw(x.ctrl,1);done()}}],
  note:'Combining gives the host +1/+1 and draws a card; the half-finished trigger text does nothing.'});

/* 662 · The Only Guy … Maps Aren't Single-Use */
const ONLYGUY="The Only Guy in the Whole Multiverse Who Figured Out That Maps Aren't Single-Use";
S(ONLYGUY,{triggers:[{on:'etb',self:true,text:'create a Map token',resolve(x,done){createToken(x.ctrl,'Map Token_');done()}}],
  grant(s,c){if(c.name!=='Map Token_'||c.ctrl!==s.ctrl)return[];return[{label:`{1}, {T}: ${chars(s).name.slice(0,20)}… explores (no sacrifice)`,cost:{mana:'{1}',tap:true},sorcery:true,ai:true,resolve(x,done){if(s.zone==='bf')explore(s,done);else done()}}]}});

/* 663 · Vendor of So-Called "Benalish Glass" … */
const VENDOR=CUBE.list.find(n=>n.startsWith('Vendor of So-Called'));
const junkify=t=>{t.became='Junk Token_';t.mods.push({k:'types',v:['Artifact'],sub:['Junk']});log(`${cname(t)} is Junk.`)};
S(VENDOR,{triggers:[{on:'etb',self:true,text:'target artifact or enchantment is Junk',targets:[{...moxSpec,optional:true}],resolve(x,done){const t=tg(x);if(t)junkify(t);G.junkNext={turn:G.turn};done()}},
  {on:'etb',cond:(c,d)=>G.junkNext&&G.junkNext.turn===G.turn&&d.card.id!==c.id&&(is(C(d.card.id),'Artifact')||is(C(d.card.id),'Enchantment')),text:'it enters as Junk',resolve(x,done){G.junkNext=null;const e=C(x.data.card.id);if(e&&e.zone==='bf')junkify(e);done()}}]});

/* 664 · Gut */
S('Gut',{targets:[{desc:'target creature or artifact',filter:o=>o.t==='card'&&(is(C(o.id),'Creature')||is(C(o.id),'Artifact')),ai:s=>bestOpp(s.legal,s.pi)}],aiSkip:()=>false,
  resolve(x,done){const t=tg(x);if(t){const p=t.ctrl;sacrifice(t);const s=createToken(p,'Skeleton Token____',1,{tapped:true})[0];if(G.active===p&&['attack','block'].includes(STEPS[G.step]?.id)){s.att=true;s.atkTarget={t:'player',p:1-p};G.attackers.push(s.id)}else{log(`${cname(s)} attacks right now.`);return miniCombat(p,[s.id],()=>{draw(x.ctrl,1);done()})}}draw(x.ctrl,1);done()}});

/* 665 · Your Mom's Friend, at the Grocery Store */
S("Your Mom's Friend, at the Grocery Store",{triggers:[{on:'etb',self:true,cond:c=>c.prevZone!=='ex',text:'Time Stretch',targets:[{...T.player,harm:false,ai:s=>({t:'player',p:s.pi})}],resolve(x,done){const p=x.targets[0].p;G.extra.unshift({p},{p});log(`${PN(p)} will take two extra turns.`);done()}}]});

/* 666 · ouroboroid.exe */
function proliferate(i){for(const c of perms()){for(const k of Object.keys(c.cnt||{})){if(!(c.cnt[k]>0))continue;const good=k!=='-1/-1'&&k!=='stun';if((c.ctrl===i)===good)addCounter(c,k,1)}}}
S('ouroboroid.exe',{triggers:[{on:'etb',self:true,text:'+1/+1 counters on yours, -1/-1 counters on theirs',resolve(x,done){for(const c of perms().filter(c=>is(c,'Creature')))addCounter(c,c.ctrl===x.ctrl?'+1/+1':'-1/-1');done()}},
  {on:'damage',cond:(c,d)=>d.src&&d.src.id===c.id&&G.active===c.ctrl&&d.n>0,text:'proliferate-link',resolve(x,done){const i=x.ctrl,n=x.data.n;const l=perms().filter(c=>Object.values(c.cnt||{}).some(v=>v>0)).map(c=>c.id);if(!l.length)return done();
    chooseCards(i,`Proliferate-link: choose things with counters; each gets ${n} more of each counter.`,l,0,l.length,()=>l.filter(id=>{const c=C(id);return Object.keys(c.cnt).some(k=>c.cnt[k]>0&&((c.ctrl===i)===(k!=='-1/-1'&&k!=='stun')))}),ids=>{for(const id of ids){const c=C(id);for(const k of Object.keys(c.cnt))if(c.cnt[k]>0)addCounter(c,k,n)}log(`${PN(i)} proliferates ${n} time${n===1?'':'s'}.`);checkSBA();done()})}}]});

/* 667 · Self Care */
S('Self Care',{targets:[{...T.creature,harm:false,ai:s=>bestOwn(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(!t)return done();log(`${cname(t)} explores itself.`);if(is(t,'Land')){bounce(t);return done()}addCounter(t,'+1/+1');
  chooseMode(x.ctrl,`Put ${chars(t).name} on top of its owner's library, into their graveyard, or leave it?`,['Leave it','Top of library','Graveyard'],t.ctrl===x.ctrl?0:1,k=>{if(k===1)move(t,'lib');else if(k===2)move(t,'gy');done()})}});

/* 668 · My Son Crump Who Has Every Disease */
S('My Son Crump Who Has Every Disease',{triggers:[{on:'etb',cond:(c,d)=>d.card.id!==c.id&&C(d.card.id).ctrl===c.ctrl&&is(C(d.card.id),'Creature'),text:'he takes the summoning sickness',resolve(x,done){const e=C(x.data.card.id);if(e)e.sick=false;x.card.sick=true;done()}}]});

/* 669 · Black Bear_ */
S('Black Bear_',{triggers:[{on:'etb',self:true,text:'choose one',resolve(x,done){const i=x.ctrl;chooseMode(i,'Black Bear: choose one.',['Discard two cards','Lose 4 life','This creature is a 2/2'],G.p[i].hand.length>=4?0:G.p[i].life>12?1:2,k=>{
  if(k===0){const h=G.p[i].hand,n=Math.min(2,h.length);return chooseCards(i,`Discard ${n} cards.`,[...h],n,n,()=>botDiscard(i,n),ids=>{ids.forEach(id=>discard(C(id)));done()})}if(k===1)lifeChange(i,-4);else x.card.base={p:2,tg:2};done()})}}]});

/* 670 · Infinite Mummy Factory */
S('Infinite Mummy Factory',{abilities:[{mana:true,label:'{T}, Sacrifice: Add one mana of any color',cost:{tap:true,sac:true},opts:COLORS},
  {zone:'gy',label:'Eternalize {3}{B}{B}: a 4/4 black Zombie copy, and it returns tapped',cost:{mana:'{3}{B}{B}'},sorcery:true,ai:true,resolve(x,done){const c=x.card;if(c.zone!=='gy')return done();exile(c);
    createToken(x.ctrl,'Infinite Mummy Factory',1,{base:{p:4,tg:4},mods:[{k:'addtypes',v:['Creature']},{k:'color',v:['B']}]});enterBf(c,x.ctrl,{tapped:true});done()}}]});

/* 671 · Everywhere EXCEPT Where You're Actually Trying to Go */
S("Everywhere EXCEPT Where You're Actually Trying to Go",{asEnters(c,i,go){const p=1-i;const want=G.p[i].hand.flatMap(id=>colorsOfCost(face(C(id)).m));const best=want.length?want.sort((a,b)=>want.filter(x=>x===b).length-want.filter(x=>x===a).length)[0]:'W';
    chooseMode(p,`${cname(c)}: choose a color (its controller can't add it).`,COLORS.map(k=>`{${k}}`),COLORS.indexOf(best),k=>{c.notColor=COLORS[k];log(`${PN(p)} chooses {${COLORS[k]}}.`);go()})},
  mana:c=>c.zone==='bf'?[{tap:true,opts:COLORS.filter(k=>k!==c.notColor)}]:[]});

/* 672 · Hellscube is a community … */
const HCC=CUBE.list.find(n=>n.startsWith('Hellscube is a community'));
S(HCC,{abilities:[{mana:true,label:'{T}: Add {C}{C}',cost:{tap:true},opts:['C'],amount:2}]});

/* 673 · look land */
S('look land',{onEnter(c){c.tapped=true},triggers:[{on:'etb',self:true,text:'look at top card; if not gruul it die',resolve(x,done){const l=G.p[x.ctrl].lib;if(!l.length)return done();const t=C(l[l.length-1]);const g=chars(t).cols.some(k=>k==='R'||k==='G');
  yesno(x.ctrl,`Top card is ${chars(t).name}. Is it gruul?`,g,y=>{if(!y){move(t,'gy');log(`${cname(t)} die.`)}done()})}}],
  abilities:[{mana:true,label:'{T} for {R} or {G}',cost:{tap:true},opts:['R','G']}]});

/* 674 · Bongus's Divining Crop */
S("Bongus's Divining Crop",{onEnter(c){c.tapped=true},triggers:[{on:'etb',self:true,text:'look at the top three and reorder them',resolve(x,done){const i=x.ctrl,l=G.p[i].lib,top=l.slice(-3).reverse();if(!top.length)return done();
  ask(i,{kind:'order',prompt:'Put them back in any order (first = top).',cards:top,ai:()=>top},ord=>{ord=ord||top;for(const id of top)l.splice(l.indexOf(id),1);for(const id of [...ord].reverse())l.push(id);done()})}}]});

/* 675 · Homer, the Simpson */
const donut=(x,done)=>{createToken(x.ctrl,'Food Token_');done()};
S('Homer, the Simpson',{triggers:[{on:'etb',self:true,text:'create a Donut',resolve:donut},{on:'attacks',self:true,text:'create a Donut',resolve:donut}],
  abilities:[{label:'Sacrifice a Food: +1/+1 counter on each creature you control',cost:{extra(c,i,cb){const f=G.p[i].bf.filter(id=>chars(C(id)).sub.includes('Food')||/Food/.test(C(id).name));pickOwn(i,'Sacrifice a Food.',f,x=>{if(!x)return cb(false);sacrifice(x);cb(true)})}},
    can:(c,i)=>G.p[i].bf.some(id=>/Food/.test(C(id).name)),ai:(c,i)=>ownCreatures(i).length>=3,resolve(x,done){for(const k of ownCreatures(x.ctrl))addCounter(k,'+1/+1');done()}}],note:'Homer has no power or toughness.'});

/* 676 · Jace */
S('Jace',{abilities:SCRIPTS['Jace (token)'].abilities});

/* 677 · Danishing Light */
S('Food_',{abilities:[foodAb]});
S('Needleverge Pathway_',{});
S('Danishing Light',{flash:true,triggers:[{on:'etb',self:true,text:'create a Food; exile another nonland permanent until it leaves',targets:[{...T.nonland,desc:'another target nonland permanent',filter:(o,x)=>o.t==='card'&&!is(C(o.id),'Land')&&o.id!==x.src,ai:s=>bestOpp(s.legal,s.pi)}],
  resolve(x,done){const f=createToken(x.ctrl,'Food_')[0];const t=tg(x);if(t){exile(t);const id=t.id,fid=f.id,i=x.ctrl;delayed(x.card,i,'Danishing Light','ltb',(y,d)=>{const k=C(id);if(k.zone==='ex')enterBf(k,k.owner);createToken(i,'Needleverge Pathway_');d()},d=>d.card.id===fid)}done()}}]});

/* 678 · Gruul Ultimatum */
S('Gruul Ultimatum',{uncounterable:true});

/* 679 · Mass of Will // Acceleration of Will */
const accelRes=(x,done)=>{counter(x.targets[0].sid,'Acceleration of Will');done()};
S('Mass of Will // Acceleration of Will',{modes:c=>[{key:'mass',label:'Cast Mass of Will {0}',name:'Mass of Will',cost:'{0}',instant:true,aiSkip:()=>true,resolve(x,done){log('Mass of Will has no effect on its own.');done()}},
  {key:'acc',label:'Cast Acceleration of Will {3}{U}{U}',name:'Acceleration of Will',cost:'{3}{U}{U}',instant:true,face:1,targets:[groundSpec],aiCounter:(c,i)=>oppSpellOnStack(i),resolve:accelRes},
  {key:'fuse',label:'Fuse: pay 1 life and exile a blue card instead',name:'Mass of Will // Acceleration of Will',cost:'',instant:true,targets:[groundSpec],aiCounter:(c,i)=>oppSpellOnStack(i),resolve:accelRes,
    can:(cc,i)=>G.p[i].hand.some(id=>id!==cc.id&&chars(C(id)).cols.includes('U')),extraCost(cc,i,cb){const r=G.p[i].hand.filter(id=>id!==cc.id&&chars(C(id)).cols.includes('U'));pickOwn(i,'Exile a blue card from your hand.',r,x=>{if(!x)return cb(false);exile(x);lifeChange(i,-1);cb(true)})}}]});

/* 680 · Suspiciously Humanoid Dimir Base */
S('Suspiciously Humanoid Dimir Base',{onEnter(c){if(!G.p.some(p=>p.gy.length>=7))c.tapped=true},abilities:[{mana:true,label:'{T}: Add {U} or {B}',cost:{tap:true},opts:['U','B']},
  {label:'{U}{U}{B}{B}: becomes a copy of target permanent card in your graveyard until end of turn',cost:{mana:'{U}{U}{B}{B}'},targets:[{desc:'target permanent card in your graveyard',zone:'gy',filter:(o,x)=>o.t==='card'&&C(o.id).zone==='gy'&&C(o.id).owner===x.ctrl&&!is(C(o.id),'Instant')&&!is(C(o.id),'Sorcery'),harm:false,ai:s=>s.legal[0]}],ai:false,
    resolve(x,done){const t=tg(x),c=x.card;if(t&&c.zone==='bf'){c.became=t.name;c.lazavTurn=G.turn;log(`Lazav becomes ${cname(c)}.`);delayed(c,x.ctrl,'Lazav','step',(y,d)=>{if(c.lazavTurn===G.turn)c.became=null;d()},d=>d.step==='cleanup')}done()}}]});

/* 681 · Math of God */
S('Math of God',{aiSkip:(c,i)=>ownCreatures(i).length>=ownCreatures(1-i).length,resolve(x,done){for(const c of perms().filter(c=>is(c,'Creature'))){c.base={p:0,tg:0};c.mods=c.mods.filter(m=>m.k!=='setpt');c.regen=0}log('All creatures are derived. Their printed numbers become 0.');done()}});

/* 682 · Freeanimate */
const freeSpec={desc:'target creature card in a graveyard',zone:'gy',filter:o=>o.t==='card'&&C(o.id).zone==='gy'&&is(C(o.id),'Creature'),harm:false,ai:s=>s.legal.sort((a,b)=>mvOf(C(b.id))-mvOf(C(a.id)))[0]};
S('Freeanimate',{modes:c=>[{key:'main',label:'Cast Freeanimate {2}{B}{B}',cost:'{2}{B}{B}',targets:[freeSpec],resolve(x,done){const t=tg(x);if(t&&t.zone==='gy')enterBf(t,x.ctrl);done()}},
  {key:'alt',label:'Exile a black card instead (lose life equal to its mana value)',name:'Freeanimate',cost:'',targets:[freeSpec],can:(cc,i)=>G.p[i].hand.some(id=>id!==cc.id&&chars(C(id)).cols.includes('B')),
    extraCost(cc,i,cb){const r=G.p[i].hand.filter(id=>id!==cc.id&&chars(C(id)).cols.includes('B'));pickOwn(i,'Exile a black card from your hand.',r,x=>{if(!x)return cb(false);exile(x);cb(true)})},
    resolve(x,done){const t=tg(x);if(t&&t.zone==='gy'){enterBf(t,x.ctrl);lifeChange(x.ctrl,-mvOf(t))}done()}}]});

/* 683 · Ignoring the Fine Print on Your Preapproved Blood Mortgage */
S('Ignoring the Fine Print on Your Preapproved Blood Mortgage',{aiSkip:(c,i)=>G.p[i].life<15,resolve(x,done){const i=x.ctrl;draw(i,5);G.p[i].mortgages=(G.p[i].mortgages||0)+1;
  if(G.p[i].mortgages===1)delayed(x.card,i,'Blood Mortgage','step',(y,d)=>{const p=G.p[i];p.mortAge=(p.mortAge||0)+p.mortgages;lifeChange(i,-p.mortAge,'cumulative upkeep');d()},d=>d.step==='upkeep'&&d.active===i,false);
  log(`${PN(i)} gains "Cumulative upkeep — Pay 1 life."`);done()}});

/* 684 · Mysterious Country */
S('Mysterious Country',{abilities:[{mana:true,label:'{T}: Add {W}, {U} or {Pink}',cost:{tap:true},opts:['W','U','Pink']}]});

/* 685 · Sazh's Pukeko */
S("Sazh's Pukeko",{triggers:[{on:'etb',cond:(c,d)=>{const e=C(d.card.id);return e.ctrl===c.ctrl&&is(e,'Land')},text:'landfall: +1/+1 counter',resolve(x,done){addCounter(x.card,'+1/+1');done()}}]});


/* ===== 686–710 ===== */
/* 686 · Harold and the Purple Crayon */
registerDef('Crayon_',{...CUBE.cards['Crayon'],t:'Token Artifact — Crayon',c:['P'],o:'{T}, Sacrifice Crayon: You may cast target permanent card from your sideboard; you may spend mana as though it were mana of any color. (Ignore timing restrictions.)'});
S('Crayon_',{abilities:[{label:'{T}, Sacrifice: cast a permanent card from your sideboard (any-color mana, any time)',cost:{tap:true,sac:true},can:(c,i)=>G.p[i].sb.some(id=>!is(C(id),'Instant')&&!is(C(id),'Sorcery')&&canPay(i,{g:mvOf(C(id)),c:[],h:[],x:0})),ai:(c,i)=>sorcerySpeed(i),
  resolve(x,done){const i=x.ctrl,o=G.p[i].sb.filter(id=>!is(C(id),'Instant')&&!is(C(id),'Sorcery')&&canPay(i,{g:mvOf(C(id)),c:[],h:[],x:0}));pickOwn(i,'Cast a permanent card from your sideboard.',o,t=>{if(!t)return done();if(!pay(i,{g:mvOf(t),c:[],h:[],x:0}))return done();move(t,'hand');freeCast(i,t,()=>done())},false)}}]});
S('Harold and the Purple Crayon',{triggers:[{on:'etb',self:true,text:'create a Crayon',resolve(x,done){createToken(x.ctrl,'Crayon_');done()}}]});

/* 687 · A Snake Walks Into a Bar */
S('A Snake Walks Into a Bar',{targets:[{...T.creature,optional:true,harm:false,ai:s=>bestOwn(s.legal,s.pi)}],resolve(x,done){const t=tg(x),i=x.ctrl,turn=G.turn;if(t)t.mods.push({k:'unblockable',eot:true});const seen=new Set();
  delayed(x.card,i,'A Snake Walks Into a Bar','damage',(y,d)=>{draw(i,1);d()},d=>{if(G.turn!==turn||!d.src||!C(d.src.id)||C(d.src.id).ctrl!==i||!is(C(d.src.id),'Creature')||seen.has(d.src.id))return false;seen.add(d.src.id);return true},false);done()}});

/* 688 · Neboola */
S('Neboola',{asEnters(c,i,go){yesno(i,'Have Neboola enter tapped (it stuns a creature)?',ownCreatures(1-i).length>0,y=>{c.nebTapped=y;go()})},onEnter(c){if(c.nebTapped)c.tapped=true},
  triggers:[{on:'etb',self:true,cond:c=>c.nebTapped,text:'stun target creature',targets:[{...T.creature,ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){x.card.nebTapped=false;const t=tg(x);if(t){t.tapped=true;addCounter(t,'stun');if(x.card.zone==='bf')addCounter(x.card,'stun');log(`${cname(t)} is stunned and deals one back.`)}done()}}]});

/* 689 · Gut Found a Cannon // FIRE!!! */
S('Gut Found a Cannon // FIRE!!!',{triggers:[{on:'attacks',cond:(c,d)=>C(d.card.id)?.ctrl===c.ctrl&&c.loadTurn!==G.turn,text:'load the cannon',resolve(x,done){const c=x.card,i=x.ctrl;c.loadTurn=G.turn;const o=G.p[i].bf.filter(id=>id!==c.id&&(is(C(id),'Creature')||is(C(id),'Artifact'))&&!C(id).att);
  chooseCards(i,'You may load a creature or artifact into the cannon.',o,0,1,()=>o.map(C).filter(k=>k.token).slice(0,1).map(k=>k.id),ids=>{if(!ids.length)return done();const t=C(ids[0]);t.noUntap=true;c.cannon=t.id;c.prepared=Math.max(1,c.prepared||0);log(`${cname(t)} is loaded into the cannon. Gut is prepared.`);done()})}}],
  prep:{cost:'{R}',targets:[anyDmgSpec(4)],ai:c=>!!c.cannon,resolve(x,done){const t=C(x.card.cannon);if(!t||t.zone!=='bf'){log('The cannon is empty.');return done()}dealDamage(t,x.targets[0],2+mvOf(t));sacrifice(t);x.card.cannon=null;done()}}});

/* 690 · Town That Isn't Big Enough */
S("Town That Isn't Big Enough",{onEnter(c){c.tapped=true},triggers:[{on:'etb',self:true,text:'you may have it fight target creature',targets:[{...T.creature,optional:true,ai:s=>bestOpp(s.legal,s.pi,k=>chars(k).tg<=3)||null}],
  resolve(x,done){const t=tg(x),c=x.card;if(!t||c.zone!=='bf')return done();dealDamage(c,{t:'card',id:t.id},3);const back=Math.max(0,chars(t).p||0);if(back>=1){log(`${cname(c)} takes ${back} damage and dies.`);destroy(c)}done()}}],note:'It fights as a 3/1.'});

/* 691 · Swordfish of Fire and Ice */
const swordTrig=(i,src,done)=>chooseTargets(i,[anyDmgSpec(2)],{ctrl:i,label:'Swordfish'},t=>{if(t&&t[0])dealDamage(src,t[0],2);draw(i,1);done()});
S('Swordfish of Fire and Ice',{noEquip:true,protFrom:(c,src)=>c.attached==null&&chars(src).cols.some(k=>k==='R'||k==='U'),
  charMod(s,c,ch){if(s===c&&s.attached!=null)ch.types=ch.types.filter(t=>t!=='Creature');if(s.attached===c.id&&ch.p!=null){ch.p+=2;ch.tg+=2}},
  triggers:[{on:'combatDamagePlayer',cond:(c,d)=>d.card.id===c.id||(c.attached!=null&&d.card.id===c.attached),text:'2 damage to any target and draw',resolve(x,done){swordTrig(x.ctrl,x.card,done)}}],
  abilities:[{label:'Reconfigure {2}: attach to target creature you control',cost:{mana:'{2}'},sorcery:true,can:c=>c.attached==null,targets:[{desc:'target creature you control',filter:(o,x)=>o.t==='card'&&is(C(o.id),'Creature')&&C(o.id).ctrl===x.ctrl&&o.id!==x.src,harm:false,ai:s=>bestOwn(s.legal,s.pi)}],ai:true,resolve(x,done){const t=tg(x);if(t){x.card.attached=t.id;log(`${cname(x.card)} is attached to ${cname(t)}.`)}done()}},
    {label:'Reconfigure {2}: unattach',cost:{mana:'{2}'},sorcery:true,can:c=>c.attached!=null,ai:false,resolve(x,done){x.card.attached=null;done()}}],
  protEquipped:(e,src)=>chars(src).cols.some(k=>k==='R'||k==='U')});

/* 692 · Coalstone Caverns */
registerDef('Canary_',{...CUBE.cards['Canary'],t:'Token Creature — Bird',p:'1',tg:'1',c:[],o:'Flying, haste'});
S('Coalstone Caverns',{opening:c=>G.first!==c.owner,onOpening(c,i){createToken(1-i,'Canary_');log(`${PN(1-i)} is gifted a Canary.`)},
  mana:c=>c.zone==='bf'?[{tap:true,opts:G.p[1-c.ctrl].bf.some(id=>chars(C(id)).sub.includes('Bird'))?COLORS:['B']}]:[]});

/* 693 · Boom Tender */
S('Boom Tender',{abilities:[{mana:true,label:'Livid — {T}: Add {R} for each 1 damage dealt to players this turn',cost:{tap:true},opts:['R'],can:()=>G.pdmg&&G.pdmg.turn===G.turn&&G.pdmg.n>0,produce(c,i){addMana(i,'R',G.pdmg.n)},produceLabel:'{R} per damage'}]});

/* 694 · Jird */
const suspendAb={zone:'hand',label:'Suspend 2—{4}',cost:{mana:'{4}'},sorcery:true,can:c=>c.jirded,ai:true,resolve(x,done){const c=x.card;if(c.zone!=='hand')return done();exile(c,'(suspended)');c.cnt.time=2;c.suspended=true;done()}};
(()=>{const ab0=abilities;abilities=function(c){const o=ab0(c);if(c.zone==='hand'&&c.jirded&&!o.includes(suspendAb))o.push(suspendAb);return o}})();
S('Jird',{triggers:[{on:'etb',self:true,text:'a card in their hand gets suspend 2—{4}',targets:[playerOppSpec],resolve(x,done){const p=x.targets[0].p,h=G.p[p].hand.filter(id=>!is(C(id),'Land'));log(`${PN(x.ctrl)} looks at ${PN(p)}'s hand.`);
    chooseCards(x.ctrl,'Choose a card: it loses its mana cost and gains suspend 2—{4}.',h,h.length?1:0,1,()=>h.length?[h.map(C).sort((a,b)=>mvOf(b)-mvOf(a))[0].id]:[],ids=>{if(ids.length){C(ids[0]).jirded=true;log(`${cname(C(ids[0]))} loses its mana cost.`)}done()})}},
  {on:'combatDamagePlayer',cond:(c,d)=>d.card.id===c.id,text:'fateseal 1',resolve(x,done){const p=x.data.player,l=G.p[p].lib;if(!l.length)return done();const t=C(l[l.length-1]);chooseMode(x.ctrl,`Fateseal: ${chars(t).name}.`,['Keep on top','Bottom'],is(t,'Land')?0:1,k=>{if(k)move(t,'lib',null,false);done()})}},
  {on:'step',zone:'any',cond:(c,d)=>d.step==='upkeep'&&c.zone!=='stack'&&c.jirdRun!==G.turn&&Object.values(G.cards).some(k=>k.suspended&&k.zone==='ex'&&k.owner===d.active),text:'remove time counters',resolve(x,done){x.card.jirdRun=G.turn;
    const ks=Object.values(G.cards).filter(k=>k.suspended&&k.zone==='ex'&&k.owner===G.active);const step=j=>{if(j>=ks.length)return done();const k=ks[j];addCounter(k,'time',-1);if(k.cnt.time)return step(j+1);k.suspended=false;k.jirded=false;const a=G.p[k.owner].ex;a.splice(a.indexOf(k.id),1);k.zone='hand';G.p[k.owner].hand.push(k.id);freeCast(k.owner,k,()=>{step(j+1)})};step(0)}}],
  restrict(s,kind,ctx){if(kind==='cast'&&ctx.card&&ctx.card.jirded&&ctx.card.zone==='hand')return false}});

/* 695 · Gavony Township <HC> */
S('Gavony Township <HC>',{onEnter(c){c.tapped=true},abilities:[{mana:true,label:'{T}: Add {G} or {W}',cost:{tap:true},opts:['G','W']},{label:'{2}{G}{W}: Crew Gavony Township',cost:{mana:'{2}{G}{W}'},ai:(c,i)=>sorcerySpeed(i)&&!c.tapped,resolve(x,done){x.card.mods.push({k:'addtypes',v:['Creature'],eot:true});log(`${cname(x.card)} is crewed.`);done()}}],
  triggers:[{on:'attacks',self:true,text:'+1/+1 counter on each creature you control',resolve(x,done){for(const k of ownCreatures(x.ctrl))addCounter(k,'+1/+1');done()}}]});

/* 696 · Doctor Takahashi, Ph.D. */
S('Doctor Takahashi, Ph.D.',{modeMod(s,c,modes){if(c.zone!=='hand'||c.owner!==s.ctrl||!parseType(defOf(c.name).faces[0].t).types.includes('Creature'))return modes;
  return[...modes,{key:'landdrop',label:'Play it as your land drop',name:chars(c).name,cost:'',perm:true,can:(cc,i)=>sorcerySpeed(i)&&G.landsPlayed<landLimit(i),extraCost(cc,i,cb){G.landsPlayed++;cb(true)}}]},
  triggers:[{on:'etb',cond:(c,d)=>{const e=C(d.card.id);return is(e,'Creature')&&mvOf(e)>=5},text:'its controller sacrifices creatures',resolve(x,done){const e=C(x.data.card.id),p=e.ctrl,n=mvOf(e)>=7?2:1;const step=k=>{if(k>=n)return done();pickOwn(p,'Sacrifice a creature.',G.p[p].bf.filter(id=>is(C(id),'Creature')),t=>{if(t)sacrifice(t);step(k+1)})};step(0)}}]});

/* 697 · tuaryMor groundUnder */
S('tuaryMor groundUnder',{onEnter(c){c.tapped=true},triggers:[{on:'etb',self:true,text:'veilsur 1',resolve(x,done){const g=G.p[x.ctrl].gy;if(!g.length)return done();const t=C(g[Math.random()*g.length|0]);yesno(x.ctrl,`Veilsur: put ${chars(t).name} on top of your library?`,!is(t,'Land'),y=>{if(y)move(t,'lib');done()})}}]});

/* 698 · Boseiju, Who */
S('Boseiju, Who',{onEnter(c){c.tapped=true},abilities:[{label:'{1}{W}{B}{G}, {T}: endure 1',cost:{mana:'{1}{W}{B}{G}',tap:true},ai:true,resolve(x,done){chooseMode(x.ctrl,'Endure 1:',['Put a +1/+1 counter on it','Create a 1/1 white Spirit'],1,k=>{if(k)createToken(x.ctrl,'Spirit Token__');else addCounter(x.card,'+1/+1');done()})}}]});

/* 699 · Aura Loss */
S('Aura Loss',{targets:[{desc:'target creature or enchantment',filter:o=>o.t==='card'&&(is(C(o.id),'Creature')||is(C(o.id),'Enchantment')),ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(t){t.mods.push({k:'types',v:['Enchantment'],sub:['Aura']});log(`${cname(t)} becomes an Aura with nothing to enchant.`);move(t,'gy')}lifeChange(0,-2);lifeChange(1,-2);done()}});

/* 700 · Frantic Perch */
S('Frantic Perch',{resolve(x,done){const i=x.ctrl,turn=G.turn;delayed(x.card,i,'Frantic Perch','etb',(y,d)=>{const l=G.p[i].bf.map(C).find(k=>is(k,'Land')&&k.tapped);if(l){l.tapped=false;log(`${cname(l)} untaps.`)}d()},d=>G.turn===turn&&chars(C(d.card.id)).sub.includes('Fish'),false);
  const step=k=>{if(k>=3)return done();chooseMode(i,`Go fish (${k+1}/3):`,['Draw a card','Create a 1/1 blue Fish'],1,m=>{if(m)createToken(i,'Fish Token_');else draw(i,1);step(k+1)})};step(0)}});

/* 701 · Mana Weaver */
S('Mana Weaver',{triggers:[{on:'etb',self:true,text:'exile any number of lands into a face-up pile',resolve(x,done){const i=x.ctrl;searchLibrary(i,c=>is(c,'Land'),'ex',ids=>{x.card.pile=[...(ids||[])];done()},{max:60,prompt:'Search for any number of land cards to exile face up.'})}}],
  abilities:[{label:'Sneak a card from the pile onto the top of your library',cost:{},can:c=>(c.pile||[]).some(id=>C(id).zone==='ex'),ai:(c,i)=>G.active===i&&STEPS[G.step]?.id==='upkeep'&&G.p[i].hand.filter(id=>is(C(id),'Land')).length===0,
    instantEffect(c,i,t,done){const p=(c.pile||[]).filter(id=>C(id).zone==='ex');pickOwn(i,'Choose a card from the pile.',p,k=>{if(k)move(k,'lib');done()},false)}}]});

/* 702 · Arbitrary Creature Execution */
S('Arbitrary Creature Execution',{targets:[{...T.creature,ai:s=>bestOpp(s.legal,s.pi,c=>!hasKw(c,'flash'))}],resolve(x,done){const t=tg(x);if(!t)return done();const busy=G.stack.length>0;
  if(busy&&!hasKw(t,'flash')&&!is(t,'Instant')){exile(t,'(executed)');return done()}const o=t.owner;log(`${cname(t)} goes onto the stack and resolves again.`);move(t,'hand');freeCast(o,t,()=>done())},
  note:'With nothing else on the stack, the creature is recast for free by its owner.'});

/* 703 · harm */
S('harm',{modes:c=>[{key:'a',label:'Boros harm: 4 damage to target player or planeswalker',name:'harm',cost:'{1}{R}{R}',instant:true,targets:[{desc:'target player or planeswalker',filter:o=>o.t==='player'||(o.t==='card'&&is(C(o.id),'Planeswalker')),ai:s=>({t:'player',p:1-s.pi})}],resolve(x,done){dealDamage(x.card,x.targets[0],4);done()}},
  {key:'b',label:'Darigaaz’s harm: 3 damage to any target',name:'harm',cost:'{1}{R}{R}',instant:true,targets:[anyDmgSpec(3)],resolve(x,done){dealDamage(x.card,x.targets[0],3);done()}},
  {key:'c',label:'Jund harm: 2 damage to each creature',name:'harm',cost:'{1}{R}{R}',instant:true,aiSkip:(cc,i)=>ownCreatures(i).length>=ownCreatures(1-i).length,resolve(x,done){for(const k of perms().filter(k=>is(k,'Creature')))dealDamage(x.card,{t:'card',id:k.id},2);done()}}]});

/* 704 · Bork From Below */
registerDef('Construct_',{...CUBE.cards['Construct'],t:'Token Artifact Creature — Construct',p:'1',tg:'1',o:''});
S('Bork From Below',{targets:[playerOppSpec],resolve(x,done){const p=x.targets[0].p,h=G.p[p].hand.filter(id=>!is(C(id),'Land'));log(`${PN(p)} reveals their hand.`);
  chooseCards(x.ctrl,'Choose a nonland card to discard.',h,h.length?1:0,1,()=>h.length?[h.map(C).sort((a,b)=>mvOf(b)-mvOf(a))[0].id]:[],ids=>{if(ids.length)discard(C(ids[0]));done()})},
  triggers:[{on:'discard',zone:'any',cond:(c,d)=>(c.zone==='gy'||c.zone==='stack')&&d.pi!==c.owner,text:'create a 1/1 Construct',resolve(x,done){createToken(x.card.owner,'Construct_');done()}}]});

/* 705 · Ominous Sign Elemental */
S('Ominous Sign Elemental',{modes:c=>[{key:'main',label:'Cast Ominous Sign Elemental {2}{B}{B}',cost:'{2}{B}{B}',perm:true},
  {key:'omen',label:'Pay 2 life, discard a card, behold a Swamp (it’s an Omen)',name:'Ominous Sign Elemental (Omen)',cost:'',can:(cc,i)=>G.p[i].hand.length>1&&G.p[i].life>2&&[...G.p[i].bf,...G.p[i].hand].some(id=>chars(C(id)).sub.includes('Swamp')),
    extraCost(cc,i,cb){const h=G.p[i].hand.filter(id=>id!==cc.id);chooseCards(i,'Discard a card.',h,1,1,()=>botDiscard(i,1).filter(id=>id!==cc.id).slice(0,1),ids=>{if(!ids.length)return cb(false);discard(C(ids[0]));lifeChange(i,-2);cb(true)})},
    resolve(x,done){const c=x.card;if(c.zone==='stack'){move(c,'lib');shuffle(G.p[c.owner].lib);log(`${cname(c)} is shuffled into its owner's library (Omen).`)}done()}}],
  triggers:[{on:'cast',zone:'any',cond:(c,d)=>d.card.id===c.id,text:'target player reveals; you choose a nonland card to discard',targets:[playerOppSpec],resolve(x,done){const p=x.targets[0].p,h=G.p[p].hand.filter(id=>!is(C(id),'Land'));
    chooseCards(x.ctrl,'Choose a nonland card to discard.',h,h.length?1:0,1,()=>h.length?[h.map(C).sort((a,b)=>mvOf(b)-mvOf(a))[0].id]:[],ids=>{if(ids.length)discard(C(ids[0]));done()})}}]});

/* 706 · Triple Lava Dart */
const dartRes=(x,done)=>{dealDamage(x.card,x.targets[0],1);done()};
S('Triple Lava Dart',{modes:c=>[{key:'main',label:'Cast Triple Lava Dart {HR}',cost:'{HR}',instant:true,targets:[anyDmgSpec(1)],resolve:dartRes},
  {key:'hw',label:'Hyper-Warp {HR}: exile it, you may cast it again this turn',name:'Triple Lava Dart',cost:'{HR}',instant:true,exileAfter:true,can:cc=>cc.zone==='hand',targets:[anyDmgSpec(1)],resolve(x,done){x.card.playEx=G.turn;dartRes(x,done)}},
  {key:'fb',label:'Flashback — sacrifice a Mountain',name:'Triple Lava Dart',cost:'',instant:true,fromGy:true,exileAfter:true,targets:[anyDmgSpec(1)],can:(cc,i)=>G.p[i].bf.some(id=>chars(C(id)).sub.includes('Mountain')),
    extraCost(cc,i,cb){const m=G.p[i].bf.filter(id=>chars(C(id)).sub.includes('Mountain'));pickOwn(i,'Sacrifice a Mountain.',m,k=>{if(!k)return cb(false);sacrifice(k);cb(true)})},resolve:dartRes}]});

/* 707 · Bianca, the Gluttonous // Calypso, the Generous */
const devourSpec={desc:'target artifact or enchantment',optional:true,filter:o=>o.t==='card'&&(is(C(o.id),'Artifact')||is(C(o.id),'Enchantment')),ai:s=>bestOpp(s.legal,s.pi)};
S('Bianca, the Gluttonous',{oneFace:true,modes:c=>[{key:'main',label:'Cast Bianca, the Gluttonous {2}{G}{G}',name:'Bianca, the Gluttonous',cost:'{2}{G}{G}',perm:true},{key:'back',label:'Cast Calypso, the Generous {2}{W}{W}',name:'Calypso, the Generous',cost:'{2}{W}{W}',perm:true,face:1}],
  triggers:[{on:'etb',self:true,cond:c=>c.face!==1,text:'devour artifacts and enchantments',resolve(x,done){const o=perms().filter(k=>is(k,'Artifact')||is(k,'Enchantment')).map(k=>k.id);chooseCards(x.ctrl,'Devour any number of target artifacts and/or enchantments.',o,0,o.length,()=>o.filter(id=>C(id).ctrl!==x.ctrl),ids=>{let n=0;for(const id of ids){const t=C(id);if(t&&t.zone==='bf'&&!(t.ctrl!==x.ctrl&&protects(t,x.card))){log(`${cname(x.card)} devours ${cname(t)}.`);move(t,'gy');n++}}if(n)addCounter(x.card,'+1/+1',n);done()})}},
    {on:'etb',self:true,cond:c=>c.face===1,text:'gift you an artifact or enchantment card',targets:[{desc:'target artifact or enchantment card you own in a graveyard or exile',zone:'any',optional:true,filter:(o,x)=>o.t==='card'&&['gy','ex'].includes(C(o.id).zone)&&C(o.id).owner===x.ctrl&&(is(C(o.id),'Artifact')||is(C(o.id),'Enchantment')),harm:false,ai:s=>s.legal[0]}],resolve(x,done){const t=tg(x);if(t)enterBf(t,x.ctrl);done()}}]});

/* 708 · Grizzly Bears <HC> */
S('Grizzly Bears <HC>',{restrict(s,kind,ctx){if(kind==='block'&&ctx.attacker===s&&chars(ctx.card).p<=2)return false},
  triggers:[{on:'combatDamagePlayer',cond:(c,d)=>d.card.id===c.id&&G.p[d.player].bf.some(id=>is(C(id),'Planeswalker')),text:'that much damage to target planeswalker',targets:[{desc:'target planeswalker that player controls',filter:(o,x)=>o.t==='card'&&is(C(o.id),'Planeswalker')&&C(o.id).ctrl!==x.ctrl,ai:s=>s.legal[0]}],resolve(x,done){dealDamage(x.card,x.targets[0],x.data.n);done()}}]});

/* 709 · The "Command Zone" */
S('The "Command Zone"',{conspiracy:true,gameStart(c,done){if(c.zone!=='cmd')move(c,'cmd');done()},
  triggers:[{on:'step',zone:'cmd',cond:(c,d)=>!c.used&&d.active===G.first&&G.turn<=1,text:'command zone a creature, draw a card',resolve(x,done){const c=x.card,i=c.owner;c.used=true;const cr=G.p[i].hand.filter(id=>is(C(id),'Creature'));
    chooseCards(i,'You may put a creature card from your hand into the command zone and draw a card.',cr,0,1,()=>cr.map(C).sort((a,b)=>mvOf(b)-mvOf(a)).slice(0,G.p[i].hand.length>6?1:0).map(k=>k.id),ids=>{if(ids.length){move(C(ids[0]),'cmd');draw(i,1)}done()})}}]});

/* 710 · Root Access */
S('Root Access',{triggers:[{on:'etb',self:true,text:'mill five, you may take a land',resolve(x,done){const i=x.ctrl,l=G.p[i].lib,got=[];for(let k=0;k<5&&l.length;k++){const t=C(l[l.length-1]);move(t,'gy');got.push(t.id)}
    const lands=got.filter(id=>is(C(id),'Land'));chooseCards(i,'You may put a land card among them into your hand.',lands,0,1,()=>lands.slice(0,1),ids=>{if(ids.length)move(C(ids[0]),'hand');done()})}},
  {on:'etb',cond:(c,d)=>c.inRoot&&C(d.card.id).ctrl===c.ctrl&&is(C(d.card.id),'Land'),text:'destroy target artifact or enchantment',targets:[devourSpec],resolve(x,done){const t=tg(x);if(t)destroy(t);done()}}],
  abilities:[{label:'Exhaust — {1}{G}: You’re in',cost:{mana:'{1}{G}',extra:exhaust},can:c=>!c.exhausted,ai:(c,i)=>G.p[1-i].bf.some(id=>is(C(id),'Artifact')||is(C(id),'Enchantment')),resolve(x,done){x.card.inRoot=true;log('You’re in.');done()}}]});


/* ===== 711–725 ===== */
/* 711 · Plainstorm */
S('Plainstorm',{onEnter(c){c.tapped=true},triggers:[{on:'etb',self:true,text:'draw two, then put two back',resolve(x,done){const i=x.ctrl;draw(i,2);const h=G.p[i].hand,n=Math.min(2,h.length);chooseCards(i,'Put two cards back on top of your library.',[...h],n,n,()=>botDiscard(i,n),ids=>{ids.forEach(id=>move(C(id),'lib'));done()})}}]});

/* 712 · Exterminate */
S('Exterminate',{targets:[{...T.creature,ai:s=>bestOpp(s.legal,s.pi)}],resolve(x,done){const t=tg(x);if(t)exile(t);done()}});

/* 713 · Omnath Learns About Sharing */
S('Omnath Learns About Sharing',{keepUntilCleanup:true,charMod(s,c,ch){if(c.ctrl===s.ctrl&&ch.p!=null&&is(c,'Creature')){const n=poolCount(s.ctrl);ch.p+=n;ch.tg+=n}}});

/* 714 · Mind Bogling */
registerDef('Slippery Bogle',{m:'{G/U}',t:'Creature — Beast',p:'1',tg:'1',c:['G','U'],o:'Hexproof'});
S('Mind Bogling',{targets:[playerOppSpec],resolve(x,done){const p=x.targets[0].p,h=G.p[p].hand.filter(id=>!is(C(id),'Land'));log(`${PN(p)} reveals their hand.`);
  chooseCards(x.ctrl,'Choose a nonland card. It becomes Slippery Bogle under your control.',h,h.length?1:0,1,()=>h.length?[h.map(C).sort((a,b)=>mvOf(b)-mvOf(a))[0].id]:[],ids=>{if(ids.length){const c=C(ids[0]);c.castEnter=true;enterBf(c,x.ctrl);c.castEnter=false;c.became='Slippery Bogle';log(`${cname(c)} it is.`)}done()})}});

/* 715 · THE GATES OF HELL ARE CLOSED */
S('THE GATES OF HELL ARE CLOSED',{modes:c=>[{key:'main',label:'Cast {1}{P}',name:'THE GATES OF HELL ARE CLOSED',cost:'{1}{P}',instant:true,can:()=>STEPS[G.step]?.id!=='upkeep',targets:[{...T.player,desc:'target library (its owner)',ai:s=>({t:'player',p:1-s.pi})}],resolve(x,done){const p=x.targets[0].p;G.p[p].libTapped=(G.p[p].libTapped||0)+2;log(`${PN(p)}'s library is tapped with a stun counter. Cards can't enter or leave it.`);done()}}],
  note:'A tapped library stays tapped through its owner’s next untap step (stun counter); while tapped, its owner can’t draw.'});
(()=>{const d0=draw;draw=function(i,n=1){if(G&&G.p[i]&&(G.p[i].libTapped||0)>0){log(`${PN(i)}'s library is tapped; no cards can leave it.`);return}return d0(i,n)}})();
(()=>{const m0=move;move=function(c,zone,pi,top){if(G&&c&&c.owner!=null&&(G.p[c.owner].libTapped||0)>0&&(c.zone==='lib')!==(zone==='lib')&&(c.zone==='lib'||zone==='lib')){log(`${cname(c)} can't ${c.zone==='lib'?'leave':'enter'} ${PN(c.owner)}'s tapped library.`);return}return m0(c,zone,pi,top)}})();
(()=>{const s=SCRIPTS['THE GATES OF HELL ARE CLOSED'];s.triggers=[{on:'untap',zone:'any',cond:(c,d)=>(G.p[d.pi].libTapped||0)>0&&c.gatesRun!==G.turn,text:'the library untaps a little',resolve(x,done){x.card.gatesRun=G.turn;const p=G.p[x.data.pi];p.libTapped=Math.max(0,p.libTapped-1);if(!p.libTapped)log(`${PN(x.data.pi)}'s library untaps.`);done()}}]})();

/* 716 · Bird That Was Not Made With Limited Formats In Mind */
S('Bird That Was Not Made With Limited Formats In Mind',{triggers:[{on:'etb',self:true,text:'you become the monarch',resolve(x,done){G.monarch=x.ctrl;G.lionKing=false;log(`${PN(x.ctrl)} becomes the monarch.`);done()}}]});

/* 717 · Commain't Tower */
S("Commain't Tower",{mana:c=>{if(c.zone!=='bf')return[];const id=new Set();for(const k of [...G.p[c.ctrl].cmd||[]].map(C).filter(k=>k.commander))colorsOfCost(defOf(k.name).faces[0].m).forEach(x=>id.add(x));return[{tap:true,opts:COLORS.filter(k=>!id.has(k))}]},
  onTapMana(c){G.p[c.ctrl].cmdDmg=(G.p[c.ctrl].cmdDmg||0)+1;dealDamage(c,{t:'player',p:c.ctrl},1);if(G.p[c.ctrl].cmdDmg>=21){log(`${PN(c.ctrl)} has taken 21 commander damage.`);G.p[c.ctrl].lost=true}}});

/* 718 · Bongus GreenWhite Does Your Bottom Surgery */
S('Island',{});
S('Bongus GreenWhite Does Your Bottom Surgery',{targets:[moxSpec],resolve(x,done){const t=tg(x);if(t)destroy(t);createToken(x.ctrl,'Island Token',1,{tapped:true});done()}});

/* 719 · Meta Knight */
S('Meta Knight',{fliersFirst:true});

/* 720 · Very Stable Stack of Goblins */
registerDef('Goblin Army',{t:'Token Creature — Goblin Army',p:'0',tg:'0',c:['R'],o:''});
S('Very Stable Stack of Goblins',{resolve(x,done){const i=x.ctrl,cr=ownCreatures(i).map(c=>c.id);const amass=()=>{let a=G.p[i].bf.map(C).find(c=>c.name==='Goblin Army');if(!a)a=createToken(i,'Goblin Army')[0];addCounter(a,'+1/+1',2);log(`${PN(i)} amasses Goblins 2.`);done()};
  chooseCards(i,'You may sacrifice a creature you control.',cr,0,1,()=>[],ids=>{if(!ids.length)return amass();const c=C(ids[0]);const n=Math.max(0,chars(c).p||0);sacrifice(c);chooseTargets(i,[anyDmgSpec(n)],{ctrl:i,label:'Very Stable Stack of Goblins'},t=>{if(t&&t[0])dealDamage(x.card,t[0],n);done()})})}});

/* 721 · Mole Man */
S('Mole Man',{onEnter(c){c.base={p:6.02e23,tg:5}},note:'Its power is Avogadro’s number.'});

/* 722 · I FUCKING LOVE HELLSCUBE */
S('I FUCKING LOVE HELLSCUBE',{targets:[freeSpec],resolve(x,done){const t=tg(x);if(t&&t.zone==='gy'){log('It was made with love, care, and creativity.');enterBf(t,x.ctrl)}done()}});

/* 723 · Tendril of the Purple One — scripted with The Purple One */
/* 724 · Nebula — basic land */
S('Nebula',{});
/* 725 · Plateau_ — scripted above */


function paradigmCopy(c,i,mandatory,done){const go=()=>{const k=mkCard(c.name,i,'hand');k.token=true;G.p[i].hand.push(k.id);log(`${PN(i)} casts a copy of ${cname(c)} (Paradigm).`);freeCast(i,k,ok=>{if(!ok&&k.zone==='hand'){G.p[i].hand.splice(G.p[i].hand.indexOf(k.id),1);k.zone='gone'}done()})};
  if(mandatory)return go();yesno(i,`Paradigm: cast a copy of ${chars(c).name} without paying its mana cost?`,true,y=>{if(y)return go();done()})}
/* zone-change hooks for individual cards */
(()=>{const m0=move;move=function(c,zone,pi,top){
  if(c&&zone!==c.zone&&perms().some(s=>s.name==='NIMBYism'&&!s.illegible&&s.nimby===c.id)){log(`${cname(c)} is enchanted by NIMBYism and can't change zones.`);return}
  const from=c.zone;
  if(c.blinked&&from==='stack'&&zone!=='stack'){const b=C(c.blinked);c.blinked=null;if(b&&b.zone==='ex')G.trig.push({src:c.id,ctrl:c.owner,key:'delayed',name:'Fastest Blink in the West',data:{},fn:(x,d)=>{if(b.zone==='ex')enterBf(b,b.owner,{why:'(returned)'});d()}})}
  const r=m0(c,zone,pi,top);
  if(c.token&&from==='stack'&&['gy','ex','lib','sb'].includes(c.zone)){const z=G.p[c.owner][c.zone];if(z){const k=z.indexOf(c.id);if(k>=0)z.splice(k,1)}c.zone='gone'}
  if(c.name==='Co(r)pse of Trees'&&c.zone==='gy'&&!c.uncleaved){c.uncleaved=true;log(`${cname(c)} is uncleaved for the rest of the game.`)}
  if(c.name==='ADDRESS ME'&&from!==c.zone&&['gy','ex'].includes(c.zone))G.trig.push({src:c.id,ctrl:c.owner,key:'delayed',name:'ADDRESS ME',data:{},fn:(x,d)=>addressMe({...x,card:c,ctrl:c.owner},d)});
  return r}})();
(()=>{const a0=addCounter;addCounter=function(c,k,n=1){const r=a0(c,k,n);if(k==='loyalty'&&n&&c.name==='Pegasus'&&c.zone==='bf'&&G&&G.p)G.trig.push({src:c.id,ctrl:c.ctrl,key:'delayed',name:'Pegasus',data:{},fn:(x,d)=>{if(c.zone==='bf')pegasusLook(c);d()}});return r}})();


(()=>{const m0=move;move=function(c,zone,pi,top){
  if(zone==='ex'&&c&&c.zone!=='ex'&&!c.token&&G&&G.p){const i=G.curCtrl??G.prio??G.active;
    const io=perms().find(s=>s.ctrl===i&&s.name==='Inside Out_'&&!s.illegible&&s!==c);const ik=(G.p[i].cmd||[]).map(C).find(k=>k.name==='Every Ikea Is The Same Building');
    if(io||ik){const r=m0(c,zone,pi,top);if(c.zone==='ex')G.trig.push({src:(io||ik).id,ctrl:i,key:'delayed',name:io?'Inside Out':'Every Ikea Is The Same Building',data:{},fn:(x,d)=>{if(c.zone!=='ex')return d();
      const opts=['Leave it in exile',...(io&&io.zone==='bf'?['Put it into Inside Out']:[]),...(ik?['Send it to IKEA']:[])];
      chooseMode(i,`${chars(c).name} would be exiled. Where does it go?`,opts,c.owner!==i?opts.length-1:0,k=>{const o=opts[k];if(k===0||c.zone!=='ex')return d();const a=G.p[c.owner].ex;a.splice(a.indexOf(c.id),1);
        if(/Inside/.test(o)){io.inside=io.inside||[];if(!io.inside.includes(c.id))io.inside.push(c.id);c.zone='insideOut';log(`${cname(c)} goes into Inside Out instead of exile.`)}else{(G.p[i].ikea=G.p[i].ikea||[]).push(c.id);c.zone='ikea';log(`${cname(c)} is sent to IKEA instead of exile.`)}d()})}});return r}}
  return m0(c,zone,pi,top)}})();
function glorpLook(i,ids,done){const g=G.p[i].bf.map(C).find(c=>c.name==='Glorpatog'&&!c.illegible);ids=(ids||[]).filter(id=>C(id));if(!g||!ids.length)return done();
  chooseCards(i,'Glorpatog: sacrifice any of the cards you are looking at?',ids,0,ids.length,()=>[],sel=>{for(const id of sel){move(C(id),'gy');if(g.zone==='bf')g.mods.push({k:'pt',v:[2,2],eot:true})}if(sel.length)log(`${PN(i)} sacrifices ${sel.length} card${sel.length>1?'s':''} to Glorpatog.`);done()})}
(()=>{const s0=scry;scry=function(i,n,done){const l=G.p[i].lib;return glorpLook(i,l.slice(-Math.max(0,N(n))),()=>s0(i,n,done))}})();
(()=>{const s0=surveil;surveil=function(i,n,done){const l=G.p[i].lib;return glorpLook(i,l.slice(-n),()=>s0(i,n,done))}})();
(()=>{const s0=searchLibrary;searchLibrary=function(i,filter,to,done,opts={}){if(opts.glorped)return s0(i,filter,to,done,opts);return glorpLook(i,[...G.p[i].lib],()=>s0(i,filter,to,done,{...opts,glorped:true}))}})();

const revealUntil=(i,f)=>{const l=G.p[i].lib,out=[];for(let k=l.length-1;k>=0;k--){out.push(l[k]);if(f(C(l[k])))break}return out};
(()=>{const p0=ponder;ponder=function(i,done){return glorpLook(i,G.p[i].lib.slice(-3),()=>p0(i,done))}})();
(()=>{const e0=explore;explore=function(c,done){const l=G.p[c.ctrl].lib;return glorpLook(c.ctrl,l.slice(-1),()=>e0(c,done))}})();
(()=>{const u0=unifier;unifier=function(i,n,done){return glorpLook(i,G.p[i].lib.slice(-n),()=>u0(i,n,done))}})();
(()=>{const d0=discover;discover=function(i,n,done,o){return glorpLook(i,revealUntil(i,c=>!is(c,'Land')&&mvOf(c)<=n),()=>d0(i,n,done,o))}})();
(()=>{const c0=cascade;cascade=function(i,c,done){const n=mvOf(c);return glorpLook(i,revealUntil(i,k=>!is(k,'Land')&&mvOf(k)<n),()=>c0(i,c,done))}})();
(()=>{const c0=checkSBA;checkSBA=function(){const r=c0.apply(this,arguments);if(G&&G.p&&perms().some(s=>s.name==='Jim Teacher'&&!s.illegible)){let n=0;for(const c of perms()){const k=(c.mods||[]).filter(m=>m.k==='kw'||m.k==='protPlayer'||m.k==='grant').length;if(c._gn!=null&&k>c._gn)n+=k-c._gn;c._gn=k}for(let j=0;j<n;j++)emit('gains',{})}return r}})();
(()=>{const g0=gainControl;gainControl=function(c,i,eot){const was=c.ctrl;const r=g0(c,i,eot);if(c.ctrl!==was)emit('gains',{card:c});return r}})();

/* which cards behave fully as written */
const WIP={
};
const SCRIPTED=new Set(Object.keys(SCRIPTS));
function isScripted(name){
  if(SCRIPTED.has(name))return true;
  const d=defOf(name);
  return d.faces.every(f=>f.o.split('\n').every(l=>{l=l.trim();if(!l)return true;if(/^\(?\{T\}: Add (\{[WUBRGCP]\}( or )?)+\.?\)?$/.test(l))return true;return kwOf(l).length>0}));
}
