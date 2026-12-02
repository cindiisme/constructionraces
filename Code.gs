/**
 * CONSTRUCTION CREW RACERS – online multiplayer (Google Apps Script)
 * -----------------------------------------------------------------
 * Every player uses their own phone. One player creates a room and the
 * others join with the 4-letter code, link or QR code.
 *
 * How it works:
 *  - Room info (players, vehicles, race start time, track seed) lives in CacheService.
 *  - Every phone builds the SAME track from the shared seed and drives locally
 *    (so steering feels instant), sending its progress to the server ~every 0.6s.
 *  - The server sends back everyone's progress so each phone shows rivals as "ghosts"
 *    and the live standings. The round ends when all racers finish or time runs out.
 */

const MAX_PLAYERS   = 5;
const COUNTDOWN_MS  = 5000;      // time between "Start" and GO (lets every phone get ready)
const TIME_LIMIT_MS = 90000;     // a round always ends after 90 s
const TTL_SECONDS   = 21600;     // rooms expire after 6 hours (CacheService maximum)
const AWAY_MS       = 30000;     // players not seen for 30 s are dropped when a race starts
const VEHICLE_IDS   = ['excavator', 'bulldozer', 'dump', 'mixer', 'roller'];
const CODE_CHARS    = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I / O to avoid confusion

