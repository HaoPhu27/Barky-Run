const test = require('node:test');
const assert = require('node:assert');
const B = require('../js/engine.js');
const AI = require('../js/ai.js');
const T = B.TRACK;

const seeded = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const seq = (...v) => () => (v.length ? v.shift() : 0);
/* Bàn tự dựng: cún quậy ở ô 13/14 trừ khi chỉ định khác. */
function board(place, n = 3) {
  const s = B.createGame({ players: Array.from({ length: n }, (_, i) => ({ name: 'P' + i })), rng: seeded(1) });
  s.current = 0; s.eventSpaces = []; // luật cơ bản thử riêng, sự kiện có test bên dưới
  for (let i = 1; i <= T; i++) s.track[i] = [...(place[i] || [])];
  const has = id => Object.values(s.track).some(t => t.includes(id));
  if (!has('than')) s.track[13].push('than');
  if (!has('bong')) s.track[14].push('bong');
  B.RACERS.forEach(d => { if (!has(d.id)) s.track[1].push(d.id); });
  return s;
}
const only = (s, die) => { s.dice = [die, ...s.dice.filter(d => d !== die)]; return s; };

test('thiết lập', () => {
  for (let i = 0; i < 200; i++) {
    const s = B.createGame({ players: [{ name: 'a' }, { name: 'b' }, { name: 'c' }], rng: seeded(i) });
    const again = {};
    s.setup.forEach(x => { assert.equal(x.space, ['than', 'bong'].includes(x.dog) ? T + 1 - x.value : x.value); (again[x.space] ||= []).push(x.dog); });
    Object.entries(s.track).forEach(([k, v]) => assert.deepEqual(again[k] || [], v));
    assert.equal(s.dice.length, 6); assert.equal(s.rolled.length, 0);
    const all = Object.entries(s.track).flatMap(([k, v]) => v.map(d => [d, +k]));
    assert.equal(all.length, 7);
    all.forEach(([d, k]) => assert.ok(['than', 'bong'].includes(d) ? k >= T - 2 : k <= 3));
    assert.ok(s.players.every(p => p.coins === 3 && p.cards.length === 5));
  }
});

test('mang nhóm trên lưng và chồng lên trên', () => {
  const s = board({ 3: ['mochi', 'bap', 'reu'], 5: ['song'] });
  const r = B.moveDog(s, 'bap', 2).state;
  assert.deepEqual(r.track[3], ['mochi']);
  assert.deepEqual(r.track[5], ['song', 'bap', 'reu']);
  assert.deepEqual(s.track[3], ['mochi', 'bap', 'reu']);
});

test('đồ ăn vặt +1 lên trên, chủ tấm nhận 1 bánh', () => {
  const s = board({ 3: ['mochi'], 6: ['bap'] });
  s.players[1].tile = { space: 5, side: 'treat' };
  const r = B.moveDog(s, 'mochi', 2).state;
  assert.deepEqual(r.track[6], ['bap', 'mochi']);
  assert.equal(r.players[1].coins, 4);
});

test('vũng bùn −1 chui xuống dưới, kể cả về ô xuất phát', () => {
  const s = board({ 3: ['mochi', 'bap'], 5: ['reu'] });
  s.players[0].tile = { space: 4, side: 'mud' };
  assert.deepEqual(B.moveDog(s, 'bap', 1).state.track[3], ['bap', 'mochi']);
});

test('tấm đảo hướng với cún quậy', () => {
  const s = board({ 12: ['than'], 11: ['mochi'], 9: ['bap'] });
  s.players[0].tile = { space: 10, side: 'treat' };
  assert.deepEqual(B.moveDog(s, 'than', 2).state.track[9], ['bap', 'than']);
  s.players[0].tile.side = 'mud';
  assert.deepEqual(B.moveDog(s, 'than', 2).state.track[11], ['than', 'mochi']);
});

test('quả xám: hai ngoại lệ', () => {
  assert.equal(B.resolveGrey(board({ 9: ['than', 'bong'] }), 'than'), 'bong');
  assert.equal(B.resolveGrey(board({ 9: ['than', 'mochi'] }), 'bong'), 'than');
  assert.equal(B.resolveGrey(board({}), 'bong'), 'bong');
  assert.equal(B.resolveGrey(board({ 9: ['than', 'mochi'], 10: ['bong', 'bap'] }), 'bong'), 'bong');
});

