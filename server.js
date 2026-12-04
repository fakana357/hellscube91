// Hells Cube Online — multiplayer server (draft rooms, lobby, duel relay)
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');
const CACHE = new Map(), DISC = new Map();
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 10000;
const PUB = path.join(__dirname, 'public');

// cube data: card names for packs, types for bot picks
const CUBE = (() => {
  const src = fs.readFileSync(path.join(__dirname, 'client', 'cube.js'), 'utf8');
  const sandbox = {};
  new Function('out', src.replace(/^\s*const CUBE\s*=/m, 'out.CUBE=') + ';')(sandbox);
  return sandbox.CUBE;
})();
const POOL = CUBE.list.filter(n => n !== 'Nebula');
const typeOf = n => { const d = CUBE.cards[n]; return d ? ((d.faces && d.faces[0] && d.faces[0].t) || d.t || '') : ''; };

const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
const tok = () => crypto.randomBytes(12).toString('hex');
const DEMONS = ['Azazel', 'Belial', 'Moloch', 'Lilith', 'Mammon', 'Asmodeus', 'Baal', 'Abaddon', 'Astaroth', 'Beelzebub', 'Leviathan', 'Mephisto', 'Paimon', 'Furfur', 'Andras', 'Vepar'];

const rooms = new Map();      // code -> room
const conns = new Map();      // token -> ws
const where = new Map();      // token -> room code

function newCode() { let c; do { c = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random() * 24 | 0]).join(''); } while (rooms.has(c)); return c; }
function send(token, msg) { const ws = conns.get(token); if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); }
function seatOf(room, token) { return room.seats.findIndex(s => s && s.token === token); }

function summary(room, token) {
  const you = seatOf(room, token);
  return {
    t: 'state', code: room.code, name: room.name, stage: room.stage, you, host: room.host, timer: room.timer,
    seats: room.seats.map(s => s && { name: s.name, bot: !!s.bot, connected: s.bot || conns.has(s.token), status: s.status, w: s.w, l: s.l, gw: s.gw, gl: s.gl, poolN: s.pool.length, deck: !!s.deck, vs: s.vs ?? null }),
    draft: room.draft ? { round: room.draft.round, pick: room.draft.pick, waiting: room.seats.map((s, i) => !!s && !s.bot && room.draft.choice[i] == null) } : null
  };
}
function broadcast(room) { for (const s of room.seats) if (s && !s.bot) send(s.token, summary(room, s.token)); listSoon(); }
function roomList() {
  return [...rooms.values()].map(r => { const h = r.seats[r.host]; return { code: r.priv ? null : r.code, name: r.name, host: h ? h.name.replace(/ \(bot\)$/, '') : '', players: r.seats.filter(s => s && !s.bot).length, bots: r.seats.filter(s => s && s.bot).length, seats: r.seats.length, stage: r.stage, priv: !!r.priv, open: r.stage === 'lobby' && r.seats.some(s => !s) }; });
}
let listT = null;
function listSoon() { if (listT) return; listT = setTimeout(() => { listT = null; const L = { t: 'rooms', rooms: roomList() }; for (const [tk] of conns) if (!where.has(tk)) send(tk, L); }, 150); }

function newSeat(name, bot, token) { return { name, bot: !!bot, token: bot ? null : token, pool: [], deck: null, sb: [], zeta: null, status: 'lobby', w: 0, l: 0, gw: 0, gl: 0, vs: null }; }

