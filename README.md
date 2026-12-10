# Ôn thi Writing ENW493c

Web app ôn và luyện thi môn Writing ENW493c, xây dựng từ tài liệu *“ENW493c Tổng hợp ôn thi Writing.docx”*. Giao diện và hướng dẫn bằng tiếng Việt, nội dung học bằng tiếng Anh kèm nghĩa tiếng Việt.

App chỉ gồm HTML, CSS và JavaScript thuần, không cần cài đặt, không cần máy chủ.

---

## 1. Cách mở app

**Cách 1: mở trên máy**

1. Mở thư mục `webOnENW493c`.
2. Nhấp đúp file `index.html` để mở bằng Chrome, Edge hoặc Firefox.

App chạy được khi không có mạng. Lúc không có mạng, chữ hiển thị bằng font mặc định của máy thay cho font Be Vietnam Pro và Literata.

**Cách 2: mở trang trên GitHub Pages**

Vào **https://hungbb-1808.github.io/practiceENW493c/**. Ai có link đều mở được, không cần đăng nhập. Mỗi lần có code mới đẩy lên nhánh `main`, trang tự cập nhật sau khoảng 1 phút.

Muốn dùng AI trên trang này thì nhập API key cá nhân trong Cài đặt (xem mục 6).

**Cách 3: mở trang đã xuất bản trên claude.ai**

Trang có tên “Ôn thi Writing ENW493c”. Trang đang để riêng tư. Muốn chia sẻ cho bạn bè thì bấm **Share** trên trang đó.

> Tiến độ học được lưu riêng trong từng trình duyệt và từng địa chỉ. Học trên máy, trên GitHub Pages và trên claude.ai là ba bộ tiến độ khác nhau. Muốn chuyển tiến độ thì dùng nút **Xuất / Nhập tiến độ** (xem mục 4).

---

## 2. Các mục trong app

Menu bên trái chia 3 nhóm **Học · Luyện · Theo dõi**. Trên điện thoại, thanh dưới cùng có **Trang chủ · Học · Viết · Từ vựng · Thêm** (nút **Thêm** mở toàn bộ menu). Các mục gồm:

| Mục | Dùng để làm gì |
|---|---|
| **Trang chủ** | Thẻ **Viết tiếp** (bài đang viết dở) hoặc đề gợi ý nên viết, số thẻ từ đến hạn, số từ đã nhớ, số đề đã luyện, điểm trung bình, chuỗi ngày học, dạng bài còn yếu. Có lộ trình 30–45 phút mỗi ngày và nút xuất tiến độ. |
| **Template** | Học 7 mẫu bài (B1, B1b, B2–B6) và mẫu câu nâng cao G5. |
| **Nhận diện đề** | Luyện đọc đề: gạch chân câu lệnh, chọn dạng bài, chọn có cần nêu ý kiến không. |
| **Tìm ý** | Lập dàn ý theo 12 khía cạnh và khung PEER. |
| **Từ vựng** | Ôn thẻ từ theo hộp Leitner, xem danh sách, quản lý “Từ của tôi”. |
| **Ngữ pháp & Paraphrase** | Làm bài tập ngữ pháp, kiểm tra câu paraphrase, dò lỗi câu tự viết. |
| **Luyện viết** | Phòng viết 4 ô theo khung đoạn, chip từ nối PEER, đồng hồ 60 phút 3 bước, dàn ý nhanh, soát lỗi, chấm bài và so sánh với bài mẫu. |
| **Lịch sử** | Xem bài đã nộp, biểu đồ điểm, lỗi hay mắc. |
| **Tài liệu gốc** | Đọc lại Phần A, D, E, I của tài liệu. |
| **Cài đặt** | Sáng/tối, AI, thang điểm giáo viên, sao lưu dữ liệu. |

**Mẹo dùng ở mọi trang:**

- **Bấm vào bất kỳ chữ tiếng Anh nào** để xem nghĩa, nghe phát âm và thêm vào “Từ của tôi”. Có thể bôi đen một cụm rồi nhấn **Alt + L** để tra.
- Nút **VI** cạnh câu tiếng Anh để hiện bản dịch. Nút **Giải thích** cho biết vai trò của câu và ngữ pháp trong câu.
- Phím **Esc** đóng hộp thoại hoặc khung tra từ.