test('cún quậy vượt vạch ngược: ván dừng, chó bị cõng xếp bét', () => {
  const s = only(board({ 1: ['than', 'mochi'], 2: ['bap', 'reu', 'song', 'man'] }), 'grey');
  const { state, events } = B.applyAction(s, { type: 'roll' }, seq(0, 0, 0));
  assert.equal(events.at(-1).type, 'raceEnd');
  assert.equal(events.at(-1).by, 'rogue');
  assert.equal(events.at(-1).ranking[4], 'mochi');
  assert.equal(events.at(-1).ranking[0], 'man');
  assert.equal(state.phase, 'over');
});

test('vượt vạch là dừng, không kích hoạt tấm phía sau vạch', () => {
  const s = board({ [T]: ['mochi'], 5: ['bap'], 1: ['reu', 'song', 'man'] });
  s.players[1].tile = { space: 2, side: 'mud' };
  const r = B.moveDog(s, 'mochi', 2);
  assert.deepEqual(r.state.track[2], ['mochi']);
  assert.equal(r.state.players[1].coins, 3);
  assert.equal(B.isFinished(r.state), true);
});

test('kết đôi: từ 6 người, không từ chối, tính một vé tốt nhất của đồng đội, hết chặng thì tan', () => {
  assert.ok(!B.legalActions(board({}, 5)).some(a => a.type === 'partner'));
  let s = board({ 8: ['mochi'], 5: ['bap'] }, 6);
  assert.equal(B.legalActions(s).filter(a => a.type === 'partner').length, 5);
  s = B.applyAction(s, { type: 'partner', partner: 3 }).state;
  assert.equal(s.players[3].partner, 0);
  assert.deepEqual(B.legalActions(s).filter(a => a.type === 'partner').map(a => a.partner), [2, 4, 5]);
  s.players[0].tickets = [{ dog: 'reu', value: 5 }];
  s.players[3].tickets = [{ dog: 'mochi', value: 5 }, { dog: 'mochi', value: 3 }];
  s.rolled = [1, 2, 3, 4].map(() => ({ die: 'bap', dog: 'bap', value: 1 }));
  const n = B.applyAction(only(s, 'mochi'), { type: 'roll' }, seq(0, 0)).state;
  assert.equal(n.players[0].coins, 3 - 1 + 5);
  assert.equal(n.players[3].coins, 3 + 8);
  assert.ok(n.players.every(p => p.partner === null));
});

test('chỉ nhận 3–8 người', () => {
  [2, 9].forEach(k => assert.throws(() => B.createGame({ players: Array.from({ length: k }, () => ({ name: 'x' })) })));
});

test('luật đặt tấm', () => {
  const s = board({ 1: ['mochi', 'bap', 'reu', 'song', 'man'] });
  s.players[1].tile = { space: 6, side: 'mud' };
  s.players[0].tile = { space: 9, side: 'mud' };
  const t = B.legalActions(s).filter(a => a.type === 'tile');
  const spaces = new Set(t.map(a => a.space));
  [1, 5, 6, 7, 13, 14].forEach(x => assert.ok(!spaces.has(x), 'ô ' + x));
  [2, 8, 9, 10, T].forEach(x => assert.ok(spaces.has(x), 'ô ' + x));
  assert.deepEqual(t.filter(a => a.space === 9).map(a => a.side), ['treat']);
});

test('vé 5/3/2/2, hết thì không lấy được, state cũ giữ nguyên', () => {
  let s = board({}, 4);
  const before = JSON.stringify(s);
  B.applyAction(s, { type: 'ticket', dog: 'bap' });
  assert.equal(JSON.stringify(s), before);
  const got = [];
  for (let i = 0; i < 4; i++) {
    const r = B.applyAction(s, { type: 'ticket', dog: 'bap' });
    got.push(r.events[0].value); s = r.state;
  }
  assert.deepEqual(got, [5, 3, 2, 2]);
  assert.throws(() => B.applyAction(s, { type: 'ticket', dog: 'bap' }));
});

