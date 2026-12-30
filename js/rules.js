/* Barky Run – luật chơi chia trang: tab ở trên, nút Trước/Tiếp ở dưới, phím mũi tên trái/phải. */
(function () {
  'use strict';
  const pic = id => { const src = window.BarkyField.portraits[id]; return src ? `<img src="${src}" alt="">` : ''; };
  const row = (...cells) => `<div class="show">${cells.map(([art, text]) => `<div>${art}<span>${text}</span></div>`).join('')}</div>`;
  const pile = (ids, note) => [`<div class="pileup">${ids.map(pic).join('')}</div>`, note];
  const big = t => `<b class="num">${t}</b>`;

  const B = window.Barky, last = B.TRACK;
  const deck = scope => `<dl class="deck">${B.EVENTS.filter(e => e.scope === scope).map(e => `<dt>${e.name}</dt><dd>${e.text}</dd>`).join('')}</dl>`;

  const PAGES = [
    ['Mục tiêu', () => `<p>Năm chú chó chạy đua một vòng công viên. Không ai sở hữu con nào: bạn là người <b>đoán</b> con nào sẽ dẫn đầu.</p>
      ${row([pic('mochi'), 'Mochi'], [pic('bap'), 'Bắp'], [pic('reu'), 'Rêu'], [pic('song'), 'Sóng'], [pic('man'), 'Mận'])}
      <p>Đoán đúng thì được bánh, đoán sai thì mất bánh. Khi cuộc đua dừng, <b>ai nhiều bánh nhất thắng</b>. Mỗi người bắt đầu với 3 bánh, số bánh không bao giờ âm.</p>`],
    ['Xếp chỗ', () => `<p>Đường đua lúc đầu trống. Đổ bóng cho từng con để biết nó đứng ở đâu.</p>
      ${row([pic('mochi'), 'Chó đua ra 1, 2, 3: vào ô 1, 2, 3'], [`<div class="duo">${pic('than')}${pic('bong')}</div>`, 'Than, Bông ra 1, 2, 3: vào ô ' + [last, last - 1, last - 2].join(', ')], pile(['bap', 'song'], 'Trùng ô: con sau leo lên lưng con trước'))}
      <p>Xếp xong, bóng về hết trong xô và bốc thăm người đi trước.</p>`],
    ['Lượt của bạn', () => `<p>Mỗi lượt chọn <b>đúng một</b> việc:</p>
      <dl><dt>Lấy vé chặng</dt><dd>Bấm thẻ của con bạn nghĩ sẽ dẫn đầu chặng này. Lấy sớm được vé to hơn: 5, 3, 2, 2.</dd>
      <dt>Đổ bóng</dt><dd>Kéo xô vào bát. Một con chạy 1–3 ô, bạn được 1 bánh vào cuối chặng.</dd>
      <dt>Đặt tấm</dt><dd>Kéo khúc xương hoặc vũng bùn lên một ô trống, không phải ô 1, không phải ô sự kiện và không kề tấm khác.</dd>
      <dt>Dự đoán chung cuộc</dt><dd>Thả phiếu vào xô vàng (về nhất) hoặc xô xám (về bét). Đã thả thì không lấy lại.</dd>
      <dt>Kết đôi</dt><dd>Chỉ có ở ván 6–8 người: bấm Kết đôi cạnh tên một người chưa có đôi. Họ không được từ chối.</dd></dl>`],
    ['Chạy và chồng', () => `${row(pile(['mochi', 'man', 'bap'], 'Con trên cùng xếp hạng cao nhất'), [pic('treat'), 'Đồ ăn vặt: tiến thêm 1 ô, leo lên trên'], [pic('mud'), 'Vũng bùn: lùi 1 ô, chui xuống dưới'])}
      <p>Dừng ở ô đã có chó thì đứng lên lưng nó. Con nào chạy sẽ <b>cõng theo mọi con phía trên</b>, còn các con bên dưới ở lại.</p>
      <p>Có chó dừng ở tấm của bạn thì bạn được 1 bánh ngay.</p>`],
    ['Ô sự kiện', () => `<p>Các ô màu xanh có dấu hỏi (${B.EVENT_SPACES.join(', ')}). Có con nào <b>dừng</b> ở đó thì rút ngẫu nhiên một sự kiện. Chỉ chạy ngang qua thì không sao.</p>
      <h4>Lên con vừa bước vào, và các con nó đang cõng</h4>${deck('self')}<h4>Lên các con khác</h4>${deck('all')}
      <p>Bị tấm đẩy vào ô sự kiện cũng tính. Sự kiện không kéo theo sự kiện khác, và không ai bị lùi quá vạch xuất phát của mình.</p>`],
    ['Than và Bông', () => `${row([pic('than'), 'Than'], [pic('bong'), 'Bông'])}
      <p>Hai con này <b>chạy ngược chiều</b> khi ra quả bóng xám, và có thể cõng chó đua đi lùi. Chúng không được xếp hạng.</p>
      <ul><li>Bình thường, màu trên bóng cho biết con nào chạy.</li><li>Nếu một con đứng ngay trên lưng con kia, con ở trên chạy.</li><li>Nếu chỉ một con đang cõng chó đua, con đó chạy, dù bóng ra màu nào.</li></ul>`],
    ['Hết chặng', () => `<p>Xô có 6 quả bóng. Ra đủ <b>5 quả</b> là hết chặng và tính điểm:</p>
      ${row([big('5·3·2'), 'Vé con dẫn đầu: đúng số trên vé'], [big('+1'), 'Vé con thứ nhì'], [big('−1'), 'Vé các con còn lại'], [big('+1'), 'Mỗi lần đổ bóng'])}
      <p>Có đôi thì được tính thêm một vé lời nhất của đồng đội. Sau đó trả vé, thu tấm, tan đôi, bỏ bóng lại vào xô. Các chú chó đứng nguyên chỗ.</p>`],
    ['Về đích', () => `<p>Bất kỳ con nào vượt vạch thì cuộc đua <b>dừng ngay</b>, kể cả Than hoặc Bông vượt ngược chiều. Khi đó chó đua bị cõng theo xếp bét.</p>
      <p>Tính điểm chặng cuối, rồi mở phiếu dự đoán theo thứ tự ai úp trước:</p>
      ${row([big('8'), 'Đúng đầu tiên'], [big('5'), 'Đúng thứ hai'], [big('3'), 'Thứ ba'], [big('2'), 'Thứ tư'], [big('1'), 'Các phiếu sau'], [big('−1'), 'Đoán sai'])}`],
    ['Trọn một ván', () => `<ol class="flow"><li><b>Xếp chỗ:</b> đổ bóng cho 7 con, bốc thăm người đi trước.</li>
      <li><b>Chơi lần lượt:</b> mỗi người làm một việc rồi tới người kế.</li>
      <li><b>Ra quả bóng thứ 5:</b> hết chặng, trả bánh cho vé và lần đổ bóng.</li>
      <li><b>Chặng mới:</b> vé, tấm và bóng trở về, người kế tiếp đi trước.</li>
      <li><b>Dọc đường:</b> dừng ở ô có dấu hỏi thì rút một sự kiện.</li>
      <li><b>Lặp lại</b> cho tới khi có con vượt vạch.</li>
      <li><b>Kết thúc:</b> tính chặng cuối, mở phiếu nhất và bét, đếm bánh.</li></ol>
      <p>Mẹo: đầu chặng, vé to nhưng khó đoán; cuối chặng, dễ đoán nhưng vé nhỏ. Phiếu dự đoán cũng vậy.</p>`],
    ['Nguồn hình', () => `<p>Mô hình 3D lấy qua Poly Pizza.</p>
      <p><b>CC0:</b> Quaternius.</p>
      <p><b><a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a></b>, có đổi màu và tư thế: German Shepard (Quaternius), Stadium Seats (Zsky), Cat (J-Toastie), Dog và Bucket (Poly by Google), Dog Bowl (Ian MacGillivray).</p>`]
  ];

  const box = document.getElementById('rules');
  box.innerHTML = `<header><h2>Luật chơi</h2><button type="button" data-shut aria-label="Đóng luật chơi">Đóng</button></header>
    <div class="tabs" role="tablist" aria-label="Các phần luật chơi">${PAGES.map(([t], i) => `<button type="button" role="tab" id="rt${i}" aria-controls="rulePage" data-go="${i}">${t}</button>`).join('')}</div>
    <section id="rulePage" role="tabpanel" tabindex="-1"></section>
    <footer><button type="button" data-prev>Trước</button><span class="at"></span><button type="button" class="primary" data-next>Tiếp</button></footer>`;
  const page = box.querySelector('#rulePage'), prev = box.querySelector('[data-prev]'), next = box.querySelector('[data-next]');
  let now = 0;
  function go(i) {
    now = Math.max(0, Math.min(PAGES.length - 1, i));
    page.innerHTML = `<h3>${PAGES[now][0]}</h3>${PAGES[now][1]()}`; page.scrollTop = 0;
    page.setAttribute('aria-labelledby', 'rt' + now);
    box.querySelectorAll('[role=tab]').forEach((b, k) => { b.setAttribute('aria-selected', k === now); b.tabIndex = k === now ? 0 : -1; });
    box.querySelector(`#rt${now}`).scrollIntoView({ block: 'nearest', inline: 'nearest' });
    prev.disabled = now === 0; next.textContent = now === PAGES.length - 1 ? 'Đã hiểu' : 'Tiếp';
    box.querySelector('.at').textContent = `${now + 1} / ${PAGES.length}`;
  }
  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if ('shut' in b.dataset) box.close();
    else if (b.dataset.go) go(+b.dataset.go);
    else if (b === prev) go(now - 1);
    else if (b === next) { if (now === PAGES.length - 1) box.close(); else go(now + 1); }
  });
  box.addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return;
    e.preventDefault(); const onTab = document.activeElement.getAttribute('role') === 'tab'; go(now + d);
    if (onTab) box.querySelector(`#rt${now}`).focus();
  });
  window.BarkyRules = { open() { go(0); box.showModal(); next.focus(); } };
})();
