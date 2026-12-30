// Dựng sách hướng dẫn: node docs/huong-dan/tao-sach.mjs  (cần Microsoft Edge hoặc Chrome)
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(DIR, '..', 'Barky-Run-huong-dan-choi.pdf');

/* Một đoạn đường đua nhìn ngang. cells: [số ô, 'chồng chó từ dưới lên' | null, 'treat'|'mud'] */
const U = 9.6; // mm cho một đơn vị trong game
const strip = (cells, { cell = 23, h = 0, note = '' } = {}) => {
  const tall = Math.max(...cells.map(c => (c[1] ? c[1].split('_').length : 0)));
  const H = h || 10.6 + (tall ? U * (1.45 + (tall - 1) * 1.1) : 9);
  return `<div class="strip" style="height:${H}mm;width:${cells.length * cell}mm"><div class="lane"></div>${cells.map(([n, d, t], i) =>
    `<div class="cell" style="left:${i * cell}mm;width:${cell}mm"><i class="disc ${t || ''}">${n}</i>${d ? `<img src="img/c-${d}.png" style="width:${2.7 * U}mm">` : ''}</div>`).join('')}${note}</div>`;
};
const crop = (x, y, w, h, mm) => `<div class="crop" style="width:${mm}mm;height:${(mm * h / w).toFixed(1)}mm;background-size:${(mm * 2200 / w).toFixed(1)}mm auto;background-position:${(-x * mm / w).toFixed(1)}mm ${(-y * mm / w).toFixed(1)}mm"></div>`;
const pin = (n, x, y) => `<b class="pin" style="left:${x}%;top:${y}%">${n}</b>`;
const page = (cls, body) => ({ cls, body });