---

## 3. Hướng dẫn từng mục

### 3.1. Template

1. Chọn dạng bài ở hàng nút trên cùng.
2. Đọc phần “Khi nào dùng” và “Dấu hiệu trong đề”.
3. Trong bài mẫu có hai loại tô màu:
   - Chỗ **[tô vàng]** là chỗ cần thay. Bấm vào để xem “điền gì” và ví dụ.
   - **Nền tím** là câu khóa cuối thân bài.
   - Nhãn P, E, Ex, R cho biết câu thuộc bước nào của PEER.
4. Các nút ở đầu bài mẫu:
   - **Bản 450–500 từ / Bản rút gọn 350–400**: đổi độ dài mẫu.
   - **Dịch từng câu / Hiện tất cả bản dịch / Song ngữ 2 cột**: chọn cách xem bản dịch.
   - **Nghe**: đọc to template.
5. Bấm **Mini-quiz** để làm 5 câu hỏi kiểm tra về dạng bài đó.
6. Cuối trang có bảng “Thay gì vào mẫu” và danh sách đề đã ra dùng mẫu này, kèm nút xem bài mẫu.

### 3.2. Nhận diện đề

1. Chọn một trong 10 đề Q1–Q10, hoặc bấm **+ Dán đề mới** để dán đề của bạn.
2. Bấm vào các chữ thuộc **câu lệnh** để gạch chân.
3. Chọn dạng bài, chọn có cần nêu ý kiến không và chọn số từ.
4. Bấm **Chấm**. App giải thích từng ý theo bảng A1 và A2.

Với đề tự dán, đáp án do app tự đoán theo bảng A1, nên bạn cần tự kiểm tra lại.

### 3.3. Tìm ý

1. Chọn đề. Các khía cạnh có **viền xanh** là khía cạnh app gợi ý cho đề đó. Bấm vào một khía cạnh để xem ý mẫu.
2. Với mỗi luận điểm (2 luận điểm cho mỗi body):
   - Chọn khía cạnh và chiều tích cực hoặc tiêu cực.
   - Điền đủ Main idea, Explanation, Example, Result.
3. Bấm **Xem gợi ý** cạnh từng ô để chèn câu mẫu từ tài liệu.
4. Bấm **Kiểm tra dàn ý**. App cảnh báo khi:
   - thiếu bước PEER;
   - Result lặp lại Main idea;
   - hai ý trùng khía cạnh.

Dàn ý được lưu lại. Ở mục Luyện viết có nút chèn dàn ý này vào bài.

### 3.4. Từ vựng

**Ôn tập**

1. Chọn một hoặc nhiều bộ thẻ, ví dụ: 100 cụm từ, từ nối, 50 từ đồng nghĩa, kho nguyên nhân, kho giải pháp…
2. Chọn cách ôn:
   - **Thẻ EN → VI**: lật thẻ rồi tự đánh giá.
   - **VI → gõ EN**: nhìn nghĩa, gõ cụm tiếng Anh.
   - **Điền vào câu ví dụ**: điền cụm còn thiếu trong câu.
   - **Trắc nghiệm**: chọn nghĩa đúng trong 4 đáp án.
3. Phím tắt: **Space** lật thẻ, **1** là chưa nhớ, **2** là nhớ rồi, **Enter** để kiểm tra hoặc sang thẻ tiếp theo.

**Hộp Leitner:** nhớ thì thẻ lên hộp trên, quên thì về hộp 1. Thời gian chờ trước lần ôn lại:

| Hộp | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Ôn lại sau | 1 ngày | 2 ngày | 4 ngày | 7 ngày | 14 ngày |

**Danh sách:** tìm từ theo tiếng Anh hoặc tiếng Việt. Nút **＋** thêm từ vào “Từ của tôi”.

**Từ của tôi**

