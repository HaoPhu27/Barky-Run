/* Phục vụ trang game và WebSocket trên cùng một cổng. Chạy: npm start */
'use strict';
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'), crypto = require('node:crypto');
const { WebSocketServer } = require('ws');
const { Rooms } = require('./rooms.js');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.md': 'text/plain; charset=utf-8' };

/* Chỉ những file game cần mới được phục vụ; nén sẵn một lần rồi giữ trong bộ nhớ. */
function loadFiles() {
  const list = ['index.html', 'assets/CREDITS.md', ...['js', 'css'].flatMap(d => fs.readdirSync(path.join(ROOT, d)).map(f => `${d}/${f}`))].filter(f => TYPES[path.extname(f)]);
  return new Map(list.map(f => {
    const raw = fs.readFileSync(path.join(ROOT, f));
    return ['/' + f, { raw, gz: zlib.gzipSync(raw, { level: 6 }), type: TYPES[path.extname(f)], tag: `"${crypto.createHash('sha1').update(raw).digest('hex').slice(0, 20)}"` }];
  }));
}

function createServer(options = {}) {
  const files = loadFiles(), rooms = new Rooms(options);
  const server = http.createServer((req, res) => {
    const url = req.url.split('?')[0];
    if (url === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
    const f = files.get(url === '/' ? '/index.html' : url);
    if (!f || !['GET', 'HEAD'].includes(req.method)) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Không có trang này'); }
    const head = { 'Content-Type': f.type, ETag: f.tag, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', Vary: 'Accept-Encoding' };
    if (req.headers['if-none-match'] === f.tag) { res.writeHead(304, head); return res.end(); }
    const gz = /\bgzip\b/.test(req.headers['accept-encoding'] || ''), body = gz ? f.gz : f.raw;
    if (gz) head['Content-Encoding'] = 'gzip';
    res.writeHead(200, { ...head, 'Content-Length': body.length }); res.end(req.method === 'HEAD' ? undefined : body);
  });

  const sameSite = req => { if (!req.headers.origin) return true; try { return new URL(req.headers.origin).host === req.headers.host; } catch { return false; } };
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096, verifyClient: ({ req }) => sameSite(req) });
  wss.on('connection', ws => {
    let seat = null, budget = 30; ws.alive = true;
    const send = msg => { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); };
    const refill = setInterval(() => { budget = Math.min(30, budget + 5); }, 1000);
    const enter = make => { if (seat) throw new Error('Bạn đang ở trong một phòng rồi'); seat = make(); };
    const handlers = {
      create: m => enter(() => rooms.create(m.name, send)),
      join: m => enter(() => rooms.get(m.code).join(m.name, send)),
      resume: m => enter(() => rooms.get(m.code).resume(m.token, send, !!m.soft)),
      leave: () => { if (seat) { seat.room.leave(seat.member); seat = null; } },
      bots: m => seat && seat.room.setBots(seat.member, m.n),
      level: m => seat && seat.room.setLevel(seat.member, m.level),
      chat: m => seat && seat.room.chat(seat.member, m.text),
      start: () => seat && seat.room.start(seat.member),
      again: () => seat && seat.room.again(seat.member),
      act: m => seat && seat.room.act(seat.member, m.action, m.seq),
      ping: () => {}
    };
    ws.on('pong', () => { ws.alive = true; });
    ws.on('message', data => {
      if (--budget < 0) return ws.close(1008, 'too many messages');
      let m; try { m = JSON.parse(data); } catch { return ws.close(1003, 'bad message'); }
      if (!m || !Object.hasOwn(handlers, m.t)) return;
      try { handlers[m.t](m); } catch (e) { send({ t: 'error', re: m.t, msg: e.message, gone: !!e.gone }); }
    });
    ws.on('error', () => {});
    ws.on('close', () => { clearInterval(refill); if (seat) seat.room.disconnect(seat.member, send); });
  });
  const beat = setInterval(() => wss.clients.forEach(ws => { if (!ws.alive) return ws.terminate(); ws.alive = false; ws.ping(); }), 25000);
  server.on('close', () => clearInterval(beat));
  return { server, wss, rooms };
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 5178;
  const { server, wss } = createServer();
  server.listen(port, '0.0.0.0', () => console.log(`Barky Run: http://localhost:${port}`));
  process.on('SIGTERM', () => { wss.clients.forEach(c => c.close(1012, 'restart')); server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 3000).unref(); });
}
module.exports = { createServer };