/* ---------------- draft ---------------- */
function startDraft(room) {
  room.seats = room.seats.filter(Boolean);
  const n = room.seats.length, cube = shuffle(POOL.slice());
  room.draft = { packs: [0, 1, 2].map(() => room.seats.map(() => cube.splice(0, 15))), round: 0, pick: 0, choice: [], deadline: 0, timer: null };
  room.draft.cur = room.draft.packs[0];
  room.stage = 'draft';
  for (const s of room.seats) s.status = 'draft';
  beginPick(room);
}
function botPickIdx(pack, pool) {
  const cols = {}; for (const n of pool) for (const c of colorsOf(n)) cols[c] = (cols[c] || 0) + 1;
  return pack.map((n, k) => [k, Math.random() * 3 + (/Creature/.test(typeOf(n)) ? 1 : 0) + colorsOf(n).reduce((s, c) => s + Math.min(2, (cols[c] || 0) * .25), 0)]).sort((a, b) => b[1] - a[1])[0][0];
}
function colorsOf(n) { const d = CUBE.cards[n]; const m = d ? ((d.faces && d.faces[0] && d.faces[0].m) || d.m || '') : ''; return [...new Set((m.match(/[WUBRGP]/g) || []))]; }
function beginPick(room) {
  const D = room.draft; D.choice = room.seats.map(() => null); D.sel = {};
  clearTimeout(D.timer);
  const secs = room.timer ? Math.max(10, room.timer - 5 * D.pick) : 0;
  D.deadline = secs ? Date.now() + secs * 1000 : 0;
  room.seats.forEach((s, i) => {
    if (s.bot) D.choice[i] = botPickIdx(D.cur[i], s.pool);
    else if (!conns.has(s.token)) D.choice[i] = botPickIdx(D.cur[i], s.pool);
  });
  for (const [i, s] of room.seats.entries()) if (!s.bot) send(s.token, { t: 'pack', cards: D.cur[i], round: D.round, pick: D.pick, deadline: D.deadline, now: Date.now(), dir: D.round === 1 ? -1 : 1, picked: D.choice[i] != null });
  broadcast(room);
  if (secs) D.timer = setTimeout(() => { room.seats.forEach((s, i) => { if (D.choice[i] == null) D.choice[i] = D.sel && D.sel[i] != null ? D.sel[i] : 0; }); advance(room); }, secs * 1000 + 300);
  maybeAdvance(room);
}
function maybeAdvance(room) { const D = room.draft; if (D && D.choice.every(c => c != null)) advance(room); }
function advance(room) {
  const D = room.draft; clearTimeout(D.timer);
  const n = room.seats.length, dir = D.round === 1 ? -1 : 1;
  room.seats.forEach((s, i) => { const p = D.cur[i]; const k = Math.min(Math.max(0, D.choice[i] | 0), p.length - 1); const nm = p.splice(k, 1)[0]; s.pool.push(nm); if (!s.bot) send(s.token, { t: 'got', name: nm, reveal: !!(D.reveal && D.reveal[i]) }); });
  D.reveal = null;
  const next = []; D.cur.forEach((p, i) => next[(i + dir + n) % n] = p); D.cur = next; D.pick++;
  if (!D.cur[0].length) { D.round++; D.pick = 0; if (D.round > 2) return endDraft(room); D.cur = D.packs[D.round]; }
  beginPick(room);
}
function endDraft(room) {
  room.stage = 'deck'; room.draft = null;
  for (const s of room.seats) { s.status = s.bot ? 'ready' : 'deck'; if (!s.bot) send(s.token, { t: 'draftDone', pool: s.pool }); }
  broadcast(room);
}

/* ---------------- matches ---------------- */
function startMatch(room, a, b) {
  const A = room.seats[a], B = room.seats[b];
  A.status = 'match'; A.vs = b;
  if (!B.bot) { B.status = 'match'; B.vs = a; }
  const id = tok();
  room.matches = room.matches || {};
  room.matches[id] = { a, b };
  if (B.bot) send(A.token, { t: 'match', id, host: true, bot: true, oppSeat: b, oppName: B.name, oppPool: B.pool });
  else {
    send(A.token, { t: 'match', id, host: true, oppSeat: b, oppName: B.name });
    send(B.token, { t: 'match', id, host: false, oppSeat: a, oppName: A.name });
  }
  broadcast(room);
}
function tryRandom(room) {
  const q = room.seats.map((s, i) => [s, i]).filter(([s]) => s && !s.bot && s.status === 'searching' && conns.has(s.token));
  while (q.length >= 2) { const [, a] = q.shift(); const [, b] = q.shift(); startMatch(room, a, b); }
}
function endMatch(room, id, winner, score) {
  const m = room.matches && room.matches[id]; if (!m) return;
  delete room.matches[id];
  const A = room.seats[m.a], B = room.seats[m.b];
  if (winner === m.a) { A.w++; B.l++; } else if (winner === m.b) { B.w++; A.l++; }
  if (score) { A.gw += score[0]; A.gl += score[1]; B.gw += score[1]; B.gl += score[0]; }
  for (const S of [A, B]) if (!S.bot) { S.status = 'ready'; S.vs = null; send(S.token, { t: 'matchEnd', id, winner, you: room.seats.indexOf(S) }); }
  broadcast(room);
}
function partner(room, token) {
  const i = seatOf(room, token); const s = room.seats[i];
  if (!s || s.vs == null) return null; const o = room.seats[s.vs]; return o && !o.bot ? o.token : null;
}

