const test = require('node:test');
const assert = require('node:assert');
const WebSocket = require('ws');
const { createServer } = require('../server/index.js');
const AI = require('../js/ai.js');

async function up(options) {
  const s = createServer({ pace: 0, turnMs: 5000, awayMs: 20, ...options });
  await new Promise(r => s.server.listen(0, '127.0.0.1', r));
  const port = s.server.address().port, open = [];
  return {
    ...s, port,
    async client(headers) {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers }), log = [], waits = []; open.push(ws);
      const c = { ws, log, send: m => ws.send(JSON.stringify(m)), on: null,
        until: (f, ms = 4000) => new Promise((ok, no) => { const hit = log.find(f); if (hit) return ok(hit); const t = setTimeout(() => no(new Error('hết giờ chờ: ' + f)), ms); waits.push({ f, ok: m => { clearTimeout(t); ok(m); } }); }) };
      ws.on('message', d => { const m = JSON.parse(d); log.push(m); waits.filter(w => w.f(m)).forEach(w => { waits.splice(waits.indexOf(w), 1); w.ok(m); }); c.on?.(m); });
      await new Promise((ok, no) => { ws.once('open', ok); ws.once('error', no); });
      return c;
    },
    down() { open.forEach(w => w.terminate()); s.rooms.map.forEach(r => { clearTimeout(r.timer); clearTimeout(r.empty); r.members.forEach(m => clearTimeout(m.drop)); }); s.wss.close(); return new Promise(r => { s.server.close(r); s.server.closeAllConnections(); }); }
  };
}
async function room(s, names) {
  const [first, ...rest] = names, a = await s.client(); a.send({ t: 'create', name: first });
  const j = await a.until(m => m.t === 'joined'), all = [a];
  for (const name of rest) { const c = await s.client(); c.send({ t: 'join', code: j.code.toLowerCase(), name }); await c.until(m => m.t === 'joined'); all.push(c); }
  return { all, code: j.code, token: j.token };
}
const autoplay = c => { c.on = m => { if (['begin', 'step', 'sync'].includes(m.t) && m.state.phase === 'play' && m.state.current === m.you) c.send({ t: 'act', action: AI.chooseAction(m.state), seq: m.seq }); }; };

test('3 người + 2 máy chơi hết ván, ai cũng thấy cùng kết quả, phiếu được giữ kín', async t => {
  const s = await up(); t.after(() => s.down());
  const { all } = await room(s, ['An', 'Bình', 'Chi']); all.forEach(autoplay);
  all[0].send({ t: 'start' });
  const ends = await Promise.all(all.map(c => c.until(m => m.t === 'step' && m.state.phase === 'over', 30000)));
  ends.forEach(e => assert.deepEqual(e.state.result, ends[0].state.result));
  assert.equal(ends[0].state.players.length, 5);
  let hidden = 0;
  all.forEach(c => c.log.filter(m => m.state && m.state.phase === 'play').forEach(m => {
    ['winner', 'loser'].forEach(k => m.state.bets[k].forEach(b => { if (b.player !== m.you) { assert.equal(b.dog, null); hidden++; } }));
    m.state.players.forEach(p => { if (p.id !== m.you) assert.ok(p.cards.every(x => x === null)); });
    (m.events || []).forEach(e => { if (e.type === 'bet' && e.player !== m.you) assert.equal(e.dog, null); });
  }));
  assert.ok(hidden > 0);
  all[1].send({ t: 'again' }); assert.match((await all[1].until(m => m.t === 'error')).msg, /chủ phòng/);
  const n = all[2].log.length; all[0].send({ t: 'again' }); await all[2].until(m => m.t === 'lobby' && all[2].log.indexOf(m) >= n);
});

