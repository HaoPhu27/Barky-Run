// Dựng sách hướng dẫn: node docs/huong-dan/tao-sach.mjs  (cần Microsoft Edge hoặc Chrome)
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { createRequire } from 'node:module';
const B = createRequire(import.meta.url)('../../js/engine.js'); // tên ô và sự kiện lấy thẳng từ luật của game
const DIR = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(DIR, '..', 'Barky-Run-huong-dan-choi.pdf');

/* Một đoạn đường đua nhìn ngang. cells: [số ô, 'chồng chó từ dưới lên' | null, 'treat'|'mud'|'lucky'] */
const events = scope => B.EVENTS.filter(e => e.scope === scope).map(e => `<div><dt>${e.name}</dt><dd>${e.text}</dd></div>`).join('');
const U = 9.6; // mm cho một đơn vị trong game
const strip = (cells, { cell = 23, h = 0, note = '' } = {}) => {
  const tall = Math.max(...cells.map(c => (c[1] ? c[1].split('_').length : 0)));
  const H = h || 10.6 + (tall ? U * (1.45 + (tall - 1) * 1.1) : 9);
  return `<div class="strip" style="height:${H}mm;width:${cells.length * cell}mm"><div class="lane"></div>${cells.map(([n, d, t], i) =>
    `<div class="cell" style="left:${i * cell}mm;width:${cell}mm"><i class="disc ${t || ''}">${t === 'lucky' ? '<em>?</em> ' : ''}${n}</i>${d ? `<img src="img/c-${d}.png" style="width:${2.7 * U}mm">` : ''}</div>`).join('')}${note}</div>`;
};
const crop = (x, y, w, h, mm) => `<div class="crop" style="width:${mm}mm;height:${(mm * h / w).toFixed(1)}mm;background-size:${(mm * 2200 / w).toFixed(1)}mm auto;background-position:${(-x * mm / w).toFixed(1)}mm ${(-y * mm / w).toFixed(1)}mm"></div>`;
const pin = (n, x, y) => `<b class="pin" style="left:${x}%;top:${y}%">${n}</b>`;
const page = (cls, body) => ({ cls, body });

