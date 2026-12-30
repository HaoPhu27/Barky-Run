/* Phòng chơi online. Máy chủ giữ ván thật, tự đổ bóng và kiểm luật; trình duyệt chỉ gửi ý định. */
'use strict';
const crypto = require('node:crypto');
const B = require('../js/engine.js');
const AI = require('../js/ai.js');

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // bỏ ký tự dễ nhầm
const MAX_SEATS = 8, MIN_SEATS = 3;
const rng = () => crypto.randomInt(2 ** 32) / 2 ** 32;
const cleanName = s => String(s ?? '').replace(/[\p{C}<>]/gu, '').trim().slice(0, 14) || 'Khách';

/* Người khác chỉ thấy SỐ phiếu đã úp, không thấy úp con nào. Hết ván thì lật hết. */
function stateFor(state, you) {
  if (state.phase === 'over') return state;
  const s = B._clone(state);
  s.players.forEach(p => { if (p.id !== you) p.cards = p.cards.map(() => null); });
  for (const pile of ['winner', 'loser']) s.bets[pile] = s.bets[pile].map(b => (b.player === you ? b : { player: b.player, dog: null }));
  return s;
}
const eventsFor = (events, you) => events.map(e => (e.type === 'bet' && e.player !== you ? { ...e, dog: null } : e));

/* Thời gian các trình duyệt cần để diễn xong, để máy không đi dồn dập. */
function playTime(events) {
  return events.reduce((t, e) => t + ({ ticket: 400, tile: 550, bet: 400, partner: 550, roll: 2350, tileHit: 320, event: 3000, settle: 950, wake: 900, legEnd: 6000 }[e.type] || 0)
    + (e.type === 'move' ? 220 + 420 * Math.min((e.to - e.from + B.TRACK) % B.TRACK, (e.from - e.to + B.TRACK) % B.TRACK) : 0), 700);
}
const setupTime = state => 2200 + state.setup.reduce((t, s) => t + 1650 + 380 * s.value, 0);

