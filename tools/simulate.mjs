// Cho máy tự đấu để đo cân bằng: node tools/simulate.mjs [số ván]
import { createRequire } from 'node:module'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import os from 'node:os'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url), B = require('../js/engine.js'), AI = require('../js/ai.js');
if (!isMainThread) {
  const out = [];
  for (let g = 0; g < workerData; g++) {
    const levels = ['easy', 'normal', 'normal', 'hard'];
    let s = B.createGame({ players: levels.map((level, i) => ({ name: 'M' + i, isAI: true, level })) }), slow = 0; const ev = {};
    while (s.phase === 'play') {
      const t = performance.now(), a = AI.chooseAction(s); slow = Math.max(slow, performance.now() - t);
      const o = B.applyAction(s, a); o.events.forEach(e => { if (e.type === 'event') ev[e.id] = (ev[e.id] || 0) + 1; }); s = o.state;
    }
    out.push({ leg: s.leg, turn: s.turn, by: s.result.by, first: s.result.ranking[0], coins: levels.map((l, i) => [l, s.players[i].coins]), win: s.result.winners.map(i => levels[i]), earned: s.players.map(p => p.earned), ev, slow });
  }
  parentPort.postMessage(out);
} else {
  const total = Number(process.argv[2]) || 200, n = Math.max(1, Math.min(8, os.availableParallelism() - 1)), per = Math.ceil(total / n);
  const all = (await Promise.all(Array.from({ length: n }, () => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: per }); w.on('message', ok); w.on('error', no); })))).flat();
  const avg = a => a.reduce((x, y) => x + y, 0) / a.length, tally = a => a.reduce((o, k) => (o[k] = (o[k] || 0) + 1, o), {});
  const show = o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ');
  console.log(`${all.length} ván: ${avg(all.map(g => g.leg)).toFixed(1)} chặng, ${avg(all.map(g => g.turn)).toFixed(0)} lượt`);
  console.log('Chó về nhất:', show(tally(all.map(g => g.first))), '| kết thúc:', show(tally(all.map(g => g.by))));
  for (const l of ['easy', 'normal', 'hard']) console.log(`Máy ${l}: trung bình ${avg(all.flatMap(g => g.coins.filter(c => c[0] === l).map(c => c[1]))).toFixed(1)} bánh, thắng ${all.filter(g => g.win.includes(l)).length} ván${l === 'normal' ? ' (2 ghế)' : ''}`);
  console.log('Sự kiện:', show(all.reduce((o, g) => { for (const k in g.ev) o[k] = (o[k] || 0) + g.ev[k]; return o; }, {})));
  const src = {}; all.forEach(g => g.earned.forEach(e => { for (const k in e) src[k] = (src[k] || 0) + e[k]; }));
  console.log('Bánh mỗi người đến từ:', Object.entries(src).map(([k, v]) => `${k} ${(v / all.length / 4).toFixed(1)}`).join(', '), '| lượt nghĩ lâu nhất', Math.max(...all.map(g => g.slow)).toFixed(0) + 'ms');
}