test('chặn đi sai lượt, sai luật, không phải chủ phòng, phòng không có', async t => {
  const s = await up(); t.after(() => s.down());
  const { all } = await room(s, ['An', 'Bình', 'Chi']);
  all[1].send({ t: 'start' }); assert.match((await all[1].until(m => m.t === 'error')).msg, /chủ phòng/);
  all[0].send({ t: 'bots', n: 0 }); all[0].send({ t: 'start' });
  const b = await all[0].until(m => m.t === 'begin'), cur = b.state.current, other = (cur + 1) % 3;
  all[other].log.length = 0; all[other].send({ t: 'act', action: { type: 'roll' }, seq: 0 }); assert.match((await all[other].until(m => m.t === 'error')).msg, /lượt/);
  all[cur].log.length = 0; all[cur].send({ t: 'act', action: { type: 'tile', space: 1, side: 'mud' }, seq: 0 }); assert.match((await all[cur].until(m => m.t === 'error')).msg, /hợp lệ/);
  const x = await s.client(); x.send({ t: 'join', code: 'ZZZZZ', name: 'x' }); assert.equal((await x.until(m => m.t === 'error')).gone, true);
  x.send({ t: 'constructor' }); x.send({ t: 'ping' }); assert.equal(x.ws.readyState, 1);
});

test('rớt mạng: máy đi thay, vào lại đúng ghế; rời hẳn thì thành máy', async t => {
  const s = await up(); t.after(() => s.down());
  const { all, code, token } = await room(s, ['An', 'Bình', 'Chi']); autoplay(all[1]); autoplay(all[2]);
  all[0].send({ t: 'bots', n: 0 }); all[0].send({ t: 'start' }); await all[0].until(m => m.t === 'begin');
  all[0].ws.terminate();
  await all[1].until(m => m.t === 'presence' && m.away.includes(0));
  await all[1].until(m => m.t === 'step' && m.events[0].player === 0);
  const back = await s.client(); back.send({ t: 'resume', code, token });
  assert.equal((await back.until(m => m.t === 'sync')).you, 0);
  back.send({ t: 'leave' }); assert.equal((await all[1].until(m => m.t === 'bot')).seat, 0);
  assert.equal(s.rooms.map.get(code).state.players[0].isAI, true);
});

test('trò chuyện: tới mọi người, giới hạn tốc độ và độ dài, người vào sau xem lại được; chủ phòng chọn trình độ máy', async t => {
  const s = await up(); t.after(() => s.down());
  const { all, code } = await room(s, ['An', 'Bình']);
  all[1].send({ t: 'chat', text: '  <b>chào</b>\u0000 ' + 'x'.repeat(300) }); all[1].send({ t: 'chat', text: 'dồn dập' });
  const m = await all[0].until(x => x.t === 'chat' && !x.all);
  assert.equal(m.lines[0].name, 'Bình'); assert.equal(m.lines[0].text.length, 120);
  const late = await s.client(); late.send({ t: 'join', code, name: 'Chi' });
  assert.equal((await late.until(x => x.t === 'chat' && x.all)).lines.length, 1);
  all[1].send({ t: 'level', level: 'hard' }); assert.match((await all[1].until(x => x.t === 'error')).msg, /chủ phòng/);
  all[0].send({ t: 'level', level: 'constructor' }); all[0].send({ t: 'level', level: 'hard' }); await all[0].until(x => x.t === 'lobby' && x.level === 'hard');
  all[0].send({ t: 'start' }); assert.ok((await all[0].until(x => x.t === 'begin')).state.players.filter(p => p.isAI).every(p => p.level === 'hard'));
});

test('hết giờ thì máy đi thay người đang ngồi yên', async t => {
  const s = await up({ turnMs: 60 }); t.after(() => s.down());
  const { all } = await room(s, ['An']); all[0].send({ t: 'start' });
  await all[0].until(m => m.t === 'step' && m.events[0].player === 0);
});

test('trang web: phục vụ đúng file, chặn file ngoài danh sách và nguồn lạ', async t => {
  const s = await up(); t.after(() => s.down());
  const get = p => fetch(`http://127.0.0.1:${s.port}${p}`);
  assert.equal((await get('/')).status, 200); assert.equal((await get('/js/engine.js')).status, 200); assert.equal((await get('/healthz')).status, 200);
  for (const p of ['/package.json', '/server/index.js', '/.git/config', '/js/../package.json', '/%2e%2e/package.json']) assert.equal((await get(p)).status, 404, p);
  await assert.rejects(s.client({ Origin: 'https://example.com' }));
});