const pages = [
  page('cover', `<h1>Barky<br>Run</h1><p>Hướng dẫn chơi</p><p class="who">3 đến 8 người</p>`),

  page('', `<h2>Chuyện là thế này</h2>
    <p class="lead">Công viên hôm nay có đua chó. Năm con chạy một vòng. Đường hẹp, nên con nào tới sau thì leo lên lưng con tới trước, và con nằm dưới chạy tới đâu là cõng cả chồng tới đó.</p>
    <p>Bạn ngồi xem và đoán con nào dẫn đầu. Đoán trúng được bánh, đoán trật mất bánh. Khi cuộc đua dừng lại, ai nhiều bánh nhất thì thắng.</p>
    <div class="line-up">${[['mochi', 'Mochi', 'áo đỏ'], ['bap', 'Bắp', 'áo vàng'], ['reu', 'Rêu', 'áo xanh lá'], ['song', 'Sóng', 'áo xanh dương'], ['man', 'Mận', 'áo tím']].map(([k, n, a]) => `<div><img src="img/c-${k}.png"><b>${n}</b><span>${a}</span></div>`).join('')}</div>
    <p>Năm con nhanh như nhau, kể cả Bắp chân ngắn.</p>
    <div class="rogues"><img src="img/c-than.png"><img src="img/c-bong.png"><p><b>Than</b> và <b>Bông</b> không đua. Hai con này chạy ngược chiều, thỉnh thoảng tha theo một con đang đua về phía sau. Trang 10 nói kỹ hơn.</p></div>
    <p>Mỗi người bắt đầu với 3 bánh, một tấm đặt đường và năm phiếu dự đoán.</p>`),

  page('board', `<div class="photo"><img src="img/san.jpg">${pin(1, 50, 28)}${pin(2, 34, 46)}${pin(3, 56.6, 47)}${pin(4, 72.6, 35)}${pin(5, 13.2, 75.5)}${pin(6, 28, 75)}${pin(7, 66.6, 85)}${pin(8, 77, 84.5)}</div>
    <h2>Trên sân có gì</h2>
    <ol class="key"><li><b>Vạch đích</b>, cũng là vạch xuất phát. Chó đua chạy từ ô 1 tới ô 24.</li>
    <li><b>Xô bóng.</b> Có sáu quả: năm quả theo màu áo năm con chó, một quả xám cho Than và Bông.</li>
    <li><b>Bát.</b> Đổ bóng vào đây. Quả nào ra thì con đó chạy.</li>
    <li><b>Ô sự kiện.</b> Năm ô xanh có dấu hỏi: ${B.EVENT_SPACES.join(', ')}.</li>
    <li><b>Đồ ăn vặt và vũng bùn.</b> Đặt lên đường để đẩy chó tới hoặc kéo chó lùi.</li>
    <li><b>Vé chặng.</b> Số to trên thẻ là số bánh bạn được nếu con đó dẫn đầu.</li>
    <li><b>Phiếu dự đoán</b> của bạn, mỗi con một phiếu.</li>
    <li><b>Hai xô úp phiếu.</b> Vàng cho con về nhất, xám cho con về bét.</li></ol>`),

  page('sky', `<h2>Xếp chỗ</h2>
    <p class="lead">Đầu ván, đường đua trống trơn. Đổ bóng cho từng con để biết nó đứng ở đâu.</p>
    <p>Chó đua ra số mấy thì đứng ở ô số đó, nên lúc đầu cả năm con đều nằm trong ba ô đầu tiên. Trùng ô thì con tới sau leo lên lưng con tới trước.</p>
    ${strip([[1, 'bap'], [2, 'song'], [3, 'man_reu_mochi']], { cell: 34 })}
    <p class="cap">Ván này Mận ra 3, rồi Rêu ra 3, Mochi cũng 3, nên ba con chồng lên nhau theo thứ tự đó. Sóng ra 2, Bắp ra 1.</p>
    <p>Than và Bông xuất phát ở đầu bên kia. Ra 1 thì đứng ô 24, ra 2 đứng ô 23, ra 3 đứng ô 22.</p>
    <div class="side">${strip([[22, null], [23, 'bong'], [24, 'than']], { cell: 24 })}<p class="cap">Bông ra 2. Than ra 1.</p></div>
    <p class="big">Lúc này Mochi dẫn đầu, vì cùng một ô thì con đứng cao hơn được tính là đứng trước.</p>
    <p>Xếp xong, cho hết bóng vào lại xô. Game bốc thăm người đi trước.</p>`),

  page('turn', `<h2>Tới lượt bạn</h2><p class="lead">Chọn một trong bốn việc dưới đây, làm xong là hết lượt. Không được bỏ lượt.</p>
    <div class="act">${crop(600, 1072, 830, 240, 58)}<div><h3>Lấy một vé chặng</h3><p>Bấm vào thẻ của con bạn nghĩ sẽ dẫn đầu khi <b>hết chặng này</b>. Mỗi con có bốn vé: 5, 3, 2 và 2. Ai lấy trước được vé to hơn.</p></div></div>
    <div class="act flip">${crop(730, 540, 530, 215, 52)}<div><h3>Đổ bóng</h3><p>Cầm xô kéo tới bát. Một quả lăn ra, con chó cùng màu chạy 1, 2 hoặc 3 ô. Cuối chặng bạn được 1 bánh cho mỗi lần đổ.</p></div></div>
    <div class="act">${crop(226, 1078, 370, 215, 44)}<div><h3>Đặt đồ ăn vặt hoặc vũng bùn</h3><p>Kéo thả lên một ô đang sáng. Bạn chỉ có một tấm. Lượt sau muốn dời đi hoặc đổi mặt cũng được. Xem trang 7.</p></div></div>
    <div class="act flip">${crop(1428, 1008, 550, 320, 48)}<div><h3>Úp phiếu dự đoán</h3><p>Đoán con về nhất hoặc về bét <b>cả cuộc đua</b>, thả phiếu vào xô vàng hoặc xô xám. Thả rồi thì không lấy lại được. Người khác biết bạn đã úp nhưng không biết bạn úp con nào.</p></div></div>`),

  page('', `<h2>Chạy và cõng</h2>
    <p>Con nào chạy thì mang theo mọi con đang đứng trên nó, còn các con bên dưới ở lại. Tới ô đã có chó, cả nhóm leo lên trên cùng.</p>
    <p class="lead">Chơi tiếp ván ở trang 4 nhé.</p>
    <h3>Bóng xanh dương, số 1</h3>
    <div class="side">${strip([[1, 'bap'], [2, null], [3, 'man_reu_mochi_song']], { cell: 24 })}<p class="cap">Sóng từ ô 2 sang ô 3 rồi leo lên đầu Mochi. Nó chạy có một ô mà từ hạng tư lên hạng nhất.</p></div>
    <h3>Bóng xanh lá, số 3</h3>
    <div class="side">${strip([[3, 'man'], [4, null], [5, null, 'lucky'], [6, 'reu_mochi_song']], { cell: 20 })}<p class="cap">Rêu chạy ba ô, cõng theo Mochi và Sóng. Ba con chỉ chạy ngang ô 5 nên không có sự kiện. Mận nằm dưới Rêu nên ở lại ô 3.</p></div>
    <p>Sóng vẫn dẫn đầu dù chẳng phải nhấc chân. Trước khi lấy vé, nhớ xem con nào đang nằm trên lưng con nào.</p>`),

  page('', `<h2>Đồ ăn vặt, vũng bùn</h2>
    <p>Có chó dừng đúng ô đặt tấm thì chủ tấm được <b>1 bánh ngay</b>, dù tấm đang lật mặt nào. Con chó thì bị xê đi một ô.</p>
    <p class="cap top">Trong hai hình dưới, Bắp ở ô 5 ra số 2 nên dừng ở ô 7.</p>
    <h3>Đồ ăn vặt: thêm 1 ô, leo lên trên</h3>
    ${strip([[6, 'song'], [7, null, 'treat'], [8, 'man_bap']], { cell: 34 })}
    <p class="cap">Bắp ăn xong chạy thêm một ô, đứng lên lưng Mận.</p>
    <h3>Vũng bùn: lùi 1 ô, chui xuống dưới</h3>
    ${strip([[6, 'bap_song'], [7, null, 'mud'], [8, 'man']], { cell: 34 })}
    <p class="cap">Bắp trượt về ô 6, chui xuống bụng Sóng và từ giờ phải cõng nó.</p>
    <h3>Đặt được ở đâu?</h3>
    <p>Đặt lên ô trống, trừ ô 1 và các ô sự kiện. Không được đặt sát cạnh tấm của người khác. Hết chặng, mọi tấm trả về cho chủ.</p>`),

  page('photo-top', `<div class="photo"><img src="img/sukien.jpg"></div><h2>Ô có dấu hỏi</h2>
    <p>Con nào <b>dừng</b> ở ô ${B.EVENT_SPACES.slice(0, -1).join(', ')} hoặc ${B.EVENT_SPACES.at(-1)} thì rút ngẫu nhiên một sự kiện. Trong ảnh, Mochi vừa cõng Bắp bước vào ô 13.</p>
    <p>Sáu sự kiện này rơi vào con vừa bước vào. Trừ hai cái ghi là đi một mình, các con trên lưng nó cũng bị kéo theo.</p>
    <dl class="ev">${events('self')}</dl>`),

  page('ev2', `<h2>Vạ lây cả sân</h2>
    <p>Bốn sự kiện còn lại tác động lên các con khác.</p>
    <dl class="ev">${events('all')}</dl>
    <h3>Ví dụ với Vòi tưới cỏ</h3>
    <div class="duo">${strip([[12, 'man_reu_mochi']], { cell: 34 })}<span>thành</span>${strip([[12, 'mochi_reu_man']], { cell: 34 })}</div>
    <p class="cap">Mochi đang đứng đầu chồng bỗng nằm dưới cùng, còn Mận lên dẫn đầu.</p>
    <h3>Vài điều cần nhớ</h3>
    <p>Bị đồ ăn vặt hoặc vũng bùn đẩy vào ô sự kiện cũng tính. Ngược lại, chó bị sự kiện dời đi thì không kích hoạt tấm hay sự kiện nào nữa.</p>
    <p>Khi bị sự kiện kéo lùi, chó đua dừng lại ở ô 1, Than và Bông dừng ở ô 24. Một sự kiện không ra hai lần liền nhau.</p>`),

  page('photo-top', `<div class="photo"><img src="img/nhom.jpg"></div><h2>Than và Bông</h2>
    <p>Bóng xám ra màu đen thì Than chạy, màu trắng thì Bông chạy. Chúng đi ngược từ ô 24 về ô 1 và cũng cõng theo mọi con trên lưng. Không ai cược được vào hai con này.</p>
    <p>Có hai lúc phải bỏ qua màu bóng:</p>
    <div class="side two">${strip([[11, 'bong'], [12, 'than']], { cell: 27 })}<p class="cap"><b>Con này đứng ngay trên con kia.</b> Bông đang ngồi trên lưng Than ở ô 12. Bóng ra đen, số 1. Con ở trên chạy, nên Bông về ô 11.</p></div>
    <div class="side two">${strip([[10, 'than_mochi'], [11, null], [12, null]], { cell: 21 })}<p class="cap"><b>Chỉ một con đang cõng chó đua.</b> Than ở ô 12, trên lưng có Mochi. Bóng ra trắng, số 2. Con đang cõng chạy, nên Than tha Mochi về ô 10.</p></div>`),

  page('score', `<h2>Hết chặng, trả bánh</h2>
    <p>Xô có sáu quả. Ra <b>năm quả</b> là hết chặng, quả thứ sáu nằm lại trong xô.</p>
    <p>Trong ván đang chơi, sau Sóng và Rêu thì Than ra 1, Bắp ra 3, rồi Mận ra 3:</p>
    ${strip([[4, 'bap'], [5, null, 'lucky'], [6, 'reu_mochi_song_man']], { cell: 34 })}
    <p class="cap">Mận đang đứng bét, ra 3 thì nhảy lên đầu chồng và dẫn đầu chặng. Sóng về nhì.</p>
    <div class="slips"><table><caption>Lan</caption><tr><td>Vé Mận 5<small>Mận nhất chặng</small></td><td>+5</td></tr><tr><td>Vé Sóng 5<small>Sóng về nhì</small></td><td>+1</td></tr><tr><td>Đổ bóng 1 lần</td><td>+1</td></tr><tr class="sum"><td>Cộng</td><td>+7</td></tr></table>
    <table><caption>Huy</caption><tr><td>Vé Sóng 3<small>Sóng về nhì</small></td><td>+1</td></tr><tr><td>Vé Rêu 5<small>Rêu hạng tư</small></td><td>−1</td></tr><tr><td>Đổ bóng 2 lần</td><td>+2</td></tr><tr class="sum"><td>Cộng</td><td>+2</td></tr></table></div>
    <p>Vé của con <b>nhất</b> trả đúng số in trên vé, con <b>nhì</b> luôn trả 1, các con còn lại mất 1. Hết bánh thì thôi, không ai bị nợ.</p>
    <p>Trả xong, vé về chỗ cũ, bóng vào lại xô, chó đứng yên tại chỗ. Người ngồi sau người đổ quả thứ năm đi trước ở chặng mới.</p>`),

  page('finish', `<h2>Về đích</h2>
    <p class="lead">Có một con bước qua vạch là cuộc đua dừng ngay, khỏi đợi đủ năm quả.</p>
    <p>Trả bánh cho chặng đang dở như bình thường. Sau đó lật hai xô phiếu, bắt đầu từ phiếu úp sớm nhất:</p>
    <div class="steps">${[8, 5, 3, 2, 1, 1].map((n, i) => `<i style="height:${7 + n * 2.4}mm"><b>${n}</b></i>`).join('')}</div>
    <p class="cap">Phiếu đúng đầu tiên được 8 bánh, rồi 5, 3, 2. Từ phiếu đúng thứ năm trở đi được 1.</p>
    <p>Phiếu sai mất 1 bánh và không chiếm chỗ của ai. Ví dụ xô vàng có bốn phiếu, lần lượt là Mochi, Sóng, Mochi, Mochi. Nếu Mochi về nhất thì bốn người đó được 8, mất 1, được 5, được 3.</p>
    <h3>Than hoặc Bông cũng có thể kết thúc cuộc đua</h3>
    <p>Chúng chạy ngược qua vạch thì đua cũng dừng. Chó đua đang bị cõng lúc đó xếp cuối cả đoàn.</p>
    <p class="big">Ai nhiều bánh nhất thì thắng. Bằng nhau thì cùng thắng.</p><img class="foot" src="img/dich.jpg">`),

  page('', `<h2>Rủ bạn bè chơi</h2>
    <p class="url">barky-run.onrender.com</p>
    <p>Chọn <b>Online</b>, gõ tên, bấm <b>Tạo phòng mới</b> rồi gửi link mời cho mọi người. Ai vào thẳng trang thì gõ mã phòng năm ký tự. Chưa đủ ba người thì thêm máy vào chơi cùng, chủ phòng chọn được máy dễ, vừa hay khó.</p>
    <p>Khung trò chuyện có sẵn trong phòng chờ và ở cột phải lúc đang chơi.</p>
    <p>Khi lâu không có ai chơi, trang web sẽ ngủ. Lần mở đầu tiên có thể phải đợi khoảng một phút.</p>
    <h3>Nếu có người bận hoặc rớt mạng</h3>
    <p>Mỗi lượt có 90 giây, quá giờ thì máy đi giúp lượt đó. Rớt mạng thì mở lại trang là về đúng chỗ của mình. Bấm <b>Rời phòng</b> thì máy ngồi thay tới hết ván.</p>
    <h3>Khi có từ sáu người trở lên</h3>
    <p>Trong lượt có thêm việc thứ năm để chọn là <b>kết đôi</b>. Bấm nút cạnh tên một người chưa có đôi, họ không từ chối được. Cuối chặng, mỗi người được cộng thêm một vé lời nhất của người kia, còn người kia vẫn giữ nguyên phần của mình. Sang chặng mới thì tan đôi.</p>`),

  page('', `<h2>Chơi chung một máy</h2>
    <p>Chọn <b>Chung một máy</b> rồi đặt tên từng người. Nút bên cạnh tên đổi qua lại giữa Người, Máy dễ, Máy vừa và Máy khó. Tới lượt ai thì người đó cầm chuột.</p>
    <p>Mọi người cùng nhìn một màn hình, nên lúc úp phiếu dự đoán nhớ bảo cả nhóm quay đi chỗ khác.</p>
    <h3>Phải nghỉ giữa chừng</h3>
    <p>Ván được lưu sau mỗi lượt. Lần sau mở lại trang trên cùng máy và trình duyệt đó, bấm <b>Chơi tiếp ván dở</b>. Mở ván mới thì ván cũ mất.</p>
    <h3>Mới chơi, chưa biết chọn gì</h3>
    <p>Bảng <b>Hướng dẫn</b> bên phải nhắc những việc nên làm và gợi ý một nước đi. Bật thêm <b>Gợi ý xác suất</b> thì trên thẻ vé hiện khả năng dẫn đầu chặng của từng con. Quen rồi thì tắt cả hai.</p>
    <h3>Nhìn cho rõ</h3>
    <p>Kéo chuột trên sân để xoay, cuộn để lại gần. Lỡ xoay lạc thì bấm <b>Đặt lại góc nhìn</b>.</p>
    <h3>Máy chạy giật</h3>
    <p>Nút <b>Đồ họa</b> có mức đẹp, vừa và nhẹ. Để ở tự động thì game tự hạ khi thấy máy chậm.</p>`),

  page('last', `<h2>Những chỗ hay nhầm</h2>
    <dl><dt>Vé chặng và phiếu dự đoán khác nhau thế nào?</dt><dd>Vé chặng tính tới hết chặng này. Phiếu dự đoán tính tới hết cuộc đua.</dd>
    <dt>Một chặng lấy được mấy vé?</dt><dd>Bao nhiêu cũng được, mỗi lượt một vé, kể cả nhiều vé của cùng một con.</dd>
    <dt>Con đang ngủ trưa mà bóng gọi tên thì sao?</dt><dd>Nó thức dậy và đứng yên. Quả bóng đó vẫn tính là đã ra, người đổ vẫn có 1 bánh cuối chặng.</dd>
    <dt>Đang ngủ mà bị con bên dưới cõng đi?</dt><dd>Vẫn đi theo như thường, và vẫn ngủ.</dd>
    <dt>Than hay Bông giẫm phải tấm thì sao?</dt><dd>Chủ tấm vẫn được 1 bánh. Đồ ăn vặt cho nó đi thêm một ô theo chiều nó đang chạy, vũng bùn kéo nó ngược lại.</dd>
    <dt>Than hay Bông dừng ở ô sự kiện?</dt><dd>Cũng rút sự kiện. Với chúng, tiến là về phía ô 1.</dd>
    <dt>Qua vạch rồi mà ô dừng lại có tấm?</dt><dd>Bỏ qua. Đua đã dừng từ lúc qua vạch.</dd>
    <dt>Có nên úp phiếu dự đoán thật sớm?</dt><dd>Úp sớm thì được nhiều bánh hơn nhưng dễ trật. Nếu có con tụt lại rất xa, phiếu về bét cho nó là chỗ bắt đầu khá ổn. Coi chừng sự kiện, vì một lần Vòi tưới cỏ là thứ tự trong chồng đổi hết.</dd></dl>`),

  page('back', `<img class="foot" src="img/khandai.jpg"><p class="url">barky-run.onrender.com</p>
    <p class="credit">Mô hình 3D qua Poly Pizza. CC0: Quaternius. CC BY 3.0, có đổi màu và tư thế: German Shepard (Quaternius), Stadium Seats (Zsky), Cat (J-Toastie), Dog và Bucket (Poly by Google), Dog Bowl (Ian MacGillivray). Giấy phép: creativecommons.org/licenses/by/3.0</p>`)
];