- Thêm từng từ: từ, nghĩa, loại từ, phiên âm, ví dụ, nhóm chủ đề, trạng thái *đang học* hoặc *sẽ học*.
- **Dán hàng loạt**: mỗi dòng một từ theo dạng `từ | nghĩa` (có thể thêm `| ví dụ`). App cho xem trước và sửa trước khi lưu.
- Nếu đã bật AI: nút **✨ AI gợi ý** điền nghĩa, loại từ, phiên âm, ví dụ. AI chỉ điền vào ô để bạn sửa, chưa lưu gì cho tới khi bạn bấm Lưu.
- Chỉ những từ ở trạng thái *đang học* mới xuất hiện khi ôn.

### 3.5. Ngữ pháp & Paraphrase

- **Sửa câu sai, Điền chỗ trống, Xây câu, Chủ động → bị động:** mỗi lượt 8 câu. Có thể lọc theo chủ đề (modal, to V / V-ing, because / because of…). Mỗi đáp án có giải thích tiếng Việt.
- **Paraphrase:** chọn câu gốc (từ Phần D hoặc đề Q1–Q10) hoặc nhập câu của bạn, viết lại rồi bấm **Kiểm tra theo quy tắc**. App kiểm tra:
  - không chép liên tiếp quá 50% câu gốc;
  - có đổi cấu trúc hoặc dùng từ đồng nghĩa;
  - giữ đúng lượng từ, modal, phủ định;
  - lỗi ngữ pháp cơ bản.

  Nút **Gợi ý cách viết** đưa ra hướng viết lại theo 4 cách và 10 cấu trúc của Phần D. Sau khi kiểm tra có thể xem câu mẫu trong tài liệu.
- **Dò lỗi câu của tôi:** dán đoạn văn của bạn để app gạch các lỗi hay gặp ở Phần E. Mục này chạy hoàn toàn trên máy.

### 3.6. Luyện viết (Phòng viết bài)

1. Bấm **Đổi đề** để chọn một trong 10 đề Q1–Q10 hoặc đề bạn đã dán. Mỗi thẻ đề cho biết dạng bài, số từ, đã viết mấy lần và điểm cao nhất. Có nút **Dán đề mới** và **Đề ngẫu nhiên**.
2. Nếu app nhận sai dạng bài, mở **Dịch đề · đổi dạng bài** dưới đề để chọn lại.
3. Hàng thiết lập:
   - **Cả bài** hoặc **Một đoạn** (Mở bài, Body 1, Body 2, Kết bài);
   - **4 ô** (mỗi đoạn một ô, mặc định) hoặc **1 ô** (cả bài trong một ô, các đoạn cách nhau một dòng trống);
   - mục tiêu **350–400** hoặc **450–500** từ;
   - **Trợ giúp**: Chỉ có đề · Khung template (hiện khung của đúng đoạn đó ngay trên ô viết) · Gợi ý từng đoạn · Bài mẫu (chỉ mở sau khi nộp).
4. **Dàn ý nhanh** (5 phút đầu): ghi 2 ý cho mỗi body. Ý được lưu chung với mục Tìm ý. Nút **Chèn dàn ý vào bài** đưa ý vào Body 1 và Body 2, kèm từ nối mở luận điểm.
5. Bấm **Bắt đầu** ở đồng hồ 60 phút. Thanh tiến độ chia 3 bước theo Phần A3 (đọc đề 5′ · viết theo template 45′ · kiểm lỗi 10′), app nhắc khi chuyển bước.
6. Viết vào từng ô. Mỗi ô có:
   - nhãn số từ của đoạn, đổi màu xanh / vàng / đỏ theo khung chuẩn;
   - các chip từ nối PEER lấy từ template của dạng bài (Body 1 dùng bộ A: *The first reason is that… / The reasoning is simple: / This can be seen when… / The outcome is that…*; Body 2 dùng bộ B: *To start with, / This matters because… / One illustration is that… / Because of this,*). Bấm chip để chèn vào chỗ con trỏ;
   - nút **＋ Khung đoạn** chèn nguyên khung câu của đoạn đó;
   - với Body 1 và Body 2: ô đếm P · E · Ex · R, xanh khi đủ 2 mỗi loại.
