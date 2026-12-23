# ♞ Coach Cờ — Trợ lý cờ vua cá nhân

[![CI](https://github.com/hoangvy1006/ChessCoach/actions/workflows/ci.yml/badge.svg)](https://github.com/hoangvy1006/ChessCoach/actions/workflows/ci.yml)
[![Deploy to GitHub Pages](https://github.com/hoangvy1006/ChessCoach/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/hoangvy1006/ChessCoach/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-81b64c.svg)](LICENSE)

**Ứng dụng web tiếng Việt giúp bạn chơi, phân tích và học cờ vua** cùng huấn luyện viên ảo Coach Cờ. Toàn bộ ứng dụng chạy ngay trong trình duyệt: engine cờ vua Stockfish 19 Lite (WASM) chạy trong Web Worker, dữ liệu cá nhân lưu trong `localStorage` — không cần máy chủ, không cần tài khoản, không gửi dữ liệu đi đâu.

🔗 **Dùng thử trực tuyến:** [hoangvy1006.github.io/ChessCoach](https://hoangvy1006.github.io/ChessCoach/)

## Ảnh chụp màn hình

![Màn hình Chơi trên máy tính](docs/screenshots/play.png)

| Phân tích ván đấu | Luyện sai lầm |
| --- | --- |
| ![Phân tích ván đấu](docs/screenshots/analyze.png) | ![Luyện sai lầm](docs/screenshots/practice.png) |
| **Bài học tương tác** | **Tiến bộ** |
| ![Bài học](docs/screenshots/learn.png) | ![Tiến bộ](docs/screenshots/progress.png) |

<p align="center">
  <img src="docs/screenshots/play-mobile.png" alt="Giao diện Chơi trên điện thoại" width="300" />
</p>

## Điểm nổi bật

- **Chạy hoàn toàn ở phía trình duyệt:** engine Stockfish 19 Lite (WASM) nằm trong Web Worker, hoạt động không cần backend; có thể đưa lên GitHub Pages hoặc dùng ngoại tuyến sau lần tải đầu.
- **Phân tích thật bằng engine:** chấm điểm từng nước theo 11 mức kiểu Chess.com (Brilliant, Great, Best, Excellent, Good, Inaccuracy, Mistake, Miss, Blunder, Book, Forced), tính độ chính xác, vẽ biểu đồ đánh giá và mũi tên nước tốt nhất.
- **Học từ sai lầm:** các nước Sai lầm lớn / Bỏ lỡ / Lỗi trong ván được tự động đưa vào **Luyện sai lầm** và ôn lại theo phương pháp lặp lại ngắt quãng (Leitner).
- **Giao diện tự vẽ:** bàn cờ và 12 quân cờ vẽ bằng SVG, kéo–thả bằng chuột và cảm ứng, hiệu ứng ăn quân riêng cho từng loại quân (kể cả bắt tốt qua đường), giao diện tối responsive cho cả điện thoại.
- **Chất lượng được kiểm tra tự động:** 93 kiểm thử logic, bộ kiểm tra dữ liệu bài học (FEN, mũi tên, nước hợp lệ), typecheck; CI chạy trên mỗi lần push/PR và tự động triển khai lên GitHub Pages.

## Tính năng

- **Chơi** — đấu với máy 6 cấp độ (khoảng 400 đến 2500+ Elo), chọn cầm Trắng/Đen/ngẫu nhiên, 4 huấn luyện viên với tính cách khác nhau, bàn cờ kéo–thả hoặc bấm để đi, gợi ý trực tiếp theo từng nước, thanh đánh giá, nhập thành, phong cấp, đầu hàng, cầu hoà, xem lại ván và lưu vào lịch sử.
- **Phân tích** — rà soát từng nước bằng Stockfish ở chế độ Nhanh hoặc Kỹ, xếp loại kiểu Chess.com, thống kê độ chính xác, biểu đồ đánh giá, mũi tên nước tốt nhất, nhận xét của Coach theo từng nước, nhập PGN (dán hoặc chọn tệp `.pgn`, kể cả PGN có header `[FEN]`), sao chép / tải PGN, xem nhanh một thế cờ bằng FEN.
- **Luyện tập** — "Luyện sai lầm": ôn lại các thế cờ bạn từng đi sai, chấm đúng/sai bằng engine, theo dõi mức ghi nhớ và hạn ôn tiếp theo.
- **Bài học** — 10 bài tương tác theo 3 chương (Nhập môn, Chiến thuật, Tàn cuộc) với 18 bài tập tìm nước đi; Coach nhận xét ngay khi bạn đi đúng hoặc sai, có gợi ý.
- **Tiến bộ** — thống kê ván đã chơi, tỉ lệ thắng, độ chính xác trung bình, biểu đồ độ chính xác, phân bố xếp loại nước đi, lịch sử ván (tối đa 300 ván), đổi tên hiển thị, chọn huấn luyện viên, sao lưu / khôi phục dữ liệu dạng JSON, xoá dữ liệu trên máy.
- Giao diện tiếng Việt, dùng tốt trên máy tính và điện thoại (thanh điều hướng dạng tab ở màn hình nhỏ); không PWA, không tài khoản (theo thiết kế ban đầu).

## Công nghệ

| Thành phần | Công nghệ |
| --- | --- |
| Giao diện | React 19, TypeScript, CSS thuần (không dùng UI kit) |
| Công cụ build | Vite 8, esbuild |
| Cờ vua | chess.js (luật đi, PGN, FEN), Stockfish 19 Lite WASM (Web Worker) |
| Kiểm thử | Bộ kiểm thử logic tự viết chạy bằng Node, `tsc --noEmit` |
| CI/CD | GitHub Actions (CI + triển khai GitHub Pages) |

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
| `npm test` | Chạy bộ kiểm thử logic Coach (xếp loại nước đi, điểm số, lời thoại, lưu trữ, dữ liệu bài học, bài luyện sai lầm) |
| `npm run validate:lessons` | Kiểm tra dữ liệu bài học: FEN hợp lệ, mũi tên đúng ô, nước được chấp nhận là nước hợp lệ |
| `npm run eval:pgn` | Chạy lại bộ 8 ván nổi tiếng với engine thật (cần vài phút) để kiểm tra ngưỡng xếp loại |
| `npm run eval:levels` | Đo trình độ thực tế của 6 cấp độ máy bằng engine (cần vài phút) |

## Cấu trúc thư mục

```
src/
  App.tsx              Khung ứng dụng, 5 thẻ, sidebar / thanh tab dưới, lưu tiến độ
  components/
    Board.tsx          Bàn cờ: kéo–thả + bấm, mũi tên, hiệu ứng ăn quân
    Piece.tsx          Bộ quân cờ SVG tự vẽ
    CoachSpeech.tsx    Avatar huấn luyện viên + bong bóng thoại
    CoachPicker.tsx    Chọn huấn luyện viên
    EvalBar.tsx        Thanh đánh giá
    VerdictIcon.tsx    Biểu tượng xếp loại nước đi
    Icons.tsx          Bộ biểu tượng giao diện
  pages/               PlayPage, AnalyzePage, PracticePage, LearnPage, ProgressPage
  lib/
    engine.ts          Bọc Stockfish 19 Lite WASM (worker), 6 cấp độ máy, analyzePosition
    coach.ts           Xếp loại nước đi, độ chính xác, lời nhận xét, gợi ý, SAN tiếng Việt
    coachSpeech.ts     Biểu cảm và lời thoại tổng kết của Coach
    coaches.ts         4 huấn luyện viên
    drills.ts          Bài luyện sai lầm: chấm nước đi, xếp hạn ôn (Leitner)
    storage.ts         Đọc/ghi localStorage, chuẩn hoá dữ liệu sao lưu
    openings.ts        Tên khai cuộc
    download.ts        Tải tệp PGN / JSON
    types.ts           Kiểu dữ liệu dùng chung
  data/lessons.ts      Nội dung 10 bài học
  styles.css           Toàn bộ giao diện, bảng màu, hiệu ứng
public/engine/         Stockfish 19 Lite (WASM + JS) và giấy phép GPLv3
scripts/
  test-coach.ts        Bộ kiểm thử logic
  validate-lessons.ts  Kiểm tra dữ liệu bài học
  eval-pgn.ts          Đo xếp loại trên 8 ván nổi tiếng
  eval-levels.ts       Đo trình độ các cấp độ máy
docs/screenshots/      Ảnh chụp màn hình dùng cho README
.github/workflows/     CI (kiểm tra) và Deploy (GitHub Pages)
```

## Kiểm thử và triển khai

- `npm test`: 93 kiểm thử logic, 0 lỗi.
- `npm run validate:lessons`: 10 bài học, 18 bài tập, 0 lỗi.
- Mỗi push/PR lên `main`: workflow **CI** chạy `npm ci`, typecheck, test, kiểm tra bài học và build.
- Mỗi push lên `main`: workflow **Deploy to GitHub Pages** build và phát hành bản mới lên <https://hoangvy1006.github.io/ChessCoach/>.

## Dữ liệu và quyền riêng tư

- Mọi thứ nằm trong `localStorage` với khoá `coachco.progress.v1`.
- Không có máy chủ, không có tài khoản, không có phân tích hành vi.
- Muốn đổi máy hoặc tránh mất dữ liệu khi xoá dữ liệu trình duyệt: vào **Tiến bộ → Sao lưu & khôi phục**, tải tệp JSON và nhập lại ở máy khác.

## Ghi chú kỹ thuật

- Engine: gói `stockfish` 19 Lite (bản WASM đơn luồng), chạy trong Web Worker; mỗi lượt phân tích có thể huỷ giữa chừng.
- Bàn cờ và quân cờ vẽ bằng SVG + CSS, hỗ trợ kéo–thả bằng chuột và cảm ứng (Pointer Events).
- Hiệu ứng ăn quân phát hiện từ thay đổi thế cờ sau mỗi nước đi (gồm cả bắt tốt qua đường), mỗi loại quân có hoạt ảnh riêng.
- Chế độ phân tích Kỹ dùng nhiều thời gian hơn mỗi nước; khi thẻ trình duyệt bị ẩn, quá trình rà soát tạm dừng và tự chạy tiếp khi bạn quay lại.

## Giấy phép

Mã nguồn ứng dụng phát hành theo [Giấy phép MIT](LICENSE).

Ứng dụng có kèm engine [Stockfish](https://stockfishchess.org/) 19 Lite (`public/engine/stockfish-19-lite-single.js` và `.wasm`), lấy từ gói npm [`stockfish`](https://github.com/nmrugg/stockfish.js). Stockfish được phát hành theo **Giấy phép Công cộng GNU phiên bản 3 (GPLv3)**; toàn văn giấy phép nằm ở [`public/engine/COPYING.txt`](public/engine/COPYING.txt) và được đưa vào bản build cùng engine. Mã nguồn Stockfish: <https://github.com/official-stockfish/Stockfish>.

Khi phát hành hoặc chia sẻ bản build, hãy giữ nguyên tệp `COPYING.txt` và ghi chú này.

## Tác giả

**hoangvy1006** — [github.com/hoangvy1006](https://github.com/hoangvy1006)