const css = `
@page { size:148mm 210mm; margin:0; }
* { box-sizing:border-box; margin:0; padding:0; }
html { -webkit-print-color-adjust:exact; print-color-adjust:exact; }
body { font:10pt/1.5 Constantia, Georgia, serif; font-variant-numeric:lining-nums; color:#2B2A33; }
.page { width:148mm; height:210mm; padding:15mm 14mm 14mm 17mm; position:relative; overflow:hidden; break-after:page; background:#fff; }
.page:nth-child(even) { padding-left:14mm; padding-right:17mm; }
.no { position:absolute; bottom:7mm; right:14mm; font:700 9pt "Segoe UI"; } .page:nth-child(even) .no { right:auto; left:14mm; }
h1,h2 { font-family:"Segoe UI Black","Segoe UI",sans-serif; font-weight:900; letter-spacing:-.02em; }
h2 { font-size:23pt; line-height:1.12; margin-bottom:4.5mm; }
h3 { font:700 11pt/1.3 "Segoe UI",sans-serif; margin:4.5mm 0 1mm; }
p { margin-bottom:2.6mm; } .lead { font-size:12pt; line-height:1.45; margin-bottom:3.5mm; }
.big { font-size:12.5pt; line-height:1.4; font-style:italic; margin:4mm 0; }
.cap { font-size:9pt; line-height:1.42; font-style:italic; } .cap b { font-style:normal; }
.cover { background:url(img/bia.jpg) center/100% 100%; } .cover h1 { font-size:60pt; line-height:.9; } .cover p { font:700 15pt "Segoe UI"; margin-top:5mm; } .cover .who { font-size:10.5pt; margin-top:0; font-weight:600; }
.line-up { display:flex; justify-content:space-between; margin:5mm -4mm 4mm; } .line-up div { text-align:center; width:25mm; line-height:1.25; } .line-up img { width:29mm; margin-left:-2mm; display:block; } .line-up b { display:block; font:700 10pt "Segoe UI"; margin-top:1mm; } .line-up span { font-size:8.5pt; font-style:italic; }
.rogues { display:flex; align-items:center; margin:3mm 0 3mm -4mm; } .rogues img { width:26mm; margin-right:-3mm; } .rogues p { margin:0 0 0 6mm; }
.photo { position:relative; margin:-15mm -14mm 7mm -17mm; } .page:nth-child(even) .photo { margin-left:-14mm; margin-right:-17mm; } .photo img { width:148mm; display:block; }
.pin { position:absolute; width:6.4mm; height:6.4mm; margin:-3.2mm; border-radius:50%; background:#2B2A33; color:#fff; font:700 9.5pt/6.4mm "Segoe UI"; text-align:center; }
.board h2 { margin-bottom:3mm; } .key { columns:2; column-gap:7mm; font-size:9pt; line-height:1.4; list-style:none; counter-reset:k; } .key li { break-inside:avoid; margin-bottom:2mm; padding-left:6mm; position:relative; counter-increment:k; } .key li::before { content:counter(k); position:absolute; left:0; font:700 10pt/1.3 "Segoe UI"; color:#C93B20; }
.sky { background:#D5EBF0; }
.strip { position:relative; margin:2mm auto 1mm; } .lane { position:absolute; left:-4mm; right:-4mm; bottom:0; height:10.4mm; background:#E9B377; border-top:.7mm solid #F7E9C9; border-bottom:.7mm solid #F7E9C9; }
.sky .lane { border-color:#fff; }
.cell { position:absolute; bottom:0; height:100%; } .disc { position:absolute; left:50%; bottom:.9mm; width:18mm; height:8.4mm; margin-left:-9mm; border-radius:50%; background:#F8E3B4; font:800 9pt/12.2mm "Segoe UI"; text-align:center; color:#7A4C1B; }
.disc.lucky { background:#1F8A8C; color:#fff; } .disc em { color:#FFD75E; font-style:normal; }
.disc.treat { background:#F2B134; } .disc.mud { background:#6B452D; color:#fff; } .cell img { position:absolute; bottom:4.5mm; left:50%; margin-left:-${(2.7 * U / 2).toFixed(1)}mm; }
.side { display:flex; align-items:flex-end; gap:8mm; margin:2mm 0 3mm 4mm; } .side .strip { flex:none; margin:0; } .side .cap { margin:0; }
.act { display:flex; gap:6mm; align-items:center; margin-bottom:5mm; } .act.flip { flex-direction:row-reverse; } .act h3 { margin:0 0 1mm; } .act p { margin:0; font-size:9.5pt; line-height:1.43; } .act > div:last-child { flex:1; }
.crop { background:url(img/san.jpg) no-repeat; flex:none; }
.photo-top .photo { margin-bottom:5mm; height:74mm; overflow:hidden; } .photo-top .photo img { margin-top:-4mm; } .two { margin-top:3.5mm; } .photo-top h2 { margin-bottom:3mm; }
.slips { display:flex; gap:9mm; margin:3mm 0 4mm; } table { border-collapse:collapse; flex:1; font-size:9.5pt; } caption { text-align:left; font:700 11pt "Segoe UI"; padding-bottom:1mm; } td { padding:1mm 0; border-top:.25mm solid #2B2A33; vertical-align:top; line-height:1.3; } td:last-child { text-align:right; font:700 10pt "Segoe UI"; } small { display:block; font-size:8pt; font-style:italic; } .sum td { border-top-width:.7mm; font:700 10pt "Segoe UI"; }
.steps { display:flex; align-items:flex-end; margin:3mm 0 2.5mm; } .steps i { flex:1; background:#F2B134; border-right:.6mm solid #fff; text-align:center; font-style:normal; } .steps b { font:900 14pt/8mm "Segoe UI Black"; }
.ev { columns:2; column-gap:8mm; margin:3mm 0; } .ev div { break-inside:avoid; margin-bottom:2.6mm; } .ev dt { margin:0; } .ev dd { font-size:9.5pt; line-height:1.4; }
.ev2 .ev { margin-bottom:1mm; } .duo { display:flex; align-items:flex-end; justify-content:center; gap:9mm; margin:1mm 0 2mm; } .duo .strip { margin:0; } .duo span { font-style:italic; padding-bottom:3mm; }
.back { background:#CFE8EE; } .back .url { margin-top:26mm; text-align:center; font-size:21pt; } .back .credit { position:absolute; left:14mm; right:14mm; bottom:9mm; } .back .foot { height:112mm; object-fit:cover; object-position:50% 100%; bottom:24mm; } .back .no { display:none; }
.back::after { content:""; position:absolute; left:0; right:0; bottom:0; height:24.3mm; background:#fff; z-index:0; } .back .credit { z-index:1; }
.url { font:900 17pt "Segoe UI Black","Segoe UI"; color:#C93B20; margin-bottom:3mm; }
dt { font:700 10.5pt/1.35 "Segoe UI"; margin-top:3mm; } dd { margin:0; } .credit { font-size:7.5pt; line-height:1.45; }
.foot { position:absolute; left:0; bottom:0; width:148mm; } .finish .foot { height:56mm; object-fit:cover; object-position:50% 62%; } 
.finish .no { background:#fff; padding:.3mm 1.6mm; margin-left:-1.6mm; }
.finish .steps { margin-top:2mm; } .last dt { margin-top:3.2mm; }
`;
const html = `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Barky Run: Hướng dẫn chơi</title><style>${css}</style></head><body>${pages.map((p, i) => `<section class="page ${p.cls}">${p.body}${i ? `<span class="no">${i + 1}</span>` : ''}</section>`).join('')}</body></html>`;
const file = path.join(DIR, 'sach.html'); fs.writeFileSync(file, html);
const browser = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(f => fs.existsSync(f));
if (!browser) throw new Error('Không thấy Chrome hoặc Edge');
const profile = fs.mkdtempSync(path.join(process.env.TEMP || '/tmp', 'sach-'));
fs.rmSync(OUT, { force: true });
spawnSync(browser, ['--headless=new', '--disable-gpu', `--user-data-dir=${profile}`, '--no-pdf-header-footer', `--print-to-pdf=${OUT}`, pathToFileURL(file).href], { timeout: 60000 });
fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
if (!fs.existsSync(OUT)) throw new Error('Không xuất được PDF');
console.log('Đã tạo', path.relative(process.cwd(), OUT), Math.round(fs.statSync(OUT).size / 1024) + ' KB');