7. Bảng theo dõi (bên phải trên máy tính, phía dưới trên điện thoại) cho biết số từ tổng và từng đoạn, khung PEER, các [chỗ trống] còn quên thay. Nút **Soát lỗi** liệt kê lỗi hay gặp ở Phần E và câu quá dài; bấm vào lỗi để bôi đen đúng chỗ trong bài.
8. Bấm **Nộp & chấm checklist** (hoặc **Ctrl + Enter**). Kết quả có điểm %, so với lần nộp trước và 3 mục nên sửa trước. Sau đó có thể:
   - **So sánh với bài mẫu**: đặt từng đoạn của bạn cạnh đoạn mẫu trong tài liệu;
   - **Chấm bằng Claude** (nếu đã bật AI);
   - **Viết lại bản mới**: xóa bản nháp để viết lại; bài đã nộp vẫn còn trong Lịch sử.

Khác:

- **⛶ Tập trung** ẩn menu để chỉ còn đề và ô viết.
- Trên điện thoại có thanh nhỏ ở dưới cùng: đồng hồ (chạm để bắt đầu / tạm dừng), số từ, PEER và nút **Nộp**.
- Bài nháp tự lưu sau mỗi lần gõ (Ctrl + S để lưu ngay). Đóng trình duyệt mở lại vẫn còn.

**Khung số từ từng đoạn (Phần A3):**

| Đoạn | Bản 450–500 | Bản 350–400 |
|---|---|---|
| Mở bài | 45–70 | 45–60 |
| Body 1 | 160–170 | 120–135 |
| Body 2 | 180–190 | 130–145 |
| Kết bài | 45–70 | 45–55 |

### 3.7. Lịch sử

- Biểu đồ điểm checklist và điểm AI (4 tiêu chí) theo thời gian.
- Tỉ lệ đạt từng mục checklist, giúp thấy ngay mục nào còn yếu.
- **Lỗi hay mắc**: bấm **Luyện lại** để mở đúng bài tập cho lỗi đó.
- Danh sách bài đã nộp: xem lại, sao chép, viết lại đề đó hoặc xóa.

---

## 4. Dữ liệu và sao lưu

Mọi tiến độ được lưu trong bộ nhớ của trình duyệt (localStorage): thẻ đã ôn, từ của tôi, bài viết, điểm, dàn ý, cài đặt.

- **Xuất tiến độ:** vào *Cài đặt → Xuất tiến độ (.json)*. Nếu trình duyệt không cho tải file thì bấm **Sao chép JSON** rồi dán vào một file văn bản. Mặc định file xuất **không** chứa API key.
- **Nhập tiến độ:** vào *Cài đặt → Nhập từ file…* hoặc *Dán JSON để nhập*. Dữ liệu hiện tại sẽ bị thay bằng dữ liệu trong file.
- **Xóa toàn bộ dữ liệu:** vào *Cài đặt → Xóa toàn bộ dữ liệu*. Thao tác này không hoàn tác được, nên xuất file trước.

Xóa lịch sử hoặc dữ liệu duyệt web của trình duyệt cũng làm mất tiến độ. Hãy xuất file sao lưu thường xuyên.

---

## 5. Chấm bài

### Lớp 1: checklist (luôn có, chạy offline)

Bài được chấm trên thang 100 điểm theo quy tắc của tài liệu:

| Mục | Điểm |
|---|---|
| Số từ đúng yêu cầu | 8 |
| Đủ 4 đoạn | 8 |
| Độ dài từng đoạn đúng khung | 8 |
| Mở bài paraphrase đề, không chép quá 50% | 8 |
| Có thesis đúng dạng bài | 6 |
| Body 1: 2 luận điểm, đủ PEER | 12 |
| Body 2: 2 luận điểm, đủ PEER | 12 |
| Nêu ý kiến ở Body 2 và Kết bài (với dạng bắt buộc ý kiến) | 6 |
| Đúng cấu trúc dạng bài (ví dụ Body 1 nguyên nhân, Body 2 giải pháp) | 8 |
| Kết bài tóm tắt, không thêm ý mới | 6 |
| Các luận điểm không trùng khía cạnh | 6 |
| Lỗi cơ bản (chủ ngữ – động từ, modal, mạo từ, từ thân mật, câu dài, lặp từ) | 6 |
| Không còn [chỗ trống] của template | 2 |
| Dùng cụm từ trong ngân hàng của tài liệu | 4 |