test('tính điểm chặng, đi tiếp người kế, không âm', () => {
  const s = only(board({ 8: ['mochi'], 5: ['bap'] }), 'mochi');
  s.rolled = [1, 2, 3, 4].map(() => ({ die: 'bap', dog: 'bap', value: 1 }));
  s.players[0].tickets = [{ dog: 'mochi', value: 5 }, { dog: 'bap', value: 3 }];
  s.players[1].tickets = [{ dog: 'reu', value: 5 }, { dog: 'reu', value: 3 }];
  s.players[1].coins = 1;
  const { state, events } = B.applyAction(s, { type: 'roll' }, seq(0, 0));
  assert.equal(events.at(-1).type, 'legEnd');
  assert.equal(state.players[0].coins, 3 + 5 + 1 + 1);
  assert.equal(state.players[1].coins, 0);
  assert.equal(state.leg, 2);
  assert.equal(state.current, 1);
  assert.equal(state.dice.length, 6);
});

test('về đích kết thúc ngay; phiếu 8/5/3/2/1/1 và −1', () => {
  const s = only(board({ [T]: ['mochi'], 5: ['bap'], 1: ['reu', 'song', 'man'] }, 7), 'mochi');
  s.bets.winner = [0, 1, 2, 3, 4, 5].map(player => ({ player, dog: 'mochi' }));
  s.bets.winner.splice(1, 0, { player: 6, dog: 'bap' });
  s.bets.loser = [{ player: 6, dog: 'reu' }];
  const { state, events } = B.applyAction(s, { type: 'roll' }, seq(0, 0));
  assert.deepEqual(events.slice(-2).map(e => e.type), ['legEnd', 'raceEnd']);
  assert.deepEqual(events.at(-1).winnerBets.map(b => b.delta), [8, -1, 5, 3, 2, 1, 1]);
  assert.equal(events.at(-1).loserBets[0].delta, 8);
  assert.equal(state.phase, 'over');
  assert.deepEqual(B.legalActions(state), []);
});

const fire = (s, dog, id) => { const n = B._clone(s), at = +Object.keys(n.track).find(k => n.track[k].includes(dog)), ev = []; B._runEvent(n, dog, at, ev, Math.random, id); return { s: n, ev }; };
test('sự kiện lên con vừa bước vào', () => {
  const s = board({ 9: ['song', 'mochi', 'bap'], 13: ['reu'], 20: ['than'], 21: ['bong'], 4: ['man'] });
  assert.deepEqual(fire(s, 'mochi', 'bike').s.track[11], ['mochi', 'bap']);
  const back = board({ 9: ['mochi', 'bap'], 7: ['reu'] });
  assert.deepEqual(fire(back, 'mochi', 'lamp').s.track[7], ['mochi', 'bap', 'reu']);
  const shook = fire(s, 'mochi', 'shake').s;
  assert.deepEqual([shook.track[9], shook.track[10]], [['song', 'bap'], ['mochi']]);
  assert.deepEqual(fire(s, 'mochi', 'ladder').s.track[9], ['song', 'bap', 'mochi']);
  assert.deepEqual(fire(s, 'mochi', 'cat').s.track[13], ['reu', 'mochi', 'bap']);
  assert.deepEqual(fire(s, 'reu', 'cat').s.track[20], ['than', 'reu']);
  assert.deepEqual(fire(s, 'man', 'lamp').s.track[2], ['man']);
  assert.deepEqual(fire(board({ 2: ['mochi'] }), 'mochi', 'lamp').s.track[1].includes('mochi'), true); // không lùi quá vạch
  assert.deepEqual(fire(board({ [T]: ['than'] }), 'than', 'lamp').s.track[T], ['than']);
});
test('sự kiện lên các con khác', () => {
  const s = board({ 1: ['man'], 5: ['reu', 'song'], 6: ['than', 'bap'], 9: ['mochi'] });
  const t = fire(s, 'mochi', 'thunder').s.track;
  assert.deepEqual([t[1], t[4], t[5], t[6], t[9]], [['man'], ['reu', 'song'], ['bap'], ['than'], ['mochi']]);
  const x = fire(s, 'mochi', 'sausage').s.track;
  assert.deepEqual([x[2], x[6], x[7], x[9]], [['man'], ['than', 'reu', 'song'], ['bap'], ['mochi']]);
  assert.deepEqual(fire(s, 'mochi', 'hose').s.track[6], ['bap', 'than']);
  const g = board({ 12: ['than', 'bong', 'reu'] });
  const y = fire(g, 'mochi', 'stick').s.track;
  assert.deepEqual(y[10], ['bong', 'reu', 'than']);
  const end = fire(board({ [T]: ['bap'], 9: ['mochi'] }), 'mochi', 'sausage').s;
  assert.equal(B.isFinished(end), true); assert.equal(B.ranking(end)[0], 'bap');
});
test('ngủ trưa: lần gọi kế tiếp không chạy, sau đó chạy lại bình thường', () => {
  let s = fire(only(board({ 9: ['mochi'] }), 'mochi'), 'mochi', 'nap').s;
  assert.deepEqual(s.asleep, ['mochi']);
  const r = B.applyAction(s, { type: 'roll' }, seq(0, .99));
  assert.equal(r.events[1].type, 'wake'); assert.deepEqual(r.state.track[9], ['mochi']); assert.deepEqual(r.state.asleep, []);
  assert.equal(r.state.players[0].rollTickets, 1);
});
test('bước vào ô sự kiện thì kích hoạt, kể cả do tấm đẩy vào; không đặt tấm lên ô sự kiện; không lặp sự kiện', () => {
  const s = board({ 7: ['mochi'] }); s.eventSpaces = [9, 12];
  assert.equal(B.moveDog(s, 'mochi', 1).events.length, 1);
  assert.equal(B.moveDog(s, 'mochi', 2).events[1].type, 'event');
  s.players[1].tile = { space: 8, side: 'treat' };
  assert.deepEqual(B.moveDog(s, 'mochi', 1).events.map(e => e.type), ['move', 'tileHit', 'move', 'event', 'settle']);
  assert.ok(!B.legalActions(s).some(a => a.type === 'tile' && [9, 12].includes(a.space)));
  s.lastEvent = 'bike';
  for (let i = 0; i < 200; i++) assert.notEqual(B.moveDog(s, 'mochi', 2).events.find(e => e.type === 'event').id, 'bike');
});

