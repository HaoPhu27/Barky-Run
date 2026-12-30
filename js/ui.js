/* Barky Run – giao diện. Luật nằm ở engine.js; file này chỉ vẽ và diễn lại events. */
(function () {
  'use strict';
  const B = window.Barky, AI = window.BarkyAI, Field = window.BarkyField;
  const $ = id => document.getElementById(id);
  const DOGS = Object.fromEntries([...B.RACERS, ...B.ROGUES].map(d => [d.id, d]));
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
  const nameOf = id => DOGS[id].name;
  /* Người ngồi trước màn hình này: online là ghế của mình, chơi chung máy là mọi ghế không phải máy. */
  const local = p => (net ? p.id === net.you && !p.isAI : !p.isAI);
  const pic = id => `<img src="${Field.portraits[id]}" alt="">`;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- Trạng thái giao diện ---------- */
  let state = null;     // state thật của engine
  let view = null;      // những gì đang hiện trên màn hình (chạy theo events)
  let busy = false, mode = null, side = 'treat', pile = 'winner', hint = false, speed = 1;
  let token = 0;        // đổi khi sang ván khác để huỷ hoạt hình cũ
  let byKeyboard = false; // giữ thanh nút mở cho người dùng bàn phím
  addEventListener('keydown', () => { byKeyboard = true; }, true);
  addEventListener('pointerdown', () => { byKeyboard = false; }, true);
  let setupGo = null;   // đang đợi người chơi đổ bóng để xếp chỗ
  let net = null;       // đang chơi online: {you, seq, host, link, queue, pending, away}
  let odds = null, logLines = [];

  const wait = ms => new Promise(r => setTimeout(r, ms / speed));

  /* ---------- Sân 3D (src/field3d.js) ---------- */
  const placeDogs = (moving, ms = 0) => Field.place(view.track, moving, ms);
  const openSpots = () => mode === 'tile' && !busy ? B.legalActions(state).filter(a => a.type === 'tile' && a.side === side).map(a => a.space) : [];
  function drawField() {
    Field.tiles(view.players);
    Field.balls(view.rolled);
    Field.spots(openSpots());
  }

  /* ---------- Bảng bên và thanh hành động ---------- */
  const chip = (id, text) => `<span class="chip" style="--c:${DOGS[id].color};--t:${id === 'bap' ? '#2B2A33' : '#fff'}">${text}</span>`;

  function drawSide() {
    $('legLabel').textContent = view.phase === 'setup' ? 'Xếp chỗ xuất phát' : 'Chặng ' + view.leg;
    const pairs = !busy && !(net && net.pending) && view.phase === 'play' && local(state.players[state.current]) ? B.legalActions(state).filter(a => a.type === 'partner').map(a => a.partner) : [];
    $('players').innerHTML = view.players.map(p => {
      const now = view.phase === 'play' && p.id === view.current;
      return `<li class="${now ? 'now' : ''}"${now ? ' aria-current="true"' : ''}><div class="pl"><span>${esc(p.name)}${p.isAI ? ' (máy)' : net && p.id === net.you ? ' (bạn)' : net && net.away.includes(p.id) ? ' (mất kết nối)' : ''}</span><b>${p.coins} bánh</b></div>
      <div class="held">${now ? '<span class="turn">Đang chơi</span>' : ''}${p.tickets.map(t => chip(t.dog, nameOf(t.dog) + ' ' + t.value)).join('')}${p.rollTickets ? `<span class="chip">Bóng ×${p.rollTickets}</span>` : ''}${p.tile ? `<span class="chip">Tấm ở ô ${p.tile.space}</span>` : ''}${p.cards.length < 5 ? `<span class="chip">Đã úp ${5 - p.cards.length} phiếu</span>` : ''}${p.partner !== null ? `<span class="chip">Đôi với ${esc(view.players[p.partner].name)}</span>` : ''}${pairs.includes(p.id) ? `<button class="pair" data-pair="${p.id}">Kết đôi</button>` : ''}</div></li>`;
    }).join('');
    if (view.phase === 'setup') $('players').insertAdjacentHTML('afterbegin', '<li class="wait">Đang xếp chỗ, chưa tới lượt ai</li>');
    $('log').innerHTML = logLines.map(l => `<li>${l}</li>`).join('');
  }

  /* Trên máy tính mọi thao tác làm bằng vật thể 3D; các nút trong #dock chỉ hiện khi dùng bàn phím hoặc màn hẹp. */
  function drawDock() {
    const me = view.players[view.current], mine = !busy && !(net && net.pending) && state.phase === 'play' && local(me);
    const legal = mine ? B.legalActions(state) : [], placing = view.phase === 'setup';
    $('skip').hidden = !placing;
    if (hint && !busy && !odds && state.phase === 'play') odds = AI.legOdds(state, { samples: 600 });
    window.BarkyGuide.draw({ you: net ? net.you : null, view, state, myTurn: mine, waiting: !!setupGo });
    const order = placing ? [] : B.ranking(view), human = net ? view.players[net.you] : me.isAI ? view.players.find(p => !p.isAI) : me;
    Field.table({
      tickets: Object.fromEntries(B.RACERS.map(d => [d.id, { name: d.name, value: view.tickets[d.id][0], left: view.tickets[d.id].length, line: placing ? 'Chưa đua' : `Hạng ${order.indexOf(d.id) + 1}` + (hint && odds ? ` · ${Math.round(odds[d.id].first * 100)}%` : '') }])),
      hand: human ? human.cards : [], dice: view.dice, bets: { winner: view.bets.winner.length, loser: view.bets.loser.length },
      can: { roll: mine || !!setupGo, tickets: legal.filter(a => a.type === 'ticket').map(a => a.dog), tile: legal.some(a => a.type === 'tile'), bet: legal.some(a => a.type === 'bet') }
    });
    $('prompt').textContent = placing ? (setupGo ? 'Đường đua đang trống. Kéo xô đổ bóng vào bát (hoặc bấm vào xô) để xếp chỗ xuất phát cho từng chú chó.' : 'Đang xếp chỗ xuất phát: bóng ra số nào, chó vào ô đó. Trùng ô thì con sau leo lên lưng con trước.')
      : view.phase === 'over' ? 'Cuộc đua đã kết thúc.'
      : mode === 'tile' && mine ? 'Kéo tấm thả vào một ô đang sáng, hoặc bấm thẳng vào ô đó.'
      : mine ? `Lượt của ${me.name}: kéo xô đổ bóng vào bát, bấm thẻ vé, kéo tấm lên đường đua, hoặc thả phiếu vào xô dự đoán.`
      : `${me.name} đang chơi…`;
    if (mode === 'tile' && mine) {
      $('dock').innerHTML = `<div class="sides">${[['treat', 'Đồ ăn vặt: tiến 1 ô'], ['mud', 'Vũng bùn: lùi 1 ô']].map(([k, t]) => `<button data-side="${k}" aria-pressed="${side === k}">${pic(k)}${t}</button>`).join('')}<button data-do="cancel">Huỷ</button><span class="spaces" role="group" aria-label="Ô đặt được">${openSpots().map(s => `<button data-space="${s}" aria-label="Đặt ở ô ${s}">${s}</button>`).join('')}</span></div>`;
      return;
    }
    const rank = order;
    $('dock').innerHTML = `<div class="acts">${B.RACERS.map(d => {
      const left = view.tickets[d.id], ok = legal.some(a => a.type === 'ticket' && a.dog === d.id);
      const tip = hint && odds ? `${Math.round(odds[d.id].first * 100)}% nhất` : left.length ? `Còn ${left.length} vé` : 'Hết vé';
      return `<button class="ticket" style="--c:${d.color}" data-ticket="${d.id}" ${ok ? '' : 'disabled'} aria-label="Lấy vé ${d.name}, giá trị ${left[0] || 0}, đang hạng ${rank.indexOf(d.id) + 1}, ${tip}">${pic(d.id)}<span>${d.name}</span><span class="val">${left[0] || '–'}</span><small>${placing ? 'Chưa đua' : 'Hạng ' + (rank.indexOf(d.id) + 1)}<br>${tip}</small></button>`;
    }).join('')}<div class="moves">
      <button class="primary" data-do="roll" ${mine || setupGo ? '' : 'disabled'}>${placing ? 'Đổ bóng xếp chỗ' : 'Tung bóng (+1 bánh)'}</button>
      <button data-do="tile" ${legal.some(a => a.type === 'tile') ? '' : 'disabled'}>${me.tile ? 'Dời tấm' : 'Đặt tấm'}</button>
      <button data-do="bet" ${legal.some(a => a.type === 'bet') ? '' : 'disabled'}>Dự đoán (nhất ${view.bets.winner.length}, bét ${view.bets.loser.length})</button></div></div>`;
  }

  /* Ván đông người phải cuộn: luôn để người đang tới lượt trong tầm nhìn. Gọi sau cùng, khi bố cục đã ổn định. */
  function showTurn() {
    const ul = $('players'), cur = ul.querySelector('.now'); if (!cur) return;
    const a = cur.getBoundingClientRect(), b = ul.getBoundingClientRect();
    if (a.top < b.top) ul.scrollTop -= b.top - a.top + 8; else if (a.bottom > b.bottom) ul.scrollTop += a.bottom - b.bottom + 8;
  }
  function render() { placeDogs(); drawField(); drawSide(); drawDock(); showTurn(); }

  /* ---------- Diễn events ---------- */
  const say = html => { logLines.unshift(html); logLines.length = Math.min(logLines.length, 40); drawSide(); };

  async function playMove(e, alive) {
    const from = view.track[e.from];
    from.splice(from.indexOf(e.group[0]), e.group.length);
    const dir = e.under !== undefined && e.dir ? e.dir : 1;
    const hop = calm.matches ? 0 : 380;
    let at = e.from;
    while (at !== e.to) {
      at = (at - 1 + dir + B.TRACK) % B.TRACK + 1;
      const landing = at === e.to;
      placeDogs({ group: e.group, space: at, base: landing && e.under ? 0 : view.track[at].length }, hop / speed);
      await wait(calm.matches ? 60 : hop + 40);
      if (!alive()) return;
    }
    if (e.under) view.track[e.to].unshift(...e.group); else view.track[e.to].push(...e.group);
    placeDogs(null, calm.matches ? 0 : 160 / speed);
    await wait(220);
  }

  async function play(events, next, alive) {
    let lead = null;
    for (const e of events) {
      const who = e.player !== undefined ? esc(view.players[e.player].name) : '';
      const me = view.players[e.player];
      if (e.type === 'ticket') {
        Field.takeCard(e.dog, 600 / speed);
        view.tickets[e.dog].shift(); me.tickets.push({ dog: e.dog, value: e.value });
        say(`${who} lấy vé ${nameOf(e.dog)} ${e.value}`); drawDock(); await wait(350);
      } else if (e.type === 'tile') {
        me.tile = { space: e.space, side: e.side };
        drawField(); say(`${who} đặt ${e.side === 'treat' ? 'đồ ăn vặt' : 'vũng bùn'} ở ô ${e.space}`); await wait(500);
      } else if (e.type === 'partner') {
        me.partner = e.partner; view.players[e.partner].partner = e.player;
        say(`${who} kết đôi với ${esc(view.players[e.partner].name)} trong chặng này`); await wait(500);
      } else if (e.type === 'bet') {
        me.cards.splice(me.cards.indexOf(e.dog), 1); view.bets[e.pile].push({});
        say(`${who} úp một phiếu vào chồng ${e.pile === 'winner' ? 'nhất' : 'bét'}`); drawDock(); await wait(350);
      } else if (e.type === 'roll') {
        lead = e.dog;
        await Field.pour(e, calm.matches ? 4 : speed); if (!alive()) return;
        me.rollTickets++; view.rolled.push(e); view.dice.splice(view.dice.indexOf(e.die), 1); drawField(); drawDock();
        say(`${who} tung bóng: ${nameOf(e.dog)} chạy ${e.value} ô${e.face && e.face !== e.dog ? ` (bóng ra ${nameOf(e.face)}, nhưng ${nameOf(e.dog)} phải chạy)` : ''}`);
        await wait(500);
      } else if (e.type === 'move') {
        const base = B.RACERS.some(r => r.id === lead) ? 1 : -1;
        await playMove({ ...e, dir: e.under ? -base : base }, alive);
      } else if (e.type === 'tileHit') {
        view.players[e.owner].coins++; Field.cheer(.35);
        say(`${e.side === 'treat' ? 'Đồ ăn vặt' : 'Vũng bùn'}! ${esc(view.players[e.owner].name)} nhận 1 bánh`); await wait(300);
      } else if (e.type === 'legEnd') {
        view = B._clone(next); render();
        say(`Hết chặng ${e.leg}: ${nameOf(e.ranking[0])} dẫn đầu`);
        Field.cheer(.8); await showLeg(e);
      } else if (e.type === 'raceEnd') {
        Field.cheer(3); say(e.by === 'rogue' ? `${nameOf(lead)} vượt vạch ngược chiều, cuộc đua dừng ngay!` : `${nameOf(e.ranking[0])} về đích!`); showRace(e);
      }
      if (!alive()) return;
    }
  }

  function act(action) {
    if (busy || !state || state.phase !== 'play') return false;
    if (net) {
      if (net.pending || !net.link.act(action, net.seq)) { Field.release(); return false; }
      net.pending = true; mode = null; drawField(); drawSide(); drawDock(); return true;
    }
    const { state: next, events } = B.applyAction(state, action);
    perform(next, events); return true;
  }
  /* Diễn events rồi chuyển sang state mới; dùng chung cho chơi một máy và online. */
  async function perform(next, events) {
    const run = token, alive = () => run === token;
    busy = true; mode = null; odds = null;
    drawField(); drawSide(); drawDock();
    await play(events, next, alive);
    if (!alive()) return;
    state = next; view = B._clone(next); busy = false;
    if (net) Field.release();
    render(); if (byKeyboard && myTurn()) $('dock').querySelector('[data-do=roll]').focus();
    if (net) pump(); else aiTurn();
  }
  /* Online: diễn lần lượt các bước máy chủ gửi. Tụt lại quá xa (tab bị ẩn) thì nhảy tới bước cuối. */
  function pump() {
    if (busy || !net || !net.queue.length) return;
    if (net.queue.length > 4) { const prev = net.queue.at(-2); net.queue = net.queue.slice(-1); state = B._clone(prev.state); view = B._clone(prev.state); render(); }
    const m = net.queue.shift(); net.seq = m.seq; net.pending = false;
    net.deadline = m.left ? Date.now() + m.left : 0;
    perform(m.state, m.events);
  }

  async function aiTurn() {
    if (net || !state || state.phase !== 'play' || !state.players[state.current].isAI) return;
    const run = token;
    await wait(700);
    if (run === token && !busy) act(AI.chooseAction(state));
  }

  /* ---------- Hộp thoại ---------- */
  function openModal(html) { const m = $('modal'); m.innerHTML = html; if (!m.open) m.showModal(); m.scrollTop = 0; return m; }

  function showLeg(e) {
    const rows = e.scores.map(s => `<tr><td>${esc(view.players[s.player].name)}</td><td><div class="held">${s.tickets.map(t => chip(t.dog, `${nameOf(t.dog)} ${signed(t.delta)}`)).join('')}${s.rolls ? `<span class="chip">Bóng +${s.rolls}</span>` : ''}${s.partnerTicket ? chip(s.partnerTicket.dog, `Đồng đội: ${nameOf(s.partnerTicket.dog)} ${signed(s.partnerTicket.delta)}`) : ''}</div></td><td>${signed(s.total)}</td></tr>`).join('');
    const m = openModal(`<h2>Hết chặng ${e.leg}</h2><div class="podium">${podium(e.ranking)}</div><h3>Điểm chặng</h3><table><tr><th>Người chơi</th><th>Vé</th><th>Bánh</th></tr>${rows}</table><div class="row"><button class="primary" data-close data-leg autofocus>Tiếp tục</button></div>`);
    if (net) setTimeout(() => { if (m.open && m.querySelector('[data-leg]')) m.close(); }, 7000); // không để cả phòng đợi một người
    // Không dựa vào sự kiện 'close': tab bị ẩn thì trình duyệt giữ sự kiện này lại và ván sẽ kẹt.
    return new Promise(r => { const t = setInterval(() => { if (!m.open || !m.querySelector('[data-leg]')) { clearInterval(t); r(); } }, 100); });
  }

  const podium = order => order.map((id, i) => `<div>${pic(id)}<br>${i + 1}. ${nameOf(id)}</div>`).join('');

  function showRace(e) {
    const who = id => esc(state.players[id].name);
    const bets = list => list.length ? `<div class="held">${list.map(b => chip(b.dog, `${who(b.player)}: ${nameOf(b.dog)} ${signed(b.delta)}`)).join('')}</div>` : '<p>Không ai úp phiếu.</p>';
    const order = e.coins.map((c, id) => ({ c, id })).sort((a, b) => b.c - a.c);
    openModal(`<h2>${e.winners.map(who).join(' và ')} thắng!</h2><div class="podium">${podium(e.ranking)}</div>
      <h3>Phiếu về nhất</h3>${bets(e.winnerBets)}<h3>Phiếu về bét</h3>${bets(e.loserBets)}
      <h3>Tổng kết</h3><table>${order.map(o => `<tr><td>${who(o.id)}</td><td>${o.c} bánh</td></tr>`).join('')}</table>
      <div class="row">${net ? (net.host ? '<button class="primary" data-again>Về phòng chờ</button>' : '<span>Đợi chủ phòng mở ván mới.</span>') + '<button data-new>Rời phòng</button>' : '<button class="primary" data-new>Ván mới</button>'}<button data-close>Xem lại sân</button></div>`);
  }

  function showBet() {
    const cards = state.players[state.current].cards;
    openModal(`<h2>Dự đoán chung cuộc</h2><p>Phiếu đã úp không lấy lại được. Phiếu đúng đầu tiên được 8 bánh, sai trừ 1.</p>
      <div class="row" style="margin:0 0 12px">${[['winner', 'Về nhất'], ['loser', 'Về bét']].map(([k, t]) => `<button data-pile="${k}" aria-pressed="${pile === k}">${t} (${state.bets[k].length} phiếu)</button>`).join('')}</div>
      <div class="pick">${cards.map(id => `<button data-bet="${id}">${pic(id)}${nameOf(id)}</button>`).join('')}</div>
      <div class="row"><button data-close>Huỷ</button></div>`);
  }

  /* ---------- Màn mở đầu ---------- */
  const seats = ['Bạn', 'Khoai', 'Bưởi', 'Cà Phê', 'Đậu', 'Gừng', 'Mít', 'Sả'].map((name, i) => ({ name, isAI: i > 0 }));
  let count = 4;
  function drawSeats() {
    $('count').textContent = count;
    $('less').disabled = count <= 3; $('more').disabled = count >= 8;
    $('seats').innerHTML = seats.slice(0, count).map((s, i) => `<li><input data-seat="${i}" maxlength="14" value="${esc(s.name)}" aria-label="Tên người chơi ${i + 1}"><button type="button" data-kind="${i}" aria-label="Người chơi ${i + 1}: ${s.isAI ? 'Máy' : 'Người'}, bấm để đổi">${s.isAI ? 'Máy' : 'Người'}</button></li>`).join('');
  }
  const drawPoster = () => { $('poster').innerHTML = pic('pile'); };
  function toSetup() {
    if (net) { const l = net.link; endOnline(); l.leave(); return; }
    token++; busy = false; setupGo = null; mode = null; state = view = null; $('game').hidden = true; $('setup').hidden = false; if ($('modal').open) $('modal').close(); drawSeats(); }

  function setState(next) {
    token++; busy = false; setupGo = null; mode = null; odds = null;
    state = B._clone(next); view = B._clone(next);
    $('setup').hidden = true; $('game').hidden = false;
    render(); aiTurn();
  }

  /* Mở màn: đường đua trống, đổ từng quả để xếp chỗ. Kết quả đã nằm trong next.setup, ở đây chỉ diễn lại. */
  async function openGame(next) {
    token++; mode = null; odds = null; busy = true;
    const run = token, alive = () => run === token;
    state = B._clone(next); view = B._clone(next);
    view.phase = 'setup'; Object.keys(view.track).forEach(s => { view.track[s] = []; });
    view.rolled = []; view.dice = B.RACERS.map(d => d.id);
    $('setup').hidden = true; $('game').hidden = false;
    Field.resetView();
    const go = !net && next.players.some(p => !p.isAI) ? new Promise(r => { setupGo = r; }) : wait(900);
    render(); if (byKeyboard && setupGo) $('dock').querySelector('[data-do=roll]').focus();
    await go; if (!alive()) return;
    setupGo = null; drawDock();
    for (const [i, s] of next.setup.entries()) {
      const rogue = B.ROGUES.some(d => d.id === s.dog);
      if (i === B.RACERS.length) { view.rolled = []; view.dice = ['grey']; drawField(); drawDock(); await wait(500); if (!alive()) return; }
      const ball = rogue ? { die: 'grey', face: s.dog, value: s.value } : { die: s.dog, value: s.value };
      await Field.pour(ball, calm.matches ? 4 : speed * 1.3); if (!alive()) return;
      view.rolled.push(ball); if (!rogue) view.dice.splice(view.dice.indexOf(s.dog), 1);
      const under = view.track[s.space].at(-1);
      drawField(); drawDock();
      say(`${nameOf(s.dog)} ra ${s.value}: vào ô ${s.space}${under ? `, leo lên lưng ${nameOf(under)}` : ''}`);
      Field.enter(s.dog);
      const hop = calm.matches ? 0 : 330;
      for (let k = 1; k <= s.value; k++) {
        const at = rogue ? B.TRACK + 1 - k : k;
        placeDogs({ group: [s.dog], space: at, base: view.track[at].length }, hop / speed);
        await wait(hop + 50); if (!alive()) return;
      }
      view.track[s.space].push(s.dog); placeDogs(); await wait(200); if (!alive()) return;
    }
    Field.cheer(.8); await wait(700); if (!alive()) return;
    finishSetup(next);
  }
  function finishSetup(next) {
    logLines.unshift(`Xếp chỗ xong, bóng về hết trong xô. ${esc(next.players[next.current].name)} được bốc trúng, đi trước`);
    setState(next); if (net) pump();
  }

  /* ---------- Sự kiện ---------- */
  $('less').onclick = () => { count--; drawSeats(); };
  $('more').onclick = () => { count++; drawSeats(); };
  $('seats').oninput = e => { seats[e.target.dataset.seat].name = e.target.value; };
  $('seats').onclick = e => {
    const i = e.target.dataset.kind;
    if (i === undefined) return;
    seats[i].isAI = !seats[i].isAI; drawSeats();
    document.querySelector(`[data-kind="${i}"]`).focus();
  };
  $('setupForm').onsubmit = e => {
    e.preventDefault();
    logLines = ['Đường đua đang trống'];
    openGame(B.createGame({ players: seats.slice(0, count).map((s, i) => ({ name: s.name.trim() || 'Người ' + (i + 1), isAI: s.isAI })) }));
  };
  $('quit').onclick = () => {
    if (state.phase === 'over' && !net) return toSetup();
    if (net) return void openModal('<h2>Rời phòng?</h2><p>Máy sẽ chơi thay ghế của bạn, bạn không vào lại được ván này.</p><div class="row"><button class="primary" data-new>Rời phòng</button><button data-close>Chơi tiếp</button></div>');
    openModal('<h2>Bỏ ván này?</h2><p>Ván đang chơi sẽ mất.</p><div class="row"><button class="primary" data-new>Bỏ, tạo ván mới</button><button data-close>Chơi tiếp</button></div>');
  };
  $('hint').onclick = () => { hint = !hint; $('hint').setAttribute('aria-pressed', hint); if (!busy) drawDock(); };
  $('speed').onclick = () => { speed = speed === 4 ? 1 : speed * 2; $('speed').textContent = 'Tốc độ x' + speed; };
  document.querySelectorAll('[data-open]').forEach(b => { b.onclick = () => window.BarkyRules.open(); });

  $('dock').onclick = e => {
    const b = e.target.closest('button');
    if (b && setupGo && b.dataset.do === 'roll') return setupGo();
    if (!b || busy) return;
    const d = b.dataset;
    if (d.ticket) act({ type: 'ticket', dog: d.ticket });
    else if (d.space) act({ type: 'tile', space: +d.space, side });
    else if (d.side) { side = d.side; drawField(); drawDock(); }
    else if (d.do === 'roll') act({ type: 'roll' });
    else if (d.do === 'tile') { mode = 'tile'; drawField(); drawDock(); }
    else if (d.do === 'cancel') { mode = null; drawField(); drawDock(); }
    else if (d.do === 'bet') showBet();
  };
  $('modal').onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if ('again' in d) net.link.again();
    else if ('new' in d) toSetup();
    else if (d.pile) { pile = d.pile; showBet(); }
    else if (d.bet) { $('modal').close(); act({ type: 'bet', pile, dog: d.bet }); }
    else if ('close' in d) $('modal').close();
  };

  $('skip').onclick = () => finishSetup(state);
  $('players').onclick = e => { const b = e.target.closest('[data-pair]'); if (b && myTurn()) act({ type: 'partner', partner: +b.dataset.pair }); };
  $('view').onclick = () => Field.resetView();
  drawSeats();
  /* Ý định từ vật thể 3D. act() tự kiểm tra luật qua engine. */
  const myTurn = () => !busy && !(net && net.pending) && state && state.phase === 'play' && local(state.players[state.current]);
  const redraw = () => { drawField(); drawDock(); };
  const ready = Field.init($('board'), {
    roll: () => { if (setupGo) { setupGo(); return true; } if (!myTurn()) return false; return act({ type: 'roll' }); },
    ticket: dog => { if (myTurn()) act({ type: 'ticket', dog }); },
    tileStart: s => { if (myTurn()) { mode = 'tile'; side = s; redraw(); } },
    tileDrop: space => { if (myTurn()) act({ type: 'tile', space, side }); },
    tileCancel: () => { mode = null; if (!busy) redraw(); },
    bet: (p, dog) => { if (myTurn()) act({ type: 'bet', pile: p, dog }); }
  }).then(() => {
    drawPoster(); $('start').disabled = false; $('start').textContent = 'Bắt đầu';
  }).catch(err => { console.error(err); $('start').textContent = 'Trình duyệt không mở được 3D (WebGL)'; });
  /* ---------- Online (js/online.js gọi vào) ---------- */
  function startOnline(m, link, fresh) {
    if ($('modal').open) $('modal').close();
    const away = net ? net.away : [];
    net = { you: m.you, seq: m.seq, host: m.host, link, queue: [], pending: false, away, deadline: m.left ? Date.now() + m.left : 0 };
    netStatus('');
    if (fresh) { logLines = ['Đường đua đang trống']; openGame(m.state); } else { logLines = ['Bạn đã vào lại ván']; setState(m.state); Field.release(); }
  }
  function endOnline() {
    if (!net) return;
    net = null; token++; busy = false; mode = null; setupGo = null; state = view = null; netStatus('');
    if ($('modal').open) $('modal').close();
    Field.release(); $('game').hidden = true; $('setup').hidden = false;
  }
  function netStatus(text) { $('clock').textContent = text; $('clock').dataset.lost = text ? '1' : ''; }
  setInterval(() => {
    if (!net || $('clock').dataset.lost) return;
    const left = Math.ceil((net.deadline - Date.now()) / 1000);
    $('clock').textContent = !busy && state && state.phase === 'play' && net.deadline && left > 0 && left <= 90 ? `Còn ${left} giây` : '';
  }, 500);
  window.BarkyUI = {
    getState: () => B._clone(state), setState, act, isBusy: () => busy, ready, startOnline, endOnline, netStatus,
    netStep: m => { if (!net) return; net.host = m.host; net.queue.push(m); pump(); },
    netPresence: m => { if (!net) return; net.away = m.away; net.host = m.host; if (view) drawSide(); },
    netBot: seat => { if (!net) return; [state, view, ...net.queue.map(q => q.state)].forEach(s => { if (s) s.players[seat].isAI = true; }); logLines.unshift(`${esc(view.players[seat].name)} đã rời phòng, máy chơi thay`); drawSide(); },
    netRefused: text => { if (!net) return; net.pending = false; Field.release(); logLines.unshift(esc(text)); if (!busy) render(); }
  };
})();