class Rooms {
  /* pace = 0 dùng cho test: bỏ mọi khoảng chờ diễn hoạt. */
  constructor({ pace = 1, turnMs = 90000, awayMs = 12000, emptyMs = 600000, maxRooms = 200 } = {}) {
    Object.assign(this, { pace, turnMs, awayMs, emptyMs, maxRooms }); this.map = new Map();
  }
  create(name, send) {
    if (this.map.size >= this.maxRooms) throw new Error('Máy chủ đang đầy phòng, thử lại sau ít phút');
    let code; do { code = Array.from({ length: 5 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join(''); } while (this.map.has(code));
    const room = new Room(this, code); this.map.set(code, room);
    return room.join(name, send);
  }
  get(code) {
    const room = this.map.get(String(code ?? '').toUpperCase().trim());
    if (!room) throw Object.assign(new Error('Không tìm thấy phòng này. Có thể phòng đã đóng.'), { gone: true });
    return room;
  }
}

class Room {
  constructor(owner, code) { Object.assign(this, { owner, code, members: [], bots: 2, level: 'normal', lines: [], state: null, seq: 0, timer: null, deadline: 0, empty: null }); }

  get host() { return this.members.find(m => m.send) || this.members[0]; }
  join(name, send) {
    if (this.state) throw new Error('Phòng này đang chơi dở, đợi ván sau nhé');
    if (this.members.length >= MAX_SEATS) throw new Error('Phòng đã đủ 8 người');
    const m = { token: crypto.randomBytes(16).toString('hex'), name: cleanName(name), send, seat: null, left: false };
    this.members.push(m); this.bots = Math.min(this.bots, MAX_SEATS - this.members.length);
    this.keep(); m.send({ t: 'joined', code: this.code, token: m.token }); m.send({ t: 'chat', all: true, lines: this.lines }); this.lobby();
    return { room: this, member: m };
  }
  resume(token, send, soft) {
    const m = this.members.find(x => x.token === token && !x.left);
    if (!m) throw Object.assign(new Error('Chỗ của bạn trong phòng không còn nữa'), { gone: true });
    if (m.send && soft) throw Object.assign(new Error('Chỗ này đang mở ở tab khác'), { gone: true });
    if (m.send) m.send({ t: 'replaced' });
    m.send = send; clearTimeout(m.drop); this.keep();
    m.send({ t: 'joined', code: this.code, token: m.token }); m.send({ t: 'chat', all: true, lines: this.lines });
    if (this.state) { this.schedule(this.owner.pace * 500); m.send({ t: 'sync', ...this.pack(m) }); this.presence(); } else this.lobby();
    return { room: this, member: m };
  }
  /* Rớt mạng: giữ chỗ. Ở sảnh thì 30 giây sau mới bỏ chỗ. */
  disconnect(m, send) {
    if (m.send !== send) return;
    m.send = null;
    if (this.state) { this.presence(); if (this.state.players[this.state.current].id === m.seat) this.schedule(0); }
    else { m.drop = setTimeout(() => this.leave(m), 30000); m.drop.unref?.(); this.lobby(); }
    this.keep();
  }
  /* Rời hẳn: trong ván thì máy chơi thay ghế đó. */
  leave(m) {
    clearTimeout(m.drop); m.send = null; m.left = true; this.members = this.members.filter(x => x !== m);
    if (this.state && m.seat !== null) {
      this.state.players[m.seat].isAI = true; this.toAll(x => ({ t: 'bot', seat: m.seat }));
      if (this.state.current === m.seat) this.schedule(0);
    } else this.lobby();
    this.keep();
  }
  keep() {
    clearTimeout(this.empty);
    if (this.members.some(m => m.send)) return;
    clearTimeout(this.timer);
    this.empty = setTimeout(() => { clearTimeout(this.timer); this.owner.map.delete(this.code); }, this.members.length ? this.owner.emptyMs : 0);
    this.empty.unref?.();
  }

  toAll(make) { this.members.forEach(m => { if (m.send) m.send(make(m)); }); }
  lobby() { this.toAll(m => ({ t: 'lobby', code: this.code, bots: this.bots, level: this.level, host: m === this.host, members: this.members.map(x => ({ name: x.name, host: x === this.host, online: !!x.send, you: x === m })) })); }
  presence() { this.toAll(m => ({ t: 'presence', host: m === this.host, away: this.members.filter(x => !x.send && x.seat !== null).map(x => x.seat) })); }
  pack(m) { return { state: stateFor(this.state, m.seat), you: m.seat, seq: this.seq, host: m === this.host, left: Math.max(0, this.deadline - Date.now()) }; }
  needHost(m) { if (m !== this.host) throw new Error('Chỉ chủ phòng làm được việc này'); }

  setBots(m, n) {
    this.needHost(m); if (this.state) return;
    this.bots = Math.max(0, Math.min(MAX_SEATS - this.members.length, Math.trunc(Number(n)) || 0)); this.lobby();
  }
  setLevel(m, level) { this.needHost(m); if (!this.state && Object.hasOwn(AI.LEVELS, level)) { this.level = level; this.lobby(); } }
  /* Tối đa 120 ký tự, mỗi người cách nhau 1 giây; giữ 40 dòng cuối cho người vào lại. */
  chat(m, text) {
    const clean = String(text ?? '').replace(/\p{C}/gu, ' ').trim().slice(0, 120), now = Date.now();
    if (!clean || now - (m.said || 0) < 1000) return;
    m.said = now; const line = { name: m.name, text: clean }; this.lines = [...this.lines, line].slice(-40);
    this.toAll(() => ({ t: 'chat', lines: [line] }));
  }
  start(m) {
    this.needHost(m); if (this.state) return;
    const total = this.members.length + this.bots;
    if (total < MIN_SEATS) throw new Error('Cần ít nhất 3 người, thêm bạn hoặc thêm máy');
    const names = ['Khoai', 'Bưởi', 'Cà Phê', 'Đậu', 'Gừng', 'Mít', 'Sả', 'Chanh'].filter(n => !this.members.some(x => x.name === n));
    this.members.forEach((x, i) => { x.seat = i; });
    this.state = B.createGame({ players: [...this.members.map(x => ({ name: x.name, isAI: false })), ...names.slice(0, this.bots).map(name => ({ name, isAI: true, level: this.level }))], rng });
    this.seq = 0; this.schedule(this.owner.pace * setupTime(this.state));
    this.toAll(x => ({ t: 'begin', ...this.pack(x) })); this.presence();
  }
  again(m) {
    this.needHost(m); if (!this.state || this.state.phase !== 'over') return;
    this.state = null; clearTimeout(this.timer); this.members.forEach(x => { x.seat = null; });
    this.members.filter(x => !x.send).forEach(x => this.leave(x));
    this.bots = Math.min(this.bots, MAX_SEATS - this.members.length); this.lobby();
  }
  act(m, action, seq) {
    if (!this.state || this.state.phase !== 'play') throw new Error('Ván chưa chạy');
    if (this.state.current !== m.seat || seq !== this.seq) throw new Error('Chưa tới lượt bạn');
    const a = action && typeof action === 'object' ? action : {};
    const legal = B.legalActions(this.state).find(l => Object.keys(l).every(k => l[k] === a[k]));
    if (!legal) throw new Error('Nước đi này không hợp lệ');
    this.apply(legal);
  }
  apply(action) {
    const { state, events } = B.applyAction(this.state, action, rng);
    this.state = state; this.seq += 1; this.schedule(this.owner.pace * playTime(events));
    this.toAll(m => ({ t: 'step', events: eventsFor(events, m.seat), ...this.pack(m) }));
  }
  /* Hẹn giờ cho lượt kế: máy đi ngay sau khi diễn xong; người có hạn, rớt mạng thì hạn ngắn hơn. */
  schedule(animation) {
    clearTimeout(this.timer); this.deadline = 0;
    if (!this.state || this.state.phase !== 'play' || !this.members.some(m => m.send)) return;
    const p = this.state.players[this.state.current], who = this.members.find(m => m.seat === p.id);
    const extra = p.isAI || !who ? 0 : who.send ? this.owner.turnMs : this.owner.awayMs;
    if (extra) this.deadline = Date.now() + animation + extra;
    this.timer = setTimeout(() => this.apply(AI.chooseAction(this.state, { rng })), animation + extra);
  }
}
module.exports = { Rooms, stateFor, eventsFor };