/* ---------------- protocol ---------------- */
function handle(token, m) {
  const code = where.get(token), room = code && rooms.get(code);
  switch (m.t) {
    case 'create': {
      leave(token);
      const r = { code: newCode(), priv: !!m.priv, name: String(m.name || 'Hells Cube Draft').slice(0, 40), host: 0, stage: 'lobby', timer: Math.max(0, Math.min(300, m.timer | 0)), seats: [] };
      const n = Math.max(2, Math.min(8, m.seats | 0 || 8));
      r.seats = Array.from({ length: n }, () => null);
      r.seats[0] = newSeat(String(m.player || 'Player').slice(0, 24), 0, token);
      rooms.set(r.code, r); where.set(token, r.code); broadcast(r); return;
    }
    case 'join': {
      const r = rooms.get(String(m.code || '').toUpperCase().trim());
      if (!r) return send(token, { t: 'err', msg: 'No room with that code.' });
      if (seatOf(r, token) >= 0) { where.set(token, r.code); return resync(r, token); }
      if (r.stage !== 'lobby') return send(token, { t: 'err', msg: 'That draft has already started.' });
      const k = r.seats.findIndex(s => !s);
      if (k < 0) return send(token, { t: 'err', msg: 'That room is full.' });
      leave(token);
      let nm = String(m.player || 'Player').slice(0, 24); if (r.seats.some(s => s && s.name === nm)) nm += ' ' + (k + 1);
      r.seats[k] = newSeat(nm, 0, token); where.set(token, r.code); broadcast(r); return;
    }
    case 'leave': leave(token); send(token, { t: 'left' }); send(token, { t: 'rooms', rooms: roomList() }); return;
    case 'list': send(token, { t: 'rooms', rooms: roomList() }); return;
    case 'rename': { const nm = String(m.name || '').trim().slice(0, 24); if (!nm || !room) return; const i = seatOf(room, token); if (i >= 0 && !room.seats[i].bot) { room.seats[i].name = nm; broadcast(room); } return; }
  }
  if (!room) return;
  const me = seatOf(room, token), isHost = me === room.host;
  switch (m.t) {
    case 'seats': if (isHost && room.stage === 'lobby') { const n = Math.max(2, Math.min(8, m.n | 0)); const keep = room.seats.filter(Boolean); if (keep.length > n) { send(token, { t: 'err', msg: 'Remove players or bots first.' }); return broadcast(room); } room.seats = keep.concat(Array.from({ length: n - keep.length }, () => null)); room.host = room.seats.findIndex(s => s && s.token === token); broadcast(room); } return;
    case 'timer': if (isHost && room.stage === 'lobby') { room.timer = Math.max(0, Math.min(300, m.v | 0)); broadcast(room); } return;
    case 'addBot': if (isHost && room.stage === 'lobby' && room.seats[m.seat] === null) { const used = new Set(room.seats.filter(Boolean).map(s => s.name)); room.seats[m.seat] = newSeat(DEMONS.find(d => !used.has(d)) || 'Bot ' + (m.seat + 1), 1); broadcast(room); } return;
    case 'kick': if (isHost && room.stage === 'lobby' && m.seat !== room.host && room.seats[m.seat]) { const s = room.seats[m.seat]; room.seats[m.seat] = null; if (!s.bot) { where.delete(s.token); send(s.token, { t: 'kicked' }); } broadcast(room); } return;
    case 'start': if (isHost && room.stage === 'lobby' && room.seats.filter(Boolean).length >= 2) startDraft(room); return;
    case 'sel': { const D = room.draft; if (D && me >= 0) D.sel[me] = Math.max(0, m.k | 0); return; }
    case 'pick': { const D = room.draft; if (!D || me < 0 || D.choice[me] != null) return; D.choice[me] = Math.max(0, m.k | 0); if (m.reveal) { D.reveal = D.reveal || {}; D.reveal[me] = true; } send(token, { t: 'picked' }); broadcast(room); maybeAdvance(room); return; }
    case 'deck': if (me >= 0 && (room.stage === 'deck' || room.stage === 'play')) { const s = room.seats[me]; s.deck = m.deck; s.sb = m.sb || []; s.zeta = m.zeta || null; if (s.status !== 'match') s.status = 'ready'; if (room.stage === 'deck') room.stage = 'play'; broadcast(room); } return;
    case 'challenge': {
      const s = room.seats[me], o = room.seats[m.seat]; if (!s || !o || m.seat === me || s.status !== 'ready' || !s.deck) return;
      if (o.bot) return startMatch(room, me, m.seat);
      if (o.status !== 'ready' || !conns.has(o.token)) return send(token, { t: 'err', msg: `${o.name} isn't available right now.` });
      room.chal = room.chal || {}; room.chal[me + ':' + m.seat] = Date.now();
      send(o.token, { t: 'challenged', from: me, name: s.name }); send(token, { t: 'info', msg: `Challenge sent to ${o.name}.` }); return;
    }
    case 'accept': { const k = m.from + ':' + me; if (!room.chal || !room.chal[k] || Date.now() - room.chal[k] > 120000) { if (room.chal) delete room.chal[k]; return send(token, { t: 'err', msg: 'That challenge has expired.' }); } delete room.chal[k]; const o = room.seats[m.from], s = room.seats[me]; if (o && s && o.status === 'ready' && s.status === 'ready' && conns.has(o.token)) startMatch(room, m.from, me); else send(token, { t: 'err', msg: 'That challenge is no longer available.' }); return; }
    case 'decline': { const k = m.from + ':' + me; if (room.chal) delete room.chal[k]; const o = room.seats[m.from]; if (o) send(o.token, { t: 'info', msg: `${room.seats[me].name} declined your challenge.` }); return; }
    case 'random': { const s = room.seats[me]; if (!s || !s.deck) return; if (m.on && s.status === 'ready') s.status = 'searching'; else if (!m.on && s.status === 'searching') s.status = 'ready'; broadcast(room); tryRandom(room); return; }
    case 'relay': { const p = partner(room, token); if (p) send(p, { t: 'relay', d: m.d }); return; }
    case 'result': { const mm = room.matches && room.matches[m.id]; if (!mm || mm.a !== me) return; endMatch(room, m.id, m.winner, m.score); return; }
    case 'abort': { const mm = room.matches && Object.entries(room.matches).find(([, x]) => x.a === me || x.b === me); if (mm) { const [id, x] = mm; endMatch(room, id, x.a === me ? x.b : x.a, null); } return; }
  }
}
function resync(room, token) {
  send(token, summary(room, token));
  const i = seatOf(room, token), s = room.seats[i];
  if (room.stage === 'draft' && room.draft) { const D = room.draft; send(token, { t: 'pool', pool: s.pool }); send(token, { t: 'pack', cards: D.cur[i], round: D.round, pick: D.pick, deadline: D.deadline, now: Date.now(), dir: D.round === 1 ? -1 : 1, picked: D.choice[i] != null }); }
  else if (room.stage !== 'lobby') send(token, { t: 'draftDone', pool: s.pool, deck: s.deck, sb: s.sb, resume: true });
  if (s.vs != null) { const mm = room.matches && Object.entries(room.matches).find(([, x]) => x.a === i || x.b === i); if (mm) { const [id, x] = mm; const host = x.a === i, o = room.seats[host ? x.b : x.a]; send(token, { t: 'match', id, host, bot: !!o.bot, oppSeat: host ? x.b : x.a, oppName: o.name, oppPool: o.bot ? o.pool : undefined, resume: true }); const p = partner(room, token); if (p) send(p, { t: 'relay', d: { op: 'peerBack' } }); } }
}
function leave(token) {
  const code = where.get(token); if (!code) return; where.delete(token);
  const room = rooms.get(code); if (!room) return;
  const i = seatOf(room, token); if (i < 0) return;
  if (room.stage === 'lobby') { room.seats[i] = null; if (i === room.host) { const h = room.seats.findIndex(s => s && !s.bot); if (h < 0) { rooms.delete(code); listSoon(); return; } room.host = h; } }
  else { const s = room.seats[i]; s.token = 'gone:' + tok(); s.bot = 1; s.name += ' (bot)'; if (room.draft) maybeAdvanceAfterDrop(room, i); const mm = room.matches && Object.entries(room.matches).find(([, x]) => x.a === i || x.b === i); if (mm) { const [id, x] = mm; endMatch(room, id, x.a === i ? x.b : x.a, null); } s.status = 'ready'; }
  if (!room.seats.some(s => s && !s.bot)) { rooms.delete(code); listSoon(); return; }
  broadcast(room);
}
function maybeAdvanceAfterDrop(room, i) { const D = room.draft; if (D.choice[i] == null) D.choice[i] = botPickIdx(D.cur[i], room.seats[i].pool); maybeAdvance(room); }

