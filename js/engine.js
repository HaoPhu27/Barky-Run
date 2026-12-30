/* Barky Run – luật chơi. Hàm thuần, không đụng DOM. Xem docs/SPEC.md */
(function (root) {
  'use strict';
  const TRACK = 24;
  const EVENT_SPACES = [5, 9, 13, 17, 21];
  /* scope: self = con vừa bước vào (và các con nó đang cõng); all = các con khác trên sân. */
  const EVENTS = [
    { id: 'bike', scope: 'self', name: 'Xe đạp chạy qua', text: 'Đuổi theo xe đạp, tiến 2 ô.' },
    { id: 'lamp', scope: 'self', name: 'Cột đèn thơm quá', text: 'Quay lại ngửi, lùi 2 ô và chui xuống dưới.' },
    { id: 'shake', scope: 'self', name: 'Rũ lông', text: 'Hất hết các con trên lưng xuống, một mình tiến 1 ô.' },
    { id: 'ladder', scope: 'self', name: 'Chiếc thang bỏ quên', text: 'Trèo một mình lên đỉnh chồng ở ô này.' },
    { id: 'nap', scope: 'self', name: 'Ngủ trưa', text: 'Lần tới bóng gọi tên thì chỉ ngáp, không chạy.' },
    { id: 'cat', scope: 'self', name: 'Đuổi mèo', text: 'Phóng tới ô có chó gần nhất phía trước, nhảy lên lưng.' },
    { id: 'thunder', scope: 'all', name: 'Sấm nổ', text: 'Mọi chó đua khác giật mình, lùi 1 ô.' },
    { id: 'sausage', scope: 'all', name: 'Xe xúc xích', text: 'Mọi chó đua khác chạy theo mùi thơm, tiến 1 ô.' },
    { id: 'hose', scope: 'all', name: 'Vòi tưới cỏ', text: 'Mọi chồng chó trên sân lật ngược thứ tự.' },
    { id: 'stick', scope: 'all', name: 'Ai đó ném gậy', text: 'Than và Bông đuổi theo, mỗi con chạy 2 ô.' }
  ];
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
        cards: [...RACER_IDS], tickets: [], rollTickets: 0, partner: null,
        level: ['easy', 'normal', 'hard'].includes(p.level) ? p.level : 'normal',
        earned: { tickets: 0, rolls: 0, tiles: 0, partner: 0, bets: 0, floor: 0 } // bánh đến từ đâu; floor = phần được tha vì không âm
      })),
      current: randInt(rng, players.length), leg: 1, turn: 1, track, setup, finished: false,
      eventSpaces: [...EVENT_SPACES], lastEvent: null, asleep: [],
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
  function moveInPlace(state, dog, steps, events, rng = Math.random) {
    const { space: from, index } = locate(state, dog);
    const dir = isRacer(dog) ? 1 : -1;
    const group = state.track[from].splice(index);
    let to = from;
    for (let i = 0; i < steps; i++) to = step(state, group, to, dir);
    events.push({ type: 'move', by: 'roll', group: [...group], from, to, under: false });

    const owner = state.players.find(p => p.tile && p.tile.space === to);
    if (!owner || state.finished) state.track[to].push(...group);
    else {
      owner.coins += 1; if (owner.earned) owner.earned.tiles += 1;
      const side = owner.tile.side, under = side === 'mud';
      events.push({ type: 'tileHit', space: to, side, owner: owner.id });
      const end = step(state, group, to, under ? -dir : dir);
      if (under) state.track[end].unshift(...group); else state.track[end].push(...group);
      events.push({ type: 'move', by: 'tile', group: [...group], from: to, to: end, under });
      to = end;
    }
    if (!state.finished && state.eventSpaces.includes(to)) runEvent(state, dog, to, events, rng);
  }

  /* Dời một con (kèm lưng nó, trừ khi alone) do sự kiện. Lùi thì không vượt qua vạch xuất phát của mình. */
  function drag(state, dog, steps, { back = false, alone = false } = {}) {
    const { space, index } = locate(state, dog), group = state.track[space].splice(index, alone ? 1 : Infinity);
    const dir = (isRacer(dog) ? 1 : -1) * (back ? -1 : 1), wall = isRacer(dog) ? 1 : TRACK;
    let to = space;
    for (let i = 0; i < steps && !state.finished && !(back && to === wall); i++) to = step(state, group, to, dir);
    if (back) state.track[to].unshift(...group); else state.track[to].push(...group);
  }
  /* Mọi chó đua ngoài nhóm cùng dời 1 ô; chụp vị trí trước để không con nào bị dời hai lần. */
  function dragOthers(state, group, dir) {
    const plan = [];
    for (let s = 1; s <= TRACK; s++) {
      const ids = state.track[s].filter(id => isRacer(id) && !group.includes(id));
      if (ids.length && !(dir < 0 && s === 1)) plan.push({ s, ids });
    }
    if (dir > 0) plan.reverse();
    plan.forEach(({ s, ids }) => { state.track[s] = state.track[s].filter(id => !ids.includes(id)); });
    plan.forEach(({ s, ids }) => {
      const to = step(state, ids, s, dir);
      if (dir < 0) state.track[to].unshift(...ids); else state.track[to].push(...ids);
    });
  }

  const EFFECTS = {
    bike: (s, dog) => drag(s, dog, 2),
    lamp: (s, dog) => drag(s, dog, 2, { back: true }),
    shake: (s, dog) => drag(s, dog, 1, { alone: true }),
    ladder: (s, dog, at) => { const pile = s.track[at]; pile.push(...pile.splice(pile.indexOf(dog), 1)); },
    nap: (s, dog) => { s.asleep.push(dog); },
    cat: (s, dog, at) => {
      const dir = isRacer(dog) ? 1 : -1; let n = 1;
      while (at + dir * n >= 1 && at + dir * n <= TRACK && !s.track[at + dir * n].length) n++;
      drag(s, dog, s.track[at + dir * n] ? n : 1); // không có ai phía trước thì chạy 1 ô
    },
    thunder: (s, dog, at) => dragOthers(s, s.track[at].slice(s.track[at].indexOf(dog)), -1),
    sausage: (s, dog, at) => dragOthers(s, s.track[at].slice(s.track[at].indexOf(dog)), 1),
    hose: s => { for (const k in s.track) s.track[k].reverse(); },
    stick: s => {
      // Hai con chồng nhau thì con ở trên chạy trước, để không ai chạy hai lần.
      const [a, b] = ROGUE_IDS.map(id => ({ id, ...locate(s, id) })).sort((x, y) => y.index - x.index);
      drag(s, a.id, 2); if (!s.finished) drag(s, b.id, 2);
    }
  };
  /* Bỏ những sự kiện sẽ không có tác dụng gì trong thế cờ hiện tại, và không lặp lại sự kiện vừa ra. */
  function eventPool(state, dog, at) {
    const pile = state.track[at];
    return EVENTS.filter(({ id }) => id !== state.lastEvent
      && !(id === 'ladder' && pile[pile.length - 1] === dog)
      && !(id === 'nap' && state.asleep.includes(dog))
      && !(id === 'hose' && Object.values(state.track).every(p => p.length < 2)));
  }
  /* Sự kiện không kéo theo sự kiện hay tấm khác, để một lượt không kéo dài mãi. */
  function runEvent(state, dog, at, events, rng, forced) {
    const pool = eventPool(state, dog, at), id = forced || pool[randInt(rng, pool.length)].id;
    state.lastEvent = id;
    events.push({ type: 'event', id, dog, space: at });
    EFFECTS[id](state, dog, at);
    events.push({ type: 'settle', track: clone(state.track), asleep: [...state.asleep] });
  }

  /* Một quả bóng gọi tên: con đang ngủ thì chỉ thức dậy, không chạy. */
  function callDog(state, dog, steps, events, rng) {
    const i = state.asleep.indexOf(dog);
    if (i < 0) return moveInPlace(state, dog, steps, events, rng);
    state.asleep.splice(i, 1);
    events.push({ type: 'wake', dog, asleep: [...state.asleep] });
  }

  function moveDog(state, dog, steps, rng) {
    const next = clone(state), events = [];
    moveInPlace(next, dog, steps, events, rng);
    return { state: next, events };
  }

  function tileSpaces(state, playerId) {
    const taken = state.players.filter(p => p.id !== playerId && p.tile).map(p => p.tile.space);
    const out = [];
    for (let s = 2; s <= TRACK; s++) {
      if (state.track[s].length || state.eventSpaces.includes(s)) continue;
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
      p.earned.tickets += tickets.reduce((sum, t) => sum + t.delta, 0); p.earned.rolls += p.rollTickets; p.earned.partner += best ? best.delta : 0;
      p.earned.floor += Math.max(0, -(p.coins + total));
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
        p.earned.bets += delta; p.earned.floor += Math.max(0, -(p.coins + delta));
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
      callDog(state, roll.dog, roll.value, events, rng);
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
    TRACK, EVENTS, EVENT_SPACES, RACERS, ROGUES, createGame, legalActions, applyAction, ranking, moveDog,
    resolveGrey, isFinished, betPay, freshDice, _callDog: callDog, _runEvent: runEvent, _clone: clone
  };
  root.Barky = Barky;
  if (typeof module !== 'undefined' && module.exports) module.exports = Barky;
})(globalThis);