/* ======================= Web app entry ======================= */
function doGet(e) {
  const t = HtmlService.createTemplateFromFile('Index');
  t.room   = cleanCode_(e && e.parameter && e.parameter.room);
  t.appUrl = ScriptApp.getService().getUrl();
  return t.evaluate()
    .setTitle('Construction Crew Racers')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/* ======================= Helpers ======================= */
function cache_()            { return CacheService.getScriptCache(); }
function metaKey_(code)      { return 'room:' + code; }
function progKey_(c, r, id)  { return 'p:' + c + ':' + r + ':' + id; }
function seenKey_(c, id)     { return 's:' + c + ':' + id; }
function cleanCode_(c)       { return String(c || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); }
function cleanName_(n)       { n = String(n || '').replace(/[<>&"']/g, '').trim().slice(0, 12); return n || 'Player'; }
function cleanId_(id) {
  id = String(id || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 24);
  if (!id) throw new Error('Missing player id – please reload the page.');
  return id;
}
function num_(v, min, max) { v = Number(v); if (!isFinite(v)) v = 0; return Math.max(min, Math.min(max, v)); }

function getMeta_(code) { const s = cache_().get(metaKey_(code)); return s ? JSON.parse(s) : null; }
function putMeta_(m)    { cache_().put(metaKey_(m.code), JSON.stringify(m), TTL_SECONDS); }
function requireRoom_(code) {
  const m = getMeta_(code);
  if (!m) throw new Error('Room ' + code + ' was not found (it may have expired). Create a new room.');
  return m;
}
function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { return fn(); } finally { lock.releaseLock(); }
}
function touch_(code, cid) { cache_().put(seenKey_(code, cid), String(Date.now()), TTL_SECONDS); }
function requireHost_(m, cid) { if (m.host !== cid) throw new Error('Only the room host can do that.'); }
function freeSlot_(m) {
  for (let i = 0; i < MAX_PLAYERS; i++) if (!m.players.some(p => p.slot === i)) return i;
  return -1;
}

function getProg_(m) {
  const out = {};
  if (!m.racers || !m.racers.length) return out;
  const keys = m.racers.map(r => progKey_(m.code, m.round, r.id));
  const vals = cache_().getAll(keys);
  m.racers.forEach((r, i) => { const v = vals[keys[i]]; if (v) out[r.id] = JSON.parse(v); });
  return out;
}
function isDone_(m, prog) {
  if (m.state !== 'race') return false;
  if (Date.now() > m.startAt + TIME_LIMIT_MS + 1500) return true;
  return m.racers.length > 0 && m.racers.every(r => prog[r.id] && prog[r.id].f);
}
function snap_(m, cid) {
  const prog = getProg_(m);
  const seenKeys = m.players.map(p => seenKey_(m.code, p.id));
  const seen = cache_().getAll(seenKeys);
  const now = Date.now();
  const players = m.players.map((p, i) => Object.assign({}, p, {
    away: !seen[seenKeys[i]] || now - Number(seen[seenKeys[i]]) > AWAY_MS
  }));
  return {
    code: m.code, host: m.host, state: m.state, round: m.round, seed: m.seed,
    startAt: m.startAt, timeLimit: TIME_LIMIT_MS, racers: m.racers, players: players,
    progress: prog, done: isDone_(m, prog), serverNow: now,
    inRoom: m.players.some(p => p.id === cid)
  };
}

/* ======================= Client-callable functions ======================= */
function createRoom(name, cid) {
  cid = cleanId_(cid);
  return withLock_(() => {
    let code = '';
    for (let k = 0; k < 50; k++) {
      code = '';
      for (let i = 0; i < 4; i++) code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
      if (!getMeta_(code)) break;
    }
    const m = { code: code, host: cid, state: 'lobby', round: 0, seed: 0, startAt: 0, racers: [],
                players: [{ id: cid, name: cleanName_(name), vehicle: null, slot: 0 }] };
    putMeta_(m); touch_(code, cid);
    return snap_(m, cid);
  });
}

function joinRoom(code, name, cid) {
  code = cleanCode_(code); cid = cleanId_(cid);
  if (code.length !== 4) throw new Error('Room codes have 4 letters.');
  return withLock_(() => {
    const m = requireRoom_(code);
    const me = m.players.find(p => p.id === cid);
    if (me) {
      me.name = cleanName_(name);                       // re-joining (e.g. page reload)
    } else {
      if (m.players.length >= MAX_PLAYERS) throw new Error('Room ' + code + ' is full (5 players max). Ask for a new room.');
      if (m.state === 'race' && !isDone_(m, getProg_(m))) throw new Error('A race is running in room ' + code + '. Try again in a few seconds.');
      m.players.push({ id: cid, name: cleanName_(name), vehicle: null, slot: freeSlot_(m) });
    }
    putMeta_(m); touch_(code, cid);
    return snap_(m, cid);
  });
}

function pickVehicle(code, cid, vehicle) {
  code = cleanCode_(code); cid = cleanId_(cid);
  if (VEHICLE_IDS.indexOf(vehicle) < 0) throw new Error('Unknown vehicle.');
  return withLock_(() => {
    const m = requireRoom_(code);
    if (m.state === 'race' && !isDone_(m, getProg_(m))) throw new Error('Wait until the race finishes.');
    const me = m.players.find(p => p.id === cid);
    if (!me) throw new Error('You are not in this room.');
    const other = m.players.find(p => p.vehicle === vehicle && p.id !== cid);
    if (other) throw new Error('That vehicle is already taken by ' + other.name + '.');
    me.vehicle = vehicle;
    putMeta_(m); touch_(code, cid);
    return snap_(m, cid);
  });
}

function startRace(code, cid) {
  code = cleanCode_(code); cid = cleanId_(cid);
  return withLock_(() => {
    const m = requireRoom_(code);
    requireHost_(m, cid);
    if (m.state === 'race' && !isDone_(m, getProg_(m))) throw new Error('A race is already running.');
    // drop players whose phones have gone away
    const seenKeys = m.players.map(p => seenKey_(code, p.id));
    const seen = cache_().getAll(seenKeys);
    const now = Date.now();
    m.players = m.players.filter((p, i) => p.id === cid || (seen[seenKeys[i]] && now - Number(seen[seenKeys[i]]) < AWAY_MS));
    const missing = m.players.filter(p => !p.vehicle);
    if (missing.length) throw new Error('Waiting for ' + missing.map(p => p.name).join(', ') + ' to pick a vehicle.');
    m.round += 1;
    m.seed = Math.floor(Math.random() * 1e9);
    m.startAt = now + COUNTDOWN_MS;
    m.state = 'race';
    m.racers = m.players.map(p => ({ id: p.id, name: p.name, vehicle: p.vehicle, slot: p.slot }));
    putMeta_(m); touch_(code, cid);
    return snap_(m, cid);
  });
}

function backToLobby(code, cid) {
  code = cleanCode_(code); cid = cleanId_(cid);
  return withLock_(() => {
    const m = requireRoom_(code);
    requireHost_(m, cid);
    m.state = 'lobby';
    putMeta_(m);
    return snap_(m, cid);
  });
}

function leaveRoom(code, cid) {
  code = cleanCode_(code); cid = cleanId_(cid);
  return withLock_(() => {
    const m = getMeta_(code);
    if (!m) return null;
    m.players = m.players.filter(p => p.id !== cid);
    if (!m.players.length) { cache_().remove(metaKey_(code)); return null; }
    if (m.host === cid) m.host = m.players[0].id;     // hand host to the next player
    putMeta_(m);
    return null;
  });
}

/** Called by every phone ~every 0.6 s during a race (1.5 s in the lobby). No lock needed. */
function poll(code, cid, prog) {
  code = cleanCode_(code); cid = cleanId_(cid);
  const m = requireRoom_(code);
  const puts = {};
  puts[seenKey_(code, cid)] = String(Date.now());
  if (prog && m.state === 'race' && Number(prog.round) === m.round && m.racers.some(r => r.id === cid)) {
    puts[progKey_(code, m.round, cid)] = JSON.stringify({
      d:  num_(prog.d, 0, 20000),  s: num_(prog.s, 0, 1000), l: Math.round(num_(prog.l, 0, 2)),
      h:  Math.round(num_(prog.h, 0, 999)), f: !!prog.f, ft: num_(prog.ft, 0, 999),
      fz: !!prog.fz, el: num_(prog.el, -10, 999)
    });
  }
  cache_().putAll(puts, TTL_SECONDS);
  return snap_(m, cid);
}