test('500 ván ngẫu nhiên giữ bất biến', () => {
  const seen = new Set();
  for (let g = 0; g < 500; g++) {
    const rng = seeded(g * 7919 + 3);
    let s = B.createGame({ players: Array.from({ length: 3 + g % 6 }, () => ({ name: 'x' })), rng }), n = 0;
    const three = p => 3 + Object.values(p.earned).reduce((a, b) => a + b, 0);
    while (s.phase === 'play') {
      const acts = B.legalActions(s);
      const a = rng() < 0.5 ? acts[0] : acts[Math.floor(rng() * acts.length)];
      const out = B.applyAction(s, a, rng); s = out.state;
      out.events.forEach(e => { if (e.type === 'event') seen.add(e.id); });
      assert.equal(new Set(Object.values(s.track).flat()).size, 7);
      assert.equal(Object.values(s.track).flat().length, 7);
      assert.ok(s.players.every(p => p.coins >= 0));
      assert.ok(++n < 5000);
    }
    s.players.forEach(p => assert.equal(three(p), p.coins)); // nguồn bánh cộng lại đúng số bánh
  }
  assert.equal(seen.size, B.EVENTS.length);
});

test('AI: xác suất hợp lệ, chơi hết 20 ván, đủ nhanh', () => {
  const rng = seeded(42);
  const start = B.createGame({ players: [{ name: 'a' }, { name: 'b' }, { name: 'c' }], rng });
  const sum = Object.values(AI.legOdds(start, { rng })).reduce((t, o) => t + o.first, 0);
  assert.ok(Math.abs(sum - 1) < 1e-6);
  let worst = 0; const used = {};
  for (let g = 0; g < 20; g++) {
    let s = B.createGame({ players: Array.from({ length: g % 2 ? 4 : 7 }, (_, i) => ({ name: 'm' + i, isAI: true })), rng });
    while (s.phase === 'play') {
      const t = performance.now();
      const a = AI.chooseAction(s, { rng });
      worst = Math.max(worst, performance.now() - t);
      used[a.type] = (used[a.type] || 0) + 1;
      s = B.applyAction(s, a, rng).state;
    }
  }
  console.log('AI chậm nhất', worst.toFixed(0) + 'ms', used);
  assert.ok(worst < 300);
  ['roll', 'ticket', 'tile', 'bet', 'partner'].forEach(k => assert.ok(used[k] > 0, k));
});