**Lưu ý:** lớp 1 chấm bằng quy tắc, nhận PEER chủ yếu qua **từ nối** của tài liệu (The first reason is that…, The reasoning is simple:, This can be seen when…, The outcome is that…; vẫn nhận các từ nối quen thuộc như Firstly, This is because, For example, As a result). Bài viết tự nhiên, ít từ nối có thể bị chấm thấp hơn thực tế. 10 bài mẫu trong tài liệu đạt 93–100%. Hãy dùng kết quả này để rà soát, không coi là điểm thật.

### Lớp 2: chấm bằng Claude (tùy chọn)

Nút **✨ Chấm bằng Claude** chỉ hiện khi đã bật AI (xem mục 6). Kết quả gồm:

- điểm 0–9 cho 4 tiêu chí: Task Response, Coherence & Cohesion, Lexical Resource, Grammar, kèm lý do;
- điểm quy đổi sang thang của môn;
- 3 điểm mạnh và 5 lỗi quan trọng (câu gốc, câu sửa, giải thích);
- gợi ý nâng cấp từ vựng;
- một đoạn được viết lại ở mức cao hơn;
- việc nên luyện tiếp.

**Điểm AI chỉ là ước lượng, không phải điểm chính thức.**

**Thang điểm giáo viên:** vào *Cài đặt → Thang điểm của giáo viên* để nhập thang tối đa (mặc định 10), trọng số từng tiêu chí và ghi chú tiêu chí riêng. AI sẽ tham khảo ghi chú này khi chấm.

---

## 6. Bật AI (tùy chọn)

Không bật AI thì app vẫn dùng đủ mọi chức năng, trừ: chấm bằng Claude, dịch câu chưa có bản dịch sẵn, giải thích sâu, AI gợi ý từ, nút **💬 Hỏi đáp**.

**Trên trang claude.ai**

Chọn *Cài đặt → AI → Tự động* hoặc *Claude của trang*. Cách này không cần API key. Lần đầu dùng, claude.ai sẽ hỏi bạn có cho phép trang dùng Claude hay không.

**Trên máy (mở file `index.html`) hoặc trên GitHub Pages**

1. Tạo API key trong Anthropic Console. Nên tạo key riêng cho app và đặt giới hạn chi tiêu.
2. Vào *Cài đặt → API key cá nhân*, dán key, chọn mô hình, bấm **Lưu key**.
3. Bấm **Kiểm tra key**. Nút này chỉ gửi một câu chào ngắn.

> **Bảo mật:** key được lưu dạng chữ thường trong trình duyệt của máy này. Không nhập key trên máy dùng chung, và xóa key khi không dùng nữa.
>
> **Chi phí:** mỗi lần gọi AI được tính tiền vào tài khoản Anthropic của bạn. Chấm một bài 450–500 từ tốn nhiều token nhất; dịch một câu rất ít. Mô hình Opus chấm kỹ nhất nhưng đắt nhất, Haiku rẻ nhất.
>
> API key chỉ dùng được khi mở file trên máy hoặc trên GitHub Pages. Trang trên claude.ai chặn kết nối ra ngoài, nên ở đó hãy dùng “Claude của trang”.

**Quyền riêng tư**

Bài viết của bạn **chỉ được gửi đi khi bạn bấm một nút AI**. Cụ thể:

| Nút | Gửi đi những gì |
|---|---|
| Chấm bằng Claude | Đề và bài viết |
| VI trên một câu chưa có bản dịch | Chỉ câu đó |
| Dịch từng câu (AI) | Chỉ câu bạn bấm VI |
| Hỏi đáp | Chỉ nội dung bạn gõ |
| AI gợi ý từ | Chỉ các từ bạn nhập |

Lớp chấm checklist, từ điển, bản dịch có sẵn và bộ dò lỗi đều chạy hoàn toàn trên máy.

---

## 7. Lộ trình gợi ý mỗi ngày (30–45 phút)

1. **10 phút:** ôn thẻ từ đến hạn (*Từ vựng → Ôn tập*).
2. **10 phút:** ngữ pháp hoặc paraphrase.
3. **20 phút:** viết một đoạn thân bài theo PEER và chấm checklist. Khi có đủ 60 phút thì viết cả bài.

