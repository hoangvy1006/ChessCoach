# Coach Cờ — Trợ lý cờ vua cá nhân

Ứng dụng web (tiếng Việt) giúp bạn **chơi, phân tích và học cờ vua** với một huấn luyện viên ảo tên Coach Cờ.
Mọi dữ liệu (ván đã chơi, kết quả phân tích, tiến độ bài học) chỉ lưu trong trình duyệt (localStorage) — không cần tài khoản, không gửi dữ liệu đi đâu.

## Tính năng

- **Chơi (Play)** — đấu với máy 6 cấp độ (khoảng 400–2000 Elo), chọn cầm Trắng/Đen, bàn cờ kéo–thả hoặc bấm để đi, gợi ý trực tiếp từ Coach, thanh đánh giá, nhập thành, phong cấp, đầu hàng, cầu hoà, xem lại ván và lưu vào lịch sử.
- **Phân tích (Analyze)** — tự động rà soát từng nước bằng Stockfish 19 Lite (WASM) ở chế độ Nhanh hoặc Sâu, xếp loại kiểu Chess.com (Brilliant, Great, Best, Excellent, Good, Inaccuracy, Mistake, Blunder, Book, Forced), thống kê độ chính xác, biểu đồ đánh giá, mũi tên nước tốt nhất, nhận xét của Coach, nhập PGN (dán hoặc chọn tệp `.pgn`), sao chép / tải PGN, xem nhanh một thế cờ bằng FEN.
- **Bài học (Learn)** — 10 bài tương tác theo 3 chương (Nhập môn, Chiến thuật, Tàn cuộc) với 18 bài tập tìm nước đi; Coach nhận xét ngay khi bạn đi đúng hoặc sai, có gợi ý.
- **Tiến độ (Progress)** — thống kê ván đã chơi, tỉ lệ thắng, độ chính xác, biểu đồ điểm, phân bố xếp loại nước đi, lịch sử ván (tối đa 300 ván), đổi tên hiển thị, sao lưu / khôi phục dữ liệu dạng JSON, xoá dữ liệu trên máy.
- Giao diện tiếng Việt, dùng tốt trên máy tính và điện thoại; không PWA, không tài khoản (theo thiết kế ban đầu).

## Chạy trên máy

Yêu cầu: Node.js 20+ và npm.

```bash
npm install
npm run dev        # mở http://127.0.0.1:5173
```

Các lệnh khác:

| Lệnh | Việc làm |
| --- | --- |
| `npm run build` | Kiểm tra kiểu TypeScript và tạo bản build trong `dist/` |
| `npm run preview` | Xem thử bản build |
| `npm run typecheck` | Chỉ kiểm tra kiểu TypeScript |
| `npm test` | Chạy bộ kiểm thử logic Coach (xếp loại nước đi, điểm số, lời thoại, lưu trữ, dữ liệu bài học) |
| `npm run validate:lessons` | Kiểm tra dữ liệu bài học: FEN hợp lệ, mũi tên đúng ô, nước được chấp nhận là nước hợp lệ |
| `npm run eval:pgn` | Chạy lại bộ 8 ván nổi tiếng với engine thật (cần vài phút) để kiểm tra ngưỡng xếp loại |

## Cấu trúc thư mục

```
src/
  App.tsx              Khung ứng dụng, 4 thẻ, lưu tiến độ
  components/          Board (kéo–thả + bấm), CoachSpeech (avatar + bong bóng), EvalBar, VerdictIcon, Icons
  pages/               PlayPage, AnalyzePage, LearnPage, ProgressPage
  lib/
    engine.ts          Bọc Stockfish 19 Lite WASM (worker), 6 cấp độ máy, analyzePosition
    coach.ts           Xếp loại nước đi, độ chính xác, lời nhận xét, gợi ý
    coachSpeech.ts     Biểu cảm và lời thoại tổng kết của Coach
    storage.ts         Đọc/ghi localStorage, chuẩn hoá dữ liệu sao lưu
    openings.ts        Tên khai cuộc
    types.ts           Kiểu dữ liệu dùng chung
  data/lessons.ts      Nội dung 10 bài học
  styles.css           Toàn bộ giao diện
scripts/
  test-coach.ts        Bộ kiểm thử logic
  validate-lessons.ts  Kiểm tra dữ liệu bài học
  eval-pgn.ts          Đo xếp loại trên 8 ván nổi tiếng
```

## Dữ liệu và quyền riêng tư

- Mọi thứ nằm trong `localStorage` với khoá `coachco.progress.v1`.
- Không có máy chủ, không có tài khoản, không có phân tích hành vi.
- Muốn đổi máy hoặc tránh mất dữ liệu khi xoá dữ liệu trình duyệt: vào **Tiến độ → Sao lưu & khôi phục**, tải tệp JSON và nhập lại ở máy khác.

## Ghi chú kỹ thuật

- Engine: gói `stockfish` 19 Lite (bản WASM đơn luồng), chạy trong Web Worker.
- Bàn cờ và quân cờ vẽ bằng ký tự Unicode kết hợp CSS, hỗ trợ kéo–thả bằng chuột và cảm ứng (Pointer Events).
- Chế độ phân tích Sâu dùng nhiều thời gian hơn mỗi nước; khi thẻ trình duyệt bị ẩn, quá trình rà soát tạm dừng và tự chạy tiếp khi bạn quay lại.

## Graphify

Repository có cấu hình Graphify (xem `AGENTS.md`, `.graphifyignore`). Đồ thị được tạo lại bằng:

```bash
python -m graphify . --update
```

Kết quả nằm trong `graphify-out/` (không đưa vào git).

<!-- graphify:start -->
## Graphify (MANDATORY WHEN INSTALLED)

- For EVERY repository or codebase task, if Graphify is installed and available through `python -m graphify`, use it before inspecting or searching source files. When available, this is mandatory, not optional.
- From the repository root, run a focused Graphify command first: `python -m graphify query "<question>" --budget 800`, or use `path`, `explain`, `affected`, or `check-update` when more appropriate.
- Use Graphify to identify relevant files, symbols, and relationships before using `rg`, `fd`, or broad file reads. Keep subsequent reads narrowly scoped.
- If a query returns no matching nodes, retry with exact file or symbol names. If the graph is missing or stale, build or update it with Graphify before continuing.
- Do not skip Graphify for small coding tasks when it is installed; at minimum, run a focused query or `check-update` first.
- If Graphify is not installed or unavailable, continue with the normal repository tools and do not install it unless the user asks.
<!-- graphify:end -->
