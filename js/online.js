/* Barky Run – chơi online: nối máy chủ, tạo/vào phòng, sảnh chờ. Diễn ván do ui.js lo. */
(function () {
  'use strict';
  const UI = window.BarkyUI, $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const store = { get(s, k) { try { return JSON.parse(s.getItem(k)); } catch (e) { return null; } }, set(s, k, v) { try { if (v) s.setItem(k, JSON.stringify(v)); else s.removeItem(k); } catch (e) { /* bỏ qua */ } } };
  const KEY = 'barky-seat', served = /^https?:$/.test(location.protocol);
  let ws = null, seat = null, tries = 0, wanted = false, soft = false, lobby = null, ready = false, timer = null;

  const note = (text, bad) => { $('netNote').textContent = text || ''; $('netNote').classList.toggle('bad', !!bad); };
  function show(online) {
    $('modeLocal').setAttribute('aria-pressed', !online); $('modeOnline').setAttribute('aria-pressed', online);
    $('setupForm').hidden = online; $('onlinePane').hidden = !online;
    if (online && !served) note('Bạn đang mở game từ file trên máy. Chơi online cần mở bằng link trang web.', true);
    $('entry').hidden = !!lobby || !served; $('lobby').hidden = !lobby;
  }
  function save(s) { seat = s; store.set(sessionStorage, KEY, s); store.set(localStorage, KEY, s); }

  function connect(hello) {
    clearTimeout(timer); wanted = true; soft = !!hello.soft;
    if (ws) { ws.onclose = null; ws.close(); }
    const sock = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    sock.onopen = () => { tries = 0; sock.send(JSON.stringify(hello)); };
    sock.onmessage = e => { if (sock === ws) receive(JSON.parse(e.data)); };
    sock.onclose = () => {
      if (sock !== ws || !wanted) return;
      if (!seat) { note('Không nối được máy chủ. Thử lại sau ít phút nhé.', true); return; }
      tries += 1; UI.netStatus('Mất kết nối, đang nối lại…'); note('Mất kết nối, đang nối lại…', true);
      timer = setTimeout(() => connect({ t: 'resume', code: seat.code, token: seat.token }), Math.min(8000, 500 * 2 ** tries));
    };
  }
  const send = m => { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(m)); return true; } return false; };
  /* soft: thử vào lại chỗ cũ lưu trong máy; nếu chỗ đó đang mở ở tab khác thì thôi, không xoá của tab kia. */
  function forget(text) {
    lines.replaceChildren(); $('chatLobby').hidden = $('chatGame').hidden = true;
    wanted = false; if (soft) { seat = null; text = ''; } else save(null);
    lobby = null; if (ws) { ws.onclose = null; ws.close(); ws = null; } UI.endOnline(); show(true); note(text, !!text); }

  const link = { act: (action, seq) => send({ t: 'act', action, seq }), again: () => send({ t: 'again' }), leave: () => { send({ t: 'leave' }); forget(''); } };

  /* Một khung trò chuyện dùng cho cả sảnh lẫn trong ván. Chữ luôn chèn bằng textContent. */
  const QUICK = ['Chạy đi Bắp ơi!', 'Úp sớm thế?', 'Ai đặt vũng bùn đấy!', 'Hay quá!', 'Đợi mình chút nhé'];
  const chat = document.createElement('div'); chat.className = 'chat';
  chat.innerHTML = '<ol aria-live="polite" aria-label="Tin nhắn"></ol><div class="quick"></div><form><input maxlength="120" aria-label="Nhập tin nhắn" placeholder="Nhắn gì đó…" autocomplete="off"><button>Gửi</button></form>';
  const lines = chat.querySelector('ol'), input = chat.querySelector('input'); let unread = 0;
  QUICK.forEach(q => { const b = document.createElement('button'); b.type = 'button'; b.textContent = q; b.onclick = () => send({ t: 'chat', text: q }); chat.querySelector('.quick').append(b); });
  chat.querySelector('form').onsubmit = e => { e.preventDefault(); const text = input.value.trim(); if (text && send({ t: 'chat', text })) input.value = ''; };
  /* Màn hẹp: khung trò chuyện nằm cuối trang, nút trên thanh đầu đưa tới đó và báo tin chưa đọc. */
  const inView = () => { const b = chat.getBoundingClientRect(); return b.top < innerHeight - 60 && b.bottom > 0; };
  addEventListener('scroll', () => { if (unread && inView()) { unread = 0; badge(); } }, { passive: true });
  const badge = () => { $('chatToggle').dataset.new = unread; };
  function addLine(l) {
    const li = document.createElement('li'), b = document.createElement('b'); b.textContent = l.name; li.append(b, l.text); lines.append(li);
    while (lines.children.length > 40) lines.firstChild.remove(); lines.scrollTop = lines.scrollHeight;
    if (!$('game').hidden && !inView()) { unread++; badge(); }
  }
  function seatChat(inGame) { $(inGame ? 'chatGame' : 'chatLobby').append(chat); $('chatGame').hidden = !inGame; $('chatLobby').hidden = inGame || !lobby; lines.scrollTop = lines.scrollHeight; }
  $('chatToggle').onclick = () => { $('chatGame').scrollIntoView({ block: 'center' }); unread = 0; badge(); input.focus({ preventScroll: true }); };

  function receive(m) {
    if (m.t === 'joined') { save({ code: m.code, token: m.token }); note(''); UI.netStatus(''); }
    else if (m.t === 'lobby') { lobby = m; UI.endOnline(); show(true); drawLobby(); seatChat(false); }
    else if (m.t === 'begin' || m.t === 'sync') { lobby = null; seatChat(true); UI.startOnline(m, link, m.t === 'begin'); }
    else if (m.t === 'chat') { if (m.all) lines.replaceChildren(); m.lines.forEach(addLine); if (m.all) { unread = 0; badge(); } }
    else if (m.t === 'step') UI.netStep(m);
    else if (m.t === 'presence') UI.netPresence(m);
    else if (m.t === 'bot') UI.netBot(m.seat);
    else if (m.t === 'replaced') { store.set(sessionStorage, KEY, null); seat = null; wanted = false; lobby = null; UI.endOnline(); show(true); note('Bạn đã mở phòng này ở tab khác.', true); }
    else if (m.t === 'error') { if (m.gone || ['create', 'join', 'resume'].includes(m.re)) forget(m.msg); else if (m.re === 'act') UI.netRefused(m.msg); else note(m.msg, true); }
  }

  const LEVELS = { easy: 'dễ', normal: 'vừa', hard: 'khó' };
  function drawLobby() {
    const l = lobby, total = l.members.length + l.bots, url = `${location.origin}/?room=${l.code}`;
    $('lobby').innerHTML = `<p>Mã phòng</p><div class="code"><b>${l.code}</b><button type="button" data-l="copy">Chép link mời</button></div>
      <ul class="who">${l.members.map(p => `<li><span>${esc(p.name)}${p.you ? ' (bạn)' : ''}</span><small>${p.host ? 'Chủ phòng' : p.online ? 'Đã vào' : 'Mất kết nối'}</small></li>`).join('')}</ul>
      <div class="count"><span>Số máy chơi cùng</span>${l.host ? `<button type="button" data-l="less" aria-label="Bớt một máy" ${l.bots ? '' : 'disabled'}>−</button>` : ''}<output>${l.bots}</output>${l.host ? `<button type="button" data-l="more" aria-label="Thêm một máy" ${total < 8 ? '' : 'disabled'}>+</button>` : ''}${l.host ? `<button type="button" data-l="level">Máy ${LEVELS[l.level]}</button>` : `<span>Máy ${LEVELS[l.level]}</span>`}</div>
      <p>${total < 3 ? 'Cần ít nhất 3 người, tính cả máy.' : l.host ? 'Đợi bạn bè vào đủ rồi bấm Bắt đầu.' : 'Đợi chủ phòng bắt đầu ván.'}</p>
      <div class="row">${l.host ? `<button type="button" class="primary" data-l="start" ${total < 3 || !ready ? 'disabled' : ''}>Bắt đầu</button>` : ''}<button type="button" data-l="leave">Rời phòng</button></div>`;
    $('lobby').dataset.url = url;
  }
  $('lobby').onclick = async e => {
    const b = e.target.closest('[data-l]'); if (!b) return; const k = b.dataset.l;
    if (k === 'copy') { try { await navigator.clipboard.writeText($('lobby').dataset.url); note('Đã chép link, gửi cho bạn bè nhé.'); } catch (err) { note('Link mời: ' + $('lobby').dataset.url); } }
    else if (k === 'less' || k === 'more') send({ t: 'bots', n: lobby.bots + (k === 'more' ? 1 : -1) });
    else if (k === 'level') { const ks = Object.keys(LEVELS); send({ t: 'level', level: ks[(ks.indexOf(lobby.level) + 1) % 3] }); }
    else if (k === 'start') send({ t: 'start' });
    else if (k === 'leave') link.leave();
  };
  const myName = () => { const n = $('netName').value.trim(); store.set(localStorage, 'barky-name', n); return n; };
  $('makeRoom').onclick = () => { note('Đang tạo phòng…'); connect({ t: 'create', name: myName() }); };
  $('joinForm').onsubmit = e => {
    e.preventDefault(); const code = $('netCode').value.trim().toUpperCase();
    if (code.length !== 5) return note('Mã phòng gồm 5 ký tự.', true);
    note('Đang vào phòng…'); connect({ t: 'join', code, name: myName() });
  };
  $('modeLocal').onclick = () => { if (lobby) link.leave(); show(false); };
  $('modeOnline').onclick = () => show(true);
  /* Có người đang chơi thì nhắn đều để máy chủ miễn phí không ngủ giữa ván. */
  setInterval(() => { if (seat) send({ t: 'ping' }); }, 60000);

  $('netName').value = store.get(localStorage, 'barky-name') || '';
  const invited = (new URLSearchParams(location.search).get('room') || '').toUpperCase().slice(0, 5);
  if (invited) { $('netCode').value = invited; show(true); }
  /* Chờ mô hình 3D tải xong rồi mới vào lại ván đang dở. */
  UI.ready.then(() => {
    ready = true; $('makeRoom').disabled = $('joinRoom').disabled = false; if (lobby) drawLobby();
    if (!served) return;
    const mine = store.get(sessionStorage, KEY), old = store.get(localStorage, KEY), back = mine || (old && (!invited || old.code === invited) ? old : null);
    if (back) { seat = back; show(true); note('Đang vào lại phòng…'); connect({ t: 'resume', code: back.code, token: back.token, soft: !mine }); }
  });
})();
