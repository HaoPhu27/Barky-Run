/* Barky Run – luật chơi. Hàm thuần, không đụng DOM. Xem docs/SPEC.md */
(function (root) {
  'use strict';
  const TRACK = 16;
  const RACERS = [
    { id: 'mochi', name: 'Mochi', color: '#E4572E' },
    { id: 'bap', name: 'Bắp', color: '#F2B134' },
    { id: 'reu', name: 'Rêu', color: '#4C9F70' },
    { id: 'song', name: 'Sóng', color: '#3A86C8' },
    { id: 'man', name: 'Mận', color: '#8E5BA6' }
  ];
  const ROGUES = [
    { id: 'than', name: 'Than', color: '#2F2B2B' },
    { id: 'bong', name: 'Bông', color: '#F7F3EA' }
  ];
  const RACER_IDS = RACERS.map(d => d.id);
  const ROGUE_IDS = ROGUES.map(d => d.id);
  const TICKETS = [5, 3, 2, 2];
  const BET_PAY = [8, 5, 3, 2, 1];

  const clone = o => JSON.parse(JSON.stringify(o));
  const isRacer = id => RACER_IDS.includes(id);
  const randInt = (rng, n) => Math.min(n - 1, Math.floor(rng() * n));
  const betPay = nth => BET_PAY[Math.min(nth, BET_PAY.length - 1)];
  const freshDice = () => [...RACER_IDS, 'grey'];
  const freshTickets = () => Object.fromEntries(RACER_IDS.map(id => [id, [...TICKETS]]));

  function shuffle(list, rng) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = randInt(rng, i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function createGame({ players, rng = Math.random }) {
    if (!players || players.length < 3 || players.length > 8) throw new Error('Cần 3–8 người chơi');
    const track = {};
    for (let i = 1; i <= TRACK; i++) track[i] = [];
    // Đường đua trống; tung cho từng con để xếp chỗ. Lưu thứ tự để giao diện diễn lại. Xong thì mọi quả bóng về xô.
    const setup = [];
    const put = (dog, value, space) => { track[space].push(dog); setup.push({ dog, value, space }); };
    shuffle(RACER_IDS, rng).forEach(id => { const v = 1 + randInt(rng, 3); put(id, v, v); });
    shuffle(ROGUE_IDS, rng).forEach(id => { const v = 1 + randInt(rng, 3); put(id, v, TRACK + 1 - v); });
    return {
      players: players.map((p, id) => ({
        id, name: p.name, isAI: !!p.isAI, coins: 3, tile: null,
        cards: [...RACER_IDS], tickets: [], rollTickets: 0, partner: null
      })),
      current: randInt(rng, players.length), leg: 1, turn: 1, track, setup, finished: false,
      laps: Object.fromEntries(RACER_IDS.map(id => [id, 0])),
      dice: freshDice(), rolled: [], tickets: freshTickets(),
      bets: { winner: [], loser: [] }, phase: 'play', result: null
    };
  }

  function locate(state, dog) {
    for (let space = 1; space <= TRACK; space++) {
      const index = state.track[space].indexOf(dog);
      if (index >= 0) return { space, index };
    }
    throw new Error('Không thấy chó: ' + dog);
  }

  function ranking(state) {
    const key = id => {
      const at = locate(state, id);
      return (state.laps[id] * TRACK + at.space) * 10 + at.index;
    };
    const keys = Object.fromEntries(RACER_IDS.map(id => [id, key(id)]));
    return [...RACER_IDS].sort((a, b) => keys[b] - keys[a]);
  }

  /* Bất kỳ con nào vượt vạch, xuôi hay ngược, đều kết thúc cuộc đua. */
  const isFinished = state => !!state.finished;

  function resolveGrey(state, face) {
    const at = {}, carries = {};
    ROGUE_IDS.forEach(id => {
      at[id] = locate(state, id);
      carries[id] = state.track[at[id].space].slice(at[id].index + 1).some(isRacer);
    });
    const [a, b] = ROGUE_IDS;
    if (at[a].space === at[b].space && Math.abs(at[a].index - at[b].index) === 1) {
      return at[a].index > at[b].index ? a : b;
    }
    if (carries[a] !== carries[b]) return carries[a] ? a : b;
    return face;
  }

  /* Dịch cả nhóm `dir` ô một bước, cập nhật vòng của chó đua trong nhóm. */
  function step(state, group, space, dir) {
    let next = space + dir, lap = 0;
    if (next > TRACK) { next = 1; lap = 1; }
    if (next < 1) { next = TRACK; lap = -1; }
    if (lap) {
      state.finished = true;
      group.forEach(id => { if (isRacer(id)) state.laps[id] += lap; });
    }
    return next;
  }

  /* Bản sửa trực tiếp state – dùng nội bộ và cho mô phỏng của AI. */
  function moveInPlace(state, dog, steps, events) {
    const { space: from, index } = locate(state, dog);
    const dir = isRacer(dog) ? 1 : -1;
    const group = state.track[from].splice(index);
    let to = from;
    for (let i = 0; i < steps; i++) to = step(state, group, to, dir);
    events.push({ type: 'move', group: [...group], from, to, under: false });

    const owner = state.players.find(p => p.tile && p.tile.space === to);
    if (!owner || state.finished) { state.track[to].push(...group); return; }

    owner.coins += 1;
    const side = owner.tile.side;
    events.push({ type: 'tileHit', space: to, side, owner: owner.id });
    const under = side === 'mud';
    const end = step(state, group, to, under ? -dir : dir);
    if (under) state.track[end].unshift(...group); else state.track[end].push(...group);
    events.push({ type: 'move', group: [...group], from: to, to: end, under });
  }

  function moveDog(state, dog, steps) {
    const next = clone(state), events = [];
    moveInPlace(next, dog, steps, events);
    return { state: next, events };
  }

  function tileSpaces(state, playerId) {
    const taken = state.players.filter(p => p.id !== playerId && p.tile).map(p => p.tile.space);
    const out = [];
    for (let s = 2; s <= TRACK; s++) {
      if (state.track[s].length) continue;
      if (taken.some(t => Math.abs(t - s) <= 1)) continue;
      out.push(s);
    }
    return out;
  }

  function legalActions(state) {
    if (state.phase !== 'play') return [];
    const me = state.players[state.current];
    const out = [{ type: 'roll' }];
    RACER_IDS.forEach(dog => { if (state.tickets[dog].length) out.push({ type: 'ticket', dog }); });
    tileSpaces(state, me.id).forEach(space => ['treat', 'mud'].forEach(side => {
      if (me.tile && me.tile.space === space && me.tile.side === side) return;
      out.push({ type: 'tile', space, side });
    }));
    if (state.players.length >= 6 && me.partner === null) {
      state.players.forEach(p => { if (p.id !== me.id && p.partner === null) out.push({ type: 'partner', partner: p.id }); });
    }
    ['winner', 'loser'].forEach(pile => me.cards.forEach(dog => out.push({ type: 'bet', pile, dog })));
    return out;
  }

  const sameAction = (a, b) => ['type', 'dog', 'space', 'side', 'pile', 'partner'].every(k => a[k] === b[k]);

  function scoreLeg(state, events) {
    const order = ranking(state);
    const paid = state.players.map(p => p.tickets.map(t => ({
      ...t, delta: t.dog === order[0] ? t.value : t.dog === order[1] ? 1 : -1
    })));
    const scores = state.players.map(p => {
      const tickets = paid[p.id];
      // Kết đôi: được tính thêm một vé có lời nhất của đồng đội (đồng đội không mất vé đó).
      const best = p.partner === null ? null : paid[p.partner].reduce((a, t) => (t.delta > (a ? a.delta : 0) ? t : a), null);
      const total = tickets.reduce((sum, t) => sum + t.delta, 0) + p.rollTickets + (best ? best.delta : 0);
      p.coins = Math.max(0, p.coins + total);
      return { player: p.id, tickets, rolls: p.rollTickets, partner: p.partner, partnerTicket: best, total, coins: p.coins };
    });
    state.players.forEach(p => { p.tickets = []; p.rollTickets = 0; p.tile = null; p.partner = null; });
    events.push({ type: 'legEnd', leg: state.leg, ranking: order, scores });
    state.tickets = freshTickets();
    state.dice = freshDice();
    state.rolled = [];
  }

  function scoreRace(state, events) {
    const order = ranking(state);
    const settle = (pile, answer) => {
      let nth = 0;
      return state.bets[pile].map(b => {
        const delta = b.dog === answer ? betPay(nth++) : -1;
        const p = state.players[b.player];
        p.coins = Math.max(0, p.coins + delta);
        return { ...b, delta };
      });
    };
    const winnerBets = settle('winner', order[0]);
    const loserBets = settle('loser', order[order.length - 1]);
    const coins = state.players.map(p => p.coins);
    const best = Math.max(...coins);
    const winners = state.players.filter(p => p.coins === best).map(p => p.id);
    state.phase = 'over';
    const by = RACER_IDS.some(id => state.laps[id] >= 1) ? 'racer' : 'rogue';
    state.result = { by, ranking: order, winnerBets, loserBets, coins, winners };
    events.push({ type: 'raceEnd', ...clone(state.result) });
  }

  function applyAction(prev, action, rng = Math.random) {
    if (!action || !legalActions(prev).some(a => sameAction(a, action))) {
      throw new Error('Hành động không hợp lệ: ' + JSON.stringify(action));
    }
    const state = clone(prev), events = [];
    const me = state.players[state.current], player = me.id;

    if (action.type === 'ticket') {
      const value = state.tickets[action.dog].shift();
      me.tickets.push({ dog: action.dog, value });
      events.push({ type: 'ticket', player, dog: action.dog, value });
    } else if (action.type === 'tile') {
      me.tile = { space: action.space, side: action.side };
      events.push({ type: 'tile', player, ...me.tile });
    } else if (action.type === 'partner') {
      me.partner = action.partner; state.players[action.partner].partner = player;
      events.push({ type: 'partner', player, partner: action.partner });
    } else if (action.type === 'bet') {
      me.cards.splice(me.cards.indexOf(action.dog), 1);
      state.bets[action.pile].push({ player, dog: action.dog });
      events.push({ type: 'bet', player, pile: action.pile, dog: action.dog });
    } else {
      const die = state.dice.splice(randInt(rng, state.dice.length), 1)[0];
      const roll = { die, dog: die };
      if (die === 'grey') {
        roll.face = ROGUE_IDS[randInt(rng, 2)];
        roll.dog = resolveGrey(state, roll.face);
      }
      roll.value = 1 + randInt(rng, 3);
      me.rollTickets += 1;
      state.rolled.push(roll);
      events.push({ type: 'roll', player, ...roll });
      moveInPlace(state, roll.dog, roll.value, events);
      const done = isFinished(state);
      if (done || state.rolled.length === 5) scoreLeg(state, events);
      if (done) scoreRace(state, events);
      else if (!state.rolled.length) state.leg += 1;
    }

    if (state.phase === 'play') {
      state.current = (state.current + 1) % state.players.length;
      state.turn += 1;
    }
    return { state, events };
  }

  const Barky = {
    TRACK, RACERS, ROGUES, createGame, legalActions, applyAction, ranking, moveDog,
    resolveGrey, isFinished, betPay, freshDice, _moveInPlace: moveInPlace, _clone: clone
  };
  root.Barky = Barky;
  if (typeof module !== 'undefined' && module.exports) module.exports = Barky;
})(globalThis);
