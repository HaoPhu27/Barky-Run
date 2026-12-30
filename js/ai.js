/* Barky Run – xác suất (Monte Carlo) và máy chơi. */
(function (root) {
  'use strict';
  const B = typeof module !== 'undefined' && module.exports ? require('./engine.js') : root.Barky;
  const IDS = B.RACERS.map(d => d.id);
  const int = (rng, n) => Math.min(n - 1, Math.floor(rng() * n));

  /* Chỉ giữ phần cần cho mô phỏng. */
  const lite = s => ({
    track: Object.fromEntries(Object.entries(s.track).map(([k, v]) => [k, [...v]])),
    laps: { ...s.laps },
    players: s.players.map(p => ({ id: p.id, coins: 0, tile: p.tile })),
    dice: [...s.dice], eventSpaces: s.eventSpaces, lastEvent: s.lastEvent, asleep: [...s.asleep]
  });

  function drawAndMove(sim, rng, events) {
    const die = sim.dice.splice(int(rng, sim.dice.length), 1)[0];
    const dog = die === 'grey' ? B.resolveGrey(sim, B.ROGUES[int(rng, 2)].id) : die;
    B._callDog(sim, dog, 1 + int(rng, 3), events, rng);
  }

  function simulateLeg(state, samples, rng) {
    const odds = Object.fromEntries(IDS.map(id => [id, { first: 0, second: 0, last: 0 }]));
    const landings = {};
    for (let n = 0; n < samples; n++) {
      const sim = lite(state), events = [];
      while (sim.dice.length > 1 && !B.isFinished(sim)) drawAndMove(sim, rng, events);
      const order = B.ranking(sim);
      odds[order[0]].first += 1 / samples;
      odds[order[1]].second += 1 / samples;
      odds[order[4]].last += 1 / samples;
      events.forEach(e => { if (e.type === 'move' && e.by === 'roll') landings[e.to] = (landings[e.to] || 0) + 1 / samples; });
    }
    return { odds, landings };
  }

  const legOdds = (state, { samples = 600, rng = Math.random } = {}) => simulateLeg(state, samples, rng).odds;

  function raceOdds(state, { samples = 200, rng = Math.random } = {}) {
    const odds = Object.fromEntries(IDS.map(id => [id, { win: 0, lose: 0 }]));
    for (let n = 0; n < samples; n++) {
      const sim = lite(state);
      while (!B.isFinished(sim)) {
        if (sim.dice.length <= 1) {
          sim.dice = B.freshDice();
          sim.players.forEach(p => { p.tile = null; });
        }
        drawAndMove(sim, rng, []);
      }
      const order = B.ranking(sim);
      odds[order[0]].win += 1 / samples;
      odds[order[4]].lose += 1 / samples;
    }
    return odds;
  }

  /* samples: số lần mô phỏng; noise: độ hấp tấp; from: đi được mấy phần đường thì bắt đầu nghĩ chuyện chung cuộc; sure: chắc cỡ nào mới úp phiếu. */
  const LEVELS = {
    easy: { samples: 30, noise: 3, from: .75, sure: .5 },
    normal: { samples: 300, noise: .25, from: .55, sure: .4 },
    hard: { samples: 500, noise: .03, from: .3, sure: .3 }
  };

  function chooseAction(state, { rng = Math.random, level } = {}) {
    const how = LEVELS[level || state.players[state.current].level] || LEVELS.normal;
    const legal = B.legalActions(state);
    const { odds, landings } = simulateLeg(state, how.samples, rng);
    const lead = B.ranking(state)[0];
    const late = Object.entries(state.track).some(([s, pile]) => s >= B.TRACK * how.from && pile.includes(lead) && state.laps[lead] === 0);
    const race = late ? raceOdds(state, { samples: 150, rng }) : null;

    const value = a => {
      if (a.type === 'roll') return 1;
      if (a.type === 'ticket') {
        const o = odds[a.dog];
        return state.tickets[a.dog][0] * o.first + o.second - (1 - o.first - o.second);
      }
      if (a.type === 'tile') return (landings[a.space] || 0) * 0.95;
      if (a.type === 'partner') {
        return 0.9 * Math.max(0, ...state.players[a.partner].tickets.map(t => t.value * odds[t.dog].first + odds[t.dog].second));
      }
      if (!race) return -Infinity;
      const p = a.pile === 'winner' ? race[a.dog].win : race[a.dog].lose;
      // Chỉ dùng SỐ phiếu trong chồng: danh tính phiếu của người khác là bí mật.
      return p < how.sure ? -Infinity : p * B.betPay(state.bets[a.pile].length) - (1 - p);
    };

    let best = legal[0], top = -Infinity;
    legal.forEach(a => {
      const v = value(a) + rng() * how.noise;
      if (v > top) { top = v; best = a; }
    });
    return best;
  }

  const AI = { LEVELS, legOdds, raceOdds, chooseAction };
  root.BarkyAI = AI;
  if (typeof module !== 'undefined' && module.exports) module.exports = AI;
})(globalThis);
