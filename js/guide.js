/* Barky Run – bảng hướng dẫn: việc nên làm trong ván dạng checklist và một gợi ý cho lượt này. Tắt được, nhớ lựa chọn. */
(function () {
  'use strict';
  const B = window.Barky, AI = window.BarkyAI, KEY = 'barky-guide';
  const box = document.getElementById('guide'), toggle = document.getElementById('guideToggle');
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const nameOf = id => [...B.RACERS, ...B.ROGUES].find(d => d.id === id).name;
  const pct = x => Math.round(x * 100) + '%';
  let on = true, last = null, tip = { key: '', text: '' };
  try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) { /* file:// có thể chặn lưu trữ */ }

  function advise(state) {
    const a = AI.chooseAction(state);
    if (a.type === 'ticket') {
      const o = AI.legOdds(state, { samples: 400 })[a.dog];
      return `Lấy vé ${nameOf(a.dog)} ${state.tickets[a.dog][0]}: khoảng ${pct(o.first)} nhất chặng, ${pct(o.second)} về nhì.`;
    }
    if (a.type === 'tile') return `Đặt ${a.side === 'treat' ? 'đồ ăn vặt' : 'vũng bùn'} ở ô ${a.space}: nhiều khả năng có chó dừng ở đó.`;
    if (a.type === 'partner') return `Kết đôi với ${esc(state.players[a.partner].name)}: người này đang có vé tốt.`;
    if (a.type === 'bet') return `Úp phiếu ${nameOf(a.dog)} ${a.pile === 'winner' ? 'về nhất' : 'về bét'}: khả năng cao và úp sớm thì lời hơn.`;
    return 'Đổ bóng: chưa có vé nào đủ chắc, nhận 1 bánh là an toàn.';
  }

  const list = items => `<ul>${items.map(([done, text]) => `<li class="${done ? 'done' : ''}"><i aria-hidden="true"></i><span>${text}</span><span class="sr">${done ? ' (xong)' : ' (chưa làm)'}</span></li>`).join('')}</ul>`;

  /* s = {view, state, myTurn, waiting} do ui.js đưa sang mỗi lần vẽ lại. */
  function draw(s = last) {
    last = s;
    toggle.setAttribute('aria-pressed', on); box.hidden = !on || !s;
    if (box.hidden) return;
    const { view, state, myTurn, waiting, you } = s;
    let title, body;
    if (view.phase === 'setup') {
      const placed = Object.values(view.track).flat(), racers = placed.filter(id => B.RACERS.some(r => r.id === id)).length, rogues = placed.length - racers;
      title = 'Xếp chỗ xuất phát';
      body = list([...(you !== null ? [] : [[!waiting, 'Kéo xô đổ bóng vào bát']]), [racers === 5, `5 chó đua vào ô 1–3 (${racers}/5)`], [rogues === 2, `Than và Bông vào ô ${B.TRACK - 2}–${B.TRACK} (${rogues}/2)`], [false, 'Bốc thăm người đi trước']]);
    } else if (view.phase === 'over') {
      title = 'Cuộc đua đã kết thúc'; body = '<p>Xem bảng tổng kết để biết phiếu nào đúng. Bấm Ván mới để chơi lại.</p>';
    } else {
      const cur = view.players[view.current], me = you !== null ? view.players[you] : cur.isAI ? view.players.find(p => !p.isAI) : cur;
      const left = 5 - view.rolled.length;
      if (!me) { title = `Chặng ${view.leg}`; body = '<p>Ván này toàn máy chơi, bạn chỉ xem.</p>'; }
      else {
        const bet = pile => state.bets[pile].some(b => b.player === me.id), humans = you !== null ? 1 : view.players.filter(p => !p.isAI).length;
        title = humans > 1 ? `Việc của ${esc(me.name)}` : 'Việc của bạn';
        body = `<h4>Trong chặng ${view.leg} · còn ${left} quả bóng</h4>` + list([
          [me.tickets.length > 0, 'Lấy ít nhất một vé chặng'], [me.rollTickets > 0, 'Đổ bóng kiếm 1 bánh'], [!!me.tile, 'Đặt tấm lên đường đua'],
          ...(view.players.length >= 6 ? [[me.partner !== null, 'Kết đôi với một người']] : [])
        ]) + '<h4>Trong cả ván</h4>' + list([[bet('winner'), 'Úp phiếu con về nhất'], [bet('loser'), 'Úp phiếu con về bét']]);
        if (myTurn) {
          const key = [state.turn, state.leg, state.current, JSON.stringify(state.track)].join();
          if (tip.key !== key) tip = { key, text: advise(state) };
          body += `<p class="tip"><b>Gợi ý lượt này.</b> ${tip.text}</p>`;
        } else body += `<p class="tip">${cur === me ? 'Đang thực hiện lượt…' : `Đợi ${esc(cur.name)} chơi.`} Mỗi lượt chỉ làm một việc, không cần làm hết danh sách.</p>`;
      }
    }
    box.innerHTML = `<header><h3>${title}</h3><button type="button" id="guideOff">Tắt</button></header>${body}`;
  }
  function set(v) { on = v; try { localStorage.setItem(KEY, v ? 'on' : 'off'); } catch (e) { /* bỏ qua */ } draw(); }
  toggle.onclick = () => set(!on);
  box.onclick = e => { if (e.target.id === 'guideOff') { set(false); toggle.focus(); } };
  window.BarkyGuide = { draw };
})();
