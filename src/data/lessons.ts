import { Chess } from 'chess.js';
import type { Lesson } from '../lib/types';

/** Build a FEN by playing SAN moves from the start position. Throws if a move is illegal. */
function from(...sans: string[]): string {
  const c = new Chess();
  for (const s of sans) c.move(s);
  return c.fen();
}

export const CHAPTERS = ['Nhập môn', 'Chiến thuật', 'Tàn cuộc'] as const;

export const LESSONS: Lesson[] = [
  {
    id: 'opening-principles',
    title: 'Ba nguyên tắc khai cuộc vàng',
    summary: 'Chiếm trung tâm, phát triển quân nhanh, đưa Vua vào nơi an toàn.',
    chapter: 'Nhập môn',
    minutes: 5,
    steps: [
      {
        fen: from(),
        text: 'Khai cuộc chỉ chiếm vài nước đầu nhưng ảnh hưởng tới cả ván cờ. Hãy nhớ 3 nguyên tắc vàng: (1) Chiếm trung tâm bằng tốt hoặc quân. (2) Phát triển Mã và Tượng nhanh chóng. (3) Nhập thành sớm để Vua an toàn.',
        highlights: ['e4', 'd4', 'e5', 'd5'],
      },
      {
        fen: from('e4', 'e5'),
        text: '1. e4 chiếm trung tâm và mở đường cho Tượng f1 cùng Hậu d1. Đen đáp lại bằng 1... e5 để giành phần trung tâm của mình.',
        highlights: ['e4', 'e5'],
        task: {
          prompt: 'Trắng đi. Hãy phát triển một quân nhẹ ra gần trung tâm (Mã f3, Mã c3, Tượng c4 hoặc tốt d4).',
          accept: ['Nf3', 'Nc3', 'Bc4', 'd4'],
          hint: 'Mã g1 có thể nhảy ra f3, hoặc Tượng f1 ra c4.',
          success: 'Tốt! Đó là cách phát triển quân đúng hướng: vừa đưa quân ra, vừa kiểm soát trung tâm.',
        },
      },
      {
        fen: from('e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3', 'Nf6'),
        text: 'Hai bên đã phát triển quân nhẹ. Bây giờ đến bước quan trọng nhất: đưa Vua vào nơi an toàn.',
        task: {
          prompt: 'Trắng đi. Hãy nhập thành.',
          accept: ['O-O'],
          hint: 'Nhập thành gần: Vua e1 sang g1, Xe h1 sang f1.',
          success: 'Tuyệt vời! Nhập thành xong, Vua an toàn và Xe h1 sẵn sàng tham chiến.',
          arrows: [{ from: 'e1', to: 'g1' }],
        },
      },
      {
        fen: from('e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3', 'Nf6', 'O-O'),
        text: 'Một khai cuộc mẫu mực: chiếm trung tâm, phát triển quân, nhập thành. Hai điều cần tránh: đừng đưa Hậu ra quá sớm và đừng đi cùng một quân nhiều lần khi vẫn còn quân khác chưa ra.',
        highlights: ['g1', 'f1'],
      },
    ],
  },
  {
    id: 'classic-openings',
    title: 'Hai khai cuộc kinh điển: Ý và Tây Ban Nha',
    summary: 'Làm quen với hai khai cuộc phổ biến nhất sau 1. e4 e5.',
    chapter: 'Nhập môn',
    minutes: 4,
    steps: [
      {
        fen: from('e4', 'e5', 'Nf3', 'Nc6'),
        text: 'Sau 1. e4 e5 2. Mf3 Mc6, Trắng thường phát triển Tượng f1 ra c4 hoặc b5. Mỗi nước dẫn tới một khai cuộc nổi tiếng.',
        task: {
          prompt: 'Trắng đi. Hãy phát triển Tượng f1 ra c4 hoặc b5.',
          accept: ['Bc4', 'Bb5'],
          hint: 'Tượng f1 đi chéo: c4 (nhắm f7) hoặc b5 (gây sức ép lên Mã c6).',
          success: 'Tốt! Bc4 dẫn tới Khai cuộc Ý — Tượng nhắm vào điểm yếu f7. Bb5 dẫn tới Khai cuộc Tây Ban Nha — Tượng gây áp lực lên Mã c6, quân đang bảo vệ tốt e5.',
        },
      },
      {
        fen: from('e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'),
        text: 'Khai cuộc Ý (Italian Game): hai bên phát triển Tượng ra ô tích cực. Kế hoạch của Trắng là c3 và d4 để xây trung tâm mạnh, sau đó nhập thành. Đen sẽ đưa Mã f6 và nhập thành.',
        arrows: [
          { from: 'c2', to: 'c3' },
          { from: 'd2', to: 'd4' },
        ],
      },
      {
        fen: from('e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6'),
        text: 'Khai cuộc Tây Ban Nha (Ruy Lopez): Tượng b5 gây áp lực lên Mã c6. Đen thường đi a6 để hỏi Tượng, Trắng lùi về a4 và giữ áp lực. Đây là khai cuộc được chơi nhiều nhất ở mọi cấp độ.',
        arrows: [
          { from: 'b5', to: 'a4' },
          { from: 'a7', to: 'a6' },
        ],
      },
      {
        fen: from('e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6'),
        text: 'Sau 3... Mf6, Đen tấn công tốt e4. Trắng thường nhập thành và đặt Xe lên cột e. Trong cả hai khai cuộc, mục tiêu vẫn là ba nguyên tắc vàng: trung tâm, phát triển quân, Vua an toàn.',
        highlights: ['e4', 'f7', 'e1'],
      },
    ],
  },
  {
    id: 'hanging-pieces',
    title: 'Đừng để quân bị treo',
    summary: 'Nhận ra quân không được bảo vệ và trừng phạt đối thủ ngay lập tức.',
    chapter: 'Nhập môn',
    minutes: 5,
    steps: [
      {
        fen: 'r1bqk2r/ppp2ppp/8/4n3/2BP4/2N2N2/PPP2PPP/R1BQ1RK1 w kq - 0 1',
        text: 'Quân Mã Đen trên e5 vừa nhảy vào tấn công Tượng c4 và Mã f3 của Trắng. Nhưng hãy quan sát kỹ: không có quân Đen nào bảo vệ nó.',
        highlights: ['e5'],
        task: {
          prompt: 'Trắng đi. Hãy trừng phạt quân Mã đang bị treo của Đen.',
          accept: ['dxe5', 'Nxe5'],
          hint: 'Tốt d4 hoặc Mã f3 đều có thể ăn quân Mã trên e5.',
          success: 'Chính xác! Quân Mã Đen bị ăn miễn phí. Đối thủ vừa tạo sức ép nhưng lại bỏ quên quân của mình — bạn đã trừng phạt ngay lập tức.',
          arrows: [{ from: 'd4', to: 'e5' }],
        },
      },
      {
        fen: from('e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'),
        text: 'Quân được bảo vệ thì không sợ bị ăn. Ví dụ: Tượng Trắng c4 đang nhắm vào tốt f7 của Đen. Nhưng f7 được Vua e8 bảo vệ. Nếu vội vàng ăn f7, Vua Đen sẽ ăn lại — Trắng mất Tượng mà không được gì. Hãy đếm quân bảo vệ trước khi ăn!',
        highlights: ['c4', 'f7', 'e8'],
      },
      {
        fen: from('e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O'),
        text: 'Quy tắc vàng: sau mỗi nước đi của đối thủ, hãy quét bàn cờ một lượt. (1) Đối thủ vừa đe dọa quân gì? (2) Quân nào của mình đang bị tấn công mà không có quân bảo vệ? (3) Quân nào của đối thủ đang bị treo để mình ăn? Chỉ mất 5 giây nhưng tránh được phần lớn các sai lầm lớn.',
      },
    ],
  },
  {
    id: 'fork',
    title: 'Chĩa đôi: một quân, hai mục tiêu',
    summary: 'Dùng Mã hoặc Tốt tấn công hai quân đối thủ cùng lúc.',
    chapter: 'Chiến thuật',
    minutes: 6,
    steps: [
      {
        fen: 'r3k2r/pp1p1ppp/8/1N6/8/8/PPP2PPP/R1BQ1RK1 w kq - 0 1',
        text: 'Chĩa đôi là một nước đi tấn công hai mục tiêu cùng lúc. Quân Mã là bậc thầy của chĩa đôi vì nó nhảy tới những ô bất ngờ. Hãy tìm nước đi cho Mã b5.',
        task: {
          prompt: 'Trắng đi. Hãy tìm nước Mã vừa chiếu Vua e8, vừa tấn công Xe a8.',
          accept: ['Nc7'],
          hint: 'Mã b5 có thể nhảy tới c7. Ô c7 tấn công cả e8 lẫn a8.',
          success: 'Chính xác! Nc7+ vừa chiếu Vua e8 vừa tấn công Xe a8. Đen buộc phải lo cho Vua, sau đó Trắng ăn Xe.',
          arrows: [{ from: 'b5', to: 'c7' }],
        },
      },
      {
        fen: '3qk2r/6pp/8/6N1/8/8/8/4K3 w - - 0 1',
        text: 'Mã trắng đang đứng ở g5. Hãy tìm ô nhảy để tấn công đồng thời Hậu d8 và Xe h8 của Đen.',
        task: {
          prompt: 'Trắng đi. Hãy chĩa đôi Hậu d8 và Xe h8 bằng Mã.',
          accept: ['Nf7'],
          hint: 'Mã g5 nhảy tới f7 sẽ tấn công d8 và h8.',
          success: 'Đúng rồi! Nf7 tấn công Hậu d8 và Xe h8 cùng lúc. Đen chỉ cứu được một quân.',
          arrows: [{ from: 'g5', to: 'f7' }],
        },
      },
      {
        fen: 'r3k2r/pppp1p1p/4n1n1/8/5P2/8/8/4K3 w kq - 0 1',
        text: 'Không chỉ Mã: Tốt cũng chĩa đôi rất hiệu quả, và vì Tốt rẻ nên đối thủ khó trừng phạt. Hai Mã Đen đang đứng ở e6 và g6.',
        task: {
          prompt: 'Trắng đi. Hãy tiến Tốt f4 để tấn công cả hai Mã Đen.',
          accept: ['f5'],
          hint: 'Tốt đi từ f4 lên f5 sẽ tấn công theo đường chéo vào e6 và g6.',
          success: 'Hay lắm! f5 chĩa đôi hai Mã. Đen chỉ có thể cứu một con, Trắng thắng quân.',
          arrows: [
            { from: 'f4', to: 'f5' },
            { from: 'f5', to: 'e6' },
            { from: 'f5', to: 'g6' },
          ],
        },
      },
      {
        fen: '3qk2r/6pp/8/5N2/8/8/8/4K3 b - - 0 1',
        text: 'Sau khi chĩa đôi, hãy chọn mục tiêu giá trị nhất. Nếu đối thủ cứu Hậu, bạn ăn Xe; nếu họ cứu Xe, bạn ăn Hậu. Mẹo: trước khi đi, hãy quét các ô Mã có thể nhảy tới và tự hỏi: nó tấn công được những gì?',
        highlights: ['f7', 'd8', 'h8'],
      },
    ],
  },
  {
    id: 'pin',
    title: 'Ghim quân',
    summary: 'Làm tê liệt một quân đối thủ bằng cách ghim nó vào Vua hoặc Hậu.',
    chapter: 'Chiến thuật',
    minutes: 6,
    steps: [
      {
        fen: 'r1bqkbnr/ppp2ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 1',
        text: 'Quân bị GHIM là quân đứng giữa đường tấn công của đối phương và một mục tiêu quan trọng hơn (thường là Vua). Ở đây, Tượng Trắng ở b5 đang ghim Mã Đen c6 vào Vua e8: Mã không thể nhúc nhích vì sẽ để lộ Vua bị chiếu.',
        arrows: [{ from: 'b5', to: 'e8' }],
        highlights: ['c6'],
      },
      {
        fen: '8/6pk/8/5n2/8/3B4/3K3P/R7 w - - 0 1',
        text: 'Mã Đen trên f5 đang nằm giữa Tượng Trắng d3 và Vua Đen h7. Nó bị ghim và không thể chạy.',
        task: {
          prompt: 'Trắng đi. Hãy trừng phạt quân Mã đang bị ghim.',
          accept: ['Bxf5'],
          hint: 'Tượng d3 ăn quân Mã trên f5 — quân này không thể chống trả vì đang ghim vào Vua.',
          success: 'Chính xác! Mã Đen không thể chạy vì đang bị ghim vào Vua, nên Tượng ăn gọn. Hãy luôn để mắt tới quân đối thủ đang bị ghim.',
          arrows: [{ from: 'd3', to: 'f5' }],
        },
      },
      {
        fen: 'r1bqkbnr/ppp2ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 0 1',
        text: 'Có hai loại ghim. Ghim tuyệt đối: quân bị ghim vào Vua nên không được phép di chuyển. Ghim tương đối: quân bị ghim vào Hậu hoặc Xe — nó vẫn có thể đi, nhưng sẽ mất quân giá trị hơn. Khi đã ghim được một quân, hãy tấn công nó thêm một lần nữa để buộc đối thủ mất quân.',
        highlights: ['c6', 'b5', 'e8'],
      },
    ],
  },
  {
    id: 'back-rank',
    title: 'Chiếu hết hàng cuối',
    summary: 'Trừng phạt Vua bị chính tốt của mình giam ở hàng cuối.',
    chapter: 'Chiến thuật',
    minutes: 5,
    steps: [
      {
        fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1',
        text: 'Vua Đen ở g8 bị chính ba tốt f7, g7, h7 giam ở hàng cuối. Chỉ cần một quân nặng lên được hàng 8 là Vua Đen hết đường chạy.',
        task: {
          prompt: 'Trắng đi. Hãy chiếu hết trong 1 nước.',
          accept: ['Re8'],
          hint: 'Đưa Xe e1 thẳng lên hàng 8.',
          success: 'Re8#! Xe chiếu dọc hàng cuối, Vua Đen không còn ô nào để chạy.',
          arrows: [{ from: 'e1', to: 'e8' }],
        },
      },
      {
        fen: '4R1k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1',
        text: 'Thế cờ sau khi chiếu hết. Vì sao Vua Đen chết? Vì tốt của chính nó đã lấy hết ô trống. Hãy nhớ: sau khi nhập thành, chừa một "lỗ thở" (ví dụ đi h6 hoặc g6) trước khi đối thủ dồn Xe hoặc Hậu lên hàng cuối.',
        highlights: ['f7', 'g7', 'h7', 'e8'],
      },
      {
        fen: '3r2k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
        text: 'Cả hai bên đều đặt Xe ở hàng cuối. Ai ra tay trước sẽ thắng.',
        task: {
          prompt: 'Trắng đi. Hãy chiếu hết trong 1 nước.',
          accept: ['Rxd8'],
          hint: 'Xe d1 ăn Xe d8 — vừa bắt quân vừa chiếu Vua.',
          success: 'Rxd8#! Ăn luôn Xe Đen và chiếu hết. Khi hai bên cùng nhắm hàng cuối, hãy tính trước một nhịp.',
          arrows: [{ from: 'd1', to: 'd8' }],
        },
      },
    ],
  },
  {
    id: 'endgame-queen',
    title: 'Tàn cuộc: Hậu và Vua chiếu hết',
    summary: 'Kỹ thuật chiếu hết cơ bản nhất: Hậu thu hẹp, Vua hỗ trợ.',
    chapter: 'Tàn cuộc',
    minutes: 5,
    steps: [
      {
        fen: '6k1/5ppp/8/8/8/8/8/4Q1K1 w - - 0 1',
        text: 'Khi bạn hơn Hậu, việc cần làm là chiếu hết Vua đối phương. Vua Đen bị chính tốt của mình giam ở hàng cuối — Hậu sẽ giáng đòn quyết định.',
        task: {
          prompt: 'Trắng đi. Hãy dùng Hậu chiếu hết trong 1 nước.',
          accept: ['Qe8'],
          hint: 'Đưa Hậu e1 thẳng lên e8.',
          success: 'Qe8#! Hậu chiếu dọc hàng cuối, Vua Đen không còn đường thoát.',
          arrows: [{ from: 'e1', to: 'e8' }],
        },
      },
      {
        fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1',
        text: 'Khi chỉ còn Vua và Hậu, hai quân phải phối hợp: Hậu thu hẹp không gian, Vua tiến lên giành ô. Cẩn thận đừng để Vua đối phương hết nước đi khi không bị chiếu — đó là hòa cờ (stalemate). Hãy luôn chừa cho Vua đối phương ít nhất một ô, rồi từ từ siết chặt.',
        highlights: ['e5'],
      },
      {
        fen: 'k7/8/1K6/8/8/8/8/7Q w - - 0 1',
        text: 'Vua Trắng ở b6 đã kiểm soát a7, b7 và b8. Vua Đen ở a8 chỉ còn đúng một ô để thở — và Hậu sẽ bịt nốt đường thoát.',
        task: {
          prompt: 'Trắng đi. Hãy chiếu hết Vua Đen ở a8 trong 1 nước.',
          accept: ['Qh8'],
          hint: 'Hậu h1 đi thẳng lên h8.',
          success: 'Qh8#! Vua b6 canh giữ các ô chạy, Hậu giáng đòn từ hàng cuối. Đây chính là mẫu hình Vua + Hậu chiếu hết.',
          arrows: [{ from: 'h1', to: 'h8' }],
        },
      },
    ],
  },
  {
    id: 'scholar-defense',
    title: 'Phòng thủ bẫy 4 nước',
    summary: 'Nhận diện và vô hiệu hoá bẫy “chiếu hết 4 nước” ngay từ đầu ván.',
    chapter: 'Nhập môn',
    minutes: 4,
    steps: [
      {
        fen: from('e4', 'e5', 'Bc4', 'Nc6', 'Qh5'),
        text: 'Bẫy “chiếu hết 4 nước”: Trắng đưa Hậu lên h5 và Tượng lên c4, cùng nhắm vào ô f7 của Đen. Hậu đe doạ ăn f7 chiếu hết vì Tượng c4 đã bảo vệ ô đó. Hãy phòng thủ ngay.',
        highlights: ['f7', 'c4', 'h5'],
        task: {
          prompt: 'Đen đi. Hãy phòng thủ ô f7 bằng g6, He7 hoặc Hf6.',
          accept: ['g6', 'Qe7', 'Qf6'],
          hint: 'Tốt g7 tiến lên g6 vừa đánh Hậu h5 vừa mở ô cho Hậu d8 bảo vệ f7.',
          success: 'Đúng rồi! g6 vừa tấn công Hậu vừa chặn đe doạ. Bạn có thể chọn He7 hoặc Hf6 cũng được — điều quan trọng là bảo vệ f7.',
        },
      },
      {
        fen: from('e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6'),
        text: 'Đen vừa đi Mf6 để đuổi Hậu nhưng lại quên mất ô f7. Vì Tượng c4 đang bảo vệ f7, Vua Đen không thể ăn lại.',
        task: {
          prompt: 'Trắng đi. Hãy chiếu hết ngay trong 1 nước.',
          accept: ['Qxf7'],
          hint: 'Hậu h5 ăn tốt f7, được Tượng c4 bảo vệ.',
          success: 'Qxf7#! Chiếu hết. Tốt f7 yếu vì chỉ được Vua bảo vệ, mà Vua lại không thể ăn quân đang được Tượng bảo vệ.',
          arrows: [{ from: 'h5', to: 'f7' }],
        },
      },
      {
        fen: from('e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'g6', 'Qf3', 'Nf6'),
        text: 'Sau khi bị phòng thủ đúng cách, Trắng phải rút Hậu. Hãy nhớ hai ô yếu nhất trên bàn cờ lúc khai cuộc là f7 và f2: chúng chỉ được Vua bảo vệ. Khi đối thủ đưa Hậu và Tượng nhắm vào đó, hãy phòng thủ ngay thay vì mải phát triển quân.',
        highlights: ['f7', 'f2'],
      },
    ],
  },
  {
    id: 'sacrifice-mate',
    title: 'Hy sinh Hậu để chiếu hết',
    summary: 'Bỏ quân hạng nặng để mở đường cho Xe giáng đòn quyết định.',
    chapter: 'Chiến thuật',
    minutes: 5,
    steps: [
      {
        fen: '5rk1/5ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1',
        text: 'Hậu Trắng đứng trước Xe d1. Nếu Hậu lao xuống d8, ô d8 sẽ bị Xe Đen ăn — nhưng Xe d1 sẽ theo sau và chiếu hết vì Vua Đen bị chính tốt của mình giam ở hàng cuối. Hãy thử đòn hy sinh này!',
        task: {
          prompt: 'Trắng đi. Hãy đưa Hậu xuống d8 để mở đường cho Xe.',
          accept: ['Qd8'],
          hint: 'Hậu d2 đi thẳng xuống d8.',
          success: 'Đúng rồi! Qd8 là nước hy sinh. Nếu Đen ăn Hậu bằng Rxd8 thì Xe d1 sẽ ăn lại và chiếu hết.',
          arrows: [{ from: 'd2', to: 'd8' }],
        },
      },
      {
        fen: '3r2k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 2',
        text: 'Đen buộc phải ăn Hậu: 1... Rxd8. Bây giờ Xe d1 của Trắng lao lên hàng cuối.',
        task: {
          prompt: 'Trắng đi. Hãy chiếu hết.',
          accept: ['Rxd8'],
          hint: 'Xe d1 ăn Xe d8.',
          success: 'Rxd8#! Một nước chiếu hết. Lợi thế vật chất tạm thời không quan trọng bằng việc đưa Vua đối phương vào lưới chiếu hết.',
          arrows: [{ from: 'd1', to: 'd8' }],
        },
      },
      {
        fen: '5rk1/5ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1',
        text: 'Muốn tìm đòn hy sinh, hãy tự hỏi: nếu tôi cho quân này, quân nào của tôi sẽ theo sau? Hãy nhìn các quân bảo vệ Vua đối thủ, các ô bị chính tốt của họ chặn, và cột mở trước Vua. Khi các yếu tố đó trùng nhau, hy sinh quân thường là chiếu hết.',
        highlights: ['d8', 'f8', 'g8'],
      },
    ],
  },
  {
    id: 'endgame-rook',
    title: 'Tàn cuộc: Vua + Xe chiếu hết',
    summary: 'Dùng Vua không chế đường lui, Xe chiếu dọc hàng để kết thúc ván cờ.',
    chapter: 'Tàn cuộc',
    minutes: 5,
    steps: [
      {
        fen: '7k/R7/6K1/8/8/8/8/8 w - - 0 1',
        text: 'Vua Trắng ở g6 đã kiểm soát g7 và h7, còn Vua Đen bị dồn vào góc h8. Xe chỉ cần chiếu từ xa là hết đường chạy.',
        task: {
          prompt: 'Trắng đi. Hãy chiếu hết trong 1 nước.',
          accept: ['Ra8'],
          hint: 'Xe a7 đi thẳng lên a8.',
          success: 'Ra8#! Xe chiếu dọc hàng 8, Vua Trắng giữ g7 và h7. Đây là mẫu hình cơ bản của Vua + Xe chiếu hết.',
          arrows: [{ from: 'a7', to: 'a8' }],
        },
      },
      {
        fen: '8/8/8/4k3/8/8/R7/R5K1 w - - 0 1',
        text: 'Bắt đầu “thang chiếu”: một Xe giữ một hàng, Xe kia chiếu để đẩy Vua Đen lùi từng bước về mép bàn cờ. Hãy chiếu trước bằng Xe a2.',
        task: {
          prompt: 'Trắng đi. Hãy chiếu Vua e5 bằng Xe a2.',
          accept: ['Ra5'],
          hint: 'Xe a2 đi thẳng lên a5, chiếu ngang hàng 5.',
          success: 'Ra5+! Vua Đen buộc phải rời hàng 5. Giờ Xe a1 sẽ lên a4 chiếu tiếp, rồi Ra5-a6... cứ thế đẩy Vua Đen về mép bàn cờ.',
          arrows: [{ from: 'a2', to: 'a5' }],
        },
      },
      {
        fen: '8/8/8/4k3/8/8/R7/R5K1 w - - 0 1',
        text: 'Khi dùng thang chiếu, hãy luôn giữ khoảng cách một hàng giữa hai Xe để Vua Đen không bắt được Xe nào. Khi Vua Đen đã bị dồn sát mép bàn cờ, hãy đưa Vua Trắng lên hỗ trợ — chiếu hết chỉ đến khi Xe được bảo vệ (như bước trước: Vua g6 giữ g7, h7).',
        highlights: ['a1', 'a2'],
      },
    ],
  },
];

export function lessonsByChapter(): { chapter: string; lessons: Lesson[] }[] {
  return CHAPTERS.map((chapter) => ({ chapter, lessons: LESSONS.filter((l) => l.chapter === chapter) })).filter(
    (c) => c.lessons.length > 0,
  );
}
