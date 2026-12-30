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
    dice: [...s.dice]
  });

  function drawAndMove(sim, rng, events) {
    const die = sim.dice.splice(int(rng, sim.dice.length), 1)[0];
    const dog = die === 'grey' ? B.resolveGrey(sim, B.ROGUES[int(rng, 2)].id) : die;
    B._moveInPlace(sim, dog, 1 + int(rng, 3), events);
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
      events.forEach((e, i) => {
        const afterTile = i && events[i - 1].type === 'tileHit';
        if (e.type === 'move' && !afterTile) landings[e.to] = (landings[e.to] || 0) + 1 / samples;
      });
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

  function chooseAction(state, { rng = Math.random } = {}) {
    const legal = B.legalActions(state);
    const { odds, landings } = simulateLeg(state, 300, rng);
    const lead = B.ranking(state)[0];
    const late = Object.entries(state.track).some(([s, pile]) => s >= 9 && pile.includes(lead) && state.laps[lead] === 0);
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
      return p < 0.4 ? -Infinity : p * B.betPay(state.bets[a.pile].length) - (1 - p);
    };

    let best = legal[0], top = -Infinity;
    legal.forEach(a => {
      const v = value(a) + rng() * 0.25;
      if (v > top) { top = v; best = a; }
    });
    return best;
  }

  const AI = { legOdds, raceOdds, chooseAction };
  root.BarkyAI = AI;
  if (typeof module !== 'undefined' && module.exports) module.exports = AI;
})(globalThis);