/* ---------------- http + ws ---------------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon' };
const server = http.createServer((req, res) => {
  if (req.url === '/health') { res.writeHead(200); return res.end('ok'); }
  let p = decodeURIComponent((req.url || '/').split('?')[0]); if (p === '/') p = '/index.html';
  const f = path.join(PUB, path.normalize(p).replace(/^(\.\.[\/\\])+/, ''));
  if (!f.startsWith(PUB)) { res.writeHead(403); return res.end(); }
  const gz = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  const cached = CACHE.get(f);
  const out = (data, z) => { res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache', ...(z ? { 'Content-Encoding': 'gzip', 'Vary': 'Accept-Encoding' } : {}) }); res.end(data); };
  if (cached) return out(gz ? cached.gz : cached.raw, gz);
  fs.readFile(f, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    const z = zlib.gzipSync(data, { level: 9 }); CACHE.set(f, { raw: data, gz: z });
    out(gz ? z : data, gz);
  });
});
const wss = new WebSocketServer({ server, maxPayload: 8 * 1024 * 1024, perMessageDeflate: { threshold: 1024 } });
wss.on('connection', ws => {
  let token = null;
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'hello') {
      token = (typeof m.token === 'string' && m.token.length >= 16) ? m.token : tok();
      const old = conns.get(token); if (old && old !== ws) try { old.close(4000, 'replaced'); } catch { }
      conns.set(token, ws); clearTimeout(DISC.get(token)); DISC.delete(token);
      ws.send(JSON.stringify({ t: 'welcome', token }));
      if (!where.has(token)) ws.send(JSON.stringify({ t: 'rooms', rooms: roomList() }));
      const code = where.get(token), room = code && rooms.get(code);
      if (room) {
        const i = seatOf(room, token);
        if (i >= 0 && room.seats[i].name !== m.name && m.name && room.stage === 'lobby') room.seats[i].name = String(m.name).slice(0, 24);
        resync(room, token); broadcast(room);
        if (room.draft && room.draft.choice[i] == null) { /* rejoined mid-pick: their pick is still open */ }
      }
      return;
    }
    if (!token) return;
    try { handle(token, m); } catch (e) { console.error(e); }
  });
  ws.on('close', () => {
    if (!token || conns.get(token) !== ws) return;
    conns.delete(token);
    const code = where.get(token), room = code && rooms.get(code);
    if (!room) return;
    const i = seatOf(room, token);
    if (room.stage === 'lobby') { setTimeout(() => { if (!conns.has(token)) leave(token); }, 30000); }
    else if (room.draft && i >= 0 && room.draft.choice[i] == null) { setTimeout(() => { if (!conns.has(token) && room.draft && room.draft.choice[i] == null) { room.draft.choice[i] = botPickIdx(room.draft.cur[i], room.seats[i].pool); maybeAdvance(room); } }, 20000); }
    if (room.seats[i] && room.seats[i].status === 'searching') room.seats[i].status = 'ready';
    const p = partner(room, token); if (p) send(p, { t: 'relay', d: { op: 'peerGone' } });
    if (i >= 0 && room.seats[i] && room.seats[i].status === 'match') { clearTimeout(DISC.get(token)); DISC.set(token, setTimeout(() => {
      DISC.delete(token); if (conns.has(token)) return;
      const mm = room.matches && Object.entries(room.matches).find(([, x]) => x.a === i || x.b === i);
      if (mm) { const [id, x] = mm; endMatch(room, id, x.a === i ? x.b : x.a, null); }
    }, 120000)); }
    broadcast(room);
  });
});
setInterval(() => { for (const ws of wss.clients) { try { ws.ping(); } catch { } } }, 25000);
server.listen(PORT, () => console.log('Hells Cube Online listening on', PORT));
module.exports = { server, rooms };