Trước ngày thi: luyện nhận diện cả 10 đề, viết lại ít nhất một bài cho mỗi dạng, rồi xem mục **Lỗi hay mắc** để luyện lại.

---

## 8. Nội dung bổ sung cần đối chiếu

Những phần dưới đây tài liệu gốc chưa có, app tự thêm. Trong app chúng có nhãn **“bản dịch bổ sung”**, **“bổ sung”** hoặc **“câu bổ sung”**. Nên nhờ giáo viên xem lại:

- bản dịch tiếng Việt của 106 câu template (7 mẫu, cả câu khóa bản rút gọn) và 48 câu mẫu nâng cao G5, dịch lại theo tài liệu mới;
- nghĩa tiếng Việt của 30 cụm thay thế (D4) và các từ nối (F2);
- khoảng 1.480 nghĩa từ đơn dùng khi bấm tra từ;
- khoảng 35 câu bài tập ngữ pháp soạn thêm và lời giải thích tiếng Việt cho các bài tập.

Template, bài mẫu Q1–Q10, dàn ý, từ vựng và bảng biểu được giữ nguyên theo tài liệu.

---

## 9. Cập nhật dữ liệu khi sửa tài liệu

Cần cài Python 3. Chạy trong thư mục `webOnENW493c`:

```powershell
python -I -X utf8 tools/docx2txt.py "..\ENW493c Tổng hợp ôn thi Writing.docx" tools/source.txt
```

```powershell
python -I -X utf8 tools/parse.py tools/source.txt tools/out/source_data.json
```

```powershell
python -I -X utf8 tools/build_data.py
```

Lệnh cuối tạo lại file `js/data.js`. Nếu cấu trúc tài liệu thay đổi nhiều (đổi tên mục, đổi bảng), có thể phải chỉnh lại `tools/parse.py`.

---

## 10. Cấu trúc thư mục

```
webOnENW493c/
├─ index.html            Trang chính
├─ css/style.css         Giao diện (sáng/tối, điện thoại)
├─ js/
│  ├─ data.js            Dữ liệu tạo từ tài liệu (không sửa tay)
│  ├─ core.js            Tiện ích chung, lưu trữ, tra từ, điều hướng
│  ├─ ai.js              Kết nối Claude (Claude của trang / API key)
│  ├─ home.js            Trang chủ
│  ├─ templates.js       Template và xem bài mẫu
│  ├─ vocab.js           Từ vựng, Leitner, Từ của tôi
│  ├─ identify.js        Nhận diện đề
│  ├─ ideas.js           Tìm ý theo 12 khía cạnh
│  ├─ grammar.js         Ngữ pháp, paraphrase, dò lỗi
│  ├─ grader.js          Chấm checklist và chấm AI
│  ├─ write.js           Luyện viết
│  ├─ history.js         Lịch sử và biểu đồ
│  ├─ settings.js        Cài đặt
│  └─ app.js             Tài liệu gốc, Hỏi đáp, khởi động app
└─ tools/                Script tạo dữ liệu từ file .docx
   ├─ docx2txt.py, parse.py, build_data.py
   ├─ translations_tpl.json   Bản dịch bổ sung của template
   ├─ glossary.txt            Nghĩa từ đơn bổ sung
   └─ drills.json             Bài tập ngữ pháp và paraphrase
```

---

## 11. Gặp sự cố

| Hiện tượng | Cách xử lý |
|---|---|
| Không thấy nút AI | Vào Cài đặt, kiểm tra mục AI đang không ở chế độ “Tắt AI”. Trên máy thì cần nhập API key. |
| Báo “API key không hợp lệ (401)” | Kiểm tra lại key trong Anthropic Console, dán lại rồi bấm Kiểm tra key. |
| Không tải được file tiến độ | Dùng nút **Sao chép JSON** trong Cài đặt. |
| Mất tiến độ sau khi xóa dữ liệu trình duyệt | Nhập lại từ file đã xuất. |
| Số từ từng đoạn bị gộp sai | Đảm bảo các đoạn cách nhau một dòng trống và bài có đúng 4 đoạn. |
| Chữ hiển thị font khác | Máy đang không có mạng nên không tải được font. App vẫn dùng bình thường. |