const pages = [
  page('cover', `<h1>Barky<br>Run</h1><p>Hướng dẫn chơi</p><p class="who">3 đến 8 người</p>`),

  page('', `<h2>Chuyện là thế này</h2>
    <p class="lead">Công viên hôm nay có đua chó. Năm con chạy một vòng, và chẳng con nào chịu nhường đường: tới sau thì leo luôn lên lưng con tới trước. Con nằm dưới mà chạy thì cõng theo cả chồng.</p>
    <p>Bạn không nuôi con nào trong số đó. Bạn ngồi xem và đoán. Đoán trúng thì được bánh, đoán trật thì mất bánh. Khi cuộc đua dừng lại, ai cầm nhiều bánh nhất là thắng.</p>
    <div class="line-up">${[['mochi', 'Mochi', 'áo đỏ'], ['bap', 'Bắp', 'áo vàng'], ['reu', 'Rêu', 'áo xanh lá'], ['song', 'Sóng', 'áo xanh dương'], ['man', 'Mận', 'áo tím']].map(([k, n, a]) => `<div><img src="img/c-${k}.png"><b>${n}</b><span>${a}</span></div>`).join('')}</div>
    <p>Không con nào khỏe hơn con nào. Bắp chân ngắn nhưng chạy vẫn nhanh như Mận.</p>
    <div class="rogues"><img src="img/c-than.png"><img src="img/c-bong.png"><p>Còn hai con này là <b>Than</b> và <b>Bông</b>. Chúng không đua. Chúng chạy ngược chiều cho vui, và thỉnh thoảng tha theo một con đang đua về phía sau. Trang 8 nói kỹ hơn.</p></div>
    <p>Mỗi người bắt đầu với 3 bánh, một tấm đặt đường và năm phiếu dự đoán.</p>`),

  page('board', `<div class="photo"><img src="img/san.jpg">${pin(1, 50, 37.2)}${pin(2, 32.2, 51)}${pin(3, 58.5, 53)}${pin(4, 13, 77.5)}${pin(5, 27, 77)}${pin(6, 70.5, 90)}${pin(7, 80.6, 81)}</div>
    <h2>Trên sân có gì</h2>
    <ol class="key"><li><b>Vạch đích</b>, cũng là vạch xuất phát. Chó đua chạy theo chiều số tăng dần, từ ô 1 tới ô 16.</li>
    <li><b>Xô bóng.</b> Sáu quả: năm quả theo màu áo năm con chó, một quả xám cho Than và Bông.</li>
    <li><b>Bát.</b> Đổ bóng vào đây. Quả nào ra thì con đó chạy.</li>
    <li><b>Đồ ăn vặt và vũng bùn.</b> Đặt lên đường để đẩy chó tới hoặc kéo chó lùi.</li>
    <li><b>Vé chặng.</b> Số to trên thẻ là số bánh vé đó trả nếu bạn đoán trúng.</li>
    <li><b>Phiếu dự đoán</b> của bạn, mỗi con một phiếu.</li>
    <li><b>Hai xô úp phiếu.</b> Vàng cho con về nhất, xám cho con về bét.</li></ol>`),

  page('sky', `<h2>Xếp chỗ</h2>
    <p class="lead">Đầu ván, đường đua trống trơn. Đổ bóng cho từng con để biết nó đứng đâu.</p>
    <p>Chó đua ra số mấy thì đứng ở ô số đó, nên cả năm con luôn nằm trong ba ô đầu. Trùng ô thì con tới sau leo lên lưng con tới trước.</p>
    ${strip([[1, 'bap'], [2, 'song'], [3, 'man_reu_mochi']], { cell: 34 })}
    <p class="cap">Ván này Mận ra 3, Rêu ra 3, Mochi cũng 3. Ba con chồng lên nhau theo đúng thứ tự đó. Sau đó Sóng ra 2, Bắp ra 1.</p>
    <p>Than và Bông xuất phát ở đầu bên kia. Ra 1 thì đứng ô 16, ra 2 đứng ô 15, ra 3 đứng ô 14.</p>
    <div class="side">${strip([[14, null], [15, 'bong'], [16, 'than']], { cell: 24 })}<p class="cap">Bông ra 2. Than ra 1.</p></div>
    <p class="big">Ai đang dẫn đầu? Mochi. Cùng một ô thì con đứng trên cao được tính là đứng trước.</p>
    <p>Xếp xong, cho hết bóng vào lại xô. Game bốc thăm một người đi trước.</p>`),

  page('turn', `<h2>Tới lượt bạn</h2><p class="lead">Chọn một trong bốn việc dưới đây, làm xong là hết lượt. Không được bỏ lượt.</p>
    <div class="act">${crop(545, 1185, 920, 225, 58)}<div><h3>Lấy một vé chặng</h3><p>Bấm vào thẻ của con mà bạn nghĩ sẽ dẫn đầu <b>chặng này</b>. Mỗi con có bốn vé: 5, 3, 2 và 2. Ai lấy trước được vé to.</p></div></div>
    <div class="act flip">${crop(700, 670, 580, 235, 52)}<div><h3>Đổ bóng</h3><p>Cầm xô kéo tới bát. Một quả lăn ra, con chó cùng màu chạy 1, 2 hoặc 3 ô. Cuối chặng bạn được 1 bánh cho mỗi lần đổ.</p></div></div>
    <div class="act">${crop(90, 1190, 440, 235, 44)}<div><h3>Đặt đồ ăn vặt hoặc vũng bùn</h3><p>Kéo thả lên một ô đang sáng. Bạn chỉ có một tấm, nhưng lượt sau có thể dời đi chỗ khác hoặc đổi mặt. Xem trang 7.</p></div></div>
    <div class="act flip">${crop(1530, 1120, 570, 340, 48)}<div><h3>Úp phiếu dự đoán</h3><p>Đoán con về nhất hoặc về bét <b>cả cuộc đua</b>. Thả phiếu vào xô vàng hay xô xám. Đã thả là không lấy lại được. Người khác chỉ biết bạn có úp, không biết bạn úp con nào.</p></div></div>`),

  page('', `<h2>Chạy và cõng</h2>
    <p>Con nào chạy thì mang theo mọi con đang đứng trên nó. Những con ở dưới đứng yên. Tới ô đã có chó, cả nhóm leo lên trên cùng.</p>
    <p class="lead">Chơi tiếp ván ở trang 4 nhé.</p>
    <h3>Bóng xanh dương, số 1</h3>
    <div class="side">${strip([[1, 'bap'], [2, null], [3, 'man_reu_mochi_song']], { cell: 24 })}<p class="cap">Sóng rời ô 2, sang ô 3 và leo lên đầu Mochi. Mới một ô mà từ hạng tư lên hạng nhất.</p></div>
    <h3>Bóng xanh lá, số 2</h3>
    <div class="side">${strip([[3, 'man'], [4, null], [5, 'reu_mochi_song']], { cell: 24 })}<p class="cap">Rêu chạy hai ô, cõng theo Mochi và Sóng. Mận nằm dưới Rêu nên bị bỏ lại. Sóng vẫn dẫn đầu dù chẳng phải nhấc chân.</p></div>
    <p class="big">Vì vậy đừng chỉ nhìn con nào ở ô xa nhất. Nhìn xem ai đang ngồi trên lưng ai.</p>`),

  page('', `<h2>Đồ ăn vặt, vũng bùn</h2>
    <p>Có chó dừng đúng ô đặt tấm thì chủ tấm được <b>1 bánh ngay</b>, dù đó là mặt nào. Còn con chó thì bị xê đi một ô.</p>
    <p class="cap top">Trong hai hình dưới, Bắp đang ở ô 4 và ra số 2, nên dừng ở ô 6.</p>
    <h3>Đồ ăn vặt: thêm 1 ô, leo lên trên</h3>
    ${strip([[5, 'song'], [6, null, 'treat'], [7, 'man_bap']], { cell: 34 })}
    <p class="cap">Bắp ăn xong chạy thêm một ô, đứng lên lưng Mận.</p>
    <h3>Vũng bùn: lùi 1 ô, chui xuống dưới</h3>
    ${strip([[5, 'bap_song'], [6, null, 'mud'], [7, 'man']], { cell: 34 })}
    <p class="cap">Bắp trượt về ô 5 và chui xuống bụng Sóng. Lùi lại mà còn phải cõng thêm người.</p>
    <h3>Đặt được ở đâu?</h3>
    <p>Ô phải trống, không có chó và không có tấm nào khác. Không đặt ở ô 1. Không đặt sát cạnh tấm của người khác. Hết chặng, mọi tấm trả về cho chủ.</p>`),

  page('photo-top', `<div class="photo"><img src="img/nhom.jpg"></div><h2>Than và Bông</h2>
    <p>Bóng xám ra màu đen thì Than chạy, màu trắng thì Bông chạy. Chúng đi ngược chiều, từ ô 16 về ô 1, và cũng cõng theo mọi con trên lưng. Không ai cược vào hai con này được.</p>
    <p>Có hai lúc màu bóng không còn quan trọng:</p>
    <div class="side two">${strip([[11, 'bong'], [12, 'than']], { cell: 27 })}<p class="cap"><b>Con này đứng ngay trên con kia.</b> Bông đang ngồi trên lưng Than ở ô 12. Bóng ra đen, số 1. Than vướng Bông nên Bông chạy thay, về ô 11.</p></div>
    <div class="side two">${strip([[7, 'than_mochi'], [8, null], [9, null]], { cell: 21 })}<p class="cap"><b>Chỉ một con đang cõng chó đua.</b> Than ở ô 9, trên lưng có Mochi. Bóng ra trắng, số 2. Bông rảnh lưng nên đứng yên, còn Than chạy và tha Mochi về ô 7.</p></div>`),

  page('score', `<h2>Hết chặng, trả bánh</h2>
    <p>Xô có sáu quả. Ra <b>năm quả</b> là hết chặng, quả thứ sáu nằm lại trong xô.</p>
    <p>Ván của mình, sau Sóng và Rêu thì Than ra 1, Bắp ra 3, rồi Mận ra 3:</p>
    ${strip([[4, 'bap'], [5, 'reu_mochi_song'], [6, 'man']], { cell: 34 })}
    <p class="cap">Mận đang đứng bét, chạy một phát lên nhất. Sóng về nhì.</p>
    <div class="slips"><table><caption>Lan</caption><tr><td>Vé Mận 5<small>Mận về nhất</small></td><td>+5</td></tr><tr><td>Vé Sóng 5<small>Sóng về nhì</small></td><td>+1</td></tr><tr><td>Đổ bóng 1 lần</td><td>+1</td></tr><tr class="sum"><td>Cộng</td><td>+7</td></tr></table>
    <table><caption>Huy</caption><tr><td>Vé Sóng 3<small>Sóng về nhì</small></td><td>+1</td></tr><tr><td>Vé Rêu 5<small>Rêu hạng tư</small></td><td>−1</td></tr><tr><td>Đổ bóng 2 lần</td><td>+2</td></tr><tr class="sum"><td>Cộng</td><td>+2</td></tr></table></div>
    <p>Vé của con <b>nhất</b> trả đúng số in trên vé. Vé của con <b>nhì</b> luôn trả 1. Vé của các con còn lại mất 1. Hết bánh thì thôi, không ai bị nợ.</p>
    <p>Trả xong, vé về lại chỗ cũ, bóng vào lại xô. Chó đứng đâu vẫn ở đó. Người ngồi sau người vừa đổ quả thứ năm đi trước ở chặng mới.</p>`),

  page('finish', `<h2>Về đích</h2>
    <p class="lead">Có một con bước qua vạch là cuộc đua dừng ngay, khỏi đợi đủ năm quả.</p>
    <p>Tính bánh cho chặng đang dở như bình thường. Sau đó lật hai xô phiếu, lần lượt từ phiếu úp sớm nhất:</p>
    <div class="steps">${[8, 5, 3, 2, 1, 1].map((n, i) => `<i style="height:${7 + n * 2.4}mm"><b>${n}</b></i>`).join('')}</div>
    <p class="cap">Phiếu đúng đầu tiên được 8 bánh, phiếu đúng kế tiếp 5, rồi 3, 2. Từ phiếu đúng thứ năm trở đi được 1.</p>
    <p>Phiếu sai mất 1 bánh, và không chiếm chỗ của ai. Ví dụ xô vàng có bốn phiếu, theo thứ tự là Mochi, Sóng, Mochi, Mochi. Nếu Mochi về nhất thì bốn người đó lần lượt được 8, mất 1, được 5, được 3.</p>
    <h3>Than hoặc Bông cũng có thể kết thúc cuộc đua</h3>
    <p>Chúng chạy ngược qua vạch thì đua cũng dừng. Con chó đua nào đang bị cõng lúc đó xếp bét cả cuộc. Ai lỡ úp phiếu nhất cho nó thì chỉ biết cười.</p>
    <p class="big">Đếm bánh. Nhiều nhất là thắng, bằng nhau thì cùng thắng.</p><img class="foot" src="img/dich.jpg">`),

  page('', `<h2>Rủ bạn bè chơi</h2>
    <p class="url">barky-run.onrender.com</p>
    <p>Chọn <b>Online</b>, gõ tên, bấm <b>Tạo phòng mới</b> rồi gửi link mời cho mọi người. Vào thẳng trang rồi gõ mã phòng năm ký tự cũng được. Chưa đủ ba người thì thêm máy vào chơi cùng.</p>
    <p>Muốn chuyền tay nhau trên một máy thì chọn <b>Chung một máy</b>.</p>
    <p>Khi lâu không có ai chơi, trang web sẽ ngủ. Lần mở đầu tiên có thể phải đợi khoảng một phút.</p>
    <h3>Nếu có người bận hoặc rớt mạng</h3>
    <p>Chơi online, mỗi lượt có 90 giây. Quá giờ thì máy đi giúp lượt đó. Rớt mạng thì mở lại trang là về đúng chỗ của mình. Còn bấm <b>Rời phòng</b> thì máy sẽ ngồi thay tới hết ván.</p>
    <h3>Khi có từ sáu người trở lên</h3>
    <p>Có thêm việc thứ năm để chọn trong lượt: <b>kết đôi</b>. Bấm nút cạnh tên một người chưa có đôi, họ không từ chối được. Cuối chặng, mỗi người được cộng thêm một vé lời nhất của người kia, mà người kia không mất gì. Sang chặng mới thì ai về nhà nấy.</p>
    <h3>Nhìn cho rõ</h3>
    <p>Kéo chuột trên sân để xoay, cuộn để lại gần. Lỡ xoay lạc mất thì bấm <b>Đặt lại góc nhìn</b>. Trên điện thoại có sẵn nút bấm bên dưới sân.</p>`),

  page('last', `<h2>Những chỗ hay nhầm</h2>
    <dl><dt>Vé chặng và phiếu dự đoán khác nhau thế nào?</dt><dd>Vé chặng chỉ tính tới hết chặng này. Phiếu dự đoán tính tới hết cuộc đua.</dd>
    <dt>Một chặng lấy được mấy vé?</dt><dd>Bao nhiêu cũng được, mỗi lượt một vé, kể cả nhiều vé của cùng một con.</dd>
    <dt>Vũng bùn đẩy chó vào một tấm khác thì sao?</dt><dd>Không xảy ra, vì hai tấm không được nằm sát nhau.</dd>
    <dt>Than hay Bông giẫm phải tấm thì sao?</dt><dd>Chủ tấm vẫn được 1 bánh. Đồ ăn vặt cho nó đi thêm một ô theo chiều nó đang chạy, vũng bùn kéo nó ngược lại.</dd>
    <dt>Qua vạch rồi mà ô dừng lại có tấm?</dt><dd>Bỏ qua. Đua đã dừng từ lúc qua vạch.</dd>
    <dt>Có nên úp phiếu dự đoán thật sớm?</dt><dd>Úp sớm thì được nhiều bánh, nhưng dễ trật. Nếu có con tụt lại rất xa, phiếu về bét cho nó là chỗ bắt đầu khá ổn. Chỉ cần dè chừng Than và Bông.</dd>
    <dt>Mới chơi, chưa biết chọn gì?</dt><dd>Bật <b>Gợi ý xác suất</b> ở góc trên. Trên thẻ vé sẽ hiện khả năng dẫn đầu chặng của từng con.</dd></dl>
    <p class="credit">Mô hình 3D qua Poly Pizza. CC0: Quaternius, MiniPoly. CC BY 3.0, có đổi màu và tư thế: German Shepard (Quaternius), Stadium Seats (Zsky), Cat (J-Toastie), Dog, Bucket, Tent (Poly by Google), Dog Bowl (Ian MacGillivray).</p><img class="foot" src="img/khandai.jpg">`)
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
.disc.treat { background:#F2B134; } .disc.mud { background:#6B452D; color:#fff; } .cell img { position:absolute; bottom:4.5mm; left:50%; margin-left:-${(2.7 * U / 2).toFixed(1)}mm; }
.side { display:flex; align-items:flex-end; gap:8mm; margin:2mm 0 3mm 4mm; } .side .strip { flex:none; margin:0; } .side .cap { margin:0; }
.act { display:flex; gap:6mm; align-items:center; margin-bottom:5mm; } .act.flip { flex-direction:row-reverse; } .act h3 { margin:0 0 1mm; } .act p { margin:0; font-size:9.5pt; line-height:1.43; } .act > div:last-child { flex:1; }
.crop { background:url(img/san.jpg) no-repeat; flex:none; }
.photo-top .photo { margin-bottom:5mm; height:74mm; overflow:hidden; } .photo-top .photo img { margin-top:-4mm; } .two { margin-top:3.5mm; } .photo-top h2 { margin-bottom:3mm; }
.slips { display:flex; gap:9mm; margin:3mm 0 4mm; } table { border-collapse:collapse; flex:1; font-size:9.5pt; } caption { text-align:left; font:700 11pt "Segoe UI"; padding-bottom:1mm; } td { padding:1mm 0; border-top:.25mm solid #2B2A33; vertical-align:top; line-height:1.3; } td:last-child { text-align:right; font:700 10pt "Segoe UI"; } small { display:block; font-size:8pt; font-style:italic; } .sum td { border-top-width:.7mm; font:700 10pt "Segoe UI"; }
.steps { display:flex; align-items:flex-end; margin:3mm 0 2.5mm; } .steps i { flex:1; background:#F2B134; border-right:.6mm solid #fff; text-align:center; font-style:normal; } .steps b { font:900 14pt/8mm "Segoe UI Black"; }
.url { font:900 17pt "Segoe UI Black","Segoe UI"; color:#C93B20; margin-bottom:3mm; }
dt { font:700 10.5pt/1.35 "Segoe UI"; margin-top:3mm; } dd { margin:0; } .credit { margin-top:4mm; font-size:7.5pt; line-height:1.4; }
.foot { position:absolute; left:0; bottom:0; width:148mm; } .finish .foot { height:56mm; object-fit:cover; object-position:50% 62%; } .last .foot { height:41mm; object-fit:cover; object-position:50% 60%; }
.finish .no, .last .no { background:#fff; padding:.3mm 1.6mm; margin-left:-1.6mm; }
.finish .steps { margin-top:2mm; } .last dt { margin-top:2.4mm; } .last h2 { margin-bottom:2mm; }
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
