# Barky Run – đặc tả

Game đua chó xếp chồng + cá cược, 3–8 người (người chung máy hoặc AI). HTML/CSS/JS thuần, không thư viện,
không tải tài nguyên ngoài, chạy được bằng cách mở `index.html` (file://) nên dùng script thường, không ES module.
Tên, nhân vật, hình, bố cục, lời văn đều là bản gốc. Không nhắc tên hay chép hình/lời của board game khác. Chữ hiển thị: tiếng Việt.

## 1. Thành phần

- Đường đua: 24 ô (`Barky.TRACK`), vòng kín hình khúc xương trong công viên. Vạch xuất phát/đích nằm giữa ô 24 và ô 1.
- Ô sự kiện: 5, 9, 13, 17, 21 (`Barky.EVENT_SPACES`). Bộ sự kiện: `Barky.EVENTS`.
- 5 chó đua: `mochi` Mochi #E4572E, `bap` Bắp #F2B134, `reu` Rêu #4C9F70, `song` Sóng #3A86C8, `man` Mận #8E5BA6. Chạy 1→24.
- 2 cún quậy: `than` Than (đen #2F2B2B), `bong` Bông (trắng #F7F3EA). Chạy ngược 24→1, không xếp hạng.
- Hộp bóng: 6 quả. 5 quả màu ứng với 5 chó đua (mặt 1–3) và 1 quả xám (6 mặt: than 1–3, bong 1–3).
- Vé chặng: mỗi chó đua 4 vé, giá trị 5,3,2,2 (lấy từ cao xuống).
- Vé bóng: 5 vé mỗi chặng, mỗi vé 1 bánh.
- Mỗi người: 3 bánh ban đầu (tiền = "bánh"), 1 tấm đặt đường (hai mặt), 5 phiếu dự đoán (mỗi chó đua một phiếu).
- Tấm đặt đường: `treat` "Đồ ăn vặt" (+1) / `mud` "Vũng bùn" (−1).

## 2. Chuẩn bị

Đường đua trống. Tung mỗi chó đua 1–3, theo thứ tự ngẫu nhiên, đặt vào ô đó; trùng ô thì chồng lên trên.
Mỗi cún quậy tung 1–3: đặt ở ô 25−n (24, 23, 22); trùng thì chồng lên.
Các lần tung này không tính vào chặng 1: bỏ đủ 6 quả lại vào xô, rồi bốc thăm người đi trước (nguồn luật ghi khác nhau về người đi trước).
`state.setup = [{dog,value,space}]` ghi thứ tự để giao diện diễn lại.

## 3. Lượt chơi – bắt buộc chọn đúng một

1. `ticket`: lấy vé chặng cao nhất còn lại của một chó đua.
2. `tile`: đặt (hoặc dời/lật) tấm của mình. Ô phải trống chó, không phải ô 1, không phải ô sự kiện, không có tấm khác, không kề tấm của người khác
   (ô 1 vốn không đặt được). Tấm cũ của chính mình bỏ qua khi xét. Dời phải khác trạng thái hiện tại (khác ô hoặc khác mặt).
3. `roll`: lấy 1 vé bóng, rút ngẫu nhiên một quả chưa ra, tung, di chuyển.
4. `bet`: úp phiếu một chó đua vào chồng `winner` (nhất chung cuộc) hoặc `loser` (bét chung cuộc). Mỗi phiếu dùng một lần cả ván, không rút lại.
5. `partner` (chỉ ván 6–8 người): kết đôi với một người chưa có đôi, không được từ chối, tan khi hết chặng.

## 4. Di chuyển

- Chó di chuyển mang theo mọi con phía trên. Tới ô có chó: cả nhóm chồng LÊN TRÊN.
- Cún quậy đi ngược; cũng mang theo mọi con trên lưng; từ ô 1 lùi tiếp thành ô 24.
- Quả xám chọn con theo màu, trừ hai ngoại lệ (xét theo thứ tự):
  a. Một cún quậy nằm NGAY trên lưng con kia: di chuyển con ở trên.
  b. Chỉ đúng một cún quậy đang cõng chó đua (có ít nhất một chó đua ở phía trên nó): di chuyển con đó, bất kể màu.
- Dừng ở ô có tấm: chủ tấm nhận ngay 1 bánh. `treat`: nhóm đi thêm 1 ô theo hướng của con dẫn (con đang di chuyển), chồng LÊN TRÊN chó ở ô mới.
  `mud`: nhóm lùi 1 ô ngược hướng, chui xuống DƯỚI chó đang ở ô mới. Không kích hoạt tấm thứ hai.
- Vượt vạch: bất kỳ con nào qua vạch, xuôi hay ngược, thì cuộc đua dừng ngay (`state.finished`), không xét tấm ở ô dừng.
  `laps` chỉ dùng để xếp hạng: chó đua qua vạch xuôi +1, bị cún quậy cõng qua vạch ngược −1 (nên xếp bét). Tiến trình = lap*24 + ô.
- Thứ hạng: tiến trình lớn hơn đứng trước; bằng nhau thì con ở cao hơn trong chồng đứng trước. Bỏ qua cún quậy.

### Ô sự kiện

- Kích hoạt khi nhóm dừng ở ô sự kiện, kể cả do tấm đẩy vào. Rút ngẫu nhiên từ `EVENTS`, bỏ sự kiện vừa ra và sự kiện vô tác dụng.
- `self`: tác động lên con dẫn và các con nó cõng. `all`: tác động lên các con khác.
- Hiệu ứng không kích hoạt tấm hay sự kiện khác. Lùi do sự kiện dừng ở vạch xuất phát (chó đua: ô 1, cún quậy: ô 24). Tiến qua vạch thì cuộc đua dừng.
- `state.asleep`: con đang ngủ; lần bóng gọi kế tiếp chỉ thức dậy, vẫn tính là một lần đổ bóng.
- Events: `{type:'event',id,dog,space}`, `{type:'settle',track,asleep}` (vị trí cuối sau hiệu ứng), `{type:'wake',dog,asleep}`.

## 5. Tính điểm chặng (sau vé bóng thứ 5, hoặc khi có chó về đích)

- Mỗi vé chặng: chó nhất chặng = giá trị vé; chó nhì = +1; còn lại = −1.
- Kết đôi: cộng thêm một vé có lời nhất của đồng đội (`partnerTicket`); đồng đội vẫn giữ điểm vé đó.
- Mỗi vé bóng +1. Tổng từng người cộng một lần; số bánh không xuống dưới 0.
- Sau đó: trả vé, trả tấm về chủ, bỏ lại 6 quả vào hộp. Người kế tiếp người vừa tung đi đầu chặng sau.

## 6. Kết thúc

Tính điểm chặng, rồi chồng `winner` và `loser`: xét theo thứ tự đặt, phiếu đúng lần lượt nhận 8,5,3,2,1,1,1...; sai −1 (không dưới 0).
Nhiều bánh nhất thắng; bằng nhau thì cùng thắng.

## 7. API engine – `js/engine.js` → `window.Barky` (và `module.exports` khi ở Node)

Hàm thuần: không đụng DOM, state là JSON thuần (clone được bằng JSON), không dùng Math.random khi truyền rng.

```
Barky.RACERS = [{id,name,color}] ×5 ; Barky.ROGUES = [{id,name,color}] ×2 ; Barky.TRACK = 24
Barky.createGame({players:[{name,isAI}], rng}) -> state
state = {
  players:[{id:0..n-1, name, isAI, coins, tile:null|{space,side}, cards:[racerId...] (còn trong tay), tickets:[{dog,value}], rollTickets:0}],
  current: idx, leg: 1, turn: 1,
  track: { 1:[ids từ DƯỚI lên TRÊN], ..., 24:[...] },   // đủ 24 khoá
  laps: {mochi:0,...}  // chỉ chó đua
  dice: ['mochi','bap','reu','song','man','grey'] còn trong hộp,
  rolled: [{die,dog,value}]   // dog = con thật sự di chuyển; die = màu quả ; thêm face:'than'|'bong' nếu die=grey
  tickets: {mochi:[5,3,2,2],...}   // còn lại, đầu mảng là cao nhất
  bets: {winner:[{player,dog}], loser:[...]},
  phase: 'play'|'over', result: null | {ranking, winners:[playerId], ...}
}
Barky.legalActions(state) -> [{type:'roll'},{type:'ticket',dog},{type:'tile',space,side},{type:'bet',pile,dog}]
Barky.applyAction(state, action, rng) -> {state: stateMới, events}   // không sửa state cũ; action sai luật -> throw Error
Barky.ranking(state) -> [racerId...] nhất → bét
Barky.moveDog(state, dog, steps) -> {state, events}  // áp dụng luật di chuyển, tấm; dùng cho mô phỏng
Barky.resolveGrey(state, face) -> id cún quậy thật sự di chuyển
```

events theo đúng thứ tự xảy ra:
```
{type:'ticket',player,dog,value} {type:'tile',player,space,side} {type:'bet',player,pile,dog} {type:'partner',player,partner}
{type:'roll',player,die,face?,dog,value}
{type:'move',group:[ids dưới→trên],from,to,under:false}      // một chặng di chuyển (chính)
{type:'tileHit',space,side,owner}  rồi {type:'move',group,from,to,under}  // hiệu ứng tấm
{type:'legEnd',leg,ranking,scores:[{player,tickets:[{dog,value,delta}],rolls,total,coins}]}   // coins = sau khi cộng
{type:'raceEnd',by:'racer'|'rogue',ranking,winnerBets:[{player,dog,delta}],loserBets:[...],coins:[...],winners:[...]}
```
Khi ván kết thúc: có legEnd rồi raceEnd, phase='over', giữ nguyên track để hiển thị.

## 8. API AI – `js/ai.js` → `window.BarkyAI` (và module.exports; ở Node thì require('./engine.js'))

```
BarkyAI.legOdds(state, {samples=600, rng}) -> {dogId:{first,second,last}}   // mô phỏng phần còn lại của chặng, tổng first = 1
BarkyAI.raceOdds(state, {samples=200, rng}) -> {dogId:{win,lose}}           // mô phỏng tới khi về đích
BarkyAI.chooseAction(state, {rng}) -> action hợp lệ theo EV
```
Trong mô phỏng, rút bóng từ state.dice cho tới khi còn 1 quả thì hết chặng, bỏ lại đủ 6 quả.

## 9. Chơi online

- `npm start` chạy `server/index.js`: phục vụ trang game và WebSocket `/ws` trên cùng cổng (`PORT`, mặc định 5178). `/healthz` cho Render.
- Máy chủ giữ state thật, tự rút bóng và kiểm luật bằng `js/engine.js`. Trình duyệt chỉ gửi ý định và diễn lại events.
- Trình duyệt gửi: `create{name}`, `join{code,name}`, `resume{code,token,soft}`, `bots{n}`, `start`, `act{action,seq}`, `again`, `leave`, `ping`.
- Máy chủ gửi: `joined{code,token}`, `lobby`, `begin|sync|step{state,events?,you,seq,host,left}`, `presence{away,host}`, `bot{seat}`, `replaced`, `error{re,msg,gone}`.
- Phiếu dự đoán và phiếu còn trong tay của người khác bị che (`dog: null`) cho tới khi hết ván.
- Mỗi lượt 90 giây; rớt mạng thì 12 giây; hết giờ máy đi thay. Rời phòng thì máy giữ ghế tới hết ván.
- Phòng chỉ nằm trong bộ nhớ: máy chủ khởi động lại là mất. Phòng không còn ai kết nối sẽ xoá sau 10 phút.
- Trò chuyện: `chat{text}` lên, `chat{lines,all?}` xuống; tối đa 120 ký tự, cách nhau 1 giây, giữ 40 dòng. Trình độ máy: `level{easy|normal|hard}` (chủ phòng).

## 10. Tiện ích

- `players[i].earned`: bánh theo nguồn (`tickets, rolls, tiles, partner, bets, floor`), dùng cho bảng cuối ván. 3 + tổng = `coins`.
- `players[i].level`: trình độ máy, xem `BarkyAI.LEVELS`.
- Ván chung máy tự lưu vào `localStorage['barky-save']` sau mỗi lượt.
- `npm run simulate [số ván]`: cho máy tự đấu để đo độ dài ván, cân bằng chó, trình độ máy và sự kiện.
- Mức đồ họa (`QUALITY` trong `src/field3d.js`): `high`, `medium`, `low`; tự động hạ một mức khi dưới 42 hình/giây trong 2 giây. Lựa chọn lưu ở `localStorage['barky-look']`. Mức nhẹ tắt bóng đổ, vẽ ở 75% độ phân giải, giới hạn 30 hình/giây, khán giả bớt một nửa và ngồi yên.
