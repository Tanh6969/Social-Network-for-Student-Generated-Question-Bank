# Nhật ký thay đổi — 25/12/2026

Tổng hợp mọi thay đổi giao diện (FE) trong ngày. Backend giữ nguyên; mọi tính năng chỉ dùng API đã có trong Swagger.

**Trạng thái kiểm tra:** `npx tsc --noEmit` sạch · eslint sạch (chỉ còn cảnh báo cũ) · `npm test` 30 file / 190 test đều qua.
**Chưa kiểm tra trên trình duyệt** — cần test tay theo mục [Cần test lại](#cần-test-lại).

---

## 1. Giao diện chung (giống Facebook hơn)

### Trang đăng nhập — `src/features/auth/components/AuthPage.tsx`
- Bố cục kiểu Facebook: bên trái là tên **UniSocial** (chữ U viết hoa) cỡ lớn + cụm ảnh, bên phải là thẻ đăng nhập rộng 396px, ô nhập cao 52px, nút cao 48px.
- Cụm ảnh `HeroCollage` dùng 3 ảnh thật trong `public/auth/` (`study-library.jpg`, `study-cafe.jpg`, `friends.jpg`) kèm các bong bóng bình luận / thông báo / cảm xúc nổi lên — thay cho danh sách tính năng trông "kiểu AI".
- Đã bỏ link "Quên mật khẩu?".

### Màu, phông, cỡ chữ — `src/index.css`
- Xanh Facebook: `--fb-blue: #0866FF`, hover `#0759E6`, nền nhạt `#EBF3FF` (chế độ tối giữ `#2D88FF`).
- Phông chữ ưu tiên `Segoe UI` như Facebook trên Windows.
- Thang chữ: nội dung 15px (`--text-body`), chú thích 13px (`--text-meta`).

### Thanh điều hướng — `src/shared/components/Navbar.tsx`
- Logo là hình tròn chữ **U**, không còn tên thương hiệu bên cạnh.

### Bảng tin — `FeedView.tsx`, `PostContent.tsx` và các sidebar
- Bài viết hiển thị đúng **in đậm** `**…**`, *nghiêng* `*…*` và `code` thay vì hiện ký tự `**` thô. Đoạn rút gọn không còn bị cắt giữa cặp `**`. "Xem thêm" nằm cùng dòng, in đậm.
- Cỡ chữ theo Facebook: tên 15px đậm, thời gian 13px, nút tương tác 15px, icon 20px.
- Cột phải: đã thử bỏ thẻ nhưng không hợp dự án → **giữ dạng thẻ**, chỉ đổi cỡ chữ. Thứ tự: Minigame → Top cống hiến → Lời mời kết bạn.

### Thanh bên trái đồng bộ giữa các trang
- Ngân hàng đề (`ApiBankView.tsx`, `BankView.tsx`), Trò chơi (`MinigameView.tsx`), Đề xuất câu hỏi (`ProposeView.tsx`) nay cùng kiểu với Bạn bè: cao hết màn hình, rộng 320px (360px trên màn lớn), icon tròn 36px, mục đang chọn tô xanh.
- Bỏ icon ở tiêu đề "Đề xuất câu hỏi", căn tiêu đề thẳng hàng với các trang khác; bỏ mũi tên trong menu Trò chơi.

---

## 2. Phân quyền: giảng viên không còn /propose
- Ẩn tab, mục trong menu lưới, nút "Đề xuất câu hỏi" ở ô đăng bài và các nút đề xuất trong Ngân hàng đề khi vai trò là LECTURER.
- `src/app/routes.ts`: thêm `studentOnlyTabs: ['propose']` — giảng viên gõ thẳng URL cũng bị chặn.

---

## 3. Nhập nhanh nhiều câu hỏi — trang Đề xuất câu hỏi
- Nút **Nhập nhanh** mở `BulkImportModal.tsx`: dán cả danh sách câu hỏi, xem trước trực tiếp, bấm vào phương án để chọn đáp án, tuỳ chọn "AI tạo" và "Thay thế danh sách hiện tại".
- Bộ đọc `src/features/propose/bulkQuestionParser.ts` tự nhận 2 kiểu nhập:
  - **Mỗi câu một dòng** — các phần ngăn bằng Tab, `|`, `//` hoặc `;` (tự đoán ký tự ngăn): `Câu hỏi | A | B | C | D | Đáp án | Giải thích`.
  - **Theo khối** — câu hỏi, các dòng `A.` / `A)`…, `Đáp án: B`, `Giải thích: …`; phương án có thể nằm chung một dòng; giữ nguyên thụt lề của đoạn code; không phân biệt hoa thường.
- Câu chưa có đáp án vẫn được đọc, chỉ bị đánh dấu để người dùng bấm chọn.
- Swagger **không có API chatbot** để chuyển văn bản tự do sang đúng cú pháp. API AI duy nhất là `/questions/{id}/ai-refine*`, chỉ dùng được cho câu hỏi đã tồn tại.
- Test: `bulkQuestionParser.test.ts` (17 test, có mẫu JS khó trong `__fixtures__/jsAdvanced.txt`).

---

## 4. Sửa các lỗi từ đợt test bằng tài khoản giảng viên

| # | Vấn đề | Đã làm |
|---|---|---|
| 1 | Messenger: nhắn với một số người không được, bấm không hiện gì | **Đã tìm ra nguyên nhân trên server thật** (xem mục bên dưới): tài khoản có 2 hội thoại trùng với cùng một người, FE đoán sai người kia. Đã sửa. |
| 2 | Game 5 không rõ cơ chế | Viết lại trang Game 5 của giảng viên theo API mới, có thẻ giải thích cơ chế (xem mục 5) |
| 3 | Bấm thông báo báo lỗi câu hỏi không có gì | Loại `QUESTION_ERROR_REPORTED` mở thẳng Game 5 tại đúng câu hỏi bị báo lỗi (nội dung, đáp án, các phiếu báo lỗi) |
| 4 | Chat không phân biệt đoạn mới với đoạn cũ | Tin cách tin trước ≥ **30 phút** (hoặc sang ngày mới) thì mở đoạn mới, có mốc ngày giờ ở giữa như Messenger của Facebook |
| 5 | Tìm không dấu / đảo từ không ra | "Tien Thanh Nguyen", "nguyen tien thanh", "Tiến Thành", "Thành Tiến" đều ra Nguyễn Tiến Thành (với người đã có trên máy) |
| 6 | Swagger mới | Cập nhật và chuyển code sang API mới (mục 6) |
| 7 | Viết script test | Phần của Hiếu |

### Messenger — nguyên nhân và cách sửa
Kiểm tra trực tiếp bằng tài khoản `giangvientest01` (user_id 252), chỉ dùng API đọc:
- Server có **hội thoại DIRECT trùng nhau** với cùng một người: 805/806 (user 254), 807/808 (255), 809/810 (256). Một cuộc có tin nhắn, cuộc kia trống hoặc cũ.
- `GET /conversations` **không trả id người kia**, FE phải đoán theo tên. Đoán không ra thì FE coi như "chưa có hội thoại" và tự gọi `POST /conversations/direct` để dò. Ở chế độ dev, React StrictMode chạy effect 2 lần nên có 2 lần gọi song song → nhiều khả năng đây là nguồn tạo hội thoại trùng.
- Khi dò lỗi, code cũ còn **gán bừa** bạn bè vào hội thoại đầu tiên chưa rõ người kia → bấm vào người A lại mở hội thoại của người B.

Đã sửa (`AppContext.tsx`, `apiChat.ts`):
1. Lấy người kia chính xác qua `GET /conversations/{id}/members` (chỉ đọc, có cache) trước khi hiển thị.
2. Chưa xác định xong người kia của mọi hội thoại thì không dò/tạo hội thoại mới; không dò lại người đã dò.
3. Bỏ hai chỗ gán bừa người cho hội thoại.
4. `dedupeDirectConversations`: nhiều hội thoại với cùng một người thì chỉ hiện cuộc có tin gần nhất, và bấm vào người đó luôn mở cuộc này. Test: 2 test.

**Cần backend:** `POST /conversations/direct` nên trả lại hội thoại cũ thay vì tạo mới (kể cả khi gọi đồng thời), và nên dọn các hội thoại trùng sẵn có.

### Mốc giờ trong chat — `src/features/messenger/chatTimeDividers.ts`
- Áp dụng ở cả trang Messenger và khung chat nhỏ (`ChatDock.tsx`).
- Định dạng: `14:05` (hôm nay) · `Hôm qua 09:30` · `Th 3 20:10` (trong tuần) · `20:10, 12/11/2026` (cũ hơn).
- Hằng số `CHAT_GAP_MS` = 30 phút.
- Thời gian không kèm múi giờ được hiểu là UTC. Test: 7 test.

### Tìm kiếm không dấu — `src/shared/utils/searchText.ts`
- `matchesSearch(query, ...fields)`: bỏ dấu (kể cả đ → d), chữ thường, mọi từ phải xuất hiện nhưng không cần đúng thứ tự → "tien thanh", "Thành Tiến" đều khớp "Tiến Thành".
- Dùng ở: gợi ý trên thanh tìm kiếm, danh sách bạn bè, danh sách người trong Messenger, bộ lọc ở trang kết quả tìm kiếm (demo).
- Trang kết quả tìm kiếm khi dùng API thật (`ApiSearchResultsView.tsx`): ngoài kết quả server, bổ sung thêm những người đã có trên máy (bạn bè, người từng nhắn tin…) khớp theo cách trên, không trùng với kết quả server.
- Test: 13 test, gồm đúng 4 ví dụ trong ghi chú test.
- **Đã kiểm tra trên server thật** (`GET /search?query=…&type=USER`): "Tien Thanh Nguyen", "nguyen tien thanh", "Tiến Thành", "Thành Tiến" đều trả **Nguyễn Tiến Thành** ở vị trí đầu. Riêng một từ ngắn không dấu như "do" thì server trả 0 kết quả ("đỗ" thì có) — báo backend nếu cần.
- **Xếp hạng gợi ý trên thanh tìm kiếm** (`rankPeople` trong `searchText.ts`): gõ mỗi "thanh" thì server trả 14 người và xếp thầy Nguyễn Tiến Thành thứ 11, trong khi ô gợi ý chỉ hiện 5 người. Nay FE lấy 20 người rồi xếp lại, hiện tối đa 6:
  1. Khớp nhiều từ hơn lên trước ("tien thanh" → Tiến Thành đứng đầu).
  2. Cùng mức thì người quen lên trước: bạn bè (+3), đã nhắn tin (+2), giảng viên khi người tìm là sinh viên (+1).
  3. Gõ có dấu thì người đúng dấu lên trước ("thành" xếp Thành trên Thanh).
  4. Còn lại giữ thứ tự server.
  Trang "Tìm tất cả kết quả" vẫn theo thứ tự của server.

---

## 5. Game 5 — Thẩm định báo lỗi (giảng viên)

Files: `src/features/lecturer/components/games/LecturerGameHub.tsx`, `ErrorReviewPanel.tsx` (mới).

**Cơ chế** (hiển thị trong thẻ "Cơ chế hoạt động" đầu trang):
1. Sinh viên làm bài luyện tập, thấy câu sai thì báo lỗi.
2. Báo lỗi vào hàng chờ của giảng viên phụ trách.
3. Giảng viên xem câu hỏi, đáp án, giải thích và lý do báo lỗi.
4. **Xác nhận** → câu hỏi bị gỡ, tác giả bị trừ điểm, người báo được thưởng khi tổng kết học kỳ. **Bác bỏ** → câu hỏi giữ nguyên.

**Giao diện:**
- Trang Trò chơi của giảng viên có thanh trái giống các trang khác (6 trò chơi + Bảng xếp hạng; Game 5 gắn nhãn "Cần bạn").
- Tab Chờ xử lý / Đã xác nhận / Đã bác bỏ kèm số lượng; ô tìm kiếm; lọc theo lớp; "Xem thêm" để tải trang tiếp.
- Chi tiết câu hỏi: các phương án (tô đáp án đúng), giải thích, cờ "đã xác nhận sai", từng phiếu báo lỗi với nút **Xác nhận** (có hỏi lại) / **Bác bỏ** kèm ghi chú.
- Mở được bằng URL `/games?game=5&question=<id>`.

---

## 6. Cập nhật Swagger

Chạy `npm run update:api` → 168 path / 191 operation / 381 schema.

**Thay đổi phá vỡ đã xử lý:** `POST /questions/{id}/ratings/{ratingUserId}/review-error` bị xoá. Chuyển sang:

| API | Dùng ở |
|---|---|
| `GET /games/error-reports` | Danh sách câu bị báo lỗi theo trạng thái / lớp / từ khoá |
| `GET /games/error-reports/counts` | Số lượng mỗi tab |
| `GET /games/error-reports/{questionId}` | Chi tiết câu + các phiếu |
| `POST /games/error-reports/{questionId}/review` | Body `{ report_key, confirmed, notes }` |
| `GET /games/error-reports/mine` | Đã có trong `src/api/games.ts`, **chưa có giao diện** |

Test `tests/games.test.ts` đã viết lại cho các API trên.

---

## 7. Thông báo theo Swagger mới

Files: `src/features/notifications/notificationActions.ts` (mới), `NotificationItem.tsx` (mới), `Navbar.tsx`, `AppContext.tsx`, `src/api/notifications.ts`, `src/api/posts.ts`, `CommentList.tsx`.

### Bấm vào thông báo sẽ mở đâu

| Loại | Mở |
|---|---|
| `COMMENT_REPLY`, `NEW_COMMENT` | Bài viết chứa bình luận, **cuộn tới và tô sáng** đúng bình luận (`metadata.source`) |
| `FRIEND_ACCEPTED` | Trang cá nhân người vừa chấp nhận |
| `QUESTION_ERROR_REPORTED` | Game 5 tại câu bị báo lỗi |
| `GAME5_SEMESTER_RECAP`, `QUESTION_ERROR_PENALTY`, `MODERATION_NOTICE`, `REPORT_REVIEWED` | Hộp **chi tiết thông báo** |
| `LEADERBOARD_HONOR` | Trang Trò chơi |
| Các loại cũ | Giữ nguyên như trước |

### API mới dùng tới
- `GET /comments/{commentId}/context` — tìm bài viết chứa bình luận và lấy các bình luận liên quan; được gộp vào danh sách đã tải (`mergeCommentContext`) nên bình luận cũ nằm ngoài trang đầu vẫn hiện ra.
- `GET /notifications/{id}` — hộp chi tiết hiện ngay nội dung tóm tắt, rồi thay bằng bản đầy đủ; có danh sách câu hỏi được xác nhận kèm điểm (`metadata.confirmed_questions`) và nút "Mở trò chơi" với thông báo Game 5. Nếu tải lỗi thì vẫn giữ bản tóm tắt.

### Hiển thị
- Mỗi thông báo có ảnh đại diện người gửi + huy hiệu nhỏ theo loại (bình luận, trả lời, kết bạn, huy hiệu, báo lỗi, trừ điểm, kiểm duyệt…). Thông báo hệ thống không có người gửi thì hiện icon màu.
- `metadata.actor_count` > 1 → hiện "+N người khác".
- `metadata.withdrawn` → nội dung gạch ngang, nhãn "Đã thu hồi".
- Test: `notificationActions.test.ts` (8 test).

---

## 8. API mới trong Swagger chưa làm giao diện
- `GET /games/error-reports/mine` — trang "Báo lỗi của tôi" cho sinh viên.
- `GET /games/leaderboard/search` và tham số `anchor_user_id` — tìm / nhảy tới vị trí của mình trên bảng xếp hạng.
- `POST .../duplicate-matches/{matchId}/resolve` — xử lý câu hỏi trùng.
- `MyInteractionDto.can_report` / `report_description`.
- Các trường mới trong cài đặt thông báo đẩy.

---

## Cần test lại
1. Messenger với những người lúc trước không nhắn được (nếu còn lỗi: ghi tên người đó và thông báo hiện ra).
2. Giảng viên: bấm thông báo báo lỗi → Game 5 → Xác nhận / Bác bỏ một phiếu.
3. Bấm thông báo trả lời bình luận → bình luận được tô sáng; bấm thông báo chấp nhận kết bạn → trang cá nhân.
4. Thông báo tổng kết học kỳ / trừ điểm → hộp chi tiết.
5. Chat cách nhau ≥ 30 phút → tách đoạn mới, có mốc ngày giờ; dưới 30 phút → nối liền.
6. Tìm "Tien Thanh Nguyen", "nguyen tien thanh", "Tiến Thành", "Thành Tiến" ở thanh tìm kiếm, trang kết quả, Bạn bè, Messenger.
7. Nhập nhanh câu hỏi với vài kiểu dán khác nhau.
8. Đăng nhập bằng tài khoản giảng viên: không còn thấy /propose.
